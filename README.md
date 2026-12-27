# DexaPilot

Vlerësues biznesi me AI. Jep linkun e një biznesi dhe merr:

- çfarë bën biznesi
- supozimet mbi të cilat qëndron
- pikat pozitive dhe negative
- konkurrencën
- parashikimin për 1–5 vitet e ardhshme (3 skenarë me probabilitete)
- notën përfundimtare dhe nëse ia vlen për investim

## Si funksionon

1. **Serveri e lexon faqen** e biznesit vetë, pa AI: faqen kryesore dhe deri në 3 faqe të brendshme (about, pricing, features...).
2. **Modeli i lirë** (`OPENAI_SUMMARY_MODEL`, parazgjedhja `gpt-6-luna`) e përmbledh objektivisht: çfarë ofron, për kë, si fiton para.
3. **Modeli kryesor** (`OPENAI_MODEL`, parazgjedhja `gpt-5.4`) bën analizën dhe parashikimin **vetëm me njohuritë e veta, pa kërkim në internet**.

Nëse faqja nuk lexohet dot (p.sh. është ndërtuar vetëm me JavaScript), shkruaj një përshkrim të shkurtër te kutia **Përshkrimi**.

## Qëllimi i testit

Prompti është **"i verbër"**: modelit nuk i jepet asnjë ide jona (p.sh. që trafiku në internet po bëhet nga robotët). Kështu shohim nëse AI-ja, vetëm me njohuritë e veta, i gjen **vetë** rreziqet e mëdha të së ardhmes.

## Si ta nisësh

1. Instalo [Node.js](https://nodejs.org) (versioni 18 ose më i ri).
2. Në dosjen e projektit:
   ```bash
   npm install
   cp .env.example .env
   ```
3. Hap `.env` dhe vendos çelësin tënd të OpenAI te `OPENAI_API_KEY`.
4. Nise faqen:
   ```bash
   npm start
   ```
   Hap http://localhost:3000, vendos linkun dhe kliko **Vlerëso**.

Ose nga terminali, pa faqe:
```bash
node cli.js https://phronexus.com
```
Raporti ruhet në dosjen `reports/`.

## Modeli

Parazgjedhja është `gpt-5.4`. Për ta ndryshuar, vendos `OPENAI_MODEL` në `.env`, p.sh. `gpt-6.3-astra`, nëse llogaria jote e ka.

## Kosto

Leximi i faqes bëhet me modelin e lirë, dhe analiza me modelin kryesor pa kërkim në internet, ndaj çdo vlerësim kushton më pak se më parë: zakonisht disa centë.
