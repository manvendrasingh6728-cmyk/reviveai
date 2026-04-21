import cron from 'node-cron';
import { runWinbackForAllBusinesses } from './winback-agent';
import { runMonitorForAllBusinesses } from './reputation-monitor';

export function startScheduler(): void {
  // Winback agent — runs every day at 10:00 AM
  cron.schedule('0 10 * * *', async () => {
    console.log('[Scheduler] Running Winback Agent...');
    await runWinbackForAllBusinesses();
    console.log('[Scheduler] Winback Agent complete.');
  });

  // Reputation monitor — runs every 4 hours
  cron.schedule('0 */4 * * *', async () => {
    console.log('[Scheduler] Running Reputation Monitor...');
    await runMonitorForAllBusinesses();
    console.log('[Scheduler] Reputation Monitor complete.');
  });

  console.log('[Scheduler] All cron jobs registered.');
}
