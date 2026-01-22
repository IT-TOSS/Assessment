import { NextResponse } from "next/server";

// Force Node.js runtime for better compatibility
export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes

const EVALUATION_PROMPT = `Evaluate the STUDENT ANSWER strictly based on the MODEL ANSWER.

Rules:
- Evaluate ONLY conceptual coverage.
- Do NOT check grammar, spelling, handwriting, or sentence structure.
- Do NOT add concepts not present in the model answer.
- Do NOT rewrite or correct the student's answer.
- List covered concepts and missing concepts clearly.
- Give a final conceptual coverage score (0–100).

Output Format (return ONLY valid JSON):
{
  "coveredConcepts": ["concept1", "concept2", ...],
  "missingConcepts": ["concept1", "concept2", ...],
  "irrelevantContent": ["content1", "content2", ...],
  "conceptCoverageScore": 85,
  "examinerRemark": "Brief 1-2 line remark about the answer"
}`;

export async function POST(request) {
  try {
    const body = await request.json();
    const { questionPaper, modelAnswer, studentAnswer } = body;

    if (!questionPaper || !modelAnswer || !studentAnswer) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    // Call the Flask backend for AI evaluation (now on port 5000)
    const backendResponse = await fetch("http://127.0.0.1:5000/evaluate-answer", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question_paper: questionPaper,
        model_answer: modelAnswer,
        student_answer: studentAnswer,
        prompt: EVALUATION_PROMPT,
      }),
    });

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      throw new Error(`Backend error: ${errorText}`);
    }

    const result = await backendResponse.json();

    // Parse and structure the response
    // The backend should return structured data matching our format
    return NextResponse.json({
      coveredConcepts: result.coveredConcepts || [],
      missingConcepts: result.missingConcepts || [],
      irrelevantContent: result.irrelevantContent || [],
      conceptCoverageScore: result.conceptCoverageScore || 0,
      examinerRemark: result.examinerRemark || "Evaluation completed.",
    });
  } catch (error) {
    console.error("Evaluation error:", error);
    return NextResponse.json(
      {
        error: "Evaluation failed",
        message: error.message || String(error),
      },
      { status: 500 },
    );
  }
}
