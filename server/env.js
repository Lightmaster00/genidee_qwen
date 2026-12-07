// Chargement minimal de .env (pas de dépendance dotenv — MVP léger).
// À importer EN PREMIER dans index.js (les modules lisent process.env au chargement).
import fs from "node:fs";
import path from "node:path";

const file = path.resolve(process.cwd(), ".env");
try {
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const [, key, raw] = m;
    if (process.env[key] === undefined) process.env[key] = raw.replace(/^["']|["']$/g, "");
  }
} catch { /* pas de .env : ok, tout tourne sur les defaults */ }
