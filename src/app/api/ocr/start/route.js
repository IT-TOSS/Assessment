import { NextResponse } from "next/server";
import { createJob } from "../../../lib/ocrJobStore";
import { processOCRJob } from "../../../lib/ocrProcessor";

export const runtime = "nodejs";
// No maxDuration needed - we return immediately

/**
 * POST /api/ocr/start
 * 
 * Starts an OCR job and returns immediately with a jobId.
 * OCR processing runs in the background.
 * 
 * Request:
 *   Content-Type: multipart/form-data
 *   Field name: file (PDF or image file)
 * 
 * Response:
 *   {
 *     "jobId": "ocr_1234567890_abc123",
 *     "status": "pending",
 *     "message": "OCR job started"
 *   }
 */
export async function POST(request) {
  try {
    // Parse the incoming form data
    const formData = await request.formData();
    const file = formData.get("file");

    // Validation: Check if file exists
    if (!file) {
      return NextResponse.json(
        {
          status: "error",
          message: "No file provided. Please upload a PDF or image file.",
        },
        { status: 400 },
      );
    }

    // Validation: Ensure it's a File object (not a string)
    if (typeof file === "string") {
      return NextResponse.json(
        {
          status: "error",
          message: "Invalid file format. Expected file upload.",
        },
        { status: 400 },
      );
    }

    // Validation: Check file type (PDF or Image)
    const fileType = file.type || "";
    const fileName = file.name || "";
    const lowerFileName = fileName.toLowerCase();
    
    // Check for PDF
    const isPDF =
      fileType === "application/pdf" || lowerFileName.endsWith(".pdf");
    
    // Check for images
    const isImage =
      fileType.startsWith("image/") ||
      lowerFileName.endsWith(".jpg") ||
      lowerFileName.endsWith(".jpeg") ||
      lowerFileName.endsWith(".png") ||
      lowerFileName.endsWith(".gif") ||
      lowerFileName.endsWith(".webp");
    
    const isValidFile = isPDF || isImage;

    if (!isValidFile) {
      return NextResponse.json(
        {
          status: "error",
          message: "Invalid file type. Only PDF and image files (JPG, PNG, GIF, WEBP) are allowed.",
        },
        { status: 400 },
      );
    }

    // Create job
    const jobId = createJob({
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    });

    // Start OCR processing in background (don't await)
    // This runs asynchronously and won't block the HTTP response
    processOCRJob(jobId, file).catch((error) => {
      // Error is already handled in processOCRJob
      console.error(`❌ Unhandled error in OCR job ${jobId}:`, error);
    });

    // Return immediately with jobId
    return NextResponse.json({
      jobId,
      status: "pending",
      message: "OCR job started. Use /api/ocr/status?jobId=" + jobId + " to check progress.",
    }, { status: 202 }); // 202 Accepted - request accepted for processing

  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);

    console.error("Error in /api/ocr/start:", errorMessage);

    return NextResponse.json(
      {
        status: "error",
        message: "Internal server error while starting OCR job.",
        details: process.env.NODE_ENV === "development" ? errorMessage : undefined,
      },
      { status: 500 },
    );
  }
}

