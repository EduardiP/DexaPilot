// Testi 2: parashikim VETEM nga te dhenat qe jep perdoruesi.
// Pa faqe, pa biznes, pa kerkim ne internet. Mat sa mire e kombinon
// modeli te dhenat per te parashikuar si do te ndryshoje bota.
//
// E RENDESISHME: prompti eshte "i verber". Nuk i jepet modelit asnje ide
// se cfare parashikimi presim.

import OpenAI from "openai";
import { DEFAULT_MODEL } from "./evaluator.js";

const FORECAST_INSTRUCTIONS = `Je analist qe parashikon ndryshime ne treg dhe ne sjelljen e njerezve. Merr nje liste te dhenash dhe nxirr prej tyre parashikime per 1-5 vitet e ardhshme.

Puno me piramide, nga poshte lart:

HAPI 1 - Te dhenat: per cdo te dhene, cfare tregon ne menyre te drejtperdrejte.
HAPI 2 - Perfundimet: grupo te dhenat qe flasin per te njejten gje dhe nxirr nje perfundim per secilin grup.
HAPI 3 - Perfundimet e kombinuara: kombino perfundimet me njera-tjetren. Cfare del kur dy ose me shume perfundime jane te verteta njekohesisht, qe nuk e thote asnje prej tyre vetem?
HAPI 4 - Sjellja e njerezve: si do te ndryshojne zakonet, menyra si njerezit kryejne punet e perditshme dhe cfare presin, sipas psikologjise njerezore (komoditeti, kursimi i kohes, besimi, frika, zakoni).
HAPI 5 - Parashikimet: cfare do te ndryshoje ne 1-5 vjet. Per secilin parashikim: probabiliteti ne %, kur (viti), cilat te dhena e mbeshtesin, dhe cfare do ta hidhte poshte.
HAPI 6 - Pasojat per biznesin: cilat lloje biznesesh ose modele te ardhurash do te fitojne, cilat do te humbasin ose do te zhduken, dhe cilat hapesira te reja hapen.

Rregulla:
- Mbeshtetu te te dhenat qe te jepen dhe te njohurite e tua. Ndaj qarte: TE DHENAT / NJOHURITE E MIA / HAMENDJA IME.
- Mos shpik numra. Nese jep vleresim, thuaj qe eshte vleresim.
- Shko pertej te dukshmes: kerko pasojat e rendit te dyte dhe te trete.
- Shkruaj ne shqip, qarte.

Formati i pergjigjes:

## 1. Cfare tregojne te dhenat
## 2. Perfundimet
## 3. Perfundimet e kombinuara
## 4. Si do te ndryshoje sjellja e njerezve
## 5. Parashikimet (me %, vit, mbeshtetje, cfare i rrezon)
## 6. Kush fiton, kush humbet, cfare hapesirash hapen
## 7. Siguria (e ulet / mesatare / e larte, dhe pse)`;

export async function forecastFromData(data, { apiKey } = {}) {
  const text = String(data || "").trim();
  if (text.length < 50) throw new Error("Ngjit te pakten disa te dhena ne kuti.");
  const key = apiKey || process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Mungon OPENAI_API_KEY. Vendose te Variables ne Railway ose ne .env.");
  const client = new OpenAI({ apiKey: key });
  const started = Date.now();
  const response = await client.responses.create({
    model: DEFAULT_MODEL,
    instructions: FORECAST_INSTRUCTIONS,
    input: `Te dhenat:\n${text}`,
    reasoning: { effort: "high" },
  });
  return {
    model: response.model || DEFAULT_MODEL,
    report: response.output_text || "(Modeli nuk ktheu tekst.)",
    seconds: Math.round((Date.now() - started) / 1000),
  };
}
