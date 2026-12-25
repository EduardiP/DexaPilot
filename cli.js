// Perdorimi nga terminali:
//   node cli.js https://phronexus.com
// Raporti ruhet edhe ne dosjen reports/

import "./env.js";
import fs from "node:fs";
import path from "node:path";
import { evaluateBusiness, DEFAULT_MODEL } from "./evaluator.js";

const url = process.argv[2];
if (!url) {
  console.error("Perdorimi: node cli.js <linku-i-biznesit>");
  process.exit(1);
}

console.log(`Duke vleresuar ${url} me modelin ${DEFAULT_MODEL} ... (mund te zgjase 1-5 minuta)`);

try {
  const result = await evaluateBusiness(url);
  console.log("\n" + result.report);
  console.log(`\n--- Modeli: ${result.model} | Koha: ${result.seconds}s ---`);

  fs.mkdirSync("reports", { recursive: true });
  const name = new URL(url).hostname.replace(/[^a-z0-9.-]/gi, "_");
  const file = path.join("reports", `${name}-${new Date().toISOString().slice(0, 10)}.md`);
  fs.writeFileSync(
    file,
    `# Vleresimi i ${url}\n\nModeli: ${result.model} | Data: ${new Date().toISOString()}\n\n${result.report}\n`
  );
  console.log(`Raporti u ruajt: ${file}`);
} catch (err) {
  console.error("Gabim:", err.message);
  process.exit(1);
}
