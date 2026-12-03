// Double export — Vue Machine (Markdown IA-Ready, JSON Schema) et Vue Document (PDF).
// Tous les rendus proviennent du même arbre de données typé.
import PDFDocument from "pdfkit";
import { SCHEMA_VERSION, DOMAINS, PILLARS, SOURCE, fieldsForDomain } from "./schema.js";
import { maturity, coherenceAlerts } from "./engine.js";

const fmtDate = (iso) => new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "long" });

function fieldBadge(f) {
  if (f.arbitrate) return `[À ARBITRER]`;
  if (f.source === "ai") return `[COMPLÉTÉ IA]`;
  if (f.source === "template") return `[COMPLÉTÉ IA]`;
  if (f.source === "human") return `[VALIDÉ HUMAIN]`;
  return null;
}

function renderValue(fieldDef, v) {
  if (v === null || v === undefined || (Array.isArray(v) && v.length === 0) || String(v).trim() === "") return "";
  if (Array.isArray(v)) return v.map((x) => `- ${x}`).join("\n");
  if (typeof v === "number") return `${v}${fieldDef.unit ? ` ${fieldDef.unit}` : ""}`;
  return String(v);
}

// ---------------------------------------------------------------------------
// Export Markdown IA-Ready (normalisé, ingérable sans perte par un agent de code)
// ---------------------------------------------------------------------------
export function exportMarkdown(project, { branding = true } = {}) {
  const domain = DOMAINS[project.domain];
  const m = maturity(project);
  const fields = fieldsForDomain(project.domain);
  const lines = [];

  lines.push(`# ${project.name}`);
  lines.push("");
  lines.push(`> **Dossier de projet standardisé** — schéma \`${SCHEMA_VERSION}\``);
  lines.push(`> Domaine : ${domain.label} (${domain.icon}) · Mis à jour : ${fmtDate(project.updatedAt)} · Maturité : **${Math.round(m.overall * 100)} %**`);
  lines.push("");
  lines.push(`## Idée initiale`);
  lines.push(`> ${project.ideaRaw.replace(/\n/g, "\n> ")}`);
  lines.push("");

  if (project.intakeName) {
    lines.push(`> Lié au cadre d'accueil : **${project.intakeName}**`);
    lines.push("");
  }

  for (const pillar of PILLARS.filter((p) => p.id !== "specs")) {
    const pf = fields.filter((f) => f.pillar === pillar.id);
    lines.push(`## ${pillar.label}`);
    lines.push("");
    for (const f of pf) {
      const state = project.fields[f.id] || {};
      const text = renderValue(f, state.value);
      if (!text && !state.skipped) continue;
      const badge = fieldBadge(state);
      lines.push(`### ${f.label}${badge ? ` ${badge}` : ""}`);
      lines.push("");
      lines.push(text || "_(reporté par le porteur)_");
      lines.push("");
    }
  }

  const alerts = coherenceAlerts(project);
  if (alerts.length) {
    lines.push("## Points à arbitrer");
    lines.push("");
    for (const a of alerts) lines.push(`- ⚠ **${a.fields.join(", ")}** — ${a.message}`);
    lines.push("");
  }

  if (project.specs?.length) {
    lines.push("## Spécifications détaillées");
    lines.push("");
    for (const s of project.specs) {
      lines.push(`### ${s.title} [${s.source === "ai" ? "COMPLÉTÉ IA" : s.source === "human" ? "VALIDÉ HUMAIN" : "COMPLÉTÉ (TEMPLATE)"}]${s.locked ? " 🔒" : ""}`);
      lines.push("");
      lines.push(s.content);
      lines.push("");
    }
  }

  if (branding) {
    lines.push("---");
    lines.push(`*Généré par [GeniDée](https://genidee.app) — maturation & standardisation de projets.*`);
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Export JSON (schéma typé — Context Pack)
// ---------------------------------------------------------------------------
export function exportJSON(project, { sections = false } = {}) {
  const domain = DOMAINS[project.domain];
  const m = maturity(project);
  const doc = {
    schema: SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    project: {
      id: project.id,
      name: project.name,
      domain: project.domain,
      domainLabel: domain.label,
      idea: project.ideaRaw,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      maturity: { overall: m.overall, pillars: m.pillars, specs: m.specs },
      provenance: { validHuman: SOURCE.human.badge, completedAI: SOURCE.ai.badge, toArbitrate: SOURCE.arbitrate.badge },
    },
    core: {},
    specs: [],
    arbitrate: coherenceAlerts(project),
  };
  for (const pillar of PILLARS.filter((p) => p.id !== "specs")) {
    const pf = fieldsForDomain(project.domain).filter((f) => f.pillar === pillar.id);
    doc.core[pillar.id] = {};
    for (const f of pf) {
      const state = project.fields[f.id] || {};
      doc.core[pillar.id][f.id.replace(/^[a-z]+\./, "")] = {
        label: f.label,
        value: state.value ?? null,
        source: state.source ?? null,
        locked: Boolean(state.locked),
        toArbitrate: Boolean(state.arbitrate),
        comments: state.comments || [],
      };
    }
  }
  for (const s of project.specs || []) {
    doc.specs.push({ id: s.id, title: s.title, source: s.source, locked: s.locked, content: s.content, comments: s.comments || [] });
  }
  return sections ? JSON.stringify(doc, null, 2) : JSON.stringify(doc, null, 2);
}

// ---------------------------------------------------------------------------
// Export PDF (contractualisation / archivage)
// ---------------------------------------------------------------------------
export function exportPDF(project, res, { branding = true } = {}) {
  const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
  const chunks = [];
  doc.on("data", (c) => chunks.push(c));
  doc.on("end", () => {
    try {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${project.name.replace(/[^\w\-]/g, "_")}.pdf"`);
      res.end(Buffer.concat(chunks));
    } catch (err) {
      console.error("[pdf] send error:", err.message);
      try { res.status(500).end(); } catch { /* connexion déjà fermée */ }
    }
  });
  doc.on("error", (err) => {
    console.error("[pdf] doc error:", err.message);
    if (!res.headersSent) res.status(500).json({ error: "Génération PDF impossible" });
  });

  const domain = DOMAINS[project.domain];
  const m = maturity(project);

  doc.fontSize(22).fillColor("#111").text(project.name, { align: "left" });
  doc.moveDown(0.4);
  doc.fontSize(10).fillColor("#666")
    .text(`Dossier de projet standardisé — schéma ${SCHEMA_VERSION}`)
    .text(`Domaine : ${domain.label}   ·   Mis à jour : ${fmtDate(project.updatedAt)}   ·   Maturité : ${Math.round(m.overall * 100)} %`);
  doc.moveDown(1);

  const badgeColor = { "VALIDÉ HUMAIN": "#1a7f37", "COMPLÉTÉ IA": "#0969da", "À ARBITRER": "#bc4c00" };

  const section = (title) => {
    doc.moveDown(1.2).fontSize(14).fillColor("#111").text(title, { underline: true });
    doc.moveDown(0.4);
  };

  doc.fontSize(11).fillColor("#333").text("Idée initiale", { bold: true });
  doc.fontSize(10).fillColor("#555").text(project.ideaRaw, { continued: false });

  for (const pillar of PILLARS.filter((pl) => pl.id !== "specs")) {
    section(`${pillar.icon}  ${pillar.label}`);
    for (const f of fieldsForDomain(project.domain).filter((x) => x.pillar === pillar.id)) {
      const state = project.fields[f.id] || {};
      const v = state.value;
      if (v === null || v === undefined || (Array.isArray(v) ? v.length === 0 : String(v).trim() === "") && !state.skipped) continue;
      const badge = fieldBadge(state);
      doc.fontSize(11).fillColor("#111").text(f.label, { bold: true, continued: !badge });
      if (badge) {
        doc.fillColor(badgeColor[badge] || "#999").font("Helvetica-Bold").text(` ${badge}`);
        doc.font("Helvetica");
      }
      doc.moveDown(0.3).fontSize(10).fillColor("#333");
      const text = renderValue(f, v) || "—";
      const lines = Array.isArray(v) ? v : text.split("\n");
      for (const ln of lines.slice(0, 12)) doc.text(ln.endsWith("\n") ? ln : ln, { bullet: Array.isArray(v) ? 1 : 0 });
      doc.moveDown(0.3);
    }
  }

  const alerts = coherenceAlerts(project);
  if (alerts.length) {
    section("⚠ Points à arbitrer");
    doc.fontSize(10).fillColor("#bc4c00");
    for (const a of alerts) { doc.text(`• ${a.fields.join(", ")} — ${a.message}`); doc.moveDown(0.3); }
  }

  for (const s of project.specs || []) {
    section(`${s.title}  [${s.source === "ai" ? "COMPLÉTÉ IA" : s.source === "human" ? "VALIDÉ HUMAIN" : "COMPLÉTÉ (TEMPLATE)"}]${s.locked ? "  🔒" : ""}`);
    doc.fontSize(10).fillColor("#333");
    // Mini-render markdown : titres, listes, tableaux ignorés proprement
    for (const raw of s.content.split("\n").slice(0, 60)) {
      const ln = raw.trim();
      if (!ln) { doc.moveDown(0.2); continue; }
      if (/^#{2,}\s/.test(ln)) doc.font("Helvetica-Bold").text(ln.replace(/^#+\s*/, ""), { continued: false });
      else if (/^[-*]\s/.test(ln)) doc.font("Helvetica").text(ln.replace(/^[-*]\s*/, "• "));
      else if (/^\|/.test(ln) || /^---/.test(ln)) continue;
      else doc.font("Helvetica").text(ln.replace(/\*\*/g, ""));
      doc.font("Helvetica");
    }
    doc.moveDown(0.4);
  }

  if (branding) {
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      doc.font("Helvetica-Oblique").fontSize(8).fillColor("#aaa")
        .text("Généré par GeniDée — maturation & standardisation de projets", 50, doc.page.height - 40, { align: "center", width: doc.page.width - 100 });
    }
  }

  doc.end();
  return res;
}
