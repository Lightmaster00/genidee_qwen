// Orchestration IA — client compatible OpenAI (OpenAI, Groq, Ollama, LM Studio…).
// Si aucune clé n'est configurée, le MVP bascule sur les fallbacks de règles/templates.
// Séparation stricte : agent de QUESTIONNEMENT (challenge) ≠ agent de RÉDACTION (specs).

const cfg = {
  key: process.env.OPENAI_API_KEY || "",
  baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  model: process.env.OPENAI_MODEL || "gpt-4o-mini",
};

export const aiEnabled = () => Boolean(cfg.key);

async function chat(messages, { json = false, maxTokens = 1600, temperature = 0.4 } = {}) {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`LLM HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || "";
  return json ? JSON.parse(content) : content;
}

// Contexte compact du projet (partagé par les deux agents)
export function projectContext(project) {
  const lines = [];
  lines.push(`Domaine: ${project.domain}`);
  lines.push(`Nom: ${project.name}`);
  lines.push(`Idée brute: ${project.ideaRaw}`);
  for (const [id, f] of Object.entries(project.fields || {})) {
    if (f.value === null || f.value === undefined ||
      (Array.isArray(f.value) && f.value.length === 0) ||
      String(f.value).trim() === "") continue;
    const v = Array.isArray(f.value) ? f.value.join(" ; ") : String(f.value);
    const src = f.source ? ` [${f.source}]` : "";
    lines.push(`${id}${src}: ${v.slice(0, 400)}`);
  }
  return lines.join("\n");
}

// --- Agent 1 : questionnement / challenge (concis, incisif, orienté arbitrage) ---
export async function llmChallenges(project, n = 3) {
  const out = await chat(
    [
      {
        role: "system",
        content:
          "Tu es un sparring-partner de cadrage de projet, expert en gestion de projet créatif et logiciel. " +
          "Tu challenges les angles morts, les contradictions et les optimismes dangereux. " +
          `Tu réponds TOUJOURS en JSON : {"challenges":[{"text":"...","fields":["champ.affected"]}]} — maximum ${n} challenges. ` +
          "Chaque text tient en 1-2 phrases directes, en français, orienté décision (proposer une issue, pas juste une critique). " +
          "fields liste les ids de champs du dossier concernés (utilise exactement les ids fournis, ou [] si général).",
      },
      { role: "user", content: `Dossier de projet (champs et provenance) :\n${projectContext(project)}\n\nProduis tes challenges.` },
    ],
    { json: true, maxTokens: 800 }
  );
  const list = Array.isArray(out.challenges) ? out.challenges : [];
  return list.filter((c) => c && c.text).slice(0, n).map((c) => ({
    text: String(c.text),
    fields: Array.isArray(c.fields) ? c.fields.filter((f) => typeof f === "string") : [],
  }));
}

// --- Agent 2 : rédaction de spécifications (exhaustif, structuré, Markdown) ---
export async function llmSpec(project, title) {
  const content = await chat(
    [
      {
        role: "system",
        content:
          "Tu es un rédacteur de spécifications techniques et créatives de très haut niveau. " +
          `À partir du dossier structuré fourni, rédige la section « ${title} » du cahier des charges. ` +
          "Règles : markdown clair avec titres (###), listes, tableaux si utile ; reste fidèle aux choix validés ; " +
          "lorsque tu infères un détail, préfixe-le de « (hypothèse) ». Français, 200-500 mots, opérationnel pour un développeur ou un artisan.",
      },
      { role: "user", content: `Dossier :\n${projectContext(project)}\n\nRédige la section : ${title}` },
    ],
    { maxTokens: 1800, temperature: 0.5 }
  );
  return content.trim();
}

// Brouillon de réponse pour un champ donné (source: ai)
export async function llmFieldDraft(project, field) {
  const out = await chat(
    [
      {
        role: "system",
        content:
          "Tu réponds à une question de cadrage de projet. Réponds UNIQUEMENT en JSON : " +
          '{"answer": "..."} où answer est la valeur de champ demandée ' +
          (field.type === "list" ? "(array de 2-6 strings courts)" :
            field.type === "number" ? "(nombre, ou 0 si inconnu)" : "(string, 1-3 phrases max)") +
          ". Reste cohérent avec le dossier. Français.",
      },
      {
        role: "user",
        content: `Dossier :\n${projectContext(project)}\n\nQuestion (${field.label}) : ${field.question}`,
      },
    ],
    { json: true, maxTokens: 500 }
  );
  let v = out.answer;
  if (field.type === "number") v = Number(v) || 0;
  if (field.type === "list" && typeof v === "string") v = v.split(/;\n?/).map((s) => s.trim()).filter(Boolean);
  if (field.type === "multiselect" && typeof v === "string") v = v.split(",").map((s) => s.trim()).filter(Boolean);
  return v;
}
