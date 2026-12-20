import app from './app.js';
import { env, watchClothsyKey } from './config/env.js';

watchClothsyKey();
app.listen(env.port, () => {
  console.log(`StyleLoop AI backend listening at http://localhost:${env.port}`);
});

