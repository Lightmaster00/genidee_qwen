// ============================================================================
// STANDARD DE PROJET GENIDÉE — v1.0
// Le cahier des charges est un arbre de données typé. Les vues Humaine,
// PDF et IA-Ready sont des rendus de ce même schéma.
// ============================================================================

export const SCHEMA_VERSION = "genidee/1.0";

export const DOMAINS = {
  saas: {
    id: "saas",
    label: "Logiciel / App / SaaS",
    icon: "💻",
    desc: "Applications web, mobiles, produits SaaS, outils internes.",
  },
  game: {
    id: "game",
    label: "Jeu vidéo",
    icon: "🎮",
    desc: "Jeux vidéo, table, expériences interactives.",
  },
  diy: {
    id: "diy",
    label: "DIY / Objet physique",
    icon: "🔧",
    desc: "Objets fabriqués, hardware, robotique, artisanat industriel.",
  },
};

// Pilier = jauge de maturité (couche 1 du standard)
export const PILLARS = [
  { id: "intention", label: "Intention & Thèse", weight: 0.2, icon: "🎯" },
  { id: "constraints", label: "Contraintes dures", weight: 0.2, icon: "⚖️" },
  { id: "architecture", label: "Architecture & Dynamique", weight: 0.25, icon: "🏗️" },
  { id: "risks", label: "Invariants & Risques", weight: 0.15, icon: "🛡️" },
  { id: "success", label: "Critères de Réussite", weight: 0.2, icon: "✅" },
  { id: "specs", label: "Spécifications", weight: 0, icon: "📄" }, // hors score, propre jauge
];

// Types de champ
// text | textarea | number | select | multiselect | list
export const CORE_FIELDS = [
  // --- 1. Intention & Thèse ---
  {
    id: "intention.objective", pillar: "intention", type: "textarea", label: "Objectif principal",
    question: "Quel est l'objectif principal du projet ? Énonce le résultat que tu considérerais comme une victoire.",
  },
  {
    id: "intention.problem", pillar: "intention", type: "textarea", label: "Problème / Emotion visée",
    question: "Quel problème ça résout — ou quelle expérience / émotion tu veux procurer ? (Un problème net fait un projet net.)",
  },
  {
    id: "intention.audience", pillar: "intention", type: "text", label: "Cible / Public",
    question: "Qui est le public cible ? Parle-nous de personnes, pas de démographie : que font-elles, que vivent-elles ?",
  },
  {
    id: "intention.nonObjectives", pillar: "intention", type: "list", label: "Non-objectifs",
    question: "Ce que le projet ne fait PAS explicitement ? (Ce garde-fou de périmètre évite 90 % des dérapages.)",
    placeholder: "ex : pas d'application mobile en v1",
  },
  // --- 2. Contraintes dures ---
  {
    id: "constraints.budget", pillar: "constraints", type: "number", unit: "€", label: "Budget",
    question: "Budget total disponible (€). Mets 0 si tu ne sais pas — mieux vaut un 0 honnête qu'un chiffre inventé.",
  },
  {
    id: "constraints.deadline", pillar: "constraints", type: "number", unit: "mois", label: "Délai cible",
    question: "Délai-cible en mois. 0 si pas de date ferme (honnette > imposée).",
  },
  {
    id: "constraints.skills", pillar: "constraints", type: "multiselect", label: "Compétences disponibles",
    question: "Quelles compétences existent dans l'équipe ou à portée de main ?",
    options: ["Développement", "Design", "Rédaction", "Son / Audio", "Mécanique", "Électronique", "Marketing", "Production vidéo"],
  },
  {
    id: "constraints.tools", pillar: "constraints", type: "text", label: "Outils / Matériel",
    question: "Outils, matériel, comptes ou ressources existantes (PC, imprimante 3D, licences, codebase, charte…).",
  },
  {
    id: "constraints.legal", pillar: "constraints", type: "select", label: "Contraintes légales",
    question: "Des contraintes légales ou réglementaires pèsent sur le projet ?",
    options: ["Aucune connue", "RGPD / données personnelles", "Droits d'auteur / propriété intellectuelle", "Réglementation hardware", "Classification d'âge", "Secret professionnel / médical"],
  },
  // --- 3b. Risques (invariants) ---
  {
    id: "risks.invariants", pillar: "risks", type: "list", label: "Invariants (non négociables)",
    question: "Règles non négociables : qu'est-ce qui doit rester vrai dans toutes les versions du projet ?",
    placeholder: "ex : 100 % utilisable hors-ligne",
  },
  {
    id: "risks.risks", pillar: "risks", type: "list", label: "Risques & zones d'incertitude",
    question: "Zones d'incertitude connues, points de rupture potentiels (technique, artistique, approvisionnement, planning).",
  },
  // --- 5. Critères de réussite ---
  {
    id: "success.deliverables", pillar: "success", type: "list", label: "Livrables attendus",
    question: "Quels livrables concrets à la fin ? (ce que l'on pourra toucher / montrer / faire fonctionner)",
  },
  {
    id: "success.criteria", pillar: "success", type: "list", label: "Définition de « fini » / validation",
    question: "Comment sauras-tu que c'est une réussite ? Privilégie des critères mesurables (chiffres, tests, retours).",
  },
];

export const ARCH_FIELDS = {
  saas: [
    {
      id: "arch.features", pillar: "architecture", type: "list", label: "Fonctionnalités clés",
      question: "Fonctionnalités clés, une par ligne. (Vise 3 à 8 : le reste est « à faire si j'ai le temps ».)",
    },
    {
      id: "arch.entities", pillar: "architecture", type: "list", label: "Entités de données",
      question: "Entités de données principales que l'app doit gérer (les noms : Utilisateur, Projet, Commande, Facture…).",
    },
    {
      id: "arch.flows", pillar: "architecture", type: "textarea", label: "Parcours critique",
      question: "Parcours critique : le chemin principal de l'utilisateur, étape par étape, de l'arrivée à l'objectif atteint.",
    },
    {
      id: "arch.platform", pillar: "architecture", type: "select", label: "Plateformes",
      question: "Où vit le produit ?",
      options: ["Web", "Mobile", "Web + Mobile", "Desktop interne"],
    },
    {
      id: "arch.tech", pillar: "architecture", type: "text", label: "Stack technique",
      question: "Technologies souhaitées ou imposées (il n'y a pas de mauvaise réponse, y compris « je ne sais pas »).",
    },
  ],
  game: [
    {
      id: "arch.genre", pillar: "architecture", type: "select", label: "Genre",
      question: "Genre principal du jeu ?",
      options: ["Action", "Aventure", "Puzzle", "Stratégie", "RPG", "Simulation", "Party / social", "Narratif", "Autre"],
    },
    {
      id: "arch.coreLoop", pillar: "architecture", type: "textarea", label: "Boucle de gameplay (core loop)",
      question: "Core loop : les 3-5 actions répétées dans une minute de jeu qui font le fun. Si tu n'arrives pas à l'écrire, le fun n'est pas encore défini.",
    },
    {
      id: "arch.mechanics", pillar: "architecture", type: "list", label: "Mécaniques principales",
      question: "Mécaniques principales (distinctes de la boucle : déplacement, crafting, système de cartes, économie…).",
    },
    {
      id: "arch.progression", pillar: "architecture", type: "textarea", label: "Progression",
      question: "Comment le joueur progresse-t-il ? (courbe de difficulté, déblocages, histoire, maîtrise)",
    },
    {
      id: "arch.multiplayer", pillar: "architecture", type: "select", label: "Multiplayer",
      question: "Le jeu est-il solo ou multi ?",
      options: ["Solo", "Multi local asynchrone", "Multi en ligne asynchrone", "Multi en ligne temps réel"],
    },
    {
      id: "arch.content", pillar: "architecture", type: "number", unit: "h", label: "Volume de contenu",
      question: "Volume de contenu visé (heures de jeu pour un complétiste). 0 si non quantifié.",
    },
  ],
  diy: [
    {
      id: "arch.function", pillar: "architecture", type: "textarea", label: "Fonction physique",
      question: "Que fait l'objet ? Décris sa fonction principale et son contexte d'utilisation (où, par qui, dans quelles conditions).",
    },
    {
      id: "arch.mechanical", pillar: "architecture", type: "textarea", label: "Conception mécanique",
      question: "Conception mécanique : forme, dimensions, pièces mobiles, méthode de fabrication (impression 3D, CNC, tôle, bois…).",
    },
    {
    id: "arch.electronics", pillar: "architecture", type: "textarea", label: "Électronique",
    question: "Électronique / alimentation : tension, capteurs, pilotage, boîtier (ou « aucune » si 100 % passif).",
  },
    {
      id: "arch.materials", pillar: "architecture", type: "list", label: "Matériaux / Composants",
      question: "Matériaux et composants principaux (nomme-les, avec quantités approximatives).",
    },
    {
      id: "arch.safety", pillar: "architecture", type: "textarea", label: "Sécurité",
      question: "Sécurité : haute tension, chaleur, pièces tranchantes, charges portées, certifications ? Si « on verra plus tard », c'est un risque — écris-le ici.",
    },
  ],
};

export function fieldsForDomain(domain) {
  return [...CORE_FIELDS, ...(ARCH_FIELDS[domain] || [])];
}

// Types de provenance (couche 3 du standard)
export const SOURCE = {
  human: { key: "human", badge: "VALIDÉ HUMAIN", color: "green" },
  ai: { key: "ai", badge: "COMPLÉTÉ IA", color: "blue" },
  template: { key: "template", badge: "COMPLÉTÉ (TEMPLATE)", color: "blue" },
  arbitrate: { key: "arbitrate", badge: "À ARBITRER", color: "orange" },
};
