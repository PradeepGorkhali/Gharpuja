import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createBackendApp } from './app.js';
import { handler as vercelHandler } from './vercel.js';

test('health endpoint initiates a database connection attempt', async () => {
  const previousUri = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;

  const server = createBackendApp().listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    const status = await response.json();

    assert.equal(response.status, 200);
    assert.equal(status.database, 'disconnected');
    assert.equal(status.errorCode, 'missing_uri');
  } finally {
    if (previousUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = previousUri;
    }
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('Vercel API handler routes rewritten paths to the health endpoint', async () => {
  const previousUri = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;

  const server = createServer(vercelHandler).listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const response = await fetch(
      `http://127.0.0.1:${port}/api/handler?apiPath=health`
    );
    const status = await response.json();

    assert.equal(response.status, 200);
    assert.equal(status.status, 'ok');
  } finally {
    if (previousUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = previousUri;
    }
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
