/**
 * Question Mapper Utility
 * 
 * Maps Questions, Model Answers, and Student Answers using question_number as the common key
 */

/**
 * Maps questions, model answers, and student answers into a unified structure
 * 
 * @param {Array} questions - Extracted questions from OCR
 * @param {string} modelAnswerText - Model answer text (manual input)
 * @param {Array} studentAnswers - Extracted student answers from OCR
 * @returns {Array} Mapped array with question_number as key
 */

/**
 * Normalizes question numbers to a standard format for comparison
 * e.g. "Q1" -> "1"
 * "Question 10" -> "10"
 * "Q10_OR" -> "10 OR"
 * "10 OR" -> "10 OR"
 */
function normalizeQuestionNumber(key) {
  if (!key) return "";
  const str = String(key).trim();

  // Extract numbers
  const numMatch = str.match(/(\d+)/);
  if (!numMatch) return str; // Validation fallback

  const num = numMatch[1];

  // Check for OR
  const isOr = /OR/i.test(str);

  return isOr ? `${num} OR` : num;
}

export function mapQuestionsWithAnswers(questions, modelAnswerText, studentAnswers, modelAnswerExtracted = null) {
  const map = new Map();
  // We'll use the normalized key as the primary map key locally, 
  // but keep the original object structure.

  // 1. Map Questions
  if (questions && Array.isArray(questions)) {
    questions.forEach((q) => {
      const originalNum = q.question_number || String(q.question_number);
      const normKey = normalizeQuestionNumber(originalNum);

      map.set(normKey, {
        question_number: isNaN(Number(originalNum)) && !/OR/i.test(originalNum) ? normKey : originalNum, // keep original usage if possible, else norm
        question: q.question_text || "",
        model_answer: null, // Will be set to "Not found" in UI if null
        student_answer: null, // Will be set to "Not found" in UI if null
        is_or_question: /OR/i.test(normKey)
      });
    });
  }

  // 2. Map Model Answers - Process JSON/text input FIRST (has priority), then PDF
  let hasJsonObject = false;
  
  // First: Process JSON/text input
  if (modelAnswerText && typeof modelAnswerText === "string") {
    let trimmed = modelAnswerText.trim();
    let jsonData = null;

    // JSON Strategy
    try {
      jsonData = JSON.parse(trimmed);
    } catch (e) {
      // Try fixing common JSON issues (newlines)
      if (trimmed.startsWith("{")) {
        try {
          const sanitized = trimmed
            .replace(/\\n/g, "___NEWLINE___")
            .replace(/\n/g, "\\n")
            .replace(/___NEWLINE___/g, "\\n");

          // Fix unquoted keys if necessary (simple heuristic)
          const fixedJson = sanitized
            .replace(/([{,]\s*)([A-Za-z0-9_]+)\s*:/g, '$1"$2":')
            .replace(/,\s*}/g, '}')
            .replace(/,\s*]/g, ']');

          jsonData = JSON.parse(fixedJson);
        } catch (e2) { }
      }
    }

    if (jsonData && typeof jsonData === "object" && !Array.isArray(jsonData)) {
      // JSON Object format: Clear ALL model answers first, then set only JSON ones
      // This ensures JSON REPLACES everything (not supplements)
      hasJsonObject = true;
      map.forEach((value, key) => {
        value.model_answer = null; // Clear all first
      });
      
      // Now set only JSON answers
      Object.keys(jsonData).forEach(key => {
        const normKey = normalizeQuestionNumber(key);
        // STRICT: Only map to existing questions - don't create new entries
        if (map.has(normKey)) {
          const answerText = String(jsonData[key]).trim();
          if (answerText) {
            map.get(normKey).model_answer = answerText;
          }
        }
        // If question doesn't exist, skip it (don't create new entry)
      });
    } else {
      // Regex Strategy - For text format, supplement (don't clear)
      const splitPattern = /(?:["'\s]|^)(?:Q|Question|Q\.)\s*(\d+(?:(?:\s*|_)OR)?)\s*(?:["':\.)]|$)/gi;
      const matches = [...trimmed.matchAll(splitPattern)];

      matches.forEach((m, i) => {
        const labelRaw = m[1]; // e.g. "1", "10_OR"
        const normKey = normalizeQuestionNumber(labelRaw);

        const start = m.index + m[0].length;
        const end = matches[i + 1] ? matches[i + 1].index : trimmed.length;
        let content = trimmed.substring(start, end).trim();

        // Cleanup trailing commas/quotes from bad JSON copy
        content = content.replace(/,\s*$/, "").replace(/"\s*$/, "");

        // STRICT: Only map to existing questions - don't create new entries
        if (map.has(normKey) && content) {
          map.get(normKey).model_answer = content;
        }
        // If question doesn't exist, skip it (don't create new entry)
      });
    }
  }
  
  // Second: Map from PDF extraction (only if JSON object was NOT provided)
  // If JSON object was provided, PDF answers are ignored (JSON has priority)
  if (!hasJsonObject && modelAnswerExtracted && Array.isArray(modelAnswerExtracted) && modelAnswerExtracted.length > 0) {
    // Use structured answers from PDF extraction
    modelAnswerExtracted.forEach((item) => {
      const rawNum = item.question_number || String(item.question_number);
      const normKey = normalizeQuestionNumber(rawNum);
      const answerText = item.answer_text || item.answer || "";

      // STRICT: Only map to existing questions
      if (map.has(normKey) && answerText) {
        map.get(normKey).model_answer = String(answerText).trim();
      }
    });
  }

  // 3. Map Student Answers - ONLY to existing questions (strict mapping)
  if (studentAnswers && Array.isArray(studentAnswers)) {
    studentAnswers.forEach(ans => {
      const rawNum = ans.question_number || String(ans.question_number);
      const normKey = normalizeQuestionNumber(rawNum);
      const answerText = ans.answer_text || ans.student_answer || "";

      // STRICT: Only map to existing questions - don't create new entries
      if (map.has(normKey) && answerText) {
        map.get(normKey).student_answer = answerText;
      }
      // If question doesn't exist, skip it (don't create new entry)
    });
  }

  // 4. Return sorted array
  return Array.from(map.values()).sort((a, b) => {
    // Sort by number, then by OR
    const numA = parseInt(a.question_number.replace(/\D/g, '')) || 0;
    const numB = parseInt(b.question_number.replace(/\D/g, '')) || 0;
    if (numA !== numB) return numA - numB;

    const orA = /OR/i.test(a.question_number);
    const orB = /OR/i.test(b.question_number);
    if (orA === orB) return 0;
    return orA ? 1 : -1;
  });
}


/**
 * Formats mapped data for evaluation API
 * 
 * @param {Array} mappedData - Output from mapQuestionsWithAnswers
 * @returns {Object} Formatted data for /api/evaluate-answer
 */
export function formatForEvaluation(mappedData) {
  // Combine all questions, model answers, and student answers
  const questions = mappedData
    .map((item) => `Q${item.question_number}: ${item.question}`)
    .join("\n\n");

  const modelAnswers = mappedData
    .map((item) =>
      item.model_answer
        ? `Q${item.question_number}: ${item.model_answer}`
        : null
    )
    .filter(Boolean)
    .join("\n\n");

  const studentAnswers = mappedData
    .map((item) =>
      item.student_answer
        ? `Q${item.question_number}: ${item.student_answer}`
        : null
    )
    .filter(Boolean)
    .join("\n\n");

  return {
    questionPaper: questions,
    modelAnswer: modelAnswers,
    studentAnswer: studentAnswers,
  };
}
