import './env.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { seed } from './seed.js';
import { createApp } from './app.js';
import { aiMode } from './services/ai.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = process.env.DB_PATH || path.join(root, 'server/data/faed.db');
const uploadDir = process.env.UPLOAD_DIR || path.join(root, 'server/uploads');
const port = Number(process.env.PORT) || 3001;

const db = openDb(dbPath);
seed(db);
createApp({ db, uploadDir, distDir: path.join(root, 'dist') }).listen(port, () => {
  console.log(`API جاهز على http://localhost:${port}  | قاعدة البيانات: ${dbPath} | الذكاء الاصطناعي: ${aiMode() === 'ai' ? process.env.AI_PROVIDER : 'وضع تجريبي (AI_PROVIDER فارغ)'}`);
});
