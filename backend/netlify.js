import serverless from 'serverless-http';
import { createBackendApp } from './app.js';

const app = createBackendApp();
const apiPath = '/.netlify/functions/api';

const serverlessHandler = serverless(app);

export function handler(event, context) {
  const requestPath = event.path || '/';
  const path = requestPath.startsWith(apiPath)
    ? `/api${requestPath.slice(apiPath.length)}`
    : requestPath;

  const headers = { ...(event.headers || {}) };
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === 'x-purohitbaaje-geo') delete headers[key];
  }

  const geo = context?.geo;
  if (geo && typeof geo === 'object') {
    headers['x-purohitbaaje-geo'] = JSON.stringify({
      city: geo.city,
      region: geo.subdivision?.name,
      country: geo.country?.name,
      countryCode: geo.country?.code,
    });
  }

  return serverlessHandler({ ...event, headers, path }, context);
}
