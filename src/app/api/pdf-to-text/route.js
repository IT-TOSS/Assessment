import { NextResponse } from "next/server";

// Optionally force Node.js runtime (good for file handling)
export const runtime = "nodejs";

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
      backendResponse = await fetch("http://127.0.0.1:5000/pdf-to-text", {
        method: "POST",
        body: forwardFormData,
      });
    } catch (fetchError) {
      // Handle connection errors (backend not running, network issues, etc.)
      console.error("Failed to connect to backend:", fetchError);
      return NextResponse.json(
        {
          error: "Cannot connect to the PDF processing backend server.",
          details: fetchError.message || String(fetchError),
          hint: "Please ensure the Flask backend server is running on http://127.0.0.1:5000",
        },
        { status: 503 },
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


