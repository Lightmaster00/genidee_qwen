/* GeniDée — SPA (vanilla JS) */
const $app = document.getElementById("app");
const state = {
  meta: null,
  project: null,
  drafts: {},       // { fieldId: { value, source, skipped } }
  challenges: null,
  specEditing: null,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (x) => Math.round((x || 0) * 100);

function toast(msg, isErr = false) {
  const t = document.createElement("div");
  t.className = "toast" + (isErr ? " err" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  let data = null;
  try { data = await res.json(); } catch { /* non JSON */ }
  if (!res.ok) {
    if (res.status === 401 && !/auth|shares/.test(path)) { state.me = null; location.hash = "#/login"; }
    throw new Error((data && data.error) || `Erreur ${res.status}`);
  }
  return data;
}

const fmtVal = (v, f) => {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.filter(Boolean).join("\n");
  if (typeof v === "number") return `${v}${f?.unit ? " " + f.unit : ""}`;
  return String(v);
};
const hasVal = (v) => v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0) && String(v).trim() !== "";

// ---------------------------------------------------------------------------
// Topbar & navigation
// ---------------------------------------------------------------------------
function topbar() {
  const me = state.me;
  const nav = me ? `
    <a href="#/dashboard">Mes projets</a>
    ${["pro", "business"].includes(me.plan) ? `<a href="#/intakes">Espaces clients</a>` : ""}` : "";
  return `<div class="topbar">
    <a class="logo" href="#/">Geni<span>Dée</span> ⚡</a>
    <div class="spacer"></div>
    ${nav}
    ${me ? `<span class="userchip">${esc(me.name)} · ${me.plan}</span><button class="btn ghost sm" id="logout">Quitter</button>`
         : `<a class="btn ghost sm" href="#/login">Connexion</a><a class="btn sm" href="#/register">Créer un compte</a>`}
  </div>`;
}

// ---------------------------------------------------------------------------
// VUE — Landing
// ---------------------------------------------------------------------------
function vLanding() {
  $app.innerHTML = `${topbar()}<div class="wrap">
    <div class="hero">
      <h1>Passez d'une <em>idée floue</em> à un dossier de projet <em>complet, arbitré et standardisé</em>.</h1>
      <p>GeniDée mature vos projets (logiciel, jeu vidéo, DIY…) avec un moteur de questionnement,
         détecte vos incohérences, génère les spécifications — et exporte le tout pour un humain… ou une IA.</p>
      <a class="btn" style="font-size:16px;padding:12px 24px" href="${state.me ? "#/start" : "#/register"}">
        ${state.me ? "Maturation d'un projet →" : "Commencer gratuitement →"}</a>
    </div>
    <div class="landing-grid">
      <div class="step"><div class="n">01</div><h3>Initialisation fluide</h3><p>Vous écrivez votre idée en quelques phrases. GeniDée détecte le domaine et construit l'arbre de maturation adapté.</p></div>
      <div class="step"><div class="n">02</div><h3>Maturation guidée</h3><p>1-3 questions ciblées à la fois, un sparring-partner IA qui challenge les angles morts, des jauges par pilier, incohérences signalées en direct.</p></div>
      <div class="step"><div class="n">03</div><h3>Dossier exploitable</h3><p>Spécifications générées, blocs marqués <span class="badge human">VALIDÉ HUMAIN</span> <span class="badge ai">COMPLÉTÉ IA</span> <span class="badge arbitrate">À ARBITRER</span>, partage par lien, exports MD / JSON / PDF.</p></div>
    </div>
    <div class="landing-grid" style="max-width:700px">
      <div class="step"><div class="n">💻</div><h3>Logiciel / SaaS</h3><p>User stories, modèle de données, parcours critiques, découpage technique.</p></div>
      <div class="step"><div class="n">🎮</div><h3>Jeu vidéo</h3><p>Core loop, mécaniques, progression, GDD, découpage de production.</p></div>
      <div class="step"><div class="n">🔧</div><h3>DIY / Objet</h3><p>BOM, plan de fabrication, analyse de sécurité, contraintes mécanique/électronique.</p></div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// VUE — Auth
// ---------------------------------------------------------------------------
async function vAuth(mode) {
  const isLogin = mode === "login";
  $app.innerHTML = `${topbar()}<div class="wrap"><div class="auth-box"><div class="card">
    <h3>${isLogin ? "Connexion" : "Créer un compte"}</h3>
    <label class="f">Nom</label><input id="a-name" placeholder="Votre nom" ${isLogin ? "style=display:none" : ""} />
    <label class="f" style="margin-top:10px">E-mail</label><input id="a-email" type="email" placeholder="vous@exemple.fr" />
    <label class="f" style="margin-top:10px">Mot de passe</label><input id="a-pass" type="password" placeholder="6 caractères min." />
    <div id="a-err" class="draft-note"></div>
    <button class="btn" id="a-go" style="margin-top:14px;width:100%;justify-content:center">${isLogin ? "Se connecter" : "Créer mon compte"}</button>
    <p class="meta" style="margin-top:12px">
      ${isLogin ? `Pas de compte ? <a href="#/register">Créer un compte</a><br>Démo : <code>demo@genidee.app</code> / <code>demo1234</code>` : `Déjà un compte ? <a href="#/login">Se connecter</a>`}
    </p>
  </div></div></div>`;
  document.getElementById("a-go").onclick = async () => {
    const body = { email: v("a-email"), password: v("a-pass") };
    if (!isLogin) body.name = v("a-name");
    try {
      const r = await api(`/api/auth/${mode}`, { method: "POST", body });
      state.me = r.me;
      state.meta.me = r.me;
      const next = sessionStorage.getItem("gd_next");
      sessionStorage.removeItem("gd_next");
      location.hash = next || "#/dashboard";
    } catch (e) {
      document.getElementById("a-err").textContent = e.message;
    }
  };
  function v(id) { return document.getElementById(id).value.trim(); }
}

// ---------------------------------------------------------------------------
// VUE — Dashboard
// ---------------------------------------------------------------------------
async function vDashboard() {
  $app.innerHTML = `${topbar()}<div class="wrap">
    <div style="display:flex;align-items:center;margin-bottom:20px">
      <h2 style="margin:0">Mes projets</h2><div class="spacer" style="flex:1"></div>
      <a class="btn" href="#/start">+ Nouveau projet</a>
    </div>
    <div id="projs" class="empty">Chargement…</div>
  </div>`;
  try {
    const { projects } = await api("/api/projects");
    const el = document.getElementById("projs");
    if (!projects.length) {
      el.innerHTML = `<div class="empty">Aucun projet. <a href="#/start">Commencer par une idée →</a></div>`;
      return;
    }
    el.innerHTML = projects.map((p) => `
      <div class="card proj-card" style="margin-bottom:12px">
        <div class="prow" data-go="#/project/${p.id}">
          <span style="font-size:20px">${(state.meta.domains[p.domain] || {}).icon || "📁"}</span>
          <div style="flex:1">
            <div class="pname">${esc(p.name)}</div>
            <div class="meta">${esc((state.meta.domains[p.domain] || {}).label || p.domain)} · ${p.progress.answered}/${p.progress.total} champs · ${p.alerts ? p.alerts + " point(s) à arbitrer" : ""} ${p.specsGenerated ? "· specs générées" : ""}</div>
          </div>
          <div class="gauge" style="width:160px"><i style="width:${pct(p.maturity)}%"></i></div>
          <b>${pct(p.maturity)}%</b>
        </div>
      </div>`).join("");
    el.querySelectorAll("[data-go]").forEach((n) => (n.onclick = () => (location.hash = n.dataset.go)));
  } catch (e) { toast(e.message, true); }
}

// ---------------------------------------------------------------------------
// VUE — Nouveau projet (Phase 1 : initialisation)
// ---------------------------------------------------------------------------
function vStart() {
  const domains = state.meta.domains;
  $app.innerHTML = `${topbar()}<div class="wrap" style="max-width:720px">
    <h2>Nouveau projet</h2>
    <div class="card" style="margin-top:16px">
      <label class="f">Votre idée, en quelques phrases</label>
      <textarea id="s-idea" rows="5" placeholder="Ex : une petite app qui gère les abonnements de mes clients créatifs…"></textarea>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px">
        <div><label class="f">Nom du projet (optionnel)</label><input id="s-name" placeholder="Ex : Recurrent" /></div>
        <div><label class="f">Domaine (auto-détecté si vide)</label>
          <select id="s-domain"><option value="">— auto —</option>${Object.values(domains).map((d) => `<option value="${d.id}">${d.icon} ${d.label}</option>`).join("")}</select>
        </div>
      </div>
      <div id="s-err" class="draft-note"></div>
      <button class="btn" id="s-go" style="margin-top:16px">Lancer la maturation →</button>
    </div>
  </div>`;
  document.getElementById("s-go").onclick = async () => {
    const idea = document.getElementById("s-idea").value.trim();
    try {
      const p = await api("/api/projects", { method: "POST", body: { idea, name: document.getElementById("s-name").value.trim(), domain: document.getElementById("s-domain").value || undefined } });
      location.hash = `#/project/${p.id}`;
    } catch (e) { document.getElementById("s-err").textContent = e.message; }
  };
}

// ---------------------------------------------------------------------------
// VUE — Projet (Phase 2 maturation + Phase 3 specs + Phase 4 partage/export)
// ---------------------------------------------------------------------------
async function vProject(id) {
  state.drafts = {};
  state.challenges = null;
  state.specEditing = null;
  $app.innerHTML = `${topbar()}<div class="wrap"><div id="p-root" class="empty">Chargement du dossier…</div></div>`;
  await loadProject(id);
  renderProject();
}

async function loadProject(id) {
  const d = await api(`/api/projects/${id}`);
  state.project = d.project;
  state.fieldsDef = d.schema.fields;
  state.meta.aiEnabled = d.aiEnabled;
}
function setProject(r) {
  state.project = { ...r };
}

function renderProject() {
  const p = state.project;
  const root = document.getElementById("p-root");
  root.className = "";
  const dom = state.meta.domains[p.domain];
  root.innerHTML = `
  <div class="grid-main">
    <div class="col-side">
      <div class="card">
        <h3>Jauge de maturité</h3>
        <div class="gauge-big"><span class="num">${pct(p.maturity.overall)}%</span><span class="meta">complétude du noyau</span></div>
        <div style="height:10px"></div>
        ${state.meta.pillars.filter((x) => x.id !== "specs").map((pl) => `
          <div class="gauge-row"><span class="glabel">${pl.icon} ${pl.label}</span>
            <div class="gauge"><i style="width:${pct(p.maturity.pillars[pl.id] ?? 0)}%"></i></div>
            <span class="gpct">${pct(p.maturity.pillars[pl.id] ?? 0)}%</span></div>`).join("")}
        <div class="gauge-row"><span class="glabel">📄 Spécifications</span>
          <div class="gauge"><i style="width:${pct(p.maturity.specs)}%"></i></div>
          <span class="gpct">${pct(p.maturity.specs)}%</span></div>
      </div>
      <div class="card">
        <h3>⚠ Points à arbitrer</h3>
        ${p.alerts.length ? p.alerts.map((a) => `
          <div class="alert ${a.severity === "soft" ? "soft" : ""}">
            <div class="a-fields">${a.fields.map(esc).join(" · ")}</div>${esc(a.message)}
          </div>`).join("") : `<div class="meta">Aucune incohérence détectée. ✔</div>`}
      </div>
      <div class="card">
        <h3>📤 Export</h3>
        <div style="display:flex;flex-direction:column;gap:8px">
          <a class="btn ghost sm" href="/api/projects/${p.id}/export?format=md" style="justify-content:center">Markdown IA-Ready</a>
          <a class="btn ghost sm" href="/api/projects/${p.id}/export?format=json" style="justify-content:center">JSON (schéma typé)</a>
          <a class="btn ghost sm" href="/api/projects/${p.id}/export?format=pdf" style="justify-content:center">PDF</a>
          ${state.me?.plan === "free" ? `<div class="meta">Plan gratuit : mention GeniDée dans les exports. Passez Pro pour un dossier « clean ».</div>` : ""}
        </div>
      </div>
      <div class="card" id="share-card">
        <h3>🔗 Partage</h3>
        <div id="share-body"></div>
      </div>
    </div>
    <div class="col-main">
      <div class="card" style="margin-bottom:16px">
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <span style="font-size:26px">${dom.icon}</span>
          <input id="p-name" value="${esc(p.name)}" style="font-weight:700;font-size:16px;max-width:380px" />
          <select id="p-domain" style="max-width:230px">${Object.values(state.meta.domains).map((d) => `<option value="${d.id}" ${d.id === p.domain ? "selected" : ""}>${d.icon} ${d.label}</option>`).join("")}</select>
          <button class="btn sm" id="p-save-meta">Enregistrer</button>
          <span class="meta" style="margin-left:auto">mis à jour le ${new Date(p.updatedAt).toLocaleDateString("fr-FR")}</span>
        </div>
      </div>
      <div class="section">
        <div class="shead"><h2>🧭 Maturation guidée</h2>
          <span class="meta">${p.progress.answered}/${p.progress.total} champs traités</span>
          <div class="section-actions"><button class="btn ghost sm" id="btn-challenge">🤖 Sparring IA ${state.meta.aiEnabled ? "" : "(mode règles)"}</button></div>
        </div>
        <div id="challenges"></div>
        <div id="questions"></div>
      </div>
      ${p.intakeQuestions?.length ? `<div class="section">
        <div class="shead"><h2>📮 Questions de ${esc(p.intakeName || "l'espace")}</h2></div>
        <div id="intake-qs"></div>
      </div>` : ""}
      <div class="section">
        <div class="shead"><h2>📄 Spécifications détaillées</h2>
          <div class="section-actions">
            ${p.specs.length ? `<button class="btn ghost sm" id="btn-regen">Régénérer (non verrouillés)</button>` : ""}
            ${!p.specsGenerated ? `<button class="btn sm" id="btn-gen">Générer les spécifications</button>` : ""}
          </div>
        </div>
        <div id="specs-body"></div>
      </div>
    </div>
  </div>`;

  // --- bindings
  document.getElementById("p-save-meta").onclick = async () => {
    try {
      await api(`/api/projects/${p.id}`, { method: "PUT", body: { name: document.getElementById("p-name").value, domain: document.getElementById("p-domain").value } });
      await loadProject(p.id); toast("Projet mis à jour"); renderProject();
    } catch (e) { toast(e.message, true); }
  };

  renderShareCard();
  renderQuestions();
  renderIntakeQuestions();
  renderSpecs();
  if (state.challenges) renderChallenges();

  document.getElementById("btn-challenge").onclick = async () => {
    toast("L'IA examine le dossier…");
    try {
      const r = await api(`/api/projects/${p.id}/challenge`, { method: "POST", body: {} });
      state.challenges = { ...r, engine: r.engine };
      renderChallenges();
    } catch (e) { toast(e.message, true); }
  };
  if (document.getElementById("btn-gen")) {
    document.getElementById("btn-gen").onclick = async () => {
      const btn = document.getElementById("btn-gen");
      btn.disabled = true; btn.textContent = "Génération…";
      try {
        const r = await api(`/api/projects/${p.id}/specs/generate`, { method: "POST", body: {} });
        state.project = r.project; toast("Spécifications générées ✔"); renderProject();
      } catch (e) { toast(e.message, true); btn.disabled = false; }
    };
  }
  if (document.getElementById("btn-regen")) {
    document.getElementById("btn-regen").onclick = async () => {
      try {
        const r = await api(`/api/projects/${p.id}/specs/generate`, { method: "POST", body: { force: true } });
        state.project = r.project; toast("Spécifications régénérées (blocs verrouillés préservés)"); renderProject();
      } catch (e) { toast(e.message, true); }
    };
  }
}

// --- Questions (1-3 à la fois) ---
function renderQuestions() {
  const p = state.project;
  const box = document.getElementById("questions");
  if (!p.questions.length) {
    box.innerHTML = `<div class="card"><b>🎉 Noyau terminé.</b><div class="meta" style="margin-top:6px">Tous les champs du standard ont été traités. Vous pouvez générer les spécifications, puis partager et exporter le dossier.</div></div>`;
    return;
  }
  box.innerHTML = p.questions.map((f) => {
    const st = p.fields[f.id] || {};
    const draft = state.drafts[f.id] || { value: st.value ?? null, source: null, skipped: st.skipped };
    return `<div class="q-card" data-field="${f.id}">
      <div class="q-top">
        <span class="pill">${esc((state.meta.pillars.find((x) => x.id === f.pillar) || {}).label || "")}</span>
        <b style="font-size:13.5px">${esc(f.label)}</b>
        ${st.arbitrate ? `<span class="badge arbitrate">À ARBITRER</span>` : ""}
        ${st.locked ? `<span class="badge lock">VERROUILLÉ</span>` : ""}
      </div>
      <div class="q-text">${esc(f.question)}</div>
      <div class="q-form"></div>
      <div class="draft-note" data-draftnote></div>
      <div class="q-actions">
        <button class="btn sm" data-act="save" ${st.locked ? "disabled" : ""}>Enregistrer ma réponse</button>
        <button class="btn ghost sm" data-act="skip" ${st.locked ? "disabled" : ""}>Passer</button>
        <button class="btn ghost sm" data-act="draft" ${st.locked ? "disabled" : ""}>✨ Brouillon IA</button>
      </div>
    </div>`;
  }).join("");

  for (const f of p.questions) {
    const card = box.querySelector(`[data-field="${f.id}"]`);
    const st = p.fields[f.id] || {};
    const draft = state.drafts[f.id] = state.drafts[f.id] || { value: st.value ?? null, source: null, skipped: st.skipped };
    card.querySelector(".q-form").innerHTML = fieldForm(f, draft.value);
    bindFieldForm(card, f, draft);
    if (draft.source) card.querySelector("[data-draftnote]").textContent = draft.source === "template" ? "Brouillon généré (template) — à valider ou corriger." : "Brouillon généré par l'IA — à valider ou corriger.";
  }
}

function fieldForm(f, value) {
  switch (f.type) {
    case "text": return `<input data-in type="text" value="${esc(value || "")}" placeholder="${esc(f.placeholder || "")}" />`;
    case "textarea": return `<textarea data-in rows="3" placeholder="${esc(f.placeholder || "")}">${esc(value || "")}</textarea>`;
    case "number": return `<input data-in type="number" value="${value ?? ""}" /> <span class="meta">${f.unit || ""}</span>`;
    case "select": return `<select data-in>${(f.options || []).map((o) => `<option ${o === value ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    case "multiselect": return `<div class="chips" data-in>${(f.options || []).map((o) => `<span class="chip ${Array.isArray(value) && value.includes(o) ? "on" : ""}" data-opt="${esc(o)}">${esc(o)}</span>`).join("")}</div>`;
    case "list": {
      const items = Array.isArray(value) ? value : [];
      return `<div class="list-rows" data-in>${items.map((it) => `<div style="display:flex;gap:6px"><input value="${esc(it)}" /><button class="btn ghost sm" data-rm>✕</button></div>`).join("")}</div>
        <button class="btn ghost sm" data-add>＋ Ajouter</button>`;
    }
  }
  return `<input data-in value="${esc(value || "")}" />`;
}

function bindFieldForm(card, f, draft) {
  const form = card.querySelector(".q-form");
  form.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => b.parentElement.remove()));
  const add = form.querySelector("[data-add]");
  if (add) add.onclick = () => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:6px";
    row.innerHTML = `<input /><button class="btn ghost sm" data-rm>✕</button>`;
    row.querySelector("[data-rm]").onclick = () => row.remove();
    form.querySelector("[data-in]").appendChild(row);
  };
  form.querySelectorAll(".chip").forEach((c) => (c.onclick = () => c.classList.toggle("on")));
}

function readField(card, f) {
  const el = card.querySelector("[data-in]");
  if (!el) return null;
  switch (f.type) {
    case "text": case "textarea": case "select": {
      const v = el.value.trim(); return v || null;
    }
    case "number": {
      const v = el.value.trim(); if (v === "") return null;
      const n = Number(v); return Number.isFinite(n) ? n : null;
    }
    case "multiselect": return [...el.querySelectorAll(".chip.on")].map((c) => c.dataset.opt);
    case "list": return [...el.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
  }
  return el.value;
}

// --- Enregistrement d'une réponse ---
async function saveField(fieldId, action) {
  const p = state.project;
  const f = state.fieldsDef.find((x) => x.id === fieldId);
  const card = document.querySelector(`.q-card[data-field="${fieldId}"]`);
  const draft = state.drafts[fieldId];
  const patch = {};
  if (action === "skip") {
    patch[fieldId] = { skipped: true, value: draft.value ?? null };
  } else {
    const value = readField(card, f);
    patch[fieldId] = { value, source: draft.source || "human", skipped: false };
  }
  try {
    const r = await api(`/api/projects/${p.id}/fields`, { method: "PUT", body: { fields: patch } });
    setProject(r);
    delete state.drafts[fieldId];
    toast(action === "skip" ? "Champ reporté." : "Réponse enregistrée ✔");
    renderProject();
  } catch (e) { toast(e.message, true); }
}

// --- Brouillon IA pour un champ ---
async function draftField(fieldId) {
  const p = state.project;
  const f = state.fieldsDef.find((x) => x.id === fieldId);
  const card = document.querySelector(`.q-card[data-field="${fieldId}"]`);
  const btn = card.querySelector('[data-act="draft"]');
  btn.disabled = true; btn.textContent = "…";
  try {
    const r = await api(`/api/projects/${p.id}/fields/${fieldId}/draft`, { method: "POST", body: {} });
    state.drafts[fieldId] = { ...state.drafts[fieldId], value: r.value, source: r.source };
    card.querySelector(".q-form").innerHTML = fieldForm(f, r.value);
    bindFieldForm(card, f, state.drafts[fieldId]);
    card.querySelector("[data-draftnote]").textContent = r.source === "template" ? "Brouillon généré (template) — à valider ou corriger." : "Brouillon généré par l'IA — à valider ou corriger.";
    btn.disabled = false; btn.textContent = "✨ Brouillon IA";
  } catch (e) { toast(e.message, true); btn.disabled = false; btn.textContent = "✨ Brouillon IA"; }
}

// --- Challenges (sparring) ---
function renderChallenges() {
  const box = document.getElementById("challenges");
  const c = state.challenges;
  if (!c || !c.challenges?.length) { box.innerHTML = ""; return; }
  box.innerHTML = `<div class="card" style="margin-bottom:14px;border-color:rgba(79,143,247,.35)">
    <h3 style="color:var(--blue)">🤖 Sparring — ${c.engine === "ai" ? "analyse IA" : "analyse par règles"} · ${c.challenges.length} challenge(s)</h3>
    ${c.challenges.map((ch, i) => `
      <div class="alert" style="border-color:var(--blue);background:rgba(79,143,247,.07)">
        <div style="margin-bottom:4px">${esc(ch.text)}</div>
        ${ch.fields?.length ? `<div class="a-fields" style="color:var(--blue)">→ ${ch.fields.map(esc).join(", ")}</div>` : ""}
      </div>`).join("")}
  </div>`;
}

// --- Questions supplémentaires du prestataire ---
function renderIntakeQuestions() {
  const p = state.project;
  const box = document.getElementById("intake-qs");
  if (!box) return;
  const qs = (p.intakeQuestions || []).filter((q) => q.text);
  if (!qs.length) { box.innerHTML = ""; return; }
  box.innerHTML = qs.map((q) => `
    <div class="q-card" data-iq="${q.id}">
      <div class="q-text">${esc(q.text)}</div>
      <textarea data-in rows="2" placeholder="Votre réponse…">${esc(q.answer || "")}</textarea>
      <div class="q-actions"><button class="btn sm" data-act="save">Enregistrer</button></div>
    </div>`).join("");
  box.querySelectorAll(".q-card").forEach((card) => {
    card.querySelector("[data-act=save]").onclick = async () => {
      const answers = {};
      box.querySelectorAll(".q-card").forEach((c) => (answers[c.dataset.iq] = c.querySelector("[data-in]").value.trim() || null));
      try { await api(`/api/projects/${p.id}/intake-answers`, { method: "PUT", body: { answers } }); toast("Réponses envoyées à l'espace ✔"); await loadProject(p.id); renderProject(); }
      catch (e) { toast(e.message, true); }
    };
  });
}

// --- Specs ---
function renderSpecs() {
  const p = state.project;
  const box = document.getElementById("specs-body");
  if (!p.specs.length) {
    box.innerHTML = `<div class="card empty">${p.maturity.overall < 0.5
      ? "Le noyau est encore à maturer (maturité " + pct(p.maturity.overall) + "%). Vous pouvez générer maintenant, l'IA s'appuiera sur ce qui existe — mais un noyau complet produit de bien meilleures specs."
      : "Prêt à générer les spécifications détaillées (user stories, modèle de données, GDD, BOM…) selon votre domaine."}</div>`;
    return;
  }
  box.innerHTML = p.specs.map((s) => `
    <div class="spec-block" data-spec="${s.id}">
      <div class="spec-head">
        <h4>${esc(s.title)}</h4>
        <span class="badge ${s.source === "human" ? "human" : "ai"}">${s.source === "ai" ? "COMPLÉTÉ IA" : s.source === "human" ? "VALIDÉ HUMAIN" : "COMPLÉTÉ (TEMPLATE)"}</span>
        ${s.locked ? `<span class="badge lock">🔒 verrouillé</span>` : ""}
        <button class="btn ghost sm" data-act="edit" ${s.locked ? "disabled" : ""}>Modifier</button>
        <button class="btn ghost sm" data-act="lock">${s.locked ? "Déverrouiller" : "🔒 Verrouiller"}</button>
      </div>
      <div class="spec-body">${state.specEditing === s.id
        ? `<textarea class="spec-edit" data-edit>${esc(s.content)}</textarea><div class="q-actions"><button class="btn sm" data-act="save">Enregistrer</button><button class="btn ghost sm" data-act="cancel">Annuler</button></div>`
        : `<pre>${esc(s.content)}</pre>`}
      </div>
    </div>`).join("");

  box.querySelectorAll(".spec-block").forEach((blk) => {
    const spec = p.specs.find((s) => s.id === blk.dataset.spec);
    blk.querySelector('[data-act="edit"]')?.addEventListener("click", () => { state.specEditing = spec.id; renderSpecs(); });
    blk.querySelector('[data-act="cancel"]')?.addEventListener("click", () => { state.specEditing = null; renderSpecs(); });
    blk.querySelector('[data-act="lock"]')?.addEventListener("click", async () => {
      try {
        await api(`/api/projects/${p.id}/specs`, { method: "PUT", body: { specs: { [spec.id]: { locked: !spec.locked } } } });
        await loadProject(p.id); renderProject();
      } catch (e) { toast(e.message, true); }
    });
    blk.querySelector('[data-act="save"]')?.addEventListener("click", async () => {
      try {
        await api(`/api/projects/${p.id}/specs`, { method: "PUT", body: { specs: { [spec.id]: { content: blk.querySelector("[data-edit]").value } } } });
        state.specEditing = null;
        await loadProject(p.id); renderProject(); toast("Spécification mise à jour ✔");
      } catch (e) { toast(e.message, true); }
    });
  });
}

// --- Cartes questions : déléguer les actions ---
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn || btn.disabled) return;
  const card = btn.closest(".q-card");
  const fieldId = card?.dataset.field;
  if (!fieldId) return;
  if (btn.dataset.act === "save") saveField(fieldId, "save");
  else if (btn.dataset.act === "skip") saveField(fieldId, "skip");
  else if (btn.dataset.act === "draft") draftField(fieldId);
});

// --- Partage ---
async function renderShareCard() {
  const body = document.getElementById("share-body");
  if (!body) return;
  const p = state.project;
  body.innerHTML = `
    <label class="f">Visibilité</label>
    <select id="sh-vis">
      <option value="public">Public (tout le monde)</option>
      <option value="password">Mot de passe</option>
      <option value="private">Privé (e-mails listés)</option>
    </select>
    <label class="f" style="margin-top:10px" id="sh-pw-label" hidden>Mot de passe</label>
    <input id="sh-pw" hidden placeholder="Mot de passe du lien" />
    <label class="f" style="margin-top:10px" id="sh-em-label" hidden>E-mails autorisés (un par ligne)</label>
    <textarea id="sh-em" rows="2" hidden placeholder="client@exemple.fr" />
    <button class="btn sm" id="sh-go" style="margin-top:12px;width:100%;justify-content:center">Générer le lien</button>
    <div id="sh-out"></div>`;
  body.querySelector("#sh-vis").onchange = () => {
    const v = body.querySelector("#sh-vis").value;
    body.querySelector("#sh-pw-label").hidden = v !== "password";
    body.querySelector("#sh-pw").hidden = v !== "password";
    body.querySelector("#sh-em-label").hidden = v !== "private";
    body.querySelector("#sh-em").hidden = v !== "private";
  };
  body.querySelector("#sh-go").onclick = async () => {
    try {
      const r = await api(`/api/projects/${p.id}/share`, {
        method: "POST",
        body: { visibility: body.querySelector("#sh-vis").value, password: body.querySelector("#sh-pw").value || undefined, emails: body.querySelector("#sh-em").value.split("\n").map((s) => s.trim()).filter(Boolean) },
      });
      body.querySelector("#sh-out").innerHTML = `
        <div class="meta" style="margin-top:10px">Lien actif :</div>
        <div style="display:flex;gap:6px;margin-top:6px">
          <input id="sh-url" value="${esc(r.url)}" readonly style="font-size:12px" />
          <button class="btn sm" id="sh-copy">Copier</button>
        </div>
        <a href="${esc(r.url)}" target="_blank" class="meta" style="display:inline-block;margin-top:8px">Aperçu de la vue receveur →</a>`;
      body.querySelector("#sh-copy").onclick = () => { navigator.clipboard.writeText(r.url); toast("Lien copié ✔"); };
    } catch (e) { toast(e.message, true); }
  };
}

// ---------------------------------------------------------------------------
// VUE — Espaces clients (B2B)
// ---------------------------------------------------------------------------
async function vIntakes() {
  $app.innerHTML = `${topbar()}<div class="wrap" style="max-width:820px">
    <h2>Espaces clients</h2>
    <p class="meta">Créez des liens d'accueil personnalisés que vos prospects/clients utilisent pour cadrer leur projet avant de vous répondre.</p>
    <div class="card" style="margin:16px 0">
      <h3>Nouvel espace</h3>
      <label class="f">Nom affiché (ex : « Studio Lumière »)</label><input id="i-name" />
      <label class="f" style="margin-top:10px">Vos questions obligatoires (une par ligne, max 10)</label>
      <textarea id="i-qs" rows="3" placeholder="Ex : Existe-t-il une charte graphique ?&#10;Qui est le point de contact technique ?"></textarea>
      <div id="i-err" class="draft-note"></div>
      <button class="btn" id="i-go" style="margin-top:12px">Créer l'espace</button>
    </div>
    <div id="intake-list"></div>
  </div>`;
  document.getElementById("i-go").onclick = async () => {
    try {
      await api("/api/intakes", { method: "POST", body: { name: document.getElementById("i-name").value, extraQuestions: document.getElementById("i-qs").value.split("\n").map((s) => s.trim()).filter(Boolean) } });
      toast("Espace créé ✔"); vIntakes();
    } catch (e) { document.getElementById("i-err").textContent = e.message; }
  };
  const { intakes, allowed } = await api("/api/intakes");
  const list = document.getElementById("intake-list");
  if (!allowed) { list.innerHTML = `<div class="card empty">Les espaces clients font partie des plans <b>Pro</b> et <b>Business</b>.</div>`; return; }
  list.innerHTML = intakes.map((i) => `
    <div class="card" style="margin-bottom:10px">
      <div class="prow" data-go="#/intake/${i.id}" style="display:flex;gap:12px;align-items:center">
        <b>📮 ${esc(i.name)}</b>
        <span class="meta">${i.received} dossier(s) reçu(s) · ${i.extraQuestions} question(s)</span>
        <div class="spacer" style="flex:1"></div>
        <a class="btn ghost sm" href="${esc(i.url)}" target="_blank">Lien public</a>
      </div>
    </div>`).join("") || `<div class="empty">Aucun espace pour l'instant.</div>`;
  list.querySelectorAll("[data-go]").forEach((n) => (n.onclick = (e) => { e.preventDefault(); location.hash = n.dataset.go; }));
}

async function vIntakeDetail(id) {
  $app.innerHTML = `${topbar()}<div class="wrap"><div id="in-root" class="empty">Chargement…</div></div>`;
  try {
    const { intake, projects } = await api(`/api/intakes/${id}`);
    const root = document.getElementById("in-root");
    root.className = "";
    root.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:18px">
        <a class="btn ghost sm" href="#/intakes">←</a><h2>📮 ${esc(intake.name)}</h2>
        <span class="meta">${projects.length} dossier(s) reçu(s)</span>
      </div>
      ${projects.map((p) => `
        <div class="card" style="margin-bottom:10px">
          <div style="display:flex;gap:12px;align-items:center">
            <div style="flex:1">
              <a class="pname" href="#/project/${p.id}">${esc(p.name)}</a>
              <div class="meta">par ${esc(p.ownerName || "invité")} · maturité ${pct(p.maturity)} % ${p.alerts ? `· ⚠ ${p.alerts} risque(s)` : ""}</div>
            </div>
            <div class="gauge" style="width:140px"><i style="width:${pct(p.maturity)}%"></i></div>
            <b>${pct(p.maturity)}%</b>
            <a class="btn sm" href="#/project/${p.id}">Ouvrir</a>
          </div>
        </div>`).join("") || `<div class="empty">Aucun dossier reçu pour l'instant. Partagez votre lien d'accueil !</div>`}`;
  } catch (e) { toast(e.message, true); }
}

// ---------------------------------------------------------------------------
// VUE — Page publique d'accueil (prospect / boucle virale)
// ---------------------------------------------------------------------------
async function vGo(slug) {
  let g;
  try { g = await api(`/api/go/${slug}`); } catch (e) { location.hash = "#/"; return; }
  const draft = JSON.parse(localStorage.getItem("gd_go_" + slug) || "null");
  $app.innerHTML = `${topbar()}<div class="wrap go-wrap">
    <div class="card">
      <div class="meta">Cadrez votre projet pour</div>
      <h1>${esc(g.name)}${g.ownerName ? ` <span class="meta">— ${esc(g.ownerName)}</span>` : ""}</h1>
      <p class="meta" style="margin-top:10px">Décrivez votre idée, GeniDée la structure en un dossier standardisé — puis ${esc(g.name)} le reçoit avec son score de maturité.</p>
      <label class="f" style="margin-top:14px">Votre idée, en quelques phrases</label>
      <textarea id="g-idea" rows="5" placeholder="Ex : je veux créer…">${esc(draft?.idea || "")}</textarea>
      ${g.extraQuestions.length ? `<div style="margin-top:14px">
        <label class="f">Questions de ${esc(g.name)}</label>
        ${g.extraQuestions.map((q, i) => `<div class="go-q"><input class="g-q" data-i="${i}" value="${esc(draft?.qs?.[i] || "")}" placeholder="${esc(q)}" /></div>`).join("")}
      </div>` : ""}
      <div id="g-err" class="draft-note"></div>
      <button class="btn" id="g-go" style="margin-top:16px;width:100%;justify-content:center">Commencer la maturation →</button>
    </div>
  </div>`;
  document.getElementById("g-go").onclick = async () => {
    const idea = document.getElementById("g-idea").value.trim();
    if (idea.length < 10) { document.getElementById("g-err").textContent = "Décrivez votre idée un peu plus (10 caractères minimum)."; return; }
    const qs = [...document.querySelectorAll(".g-q")].map((i) => i.value.trim());
    localStorage.setItem("gd_go_" + slug, JSON.stringify({ idea, qs }));
    if (!state.me) {
      sessionStorage.setItem("gd_next", "#/go/" + slug + "?create=1");
      location.hash = "#/login";
      return;
    }
    try {
      const p = await api("/api/projects", { method: "POST", body: { idea, intakeSlug: slug } });
      // réponses aux questions prestataire
      if (qs.length) await api(`/api/projects/${p.id}/intake-answers`, { method: "PUT", body: { answers: Object.fromEntries(p.intakeQuestions.map((q, i) => [q.id, qs[i] || null])) } });
      localStorage.removeItem("gd_go_" + slug);
      location.hash = "#/project/" + p.id;
    } catch (e) { document.getElementById("g-err").textContent = e.message; }
  };
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
function route() {
  const hash = (location.hash || "#/").split("?")[0];
  const h = hash.replace(/^#\//, "");
  const [head, ...rest] = h.split("/");
  const id = rest.join("/");
  const go = async () => {
    if (!state.meta) {
      try { state.meta = await api("/api/meta"); } catch { state.meta = { me: null, aiEnabled: false, domains: {}, pillars: [] }; }
    }
    state.me = state.meta.me;
    switch (head) {
      case "": return state.me ? (location.replace("#/dashboard"), vDashboard()) : vLanding();
      case "login": return vAuth("login");
      case "register": return vAuth("register");
      case "dashboard": return state.me ? vDashboard() : (location.hash = "#/login");
      case "start": return state.me ? vStart() : (location.hash = "#/login");
      case "project": return id && (state.me ? vProject(id) : (location.hash = "#/login"));
      case "intakes": return state.me ? vIntakes() : (location.hash = "#/login");
      case "intake": return id && state.me ? vIntakeDetail(id) : (location.hash = "#/login");
      case "go": return id ? vGo(id) : vLanding();
      default: return vLanding();
    }
  };
  go().catch((e) => toast(e.message, true));
}

// Déconnexion (délégée — le bouton existe dans chaque topbar)
document.addEventListener("click", async (e) => {
  if (e.target.id !== "logout") return;
  e.target.disabled = true;
  try { await api("/api/auth/logout", { method: "POST" }); } catch { }
  state.me = null;
  state.meta.me = null;
  location.hash = "#/";
  route();
});

window.addEventListener("hashchange", route);
route();
