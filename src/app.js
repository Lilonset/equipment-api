import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Простая HTML-страница: http://localhost:3000/
app.use(express.static(publicDir));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
