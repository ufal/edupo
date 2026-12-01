# edupo
EduPo: Generování české poezie v edukačním a multimediálním prostředí

[Stránka projektu](https://ufal.mff.cuni.cz/grants/edupo)

## documentation

- [REST API doc](docs/api_doc.md)
- [JSON format doc](docs/json_doc.md) (in Czech)
- [JSON format doc in English](docs/json_doc_en.md) (automatically translated)
- [JSON format example](docs/json_doc.json)
- [deployment](deploy/README.md) (systemd services on the production server)

## repository structure

- [`backend/`](backend): Flask REST API (`app.py`), with poem generation (`gen.py`) and poem analysis (`analyze.py`) running as separate ZMQ workers
- [`kveta/`](kveta/README.md): Květa, automatic annotation of Czech poetry (morphology, phonetics, rhyme, metre...)
- frontends:
    - [`frontend/`](frontend/README.md): current web frontend (v3, Next.js)
    - [`frontend-v2/`](frontend-v2): previous version of the web frontend
    - [`frontend-lite/`](frontend-lite/README.md): "Namíchej si báseň", a playful lightweight frontend (Vite); also in an English ([`frontend-lite-en/`](frontend-lite-en/README.md)) and a Serbian ([`frontend-lite-sr/`](frontend-lite-sr/README.md)) variant
- [`wolker/`](wolker/README.md): separate web application with a Wolker chatbot, poem-based generation, image generation and a gallery
- [`scripts/`](scripts): various data processing scripts; model training is in [`scripts/finetuning/`](scripts/finetuning)
- [`evaluation/`](evaluation): evaluation of poems, including annotations
- [`deploy/`](deploy/README.md): systemd units and launchers for the production server
- [`docs/`](docs): API and data format documentation

## running the backend locally

```bash
pip install -r requirements.txt
cd backend
./app_debug.sh
```

This starts the analysis worker (port 5013), the generator (port 5012) and Flask in debug mode.

The backend expects its data (the poem database, the model, API keys and passwords) in `/net/projects/EduPo/data/`, which is not part of this repository. The model path is set in [`backend/gen_modely/gen_v4.py`](backend/gen_modely/gen_v4.py).

To run the generator on its own, without the API (from `backend/`):

```bash
python3 gen.py new --16bit
```

For production, see [deploy/README.md](deploy/README.md).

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

## acknowledgement
Funded by the EduPo grant (TQ01000153 Generating Czech poetry in an educative and multimedia environment), which is co-financed from the state budget by the Technology agency of the Czech Republic under the SIGMA DC3 Programme.

