import { createBackendApp } from './app.js';

const app = createBackendApp();

export function handler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  let apiPath = url.searchParams.get('apiPath');

  if (apiPath !== null) {
    url.searchParams.delete('apiPath');
  } else if (url.pathname.startsWith('/api/')) {
    apiPath = url.pathname.slice('/api/'.length);
  }

  if (!apiPath || apiPath.startsWith('/')) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Not found.' }));
    return;
  }

  req.url = `/api/${apiPath}${url.search}`;
  return app(req, res);
}
