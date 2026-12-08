import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createRouter } from './routes.js';
import { HttpError } from './errors.js';

export function createApp({ db, uploadDir, distDir }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use('/uploads', express.static(uploadDir, { fallthrough: false, maxAge: '7d', setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') }));
  app.use('/api', createRouter({ db, uploadDir }));
  app.use('/api', (_q, _s, next) => next(new HttpError(404, 'المسار غير موجود')));

  // نشر الواجهة المبنية (npm run build) من نفس الخادم
  if (distDir && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api|uploads).*/, (_q, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    let status = err.status || 500, message = err.message, details = err.details;
    if (err instanceof multer.MulterError) {
      status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      message = err.code === 'LIMIT_FILE_SIZE' ? 'حجم الصورة أكبر من الحد المسموح (٣ ميجابايت)' : 'تعذّر رفع الملف';
    } else if (err.type === 'entity.parse.failed') { status = 400; message = 'صيغة الطلب غير صحيحة'; }
    else if (err.code === 'ENOENT' && err.status === 404) { status = 404; message = 'الملف غير موجود'; }
    else if (status === 500) { console.error(err); message = 'حدث خطأ في الخادم'; details = undefined; }
    res.status(status).json({ error: message, details });
  });
  return app;
}
