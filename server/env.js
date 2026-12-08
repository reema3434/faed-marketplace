// يقرأ .env إن وُجد (Node 20.12+). المتغيّرات الموجودة فعليًا في البيئة لها الأولوية.
try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* لا يوجد .env — لا مشكلة */ }
