import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { initSchema } from './db/schema.js';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { apiRouter } from './routes/api.js';

initSchema();
seedDatabaseIfEmpty();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', study: 'Clinexel-PMP-001', version: '2.0', timestamp: new Date().toISOString() });
});

app.use('/api', apiRouter);

// Serve built frontend in production if dist exists
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`PMP-CRMS Server running on http://localhost:${PORT}`);
});
