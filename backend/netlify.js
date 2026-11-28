import serverless from 'serverless-http';
import { createBackendApp } from './app.js';

const app = createBackendApp();

export const handler = serverless(app);
