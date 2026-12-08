// Auth MVP : e-mail + mot de passe (scrypt salé), session cookie.
// V2 : SSO SAML/OIDC (plan Enterprise).
import crypto from "node:crypto";
import { store, uid, now } from "./storage.js";

const SESSION_TTL = 30 * 24 * 3600 * 1000; // 30 jours

// scrypt rend une attaque par force brute coûteuse, contrairement à un SHA-256 seul.
// Les comptes créés avant (hash SHA-256 sans préfixe) restent vérifiables.
export function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString("hex");
  const hash = "scrypt:" + crypto.scryptSync(String(password), s, 64).toString("hex");
  return { salt: s, hash };
}

export function verifyPassword(password, { salt, hash }) {
  const candidate = hash.startsWith("scrypt:")
    ? "scrypt:" + crypto.scryptSync(String(password), salt, 64).toString("hex")
    : crypto.createHash("sha256").update(salt + String(password)).digest("hex");
  const a = Buffer.from(candidate);
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function issueSession(userId) {
  const session = { token: uid("s_"), userId, createdAt: now(), expiresAt: Date.now() + SESSION_TTL };
  store.createSession(session);
  return session;
}

export function sessionCookie(token) {
  return `session=${token}; HttpOnly; Path=/; Max-Age=${SESSION_TTL / 1000}; SameSite=Lax`;
}

export function clearSessionCookie() {
  return "session=; HttpOnly; Path=/; Max-Age=0";
}

export function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie;
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const value = part.slice(i + 1).trim();
    try {
      out[part.slice(0, i).trim()] = decodeURIComponent(value);
    } catch {
      out[part.slice(0, i).trim()] = value; // cookie mal encodé : gardé tel quel plutôt qu'une erreur 500
    }
  }
  return out;
}

export function requireUser(req, res, next) {
  const { session } = parseCookies(req);
  const sess = session ? store.findSession(session) : null;
  const user = sess ? store.findUser(sess.userId) : null;
  if (!user) return res.status(401).json({ error: "auth required" });
  req.user = user;
  next();
}

export function currentUser(req) {
  const { session } = parseCookies(req);
  const sess = session ? store.findSession(session) : null;
  return sess ? store.findUser(sess.userId) : null;
}

// Renvoie l'utilisateur si authentifié (sinon null) — routes publiques avec option.
export { parseCookies as cookies };
