import express from 'express';
import cors from 'cors';
import { UPLOADS_DIR } from './config/upload.js';
import apiRoutes from './routes/index.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

app.use('/api', apiRoutes);

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal Server Error' });
});

export default app;
