// Auth MVP : e-mail + mot de passe (hash SHA-256 salé), session cookie.
// V2 : SSO SAML/OIDC (plan Enterprise).
import crypto from "node:crypto";
import { store, uid, now } from "./storage.js";

const SESSION_TTL = 30 * 24 * 3600 * 1000; // 30 jours

export function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.createHash("sha256").update(s + String(password)).digest("hex");
  return { salt: s, hash };
}

export function verifyPassword(password, { salt, hash }) {
  const candidate = crypto.createHash("sha256").update(salt + String(password)).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(hash));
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
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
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
