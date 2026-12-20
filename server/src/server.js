import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`StyleLoop AI backend listening at http://localhost:${env.port}`);
});
