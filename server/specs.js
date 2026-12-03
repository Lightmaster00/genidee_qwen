// Phase 3 — Complétion intelligente des spécifications.
// Templates structurés (toujours disponibles) + enrichissement LLM si clé configurée.
// Chaque bloc généré est marqué [COMPLÉTÉ IA] et verrouillable par l'utilisateur.
import { aiEnabled, llmSpec } from "./ai.js";

const g = (p, id) => p.fields[id]?.value;
const txt = (v) => (v === null || v === undefined ? "" : String(v).trim());
const list = (v) => (Array.isArray(v) ? v.filter((x) => String(x).trim()) : []);
const or = (v, d) => (txt(v) ? v : d);

export const SPEC_DEFS = {
  saas: [
    { key: "userStories", title: "User Stories" },
    { key: "dataModel", title: "Modèle de données" },
    { key: "techPlan", title: "Découpage technique" },
  ],
  game: [
    { key: "gdd", title: "Game Design Document (extrait)" },
    { key: "mechanicsDoc", title: "Spécification des mécaniques" },
    { key: "techPlan", title: "Découpage technique" },
  ],
  diy: [
    { key: "bom", title: "BOM — Liste de composants" },
    { key: "fabrication", title: "Plan de fabrication" },
    { key: "safetyDoc", title: "Analyse de sécurité" },
  ],
};

// ---------------------------------------------------------------------------
// Générateurs template (rattachent les champs validés dans un document structuré)
// ---------------------------------------------------------------------------
const TEMPLATES = {
  saas: (p) => {
    const audience = or(g(p, "intention.audience"), "l'utilisateur principal");
    const problem = or(g(p, "intention.problem"), "résoudre le problème identifié");
    const features = list(g(p, "arch.features"));
    const entities = list(g(p, "arch.entities"));
    const platform = or(g(p, "arch.platform"), "Web");
    const tech = or(g(p, "arch.tech"), "à définir lors du cadrage technique");
    return {
      userStories: `### User Stories — v1\n\nPublic : ${audience}\nObjectif : ${or(g(p, "intention.objective"), "—")}\n\n${
        features.length
          ? features.map((f) => `- **US** — En tant que ${audience.split(/[.,;]/)[0].trim()}, je veux **${f}** afin de ${problem}.`).join("\n")
          : "- (aucune fonctionnalité clé renseignée — compléter `arch.features`)"
      }\n\n### Hors périmètre v1\n\n${(list(g(p, "intention.nonObjectives")).map((n) => `- ${n}`).join("\n") || "- (à préciser)")}`,
      dataModel: `### Modèle de données — v1\n\n${
        entities.length
          ? entities.map((e) => `- **\`${e}\`** : identifiant, horodatage créé/modifié, et les attributs à définir lors du ateliers de conception (hypothèse : relation directe avec les entités voisines).`).join("\n")
          : "- (aucune entité renseignée — compléter `arch.entities`)"
      }\n\nRègles métier connues :\n\n${(list(g(p, "arch.features")).map((f) => `- Règle induite par « ${f} » : à formaliser.`).join("\n") || "- (à formaliser)")}`,
      techPlan: `### Découpage technique\n\n- **Cible** : ${platform}\n- **Stack** : ${tech}\n- **Parcours critique** : ${or(g(p, "arch.flows"), "(à documenter — pas à pas de l'utilisateur principal)")}\n\n### Lots de travaux suggérés (MVP)\n\n1. **L1 — Squelette** : authentification, navigation, persistance minimale des entités.\n2. **L2 — Parcours critique** : ${features.length ? features.slice(0, 3).join(", ") : "(les 3 fonctionnalités critiques)"}.\n3. **L3 — Finitions** : gestion des erreurs, états vides, accessibilité, déploiement.\n\n> Budget : ${g(p, "constraints.budget") || 0} € · Délai cible : ${g(p, "constraints.deadline") || 0} mois.`,
    };
  },
  game: (p) => {
    const genre = or(g(p, "arch.genre"), "(genre à préciser)");
    const mp = or(g(p, "arch.multiplayer"), "Solo");
    const content = g(p, "arch.content") || 0;
    const loop = or(g(p, "arch.coreLoop"), "(core loop à définir — bloquant)");
    const mechs = list(g(p, "arch.mechanics"));
    return {
      gdd: `### Game Design Document — v1\n\n- **Genre** : ${genre}\n- **Multiplayer** : ${mp}\n- **Contenu visé** : ${content} h de complétion\n- **Public** : ${or(g(p, "intention.audience"), "à définir")}\n\n### Core loop\n\n${loop}\n\n### Progression\n\n${or(g(p, "arch.progression"), "(à définir)")}\n\n### Sentiment visé\n\n${or(g(p, "intention.problem"), "(quelle émotion le joueur doit-il ressentir ?)")}`,
      mechanicsDoc: `### Spécification des mécaniques\n\n${
        mechs.length
          ? mechs.map((m) => `- **${m}**\n  - Règles : à préciser (conditions, limites, coûts)\n  - Interaction avec la boucle : à préciser (hypothèse : se greffe sur une étape du core loop)`).join("\n")
          : "- (aucune mécanique renseignée — compléter `arch.mechanics`)"
      }\n\n### Invariants de design\n\n${(list(g(p, "risks.invariants")).map((i) => `- ${i}`).join("\n") || "- (aucun invariant déclaré)")}`,
      techPlan: `### Découpage technique\n\n- **Multiplayer** : ${mp}${mp.includes("temps réel") ? " ⚠ (coût serveur/latence à arbitrer)" : ""}\n- **Contenu** : ${content} h\n\n### Jalons suggérés\n\n1. **J1 — Prototype de la boucle** : le core loop doit donner du fun en 10 minutes de gameplay brute.\n2. **J2 — Vertical slice** : un contenu complet de 20-30 min représentant la qualité cible.\n3. **J3 — Production du contenu** : budget ${g(p, "constraints.budget") || 0} €, planning ${g(p, "constraints.deadline") || 0} mois.`,
    };
  },
  diy: (p) => {
    const mats = list(g(p, "arch.materials"));
    const elec = or(g(p, "arch.electronics"), "Aucune (objet 100 % passif)");
    const mech = or(g(p, "arch.mechanical"), "(à préciser)");
    const safety = or(g(p, "arch.safety"), "(non documenté — à faire avant fabrication)");
    return {
      bom: `### BOM — Liste de composants\n\n| Composant / matériau | Quantité | Rôle |\n|---|---|---|\n${
        mats.length
          ? mats.map((m) => `| ${m} | 1 (hypothèse) | à préciser |`).join("\n")
          : "| (à renseigner via `arch.materials`) | — | — |"
      }\n\n> Estimation de coût à compléter par les puces fournisseurs.`,
      fabrication: `### Plan de fabrication\n\n**Fonction** : ${or(g(p, "arch.function"), "(à préciser)")}\n\n**Mécanique** : ${mech}\n\n**Électronique** : ${elec}\n\n### Étapes\n\n1. **Dessin / CAO** : plans cotés des pièces.\n2. **Prototypage** : premier exemplaire (${or(g(p, "constraints.tools"), "outillage à définir")}).\n3. **Itération** : tests fonctionnels, corrections.\n4. **Production** : série cible (quantité à définir).`,
      safetyDoc: `### Analyse de sécurité\n\nDéclaré : ${safety}\n\nChecklist avant mise en service :\n\n- [ ] Tensions et courants identifiés, protections en place\n- [ ] Pièces mobiles : garde-corps ou zone de danger marquée\n- [ ] Chaleur : isolation des zones chaudes\n- [ ] Certification requise ? (hypothèse : à vérifier selon usage)\n- [ ] Mode de défaillance le plus dangereux documenté`,
    };
  },
};

// Génère les blocs de specs (ou régénère). source: "ai" si LLM, "template" sinon.
export async function generateSpecs(project, { force = false } = {}) {
  const defs = SPEC_DEFS[project.domain] || SPEC_DEFS.saas;
  project.specsExpected = defs.length;
  const templates = TEMPLATES[project.domain] || TEMPLATES.saas;
  const base = templates(project);
  const useAI = aiEnabled();
  const existing = Object.fromEntries((project.specs || []).map((s) => [s.id, s]));

  const specs = [];
  for (const def of defs) {
    const id = `specs.${def.key}`;
    let content = base[def.key] || `### ${def.title}\n\n(à rédiger)`;
    let source = "template";
    if (useAI) {
      try {
        content = await llmSpec(project, def.title);
        source = "ai";
      } catch (err) {
        console.warn(`[specs] LLM failed for ${def.key}: ${err.message} — fallback template`);
      }
    }
    const prev = existing[id];
    specs.push({
      id,
      title: def.title,
      content: prev?.locked ? prev.content : content, // verrouillé = non régénéré
      source: prev?.locked ? prev.source : source,
      locked: prev?.locked || false,
      comments: prev?.comments || [],
      generatedAt: new Date().toISOString(),
    });
  }
  project.specs = specs;
  project.specsGenerated = true;
  return specs;
}

export function specSourceBadge(source) {
  return source === "ai" ? "COMPLÉTÉ IA" : source === "human" ? "VALIDÉ HUMAIN" : "COMPLÉTÉ (TEMPLATE)";
}

// ---------------------------------------------------------------------------
// Brouillons « IA » par template (fallback sans clé API — toujours exploitables)
// ---------------------------------------------------------------------------
export function templateDraft(project, field) {
  const problem = txt(g(project, "intention.problem"));
  const objective = txt(g(project, "intention.objective"));
  const audience = txt(g(project, "intention.audience"));
  const features = list(g(project, "arch.features"));

  switch (field.id) {
    case "intention.objective":
      return objective || (problem ? `Résoudre : ${problem} — sans élargir le périmètre au-delà.` : "À formuler : une phrase, un résultat observable, un horodatage.");
    case "intention.problem":
      return problem || (objective ? `Le problème qui justifie l'objectif : ${objective} (à affiner avec 3-5 entretiens terrain).` : "À formuler en une phrase, au présent, avec les mots de tes utilisateurs.");
    case "intention.audience":
      return audience || (problem ? `Premier cercle cible : les personnes qui vivent « ${problem.slice(0, 80)} ». À valider par 5-8 entretiens avant de tout décider.` : "À décrire : qui, concrètement, utilisera / jouera / portera / consommera ce projet ?");
    case "intention.nonObjectives":
      return (list(g(project, "intention.nonObjectives")) || ["Pas de fonctionnalité hors parcours critique en v1", "Pas de refonte majeure en cours de route", "Pas de multilingue / multiplateforme additionnelle"]);
    case "constraints.tools":
      return txt(g(project, "constraints.tools")) || "À inventorier : matériel, comptes, licences, codebases existantes.";
    case "arch.features":
      return features.length ? features : ["La 1re fonction critique (celle sans laquelle le projet n'existe pas)", "La 2e fonction qui complète le parcours", "La 3e fonction qui crée la valeur perçue"];
    case "arch.entities":
      return list(g(project, "arch.entities")) || ["Utilisateur", "Projet", "Activité / Événement"];
    case "arch.flows":
      return txt(g(project, "arch.flows")) || (features.length ? `1. Arrivée : ${audience || "l'utilisateur"}
2. ${features[0]}
3. ${features[1] || "objectif principal"}
4. Résultat obtenu, moment « aha »` : "À décrire étape par étape : de l'arrivée à l'objectif.");
    case "arch.coreLoop":
      return txt(g(project, "arch.coreLoop")) || "(hypothèse) Agir → feedback → récompense → décision. À rendre testable : si ce cycle ne donne pas envie de recommencer en 30 secondes, il n'est pas défini.";
    case "arch.progression":
      return txt(g(project, "arch.progression")) || "(hypothèse) Montée en difficulté par paliers, chaque palier débloque un nouveau verbe de jeu.";
    case "risks.invariants":
      return list(g(project, "risks.invariants")) || ["Le projet doit rester utilisable sans les fonctions secondaires", "Aucune régression sur le parcours critique"];
    case "risks.risks":
      return list(g(project, "risks.risks")) || ["Risque périmètre : tout ce qui n'est pas un invariant est négociable", "Risque planning : à quantifier après le prototype"];
    case "success.deliverables":
      return list(g(project, "success.deliverables")) || ["Un prototype / version 1 fonctionnelle du parcours critique", "Un dossier de décision pour la suite (go / no-go)"];
    case "success.criteria":
      return list(g(project, "success.criteria")) || ["Le parcours critique est complétable sans assistance", "3 utilisateurs externes valident l'utilité sans encouragement"];
    case "arch.function":
      return txt(g(project, "arch.function")) || "À décrire : fonction principale, contexte d'usage, conditions environnementales.";
    case "arch.safety":
      return txt(g(project, "arch.safety")) || "(à auditer) — rien de déclaré pour l'instant ; checklist sécurité à faire avant la 1re mise en service.";
    case "constraints.legal":
      return g(project, "constraints.legal") || "Aucune connue";
    default:
      return txt(g(project, field.id)) || `Brouillon à valider — appuyé sur : ${objective || problem || "ton idée initiale"}.`;
  }
}
