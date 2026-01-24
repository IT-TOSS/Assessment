import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60; // 1 minute

// External Extract Questions API
const getExternalExtractQuestionsAPI = () => {
  const apiUrl = process.env.EXTERNAL_EXTRACT_QUESTIONS_API || "http://127.0.0.1:5003/api/extract-questions";
  
  // Validate URL format
  try {
    new URL(apiUrl);
    return apiUrl;
  } catch (error) {
    console.error("❌ Invalid EXTERNAL_EXTRACT_QUESTIONS_API URL:", apiUrl);
    console.error("Error:", error.message);
    // Return default if environment variable is invalid
    return "http://127.0.0.1:5003/api/extract-questions";
  }
};

const EXTERNAL_EXTRACT_QUESTIONS_API = getExternalExtractQuestionsAPI();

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
      console.log("🔄 Calling external API:", EXTERNAL_EXTRACT_QUESTIONS_API);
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
      
      const errorMessage = fetchError.message || String(fetchError);
      
      // Check if it's a connection error
      if (
        errorMessage.includes("fetch failed") ||
        errorMessage.includes("ECONNREFUSED") ||
        errorMessage.includes("ENOTFOUND")
      ) {
        return NextResponse.json(
          { 
            error: "Cannot connect to extract-questions API",
            message: `Connection refused. Please ensure the backend server is running on ${EXTERNAL_EXTRACT_QUESTIONS_API}`,
            details: errorMessage,
            questions: [] 
          },
          { status: 503 }
        );
      }
      
      return NextResponse.json(
        { 
          error: "Failed to connect to extract-questions API",
          message: errorMessage,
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
