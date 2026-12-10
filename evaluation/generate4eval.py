#!/usr/bin/env python3
#coding: utf-8

import sys
import time
import logging

logging.basicConfig(
    format='%(asctime)s %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S',
    level=logging.INFO)

import requests
import json

base_url = 'https://quest.ms.mff.cuni.cz/edupo-api/'
# base_url = 'http://127.0.0.1:5000/'

headers = {"accept": "application/json"}

# base test
# response = requests.get(f"{base_url}/prdel", headers=headers)
# response.encoding='utf8'
# print(response.text)

def generate_poem(data, filename):
    
    start_time = time.perf_counter()
    logging.info(f"Generate with params: {data}")
    response = requests.post(f"{base_url}/gen", data=data, headers=headers)
    # response.encoding='utf8'
    if not response or not 'id' in response.json():
        print(response)
        return {}
    poem = response.json()
    poemid = poem['id']
    logging.info(f"Generated poem {poemid}")
    end_time = time.perf_counter()

    logging.info(f"Analyzing poem {poemid}")
    response = requests.post(f"{base_url}/analyze", data={"poemid": poemid}, headers=headers)
    j = response.json()
    response_mood = requests.post(f"{base_url}/guessmood", data={"poemid": poemid}, headers=headers)
    response_motives = requests.post(f"{base_url}/genmotives", data={"poemid": poemid}, headers=headers)
    j['measures']['mood'] = response_mood.json()['mood']
    j['measures']['motives'] = response_motives.json()['motives']
    j['author_name'] = poem['author_name']
    j['title'] = poem['title']
    print(j)

    # if the analyze fails...
    if not j or not 'measures' in j:
        return {}

    # add time to measures
    j['measures']['time'] = end_time - start_time

    #logging.info(f"Meaning: {j['measures']['chatgpt_meaning']}")
    #logging.info(f"Unknown words: {j['measures']['unknown_words']}")
    #logging.info(f"Rhyming: {j['measures']['rhyming']}")
    #logging.info(f"Rhyming consistency: {j['measures']['rhyming_consistency']}")
    # input parameters jsou v j['geninput']
    
    with open(filename + '.json', 'w') as outfile:
        json.dump(j, outfile, indent=4, ensure_ascii=False)
    with open(filename + '.txt', 'w') as outfile:
        print(poem['plaintext'], file=outfile)
    logging.info(f"Stored poem {poemid}.json and {poemid}.txt")
   
    return j['measures']


#model = 'anthropic/claude-opus-4.7' #'google/gemini-3.5-flash' #'gpt-5.4-nano' # google/gemini-2.5-flash' #'anthropic/claude-sonnet-4.6'#'gpt-5.5' #'gpt-4o-mini' #'google/gemini-3.1-pro-preview' #'gpt-4o-mini'
#model_name = 'claude-opus-4.7' #'gemini-3.5-flash' #'gpt-5.4-nano' #'gemini-2.5-flash' #claude-sonnet-4.6'#'gpt-5.5' #'gpt-4o-mini' #'gemini-3.1-pro-preview' #'gpt-4o-mini'
directory = '/net/projects/EduPo/data/DM_generovane_2026'


poem_counter = 0
poem_rhyming_yes_counter = 0
poem_rhyming_no_counter = 0
avg_measures = {'chatgpt_meaning': 0, 'rhyming_yes': 0, 'rhyming_no': 0, 'unknown_words': 0, 'time': 0}



for modelspec in [ 'new', 'google/gemini-3.5-flash', 'google/gemini-3.1-flash-lite' ]:
    for syllables_count in [ 0 ]: #14, 15, 16, 17 ]:
        #for author in [ '', 'Neruda, Jan', 'Wolker, Jiří', 'Erben, Karel Jaromír', 'Seifert, Jaroslav' ]:
        for author in [ "", "Konstantin Biebl", "Egon Bondy", "Petr Borkovec", "Adam Borzič", "Otokar Březina", "Ivan Diviš", "Karel Jaromír Erben", "Viola Fischerová", "František Gellner", "Vítězslav Hálek",
                        "Karel Hlaváček", "Vladimír Holan", "Václav Hrabě", "Marie Iljašenko", "Ivan Martin Jirous", "Jiří Karásek ze Lvovic", "J. H. Krchovský", "Karel Hynek Mácha", "Radek Malý", "Jan Neruda",
                        "Vítězslav Nezval", "Bohuslav Reynek", "Jaroslav Seifert", "Olga Stehlíková", "Jan Těsnohlídek", "Jiří Wolker" ]:
            for verses_count in [ 0 ]:
                for metre in [ "" ]: #, "T", "J", "D", "N" ]:
                    for rhyme_scheme in [ "" ]: #, "AABB", "ABAB", "ABBA", "XAXA" ]:
                        for form in [ "", 'haiku', 'limerik', 'sonet']:
                            for mood in [ "", "veselá", "smutná" ]:
                                data = {
                                    'modelspec': modelspec, # 'google/gemini-3.1-flash-lite', #'google/gemini-3.5-flash', 'new']
                                    'syllables_count': syllables_count, #[1 - 20]
                                    'author': author, #[ 29 ]
                                    'verses_count' : verses_count, #[2 - 10]
                                    'metre' : metre,
                                    'rhyme_scheme': rhyme_scheme,
                                    'form': form,
                                    'mood': mood
                                }
                                poem_counter += 1
                                label = 'B-' + modelspec.split('-')[-1] + '-S' + str(syllables_count) + '-' + author.split(' ')[-1] + '-V' + str(verses_count) + '-' + metre + '-' + rhyme_scheme + '-' + form + '-' + mood
                                filename = directory + '/' + label
                                measures = generate_poem(data, filename)
                        #if measures.keys():
                        #    for m in ['chatgpt_meaning', 'unknown_words', 'time']:
                        #        avg_measures[m] += measures[m]
                        #    if rhymed == 'yes':
                        #        avg_measures['rhyming_yes'] += measures['rhyming']
                        #        poem_rhyming_yes_counter += 1
                        #    elif rhymed == 'no':
                        #        avg_measures['rhyming_no'] += measures['rhyming']
                        #        poem_rhyming_no_counter += 1

#print("model name", 'meaning', 'rh_yes', 'rh_no', 'unknown', 'time', sep='\t')
#print(model_name,
#      round(avg_measures['chatgpt_meaning']/poem_counter, 3),
#      round(avg_measures['rhyming_yes']/poem_rhyming_yes_counter, 3),
#      round(avg_measures['rhyming_no']/poem_rhyming_no_counter, 3),
#      round(avg_measures['unknown_words']/poem_counter, 3),
#      round(avg_measures['time']/poem_counter, 3),
#      sep='\t'
#      )

                        


