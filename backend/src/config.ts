import path from 'node:path';

export interface Config {
  host: string;
  port: number;
  dataFile: string;
}

function parsePort(value: string | undefined): number {
  const port = Number.parseInt(value ?? '3001', 10);
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : 3001;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    host: env.APIHARBOR_HOST ?? '127.0.0.1',
    port: parsePort(env.APIHARBOR_PORT),
    dataFile: env.APIHARBOR_DATA_FILE
      ? path.resolve(env.APIHARBOR_DATA_FILE)
      : path.resolve(process.cwd(), 'data', 'recordings.jsonl'),
  };
}
