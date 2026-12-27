// Faqja web: hap http://localhost:3000 dhe vendos linkun e biznesit.

import "./env.js";
import http from "node:http";
import fs from "node:fs";
import { evaluateBusiness, DEFAULT_MODEL, SUMMARY_MODEL } from "./evaluator.js";
import { forecastFromData } from "./forecast.js";

const PORT = Number(process.env.PORT) || 3000;
const page = fs.readFileSync(new URL("./public/index.html", import.meta.url), "utf8");
const forecastPage = fs.readFileSync(new URL("./public/parashikim.html", import.meta.url), "utf8");

// Fjalekalimi i faqes: vendose te APP_PASSWORD. Pa te, faqja eshte e hapur.
const PASSWORD = process.env.APP_PASSWORD || "";

function authorized(req) {
  if (!PASSWORD) return true;
  const header = req.headers.authorization || "";
  if (!header.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const pass = decoded.slice(decoded.indexOf(":") + 1);
  return pass === PASSWORD;
}

const server = http.createServer(async (req, res) => {
  // Google dhe motoret e tjera te kerkimit mos e indeksojne faqen.
  res.setHeader("X-Robots-Tag", "noindex, nofollow");

  if (req.method === "GET" && req.url === "/robots.txt") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("User-agent: *\nDisallow: /\n");
  }

  if (!authorized(req)) {
    res.writeHead(401, { "WWW-Authenticate": 'Basic realm="DexaPilot"' });
    return res.end("Duhet fjalekalimi");
  }

  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(page.replace("{{MODEL}}", DEFAULT_MODEL).replace("{{SUMMARY_MODEL}}", SUMMARY_MODEL));
  }

  if (req.method === "GET" && req.url === "/parashikim") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(forecastPage.replace("{{MODEL}}", DEFAULT_MODEL));
  }

  if (req.method === "POST" && req.url === "/api/forecast") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 100_000) req.destroy();
    });
    req.on("end", async () => {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      try {
        const { data = "" } = JSON.parse(body || "{}");
        const result = await forecastFromData(String(data).slice(0, 60000));
        res.end(JSON.stringify(result));
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/evaluate") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10_000) req.destroy();
    });
    req.on("end", async () => {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      try {
        const { url, description = "" } = JSON.parse(body || "{}");
        const result = await evaluateBusiness(url, { description: String(description).slice(0, 5000) });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end("Nuk u gjet");
});

server.listen(PORT, () => {
  console.log(`DexaPilot po punon: http://localhost:${PORT}  (analiza: ${DEFAULT_MODEL}, leximi: ${SUMMARY_MODEL})`);
});
