// GeniDée — MVP serveur
// Plateforme de maturation & standardisation de projets.
import "./env.js"; // d'abord : charge .env avant que ai.js lise process.env
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { store, uid, now } from "./storage.js";
import { hashPassword, verifyPassword, issueSession, sessionCookie, clearSessionCookie, parseCookies, requireUser, currentUser } from "./auth.js";
import { DOMAINS, PILLARS, fieldsForDomain, SCHEMA_VERSION } from "./schema.js";
import { detectDomain, maturity, coherenceAlerts, markArbitrate, nextQuestions, questionProgress, isAnswered } from "./engine.js";
import { generateSpecs, SPEC_DEFS, templateDraft } from "./specs.js";
import { aiEnabled, llmChallenges } from "./ai.js";
import { exportMarkdown, exportJSON, exportPDF } from "./exports.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "2mb" }));
app.use((req, res, next) => { req.cookies = parseCookies(req); next(); });
app.use(express.static(path.join(__dirname, "..", "public")));

const FREE_PROJECT_LIMIT = 3;
const shareUrl = (req, token) => `${req.protocol}://${req.get("host")}/share/${token}`;

// ---------------------------------------------------------------------------
// Utilitaires projet
// ---------------------------------------------------------------------------
function emptyFields(domain) {
  const fields = {};
  for (const f of fieldsForDomain(domain)) {
    fields[f.id] = { value: null, source: null, skipped: false, locked: false, arbitrate: false, comments: [] };
  }
  return fields;
}

function projectSummary(p) {
  const m = maturity(p);
  return {
    id: p.id, name: p.name, domain: p.domain, idea: p.ideaRaw,
    createdAt: p.createdAt, updatedAt: p.updatedAt,
    maturity: m.overall, alerts: coherenceAlerts(p).filter((a) => a.severity !== "soft").length,
    progress: questionProgress(p), specsGenerated: p.specsGenerated,
  };
}

function projectDetail(p) {
  markArbitrate(p);
  return {
    project: {
      ...p,
      maturity: maturity(p),
      alerts: coherenceAlerts(p),
      questions: nextQuestions(p, 3),
      progress: questionProgress(p),
    },
    schema: { version: SCHEMA_VERSION, domains: DOMAINS, pillars: PILLARS, fields: fieldsForDomain(p.domain) },
    aiEnabled: aiEnabled(),
  };
}

function own(req, res, id) {
  const p = store.findProject(id);
  if (!p) { res.status(404).json({ error: " projet introuvable" }); return null; }
  if (p.ownerId && p.ownerId !== req.user.id) { res.status(403).json({ error: "non autorisé" }); return null; }
  return p;
}

// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------
app.get("/api/meta", (req, res) => {
  const me = currentUser(req);
  res.json({
    aiEnabled: aiEnabled(),
    domains: DOMAINS,
    pillars: PILLARS,
    me: me ? { id: me.id, name: me.name, email: me.email, plan: me.plan } : null,
  });
});

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
app.post("/api/auth/register", (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: "Nom, e-mail et mot de passe (6+ caractères) requis." });
  }
  if (store.findUserByEmail(email)) return res.status(409).json({ error: "Un compte existe déjà avec cet e-mail." });
  const { salt, hash } = hashPassword(password);
  const user = store.createUser({ id: uid("u_"), name: String(name).trim(), email: String(email).trim().toLowerCase(), salt, hash, plan: "free", createdAt: now() });
  const s = issueSession(user.id);
  res.setHeader("Set-Cookie", sessionCookie(s.token));
  res.json({ ok: true, me: { id: user.id, name: user.name, email: user.email, plan: user.plan } });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const user = store.findUserByEmail(email || "");
  if (!user || !verifyPassword(password || "", user)) return res.status(401).json({ error: "Identifiants incorrects." });
  const s = issueSession(user.id);
  res.setHeader("Set-Cookie", sessionCookie(s.token));
  res.json({ ok: true, me: { id: user.id, name: user.name, email: user.email, plan: user.plan } });
});

app.post("/api/auth/logout", (req, res) => {
  const { session } = req.cookies;
  if (session) store.deleteSession(session);
  res.setHeader("Set-Cookie", clearSessionCookie());
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => {
  const me = currentUser(req);
  res.json(me ? { id: me.id, name: me.name, email: me.email, plan: me.plan } : null);
});

// ---------------------------------------------------------------------------
// Projets
// ---------------------------------------------------------------------------
app.get("/api/projects", requireUser, (req, res) => {
  const mine = store.db.projects.filter((p) => p.ownerId === req.user.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ projects: mine.map(projectSummary) });
});

app.post("/api/projects", (req, res) => {
  const { idea, name, domain, intakeSlug } = req.body || {};
  if (!idea || String(idea).trim().length < 10) {
    return res.status(400).json({ error: "Décris ton idée en quelques phrases (10 caractères minimum) pour lancer la maturation." });
  }
  const me = currentUser(req);
  let intake = null;
  if (intakeSlug) intake = store.findIntakeBySlug(intakeSlug);
  if (!me && !intake) return res.status(401).json({ error: "Crée un compte pour lancer un projet." });
  if (me && me.plan === "free") {
    const count = store.db.projects.filter((p) => p.ownerId === me.id).length;
    if (count >= FREE_PROJECT_LIMIT) {
      return res.status(402).json({ error: `Plan gratuit : ${FREE_PROJECT_LIMIT} projets maximum. Passe au plan Pro pour des projets illimités.` });
    }
  }
  const det = detectDomain(idea + " " + (name || ""));
  const dom = DOMAINS[domain] ? domain : det.domain;
  const p = store.createProject({
    id: uid("p_"),
    ownerId: me?.id || null,
    ownerEmail: me?.email || null,
    ownerName: me?.name || null,
    intakeId: intake?.id || null,
    intakeName: intake?.name || null,
    name: String(name || "").trim() || String(idea).trim().slice(0, 48),
    ideaRaw: String(idea).trim(),
    domain: dom,
    domainDetected: domain || null,
    fields: emptyFields(dom),
    intakeQuestions: (intake?.extraQuestions || []).map((q) => ({ id: uid("iq_"), text: q, answer: null })),
    specs: [],
    specsExpected: (SPEC_DEFS[dom] || SPEC_DEFS.saas).length,
    specsGenerated: false,
    sectionStatus: {},
    createdAt: now(),
    updatedAt: now(),
  });
  res.status(201).json(projectDetail(p).project);
});

app.get("/api/projects/:id", (req, res) => {
  const p = store.findProject(req.params.id);
  if (!p) return res.status(404).json({ error: "Projet introuvable" });
  const me = currentUser(req);
  if (p.ownerId && me && p.ownerId === me.id) return res.json(projectDetail(p));
  if (me && me.intakeAccess?.includes(p.intakeId || "")) return res.json(projectDetail(p)); // prestataire
  res.status(403).json({ error: "Accès refusé — utilise le lien de partage." });
});

app.put("/api/projects/:id", requireUser, (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  const { name, domain, ideaRaw } = req.body || {};
  const patch = {};
  if (name !== undefined) patch.name = String(name).slice(0, 80);
  if (ideaRaw !== undefined) patch.ideaRaw = String(ideaRaw);
  if (domain && DOMAINS[domain] && domain !== p.domain) {
    patch.domain = domain;
    patch.fields = { ...p.fields, ...emptyFields(domain) };
    patch.specs = [];
    patch.specsExpected = (SPEC_DEFS[domain] || SPEC_DEFS.saas).length;
    patch.specsGenerated = false;
  }
  store.updateProject(p.id, patch);
  res.json(projectDetail(store.findProject(p.id)).project);
});

// Réponses au questionnement — fusion des champs, puis recalcul des arbitrages
app.put("/api/projects/:id/fields", requireUser, (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  const incoming = req.body?.fields || {};
  for (const [id, patch] of Object.entries(incoming)) {
    const cur = p.fields[id];
    if (!cur || cur.locked) continue;
    if (patch.value !== undefined) {
      let v = patch.value;
      if (v !== null && v !== "" && !(Array.isArray(v) && v.length === 0)) {
        cur.value = v;
        cur.source = patch.source || "human";
        cur.skipped = false;
      } else {
        cur.value = null;
        cur.source = null;
      }
    }
    if (patch.skipped !== undefined) cur.skipped = patch.skipped === true;
    if (patch.unlock) cur.locked = false;
  }
  markArbitrate(p);
  store.save();
  res.json(projectDetail(p).project);
});

app.post("/api/projects/:id/challenge", requireUser, async (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  if (aiEnabled()) {
    try {
      const challenges = await llmChallenges(p, 3);
      return res.json({ challenges, engine: "ai" });
    } catch (err) {
      console.warn("[challenge] LLM indisponible:", err.message);
    }
  }
  // Fallback règles : incohérences actives + relance des champs critiques vides
  const alerts = coherenceAlerts(p);
  const challenges = alerts.filter((a) => a.severity !== "soft").map((a) => ({ text: a.message, fields: a.fields }));
  for (const f of nextQuestions(p, 3)) {
    if (["intention.objective", "intention.audience", "intention.problem"].includes(f.id)) {
      challenges.push({ text: `Encore un angle mort fondamental : ${f.question}`, fields: [f.id] });
    }
  }
  res.json({ challenges: challenges.slice(0, 3), engine: "rules" });
});

// Brouillon IA (ou template) pour un champ
app.post("/api/projects/:id/fields/:fid/draft", requireUser, async (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  const def = fieldsForDomain(p.domain).find((f) => f.id === req.params.fid);
  if (!def) return res.status(404).json({ error: "Champ inconnu" });
  if (p.fields[def.id]?.locked) return res.status(409).json({ error: "Champ verrouillé" });
  if (aiEnabled()) {
    try {
      const value = await llmFieldDraft(p, def);
      return res.json({ value, source: "ai" });
    } catch (err) {
      console.warn("[draft] LLM indisponible:", err.message);
    }
  }
  res.json({ value: templateDraft(p, def), source: "template" });
});

app.post("/api/projects/:id/specs/generate", requireUser, async (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  const specs = await generateSpecs(p, { force: req.body?.force === true });
  markArbitrate(p);
  store.save();
  res.json({ specs, project: projectDetail(p).project });
});

app.put("/api/projects/:id/specs", requireUser, (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  const incoming = req.body?.specs || {};
  for (const [id, patch] of Object.entries(incoming)) {
    const s = p.specs?.find((x) => x.id === id);
    if (!s || s.locked) continue;
    if (patch.content !== undefined) { s.content = String(patch.content); if (s.source !== "human") s.source = "ai"; }
    if (patch.locked !== undefined) s.locked = patch.locked === true;
  }
  store.save();
  res.json(projectDetail(p).project);
});

// ---------------------------------------------------------------------------
// Partage (Vue Humaine)
// ---------------------------------------------------------------------------
app.post("/api/projects/:id/share", requireUser, (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  const { visibility = "public", password, expiresAt, emails } = req.body || {};
  const existing = store.db.shares.find((s) => s.projectId === p.id);
  const data = {
    visibility: ["public", "password", "private"].includes(visibility) ? visibility : "public",
    password: visibility === "password" ? String(password || "") : null,
    expiresAt: expiresAt || null,
    emails: visibility === "private" ? (emails || []).map((e) => String(e).toLowerCase()) : [],
  };
  const share = existing
    ? store.updateShare(existing.token, data)
    : store.createShare({ token: uid(), projectId: p.id, ownerUserId: p.ownerId, sectionStatus: {}, createdAt: now(), ...data });
  markArbitrate(p);
  store.save();
  res.json({ token: share.token, url: shareUrl(req, share.token), visibility: share.visibility });
});

// ---------------------------------------------------------------------------
// Vue de partage (publique)
// ---------------------------------------------------------------------------
function shareAccess(req, share) {
  const me = currentUser(req);
  if (share.expiresAt && new Date(share.expiresAt) < new Date()) return { ok: false, reason: "expired" };
  if (share.visibility === "public") {
    return { ok: true, canComment: true, viewer: me?.name || null };
  }
  if (share.visibility === "password") {
    const cookieVal = req.cookies[`share:${share.token}`];
    const pw = req.body?.password || req.query.password;
    if (pw && share.password && pw === share.password) {
      req.res.setHeader("Set-Cookie", `share:${share.token}=${share.password}; HttpOnly; Path=/; Max-Age=604800`);
      return { ok: true, canComment: true, viewer: me?.name || req.body?.name || null };
    }
    if (cookieVal) return { ok: true, canComment: true, viewer: me?.name || null };
    return { ok: false, reason: "password" };
  }
  // private
  if (me && (me.id === share.ownerId || (share.emails || []).includes(me.email))) {
    return { ok: true, canComment: true, viewer: me.name };
  }
  return { ok: false, reason: "private" };
}

function sharePayload(project, share, access) {
  const fields = fieldsForDomain(project.domain);
  const sections = PILLARS.filter((pl) => pl.id !== "specs").map((pl) => ({
    id: pl.id, label: pl.label, icon: pl.icon,
    status: share.sectionStatus[pl.id]?.status || "pending",
    blocks: fields.filter((f) => f.pillar === pl.id).map((f) => {
      const st = project.fields[f.id] || {};
      return {
        id: f.id, label: f.label, type: f.type, unit: f.unit || null,
        value: st.value ?? null, source: st.source ?? null, arbitrate: st.arbitrate || false,
        comments: st.comments || [],
      };
    }),
  }));
  return {
    share: {
      visibility: share.visibility,
      ownerName: store.findUser(share.ownerUserId)?.name || project.ownerName || "Le porteur",
      intakeName: project.intakeName || null,
      sectionStatus: share.sectionStatus,
      canComment: access.canComment,
    },
    project: {
      name: project.name, domain: project.domain, domainLabel: DOMAINS[project.domain].label,
      ideaRaw: project.ideaRaw, updatedAt: project.updatedAt,
      maturity: maturity(project), alerts: coherenceAlerts(project),
      sections,
      specs: (project.specs || []).map((s) => ({ ...s, comments: s.comments || [] })),
    },
  };
}

app.get("/share/:token", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "share.html"));
});

app.get("/api/shares/:token", (req, res) => {
  const share = store.findShare(req.params.token);
  if (!share) return res.status(404).json({ error: "Lien invalide" });
  const project = store.findProject(share.projectId);
  if (!project) return res.status(404).json({ error: "Dossier supprimé" });
  const access = shareAccess(req, share);
  if (!access.ok) {
    return res.status(access.reason === "password" ? 401 : 403).json({ error: access.reason });
  }
  markArbitrate(project);
  res.json(sharePayload(project, share, access));
});

app.post("/api/shares/:token/comments", (req, res) => {
  const share = store.findShare(req.params.token);
  if (!share) return res.status(404).json({ error: "Lien invalide" });
  const project = store.findProject(share.projectId);
  if (!project) return res.status(404).json({ error: "Dossier supprimé" });
  const access = shareAccess(req, share);
  if (!access.ok) return res.status(access.reason === "password" ? 401 : 403).json({ error: access.reason });
  const { blockId, text, name } = req.body || {};
  if (!blockId || !String(text).trim()) return res.status(400).json({ error: "Commentaire vide" });
  const block = project.fields?.[blockId] || project.specs?.find((s) => s.id === blockId);
  if (!block) return res.status(404).json({ error: "Bloc inconnu" });
  if (!block.comments) block.comments = [];
  const comment = { by: access.viewer || name || "Anonyme", text: String(text).trim().slice(0, 2000), at: now() };
  block.comments.push(comment);
  store.save();
  res.json({ comment, total: block.comments.length });
});

app.post("/api/shares/:token/sections", (req, res) => {
  const share = store.findShare(req.params.token);
  if (!share) return res.status(404).json({ error: "Lien invalide" });
  const access = shareAccess(req, share);
  if (!access.ok) return res.status(403).json({ error: access.reason });
  const { pillar, status } = req.body || {};
  if (!PILLARS.some((p) => p.id === pillar)) return res.status(400).json({ error: "Pilier inconnu" });
  share.sectionStatus[pillar] = { status: ["validated", "pending"].includes(status) ? status : "pending", by: access.viewer || "Receveur", at: now() };
  store.save();
  res.json({ sectionStatus: share.sectionStatus });
});

// ---------------------------------------------------------------------------
// Espace prestataire (B2B) — liens d'accueil personnalisés
// ---------------------------------------------------------------------------
app.get("/api/intakes", requireUser, (req, res) => {
  const list = store.db.intakes.filter((i) => i.userId === req.user.id);
  res.json({
    intakes: list.map((i) => ({
      id: i.id, name: i.name, slug: i.slug, extraQuestions: i.extraQuestions.length,
      url: `${req.protocol}://${req.get("host")}/#/go/${i.slug}`,
      received: store.db.projects.filter((p) => p.intakeId === i.id).length,
    })),
    allowed: req.user.plan === "business" || req.user.plan === "pro",
  });
});

app.post("/api/intakes", requireUser, (req, res) => {
  if (req.user.plan !== "business" && req.user.plan !== "pro") {
    return res.status(402).json({ error: "Les liens d'accueil personnalisés font partie du plan Pro/Business." });
  }
  const { name, extraQuestions } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ error: "Donne un nom à ton espace (ex : « Studio Lumière »)." });
  const intake = store.createIntake({
    id: uid("in_"), userId: req.user.id, name: String(name).trim(),
    slug: uid(), extraQuestions: (extraQuestions || []).map((q) => String(q).trim()).filter(Boolean).slice(0, 10),
    createdAt: now(),
  });
  // Donner au propriétaire l'accès direct aux projets reçus
  req.user.intakeAccess = [...(req.user.intakeAccess || []), intake.id];
  store.save();
  res.status(201).json({ id: intake.id, slug: intake.slug });
});

app.get("/api/intakes/:id", requireUser, (req, res) => {
  const intake = store.findIntake(req.params.id);
  if (!intake || (intake.userId !== req.user.id && !req.user.intakeAccess?.includes(intake.id))) {
    return res.status(403).json({ error: "Accès refusé" });
  }
  const projects = store.db.projects.filter((p) => p.intakeId === intake.id).map((p) => {
    const m = maturity(p);
    return {
      ...projectSummary(p),
      ownerName: p.ownerName, ownerEmail: p.ownerEmail,
      answers: (p.intakeQuestions || []).map((q) => ({ text: q.text, answer: q.answer })),
    };
  });
  res.json({ intake, projects });
});

// Répondre aux questions supplémentaires du prestataire
app.put("/api/projects/:id/intake-answers", (req, res) => {
  const p = store.findProject(req.params.id);
  if (!p) return res.status(404).json({ error: "Projet introuvable" });
  const me = currentUser(req);
  if (!me || me.id !== p.ownerId) return res.status(403).json({ error: "Accès refusé" });
  const answers = req.body?.answers || {};
  for (const q of p.intakeQuestions || []) if (answers[q.id] !== undefined) q.answer = String(answers[q.id]);
  store.save();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------
app.get("/api/projects/:id/export", requireUser, (req, res) => {
  const p = own(req, res, req.params.id);
  if (!p) return;
  const format = (req.query.format || "md").toLowerCase();
  const branding = req.user.plan === "free";
  if (format === "pdf") return exportPDF(p, res, { branding });
  const name = p.name.replace(/[^\w\- ]/g, "").trim().replace(/\s+/g, "_").slice(0, 40);
  if (format === "json") {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="${name}.json"`);
    return res.send(exportJSON(p));
  }
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${name}.md"`);
  res.send(exportMarkdown(p, { branding }));
});

// ---------------------------------------------------------------------------
// Page publique de l'espace d'accueil prestataire (rendu par la SPA, #/go/:slug)
// ---------------------------------------------------------------------------
app.get("/api/go/:slug", (req, res) => {
  const intake = store.findIntakeBySlug(req.params.slug);
  if (!intake) return res.status(404).json({ error: "Espace introuvable" });
  const owner = store.findUser(intake.userId);
  res.json({ name: intake.name, ownerName: owner?.name || null, extraQuestions: intake.extraQuestions, slug: intake.slug });
});

// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`\n  ⚡ GeniDée MVP — http://localhost:${PORT}`);
  console.log(`     IA : ${aiEnabled() ? `activée (${process.env.OPENAI_MODEL || "gpt-4o-mini"})` : "inactive (moteur de règles)"}`);
  console.log("");
});
