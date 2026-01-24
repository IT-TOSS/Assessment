/**
 * OCR Processor
 * 
 * Background processor for OCR jobs.
 * Runs OCR processing without blocking the HTTP request.
 */

import { updateJob, JOB_STATUS } from './ocrJobStore';

/**
 * Get OCR Service URL
 */
function getOCRServiceURL() {
  const apiUrl = process.env.OCR_SERVICE_URL || "http://192.168.1.5:5003/ocr-text";
  
  try {
    new URL(apiUrl);
    return apiUrl;
  } catch (error) {
    console.error("❌ Invalid OCR_SERVICE_URL:", apiUrl);
    return "http://192.168.1.5:5003/ocr-text";
  }
}

const OCR_SERVICE_URL = getOCRServiceURL();

/**
 * Process OCR job in background
 * This function runs asynchronously and updates job status
 * 
 * @param {string} jobId - Job ID
 * @param {File} file - File to process
 */
export async function processOCRJob(jobId, file) {
  console.log(`🚀 Starting OCR processing for job: ${jobId}`);
  
  try {
    // Update status to processing
    updateJob(jobId, {
      status: JOB_STATUS.PROCESSING,
      progress: 10,
      message: 'Uploading file to OCR service...',
    });

    // Prepare FormData for OCR service
    const forwardFormData = new FormData();
    const fileType = file.type || "";
    const fileName = file.name || "";
    const defaultFileName = 
      fileType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")
        ? "student-answer.pdf"
        : "student-answer.jpg";
    forwardFormData.append("file", file, file.name || defaultFileName);

    // Update progress
    updateJob(jobId, {
      progress: 20,
      message: 'Calling OCR service...',
    });

    // Call OCR service
    // NOTE: This can take 2-3 hours for large PDFs
    // The request is NOT awaited by the HTTP handler, so it won't timeout
    const ocrResponse = await fetch(OCR_SERVICE_URL, {
      method: "POST",
      body: forwardFormData,
      // No timeout - let it run as long as needed
    });

    // Update progress
    updateJob(jobId, {
      progress: 80,
      message: 'Processing OCR response...',
    });

    // Check if OCR service returned an error
    if (!ocrResponse.ok) {
      const errorText = await ocrResponse.text();
      throw new Error(`OCR service returned error (status ${ocrResponse.status}): ${errorText}`);
    }

    // Get the content type to determine response format
    const contentType = ocrResponse.headers.get("content-type") || "";
    let rawText;

    if (contentType.includes("application/json")) {
      // OCR service returned JSON
      const jsonData = await ocrResponse.json();

      // Extract text from JSON response
      rawText =
        jsonData.text ||
        jsonData.data ||
        jsonData.result ||
        jsonData.content ||
        jsonData.raw_text ||
        JSON.stringify(jsonData, null, 2);
    } else {
      // OCR service returned plain text
      // CRITICAL: Read as text EXACTLY as received, no modification
      rawText = await ocrResponse.text();
    }

    // Update job with success
    updateJob(jobId, {
      status: JOB_STATUS.COMPLETED,
      progress: 100,
      message: 'OCR processing completed',
      result: {
        status: "success",
        source: "ocr-service",
        raw_text: rawText, // Return EXACTLY as received from OCR service
      },
    });

    console.log(`✅ OCR processing completed for job: ${jobId}`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`❌ OCR processing failed for job ${jobId}:`, errorMessage);

    // Check error type
    const isConnectionError = 
      errorMessage.includes("fetch failed") ||
      errorMessage.includes("ECONNREFUSED") ||
      errorMessage.includes("ENOTFOUND") ||
      errorMessage.includes("ECONNRESET") ||
      errorMessage.includes("ETIMEDOUT") ||
      errorMessage.includes("HeadersTimeoutError") ||
      errorMessage.includes("UND_ERR_HEADERS_TIMEOUT");

    // Update job with error
    updateJob(jobId, {
      status: JOB_STATUS.FAILED,
      progress: 0,
      message: isConnectionError
        ? `OCR service unavailable. Please ensure the OCR service is running on ${OCR_SERVICE_URL}`
        : `OCR processing failed: ${errorMessage}`,
      error: {
        message: errorMessage,
        type: isConnectionError ? 'connection_error' : 'processing_error',
      },
    });
  }
}

