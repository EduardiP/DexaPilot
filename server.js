// Faqja web: hap http://localhost:3000 dhe vendos linkun e biznesit.

import "./env.js";
import http from "node:http";
import fs from "node:fs";
import { evaluateBusiness, DEFAULT_MODEL } from "./evaluator.js";

const PORT = Number(process.env.PORT) || 3000;
const page = fs.readFileSync(new URL("./public/index.html", import.meta.url), "utf8");

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(page.replace("{{MODEL}}", DEFAULT_MODEL));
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
        const { url } = JSON.parse(body || "{}");
        const result = await evaluateBusiness(url);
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
  console.log(`DexaPilot po punon: http://localhost:${PORT}  (modeli: ${DEFAULT_MODEL})`);
});
