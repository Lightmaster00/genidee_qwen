// Moteur de maturation : détection de domaine, maturité, questions,
// détection d'incohérences, marquage de provenance.
import { DOMAINS, PILLARS, fieldsForDomain, SOURCE } from "./schema.js";

// ---------------------------------------------------------------------------
// 1. Détection automatique du domaine (heuristique de mots-clés, FR + EN)
// ---------------------------------------------------------------------------
const KEYWORDS = {
  saas: ["appli", "app ", "application", "saas", "logiciel", "logicielle", "site web", "plateforme web",
    "api", "base de données", "dashboard", "saaS", "crm", "erp", "react", "flutter", "python",
    "b2b", "b2c", "mobile", "web", "data", "ticket", "facturation", "gestion", "marketplace",
    "software", "website", "mobile app"],
  game: ["jeu", "jeu vidéo", "game", "gameplay", "joueur", "boss", "niveau", "roguelike", "fps",
    "metroidvania", "dungeon", "pixel", "plateforme", "puzzle", "rpg", "stratégie", "cartes",
    "board game", "co-op", "coop", "multiplayer", "game design"],
  diy: ["imprimante 3d", "impression 3d", "cnc", "arduino", "raspberry", "pcb", "électronique",
    "electronique", "robot", "robotique", "bois", "métal", "metal", "tôle", "tole", "mécanique",
    "diy", "fabrication", "objet", "pièce", "piece", "prototype", "usinage",
    "3d print", "maker", "boîtier", "boitier", "alimentation", "capteur", "capteurs"],
};

export function detectDomain(text = "") {
  const t = String(text).toLowerCase();
  const scores = {};
  for (const [domain, words] of Object.entries(KEYWORDS)) {
    scores[domain] = words.reduce((acc, w) => acc + (t.includes(w) ? 1 : 0), 0);
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [top, second] = ranked;
  const confidence = top[1] === 0 ? 0 : second[1] === 0 ? 0.9 : 0.5;
  return {
    domain: top[1] > 0 ? top[0] : "saas",
    confidence,
    scores,
  };
}

// ---------------------------------------------------------------------------
// 2. Maturité par pilier (couche 3 : score de complétude)
// ---------------------------------------------------------------------------
export function isAnswered(field, value) {
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) return value.some((v) => String(v).trim() !== "");
  if (typeof value === "number") return Number.isFinite(value);
  return String(value).trim() !== "";
}

export function pillarRates(project) {
  const fields = fieldsForDomain(project.domain);
  const byPillar = {};
  for (const f of fields) {
    if (!byPillar[f.pillar]) byPillar[f.pillar] = [];
    const v = project.fields[f.id]?.value;
    const skipped = project.fields[f.id]?.skipped === true;
    byPillar[f.pillar].push(isAnswered(f, v) ? 1 : skipped ? 0.3 : 0);
  }
  const rates = {};
  for (const p of PILLARS) {
    const arr = byPillar[p.id] || [];
    rates[p.id] = arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  }
  return rates;
}

export function maturity(project) {
  const rates = pillarRates(project);
  const core = PILLARS.filter((p) => p.weight > 0);
  const overall = core.reduce((acc, p) => acc + p.weight * rates[p.id], 0);
  const specsExpected = project.specsExpected || 3;
  const specs = Math.min(1, (project.specs || []).length / specsExpected);
  return {
    overall: Math.round(overall * 100) / 100,
    pillars: Object.fromEntries(core.map((p) => [p.id, rates[p.id]])),
    specs,
    specsGenerated: project.specsGenerated === true,
  };
}

// ---------------------------------------------------------------------------
// 3. Détection d'incohérences (règles)
// ---------------------------------------------------------------------------
const g = (project, id) => project.fields[id]?.value;

const RULES = [
  {
    id: "game-multi-budget",
    when: (p) => p.domain === "game" && g(p, "arch.multiplayer") === "Multi en ligne temps réel" &&
      typeof g(p, "constraints.budget") === "number" && g(p, "constraints.budget") < 10000,
    fields: ["arch.multiplayer", "constraints.budget"],
    message: "Multiplayer temps réel avec un budget sous 10 000 € : c'est le point de rupture classique. Souhaites-tu passer en asynchrone, ou réduire le périmètre ?",
  },
  {
    id: "saas-scope-deadline",
    when: (p) => p.domain === "saas" &&
      typeof g(p, "constraints.deadline") === "number" && g(p, "constraints.deadline") > 0 &&
      g(p, "constraints.deadline") <= 3 && (g(p, "arch.features") || []).length > 5,
    fields: ["arch.features", "constraints.deadline"],
    message: (p) => `${(g(p, "arch.features") || []).length} fonctionnalités en ${g(p, "constraints.deadline")} mois, c'est ambitieux : garde les 3 critiques et repousse le reste en v2.`,
  },
  {
    id: "saas-bloat",
    when: (p) => p.domain === "saas" && (g(p, "arch.features") || []).length >= 8,
    fields: ["arch.features"],
    message: (p) => `${(g(p, "arch.features") || []).length} fonctionnalités clés, c'est un v1 gonflé. Une MVP tient en 3-5 fonctions.`,
  },
  {
    id: "saas-platform-budget",
    when: (p) => p.domain === "saas" && g(p, "arch.platform") === "Web + Mobile" &&
      typeof g(p, "constraints.budget") === "number" && g(p, "constraints.budget") < 3000,
    fields: ["arch.platform", "constraints.budget"],
    message: "Web + mobile dès la v1 sous 3 000 € : un des deux va probablement être sacrifié. Choisis un seul front pour démarrer.",
  },
  {
    id: "game-content-scope",
    when: (p) => p.domain === "game" &&
      typeof g(p, "arch.content") === "number" && g(p, "arch.content") >= 20 &&
      (typeof g(p, "constraints.deadline") !== "number" || g(p, "constraints.deadline") <= 6),
    fields: ["arch.content", "constraints.deadline"],
    message: (p) => `${g(p, "arch.content")} h de contenu avec ce planning : dimensionne le contenu sur ce que l'équipe peut réellement produire, le reste devient du DLC.`,
  },
  {
    id: "diy-hv-skill",
    when: (p) => p.domain === "diy" &&
      /220 ?v|haute tension|courant fort|sectionneur/i.test(
        String(g(p, "arch.electronics") || "") + " " + String(g(p, "arch.safety") || "")
      ) && !(g(p, "constraints.skills") || []).includes("Électronique"),
    fields: ["arch.electronics", "constraints.skills"],
    message: "Tu mentions du courant fort / haute tension sans compétence électronique dans l'équipe : c'est un risque sécurité majeur, pas un détail.",
  },
  {
    id: "no-audience",
    when: (p) => !isAnswered({ id: "x" }, g(p, "intention.audience")),
    fields: ["intention.audience"],
    severity: "soft",
    message: "Pas de public défini. Sans public, toutes les décisions esthétiques et techniques restent arbitraires.",
  },
  {
    id: "zero-budget-ambition",
    when: (p) =>
      typeof g(p, "constraints.budget") === "number" && g(p, "constraints.budget") === 0 &&
      typeof g(p, "constraints.deadline") === "number" && g(p, "constraints.deadline") <= 3 &&
      (g(p, "risks.invariants") || []).length === 0,
    fields: ["constraints.budget", "risks.invariants"],
    message: "Budget 0 et délai court, mais aucun invariant non négociable : le périmètre va s'étendre jusqu'à manger le planning.",
  },
];

export function coherenceAlerts(project) {
  return RULES.filter((r) => r.when(project)).map((r) => ({
    id: r.id,
    severity: r.severity || "warn",
    fields: r.fields,
    message: typeof r.message === "function" ? r.message(project) : r.message,
  }));
}

// Marquage [À ARBITRER] : champs touchés par une alerte active
export function markArbitrate(project) {
  const alerts = coherenceAlerts(project);
  const affected = new Set();
  for (const a of alerts) if (a.severity !== "soft") for (const f of a.fields) affected.add(f);
  const arbitrate = [...affected];
  for (const f of arbitrate) {
    if (project.fields[f]) project.fields[f].arbitrate = true;
  }
  for (const id of Object.keys(project.fields || {})) {
    if (!arbitrate.includes(id)) project.fields[id].arbitrate = false;
  }
  return { alerts, arbitrate };
}

// ---------------------------------------------------------------------------
// 4. Moteur de questionnement : les N prochaines questions ciblées
// ---------------------------------------------------------------------------
export function nextQuestions(project, n = 3) {
  const fields = fieldsForDomain(project.domain);
  const out = [];
  for (const f of fields) {
    if (out.length >= n) break;
    const state = project.fields[f.id] || {};
    if (state.skipped === true) continue;
    if (isAnswered(f, state.value)) continue;
    out.push(f);
  }
  return out;
}

export function questionProgress(project) {
  const fields = fieldsForDomain(project.domain);
  const answered = fields.filter((f) => isAnswered(f, project.fields[f.id]?.value)).length;
  const skipped = fields.filter((f) => project.fields[f.id]?.skipped === true).length;
  return { total: fields.length, answered, skipped, remaining: fields.length - answered - skipped };
}

export { DOMAINS, PILLARS, SOURCE };
