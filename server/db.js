import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCHEMA_VERSION = 2;
const here = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  const hasTables = db.prepare("SELECT count(*) c FROM sqlite_master WHERE type='table' AND name='organizations'").get().c > 0;
  const version = db.pragma('user_version', { simple: true });
  if (hasTables && version !== SCHEMA_VERSION) {
    db.close();
    throw new Error(`قاعدة البيانات (${file}) بإصدار مخطط قديم (${version}) والمطلوب ${SCHEMA_VERSION}. شغّل: npm run db:reset`);
  }
  db.exec(schemaSql);
  db.pragma(`user_version = ${SCHEMA_VERSION}`);
  return db;
}
