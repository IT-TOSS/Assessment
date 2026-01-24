import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 10800; // 3 hours (180 minutes) for large text processing

// External Extract Answers API
const getExternalExtractAnswersAPI = () => {
  const apiUrl = process.env.EXTERNAL_EXTRACT_ANSWERS_API || "http://192.168.1.5:5003/api/extract-answers";
  
  // Validate URL format
  try {
    new URL(apiUrl);
    return apiUrl;
  } catch (error) {
    console.error("❌ Invalid EXTERNAL_EXTRACT_ANSWERS_API URL:", apiUrl);
    console.error("Error:", error.message);
    // Return default if environment variable is invalid
    return "http://192.168.1.5:5003/api/extract-answers";
  }
};

const EXTERNAL_EXTRACT_ANSWERS_API = getExternalExtractAnswersAPI();

/**
 * POST /api/extract-answers
 * 
 * Proxies OCR text to external extract-answers API
 * Returns the response directly without LLM processing
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { text } = body;

    console.log("📥 Received OCR text length:", text?.length || 0);
    console.log("📥 OCR text preview (first 500 chars):", text?.substring(0, 500));

    if (!text) {
      console.warn("⚠️ No text provided in request");
      return NextResponse.json({ answers: [] }, { status: 200 });
    }

    // Forward to external API
    try {
      console.log("🔄 Calling external API:", EXTERNAL_EXTRACT_ANSWERS_API);
      
      // Use AbortController for better timeout control (3 hours)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, 10800000); // 3 hours = 10800000ms (180 minutes)
      
      const externalResponse = await fetch(EXTERNAL_EXTRACT_ANSWERS_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);

      if (!externalResponse.ok) {
        const errorText = await externalResponse.text();
        console.error("❌ External API error:", errorText);
        throw new Error(`External API returned ${externalResponse.status}: ${errorText}`);
      }

      const result = await externalResponse.json();
      console.log("📊 External Extract Answers API Response (Server):", JSON.stringify(result, null, 2));
      console.log("📊 Response type:", typeof result);
      console.log("📊 Is array?", Array.isArray(result));
      console.log("📊 Has answers key?", result?.answers !== undefined);

      // Transform the response format to match frontend expectations
      // External API returns: { "Q10": { "answer": "..." }, "Q11": { "answer": "..." } }
      // Frontend expects: { "answers": [{ "question_number": "10", "answer_text": "..." }] }
      
      let transformedAnswers = [];
      
      if (Array.isArray(result)) {
        // If already an array, use as-is (but ensure format)
        transformedAnswers = result.map((item, idx) => {
          if (typeof item === 'object' && item !== null) {
            return {
              question_number: item.question_number || String(idx + 1),
              answer_text: item.answer_text || item.answer || String(item)
            };
          }
          return {
            question_number: String(idx + 1),
            answer_text: String(item)
          };
        });
      } else if (result.answers && Array.isArray(result.answers)) {
        // If has answers array, use it
        transformedAnswers = result.answers;
      } else if (typeof result === 'object' && result !== null) {
        // Transform object with Qx keys to array format
        transformedAnswers = Object.entries(result).map(([key, value]) => {
          // Extract question number from key (e.g., "Q10" -> "10", "Q11 OR" -> "11 OR")
          let questionNumber = key.replace(/^Q/i, '').trim();
          
          // Handle answer field (can be string or array)
          let answerText = '';
          if (typeof value === 'object' && value !== null) {
            if (value.answer !== undefined) {
              // If answer is an array, join it
              if (Array.isArray(value.answer)) {
                answerText = value.answer.join('\n');
              } else {
                answerText = String(value.answer);
              }
            } else if (value.answer_text !== undefined) {
              answerText = String(value.answer_text);
            } else {
              // If value itself is the answer
              answerText = JSON.stringify(value);
            }
          } else {
            answerText = String(value);
          }
          
          return {
            question_number: questionNumber,
            answer_text: answerText
          };
        });
      }

      console.log("✅ Transformed answers count:", transformedAnswers.length);
      console.log("✅ Transformed answers preview:", JSON.stringify(transformedAnswers.slice(0, 3), null, 2));

      // Return in the format frontend expects
      return NextResponse.json({ answers: transformedAnswers }, { status: 200 });
    } catch (fetchError) {
      console.error("❌ Error calling external API:", fetchError);
      
      const errorMessage = fetchError.message || String(fetchError);
      
      // Check if it's a timeout error (only after actual 3-hour timeout)
      const isTimeout = fetchError.name === 'AbortError' || 
                       errorMessage.includes('aborted');
      
      // Check if it's a connection error
      const isConnectionError = 
        errorMessage.includes("fetch failed") ||
        errorMessage.includes("ECONNREFUSED") ||
        errorMessage.includes("ENOTFOUND") ||
        errorMessage.includes("ECONNRESET") ||
        errorMessage.includes("ETIMEDOUT");
      
      if (isTimeout) {
        // This means the 3-hour timeout was reached
        console.error("⏱️ Extract answers request timed out after 3 hours");
        return NextResponse.json(
          { 
            error: "Request timeout - The server took more than 3 hours to respond",
            message: errorMessage,
            answers: [] 
          },
          { status: 504 } // 504 Gateway Timeout for timeout errors
        );
      }
      
      if (isConnectionError) {
        console.log("🔄 Connection error detected, retrying once...");
        
        // Retry once after 2 seconds
        try {
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          const retryController = new AbortController();
          const retryTimeoutId = setTimeout(() => {
            retryController.abort();
          }, 10800000); // 3 hours for retry too
          
          const retryResponse = await fetch(EXTERNAL_EXTRACT_ANSWERS_API, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ text }),
            signal: retryController.signal,
          });
          
          clearTimeout(retryTimeoutId);
          
          if (!retryResponse.ok) {
            const errorText = await retryResponse.text();
            throw new Error(`External API returned ${retryResponse.status}: ${errorText}`);
          }
          
          const result = await retryResponse.json();
          console.log("✅ Retry successful!");
          
          // Transform response (same logic as above)
          let transformedAnswers = [];
          
          if (Array.isArray(result)) {
            transformedAnswers = result.map((item, idx) => {
              if (typeof item === 'object' && item !== null) {
                return {
                  question_number: item.question_number || String(idx + 1),
                  answer_text: item.answer_text || item.answer || String(item)
                };
              }
              return {
                question_number: String(idx + 1),
                answer_text: String(item)
              };
            });
          } else if (result.answers && Array.isArray(result.answers)) {
            transformedAnswers = result.answers;
          } else if (typeof result === 'object' && result !== null) {
            transformedAnswers = Object.entries(result).map(([key, value]) => {
              let questionNumber = key.replace(/^Q/i, '').trim();
              let answerText = '';
              if (typeof value === 'object' && value !== null) {
                if (value.answer !== undefined) {
                  if (Array.isArray(value.answer)) {
                    answerText = value.answer.join('\n');
                  } else {
                    answerText = String(value.answer);
                  }
                } else if (value.answer_text !== undefined) {
                  answerText = String(value.answer_text);
                } else {
                  answerText = JSON.stringify(value);
                }
              } else {
                answerText = String(value);
              }
              return {
                question_number: questionNumber,
                answer_text: answerText
              };
            });
          }
          
          return NextResponse.json({ answers: transformedAnswers }, { status: 200 });
        } catch (retryError) {
          console.error("❌ Retry also failed:", retryError);
          return NextResponse.json(
            { 
              error: "Cannot connect to extract-answers API after retry",
              message: `Connection refused. Please ensure the backend server is running on ${EXTERNAL_EXTRACT_ANSWERS_API}`,
              details: errorMessage,
              answers: [] 
            },
            { status: 503 }
          );
        }
      }
      
      // Other errors - return 500 instead of 503
      return NextResponse.json(
        { 
          error: "Failed to process extract-answers request",
          message: errorMessage,
          answers: [] 
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("❌ Error in extract-answers:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error", answers: [] },
      { status: 500 }
    );
  }
}
