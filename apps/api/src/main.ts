import { connectDb, ensureIndexes, ensureTimeSeries } from '@evie/db';
import { buildApp } from './app.js';
import { startTokenRefreshJob } from './services/tokenRefreshJob.js';
import { startTelemetryPollJob, stopTelemetryPollJob } from './services/telemetryPollJob.js';

const PORT = parseInt(process.env['PORT'] ?? '3001', 10);
const MONGO_URI = process.env['MONGO_URI'] ?? 'mongodb://localhost:27017/evie?replicaSet=rs0';
const TTL_DAYS = parseInt(process.env['TELEMETRY_TTL_DAYS'] ?? '90', 10);

async function main() {
  await connectDb(MONGO_URI);
  await ensureTimeSeries(TTL_DAYS);
  await ensureIndexes();

  const app = await buildApp();

  const address = await app.listen({ port: PORT, host: '0.0.0.0' });
  app.log.info(`Evie API listening at ${address}`);

  // Background jobs
  const tokenJob = startTokenRefreshJob(app.log);
  startTelemetryPollJob(app.log);

  const shutdown = async () => {
    app.log.info('Shutting down...');
    tokenJob.stop();
    stopTelemetryPollJob(app.log);
    await app.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
