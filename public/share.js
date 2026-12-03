/* GeniDée — Vue Humaine (partage) : lecture propre, commentaires, validation de sections. */
const $app = document.getElementById("app");
const TOKEN = location.pathname.split("/").pop();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (x) => Math.round((x || 0) * 100);
let DATA = null;
let PASSWORD = null;

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  let data = null;
  try { data = await res.json(); } catch { }
  if (!res.ok) throw new Error(data?.error || `Erreur ${res.status}`, res.status);
  return data;
}

function gate() {
  $app.innerHTML = `<div class="wrap" style="max-width:420px;margin-top:12vh">
    <div class="card" style="text-align:center">
      <div style="font-size:34px">🔒</div>
      <h2 style="margin:10px 0 6px">Ce dossier est protégé</h2>
      <p style="color:var(--muted);font-size:14px">Saisissez le mot de passe fourni par le porteur.</p>
      <input id="pw" type="password" placeholder="Mot de passe" style="margin-top:14px" />
      <div id="pw-err" style="color:var(--red);font-size:13px;margin-top:8px" hidden>Code incorrect.</div>
      <button class="btn" id="pw-go" style="margin-top:12px;width:100%;justify-content:center">Ouvrir le dossier</button>
    </div></div>`;
  const go = () => load().catch((e) => {
    if (e.status === 401) { document.getElementById("pw-err").hidden = false; }
    else alert(e.message);
  });
  document.getElementById("pw-go").onclick = () => {
    PASSWORD = document.getElementById("pw").value;
    location.search = new URLSearchParams({ password: PASSWORD }).toString();
    go();
  };
  document.getElementById("pw").onkeydown = (e) => e.key === "Enter" && go();
}

async function load() {
  const qs = location.search ? "?password=" + encodeURIComponent(PASSWORD || "") : "";
  try {
    DATA = await api(`/api/shares/${TOKEN}${qs}`);
    render();
  } catch (e) {
    if (e.status === 401 && e.message === "password") gate();
    else if (e.status === 403) $app.innerHTML = `<div class="wrap" style="max-width:420px;margin-top:12vh"><div class="card" style="text-align:center"><div style="font-size:34px">🚫</div><h2>Accès restreint</h2><p style="color:var(--muted)">Ce lien est privé. Demandez une autorisation au porteur.</p></div></div>`;
    else $app.innerHTML = `<div class="wrap" style="max-width:420px;margin-top:12vh"><div class="card" style="text-align:center"><div style="font-size:34px">📭</div><h2>${esc(e.message)}</h2></div></div>`;
  }
}

function badge(s, a) {
  if (a) return `<span class="badge arbitrate">À ARBITRER</span>`;
  if (s === "human") return `<span class="badge human">VALIDÉ HUMAIN</span>`;
  if (s === "ai" || s === "template") return `<span class="badge ai">${s === "template" ? "COMPLÉTÉ (TEMPLATE)" : "COMPLÉTÉ IA"}</span>`;
  return "";
}

function commentsHtml(block) {
  if (!block.comments?.length) return "";
  return `<div class="comments">
    ${block.comments.map((c) => `<div class="comment"><span class="by">${esc(c.by)} :</span> ${esc(c.text)}</div>`).join("")}
    <form data-cform="${block.id}">
      <input placeholder="Votre commentaire…" style="flex:1" required maxlength="2000" />
      <button class="btn sm">Envoyer</button>
    </form>
  </div>`;
}

function render() {
  const { project: p, share } = DATA;
  $app.innerHTML = `<div class="share-wrap">
    <div style="display:flex;align-items:center;gap:10px">
      <a class="logo" href="/" style="font-weight:800">Geni<span style="color:var(--accent)">Dée</span> ⚡</a>
      <span class="meta">· dossier standardisé</span>
    </div>
    <div class="share-top">
      <div class="meta">Partagé par ${esc(share.ownerName)}${share.intakeName ? ` · pour ${esc(share.intakeName)}` : ""}</div>
      <h1>${esc(p.name)}</h1>
      <div class="meta">${esc(p.domainLabel)} · mis à jour le ${new Date(p.updatedAt).toLocaleDateString("fr-FR")}</div>
      <div class="gauge" style="width:220px;height:8px;margin-top:12px"><i style="width:${pct(p.maturity.overall)}%"></i></div>
      <div class="meta" style="margin-top:4px">Maturité du dossier : <b style="color:var(--text)">${pct(p.maturity.overall)} %</b></div>
      <p class="share-idea">« ${esc(p.ideaRaw)} »</p>
    </div>

    ${p.alerts.length ? `<div class="card" style="margin-bottom:24px">
      <h3>⚠ Points à arbitrer avant de chiffrer</h3>
      ${p.alerts.map((a) => `<div class="alert ${a.severity === "soft" ? "soft" : ""}"><div class="a-fields">${a.fields.map(esc).join(" · ")}</div>${esc(a.message)}</div>`).join("")}
    </div>` : ""}

    ${p.sections.map((s) => `
      <div class="section" data-section="${s.id}">
        <div class="shead">
          <h2>${s.icon} ${s.label}</h2>
          ${s.status === "validated" ? `<span class="badge human">✔ SECTION VALIDÉE</span>` : `<span class="meta">section non encore validée</span>`}
          <div class="section-actions">
            <button class="btn sm ${s.status === "validated" ? "" : "ghost"}" data-validate="${s.id}">${s.status === "validated" ? "✔ Section validée" : "Valider cette section"}</button>
          </div>
        </div>
        ${s.blocks.map((b) => `
          <div class="block" data-block="${b.id}">
            <div class="bhead"><span class="bl">${esc(b.label)}</span>${badge(b.source, b.arbitrate)}${(b.comments || []).length ? `<span class="meta">💬 ${b.comments.length}</span>` : ""}</div>
            <div class="bval ${b.value ? "" : "empty"}">${b.value ? esc(fmtDisplay(b)) : "— en attente —"}</div>
            ${commentsHtml(b)}
          </div>`).join("")}
      </div>`).join("")}

    ${p.specs.length ? `<div class="section">
      <div class="shead"><h2>📄 Spécifications détaillées</h2></div>
      ${p.specs.map((s) => `
        <div class="block" data-block="${s.id}">
          <div class="bhead"><span class="bl">${esc(s.title)}</span><span class="badge ${s.source === "human" ? "human" : "ai"}">${s.source === "ai" ? "COMPLÉTÉ IA" : s.source === "human" ? "VALIDÉ HUMAIN" : "COMPLÉTÉ (TEMPLATE)"}</span>${s.locked ? `<span class="badge lock">🔒</span>` : ""}</div>
          <div class="bval" style="white-space:pre-wrap;font-family:ui-monospace,Menlo,monospace;font-size:13px">${esc(s.content)}</div>
          ${commentsHtml(s)}
        </div>`).join("")}
    </div>` : ""}

    <div class="viral">
      <h3>Vous avez un projet à structurer vous aussi ?</h3>
      <p>Lancez votre propre maturation en quelques minutes — c'est gratuit.</p>
      <a class="btn" href="/#/register">Maturation mon idée →</a>
    </div>
    <div class="meta" style="text-align:center;margin-top:18px">Généré par GeniDée — schéma de projet standard · ${new Date().getFullYear()}</div>
  </div>`;

  // Validation de sections
  $app.querySelectorAll("[data-validate]").forEach((btn) => {
    btn.onclick = async () => {
      const target = btn.dataset.validate;
      const cur = share.sectionStatus[target]?.status === "validated";
      try {
        const r = await api(`/api/shares/${TOKEN}/sections`, { method: "POST", body: { pillar: target, status: cur ? "pending" : "validated" } });
        share.sectionStatus = r.sectionStatus;
        render();
      } catch (e) { alert(e.message); }
    };
  });
  // Commentaires
  $app.querySelectorAll("[data-cform]").forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const input = form.querySelector("input");
      try {
        await api(`/api/shares/${TOKEN}/comments`, { method: "POST", body: { blockId: form.dataset.cform, text: input.value } });
        await load();
      } catch (err) { alert(err.message); }
    };
  });
}

function fmtDisplay(b) {
  const v = b.value;
  if (Array.isArray(v)) return v.join("\n");
  if (typeof v === "number") return `${v}${b.unit ? " " + b.unit : ""}`;
  return String(v || "");
}

load();
