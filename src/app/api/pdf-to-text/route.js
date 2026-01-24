import { NextResponse } from "next/server";

// Optionally force Node.js runtime (good for file handling)
export const runtime = "nodejs";

// Increase max duration for large PDFs
// For self-hosted Next.js, we can set very long timeouts (unlike Vercel's 300s limit)
// Setting to 3 hours (10800s) to handle very large PDFs (100+ pages)
export const maxDuration = 10800; // 3 hours (180 minutes)

export async function POST(request) {
  try {
    const incomingFormData = await request.formData();
    const pdfFile = incomingFormData.get("pdf");

    if (!pdfFile || typeof pdfFile === "string") {
      return NextResponse.json(
        { error: "Missing PDF file in 'pdf' form field." },
        { status: 400 },
      );
    }

    // Forward the same file to the local Python service
    const forwardFormData = new FormData();
    forwardFormData.append("pdf", pdfFile, pdfFile.name || "uploaded.pdf");

    let backendResponse;
    try {
      // Create an AbortController for timeout handling
      // Set to 3 hours (10800000ms) to handle very large PDFs
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10800000); // 3 hours timeout

      try {
        backendResponse = await fetch("http://127.0.0.1:5003/pdf-to-text", {
          method: "POST",
          body: forwardFormData,
          signal: controller.signal,
          // No timeout in fetch options - we handle it with AbortController
        });
        clearTimeout(timeoutId);
      } catch (fetchError) {
        clearTimeout(timeoutId);
        if (fetchError.name === "AbortError") {
          throw new Error("Request timeout: PDF processing exceeded 3 hours. This is unusual - please check if the backend is still processing or if there's an issue.");
        }
        throw fetchError;
      }
    } catch (fetchError) {
      // Handle connection errors (backend not running, network issues, timeouts, etc.)
      console.error("Failed to connect to backend:", fetchError);
      
      const errorMessage = fetchError.message || String(fetchError);
      const isTimeout = errorMessage.includes("timeout") || errorMessage.includes("AbortError");
      
      return NextResponse.json(
        {
          error: isTimeout 
            ? "Request timeout: PDF processing is taking longer than expected. Please try with a smaller PDF or wait a moment and try again."
            : "Cannot connect to the PDF processing backend server.",
          details: errorMessage,
          hint: isTimeout 
            ? "Very large PDFs (100+ pages) can take 30+ minutes to process. The system will wait up to 3 hours. Please ensure the Flask backend server is running and try again."
            : "Please ensure the Flask backend server is running on http://127.0.0.1:5003",
        },
        { status: isTimeout ? 504 : 503 },
      );
    }

    const contentType = backendResponse.headers.get("content-type") || "";

    if (!backendResponse.ok) {
      const errorBody = await backendResponse.text();
      return NextResponse.json(
        {
          error: "Backend pdf-to-text service returned an error.",
          status: backendResponse.status,
          details: errorBody,
        },
        { status: 502 },
      );
    }

    if (contentType.includes("application/json")) {
      const data = await backendResponse.json();
      return NextResponse.json(data, { status: 200 });
    }

    // Fallback: treat as plain text
    const text = await backendResponse.text();
    return new NextResponse(text, {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  } catch (error) {
    console.error("Error in /api/pdf-to-text route:", error);
    return NextResponse.json(
      {
        error: "Internal error while processing PDF.",
        details: error.message || String(error),
      },
      { status: 500 },
    );
  }
}


