#!/usr/bin/env python3
#coding: utf-8

import sys
import os
import math
import json
import glob
import re
import time
sys.path.append("../kveta")
from kveta import okvetuj
from collections import defaultdict
from openai import OpenAI
sys.path.append("../backend")
from openai_helper import generate_with_openai_simple, generate_with_openai_responses, measure_meaning
from ufal.morphodita import *
import string

class Morphodita:
    def __init__(self):
        # Initialize MorphoDiTa
        filepath = os.path.join(os.path.dirname(__file__),
                'dicts', 'czech-morfflex-pdt-161115.tagger')
        filepath_morpho = os.path.join(os.path.dirname(__file__),
                'dicts', 'czech-morfflex-161115.dict')
        self.tagger = Tagger.load(filepath)
        self.morpho = Morpho.load(filepath_morpho)
        self.forms = Forms()
        self.lemmas = TaggedLemmas()
        self.tokens = TokenRanges()
        self.tokenizer = self.tagger.newTokenizer()

morphodita = Morphodita()

def get_rhyme_scheme(numbers):
    num2id = dict()
    n = 0
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVYZ"
    scheme = []
    
    # nejprve spočítam kolikrát se ve stanze objevuje daný rým
    numcnt = defaultdict(int)
    for num in numbers:
        numcnt[num] += 1

    # mapování čísel na písmenka
    for num in numbers:
        if num == None or numcnt[num] == 1:
            scheme.append('X')
        elif num in num2id:
            scheme.append(num2id[num])
        else:
            num2id[num] = alphabet[n]
            scheme.append(num2id[num])
            n += 1

    return "".join(scheme)

def plechacovina(clusters):
    cluster_to_last_pos = defaultdict(int)
    plechacovina = ""
    pos = 0
    for c in clusters:
        pos += 1
        if not c or c == 'X':
            plechacovina += "0"
        elif cluster_to_last_pos[c] == 0:
            plechacovina += "0"
            cluster_to_last_pos[c] = pos
        else:
            plechacovina += str(pos - cluster_to_last_pos[c])
            cluster_to_last_pos[c] = pos
    return plechacovina


def check_rs(rs, rhyme_scheme, current_stanza_num):
    if rhyme_scheme:
        if isinstance(rhyme_scheme, str):
            return rs == rhyme_scheme
        else:
            assert isinstance(rhyme_scheme, list)
            # TODO tady ještě potřebuju normalizovat to rhyme scheme
            # pokud je to například CDDC tak potřebuju z toho udělat ABBA
            return rs == rhyme_scheme[current_stanza_num % len(rhyme_scheme)]
    else:
        return False

RHYMING_ALPHABET = string.ascii_uppercase[:23] + string.ascii_uppercase[24:]
RHYMING_MODULO = len(RHYMING_ALPHABET)
def get_rhyme_letter(rhyme, nonrhyming='X'):
    if not rhyme:
        return nonrhyming
    else:
        index = (rhyme-1) % RHYMING_MODULO
        return RHYMING_ALPHABET[index]

def get_measures_from_analyzed_poem(poem, parameters=None):
    """Compute measures from an analyzed body (list of verse dicts as returned
    by kveta.okvetuj). parameters: rhyme_scheme, metre (hints for accuracy
    measures), meaning (bool, default True: make the LLM meaning call and
    include 'chatgpt_meaning' in the result)."""
    parameters = dict(parameters or {})

    #if not 'rhyme_scheme' in parameters:
    #    rhyme_scheme = None
    #elif ' ' in parameters['rhyme_scheme']:
    #    rhyme_scheme = parameters['rhyme_scheme'].split(' ')
    #else:
    #    rhyme_scheme = parameters['rhyme_scheme']
    if not 'metre' in parameters:
        parameters['metre'] = None

    unknown_counter = 0
    words_counter = 0
    rhyme_count = 0
    metre_probs_sum = defaultdict(float)
    #metre_probs_rb = defaultdict(float)
    num_syllables_count = defaultdict(int)
    rhyme_schemes = defaultdict(int)
    #syllables_total = 0

    rhyme_scheme_correct = 0
    if 'rhyme_scheme' in parameters:
        # odstran mezery
        rhyme_scheme = parameters['rhyme_scheme'].replace(" ", "")
        plech_scheme = plechacovina(rhyme_scheme)
        # plechacovina
        clusters = [ poem[i]['rhyme'] for i in range(len(poem)) ]
        plech = plechacovina(clusters)
        # spocitej shody
        pos = 0
        for pl in plech:
            # pokud se vycerpal rhyme scheme, jed znovu od zacatku
            if pos == len(plech_scheme):
                 pos = 0
            if pl == plech_scheme[pos]:
                rhyme_scheme_correct += 1
            pos += 1

    current_stanza_num = -1
    current_stanza = []
    word_repetitions = 0
    line_repetitions = 0
    rhyme_scheme_letters = []
    syllables_in_verses = [] 
    verses_in_stanzas = []
    verse_count = 0
    poem_metre = ""
    pismeno2metrum = {'T': 'trochej', 'D': 'daktyl', 'J': 'jamb', 'A': 'amfibrach', 'N': 'volný verš'}
   
    raw_text = ""
    lines_before = dict()
    for i in range(len(poem)):
        syllcount = 0
        raw_text += poem[i]['text'] + "\n"

        # počítám kolik veršů se v rámci sloky opakuje
        if poem[i]['text'].lower() in lines_before:
            line_repetitions += 1
        lines_before[poem[i]['text'].lower()] = 1
        if poem[i]['stanza'] != current_stanza_num:
            lines_before = {}
            rhyme_scheme_letters.append([])
            syllables_in_verses.append([])
            if current_stanza_num >= 0:
                verses_in_stanzas.append(verse_count)
                verse_count = 0
        
        rhyme_scheme_letters[-1].append(get_rhyme_letter(poem[i]['rhyme']))
        
        verse_count += 1
        
        # počítám (mimo jiné) v kolika verších jsou dvě stejná slova po sobě
        is_repetition = 0
        previous_word = ""
        for word in poem[i]['words']:
            if 'is_unknown' in word:
                unknown_counter += 1
            words_counter += 1
            if 'syllables' in word:
                syllcount += len(word['syllables'])
            if word['token'].lower() == previous_word:
                is_repetition = 1
            previous_word = word['token'].lower()
        if is_repetition:
            word_repetitions += 1

        num_syllables_count[syllcount] += 1
        syllables_in_verses[-1].append(syllcount)
        if 'rhyme' in poem[i] and poem[i]["rhyme"] != None:
            rhyme_count += 1
        if 'metre_probs' in poem[i]:
            for m in ['T', 'J', 'D', 'A']:
                if m in poem[i]['metre_probs']:
                    metre_probs_sum[m] += poem[i]['metre_probs'][m]
        if not poem_metre and 'metre' in poem[i]:
            poem_metre = list(poem[i]['metre'].keys())[0]
            if poem_metre in pismeno2metrum.keys():
                poem_metre = pismeno2metrum[poem_metre]
            
        #if 'sections' in poem[i]:
        #    for j, stress in enumerate(poem[i]['sections']):
        #        if j % 2 == 0 or stress == 0:
        #            metre_probs_rb['T'] += 1
        #        if j % 2 == 1 or stress == 0:
        #            metre_probs_rb['J'] += 1
        #        if j % 3 == 0 or stress == 0:
        #            metre_probs_rb['D'] += 1
        #        if j % 3 == 1 or stress == 0:
        #            metre_probs_rb['A'] += 1
        #        syllables_total += 1

        if poem[i]['stanza'] != current_stanza_num:
            if current_stanza:
                
                raw_text += "\n";
                rs = get_rhyme_scheme(current_stanza)
                #if check_rs(rs, rhyme_scheme, current_stanza_num):
                #    rhyme_scheme_correct += 1
                #rhyme_scheme_total += 1
                rhyme_schemes[rs] += 1
                current_stanza = []
            current_stanza_num = poem[i]['stanza']
        current_stanza.append(poem[i]['rhyme'])

        syllable_count_entropy = 0 # unigram entropy on syllable counts
        for c in num_syllables_count:
            syllable_count_entropy -= num_syllables_count[c] / len(poem) * math.log2(num_syllables_count[c] / len(poem))
    
    verses_in_stanzas.append(verse_count)
        
    if current_stanza:
        rs = get_rhyme_scheme(current_stanza)
        #if check_rs(rs, rhyme_scheme, current_stanza_num):
        #    rhyme_scheme_correct += 1
        #rhyme_scheme_total += 1
        rhyme_schemes[rs] += 1

    # smysluplnost (LLM call); skipped when parameters['meaning'] is False
    meaning_num = None
    if parameters.get('meaning', True):
        meaning_num = measure_meaning(raw_text)

    # syntax
    COMPUTE_SYNTAX = False
    if COMPUTE_SYNTAX:
        response = generate_with_openai_simple("Na škále 0 až 10 ohodnoť syntaktickou konzistenci následující básně. Napiš pouze to číslo.\n\n" + raw_text)
        numbers = re.findall(r'\d+', response)
        syntax_num = 5
        if numbers:
            syntax_num = int(numbers[0])
        if syntax_num > 0 and syntax_num <= 10:
            syntax_num /= 10


    result = {'unknown_words': unknown_counter/words_counter,
            'rhyming': rhyme_count / len(poem),
            'rhyme_scheme': rhyme_scheme_letters,
            'rhyme_scheme_accuracy': rhyme_scheme_correct / len(poem),
            'rhyming_consistency': max(rhyme_schemes.values()) / (current_stanza_num + 1),
            'metre_consistency': max(metre_probs_sum.values()) / len(poem),
            'metre_accuracy': metre_probs_sum[parameters['metre']] / len(poem),
            'poem_metre': poem_metre,
            #'metre_consistency_rb': max(metre_probs_rb.values()) / syllables_total,
            'syllable_count_entropy': syllable_count_entropy,
            'syllables_in_verses': syllables_in_verses,
            'verses_in_stanzas': verses_in_stanzas,
            'word_repetitions': word_repetitions / len(poem),
            'line_repetitions': line_repetitions / len(poem),
           }
    if meaning_num is not None:
        result['chatgpt_meaning'] = meaning_num

    if COMPUTE_SYNTAX:
        result['chatgpt_syntax'] = syntax_num

    return result

def get_measures_fast(text, parameters=None):
    """Cheap measures on plain text: MorphoDiTa unknown-word ratio and,
    unless parameters['meaning'] is False, the LLM meaning score."""
    parameters = dict(parameters or {})

    # Pass poem to tokenizer
    morphodita.tokenizer.setText(text)

    word_counter = 0
    unknown_counter = 0

    # Analyze words 
    while morphodita.tokenizer.nextSentence(morphodita.forms, morphodita.tokens):
        for form in morphodita.forms:
            result = morphodita.morpho.analyze(form, morphodita.morpho.GUESSER, morphodita.lemmas)
            if len(form) > 1 or form.isalnum():
                word_counter += 1
                if result == morphodita.morpho.GUESSER:
                    unknown_counter += 1

    result = {'unknown_words': unknown_counter/word_counter}
    if parameters.get('meaning', True):
        result['chatgpt_meaning'] = measure_meaning(text)

    return result


def get_measures(input_txt, parameters=None):
    """Measures from plain text. parameters['nekvetuj'] selects the fast path
    (no kveta analysis); see get_measures_from_analyzed_poem for the rest."""
    parameters = dict(parameters or {})

    #print(time.time(), "MEASURES START")
    if parameters.get('nekvetuj', False):
        measures = get_measures_fast(input_txt, parameters)
    else:
        #print(time.time(), "KVETA START")
        data, k = okvetuj(input_txt)
        #print(time.time(), "KVETA END")
        measures = get_measures_from_analyzed_poem(data[0]["body"], parameters)
    
    #print(time.time(), "MEASURES END")

    return measures

if __name__=="__main__":
    parameters = {}
    if len(sys.argv) >= 3:
        parameters['rhyme_scheme'] = sys.argv[2]
        parameters['metre'] = sys.argv[3]
    with open(sys.argv[1], 'r') as file:
        input_text = ""
        if sys.argv[1].endswith('.json'):
            # convert json to raw txt
            data = json.load(file)
            for s in range(len(data[0]["body"])):
                for l in range(len(data[0]["body"][s])):
                    input_text += data[0]["body"][s][l]["text"] + "\n"
                    input_text += "\n"
        else:
            input_text = file.read()
        
        results = get_measures(input_text, parameters)
        #results = get_measures_fast(input_text, parameters)
        
        print('Unknown words:', results['unknown_words'])
        #print('Rhyming:', results['rhyming'])
        print('Rhyming accuracy:', results['rhyme_scheme_accuracy'])
        print('Rhyming consistency:', results['rhyming_consistency'])
        #print('Metre accuracy:', results['metre_accuracy'])
        print('Metre consistency:', results['metre_consistency'])
        #print('Syllable count entropy:', results['syllable_count_entropy'])
        #print('Gemini meaning:', results['chatgpt_meaning'])
        print('Word repetitions:', results['word_repetitions'])
        print('Line repetitions:', results['line_repetitions'])
        print('syllables_in_verses:', results['syllables_in_verses'])
        print('verses_in_stanzas:', results['verses_in_stanzas'])
        print('Metrum:', results['poem_metre'])
        #print('ChatGPT syntax:', results['chatgpt_syntax'])
        #print('ChatGPT language:', results['chatgpt_language'])
        #print('ChatGPT rhyming:', results['chatgpt_rhyming'])
        #print('ChatGPT metrum:', results['chatgpt_metrum'])

    #print('name', 'unknown_words', 'rhyming', 'rhyme_scheme_accuracy', 'metre_consistency', 'metre_accuracy', 'syllable_count_entropy', 'rhyming_consistency', sep="\t")
    #for path in sys.argv[1:]:
    #    for filename in glob.glob(path):
    #        with open(filename, 'r') as file:
    #            input_text = ""
    #            if filename.endswith('.json'):
    #                # convert json to raw txt
    #                data = json.load(file)
    #                for s in range(len(data[0]["body"])):
    #                    for l in range(len(data[0]["body"][s])):
    #                        input_text += data[0]["body"][s][l]["text"] + "\n"
    #                    input_text += "\n"
    #            else:
    #                input_text = file.read()
    #        try:
    #            results = get_measures(input_text, {})
    #        except:
    #            print('ERROR while processing file:', filename, file=sys.stderr)
    #            raise
    #        print(filename, results['unknown_words'], results['rhyming'], results['rhyme_scheme_accuracy'], results['metre_consistency'], results['metre_accuracy'], results['syllable_count_entropy'], results['rhyming_consistency'], sep="\t")
