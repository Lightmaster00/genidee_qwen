// Démo instantanée : compte + projets + espace prestataire.
//   npm run seed   (puis npm start)
import "./env.js"; // charge .env avant storage.js (DATA_DIR)
import { store, uid, now } from "./storage.js";
import { hashPassword } from "./auth.js";
import { fieldsForDomain } from "./schema.js";

console.log("🌱 Seed GeniDée…");

function field(value, source = "human", extra = {}) {
  return { value, source, skipped: false, locked: false, arbitrate: false, comments: [], ...extra };
}

// --- Comptes démo ---
if (!store.findUserByEmail("demo@genidee.app")) {
  const { salt, hash } = hashPassword("demo1234");
  store.createUser({ id: uid("u_"), name: "Léa (démo)", email: "demo@genidee.app", salt, hash, plan: "business", intakeAccess: [], createdAt: now() });
}
if (!store.findUserByEmail("studio@genidee.app")) {
  const { salt, hash } = hashPassword("studio1234");
  store.createUser({ id: uid("u_"), name: "Studio Lumière", email: "studio@genidee.app", salt, hash, plan: "business", intakeAccess: [], createdAt: now() });
}
const lea = store.findUserByEmail("demo@genidee.app");
const studio = store.findUserByEmail("studio@genidee.app");

// --- Espace prestataire du studio ---
let intake = store.db.intakes.find((i) => i.userId === studio.id);
if (!intake) {
  intake = store.createIntake({
    id: uid("in_"), userId: studio.id, name: "Studio Lumière", slug: uid(),
    extraQuestions: ["Existe-t-il une charte graphique ou un site existant ?", "Qui est le point de contact technique côté client ?"],
    createdAt: now(),
  });
  studio.intakeAccess = [intake.id];
}

// --- Projet démo 1 : SaaS (maturation à ~60 %) ---
if (!store.db.projects.some((p) => p.id === "p_demo_saas")) {
  const fields = {};
  for (const f of fieldsForDomain("saas")) fields[f.id] = field(null);
  fields["intention.objective"] = field("Aider les indépendants de la création à facturer et suivre leurs paiements récurrents sans logiciel comptable complexe.");
  fields["intention.problem"] = field("Les créatifs indépendants abandonnent leurs abonnements clients dans des tableurs : factures impayées non détectées, revenus réels invisibles.");
  fields["intention.audience"] = field("Illustrateurs, motion designers et développeurs freelance en France, 1-5 clients récurrents.");
  fields["intention.nonObjectives"] = field(["Comptabilité complète (déclaration fiscale)", "Gestion de stock", "Facturation hors abonnements"], "human", { source: "human" });
  fields["constraints.budget"] = field(4000);
  fields["constraints.deadline"] = field(4);
  fields["constraints.skills"] = field(["Développement", "Design"], "human");
  fields["constraints.tools"] = field("1 développeur fullstack (le porteur), compte Stripe, pas d'infra existante.");
  fields["constraints.legal"] = field("RGPD / données personnelles");
  fields["risks.invariants"] = field(["Les données clients doivent être exportables en un clic", "Fonctionne hors ligne pour la consultation"], "human");
  fields["risks.risks"] = field(["Concurrence des logiciels comptables qui ajoutent des modules récurrents"], "human");
  fields["success.deliverables"] = field(["Application web v1 en production", "3 clients pilotes payants"], "human");
  fields["success.criteria"] = field(["80 % de factures récurrentes envoyées sans intervention manuelle (mesuré sur 3 mois)"], "human");
  fields["arch.features"] = field(["Suivi des abonnements clients et relances automatiques", "Tableau de bord de revenus récurrents (MRR) par client et par mois", "Factures Stripe générées et envoyées automatiquement", "Export comptable CSV compatible avec les experts-comptables", "Alertes de churn (annulation prévue)"], "ai", { source: "ai" });
  fields["arch.entities"] = field(["Utilisateur", "Client", "Abonnement", "Facture"], "ai", { source: "ai" });
  fields["arch.platform"] = field("Web");
  fields["arch.tech"] = field("SvelteKit + PostgreSQL (Le porteur est à l'aise sur cette stack)");
  const p = store.createProject({
    id: "p_demo_saas", ownerId: lea.id, ownerEmail: lea.email, ownerName: lea.name,
    intakeId: intake.id, intakeName: intake.name,
    name: "Recurrent — facturation récurrente pour créatifs",
    ideaRaw: "Une petite app qui gère mes abonnements clients (factures récurrentes, relances, vu du MRR) pour les créas indépendants, sans tableur.",
    domain: "saas", fields,
    intakeQuestions: intake.extraQuestions.map((q) => ({ id: uid("iq_"), text: q, answer: null })),
    specs: [], specsExpected: 3, specsGenerated: false, sectionStatus: {},
    createdAt: now(), updatedAt: now(),
  });
  // Specs pré-générées (source template)
  await (await import("./specs.js")).generateSpecs(p);
}

// --- Projet démo 2 : jeu vidéo (départ brut, 1 champ) ---
if (!store.db.projects.some((p) => p.id === "p_demo_game")) {
  const fields = {};
  for (const f of fieldsForDomain("game")) fields[f.id] = field(null);
  fields["intention.objective"] = field("Créer un jeu narratif cozy de 2 h sur une jardinière nocturne, à développer en 1 an à deux.");
  const p = store.createProject({
    id: "p_demo_game", ownerId: lea.id, ownerEmail: lea.email, ownerName: lea.name,
    intakeId: null, intakeName: null,
    name: "Jardin de minuit",
    ideaRaw: "Un jeu vidéo cozy où tu fais pousser un jardin à minuit, des plantes qui racontent des histoires, ambiance pixel art douce, solo, 2h de contenu.",
    domain: "game", fields,
    intakeQuestions: [], specs: [], specsExpected: 3, specsGenerated: false, sectionStatus: {},
    createdAt: now(), updatedAt: now(),
  });
}

// --- Lien de partage du projet SaaS ---
if (!store.db.shares.some((s) => s.projectId === "p_demo_saas")) {
  store.createShare({ token: "demo_share_saas", projectId: "p_demo_saas", ownerUserId: lea.id, visibility: "public", password: null, expiresAt: null, emails: [], sectionStatus: {}, createdAt: now() });
}

store.save();
console.log("✅ Démo prête :");
console.log("   • Porteur   : demo@genidee.app / demo1234  (2 projets, plan Business)");
console.log("   • Prestataire: studio@genidee.app / studio1234 (espace d'accueil « Studio Lumière »)");
console.log("   • Partage   : http://localhost:4000/share/demo_share_saas");
