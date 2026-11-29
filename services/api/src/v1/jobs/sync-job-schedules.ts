import { Client } from '@upstash/qstash';
import { syncJobSchedules } from './job-schedules';
import { jobUrl } from './jobs.service';

async function main(): Promise<void> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) throw new Error('QSTASH_TOKEN must be set');

  const client = new Client({ token, ...(process.env.QSTASH_URL ? { baseUrl: process.env.QSTASH_URL } : {}) });
  const synced = await syncJobSchedules(client, (job) => jobUrl(job));
  console.log(`synced ${synced.length} schedules: ${synced.join(', ')}`);
}

main().catch((error: unknown) => {
  console.error('schedule sync failed:', error);
  process.exit(1);
});
