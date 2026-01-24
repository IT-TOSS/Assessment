import { NextResponse } from "next/server";
import { getJob, JOB_STATUS } from "../../../lib/ocrJobStore";

export const runtime = "nodejs";
// No maxDuration needed - this is a quick status check

/**
 * GET /api/ocr/status?jobId=...
 * 
 * Returns the current status of an OCR job.
 * 
 * Query Parameters:
 *   jobId (required) - The job ID returned from /api/ocr/start
 * 
 * Response:
 *   {
 *     "jobId": "ocr_1234567890_abc123",
 *     "status": "processing" | "completed" | "failed" | "pending",
 *     "progress": 50, // 0-100
 *     "message": "Processing...",
 *     "result": { ... }, // Only present when status is "completed"
 *     "error": { ... },  // Only present when status is "failed"
 *     "createdAt": "2024-01-01T00:00:00.000Z",
 *     "updatedAt": "2024-01-01T00:00:00.000Z"
 *   }
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get("jobId");

    if (!jobId) {
      return NextResponse.json(
        {
          status: "error",
          message: "jobId query parameter is required.",
        },
        { status: 400 },
      );
    }

    // Get job from store
    const job = getJob(jobId);

    if (!job) {
      return NextResponse.json(
        {
          status: "error",
          message: `Job ${jobId} not found. It may have expired or never existed.`,
        },
        { status: 404 },
      );
    }

    // Return job status
    const response = {
      jobId: job.jobId,
      status: job.status,
      progress: job.progress || 0,
      message: job.message || getDefaultMessage(job.status),
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };

    // Include result if completed
    if (job.status === JOB_STATUS.COMPLETED && job.result) {
      response.result = job.result;
    }

    // Include error if failed
    if (job.status === JOB_STATUS.FAILED && job.error) {
      response.error = job.error;
    }

    return NextResponse.json(response, { status: 200 });

  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);

    console.error("Error in /api/ocr/status:", errorMessage);

    return NextResponse.json(
      {
        status: "error",
        message: "Internal server error while checking job status.",
        details: process.env.NODE_ENV === "development" ? errorMessage : undefined,
      },
      { status: 500 },
    );
  }
}

/**
 * Get default message for job status
 */
function getDefaultMessage(status) {
  switch (status) {
    case JOB_STATUS.PENDING:
      return "Job is queued and waiting to start.";
    case JOB_STATUS.PROCESSING:
      return "OCR processing in progress...";
    case JOB_STATUS.COMPLETED:
      return "OCR processing completed successfully.";
    case JOB_STATUS.FAILED:
      return "OCR processing failed.";
    default:
      return "Unknown status.";
  }
}

