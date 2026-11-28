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

  return serverlessHandler({ ...event, path }, context);
}
