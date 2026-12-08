// يحذف قاعدة التطوير (وملفاتها الجانبية) وصور الرفع ثم يعيد التهيئة والبذور. للتطوير فقط.
import '../env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const file = process.env.DB_PATH || path.join(root, 'server/data/faed.db');
const uploads = process.env.UPLOAD_DIR || path.join(root, 'server/uploads');
for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
if (fs.existsSync(uploads)) for (const f of fs.readdirSync(uploads)) if (f !== '.gitkeep') fs.rmSync(path.join(uploads, f), { force: true });
console.log('تم حذف قاعدة البيانات وصور الرفع.');
execFileSync(process.execPath, [path.join(here, 'init-db.js')], { stdio: 'inherit' });
