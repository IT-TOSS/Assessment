import { NextResponse } from "next/server";

// Force Node.js runtime for file handling
export const runtime = "nodejs";

// Increase max duration for large PDFs (OCR can take time)
export const maxDuration = 10800; // 3 hours (180 minutes = 10800 seconds)

/**
 * OCR Service Configuration
 * Uses environment variable for OCR service URL, falls back to default
 */
const getOCRServiceURL = () => {
  // Default to 192.168.1.5:5003 to match other APIs
  const apiUrl = process.env.OCR_SERVICE_URL || "http://192.168.1.5:5003/ocr-text";
  
  // Validate URL format
  try {
    new URL(apiUrl);
    console.log("✅ OCR Service URL configured:", apiUrl);
    return apiUrl;
  } catch (error) {
    console.error("❌ Invalid OCR_SERVICE_URL:", apiUrl);
    console.error("Error:", error.message);
    // Return default if environment variable is invalid
    const defaultUrl = "http://192.168.1.5:5003/ocr-text";
    console.log("⚠️ Using default OCR URL:", defaultUrl);
    return defaultUrl;
  }
};

const OCR_SERVICE_URL = getOCRServiceURL();

/**
 * POST /api/ocr/student-answer
 *
 * @deprecated This route is deprecated. Use the async job-based API instead:
 *   - POST /api/ocr/start - Start OCR job (returns immediately with jobId)
 *   - GET /api/ocr/status?jobId=... - Poll job status
 * 
 * See: /api/ocr/README.md for migration guide
 *
 * This route keeps HTTP connection open for 2-3 hours, which causes:
 * - Next.js timeout issues (5 minutes in dev)
 * - Unreliable behavior in production
 * - No progress tracking
 * - Poor scalability
 *
 * Legacy implementation - kept for backward compatibility only.
 * New code should use /api/ocr/start instead.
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

    // Prepare FormData for forwarding to OCR service
    // CRITICAL: Forward the file EXACTLY as received, no modification
    const forwardFormData = new FormData();
    const defaultFileName = 
      fileType === "application/pdf" || lowerFileName.endsWith(".pdf")
        ? "student-answer.pdf"
        : "student-answer.jpg";
    forwardFormData.append("file", file, file.name || defaultFileName);

    // Forward to OCR service
    let ocrResponse;
    try {
      // Log the URL being used for debugging
      console.log("🔄 Calling OCR service at:", OCR_SERVICE_URL);
      console.log("📤 File size:", file.size, "bytes");
      console.log("📤 File type:", file.type || file.name);
      
      // Create AbortController with 3 hours timeout (10800000ms) for large PDFs
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, 10800000); // 3 hours = 10800000ms (180 minutes)
      
      // Note: Next.js dev server has a 5-minute default timeout
      // For production, maxDuration will be respected (3 hours)
      // For development, you may need to use production build: npm run build && npm start
      ocrResponse = await fetch(OCR_SERVICE_URL, {
        method: "POST",
        body: forwardFormData,
        signal: controller.signal,
        // No timeout in fetch - we handle it via maxDuration and AbortController
        // Note: In dev mode, Next.js may timeout at 5 minutes regardless of maxDuration
      });
      
      clearTimeout(timeoutId);
    } catch (fetchError) {
      const errorMessage =
        fetchError instanceof Error ? fetchError.message : String(fetchError);

      console.error("❌ OCR fetch error:", errorMessage);
      console.error("❌ Error type:", fetchError.name);
      console.error("❌ Full error:", fetchError);

      // Check if it's a timeout error (only after actual timeout, not premature)
      if (fetchError.name === 'AbortError' || errorMessage.includes('aborted')) {
        // This means the 3-hour timeout was reached
        console.error("⏱️ OCR request timed out after 3 hours");
        return NextResponse.json(
          {
            status: "error",
            message: "OCR request timeout - The server took more than 3 hours to respond. Please try again or use a smaller file.",
            details: errorMessage,
          },
          { status: 504 }, // Gateway Timeout
        );
      }

      // Check for headers timeout or connection errors - return error immediately (NO RETRY)
      const isConnectionError = 
        errorMessage.includes("fetch failed") ||
        errorMessage.includes("ECONNREFUSED") ||
        errorMessage.includes("ENOTFOUND") ||
        errorMessage.includes("ECONNRESET") ||
        errorMessage.includes("ETIMEDOUT") ||
        errorMessage.includes("HeadersTimeoutError") ||
        errorMessage.includes("UND_ERR_HEADERS_TIMEOUT");

      if (isConnectionError) {
        // Return error immediately - NO RETRY
        console.error("❌ OCR connection error - returning error immediately (no retry)");
        return NextResponse.json(
          {
            status: "error",
            message: `OCR service is unavailable. Please ensure the OCR service is running on ${OCR_SERVICE_URL}`,
            details: errorMessage,
          },
          { status: 503 },
        );
      }

      // Other errors - return 500
      return NextResponse.json(
        {
          status: "error",
          message: "Failed to process OCR request.",
          details: errorMessage,
        },
        { status: 500 },
      );
    }

    // Check if OCR service returned an error
    if (!ocrResponse.ok) {
      const errorText = await ocrResponse.text();
      return NextResponse.json(
        {
          status: "error",
          message: `OCR service returned an error (status ${ocrResponse.status})`,
          details: errorText,
        },
        { status: 502 },
      );
    }

    // Get the content type to determine response format
    const contentType = ocrResponse.headers.get("content-type") || "";

    let rawText;

    if (contentType.includes("application/json")) {
      // OCR service returned JSON
      const jsonData = await ocrResponse.json();

      // Extract text from JSON response
      // Common patterns: { text: "...", data: "...", result: "...", content: "..." }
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

    // CRITICAL: Return OCR text EXACTLY as received
    // DO NOT:
    // - Trim whitespace
    // - Remove line breaks
    // - Normalize spacing
    // - Convert to markdown
    // - Reformat or restructure
    //
    // PRESERVE:
    // - Original line breaks (\n, \r\n)
    // - Original spacing (multiple spaces, tabs)
    // - Question numbering structure
    // - Table alignment (as text)
    // - Headers/footers
    // - Any special characters or formatting

    return NextResponse.json({
      status: "success",
      source: "ocr-service",
      raw_text: rawText, // Return EXACTLY as received from OCR service
    });
  } catch (error) {
    // Handle unexpected errors
    const errorMessage =
      error instanceof Error ? error.message : String(error);

    console.error("Error in /api/ocr/student-answer:", errorMessage);

    return NextResponse.json(
      {
        status: "error",
        message: "Internal server error while processing OCR request.",
        details: process.env.NODE_ENV === "development" ? errorMessage : undefined,
      },
      { status: 500 },
    );
  }
}
