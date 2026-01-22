// Normalization Helper
function normalizeQuestionNumber(key) {
    if (!key) return "";
    const str = String(key).trim();
    const numMatch = str.match(/(\d+)/);
    if (!numMatch) return str;
    const num = numMatch[1];
    const isOr = /OR/i.test(str);
    return isOr ? `${num} OR` : num;
}

// Mock Data
const questions = [
    { question_number: "1", question_text: "Question 1 Text", is_or_question: false },
    { question_number: "4", question_text: "Question 4 Text", is_or_question: false },
    { question_number: "10", question_text: "Question 10 Text", is_or_question: false },
    { question_number: "10 OR", question_text: "Question 10 OR Text", is_or_question: true }
];

const studentAnswers = [
    { question_number: "Q1", answer_text: "Student Answer for Q1" },
    { question_number: "4", answer_text: "Student Answer for Q4" },
    { question_number: "Q10", answer_text: "Student Answer for Q10" },
    { question_number: "Q10_OR", answer_text: "Student Answer for Q10 OR" },
    { question_number: "Question 4", answer_text: "Student Answer for Question 4" }
];

const map = new Map();

// 1. Map Questions
questions.forEach((q) => {
    const originalNum = q.question_number || String(q.question_number);
    const normKey = normalizeQuestionNumber(originalNum);
    map.set(normKey, {
        question_number: originalNum,
        question: q.question_text || "",
        model_answer: null,
        student_answer: null
    });
});

console.log("Initial Map Keys:", Array.from(map.keys()));

// 3. Map Student Answers (NEW LOGIC)
studentAnswers.forEach(ans => {
    const rawNum = ans.question_number || String(ans.question_number);
    const normKey = normalizeQuestionNumber(rawNum);

    console.log(`Processing ${rawNum} (Norm: ${normKey})`);

    if (map.has(normKey)) {
        console.log(`  MATCH FOUND! Assigned to ${normKey}`);
        map.get(normKey).student_answer = ans.answer_text;
    } else {
        console.log(`  NO match. Created new ${normKey}`);
        map.set(normKey, {
            question_number: normKey,
            question: "",
            model_answer: null,
            student_answer: ans.answer_text
        });
    }
});

// Output Results
console.log("\nFinal Results:");
Array.from(map.values()).forEach(item => {
    console.log(`Q: ${item.question_number} | StudentAnswer: ${item.student_answer ? item.student_answer.substring(0, 20) + "..." : "NULL"}`);
});
