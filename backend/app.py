#!/usr/bin/env python3
#coding: utf-8

from flask import Flask, request, render_template, g, redirect, url_for, jsonify, Response, make_response, send_file, has_request_context
from flask_cors import CORS
from itertools import groupby, repeat
import logging
import os
import secrets
# from gen import generuj, load_models
import show_poem_html
import sqlite3
import json
from collections import defaultdict, Counter, OrderedDict
import re
import random
from openai_helper import *
import html
from markupsafe import Markup, escape

import requests

import sys
# kveta / get_measures are no longer imported here: analysis runs in the
# analyze.py ZMQ worker (see analyze_zmq below).

# TODO use this instead of a plain dict
from data_types import GenerationParameters

import poem_cache
from password_auth import PasswordAuth
from input_filter import filter_generation_input

app = Flask(__name__)
CORS(app)  # Povolit CORS pro všechny endpointy
print(__name__)

MODELS_FILE = 'models.json'
with open(MODELS_FILE, encoding='utf-8') as models_file:
    MODELS_CONFIG = json.load(models_file)

MODELS_BY_IDENTIFIER = {
    alias: model
    for model in MODELS_CONFIG['models']
    for alias in (model['precise_identifier'], model['generic_identifier'])
}
DEFAULT_MODEL = next(
    model['precise_identifier']
    for model in MODELS_CONFIG['models'] if model.get('default'))
FALLBACK_MODEL = next(
    model['precise_identifier']
    for model in MODELS_CONFIG['models'] if model.get('fallback'))


def resolve_modelspec(modelspec):
    """Translate an allowed exact or generic model id to its exact id."""
    resolved = MODELS_BY_IDENTIFIER.get(modelspec)
    if resolved is not None:
        return resolved['precise_identifier']
    app.logger.warning(
        "Unknown modelspec %r; using fallback model %s", modelspec, FALLBACK_MODEL)
    return FALLBACK_MODEL

class RequestIdFilter(logging.Filter):
    def filter(self, record):
        if has_request_context() and getattr(g, 'request_id', None):
            record.msg = f"[{g.request_id}] {record.msg}"
        return True

app.logger.addFilter(RequestIdFilter())

@app.before_request
def assign_request_id():
    incoming = request.headers.get('X-Request-ID')
    g.request_id = incoming if incoming else secrets.token_hex(4)

@app.after_request
def propagate_request_id(response):
    if getattr(g, 'request_id', None):
        response.headers['X-Request-ID'] = g.request_id
    return response

DBFILE='/net/projects/EduPo/data/new.db'
PWDFILE='/net/projects/EduPo/data/hesla.json'
PWDLOG='logs/pwdaccess.log'

POEMFILES="static/poemfiles"

# Frontends with a limited, predetermined set of generation parameters whose poems are
# served from poem_cache (instant + background refresh). Identified by the `frontend`
# request parameter on /gen.
CACHED_FRONTENDS = {'lite'}

# Per-frontend default modelspec, applied only when the request does not set one.
# OpenRouter model ids must contain '/' so generation routes through OpenRouter (and
# 'gemini-3' enables reasoning in openai_helper) rather than the local ZMQ models.
FRONTEND_DEFAULT_MODELSPEC = {'lite': 'google/gemini-3.5-flash'}

poem_cache.init_cache_db()

# The app's routes are defined at the root, but the app is served under a path
# prefix that differs per public address (edupo.cz/api/, quest.../edupo-api/).
# Instead of baking one prefix in at startup, we derive it per request from the
# Host header and expose it via the standard WSGI SCRIPT_NAME, so url_for() (links,
# static assets, redirects) emits the correct prefix for whichever address the
# request arrived on. This lets a single instance serve all addresses.
# EDUPO_SERVER_PATH remains the fallback for hosts not in the map (e.g. local dev,
# where it defaults to '' and the app is served at the root).
EDUPO_SERVER_PATH = os.getenv('EDUPO_SERVER_PATH', '')

HOST_PREFIXES = {
    'edupo.cz': '/api',
    'www.edupo.cz': '/api',
    'quest.ms.mff.cuni.cz': '/edupo-api',
}

class PrefixFromHostMiddleware:
    """Set SCRIPT_NAME from the request Host so url_for() includes the right prefix.
    Works whether or not the upstream proxy already stripped the prefix from the
    path: if PATH_INFO still carries it, move it into SCRIPT_NAME."""
    def __init__(self, wsgi_app):
        self.wsgi_app = wsgi_app

    def __call__(self, environ, start_response):
        host = environ.get('HTTP_HOST', '').split(':')[0]
        prefix = HOST_PREFIXES.get(host, EDUPO_SERVER_PATH)
        if prefix:
            environ['SCRIPT_NAME'] = prefix
            path = environ.get('PATH_INFO', '')
            if path.startswith(prefix):
                environ['PATH_INFO'] = path[len(prefix):] or '/'
        return self.wsgi_app(environ, start_response)

app.wsgi_app = PrefixFromHostMiddleware(app.wsgi_app)

NEW_MODEL_PORT = os.getenv('NEW_MODEL_PORT', 5012)
ANALYZE_PORT = os.getenv('ANALYZE_PORT', 5013)
# how long to wait for the analysis worker (ms); kveta on a long poem takes seconds
ANALYZE_TIMEOUT_MS = int(os.getenv('ANALYZE_TIMEOUT_MS', 120000))

sqlite3.register_converter("json", json.loads)

# load generator models
# load_models()

try:
    with open(PWDFILE) as infile:
        HESLA = set(json.load(infile))
except:
    HESLA = set()

password_auth = PasswordAuth(lambda: HESLA)

PASSWORD_PROTECTED_ENDPOINTS = {
    'call_typfeatures', 'call_search', 'call_translate',
    'call_processopenai', 'call_generate_openai', 'call_logs',
    'call_showlist', 'call_genimage',
}

@app.before_request
def protect_legacy_endpoints():
    if request.endpoint in PASSWORD_PROTECTED_ENDPOINTS and not password_auth.authenticated():
        return return_accepted_type('Unauthorized', {'error': 'Unauthorized'},
                                    'Unauthorized', status=401)

@app.after_request
def prevent_private_response_caching(response):
    if (request.endpoint in PASSWORD_PROTECTED_ENDPOINTS
            or request.endpoint in {'call_show', 'hello_world', 'login', 'logout'}):
        response.headers['Cache-Control'] = 'private, no-store'
        response.vary.add('Cookie')
        response.vary.add('Authorization')
    return response

class ExceptionPoemDoesNotExist(Exception):
    pass

class ExceptionPoemInvalid(Exception):
    pass

def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DBFILE,
                detect_types=sqlite3.PARSE_DECLTYPES)
        db.row_factory = sqlite3.Row
        db.enable_load_extension(True)
        db.load_extension("./regex0")
    return db

# close db connection at end of handling request
@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.commit()  # in case commit forgotten
        db.close()

# TODO tohle se asi nemá dělat
# NOTE takhle pokud POSTuju tak se nedostanu k parametrum zadanym v URL; tj.
# nechceme dělat POST z formuláře kde by cílová URL obsahovala i GET parametry
# (to asi stejně nechceme)
def get_post_arg(key, default=None, nonempty=False, isarray=False):
    result = default
    if request.method == 'POST':
        if isarray:
            result = request.form.getlist(key)
        else:
            result = request.form.get(key, default)
    elif request.method == 'GET':
        if isarray:
            result = request.args.getlist(key)
        else:
            result = request.args.get(key, default)
    else:
        # TODO probably should not happen
        assert False, "Unexpected method " + str(request.method)
    if nonempty and not result:
        result = default
    return result

def set_param_if_exists(params, key, targetkey=None):
    value = get_post_arg(key)
    if value:
        if targetkey:
            params[targetkey] = value
        else:
            params[key] = value

# our defined order of priorities:
# 1. HTML (because of web browsers)
# 2. JSON (for APIs)
# 3. TEXT (fallback)
# the text can be text or URL; TODO maybe we should split and distinguish
# text/plain and text/uri-list
# the HTML can be HTML or redirect; TODO maybe redirects are stupid for API?
def get_accepted_type():
    # figure out what to return
    return_type = get_post_arg('accept')
    if return_type not in ['html', 'txt', 'json']:
        return_type = None
    if not return_type:
        if request.accept_mimetypes.accept_html:
            return_type = 'html'
        elif request.accept_mimetypes.accept_json:
            return_type = 'json'
        else:
            return_type = 'txt'
    return return_type

def return_error(text, exception, status=500):
    text = f"{text} Detaily o chybě: {exception}"
    json = '{"error": "' + text + '"}'
    return return_accepted_type(text, json, text, status=status)

def return_accepted_type(text, json, html, status=200):
    return_type = get_accepted_type()
    if return_type == 'html':
        if status == 200:
            return html
        else:
            return html, status
    elif return_type == 'json':
        if type(json) == str:
            # already JSON
            return Response(json, mimetype='application/json', status=status)
        else:
            return jsonify(json), status
    else:
        if return_type != 'txt':
            return f"Cannot return response of type {return_type}", 406
        if not text.endswith("\n"):
            text += "\n"
        return Response(text, mimetype='text/plain', status=status)

def redirect_for_poemid(poemid):
    # url_for already includes the per-request prefix via SCRIPT_NAME
    # (see PrefixFromHostMiddleware), so no manual prefixing here.
    return redirect(url_for('call_show', poemid=poemid))

def public_poem_data(data):
    """Keep reference poem texts out of responses and stored poem files."""
    data = dict(data)
    if isinstance(data.get('geninput'), dict):
        # Legacy rawtext embeds the full system prompt, including examples.
        if data['geninput'].get('examples') and 'rawtext' in data:
            _, separator, output = data['rawtext'].partition('\n\nUser prompt:')
            if separator:
                data['rawtext'] = (
                    'System prompt: [Reference poem texts omitted]'
                    + separator + output)
            else:
                data.pop('rawtext')
        data['geninput'] = {
            key: value for key, value in data['geninput'].items()
            if key != 'examples'
        }
    return data

def return_accepted_type_for_poemid(data, html_template=None):
    """redirect for html unless html_template, poem2text_with_header for text"""
    
    if not 'id' in data:
        raise ExceptionPoemInvalid('id must be specified in data')

    # Also sanitize older poem files and cache entries containing examples.
    data = public_poem_data(data)
    return_type = get_accepted_type()
    if return_type == 'html':
        if html_template:
            if not 'verses' in data:
                data = show_poem_html.show(data)
            return render_template(html_template, **data)
        else:
            return redirect_for_poemid(data['id'])
    elif return_type == 'json':
        if not 'verses' in data:
            data = show_poem_html.show(data)
        return jsonify(data)
    else:
        if return_type != 'txt':
            return f"Cannot return response of type {return_type}", 406
        return Response(poem2text_with_header(data), mimetype='text/plain')

def poem2text(data):
    """Convert poem (loaded from JSON) to plaintext."""

    # the text itself
    if 'plaintext' in data and data['plaintext']:
        return data['plaintext']
    else:
        plaintext = list()
        prev_stanza_id = None
        for verse in data['body']:
            stanza_id = verse.get("stanza", 0)
            # Add empty line between different stanzas (but not for first stanza)
            if prev_stanza_id is not None and prev_stanza_id != stanza_id:
                plaintext.append('')
            prev_stanza_id = stanza_id
            plaintext.append(verse["text"])
        return '\n'.join(plaintext)

def poem2text_with_header(data, includeid=True, includeauthor=True):
    prefix = ''
    if includeid:
        prefix = f"{data['id']}\n\n"
    author = ''
    if includeauthor:
        author = data['author_name'] if data['author_name'] else 'Anonym'
    title = data['title'] if data['title'] else 'Bez názvu'
    text = poem2text(data)
    if not text.endswith("\n"):
        text += "\n"
    
    return f"{prefix}{author}:\n{title}\n\n{text}"

import base64
HASH_WIDTH_BYTES = sys.hash_info.width//8
from datetime import datetime
def text2id(text, add_timestamp=True):
    """Generate ID based on text and timestamp"""
    # hash
    # ! seed is not stable
    hash_bytes = hash(text).to_bytes(HASH_WIDTH_BYTES, 'big', signed=True)
    hash64 = base64.urlsafe_b64encode(hash_bytes).decode('ascii')[:-1]

    if add_timestamp:
        return datetime.now().strftime("%Y-%m-%d_%H-%M-%S_") + hash64
    else:
        return hash64

def listgen():
    """
    List generated poem IDs
    """
    return [f for f in os.listdir(POEMFILES) if f.endswith('.json') and '_' in f]

PREVIEW_LENGTH = 60
LIST_PER_PAGE = 100
_poem_previews = {}  # poem file -> beginning of the poem (files never change)

def poem_preview(poemfile):
    """Beginning of a stored generated poem (title + first verse) for lists."""
    if poemfile not in _poem_previews:
        try:
            with open(os.path.join(POEMFILES, poemfile)) as f:
                data = json.load(f)
            first = next((l.strip() for l in poem2text(data).split('\n') if l.strip()), '')
            limit = 20 if data.get('copyrighted') else PREVIEW_LENGTH
            if len(first) > limit:
                first = first[:limit].rstrip() + '…'
            title = data.get('title') or ''
            if title == 'Bez názvu':
                title = ''
            preview = f"{title}: {first}" if title else first
        except Exception as e:
            app.logger.warning(
                "Cannot read preview [poemid=%s]: %s",
                os.path.splitext(poemfile)[0], e)
            preview = ''
        _poem_previews[poemfile] = preview
    return _poem_previews[poemfile]

# TODO do we need to run show_poem_html.show() always?
def get_poem_by_id(poemid=None, random_if_no_id=False):
    """If poemid is None, then get it from get/post arguments. If not set,
    rturn None OR take a random poem from db."""
    
    if poemid is None:
        poemid = get_post_arg('poemid')
        if not poemid:
            if random_if_no_id:
                poemid = str(random.randint(0,80229))
            else:
                return None

    if poemid == 'RANDOMGEN':
        poemids = listgen()
        poemid = random.choice(poemids)

    if has_request_context():
        g.poemid = poemid

    # check if path is allowed (do not allow traversing parent dirs)
    requested = os.path.abspath(f"{POEMFILES}/{poemid}")
    basedir = os.path.abspath(POEMFILES)
    path_allowed = (basedir == os.path.commonpath((basedir, requested)))

    if path_allowed and (os.path.isfile(f"{POEMFILES}/{poemid}.json") or os.path.isfile(f"{POEMFILES}/{poemid}")):
        # TODO always analyze ???
        #    kveta_result = okvetuj(data['plaintext'])
        #    data['body'] = kveta_result[0][0]['body']
        data = show_poem_html.show_file(poemid, POEMFILES)
        if 'plaintext' not in data:
            raise ExceptionPoemInvalid("All JSON files must have plaintext filled in")
    else:
        with get_db() as db:
            sql = 'SELECT *, books.title as b_title FROM poems, books, authors WHERE poems.id=? AND books.id=poems.book_id AND authors.identity=poems.author'
            result = db.execute(sql, (poemid,)).fetchone()
        if result == None:
            raise ExceptionPoemDoesNotExist("Poem with this id does not exist")
        result = dict(result)
        # always analyze for KCV, never for KSP
        if result['id'] < 100000:
            result['body'] = analyze_zmq(
                {'body': result['body']}, poemid=result['id'])['body']
        # TODO this would be good but get_measures does not work for CCV data
        # result['measures'] = get_measures_from_analyzed_poem(result['body'])
        data = show_poem_html.show(result)
        data['plaintext'] = poem2text(data)
    
    if 'geninput' not in data or data['geninput'] == '':
        data['geninput'] = {}

    return data

def get_data_tta():
    """Get text, title author"""
    data = {'plaintext': get_post_arg('text'),
            'title': get_post_arg('title', 'Bez názvu', True),
            'author_name': f"{get_post_arg('author', 'Anonym', True)} [vloženo uživatelem]",
            }
    
    if 'plaintext' not in data:
        raise ExceptionPoemInvalid("Text must not be empty!")
    
    return data

def store(data, write_file=True):
    # write_file=False assigns the id but skips the static/poemfiles/{id}.json write
    # (used for cached poems, whose share link is not exposed for now)
    if 'plaintext' not in data:
        raise ExceptionPoemInvalid("Text must not be empty!")

    if 'id' in data:
        poemid = data['id']
    else:
        poemid = text2id(data['plaintext'])
        data['id'] = poemid

    if has_request_context():
        g.poemid = poemid

    if write_file:
        with open(f'static/poemfiles/{poemid}.json', 'w') as outfile:
            json.dump(public_poem_data(data), outfile, ensure_ascii=False, indent=4)

    return poemid


### INTERFACE STARTS HERE ###

@app.route("/")
@app.route("/index")
def hello_world():
    return render_template('index.html', authenticated=password_auth.authenticated())

@app.route('/login', methods=['POST'])
def login():
    if not password_auth.valid_password(request.form.get('password', '')):
        response = make_response(render_template('index.html', authenticated=False,
                                                 login_error='Unauthorized'), 401)
        password_auth.clear_cookie(response)
        return response
    response = redirect(url_for('hello_world'), code=303)
    password_auth.set_cookie(response)
    return response

@app.route('/logout', methods=['POST'])
def logout():
    response = redirect(url_for('hello_world'), code=303)
    password_auth.clear_cookie(response)
    return response

@app.route("/favicon.ico")
def favicon():
    return send_file('static/favicon.ico')

@app.route("/prdel", methods=['GET', 'POST'])
def prdel_world():
    # if request.method == "OPTIONS":
    #    response = make_response()
    #    response.headers.add("Access-Control-Allow-Origin", "http://localhost:3000")
    #    response.headers.add("Access-Control-Allow-Methods", "GET, OPTIONS")
    #    response.headers.add("Access-Control-Allow-Headers", "Content-Type")
    #    response.headers.add("Access-Control-Allow-Credentials", "true")
    #    return response

    text = "Hello, Kyselá Prdel!"
    response = return_accepted_type(text, {'text': text}, f"<p>{text}</p>")
    # response = make_response(return_accepted_type(text, {'text': text}, f"<p>{text}</p>"))
    # response.headers.add("Access-Control-Allow-Origin", "http://localhost:3000")
    # response.headers.add("Access-Control-Allow-Credentials", "true")
    
    # also can use a JSON string as json:
    # return return_accepted_type(text, "{'text': "+text+"}", f"<p>{text}</p>")
    return response

@app.route("/input", methods=['GET', 'POST'])
def call_store():
    data = get_data_tta()
    store(data)
    return return_accepted_type_for_poemid(data)

import zmq
# Local ZMQ generator models. Only the Format V4 model ('new') is served; the
# retired 'mc' and 'tm' models (still sent by older frontends) map to it.
LOCAL_MODELSPECS = {'new': 'new', 'mc': 'new', 'tm': 'new'}

def is_instruct_model(modelspec):
    """Whether the model generates from instructions rather than a continuation."""
    return (
        MODELS_BY_IDENTIFIER[resolve_modelspec(modelspec)]['generation_mode']
        == 'instruct')

def gen_zmq(params):
    context = zmq.Context()
    socket = context.socket(zmq.REQ)
    socket.connect(f"tcp://localhost:{NEW_MODEL_PORT}")
    socket.send_string(json.dumps(params))
    return json.loads(socket.recv())

class ExceptionAnalysisFailed(Exception):
    pass

_zmq_context = None
def _get_zmq_context():
    """One Context per process (gunicorn forks, so create it lazily)."""
    global _zmq_context
    if _zmq_context is None or _zmq_context.closed:
        _zmq_context = zmq.Context()
    return _zmq_context

def analyze_zmq(request, poemid=None):
    """Send one analysis request to the analyze.py worker and return its
    reply dict. See analyze.analyze_poem for the request/reply keys.
    poemid identifies the poem in error logs, separately from the request id.
    Raises ExceptionAnalysisFailed on worker error or timeout."""
    request = dict(request)
    request.setdefault('id', getattr(g, 'request_id', None) if has_request_context() else None)
    socket = _get_zmq_context().socket(zmq.REQ)
    socket.setsockopt(zmq.LINGER, 0)
    socket.setsockopt(zmq.RCVTIMEO, ANALYZE_TIMEOUT_MS)
    try:
        socket.connect(f"tcp://localhost:{ANALYZE_PORT}")
        socket.send_string(json.dumps(request))
        try:
            reply = json.loads(socket.recv())
        except zmq.Again:
            raise ExceptionAnalysisFailed(
                f"analysis worker did not answer within {ANALYZE_TIMEOUT_MS} ms")
    finally:
        socket.close()
    if 'error' in reply:
        app.logger.error(
            "Analysis worker error [poemid=%s]: %s",
            poemid if poemid is not None else '-', reply['error'])
        raise ExceptionAnalysisFailed("analysis worker failed: " + reply['error'].strip().splitlines()[-1])
    return reply

def set_params_for_form(params):
    # TODO dodělat pro další povolené formy
    if params['form'] == 'sonet':
        params['max_strophes'] = 4
        params['verses_count'] = [4,4,3,3]
        if is_instruct_model(params['modelspec']):
            # the local model knows the sonnet form (form "Sonet") and picks
            # the rhyme scheme itself
            params['rhyme_scheme'] = 'ABBA CDDC EFG EFG'
    elif params['form'] == 'limerik':
        params['max_strophes'] = 1
        params['rhyme_scheme'] = 'AABBA'
        params['verses_count'] = 5
    elif params['form'] == 'haiku':
        params['max_strophes'] = 1
        params['rhyme_scheme'] = 'XXX'
        params['syllables_count'] = [5,7,5]
        params['verses_count'] = 3

def int_or_intlist(text):
    if ' ' in text:
        return [int(x) for x in text.split(' ')]
    else:
        return int(text)

verselength2syllcount = {
    'short': 8,
    'long': 11,
        }

def generuj_poem(params):
    """Synchronously generate one poem from already-parsed params and assign its id.
    For non-cached requests store() also writes static/poemfiles/{id}.json; for cached
    frontends the poemfile write is skipped (the share link is not exposed for now).
    Request-independent, so it is safe to call from a background thread (poem_cache
    regeneration). Returns the data dict."""
    # Do not forward examples to the local generator, including on cache regen.
    if not is_instruct_model(params['modelspec']):
        params = {
            key: value for key, value in params.items()
            if key not in ('examples', 'example_poems')
        }
    # Keep the original title/motives in geninput for display; both generation
    # backends receive the same checked copy, once per poem (not per retry).
    generation_params = dict(params)
    generation_params.update(filter_generation_input(
        params.get('title', ''), params.get('motives', []),
        model=resolve_modelspec('fast')))
    generation_params['motives'] = [
        motive for motive in generation_params['motives'] if motive.strip()]
    try_no = 1
    results = []
    found = False
    while try_no <= params['max_tries'] and not found:
        geninput = (f"Generate poem (try {try_no}) with parameters: {params}")
        app.logger.info(geninput)
        if is_instruct_model(params['modelspec']):
            # an instruction-following model served by OpenAI or OpenRouter
            raw_output, clean_verses, author_name, title = generate_poem_with_openai(
                generation_params, model=params['modelspec'])
        else:
            raw_output, clean_verses, author_name, title = gen_zmq(generation_params)
        plaintext = "\n".join(clean_verses)
        poemid = text2id(plaintext)
        if has_request_context():
            g.poemid = poemid
        app.logger.info("Generated poem [poemid=%s]: %s", poemid, clean_verses)

        # get_measures (MorphoDiTa unk-ratio + a Gemini meaning call) only drives the
        # retry loop; with a single try it cannot change the output, so skip it. This
        # also spares cached frontends an extra OpenRouter dependency per generation.
        if params['max_tries'] > 1:
            app.logger.info("Calling get_measures [poemid=%s]", poemid)
            measures = analyze_zmq(
                {'text': plaintext, 'fast': True}, poemid=poemid)['measures']
            measures['chatgpt_meaning'] = measure_meaning(plaintext)
            app.logger.info("Got measures [poemid=%s]: %s", poemid, measures)
            if measures['chatgpt_meaning'] >= params['min_meaning'] and measures['unknown_words'] <= params['max_unk']:
                app.logger.info(
                    "GOOD [poemid=%s]: meaning %s, unk %s",
                    poemid, measures['chatgpt_meaning'], measures['unknown_words'])
                found = True
            else:
                app.logger.info(
                    "BAD [poemid=%s]: meaning %s, unk %s",
                    poemid, measures['chatgpt_meaning'], measures['unknown_words'])
                results.append([
                    measures, raw_output, clean_verses, author_name, title, poemid])
                try_no += 1
        else:
            found = True

    if not found:
        # choose best from results, primarily by meaning, secondarily by unk
        best = max(
            results,
            key=lambda x: (x[0]["chatgpt_meaning"], -x[0]["unknown_words"])
        )
        _, raw_output, clean_verses, author_name, title, poemid = best
        app.logger.info("Choosing poem [poemid=%s]: %s", poemid, clean_verses)

    # sets must be lists now
    params['anaphors'] = list(params['anaphors'])
    params['epanastrophes'] = list(params['epanastrophes'])

    data = public_poem_data({
            'id': poemid,
            'geninput': params,
            'plaintext': "\n".join(clean_verses),
            'rawtext': raw_output,
            'title': title,
            'author_name': f"{author_name} [vygenerováno]",
            })
    # cached frontends don't need a poemfile (share link hidden); still assign the id
    store(data, write_file=params.get('frontend') not in CACHED_FRONTENDS)

    return data

from selected_collections import collectionsByAuthor
@app.route("/gen", methods=['GET', 'POST'])
def call_generuj():
    # empty or 'náhodně' means random
    params = dict()
    # identifies a limited, predetermined frontend whose poems are cached (CACHED_FRONTENDS)
    params['frontend'] = get_post_arg('frontend', '')
    # a cached frontend may define its own default model (used only when the request does
    # not specify modelspec) -- e.g. lite defaults to Gemini via OpenRouter
    params['modelspec'] = get_post_arg(
        'modelspec', FRONTEND_DEFAULT_MODELSPEC.get(params['frontend'], DEFAULT_MODEL),
        nonempty=True)
    # legacy 'mc'/'tm' requests are served by the current local model ('new')
    params['modelspec'] = resolve_modelspec(
        LOCAL_MODELSPECS.get(params['modelspec'], params['modelspec']))
    params['rhyme_scheme'] = get_post_arg('rhyme_scheme', '')
    params['verses_count'] = int_or_intlist(get_post_arg('verses_count', '0', True))
    
    set_param_if_exists(params, 'language')
    set_param_if_exists(params, 'title')
    set_param_if_exists(params, 'author', 'author_name')
    
    # can be ''/0 or e.g. 9 or e.g. 9 8 9 10 or short/long
    params['syllables_count'] = get_post_arg('syllables_count', '0', True)
    if params['syllables_count'] not in ('short', 'long'):
        params['syllables_count'] = int_or_intlist(params['syllables_count'])
    elif not is_instruct_model(params['modelspec']):
        params['syllables_count'] = verselength2syllcount[params['syllables_count']]
    
    params['metre'] = get_post_arg('metre')
    params['first_words'] = [word.strip() for word in get_post_arg('first_words', isarray=True, default=[])]
    # TODO if all first_words are empty then ignore
    params['anaphors'] = [int(x) for x in get_post_arg('anaphors', isarray=True, default=[])]
    params['epanastrophes'] = [int(x) for x in get_post_arg('epanastrophes', isarray=True, default=[])]
    params['temperature'] = float(get_post_arg('temperature', '1', True))
    if params['temperature'] <= 0:
        params['temperature'] = 0.01
    params['max_strophes'] = int(get_post_arg('max_strophes', '2', True))
    params['collection_style'] = get_post_arg('collection_style', '')
    params['form'] = get_post_arg('form', '')
    params['mood'] = get_post_arg('mood', 'žádná', True)
    params['motives'] = get_post_arg('motives', '').strip().split('\n')
    if len(params['motives']) == 1 and not params['motives'][0]:
        params['motives'] = []
    set_params_for_form(params)
    
    params['rhymed'] = get_post_arg('rhymed', '')
    params['poem_length'] = get_post_arg('poem_length', '')
    params['old_style'] = get_post_arg('old_style', '')

    params['min_meaning'] = float(get_post_arg('min_meaning', '0.7', True))
    params['max_unk'] = float(get_post_arg('max_unk', '0.05', True))
    params['max_tries'] = int(get_post_arg('max_tries', '1', True))
    if params['max_tries'] < 1:
        params['max_tries'] = 1
    
    params['add_random_word'] = bool(get_post_arg('add_random_word', False))
    if params['add_random_word']:
        with open('nouns.txt') as nouns:
            params['random_word'] = random.choice(nouns.readlines()).rstrip('\n')

    # Only instruct model prompts use reference poems for the author style.
    if params.get('author_name') and is_instruct_model(params['modelspec']):
        NUM_EXAMPLES = 5
        db = get_db()
        select = 'SELECT poems.id, poems.title, poems.body FROM poems, books WHERE poems.author=? AND books.id=poems.book_id'
        if params['collection_style']:
            sql = select + ' AND books.title=?'
            poems = db.execute(sql, (params['author_name'],params['collection_style'])).fetchall()
        elif params['author_name'] in collectionsByAuthor:
            collections = collectionsByAuthor[params['author_name']]
            placeholders = ','.join('?' for _ in collections)
            sql = select + f' AND books.title IN ({placeholders})'
            poems = db.execute(sql, (params['author_name'],*collections)).fetchall()
        else:
            sql = 'SELECT id, title, body FROM poems WHERE author=?'
            poems = db.execute(sql, (params['author_name'],)).fetchall()
        
        selected_poems = random.sample(poems, min(NUM_EXAMPLES, len(poems)))
        params['examples'] = [
            f"{poem['title']}\n\n{poem2text(poem)}"
            for poem in selected_poems
        ]
        params['example_poems'] = [
            {'title': poem['title'], 'poemid': poem['id']}
            for poem in selected_poems
        ]

    if params['frontend'] in CACHED_FRONTENDS:
        # serve a cached poem instantly and regenerate a fresh one in the background
        data = poem_cache.serve_from_cache(params, generuj_poem)
    else:
        data = generuj_poem(params)
    
    return return_accepted_type_for_poemid(data)

@app.route("/regen", methods=['GET', 'POST'])
def call_regenerate_line():
    poemid = get_post_arg('poemid')
    badline = get_post_arg('badline')
    data = get_poem_by_id(poemid)
    plaintext = poem2text_with_header(data, includeid=False)
    
    app.logger.info("REGENERATE LINE [poemid=%s]: %s", data['id'], badline)

    system = "You are a Czech professional poet and post-editor. You can improve existing poems by suggesting better lines that fit well the existing poem."
    prompt = f"I will ask you to improve a Czech poem by replacing the following old line with a new line that is better, makes more sense, and fits well the theme as well as the format of the poem. It should keep the metre and rhyming according to the original poem. This is the old line to be replaced:\n{badline}\n\nHere is the full text of the Czech poem:\n\n{plaintext}\n\nTry to improve the poem by suggesting a better line instead of the following old line:\n{badline}\n\nThe new line should fit nicely the theme and format of the poem. It should keep the metre and rhyming of the old line if the old line rhymes well within the poem. The ending of the new line should thus be similar to how the old line ends, the new line should rhyme with the old line. Write only the new line to use instead of the old line, do not write anything else.\nNew line to use instead of the old line:\n"
    
    modelspec = 'fast'
    if 'geninput' in data and 'modelspec' in data['geninput'] and data['geninput']['modelspec'] == 'good':
        modelspec = 'good'
    newline = generate_with_openai_simple(
        prompt, system, model=resolve_modelspec(modelspec), max_tokens=70000)

    # copy but replace the badline with newline
    newdata = {
            'plaintext': data['plaintext'].replace(badline, newline),
            'rawtext': data['rawtext'] + "\n\n" + f"REGENERATED LINE '{badline}' INTO '{newline}'",
            'geninput': data['geninput'],
            'title': data['title'],
            'author_name': data['author_name'],
            }
    store(newdata)
    app.logger.info(
        "REGENERATED LINE [poemid=%s] source_poemid=%s: %s",
        newdata['id'], data['id'], newline)
    
    return return_accepted_type_for_poemid(newdata)
 

@app.route("/show", methods=['GET', 'POST'])
def call_show():
    data = get_poem_by_id(random_if_no_id=True)
    if data:
        if password_auth.authenticated():
            data = dict(data, copyrighted=0)
            # Dedicated audit log contains no password or password fragment.
            with open(PWDLOG, 'a') as outfile:
                print(datetime.now().strftime("%Y-%m-%d %H:%M:%S ") + str(data['id']),
                      file=outfile)
        elif data.get('copyrighted'):
            # Whitelist fields: body, verses, translations and raw analysis can
            # otherwise expose the complete poem even if plaintext is shortened.
            preview = poem2text(data).split('\n', 1)[0][:20] + '...'
            message = 'Plný text této básně je chráněn autorskými právy.'
            data = {key: data[key] for key in
                    ('id', 'title', 'author_name', 'copyrighted') if key in data}
            data.update(plaintext=preview + '\n\n' + message,
                        verses=[{'text': preview}], copyright_notice=message)
        return return_accepted_type_for_poemid(data, 'show_poem_html.html')
    else:
        return return_error('The requested poem does not exist.', get_post_arg('poemid'), 404)

@app.route("/showlist", methods=['GET', 'POST'])
def call_showlist():
    with get_db() as db:
        sql = 'SELECT COUNT(id) as count, author FROM poems GROUP BY author ORDER BY count DESC'
        result = db.execute(sql).fetchall()
    assert result != None, "Database result is empty"
    html = render_template('showlist.html', rows=result)
    text = "\n".join([f"{row['count']}x {row['author']}" for row in result])
    data = [dict(row) for row in result]
    return return_accepted_type(text, data, html)

@app.route("/showlistgen", methods=['GET', 'POST'])
def call_showlistgen():
    poemids = listgen()
    poemids.sort(reverse=True)
    def int_arg(key, default, minimum):
        try:
            return max(minimum, int(get_post_arg(key, default, True)))
        except ValueError:
            return default
    per_page = min(int_arg('per_page', LIST_PER_PAGE, 1), 1000)
    pages = max(1, -(-len(poemids) // per_page))
    page = min(int_arg('page', 1, 1), pages)
    poemids = poemids[(page - 1) * per_page:page * per_page]
    poems = [{'id': poemid, 'preview': poem_preview(poemid)} for poemid in poemids]
    html = render_template('showlistgen.html', poems=poems, page=page,
                           pages=pages, per_page=per_page)
    text = "\n".join(f"{p['id']}\t{p['preview']}" for p in poems)
    return return_accepted_type(text, poems, html)

@app.route("/showauthor", methods=['GET', 'POST'])
def call_showauthor():
    author = get_post_arg('author', 'Sova, Antonín', True)
    text = [author]
    with get_db() as db:
        sql = 'SELECT id, title, book_id, body FROM poems WHERE author=?'
        poems = db.execute(sql, (author,)).fetchall()
        data = []
        text.append("SBÍRKY:")
        for book_id, p in groupby(poems, lambda p: p[2]):
            book = db.execute('SELECT title, year FROM books WHERE id = ?', (book_id,)).fetchone()
            # TODO sort poems according to corpus_id
            data.append({'book': book, 'poems': list(p)})
            text.append(f"{book['title'], book['year']}")
        text.append("BÁSNĚ:")
        text.extend([f"{poem['id']}: {poem['title']}" for poem in poems])
    data.sort(key=lambda x: x['book'][1])
    html = render_template('showauthor.html', author=author, rows=data)
    
    # TODO JSON to nevrací
    return return_accepted_type("\n".join(text), {'author': author, 'books': data}, html)

import math
RYMY = "ABCDEFGHIJKLMNOPQRSTUVABCDEFGHIJKLMNOPQRSTUVABCDEFGHIJKLMNOPQRSTUVABCDEFGHIJKLMNOPQRSTUVABCDEFGHIJKLMNOPQRSTUV"
@app.route("/typfeatures", methods=['GET', 'POST'])
def call_typfeatures():
    author = get_post_arg('author', '')
    if author:
        authors = [author]
    else:
        authors = [
            'Mácha, Karel Hynek',
            'Erben, Karel Jaromír',
            'Neruda, Jan',
            'Hálek, Vítězslav',
            'Březina, Otokar',
            'Karásek ze Lvovic, Jiří',
            'Hlaváček, Karel',
            'Gellner, František',
            'Bezruč, Petr',
            ]

    # output per author
    outputs = dict()
    # count per author
    words = dict()
    # total count per author
    words_total = dict()
    # 1 per author
    words_doccounts = Counter()
        
    for author in authors:
        # output
        text = []
        
        data = []
        with get_db() as db:
            sql = 'SELECT id, title, book_id, body, motives FROM poems WHERE author=?'
            poems = db.execute(sql, (author,)).fetchall()
            for book_id, p in groupby(poems, lambda p: p[2]):
                book = db.execute('SELECT title, year FROM books WHERE id = ?', (book_id,)).fetchone()
                data.append({'book': book, 'poems': list(p)})

        metres = Counter()
        rhymes = Counter()
        words[author] = Counter()
        motives = Counter()
        for book in data:
            title = book['book']
            for poem in book['poems']:
                body = poem['body']
                metre = list(body[0]["metre"].keys())[0]
                metres[metre] += 1
                
                rhyme = []
                stanza = 0
                for verse in body:
                    if verse["stanza"] != stanza:
                        rhyming = [x for x in rhyme if x]
                        m = min(rhyming) if rhyming else 0
                        n = [RYMY[x-m] if x else 'X' for x in rhyme]
                        rhymes[''.join(n)] += 1
                        rhyme = []
                        stanza = verse["stanza"]
                    rhyme.append(verse["rhyme"])

                    for word in verse["words"]:
                        words[author][word['lemma']] += 1

                # motives
                m = poem['motives']
                if m:
                    motives.update(json.loads(m))
        

        words_total[author] = sum(words[author].values())
        for word in words[author]:
            words_doccounts[word] += 1

        text.append(f'==== {author} ====')
        text.append('')
        
        text.append('== Básně a sbírky ==')
        text.append(f"{len(poems)} básní v {len(data)} sbírkách")
        text.append('')

        text.append('== Metrum (top 4) ==')
        total = len(poems)
        for (metre, count) in metres.most_common(4):
            text.append(f"{100*count/total:.0f}% {metre} ({count}x)")
        text.append(f'...celkem {len(metres)} různých')
        text.append('')

        text.append('== Rýmová schémata (top 10, po stanzách) ==')
        total = sum(rhymes.values())
        for (rhyme, count) in rhymes.most_common(10):
            text.append(f"{100*count/total:.0f}% {rhyme} ({count}x)")
        text.append(f'...celkem {len(rhymes)} různých')
        text.append('')

        text.append('== Motivy (top 10) ==')
        total = len(poems)
        for (mot, count) in motives.most_common(10):
            text.append(f"{100*count/total:.0f}% {mot} ({count}x)")
        text.append(f'...celkem {len(motives)} různých')
        text.append('')

        #text.append('== Slova (top 50) ==')
        #total = len(poems)
        #for (word, count) in words[author].most_common(50):
        #    text.append(f"{100*count/words_total[author]:.0f}% {word} ({count}x)")
        #text.append(f'...celkem {len(words[author])} různých')
        #text.append('')

        text.append('')
        text.append('')

        outputs[author] = text

    # for all authors
    idf = dict()
    for word in words_doccounts:
        idf[word] = math.log(len(authors) / words_doccounts[word])

    for author in authors:
        outputs[author].append('== typická slova TF.IDF (top 40) ==')
        tfidf = Counter()
        for word in words[author]:
            tfidf[word] = words[author][word] / words_total[author] * idf[word]
        for word, score in tfidf.most_common(40):
            outputs[author].append(f'{word} ({words[author][word]}x) (tf.idf={score*10000:.2f})')
        outputs[author].append('')

    result = "\n".join(["\n".join(outputs[author]) for author in outputs])


    # TODO return_accepted_type -- now only text
    return Response(result, mimetype='text/plain')

def guess_form(data):
    form = ''
    if 'measures' in data:
        if sum(data['measures']['verses_in_stanzas']) == 14:
            # pro sonet ignorujeme členění do slok
            form = 'sonet'
        elif len(data['measures']['verses_in_stanzas']) == 1:
            # jedna sloka: může to být haiku či limerik
            if (
                data['measures']['verses_in_stanzas'][0] == 3
                and data['measures']['syllables_in_verses'] == [[5, 7, 5]]
            ):
                form = 'haiku'
            elif (
                data['measures']['verses_in_stanzas'][0] == 5
                and data['measures']['syllables_in_verses'][0][0]
                > data['measures']['syllables_in_verses'][0][2]
                and ''.join(data['measures']['rhyme_scheme'][0])
                in ('AABBA', 'AAAAA')
            ):
                form = 'limerik'
    return form

# can be called from input on main page -> no id
@app.route("/analyze", methods=['GET', 'POST'])
def call_analyze():
    data = get_poem_by_id()
    if data is None:
        data = get_data_tta()
    reanalyze = get_post_arg('reanalyze', default=False, nonempty=True)
    
    if not data.get('plaintext', ''):
        raise ExceptionPoemInvalid("Text must not be empty!")
    
    full = bool(get_post_arg('full', False))
    
    if 'body' in data and not reanalyze:
        # no need to analyze, already analyzed
        # either explicitly by /analyze
        # or within get_poem_by_id()
        pass
    else:
        if 'id' not in data:
            data['id'] = text2id(data['plaintext'])
        g.poemid = data['id']
        request = {'text': data['plaintext'], 'measures': True, 'full': full}
        if 'geninput' in data:
            # is generated: pass the requested scheme/metre as hints
            for key in ('rhyme_scheme', 'metre'):
                if data['geninput'].get(key, ''):
                    request[key] = data['geninput'][key]
        result = analyze_zmq(request, poemid=data['id'])
        data['body'] = result['body']
        data['measures'] = result['measures']
        # the LLM meaning score is made here, not in the worker
        # data['measures']['chatgpt_meaning'] = measure_meaning(data['plaintext'])
        if 'schemes' in data and data['schemes']['form']:
            # form is annotated in data
            data['measures']['form'] = data['schemes']['form']
        else:
            data['measures']['form'] = guess_form(data)
        store(data)

    if full:
        return return_accepted_type_for_poemid(data)
    else:
        return return_accepted_type(
            "\n".join(
                f"{key}: {' '.join('-'.join(map(str, item)) if isinstance(item, list) else str(item) for item in value) if isinstance(value, list) else value}"
                for key, value in data["measures"].items()
            ),
            {'measures': data['measures']},
            redirect_for_poemid(data['id']))


@app.route("/genmotives", methods=['GET', 'POST'])
def call_genmotives():
    poemid = get_post_arg('poemid')
    data = get_poem_by_id(poemid)
    regenerate = get_post_arg('regenerate', default=False, nonempty=True)

    filename = f'static/genmotives/{poemid}.txt'

    if regenerate or not os.path.exists(filename):
        basne = 'básně'
        if data['title'] and not 'Bez názvu' in data['title']:
            basne = f"básně {data['title']}"
        system = f"Jste literární vědec se zaměřením na poezii. Vaším úkolem je určit až 5 hlavních témat {basne}. Napište pouze tato témata, nic jiného, každé na samostatný řádek. Takto:\n 1. A\n 2. B\n 3. C"
        
        motives = generate_with_openai_simple(poem2text(data), system)
        
        with open(filename, 'w') as outfile:
            print(motives, file=outfile)
    else:
        with open(filename, 'r') as infile:
            motives = infile.read()
        
    return return_accepted_type(motives,
            {'motives': motives.split("\n")},
            redirect_for_poemid(poemid)
            )

def guessmood(data):
    basne = 'básně'
    if data['title'] and not 'Bez názvu' in data['title']:
        basne = f"básně {data['title']}"
    
    system = f"Jsi literární vědec se zaměřením na poezii. Urči převládající náladu {basne}. Na výběr máš z následujících možností: 'veselá', 'smutná', 'žádná'. Přečti si báseň a odhadni, jakou náladu vyjadřuje, jakou emoci vyvolává ve čtenáři. Zaměř se jak na slova povrchově považovaná za smutná či veselá, tak na celkový obsah a sdělení básně. Pokud se báseň nejeví primárně ani jako smutná, ani jako veselá, odpověz 'žádná'. Na výstup vypiš pouze slovo veselá nebo smutná nebo žádná. Následuje text básně."
    before = '<poem>\n'
    after = '\n</poem>\nTo byla báseň. Nyní urči její převládající náladu jakou veselou, smutnou, či není žádná převládající nálada. Odpověď pouze jedním slovem: veselá/smutná/žádná.'
    
    mood = generate_with_openai_simple(before+poem2text(data)+after, system)
    if mood not in ['veselá', 'smutná', 'žádná']:
        app.logger.warning(
            'Nepovolená nálada [poemid=%s] u %s: %s',
            data.get('id', '-'), basne, mood)
        mood = 'žádná'
    
    return mood

@app.route("/guessmood", methods=['GET', 'POST'])
def call_guessmood():
    poemid = get_post_arg('poemid')
    data = get_poem_by_id(poemid)
    regenerate = get_post_arg('regenerate', default=False, nonempty=True)

    filename = f'static/mood/{poemid}.txt'

    if regenerate or not os.path.exists(filename):
        mood = guessmood(data)
        with open(filename, 'w') as outfile:
            print(mood, file=outfile)
    else:
        with open(filename, 'r') as infile:
            mood = infile.read()
        
    return return_accepted_type(mood,
            {'mood': mood},
            redirect_for_poemid(poemid)
            )

@app.route("/processopenai", methods=['GET', 'POST'])
def call_processopenai():
    poemid = get_post_arg('poemid')
    data = get_poem_by_id(poemid)
    model = get_post_arg('modelspec', 'gpt-4o-mini')
    
    if not 'openai' in data:
        data['openai'] = []

    
    prompt = get_post_arg('openaiprompt')
    output = generate_with_openai_simple(poem2text_with_header(data, False), prompt)
    data['openai'].append({'model': model, 'prompt': prompt, 'output': output})
    store(data)
    
    return return_accepted_type(
            data['openai'][-1]['output'],
            data['openai'][-1],
            redirect_for_poemid(poemid)
            )

@app.route("/translate", methods=['GET', 'POST'])
def call_translate():
    poemid = get_post_arg('poemid')
    data = get_poem_by_id(poemid)
    
    if not 'translations' in data:
        data['translations'] = {}
    
    language = get_post_arg('language', 'sk')

    if language == 'sk':
        response = requests.post(
            'https://lindat.mff.cuni.cz/services/rest/cesilko/translate',
            data={'data': poem2text(data).replace("\n", "\n\n")}
            )
        response.raise_for_status()
        response.encoding='utf8'
        data['translations']['sk'] = html.unescape(response.json()['result'])
    else:
        response = requests.post(
            'http://lindat.mff.cuni.cz/services/translation/api/v2/models/cs-uk',
            data={'input_text': poem2text(data)},
            headers={"accept": "text/plain"}
            )
        response.raise_for_status()
        response.encoding='utf8'
        data['translations'][language] = response.text

    store(data)
    
    return return_accepted_type(
            data['translations'][language],
            data['translations'][language],
            redirect_for_poemid(poemid)
            )

@app.route("/genimage", methods=['GET', 'POST'])
def call_genimage():
    poemid = get_post_arg('poemid')
    data = get_poem_by_id(poemid)
    if data['title'] and not 'Bez názvu' in data['title']:
        prompt = f"Vygeneruj obrázek '{data['title']}', ilustrující toto: {poem2text(data)}"
    else:
        prompt = f"Vygeneruj obrázek, ilustrující toto: {poem2text(data)}"
    
    image_description = generate_image_with_openai(prompt, f'static/genimg/{poemid}.png')
    
    with open(f'static/genimg/{poemid}.txt', 'w') as outfile:
        print(image_description, file=outfile)
    
    url = url_for('static', filename=f'genimg/{poemid}.png')
    return return_accepted_type(url,
            {'url': url, 'description': image_description},
            redirect_for_poemid(poemid)
            )

from gtts import gTTS
@app.route("/gentts", methods=['GET', 'POST'])
def call_gentts():
    poemid = get_post_arg('poemid')
    data = get_poem_by_id(poemid)
    filename = f'static/gentts/{poemid}.mp3'
    text = poem2text_with_header(data, includeid=False, includeauthor=False)
    tts = gTTS(text, lang='cs', tld='cz', slow=True)
    tts.save(filename)
    
    url = url_for('static', filename=f'gentts/{poemid}.mp3')
    return return_accepted_type(url,
            {'url': url},
            redirect_for_poemid(poemid)
            )

### SEARCH ###

SEARCH_DEFAULT_PER_PAGE = 20
SEARCH_MAX_PER_PAGE = 200
SEARCH_MAX_SNIPPETS = 5
SEARCH_CACHE_SIZE = 64
# multiline mode: ^ and $ match the start and end of a verse
REGEX_FLAGS = '(?m)'

# SQL expression that rebuilds the poem's plain text (verses joined by
# newlines) from the JSON body. Searching in this instead of in the raw JSON
# means that JSON keys and metre/rhyme annotations ("text", "stanza", "T",
# "J", ...) do not match, and that quotes and other JSON-escaped characters
# match as they appear in the poem.
POEM_TEXT_SQL = (
    "(SELECT group_concat(coalesce(json_extract(j.value, '$.text'), ''), char(10))"
    " FROM (SELECT value FROM json_each(poems.body) ORDER BY key) AS j)"
)

def poem_verses_text(body):
    """Same text as POEM_TEXT_SQL, built from the parsed body."""
    return '\n'.join(verse.get('text') or '' for verse in body)

def parse_bool_arg(key, default=False):
    value = get_post_arg(key)
    if value is None:
        return default
    return str(value).strip().lower() not in ('', '0', 'false', 'no', 'off', 'none')

def parse_int_arg(key, default, minimum=None, maximum=None):
    try:
        value = int(get_post_arg(key, default))
    except (TypeError, ValueError):
        value = default
    if minimum is not None:
        value = max(minimum, value)
    if maximum is not None:
        value = min(maximum, value)
    return value

def escape_like(text):
    """Escape LIKE wildcards so that the query is matched literally."""
    return text.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')

def json_stores_verbatim(text):
    """True if the text appears unchanged inside a JSON string (bodies are
    stored with ensure_ascii=False, so only quotes, backslashes and control
    characters are escaped)."""
    return not any(c in '"\\' or ord(c) < 32 for c in text)

# (query, use_regex) -> sorted list of matching poem ids; the full scan of the
# corpus takes a while, so pages of the same query are served from here
_search_cache = OrderedDict()

def search_poem_ids(db, query, use_regex, search_json=False):
    """IDs of poems matching the query in their text, or, with search_json,
    in the raw JSON body (including the metre/rhyme annotations)."""
    key = (query, use_regex, search_json)
    if key in _search_cache:
        _search_cache.move_to_end(key)
        return _search_cache[key]

    if search_json and use_regex:
        sql = "SELECT id FROM poems WHERE body REGEXP ? ORDER BY id"
        params = (REGEX_FLAGS + query,)
    elif search_json:
        sql = "SELECT id FROM poems WHERE body LIKE ? ESCAPE '\\' ORDER BY id"
        params = (f'%{escape_like(query)}%',)
    elif use_regex:
        sql = f"SELECT id FROM poems WHERE {POEM_TEXT_SQL} REGEXP ? ORDER BY id"
        params = (REGEX_FLAGS + query,)
    else:
        pattern = f'%{escape_like(query)}%'
        text_condition = f"{POEM_TEXT_SQL} LIKE ? ESCAPE '\\'"
        if json_stores_verbatim(query):
            # Rebuilding the text from JSON for every poem is slow, so first
            # prefilter cheaply on the raw JSON: the verse text appears in it
            # verbatim unless it contains characters that JSON escapes.
            sql = f"SELECT id FROM poems WHERE body LIKE ? ESCAPE '\\' AND {text_condition} ORDER BY id"
            params = (pattern, pattern)
        else:
            sql = f"SELECT id FROM poems WHERE {text_condition} ORDER BY id"
            params = (pattern,)
    ids = [row['id'] for row in db.execute(sql, params)]

    _search_cache[key] = ids
    while len(_search_cache) > SEARCH_CACHE_SIZE:
        _search_cache.popitem(last=False)
    return ids

def find_match_spans(text, query, use_regex):
    """Return (start, end) spans of the query in the text."""
    try:
        if use_regex:
            # the SQL side uses the Rust regex crate; its syntax mostly
            # overlaps with Python's, but not entirely
            pattern = re.compile(REGEX_FLAGS + query)
        else:
            # LIKE is case-insensitive
            pattern = re.compile(re.escape(query), re.IGNORECASE)
    except re.error:
        return []
    return [(m.start(), m.end()) for m in pattern.finditer(text) if m.end() > m.start()]

def highlight_matches(text, spans, max_lines=SEARCH_MAX_SNIPPETS):
    """Return the verses containing a match, with matches wrapped in <mark>."""
    lines = []
    pos = 0
    for line in text.split('\n'):
        start, end = pos, pos + len(line)
        pos = end + 1
        line_spans = [(max(s, start) - start, min(e, end) - start)
                      for s, e in spans if s < end and e > start]
        if not line_spans:
            continue
        out = Markup('')
        cur = 0
        for s, e in line_spans:
            s = max(s, cur)
            if e <= s:
                continue
            out += escape(line[cur:s]) + Markup('<mark>') + escape(line[s:e]) + Markup('</mark>')
            cur = e
        out += escape(line[cur:])
        lines.append(out)
        if len(lines) >= max_lines:
            break
    return lines

def highlight_context(text, spans, context=60, max_snippets=SEARCH_MAX_SNIPPETS):
    """Return snippets of text around each match (for the one-line JSON),
    with the match wrapped in <mark>."""
    snippets = []
    for s, e in spans[:max_snippets]:
        before, after = max(0, s - context), min(len(text), e + context)
        snippet = Markup('')
        if before > 0:
            snippet += Markup('…')
        snippet += escape(text[before:s]) + Markup('<mark>') + escape(text[s:e]) + Markup('</mark>') + escape(text[e:after])
        if after < len(text):
            snippet += Markup('…')
        snippets.append(snippet)
    return snippets

def pagination_pages(page, pages, around=2):
    """Page numbers to link to, None marks a gap: 1 ... 5 6 [7] 8 9 ... 42"""
    numbers = sorted(set([1, pages] + [p for p in range(page - around, page + around + 1) if 1 <= p <= pages]))
    result = []
    for number in numbers:
        if result and number - result[-1] > 1:
            result.append(None)
        result.append(number)
    return result

@app.route("/search", methods=['GET', 'POST'])
def call_search():
    query = get_post_arg('query', '')
    use_regex = parse_bool_arg('use_regex')
    search_json = get_post_arg('target', 'text') == 'json'
    per_page = parse_int_arg('per_page', SEARCH_DEFAULT_PER_PAGE, 1, SEARCH_MAX_PER_PAGE)
    page = parse_int_arg('page', 1, 1)

    error = None
    ids = []
    if not query.strip():
        error = "Zadejte hledaný text."
    else:
        try:
            with get_db() as db:
                ids = search_poem_ids(db, query, use_regex, search_json)
        except sqlite3.OperationalError as e:
            # most likely an invalid regular expression
            error = f"Vyhledávání se nezdařilo: {e}"

    total = len(ids)
    pages = max(1, math.ceil(total / per_page))
    page = min(page, pages)
    page_ids = ids[(page - 1) * per_page:page * per_page]

    results = []
    if page_ids:
        with get_db() as db:
            placeholders = ','.join('?' for _ in page_ids)
            # CAST gives the raw JSON string, without the registered "json" column converter
            sql = f'SELECT id, title, author, author_name, body, CAST(body AS TEXT) AS body_json FROM poems WHERE id IN ({placeholders})'
            rows = {row['id']: row for row in db.execute(sql, page_ids).fetchall()}
        for poemid in page_ids:
            poem = dict(rows[poemid])
            text = poem_verses_text(poem['body'])
            if search_json:
                spans = find_match_spans(poem['body_json'], query, use_regex)
                matches = [poem['body_json'][s:e] for s, e in spans]
                snippets = highlight_context(poem['body_json'], spans)
            else:
                spans = find_match_spans(text, query, use_regex)
                matches = [text[s:e] for s, e in spans]
                snippets = highlight_matches(text, spans)
            results.append({
                'id': poem['id'],
                'author': poem['author'],
                'author_name': poem['author_name'],
                'title': poem['title'],
                'body': poem['body'],
                'text': text,
                'matches': matches,
                'snippets': snippets,
                })

    status = 400 if error else 200
    html = render_template('show_search_result.html',
            query=query, use_regex=use_regex, search_json=search_json, error=error,
            results=results, total=total,
            page=page, pages=pages, per_page=per_page,
            page_numbers=pagination_pages(page, pages),
            per_page_options=[20, 50, 100, SEARCH_MAX_PER_PAGE])
    json_result = {
            'query': query,
            'use_regex': use_regex,
            'target': 'json' if search_json else 'text',
            'error': error,
            'total': total,
            'page': page,
            'pages': pages,
            'per_page': per_page,
            'results': [{k: v for k, v in result.items() if k != 'snippets'} for result in results],
            }
    text_lines = [error] if error else [f"# {total} výsledků, stránka {page}/{pages}"]
    text_lines += [f"{result['id']} ({result['author']}: {result['title']})" for result in results]
    return return_accepted_type("\n".join(text_lines), json_result, html, status)

@app.route("/openaigenerate", methods=['GET', 'POST'])
def call_generate_openai():
    prompt = get_post_arg('prompt', 'Máte rádi ptakopysky?')
    result = generate_with_openai_simple(prompt)
    return render_template('openaigenerate.html', prompt=prompt, result=result)

CONTINUATION_DEFAULT_MODELSPEC = 'google/gemini-3.5-flash'
CONTINUATION_MAX_N = 10

CONTINUATION_SYSTEM = "Jsi zkušený český básník. Pomáháš autorovi psát báseň: navrhuješ slova, kterými by rozepsaný text mohl bezprostředně pokračovat."

def continuation_prompt(prefix, syllables_count, rhyme_scheme, n, exclude):
    parts = []
    if prefix.strip():
        parts.append("Toto je začátek básně; končí přesně tam, kde autor přestal psát:\n<basen>\n"
                + prefix + "</basen>")
        parts.append("Navrhni slovo, které by v básni mohlo následovat jako bezprostředně další slovo. Pokud text končí uprostřed verše, navržené slovo pokračuje v tomto verši; pokud text končí koncem řádku, navržené slovo začíná nový verš.")
    else:
        parts.append("Autor začíná psát novou báseň. Navrhni slovo, kterým by báseň mohla začínat.")
    if rhyme_scheme:
        parts.append(f"Báseň má mít rýmové schéma {rhyme_scheme} (schéma se opakuje v každé další sloce). Navrhuj slova tak, aby bylo možné verše dokončit v souladu se schématem; slovo, které uzavírá verš, se musí správně rýmovat.")
    if syllables_count:
        if isinstance(syllables_count, list):
            parts.append("Verše mají mít postupně tyto počty slabik (dále se opakují): "
                    + ' '.join(str(s) for s in syllables_count) + ".")
        else:
            parts.append(f"Každý verš má mít {syllables_count} slabik.")
        parts.append("Navrhuj slova, která se vejdou do zbývajících slabik verše a po kterých půjde verš dokončit s předepsaným počtem slabik.")
    if exclude:
        parts.append("Nenavrhuj tato slova: " + ', '.join(exclude) + ".")
    slova = ("vhodné slovo" if n == 1
            else f"{n} různá vhodná slova" if n < 5
            else f"{n} různých vhodných slov")
    parts.append(f"Navrhni {slova}. Odpověz pouze JSON polem řetězců, bez jakéhokoli dalšího textu, takto:\n[\"slunce\", \"měsíc\", \"hvězdy\"]")
    return "\n\n".join(parts)

def parse_continuation_words(output):
    if not output:
        return []
    match = re.search(r'\[.*?\]', output, re.DOTALL)
    if not match:
        return []
    try:
        items = json.loads(match.group(0))
    except (json.JSONDecodeError, ValueError):
        return []
    if not isinstance(items, list):
        return []
    return [item.strip() for item in items
            if isinstance(item, str) and item.strip()]

def generate_continuations(prefix, syllables_count, rhyme_scheme, n, modelspec):
    words = []
    # one retry to top up if the first call yields fewer than n usable words
    for attempt in range(2):
        if len(words) >= n:
            break
        prompt = continuation_prompt(
                prefix, syllables_count, rhyme_scheme, n - len(words), words)
        output = generate_with_openai(
                [{"role": "system", "content": CONTINUATION_SYSTEM},
                 {"role": "user", "content": prompt}],
                model=modelspec, max_tokens=4000, temperature=1)
        for word in parse_continuation_words(output):
            if word not in words:
                words.append(word)
    return words[:n]

@app.route("/continuation", methods=['GET', 'POST'])
def call_continuation():
    prefix = get_post_arg('prefix', '')
    rhyme_scheme = get_post_arg('rhyme_scheme', '')
    # accept both space- and comma-separated lists, e.g. "8 6 8 6" or "8,6,8,6"
    syllables_count = int_or_intlist(re.sub(
            r'[,\s]+', ' ', get_post_arg('syllables_count', '0', True)).strip())
    n = int(get_post_arg('n', '3', True))
    n = max(1, min(n, CONTINUATION_MAX_N))
    modelspec = get_post_arg('modelspec', CONTINUATION_DEFAULT_MODELSPEC,
            nonempty=True)

    words = generate_continuations(
            prefix, syllables_count, rhyme_scheme, n, modelspec)
    if not words:
        return return_error("Nepodařilo se vygenerovat návrhy pokračování.",
                "model nevrátil žádná použitelná slova", status=502)

    return return_accepted_type(
            "\n".join(words),
            {'continuations': words},
            "<br>\n".join(words))

@app.route("/get_generation_parameters_specification", methods=['GET', 'POST'])
def call_get_generation_parameters_specification():
    schema = GenerationParameters.schema_json(indent=2)
    return return_accepted_type(schema, schema, schema)


@app.route("/get_models", methods=['GET', 'POST'])
def get_models():
    return jsonify(MODELS_CONFIG)


@app.route("/logs", methods=['GET', 'POST'])
def call_logs():
    n = int(get_post_arg('n', '20'))
    backlog = sorted([f for f in os.listdir('logs') if f.startswith('app.')])[-1]
    filenames = ['../autodeploy.log', f"../backend/logs/{backlog}", f"../backend/logs/gen_new.log", f"../backend/logs/analyze.log"]

    result = list()
    for filename in filenames:
        with open(filename) as infile:
            result.append(f'==== {filename} ====\n')
            lines = infile.readlines()
            result.extend(lines[-n:])
            result.append('\n\n')

    text = ''.join(result)
    html = f"<pre>{escape(text)}</pre>"

    return return_accepted_type(text, result, html)


@app.route("/cache_stats", methods=['GET', 'POST'])
def call_cache_stats():
    s = poem_cache.stats()
    lines = [
        "Cache statistics",
        "================",
        f"DB             : {s['db_path']}  ({s['db_size_mb']:.1f} MB)",
        f"Max in flight  : {s['max_in_flight']} (0 = unlimited)",
        f"Running now    : {s['running']}",
        f"Total poems    : {s['total_poems']}",
        f"Distinct combos: {s['distinct_combos']}  (with only 1 poem: {s['starved']})",
        f"Oldest poem    : {s['oldest']}",
        f"Newest poem    : {s['newest']}",
        "",
        "Last 10 requested combinations (most recent first):",
    ]
    if not s['recent']:
        lines.append("  (none yet)")
    for i, (params_json, ts) in enumerate(s['recent'], 1):
        lines.append(f"  {i:>2}. [{ts}] {poem_cache.short_params(params_json)}")
    lines += ["", "Top 10 combinations by pool size:"]
    if not s['top']:
        lines.append("  (none yet)")
    for i, (_k, n, params_json) in enumerate(s['top'], 1):
        lines.append(f"  {i:>2}. N={n:<4} {poem_cache.short_params(params_json or '{}')}")
    return Response("\n".join(lines) + "\n", mimetype='text/plain; charset=utf-8')


@app.route("/testovani", methods=['GET', 'POST'])
def call_tests():
    def get_question(filename, line):
        with open('testovani_data/' + filename) as f:
            lines = f.readlines()
            if line >= len(lines):
                return None
            return json.loads(lines[line])
    def test2res(tst):
        data = zip(tst['otazky'], tst['odpovedi'])
        #return list(data)
        res = {}
        for q, a in data:
            if a == 'A':
                res[q[0][0]] = res.get(q[0][0], 0) + 1
            elif a == 'B':
                res[q[1][0]] = res.get(q[1][0], 0) + 1
            elif a == '=':
                res['='] = res.get('=', 0) + 1
            else:
                assert False, "Invalid answer"
        return tst['jmeno'], res
    def sumres(res, byAuthor=False):
        if byAuthor:
            total = defaultdict(lambda: defaultdict(int))
        else:
            total = defaultdict(int)
        for a, r in res:
            for k, v in r.items():
                if byAuthor:
                    total[a][k] += v
                else:
                    total[k] += v
        if byAuthor:
            total = {k: dict(v) for k, v in total.items()}
        return total
    def counts():
        counts = defaultdict(int)
        for filename in os.listdir('testovani_data/results'):
            with open('testovani_data/results/' + filename) as f:
                data = json.load(f)
                counts[data['test']] += 1
        return counts
    with open('testovani_data/testy') as f:
        testy = f.readlines()
        testy = [t for t in testy if t[0] != '#']
        testy_ids = [t.split(';')[0] for t in testy]
        testy = [t.strip().split(';') for t in testy]
        testy = {t[0] : t[1:] for t in testy}
    tst = get_post_arg('tst')
    if tst:
        # probíhá test
        hlas = get_post_arg('hlas')
        assert hlas, "Hlasování musí být zadáno"
        tst = json.loads(tst)
        tst['odpovedi'].append(hlas)
        if len(tst['odpovedi']) == len(tst['otazky']):
            # test skončil
            filename = text2id(tst['jmeno'])
            with open('testovani_data/results/' + filename + '.json', 'w') as f:
                json.dump(tst, f, ensure_ascii=False, indent=4)
            return render_template('testovani.html', t=tst['test'], hotovo=filename)
        i = len(tst['odpovedi'])
        return render_template('testovani.html',
                               t=tst['test'],
                               qa=get_question(*tst['otazky'][i][0]),
                               qb=get_question(*tst['otazky'][i][1]),
                               tst=json.dumps(tst),
                               instrukce=testy[tst['test']][2],
                               progress=str(len(tst['odpovedi']) + 1) + '/' + str(len(tst['otazky'])),
                               )
    t = get_post_arg('t')
    # neznáme test, zobrazíme rozcestník
    if not t:
        return render_template('testovani.html', testy=testy_ids, pocty=counts())
    # známe test 
    res = get_post_arg('res')
    jmeno = get_post_arg('jmeno')
    if res: # výsledky
        dataset = []
        for filename in os.listdir('testovani_data/results'):
            with open('testovani_data/results/' + filename) as f:
                data = json.load(f)
                if data['test'] == t:
                    dataset.append(data)
        if len(dataset) == 0:
            res = "Zatím nikdo nevyplnil tento test."
            return render_template('testovani.html', t=t, res=res)
        else:
            res = "Výsledky testu:"
            return render_template('testovani.html',
                                   t=t,
                                   res=res,
                                   res_data=sumres([test2res(d) for d in dataset]),
                                   author_data = sumres([test2res(d) for d in dataset], byAuthor=True),
                                   )
    elif jmeno: # vyrobíme nový test
        acka = open('testovani_data/' + testy[t][0]).readlines()
        bcka = open('testovani_data/' + testy[t][1]).readlines()
        # TODO tohle by asi mělo být konfigurovatelné
        if len(acka) == len(bcka):
            # porovnávej spolu básně na stejných pozicích ve fajlech
            # (nové chování, pro situaci kdy básně na stejných pozicích jsou
            # vygenerované se stejnými parametry a tedy jsou porovnatelné)
            ids = random.sample(range(min(len(acka), len(bcka))), 10)
            a_ids = list(zip(repeat(testy[t][0]), ids))
            b_ids = list(zip(repeat(testy[t][1]), ids))
        else:
            # porovnávej náhodné básně (původní chování)
            a_ids = list(zip(repeat(testy[t][0]), random.sample(range(len(acka)), 10)))
            b_ids = list(zip(repeat(testy[t][1]), random.sample(range(len(bcka)), 10)))
        tst=list(zip(a_ids, b_ids))
        for i in range(len(tst)):
            if random.choice([True, False]):
                tst[i] = (tst[i][1], tst[i][0])
        tst = {
            'test': t,
            'jmeno': jmeno,
            'otazky': tst,
            'odpovedi': [],
        }
        return render_template('testovani.html',
                               t=t,
                               qa=get_question(*tst['otazky'][0][0]),
                               qb=get_question(*tst['otazky'][0][1]),
                               tst=json.dumps(tst),
                               instrukce=testy[t][2],
                               progress=str(len(tst['odpovedi']) + 1) + '/' + str(len(tst['otazky'])),
                               )
    else: # formulář na zadání jména
        return render_template('testovani.html', t=t)

HODNOCENI_DATA = 'hodnoceni_data'

@app.route("/hodnoceni", methods=['GET', 'POST'])
def call_hodnoceni():
    def set_path(set_name):
        # only allow a bare set name, no path traversal
        return os.path.join(HODNOCENI_DATA, os.path.basename(set_name) + '.jsonl')
    def list_sets():
        if not os.path.isdir(HODNOCENI_DATA):
            return []
        return sorted(f[:-len('.jsonl')] for f in os.listdir(HODNOCENI_DATA)
                      if f.endswith('.jsonl'))
    def set_len(set_name):
        with open(set_path(set_name)) as f:
            return sum(1 for line in f if line.strip())
    def get_poem(set_name, index):
        with open(set_path(set_name)) as f:
            lines = [line for line in f if line.strip()]
        if index < 0 or index >= len(lines):
            return None
        raw = json.loads(lines[index])
        author = raw.get('author')
        if not (isinstance(author, str) and author.strip()):
            author = None
        else:
            author = author.strip()
        stanzas = []
        for st in raw.get('stanzas', []):
            verses = [{'text': v.get('text', ''),
                       'metre': v.get('metre'),
                       'syllables': v.get('syllables')}
                      for v in st.get('verses', [])]
            stanzas.append({'rhyme_scheme': st.get('rhyme_scheme'),
                            'verses': verses})
        return {'title': raw.get('title') or raw.get('title_answer'),
                'author': author,
                'year': raw.get('year'),
                'form': raw.get('form'),
                'stanzas': stanzas}
    def counts():
        result = defaultdict(int)
        results_dir = os.path.join(HODNOCENI_DATA, 'results')
        if os.path.isdir(results_dir):
            for filename in os.listdir(results_dir):
                if not filename.endswith('.json'):
                    continue
                with open(os.path.join(results_dir, filename)) as f:
                    result[json.load(f)['set']] += 1
        return result
    def aggregate(set_name):
        results = []
        results_dir = os.path.join(HODNOCENI_DATA, 'results')
        if os.path.isdir(results_dir):
            for filename in os.listdir(results_dir):
                if not filename.endswith('.json'):
                    continue
                with open(os.path.join(results_dir, filename)) as f:
                    data = json.load(f)
                    if data['set'] == set_name:
                        results.append(data)
        semantic_vals = []
        author_yes = author_no = 0
        rows = []
        for data in results:
            for i, a in enumerate(data['odpovedi']):
                try:
                    semantic_vals.append(int(a['semantic']))
                except (ValueError, TypeError, KeyError):
                    pass
                if a.get('author_style') == 'yes':
                    author_yes += 1
                elif a.get('author_style') == 'no':
                    author_no += 1
                rows.append({'jmeno': data['jmeno'],
                             'poem': i + 1,
                             'semantic': a.get('semantic'),
                             'versologie': a.get('versologie'),
                             'author_style': a.get('author_style'),
                             'notes': a.get('notes')})
        summary = {
            'Počet odevzdání': len(results),
            'Průměrná smysluplnost': (round(sum(semantic_vals) / len(semantic_vals), 2)
                                      if semantic_vals else '–'),
            'Autorský styl – ano': author_yes,
            'Autorský styl – ne': author_no,
        }
        return summary, rows

    # probíhá hodnocení
    tst = get_post_arg('tst')
    if tst:
        tst = json.loads(tst)
        tst['odpovedi'].append({
            'semantic': get_post_arg('semantic'),
            'versologie': get_post_arg('versologie'),
            'author_style': get_post_arg('author_style'),
            'notes': get_post_arg('notes'),
        })
        total = set_len(tst['set'])
        if len(tst['odpovedi']) >= total:
            # hodnocení skončilo
            results_dir = os.path.join(HODNOCENI_DATA, 'results')
            os.makedirs(results_dir, exist_ok=True)
            filename = text2id(tst['jmeno'])
            with open(os.path.join(results_dir, filename + '.json'), 'w') as f:
                json.dump(tst, f, ensure_ascii=False, indent=4)
            return render_template('hodnoceni.html', set=tst['set'], hotovo=filename)
        i = len(tst['odpovedi'])
        return render_template('hodnoceni.html',
                               set=tst['set'],
                               poem=get_poem(tst['set'], i),
                               tst=json.dumps(tst),
                               progress=str(i + 1) + '/' + str(total))

    set_name = get_post_arg('set')
    # neznáme sadu, zobrazíme rozcestník
    if not set_name:
        return render_template('hodnoceni.html', sets=list_sets(), pocty=counts())
    res = get_post_arg('res')
    jmeno = get_post_arg('jmeno')
    if res: # výsledky
        summary, rows = aggregate(set_name)
        return render_template('hodnoceni.html', set=set_name, res=True,
                               res_summary=summary, res_rows=rows)
    elif jmeno: # nové hodnocení
        tst = {'set': set_name, 'jmeno': jmeno, 'odpovedi': []}
        return render_template('hodnoceni.html',
                               set=set_name,
                               poem=get_poem(set_name, 0),
                               tst=json.dumps(tst),
                               progress='1/' + str(set_len(set_name)))
    else: # formulář na zadání jména
        return render_template('hodnoceni.html', set=set_name)

def get_like_count(poemid):
    filename = f'static/likes/{poemid}.txt'
    if os.path.isfile(filename):
        with open(filename) as infile:
            contents = infile.read()
            try:
                return int(contents)
            except:
                return 0
    else:
        return 0

def set_like_count(poemid, count):
    filename = f'static/likes/{poemid}.txt'
    with open(filename, 'w') as outfile:
        print(count, file=outfile)

@app.route("/add_like", methods=['GET', 'POST'])
def call_add_like():
    poemid = get_post_arg('poemid')
    count = get_like_count(poemid)
    count += 1
    set_like_count(poemid, count)
    return return_accepted_type(str(count), count, str(count))

@app.route("/like_count", methods=['GET', 'POST'])
def call_like_count():
    poemid = get_post_arg('poemid')
    count = get_like_count(poemid)
    return return_accepted_type(str(count), count, str(count))

@app.errorhandler(ExceptionPoemInvalid)
def handle_exception(e):
    app.logger.exception(
        'Invalid poem [poemid=%s]',
        getattr(g, 'poemid', None) or get_post_arg('poemid') or '-')
    return return_error("Báseň nemá správný formát, např. neobsahuje žádný text.", e, 422)

@app.errorhandler(ExceptionPoemDoesNotExist)
def handle_exception(e):
    app.logger.exception(
        'Poem not found [poemid=%s]',
        getattr(g, 'poemid', None) or get_post_arg('poemid') or '-')
    return return_error("Požadovaná báseň neexistuje.", e, 404)

@app.errorhandler(ExceptionAnalysisFailed)
def handle_exception(e):
    app.logger.exception(
        'Analysis failed [poemid=%s]',
        getattr(g, 'poemid', None) or get_post_arg('poemid') or '-')
    return return_error("Analýza básně selhala. Můžete to zkusit znova.", e, 503)

@app.errorhandler(Exception)
def handle_exception(e):
    app.logger.exception(
        'Request failed [poemid=%s]',
        getattr(g, 'poemid', None) or get_post_arg('poemid') or '-')
    return return_error("Došlo k chybě. Můžete to zkusit znova.", e)
