import dotenv from 'dotenv';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';

dotenv.config();

let config;
try {
  config = loadConfig(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const app = createApp();

app.listen(config.port, () => {
  console.log(`Server listening on port ${config.port}`);
});
