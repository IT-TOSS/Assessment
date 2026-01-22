import { NextResponse } from "next/server";

// Force Node.js runtime for file handling
export const runtime = "nodejs";

// Increase max duration for large PDFs (OCR can take time)
export const maxDuration = 3000; // 50 minutes (3000 seconds)

/**
 * OCR Service Configuration
 * Uses environment variable for OCR service URL, falls back to default
 */
const OCR_SERVICE_URL =
  process.env.OCR_SERVICE_URL || "http://122.175.214.200:5003/ocr-text";

/**
 * POST /api/ocr/student-answer
 *
 * Accepts a student answer PDF or image file and forwards it to the OCR service.
 * Returns the OCR-extracted text EXACTLY as received from the OCR service,
 * preserving all original formatting (line breaks, spacing, structure).
 *
 * Request:
 *   Content-Type: multipart/form-data
 *   Field name: file (PDF or image file: JPG, PNG, GIF, WEBP)
 *
 * Response:
 *   {
 *     "status": "success",
 *     "source": "ocr-service",
 *     "raw_text": "<exact OCR response, unmodified>"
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
      // Create AbortController with 50 minutes timeout (3000000ms) for large PDFs
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, 3000000); // 50 minutes = 3000000ms
      
      ocrResponse = await fetch(OCR_SERVICE_URL, {
        method: "POST",
        body: forwardFormData,
        signal: controller.signal,
        // No timeout in fetch - we handle it via maxDuration and AbortController
      });
      
      clearTimeout(timeoutId);
    } catch (fetchError) {
      const errorMessage =
        fetchError instanceof Error ? fetchError.message : String(fetchError);

      // Check if it's a timeout error
      if (fetchError.name === 'AbortError' || errorMessage.includes('aborted')) {
        return NextResponse.json(
          {
            status: "error",
            message: "OCR request timeout - The server took too long to respond. Please try again or use a smaller file.",
            details: errorMessage,
          },
          { status: 504 }, // Gateway Timeout
        );
      }

      // Check if it's a connection error
      if (
        errorMessage.includes("fetch failed") ||
        errorMessage.includes("ECONNREFUSED") ||
        errorMessage.includes("ENOTFOUND")
      ) {
        return NextResponse.json(
          {
            status: "error",
            message:
              `OCR service is unavailable. Please ensure the OCR service is running on ${OCR_SERVICE_URL}`,
            details: errorMessage,
          },
          { status: 503 },
        );
      }

      return NextResponse.json(
        {
          status: "error",
          message: "Failed to connect to OCR service.",
          details: errorMessage,
        },
        { status: 503 },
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
