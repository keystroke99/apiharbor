import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { logger } from './logger.js';
import { JsonlRecordingStorage } from './storage/jsonl.js';

const config = loadConfig();
const storage = new JsonlRecordingStorage(config.dataFile);
const app = await buildApp({ storage });

try {
  await app.listen({ host: config.host, port: config.port });
  logger.info({ host: config.host, port: config.port, dataFile: config.dataFile }, 'APIHARBOR backend ready');
} catch (error) {
  logger.fatal(error, 'Failed to start backend');
  process.exit(1);
}

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down backend');
  try {
    await app.close();
    process.exit(0);
  } catch (error) {
    logger.error(error, 'Error during shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
