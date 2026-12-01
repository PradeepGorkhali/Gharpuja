import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBackendApp } from './app.js';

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

test('public blog API is mounted and reports database unavailability', async () => {
  const previousUri = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;

  const server = createBackendApp().listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/blogs`);
    const status = await response.json();

    assert.equal(response.status, 503);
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

test('public karmakanda API is mounted and reports database unavailability', async () => {
  const previousUri = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;

  const server = createBackendApp().listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/karmakanda`);
    const status = await response.json();

    assert.equal(response.status, 503);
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

test('public analytics API is mounted and reports database unavailability', async () => {
  const previousUri = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;

  const server = createBackendApp().listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/analytics/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId: 'c3b4e43d-4169-4c48-9ab1-481989a1b123',
        page: 'map',
        eventType: 'page_view',
      }),
    });
    const status = await response.json();

    assert.equal(response.status, 503);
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
