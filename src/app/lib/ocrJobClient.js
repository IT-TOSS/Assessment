/**
 * OCR Job Client
 * 
 * Frontend utility for starting OCR jobs and polling status.
 * Replaces the old synchronous OCR API with async job-based approach.
 */

/**
 * Start an OCR job
 * @param {File} file - PDF or image file to process
 * @returns {Promise<{jobId: string, status: string, message: string}>}
 */
export async function startOCRJob(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/ocr/start", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Failed to start OCR job");
  }

  return await response.json();
}

/**
 * Get OCR job status
 * @param {string} jobId - Job ID from startOCRJob
 * @returns {Promise<{jobId: string, status: string, progress: number, message: string, result?: object, error?: object}>}
 */
export async function getOCRJobStatus(jobId) {
  const response = await fetch(`/api/ocr/status?jobId=${encodeURIComponent(jobId)}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Failed to get job status");
  }

  return await response.json();
}

/**
 * Poll OCR job status until completion
 * @param {string} jobId - Job ID from startOCRJob
 * @param {Object} options - Polling options
 * @param {Function} options.onProgress - Callback for progress updates
 * @param {Function} options.onError - Callback for errors
 * @param {number} options.interval - Polling interval in ms (default: 2000)
 * @param {number} options.maxAttempts - Maximum polling attempts (default: 5400 = 3 hours at 2s intervals)
 * @returns {Promise<object>} Final job result
 */
export async function pollOCRJobStatus(jobId, options = {}) {
  const {
    onProgress,
    onError,
    interval = 2000, // Poll every 2 seconds
    maxAttempts = 5400, // 3 hours = 10800 seconds / 2 seconds = 5400 attempts
  } = options;

  let attempts = 0;

  return new Promise(async (resolve, reject) => {
    const poll = async () => {
      try {
        attempts++;

        // Check max attempts
        if (attempts > maxAttempts) {
          const error = new Error("Polling timeout - job took too long");
          if (onError) onError(error);
          reject(error);
          return;
        }

        // Get job status
        const status = await getOCRJobStatus(jobId);

        // Call progress callback
        if (onProgress) {
          onProgress({
            status: status.status,
            progress: status.progress,
            message: status.message,
          });
        }

        // Check if completed
        if (status.status === "completed") {
          if (status.result) {
            resolve(status.result);
          } else {
            reject(new Error("Job completed but no result found"));
          }
          return;
        }

        // Check if failed
        if (status.status === "failed") {
          const error = new Error(status.message || "OCR job failed");
          if (status.error) {
            error.details = status.error;
          }
          if (onError) onError(error);
          reject(error);
          return;
        }

        // Still processing - poll again
        setTimeout(poll, interval);
      } catch (error) {
        if (onError) onError(error);
        reject(error);
      }
    };

    // Start polling
    poll();
  });
}

/**
 * Complete OCR workflow: Start job and poll until completion
 * @param {File} file - PDF or image file to process
 * @param {Object} options - Options (same as pollOCRJobStatus)
 * @returns {Promise<object>} Final OCR result
 */
export async function extractTextFromPDFAsync(file, options = {}) {
  // Start the job
  const { jobId } = await startOCRJob(file);

  // Poll until completion
  return await pollOCRJobStatus(jobId, options);
}

