import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { ADMIN_EMAIL } from '../config/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;

  try {
    const serviceAccount = JSON.parse(raw);
    if (!serviceAccount || typeof serviceAccount !== 'object' || Array.isArray(serviceAccount)) {
      throw new Error('Expected a service-account JSON object.');
    }
    return serviceAccount;
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.');
  }
}

function resolveProjectId(serviceAccount) {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  if (typeof serviceAccount?.project_id === 'string') {
    return serviceAccount.project_id;
  }
  const candidates = [
    path.resolve(__dirname, '../../firebase-applet-config.json'),
    path.resolve(__dirname, '../firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (parsed?.projectId) return parsed.projectId;
      } catch {
        // Ignore parse error and check next candidate
      }
    }
  }
  return undefined;
}

export function getFirebaseAdminApp() {
  if (!getApps().length) {
    const serviceAccount = resolveServiceAccount();
    const projectId = resolveProjectId(serviceAccount);
    const options = projectId ? { projectId } : {};
    if (serviceAccount) {
      options.credential = cert({
        ...serviceAccount,
        private_key:
          typeof serviceAccount.private_key === 'string'
            ? serviceAccount.private_key.replace(/\\n/g, '\n')
            : serviceAccount.private_key,
      });
    }
    initializeApp(options);
  }
  return getApp();
}

function getFirebaseAdminAuth() {
  return getAuth(getFirebaseAdminApp());
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Gmail.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid authorization token.' });
    return;
  }

  try {
    const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === 'string' ? decoded.name : '',
      picture: typeof decoded.picture === 'string' ? decoded.picture : '',
    };
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}

export async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === 'string' ? decoded.name : '',
      picture: typeof decoded.picture === 'string' ? decoded.picture : '',
    };
  } catch {
    // Ignore optional auth errors
  }
  next();
}

export function isAdminUser(user) {
  return Boolean(
    user &&
      user.emailVerified === true &&
      typeof user.email === 'string' &&
      user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  next();
}

// Strict input helpers to prevent NoSQL operator injection ($gt, $ne, etc.)
export function rejectMongoOperators(obj) {
  if (obj === null || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) {
    return obj.some((item) => rejectMongoOperators(item));
  }
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      return true;
    }
    if (rejectMongoOperators(obj[key])) {
      return true;
    }
  }
  return false;
}

export function sanitizeRequestBody(req, res, next) {
  if (req.body && rejectMongoOperators(req.body)) {
    res.status(400).json({ error: 'Invalid input payload.' });
    return;
  }
  if (req.query && rejectMongoOperators(req.query)) {
    res.status(400).json({ error: 'Invalid query parameters.' });
    return;
  }
  next();
}

export function asString(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function asNumber(val, fallback = 0) {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

export function asBoolean(val, fallback = false) {
  if (typeof val === 'boolean') return val;
  return fallback;
}

export function asStringArray(val, maxItems = 15, maxItemLen = 80) {
  if (!Array.isArray(val)) return [];
  const unique = [];
  for (const item of val) {
    if (typeof item === 'string') {
      const clean = item.trim().slice(0, maxItemLen);
      if (clean && !unique.includes(clean)) {
        unique.push(clean);
        if (unique.length >= maxItems) break;
      }
    }
  }
  return unique;
}
