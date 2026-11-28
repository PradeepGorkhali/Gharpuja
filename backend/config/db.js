import mongoose from 'mongoose';

const RETRY_COOLDOWN_MS = 20000;

let connectionAttempted = false;
let connectingPromise = null;
let lastFailureAt = 0;
let lastErrorCode = '';
let lastErrorMessage = '';
let lastLoggedCode = '';

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

function classifyConnectionError(rawMessage) {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes('whitelist') ||
    lower.includes('could not connect to any servers in your mongodb atlas cluster')
  ) {
    return {
      code: 'atlas_ip_whitelist',
      message:
        'MongoDB Atlas blocked the connection because this server IP is not allowlisted. In MongoDB Atlas -> Security -> Network Access -> Add IP Address, choose "Allow Access from Anywhere" (0.0.0.0/0), wait ~30 seconds, then retry.',
    };
  }
  if (lower.includes('authentication failed') || lower.includes('bad auth')) {
    return {
      code: 'auth_failed',
      message:
        'MongoDB authentication failed. Verify the database username and password in MONGODB_URI.',
    };
  }
  if (lower.includes('querysrv') || lower.includes('enotfound') || lower.includes('etimedout')) {
    return {
      code: 'network_unreachable',
      message:
        'Unable to reach the MongoDB cluster host. Verify MONGODB_URI and ensure MongoDB Atlas Network Access allows 0.0.0.0/0.',
    };
  }
  return {
    code: 'connection_failed',
    message:
      'MongoDB is currently unreachable. Verify MONGODB_URI and Atlas Network Access (0.0.0.0/0), then retry.',
  };
}

export function getDbStatus() {
  if (isDbConnected()) {
    return {
      database: 'connected',
      errorCode: '',
      error: '',
    };
  }
  if (!process.env.MONGODB_URI) {
    return {
      database: 'disconnected',
      errorCode: 'missing_uri',
      error:
        'MONGODB_URI is not set. Add MONGODB_URI to Settings -> Secrets (or backend/.env) and ensure MongoDB is running.',
    };
  }
  return {
    database: 'disconnected',
    errorCode: lastErrorCode || 'connection_failed',
    error:
      lastErrorMessage ||
      'MongoDB is not connected yet. Check MONGODB_URI and Atlas Network Access (0.0.0.0/0).',
  };
}

export async function connectDB(options = {}) {
  const { force = false } = options;
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    if (!connectionAttempted) {
      connectionAttempted = true;
      console.warn(
        '[MongoDB] MONGODB_URI is not set. Database API routes will return 503 until MONGODB_URI is configured.'
      );
    }
    lastErrorCode = 'missing_uri';
    lastErrorMessage =
      'MONGODB_URI is not set. Add MONGODB_URI to Settings -> Secrets (or backend/.env).';
    return false;
  }

  if (isDbConnected()) {
    lastErrorCode = '';
    lastErrorMessage = '';
    lastLoggedCode = '';
    return true;
  }

  if (connectingPromise) {
    return connectingPromise;
  }

  if (!force && lastFailureAt > 0 && Date.now() - lastFailureAt < RETRY_COOLDOWN_MS) {
    return false;
  }

  connectingPromise = (async () => {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
        family: 4,
      });
      lastFailureAt = 0;
      lastErrorCode = '';
      lastErrorMessage = '';
      lastLoggedCode = '';
      console.log('[MongoDB] Connected successfully.');
      return true;
    } catch (err) {
      lastFailureAt = Date.now();
      const rawMsg = err instanceof Error ? err.message : String(err);
      const classified = classifyConnectionError(rawMsg);
      lastErrorCode = classified.code;
      lastErrorMessage = classified.message;
      if (lastLoggedCode !== classified.code) {
        lastLoggedCode = classified.code;
        console.warn('[MongoDB] Connection warning:', classified.message);
      }
      return false;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

export async function requireDb(_req, res, next) {
  if (isDbConnected()) {
    next();
    return;
  }

  const connected = await connectDB();
  if (connected && isDbConnected()) {
    next();
    return;
  }

  const status = getDbStatus();
  res.status(503).json({
    error: status.error,
    errorCode: status.errorCode,
  });
}
