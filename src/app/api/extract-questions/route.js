import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60; // 1 minute

// External Extract Questions API
const EXTERNAL_EXTRACT_QUESTIONS_API = process.env.EXTERNAL_EXTRACT_QUESTIONS_API || "http://122.175.214.200:5003/api/extract-questions";

/**
 * POST /api/extract-questions
 * 
 * Proxies OCR text to external extract-questions API
 * Returns the response directly without LLM processing
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { text } = body;

    if (!text) {
      return NextResponse.json({ questions: [] }, { status: 200 });
    }

    // Forward to external API
    try {
      const externalResponse = await fetch(EXTERNAL_EXTRACT_QUESTIONS_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(60000), // 60 second timeout
      });

      if (!externalResponse.ok) {
        const errorText = await externalResponse.text();
        console.error("❌ External API error:", errorText);
        throw new Error(`External API returned ${externalResponse.status}: ${errorText}`);
      }

      const result = await externalResponse.json();
      console.log("📊 External Extract Questions API Response:", JSON.stringify(result, null, 2));

      // Return the response as-is (could be { questions: [...] } or { Q1: {...}, Q2: {...} })
      return NextResponse.json(result, { status: 200 });
    } catch (fetchError) {
      console.error("❌ Error calling external API:", fetchError);
      return NextResponse.json(
        { 
          error: "Failed to connect to extract-questions API",
          message: fetchError.message || String(fetchError),
          questions: [] 
        },
        { status: 503 }
      );
    }
  } catch (error) {
    console.error("❌ Error in extract-questions:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error", questions: [] },
      { status: 500 }
    );
  }
}
