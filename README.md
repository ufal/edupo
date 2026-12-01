# edupo
EduPo: Generování české poezie v edukačním a multimediálním prostředí

[Stránka projektu](https://ufal.mff.cuni.cz/grants/edupo)

## documentation

- [REST API doc](docs/api_doc.md)
- [JSON format doc](docs/json_doc.md) (in Czech)
- [JSON format doc in English](docs/json_doc_en.md) (automatically translated)
- [JSON format example](docs/json_doc.json)

## trained poetry models

We publish all models on HuggingFace:
- final model: [tomasmcz/Llama_edupo_v1.0](https://huggingface.co/tomasmcz/Llama_edupo_v1.0)
- other models
    - basic model (1st generation): [jinymusim/gpt-czech-poet](https://huggingface.co/jinymusim/gpt-czech-poet)
    - preliminary advanced model (2nd generation): [tomasmcz/edupo_v0.5](https://huggingface.co/tomasmcz/edupo_v0.5)
    - other development models: various gpt-czech-poet models at [jinymusim](https://huggingface.co/jinymusim)

## maintainers
- ptakopysk (Rudolf Rosa): the head of the team
- davidmarecek (David Mareček): senior team member (analysis)
- tomasmcz (Tomáš Musil): senior team member (generation)
- jdosoudil (Jiří Dosoudil): frontend developer
- jinymusim (Michal Chudoba): former junior team member (generation)
- stepankovab (Barbora Štěpánková): junior team member (analysis)
- jarda-edupo: a virtual shared user 
