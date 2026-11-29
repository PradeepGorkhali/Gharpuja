import 'dotenv/config';
import { createBackendApp } from './app.js';
import { connectDB } from './config/db.js';

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  void connectDB();

  const app = createBackendApp();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Purohitbaaje backend listening on http://localhost:${PORT}`);
  });
}

startServer();
