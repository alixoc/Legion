import crypto from 'node:crypto';

const COOKIE_NAME = 'legion_editor_session';
const SESSION_SECONDS = 8 * 60 * 60;

function getSecret(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  if (name === 'EDITOR_SESSION_SECRET' && Buffer.byteLength(value) < 32) throw new Error('EDITOR_SESSION_SECRET must be at least 32 bytes.');
  return value;
}

function sign(value) {
  return crypto.createHmac('sha256', getSecret('EDITOR_SESSION_SECRET')).update(value).digest('base64url');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function verifyEditorPassword(password) {
  const expected = getSecret('EDITOR_PASSWORD');
  return safeEqual(password, expected);
}

export function createSessionCookie() {
  const payload = `${Date.now() + SESSION_SECONDS * 1000}`;
  const token = `${payload}.${sign(payload)}`;
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${SESSION_SECONDS}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secure}`;
}

export function hasEditorSession(req) {
  const cookieHeader = req.headers.cookie || '';
  const cookie = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!cookie) return false;
  const token = cookie.slice(COOKIE_NAME.length + 1);
  const [expires, signature, extra] = token.split('.');
  if (!expires || !signature || extra || !/^\d+$/.test(expires) || Number(expires) <= Date.now()) return false;
  try { return safeEqual(signature, sign(expires)); } catch { return false; }
}

export function requireSameOrigin(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  try {
    if (new URL(origin).host === host) return true;
  } catch { /* invalid origin */ }
  res.status(403).json({ error: 'Request origin rejected.' });
  return false;
}

export function requireEditor(req, res) {
  if (!hasEditorSession(req)) {
    res.status(401).json({ error: 'Editor access required. Unlock editing and try again.' });
    return false;
  }
  return true;
}
