// Lexon skedarin .env (nese ekziston) pa pasur nevoje per paketa shtese.
import fs from "node:fs";

try {
  const text = fs.readFileSync(new URL("./.env", import.meta.url), "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // Nuk ka .env: perdoren variablat e sistemit.
}
