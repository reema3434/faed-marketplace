import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { HttpError } from './errors.js';
import { IMAGE_RULES } from './vocab.js';

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMAGE_RULES.maxBytes, files: 1, fields: 20 },
  fileFilter: (_req, file, cb) =>
    IMAGE_RULES.types.includes(file.mimetype) ? cb(null, true) : cb(new HttpError(415, 'نوع الصورة غير مدعوم. المسموح: JPG أو PNG أو WebP')),
}).single('image');

// تحقق ثانٍ من البايتات الأولى (لا نثق بـ mimetype القادم من المتصفح)
function sniff(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}
export function saveImage(uploadDir, file) {
  const ext = sniff(file.buffer);
  if (!ext) throw new HttpError(415, 'الملف ليس صورة صالحة (JPG أو PNG أو WebP)');
  fs.mkdirSync(uploadDir, { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(uploadDir, name), file.buffer);
  return `/uploads/${name}`;
}
export function removeImage(uploadDir, url) {
  if (url?.startsWith('/uploads/')) fs.rmSync(path.join(uploadDir, path.basename(url)), { force: true });
}
