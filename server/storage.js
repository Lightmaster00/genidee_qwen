// Stockage JSON sur disque (MVP). Basculer sur SQLite/Postgres en V2.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));
const FILE = path.join(DATA_DIR, "db.json");

const empty = () => ({ users: [], projects: [], shares: [], intakes: [], sessions: [] });

function load() {
  try {
    return { ...empty(), ...JSON.parse(fs.readFileSync(FILE, "utf8")) };
  } catch {
    return empty();
  }
}

const db = load();
let timer = null;

function persist() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = FILE + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
      fs.renameSync(tmp, FILE);
    } catch (err) {
      console.error("[storage] persist error:", err.message);
    }
  }, 150);
}

export const uid = (prefix = "") => prefix + crypto.randomBytes(8).toString("hex");
export const now = () => new Date().toISOString();

export const store = {
  db,
  save: persist,
  // --- users ---
  createUser(u) { db.users.push(u); persist(); return u; },
  findUser(id) { return db.users.find((u) => u.id === id); },
  findUserByEmail(email) {
    return db.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase());
  },
  // --- projects ---
  createProject(p) { db.projects.push(p); persist(); return p; },
  findProject(id) { return db.projects.find((p) => p.id === id); },
  findProjectByIntake(intakeId) { return db.projects.filter((p) => p.intakeId === intakeId); },
  updateProject(id, patch) {
    const p = db.projects.find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, patch, { updatedAt: now() });
    persist();
    return p;
  },
  // --- shares ---
  createShare(s) { db.shares.push(s); persist(); return s; },
  findShare(token) { return db.shares.find((s) => s.token === token); },
  updateShare(token, patch) {
    const s = db.shares.find((x) => x.token === token);
    if (!s) return null;
    Object.assign(s, patch);
    persist();
    return s;
  },
  // --- intakes ---
  createIntake(i) { db.intakes.push(i); persist(); return i; },
  findIntake(id) { return db.intakes.find((i) => i.id === id); },
  findIntakeBySlug(slug) { return db.intakes.find((i) => i.slug === slug); },
  // --- sessions ---
  createSession(s) { db.sessions.push(s); persist(); return s; },
  findSession(token) {
    return db.sessions.find((s) => s.token === token && s.expiresAt > Date.now());
  },
  deleteSession(token) {
    const i = db.sessions.findIndex((s) => s.token === token);
    if (i >= 0) { db.sessions.splice(i, 1); persist(); }
  },
  purgeSessions() {
    const cutoff = Date.now();
    db.sessions = db.sessions.filter((s) => s.expiresAt > cutoff);
    persist();
  },
};
