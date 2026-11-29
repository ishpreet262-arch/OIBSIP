import cron from 'node-cron';
import { checkLowStockAndNotify } from '../services/inventoryService';

let started = false;

export function startInventoryCronJob() {
  if (started) return;
  started = true;

  // Check inventory levels every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    try {
      const alertedCount = await checkLowStockAndNotify();
      if (alertedCount > 0) {
        console.log(`[Cron] Dispatched ${alertedCount} low-stock inventory alert(s).`);
      }
    } catch (err) {
      console.error('[Cron] Low-stock inventory check failed:', err);
    }
  });

  console.log('[Cron] Scheduled low-stock inventory check active (every 5 minutes).');
}
