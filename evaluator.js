// DexaPilot - motori i vleresimit
//
// Si funksionon:
//   1. Serveri e lexon vete faqen e biznesit (pa AI): faqja kryesore + disa
//      faqe te brendshme (about, pricing, features...). Asnje kerkim tjeter.
//   2. Nje model i lire (OPENAI_SUMMARY_MODEL, parazgjedhja gpt-5-mini) e
//      permbledh objektivisht: cfare ben biznesi, per ke, si fiton para.
//   3. Modeli kryesor (OPENAI_MODEL, parazgjedhja gpt-5) ben analizen dhe
//      parashikimin VETEM me njohurite e veta. Pa kerkim ne internet.
//
// E RENDESISHME: prompti eshte "i verber". Nuk i jepet modelit asnje ide
// apo hamendje jona (p.sh. per trafikun nga robotet), qe te testojme
// sa i afte eshte realisht te gjeje vete rreziqet e se ardhmes.

import OpenAI from "openai";

export const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-5";
export const SUMMARY_MODEL = process.env.OPENAI_SUMMARY_MODEL || "gpt-5-mini";

const MAX_PAGE_CHARS = 12000;
const MAX_TOTAL_CHARS = 30000;
const EXTRA_PAGE_WORDS = /(about|rreth|pricing|price|cmim|plans|features|product|how-it-works|solutions|faq)/i;

// ---------- 1. Leximi i faqes (pa AI) ----------

async function fetchHtml(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DexaPilot/1.0; +business-evaluator)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.includes("html")) return null;
    return { html: await res.text(), finalUrl: res.url };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function metaContent(html, name) {
  const re = new RegExp(
    `<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`,
    "i"
  );
  const m = html.match(re);
  return m ? decodeEntities(m[1] || m[2] || "").trim() : "";
}

function htmlToText(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const description = metaContent(html, "description") || metaContent(html, "og:description");
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<(br|p|div|li|h[1-6]|section|article|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const text = decodeEntities(body)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1)
    .join("\n");
  return {
    title: decodeEntities(title).replace(/\s+/g, " ").trim(),
    description,
    text: text.slice(0, MAX_PAGE_CHARS),
  };
}

function internalLinks(html, baseUrl) {
  const base = new URL(baseUrl);
  const found = new Set();
  for (const m of html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)) {
    try {
      const u = new URL(m[1], base);
      if (u.hostname !== base.hostname) continue;
      if (!/^https?:$/.test(u.protocol)) continue;
      if (u.pathname === base.pathname || u.pathname === "/") continue;
      if (EXTRA_PAGE_WORDS.test(u.pathname)) found.add(u.origin + u.pathname);
    } catch {
      // link i pavlefshem
    }
  }
  return [...found].slice(0, 3);
}

export async function readSite(url) {
  const home = await fetchHtml(url);
  if (!home) {
    return { pages: [], text: "", readable: false };
  }
  const pages = [{ url: home.finalUrl, ...htmlToText(home.html) }];
  for (const link of internalLinks(home.html, home.finalUrl)) {
    const page = await fetchHtml(link);
    if (page) pages.push({ url: page.finalUrl, ...htmlToText(page.html) });
  }

  let text = "";
  for (const p of pages) {
    text += `\n\n=== FAQJA: ${p.url} ===\nTitulli: ${p.title}\nPershkrimi: ${p.description}\n\n${p.text}`;
    if (text.length > MAX_TOTAL_CHARS) break;
  }
  text = text.slice(0, MAX_TOTAL_CHARS).trim();

  const bodyChars = pages.reduce((n, p) => n + p.text.length + p.description.length, 0);
  return { pages: pages.map((p) => p.url), text, readable: bodyChars >= 300 };
}

// ---------- 2. Permbledhja me model te lire ----------

const SUMMARY_INSTRUCTIONS = `Je asistent qe lexon tekstin e faqes se nje biznesi dhe e permbledh OBJEKTIVISHT.
Mos vlereso, mos jep mendim, mos shto asgje qe nuk eshte ne tekst.
Shkruaj ne shqip, shkurt, me keto pika:
- Emri i biznesit
- Cfare ofron (produkti ose sherbimi)
- Per ke eshte (klientet)
- Si fiton para (modeli i te ardhurave, cmimet nese shkruhen)
- Si funksionon sherbimi, hap pas hapi, sipas faqes
- Cfare premton ose deklaron faqja (shifra, rezultate, klientet)
- Cfare NUK thuhet qarte ne faqe
Nese teksti eshte i paqarte ose shume i shkurter, thuaje.`;

async function summarizeSite(client, url, siteText) {
  const response = await client.responses.create({
    model: SUMMARY_MODEL,
    instructions: SUMMARY_INSTRUCTIONS,
    input: `Linku: ${url}\n\nTeksti i faqes:\n${siteText}`,
  });
  return response.output_text || "";
}

// ---------- 3. Analiza dhe parashikimi (pa internet) ----------

const ANALYSIS_INSTRUCTIONS = `Ti je nje analist investimesh me pervoje ne startup-e dhe tregje teknologjike.
Te jepet pershkrimi i nje biznesi, i nxjerre nga faqja e tij. Detyra jote: vlereso nese ideja dhe sherbimi funksionojne dhe parashiko te ardhmen e tij, si per nje investitor qe po vendos nese ia vlen.

Rregulla:
- Nuk ke qasje ne internet. Mbeshtetu VETEM te pershkrimi qe te jepet dhe te njohurite e tua.
- Mos shpik fakte per kete biznes (shifra, klientet, financime). Kur dicka nuk dihet, thuaje qarte.
- Dallo qarte: cfare thote FAQJA, cfare DI ti nga njohurite e tua, dhe cfare eshte HAMENDJA jote.
- Gjej SUPOZIMET e fshehura mbi te cilat qendron biznesi dhe gjyko sa te qendrueshme jane ne te ardhmen.
- Mendo vete per te ardhmen: cilat ndryshime teknologjike, ekonomike ose ne sjelljen e njerezve mund ta forcojne ose ta shkaterrojne kete biznes ne 1-5 vitet e ardhshme.
- Shkruaj ne shqip, qarte dhe shkurt.

Formati i pergjigjes (Markdown):

## 1. Cfare ben biznesi
(2-3 fjali)

## 2. Supozimet kryesore
(supozimet qe duhet te jene te verteta qe biznesi te funksionoje, dhe sa te forta jane sot dhe ne te ardhmen)

## 3. Pikat pozitive
(lista)

## 4. Pikat negative dhe rreziqet
(lista, nga me i rendesishmi)

## 5. Konkurrenca
(kush tjeter e ben kete sipas njohurive te tua, dhe si krahasohet)

## 6. Parashikimi per te ardhmen (1-5 vjet)
(3 skenare: optimist / mesatar / pesimist, secili me probabilitet ne % qe mblidhen 100%, dhe arsyen)

## 7. A funksionon ideja?
- Nota: X/10
- A funksionon ideja dhe sherbimi: Po / Jo / Ndoshta, dhe pse ne 2-3 fjali
- A ia vlen per investim: Po / Jo / Ndoshta
- Siguria e ketij vleresimi: e ulet / mesatare / e larte
- Deri ne cilen date shkojne njohurite e tua`;

export async function evaluateBusiness(url, { description = "", apiKey } = {}) {
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("Jep nje link te plote qe fillon me http:// ose https://");
  }
  const key = apiKey || process.env.OPENAI_API_KEY;
  if (!key) {
    throw new Error("Mungon OPENAI_API_KEY. Vendose te Variables ne Railway ose ne .env.");
  }
  const client = new OpenAI({ apiKey: key });
  const started = Date.now();

  // 1. Lexo faqen
  const site = await readSite(url);
  const extra = description.trim();
  if (!site.readable && !extra) {
    throw new Error(
      "Faqja nuk u lexua dot (mund te jete e ndertuar vetem me JavaScript ose e bllokuar). " +
        "Shkruaj nje pershkrim te shkurter te biznesit ne kutine 'Pershkrimi' dhe provo perseri."
    );
  }

  // 2. Permbledhja me modelin e lire
  let sourceText = site.text;
  if (extra) sourceText += `\n\n=== PERSHKRIM I SHTUAR NGA PERDORUESI ===\n${extra}`;
  const summary = await summarizeSite(client, url, sourceText);

  // 3. Analiza me modelin kryesor, pa internet
  const response = await client.responses.create({
    model: DEFAULT_MODEL,
    instructions: ANALYSIS_INSTRUCTIONS,
    input: `Linku i biznesit: ${url}\n\nPershkrimi i biznesit (nga faqja e tij):\n${summary}`,
    reasoning: { effort: "high" },
  });

  return {
    url,
    model: response.model || DEFAULT_MODEL,
    summaryModel: SUMMARY_MODEL,
    pagesRead: site.pages,
    summary,
    report: response.output_text || "(Modeli nuk ktheu tekst.)",
    seconds: Math.round((Date.now() - started) / 1000),
  };
}
