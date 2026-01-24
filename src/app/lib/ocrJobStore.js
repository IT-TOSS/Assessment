/**
 * OCR Job Store
 * 
 * In-memory job store for managing OCR processing jobs.
 * 
 * For production scalability, replace with:
 * - Redis (recommended for distributed systems)
 * - PostgreSQL/MongoDB (for persistence)
 * - BullMQ/Agenda.js (for job queue management)
 * 
 * Current implementation: Simple in-memory Map
 */

// Job status types
export const JOB_STATUS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
};

// Job store (in-memory Map)
// In production, replace with Redis or database
const jobStore = new Map();

/**
 * Generate unique job ID
 */
function generateJobId() {
  return `ocr_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create a new OCR job
 * @param {Object} jobData - Job metadata
 * @returns {string} jobId
 */
export function createJob(jobData = {}) {
  const jobId = generateJobId();
  const job = {
    jobId,
    status: JOB_STATUS.PENDING,
    progress: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...jobData,
  };
  
  jobStore.set(jobId, job);
  console.log(`✅ Created OCR job: ${jobId}`);
  return jobId;
}

/**
 * Get job by ID
 * @param {string} jobId
 * @returns {Object|null} Job object or null if not found
 */
export function getJob(jobId) {
  const job = jobStore.get(jobId);
  if (!job) {
    return null;
  }
  
  // Return a copy to prevent external mutations
  return { ...job };
}

/**
 * Update job status
 * @param {string} jobId
 * @param {Object} updates - Fields to update
 */
export function updateJob(jobId, updates) {
  const job = jobStore.get(jobId);
  if (!job) {
    throw new Error(`Job ${jobId} not found`);
  }
  
  const updatedJob = {
    ...job,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  
  jobStore.set(jobId, updatedJob);
  console.log(`📝 Updated job ${jobId}:`, updates);
  return updatedJob;
}

/**
 * Delete job (cleanup after completion)
 * @param {string} jobId
 */
export function deleteJob(jobId) {
  const deleted = jobStore.delete(jobId);
  if (deleted) {
    console.log(`🗑️ Deleted job: ${jobId}`);
  }
  return deleted;
}

/**
 * Cleanup old completed/failed jobs (older than 24 hours)
 * Run this periodically to prevent memory leaks
 */
export function cleanupOldJobs() {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours
  
  let cleaned = 0;
  for (const [jobId, job] of jobStore.entries()) {
    const jobAge = now - new Date(job.createdAt).getTime();
    if (jobAge > maxAge && (job.status === JOB_STATUS.COMPLETED || job.status === JOB_STATUS.FAILED)) {
      jobStore.delete(jobId);
      cleaned++;
    }
  }
  
  if (cleaned > 0) {
    console.log(`🧹 Cleaned up ${cleaned} old jobs`);
  }
  
  return cleaned;
}

// Run cleanup every hour
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupOldJobs, 60 * 60 * 1000);
}

/**
 * Get all jobs (for debugging/admin)
 * @returns {Array} Array of all jobs
 */
export function getAllJobs() {
  return Array.from(jobStore.values());
}

