import { getDB } from '../config/db.js';

// Configuration: Number of days to keep logs (default: 90 days)
const LOG_RETENTION_DAYS = 7;

/**
 * Delete logs older than the specified retention period
 */
export const cleanupOldLogs = async () => {
  try {
    const db = getDB();
    
    // Calculate the cutoff date
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - LOG_RETENTION_DAYS);
    const cutoffDateISO = cutoffDate.toISOString();
    
    // Delete logs older than the cutoff date
    const result = await db.collection('logs').deleteMany({
      timestamp: { $lt: cutoffDateISO }
    });
    
    if (result.deletedCount > 0) {
      console.log(`✅ Log cleanup completed: Deleted ${result.deletedCount} logs older than ${LOG_RETENTION_DAYS} days`);
    } else {
      console.log(`✅ Log cleanup completed: No logs older than ${LOG_RETENTION_DAYS} days found`);
    }
    
    return result.deletedCount;
  } catch (error) {
    console.error('❌ Error during log cleanup:', error);
    throw error;
  }
};

/**
 * Start automatic log cleanup scheduler
 * Runs daily at midnight
 */
export const startLogCleanupScheduler = () => {
  // Run cleanup immediately on startup
  cleanupOldLogs().catch(err => console.error('Initial log cleanup failed:', err));
  
  // Schedule cleanup to run daily at midnight (24 hours = 86400000 ms)
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
  
  setInterval(() => {
    cleanupOldLogs().catch(err => console.error('Scheduled log cleanup failed:', err));
  }, TWENTY_FOUR_HOURS);
  
  console.log(`📅 Log cleanup scheduler started. Logs older than ${LOG_RETENTION_DAYS} days will be deleted daily.`);
};

/**
 * Get log retention configuration
 */
export const getLogRetentionDays = () => {
  return LOG_RETENTION_DAYS;
};
