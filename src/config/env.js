import 'dotenv/config';

const required = ['DATABASE_URL', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(
    `Не заданы переменные окружения: ${missing.join(', ')}. Скопируйте .env.example в .env и заполните его.`
  );
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET должен содержать минимум 32 символа.');
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
};
