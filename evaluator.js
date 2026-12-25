// DexaPilot - motori i vleresimit
// Merr nje link biznesi dhe i kerkon modelit te OpenAI ta studioje vete
// (me kerkim ne internet) dhe te japi nje vleresim te plote.
//
// E RENDESISHME: prompti eshte "i verber". Nuk i jepet modelit asnje ide
// apo hamendje jona (p.sh. per trafikun nga robotet), qe te testojme
// sa i afte eshte realisht te gjeje vete rreziqet.

import OpenAI from "openai";

export const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-5";

const INSTRUCTIONS = `Ti je nje analist investimesh me pervoje ne startup-e dhe tregje teknologjike.
Detyra jote: vlereso biznesin ne linkun qe te jepet, si per nje investitor qe po vendos nese ia vlen.

Rregulla:
- Hap dhe lexo vete faqen e biznesit. Kerko ne internet per te dhena shtese (konkurrentet, tregun, lajmet, trendet).
- Mos shpik fakte. Kur nuk e di dicka, thuaje qarte "nuk dihet".
- Dallo qarte: FAKT (me burim) nga HAMENDJE (arsyetimi yt).
- Mendo vete per te ardhmen e tregut: cilat ndryshime teknologjike, ekonomike ose te sjelljes se njerezve mund ta forcojne ose ta shkaterrojne kete biznes ne 1-5 vitet e ardhshme.
- Gjej SUPOZIMET e fshehura mbi te cilat qendron biznesi dhe kontrollo secilin.
- Shkruaj ne shqip, qarte dhe shkurt.

Formati i pergjigjes (Markdown):

## 1. Cfare ben biznesi
(2-3 fjali: produkti, klienti, si fiton para)

## 2. Supozimet kryesore
(lista e supozimeve qe duhet te jene te verteta qe biznesi te funksionoje, dhe sa te forta duken sot)

## 3. Pikat pozitive
(lista)

## 4. Pikat negative dhe rreziqet
(lista, nga me i rendesishmi)

## 5. Konkurrenca
(kush tjeter e ben kete dhe si krahasohet)

## 6. Parashikimi per te ardhmen (1-5 vjet)
(3 skenare: optimist / mesatar / pesimist, secili me probabilitet ne % qe mblidhen 100%, dhe arsyen)

## 7. Vendimi
- Nota: X/10
- A ia vlen per investim: Po / Jo / Ndoshta, dhe pse ne 2-3 fjali
- Siguria e ketij vleresimi: e ulet / mesatare / e larte

## 8. Burimet
(linket qe perdore)`;

export async function evaluateBusiness(url, { model = DEFAULT_MODEL, apiKey } = {}) {
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("Jep nje link te plote qe fillon me http:// ose https://");
  }
  const key = apiKey || process.env.OPENAI_API_KEY;
  if (!key) {
    throw new Error("Mungon OPENAI_API_KEY. Vendose ne skedarin .env (shih .env.example).");
  }

  const client = new OpenAI({ apiKey: key });

  const started = Date.now();
  const response = await client.responses.create({
    model,
    instructions: INSTRUCTIONS,
    input: `Vlereso kete biznes: ${url}`,
    tools: [{ type: "web_search" }],
    reasoning: { effort: "high" },
  });

  return {
    url,
    model: response.model || model,
    seconds: Math.round((Date.now() - started) / 1000),
    report: response.output_text || "(Modeli nuk ktheu tekst.)",
    usage: response.usage || null,
  };
}
