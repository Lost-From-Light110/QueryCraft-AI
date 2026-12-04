import crypto from 'node:crypto';

const SESSION_COOKIE_NAME = 'qc_sid';
const SESSION_ID_REGEX = /^[a-f0-9]{64}$/;
const SESSION_TTL_MS = Number(process.env.SESSION_TTL_MS) || 30 * 60 * 1000;

/**
 * Server-side registry of valid issued session IDs and their last-seen timestamp.
 * Client-supplied headers (e.g., X-Session-Id) are never accepted.
 */
const validSessions = new Map();

function createCryptographicSessionId() {
  return crypto.randomBytes(32).toString('hex');
}

function issueNewSession(res) {
  const sessionId = createCryptographicSessionId();
  validSessions.set(sessionId, Date.now());

  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });

  return sessionId;
}

/**
 * Middleware that ensures every request has a server-generated,
 * cryptographically unpredictable session identifier stored in an HttpOnly cookie.
 */
export function sessionMiddleware(req, res, next) {
  const cookieSid = req.cookies?.[SESSION_COOKIE_NAME];

  if (
    typeof cookieSid === 'string' &&
    SESSION_ID_REGEX.test(cookieSid) &&
    validSessions.has(cookieSid)
  ) {
    const lastSeen = validSessions.get(cookieSid);
    if (Date.now() - lastSeen <= SESSION_TTL_MS) {
      validSessions.set(cookieSid, Date.now());
      req.sessionId = cookieSid;
      return next();
    }
    validSessions.delete(cookieSid);
  }

  req.sessionId = issueNewSession(res);
  return next();
}

// Periodically prune expired session IDs
const sessionPruneTimer = setInterval(() => {
  const now = Date.now();
  for (const [sid, lastSeen] of validSessions.entries()) {
    if (now - lastSeen > SESSION_TTL_MS) {
      validSessions.delete(sid);
    }
  }
}, 5 * 60 * 1000);
sessionPruneTimer.unref();
