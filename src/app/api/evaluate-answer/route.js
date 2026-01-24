import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60; // 1 minute

// External evaluation API
const getExternalEvalAPI = () => {
  const apiUrl = process.env.EXTERNAL_EVAL_API || "http://127.0.0.1:5003/api/evaluate-answer";
  
  // Validate URL format
  try {
    new URL(apiUrl);
    return apiUrl;
  } catch (error) {
    console.error("❌ Invalid EXTERNAL_EVAL_API URL:", apiUrl);
    console.error("Error:", error.message);
    // Return default if environment variable is invalid
    return "http://127.0.0.1:5003/api/evaluate-answer";
  }
};

const EXTERNAL_EVAL_API = getExternalEvalAPI();

/**
 * POST /api/evaluate-answer
 * 
 * Proxies evaluation request to external API
 * Returns the response directly without LLM processing
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { question, model_answer, student_answer } = body;

    if (!question || !model_answer || !student_answer) {
      return NextResponse.json(
        { error: "Missing required fields: question, model_answer, student_answer" },
        { status: 400 }
      );
    }

    // Forward to external API
    try {
      console.log("🔄 Calling external evaluation API:", EXTERNAL_EVAL_API);
      const externalResponse = await fetch(EXTERNAL_EVAL_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question,
          model_answer,
          student_answer,
        }),
        signal: AbortSignal.timeout(60000), // 60 second timeout
      });

      if (!externalResponse.ok) {
        const errorText = await externalResponse.text();
        console.error("❌ External API error:", errorText);
        throw new Error(`External API returned ${externalResponse.status}: ${errorText}`);
      }

      const result = await externalResponse.json();
      console.log("📊 External API Response:", JSON.stringify(result, null, 2));
      console.log("📊 External API Response Keys:", Object.keys(result));
      console.log("📊 Has final_score?", result.final_score !== undefined);
      console.log("📊 Has semantic_similarity?", result.semantic_similarity !== undefined);
      console.log("📊 Has concept_coverage_score?", result.concept_coverage_score !== undefined);
      console.log("📊 Has rubric_score?", result.rubric_score !== undefined);
      console.log("📊 Has layer_1_details?", result.layer_1_details !== undefined);
      console.log("📊 Has layer_2_details?", result.layer_2_details !== undefined);
      console.log("📊 Has layer_3_details?", result.layer_3_details !== undefined);
      console.log("📊 Has feedback?", result.feedback !== undefined);
      
      // Transform external API response to standardized format
      const transformed = transformToStandardFormat(result, question, model_answer, student_answer);
      
      // Include raw response in the output for Excel export AND frontend display
      return NextResponse.json({
        ...transformed,
        raw_response: result, // Include full raw response with all metrics
      });
    } catch (fetchError) {
      console.error("❌ Error calling external API:", fetchError);
      
      const errorMessage = fetchError.message || String(fetchError);
      
      // Check if it's a connection error
      const isConnectionError = 
        errorMessage.includes("fetch failed") ||
        errorMessage.includes("ECONNREFUSED") ||
        errorMessage.includes("ENOTFOUND");
      
      const errorDetails = isConnectionError 
        ? `Connection refused. Please ensure the backend server is running on ${EXTERNAL_EVAL_API}`
        : errorMessage;
      
      return NextResponse.json(
        { 
          error: isConnectionError ? "Cannot connect to evaluation API" : "Failed to connect to evaluation API",
          message: errorDetails,
          question,
          model_answer_summary: model_answer.substring(0, 150) + "...",
          student_answer_summary: student_answer.substring(0, 150) + "...",
          concepts_expected: [],
          concepts_covered: [],
          concepts_missing: [],
          score: { obtained: 0, total: 0, percentage: 0 },
          remarks: `Evaluation API unavailable: ${errorDetails}`,
        },
        { status: 503 }
      );
    }
  } catch (error) {
    console.error("❌ Error in evaluate-answer:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * Extract concepts from text (fallback method)
 */
function extractConceptsFromText(text) {
  if (!text || typeof text !== "string") return [];
  
  // Simple extraction: split by sentences and identify key points
  const sentences = text.split(/[.!?]\s+/).filter(s => s.trim().length > 10);
  const concepts = [];
  
  // Look for numbered lists, bullet points, or key phrases
  const keyPhrases = text.match(/(?:types?|include|are|such as|like|examples?)[:;]?\s*([^.!?]+)/gi);
  if (keyPhrases) {
    keyPhrases.forEach(phrase => {
      const cleanPhrase = phrase.replace(/^(types?|include|are|such as|like|examples?)[:;]?\s*/i, "").trim();
      if (cleanPhrase.length > 5) {
        concepts.push({ concept: cleanPhrase.substring(0, 100), weight: 1 });
      }
    });
  }
  
  // If no key phrases found, use first few sentences as concepts
  if (concepts.length === 0 && sentences.length > 0) {
    sentences.slice(0, 3).forEach(sentence => {
      const trimmed = sentence.trim().substring(0, 100);
      if (trimmed.length > 10) {
        concepts.push({ concept: trimmed, weight: 1 });
      }
    });
  }
  
  return concepts;
}

/**
 * Transform API response to standardized format
 */
function transformToStandardFormat(apiResult, question, modelAnswer, studentAnswer) {
  // Handle different response formats
  let concepts_expected = apiResult.concepts_expected;
  
  // If concepts_expected is not in the right format, try to extract it
  if (!concepts_expected || !Array.isArray(concepts_expected) || concepts_expected.length === 0) {
    // Try alternative formats
    if (apiResult.coveredConcepts && Array.isArray(apiResult.coveredConcepts)) {
      concepts_expected = apiResult.coveredConcepts.map(c => 
        typeof c === "string" ? { concept: c, weight: 1 } : { concept: c.concept || c, weight: c.weight || 1 }
      );
    } else if (apiResult.concepts && Array.isArray(apiResult.concepts)) {
      concepts_expected = apiResult.concepts.map(c => 
        typeof c === "string" ? { concept: c, weight: 1 } : { concept: c.concept || c, weight: c.weight || 1 }
      );
    } else {
      // Fallback: extract concepts from model answer
      concepts_expected = extractConceptsFromText(modelAnswer);
    }
  } else {
    // Normalize format
    concepts_expected = concepts_expected.map(c => 
      typeof c === "string" ? { concept: c, weight: 1 } : { concept: c.concept || String(c), weight: c.weight || 1 }
    );
  }
  
  // Handle concepts_covered
  let concepts_covered = apiResult.concepts_covered;
  if (!concepts_covered || !Array.isArray(concepts_covered) || concepts_covered.length === 0) {
    if (apiResult.coveredConcepts && Array.isArray(apiResult.coveredConcepts)) {
      concepts_covered = apiResult.coveredConcepts.map(c => {
        const conceptText = typeof c === "string" ? c : (c.concept || c);
        return { concept: conceptText, matched: true };
      });
    } else {
      // Try to match concepts from expected list
      concepts_covered = concepts_expected.map(exp => {
        const conceptText = typeof exp === "string" ? exp : exp.concept;
        // Simple check if concept appears in student answer
        const isCovered = studentAnswer.toLowerCase().includes(conceptText.toLowerCase().substring(0, 20));
        return { concept: conceptText, matched: isCovered };
      });
    }
  } else {
    // Normalize format
    concepts_covered = concepts_covered.map(c => {
      if (typeof c === "string") {
        return { concept: c, matched: true };
      }
      return { concept: c.concept || String(c), matched: c.matched !== false };
    });
  }
  
  // Handle concepts_missing
  let concepts_missing = apiResult.concepts_missing;
  if (!concepts_missing || !Array.isArray(concepts_missing)) {
    if (apiResult.missingConcepts && Array.isArray(apiResult.missingConcepts)) {
      concepts_missing = apiResult.missingConcepts.map(c => 
        typeof c === "string" ? { concept: c } : { concept: c.concept || c }
      );
    } else {
      // Calculate missing from expected vs covered
      const coveredConcepts = new Set(
        concepts_covered
          .filter(c => c.matched !== false)
          .map(c => (typeof c === "string" ? c : c.concept).toLowerCase())
      );
      concepts_missing = concepts_expected
        .filter(exp => {
          const conceptText = (typeof exp === "string" ? exp : exp.concept).toLowerCase();
          return !coveredConcepts.has(conceptText);
        })
        .map(exp => ({ concept: typeof exp === "string" ? exp : exp.concept }));
    }
  } else {
    concepts_missing = concepts_missing.map(c => 
      typeof c === "string" ? { concept: c } : { concept: c.concept || c }
    );
  }

  // Calculate score
  let score = apiResult.score;
  if (!score || typeof score !== "object") {
    const total = concepts_expected.length || 1;
    const obtained = concepts_covered.filter(c => c.matched !== false).length;
    const percentage = total > 0 ? Math.round((obtained / total) * 100) : 0;
    
    if (typeof score === "number") {
      // If score is just a number (0-100), convert to structure
      score = {
        obtained: Math.round((score / 100) * total),
        total: total,
        percentage: score,
      };
    } else {
      score = { obtained, total, percentage };
    }
  }

  return {
    question,
    model_answer_summary: modelAnswer.substring(0, 150) + (modelAnswer.length > 150 ? "..." : ""),
    student_answer_summary: studentAnswer.substring(0, 150) + (studentAnswer.length > 150 ? "..." : ""),
    concepts_expected: Array.isArray(concepts_expected) ? concepts_expected : [],
    concepts_covered: Array.isArray(concepts_covered) ? concepts_covered : [],
    concepts_missing: Array.isArray(concepts_missing) ? concepts_missing : [],
    score: score || { obtained: 0, total: 0, percentage: 0 },
    remarks: apiResult.remarks || apiResult.examinerRemark || apiResult.comment || "Evaluation completed.",
  };
}
