/**
 * Evaluation library for AI-powered answer evaluation
 */

/**
 * Extract text from PDF file using pdf-to-text API
 */
async function extractTextFromPDF(file) {
  const formData = new FormData();
  formData.append("pdf", file);

  const response = await fetch("/api/pdf-to-text", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error("Failed to extract text from PDF");
  }

  const data = await response.json();
  // Combine all pages text
  if (data.success && data.data) {
    return data.data.map((page) => page.text).join("\n\n");
  }
  throw new Error("Invalid PDF response");
}

/**
 * Extract text from image file using OCR API
 */
async function extractTextFromImage(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/ocr/student-answer", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Failed to extract text from image");
  }

  const data = await response.json();
  if (data.status === "success" && data.raw_text) {
    return data.raw_text;
  }
  throw new Error("Invalid OCR response");
}

/**
 * Extract text from text file
 */
async function extractTextFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

/**
 * Get text content from file (PDF, image, or text)
 */
async function getTextFromFile(file) {
  const fileType = file.type || "";
  const fileName = file.name || "";
  const lowerFileName = fileName.toLowerCase();

  // Check if it's a PDF
  if (fileType === "application/pdf" || lowerFileName.endsWith(".pdf")) {
    return await extractTextFromPDF(file);
  }

  // Check if it's an image
  if (
    fileType.startsWith("image/") ||
    lowerFileName.endsWith(".jpg") ||
    lowerFileName.endsWith(".jpeg") ||
    lowerFileName.endsWith(".png") ||
    lowerFileName.endsWith(".gif") ||
    lowerFileName.endsWith(".webp")
  ) {
    return await extractTextFromImage(file);
  }

  // Otherwise, treat as text file
  return await extractTextFromFile(file);
}

/**
 * Evaluate student answer against model answer using AI
 */
export async function evaluateAnswer({
  questionPaper,
  modelAnswer,
  studentAnswer,
  studentAnswerText,
}) {
  // Extract text from question paper and model answer
  // For student answer, use provided OCR text if available, otherwise extract
  const [questionText, modelText, studentText] = await Promise.all([
    getTextFromFile(questionPaper),
    getTextFromFile(modelAnswer),
    studentAnswerText || getTextFromFile(studentAnswer),
  ]);

  // Call the evaluation API
  const response = await fetch("/api/evaluate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      questionPaper: questionText,
      modelAnswer: modelText,
      studentAnswer: studentText,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Evaluation failed");
  }

  return await response.json();
}
