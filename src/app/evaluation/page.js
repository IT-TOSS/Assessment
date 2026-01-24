"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { StepIndicator } from "../components/evaluation/StepIndicator";
import { StepCard } from "../components/evaluation/StepCard";
import { FileUpload } from "../components/evaluation/FileUpload";
import { EvaluationResults } from "../components/evaluation/EvaluationResults";
import { QuestionsList } from "../components/evaluation/QuestionCard";
import { AnswersList } from "../components/evaluation/AnswerCard";
import { MappedQuestionsList } from "../components/evaluation/MappedQuestionCard";
import { EditableMappedQuestionsList } from "../components/evaluation/EditableMappedQuestionCard";
import { EvaluationResultsList } from "../components/evaluation/EvaluationResultCard";
import { useToast } from "../components/evaluation/Toast";
import { extractTextFromPDF } from "../lib/ocr.js"; // Old sync API (deprecated)
import { extractTextFromPDFAsync } from "../lib/ocrJobClient"; // New async job API
import { mapQuestionsWithAnswers, formatForEvaluation } from "../lib/questionMapper";
import { downloadExcelReport } from "../lib/exportUtils";
import { extractAnswersWithWebSocket } from "../lib/websocketClient";
import { Loader2, ArrowRight, ArrowLeft, FileSpreadsheet } from "lucide-react";

export default function EvaluationPage() {
  // Step management
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState([]);

  // Step data (persists across step changes)
  const [stepData, setStepData] = useState({
    questionFile: null,
    questionText: null,
    extractedQuestions: null, // Extracted structured questions
    modelAnswer: "",
    modelAnswerText: null, // Raw OCR text from model answer PDF
    modelAnswerExtracted: null, // Extracted structured answers from model answer PDF
    modelAnswerRawResponse: null, // Raw API response from extract-answers
    studentAnswerFile: null,
    studentAnswerText: null,
    extractedAnswers: null, // Extracted structured answers
    mappedData: null, // Mapped questions with answers
    editedMappedData: null, // Edited version of mapped data
    selectedIndices: new Set(), // Selected question indices for evaluation
    modelAnswerFile: null, // File for model answer PDF
    modelAnswerMode: "json", // 'json' or 'pdf'
  });

  // Loading states
  const [isExtractingQuestion, setIsExtractingQuestion] = useState(false);
  const [isExtractingQuestions, setIsExtractingQuestions] = useState(false);
  const [isExtractingStudent, setIsExtractingStudent] = useState(false);
  const [isExtractingModel, setIsExtractingModel] = useState(false);
  const [isExtractingModelAnswers, setIsExtractingModelAnswers] = useState(false);
  const [isExtractingAnswers, setIsExtractingAnswers] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);

  // Error states
  const [questionError, setQuestionError] = useState(null);
  const [studentError, setStudentError] = useState(null);
  const [modelError, setModelError] = useState(null);
  const [evaluationError, setEvaluationError] = useState(null);

  // Results
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [evaluationResults, setEvaluationResults] = useState([]); // Multiple question results

  const { showToast } = useToast();

  // Ref to prevent multiple simultaneous saves
  const isSavingModelAnswer = useRef(false);
  // Ref to prevent multiple simultaneous extractions
  const isExtractingModelAnswer = useRef(false);
  // Ref to prevent multiple simultaneous student answer extractions
  const isExtractingStudentAnswer = useRef(false);
  // Ref to prevent multiple simultaneous question extractions
  const isExtractingQuestionRef = useRef(false);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("evaluationStepData");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setStepData({
          ...parsed,
          // Ensure arrays are arrays, not undefined
          extractedQuestions: parsed.extractedQuestions || null,
          extractedAnswers: parsed.extractedAnswers || null,
          modelAnswerExtracted: parsed.modelAnswerExtracted || null,
          modelAnswerRawResponse: parsed.modelAnswerRawResponse || null,
          mappedData: parsed.mappedData || null,
          selectedIndices: parsed.selectedIndices
            ? new Set(parsed.selectedIndices)
            : new Set(),
        });
        // Restore completed steps based on data
        const completed = [];
        if (parsed.extractedQuestions?.length > 0) completed.push(1);
        if (parsed.modelAnswer) completed.push(2);
        if (parsed.extractedAnswers?.length > 0) completed.push(3);
        if (parsed.mappedData?.length > 0) completed.push(4);
        setCompletedSteps(completed);
      } catch (e) {
        console.error("Failed to load saved data:", e);
      }
    }
  }, []);

  // Initialize mapped data when entering Step 4 or when data changes
  useEffect(() => {
    if (
      currentStep === 4 &&
      stepData.extractedQuestions &&
      stepData.extractedQuestions.length > 0
    ) {
      // Use BOTH modelAnswerExtracted (PDF) AND modelAnswer (JSON/text) - both will be mapped
      const hasStructuredModelAnswers = stepData.modelAnswerExtracted && Array.isArray(stepData.modelAnswerExtracted) && stepData.modelAnswerExtracted.length > 0;
      const hasTextModelAnswer = stepData.modelAnswer && stepData.modelAnswer.trim().length > 0;
      
      // Always pass modelAnswer (can be empty string) - mapping function will process both PDF and JSON
      const modelAnswerData = stepData.modelAnswer || "";
      
      console.log("🔄 Mapping questions with answers...");
      console.log("📊 Questions:", stepData.extractedQuestions.length);
      console.log("📊 Model Answer Sources:");
      console.log("   - PDF Extracted:", hasStructuredModelAnswers ? stepData.modelAnswerExtracted.length + " answers" : "None");
      console.log("   - JSON/Text:", hasTextModelAnswer ? "Provided" : "None");
      console.log("📊 Student Answers:", stepData.extractedAnswers ? stepData.extractedAnswers.length + " answers" : "N/A");
      
      const mapped = mapQuestionsWithAnswers(
        stepData.extractedQuestions,
        modelAnswerData,
        stepData.extractedAnswers,
        stepData.modelAnswerExtracted // Pass structured answers from PDF
      );
      
      console.log("✅ Mapped data:", mapped.length, "items");
      console.log("📋 Mapped items preview:", mapped.slice(0, 3).map(m => ({
        q: m.question_number,
        hasQuestion: !!m.question,
        hasModel: !!m.model_answer,
        hasStudent: !!m.student_answer
      })));
      
      setStepData((prev) => ({ ...prev, mappedData: mapped }));
    }
  }, [currentStep, stepData.extractedQuestions, stepData.extractedAnswers, stepData.modelAnswer, stepData.modelAnswerExtracted]);

  // Save to localStorage whenever stepData changes (excluding Set objects)
  useEffect(() => {
    const dataToSave = {
      ...stepData,
      selectedIndices: Array.from(stepData.selectedIndices),
    };
    localStorage.setItem("evaluationStepData", JSON.stringify(dataToSave));
  }, [stepData]);

  // Handle step navigation
  const handleStepClick = useCallback((stepId) => {
    setCurrentStep(stepId);
    // Reset save flag when changing steps
    isSavingModelAnswer.current = false;
  }, []);

  // Reset flags when step changes
  useEffect(() => {
    isSavingModelAnswer.current = false;
    isExtractingModelAnswer.current = false;
    isExtractingStudentAnswer.current = false;
  }, [currentStep]);

  const goToNextStep = useCallback(() => {
    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
    }
  }, [currentStep]);

  const goToPreviousStep = useCallback(() => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  }, [currentStep]);

  // STEP 1: Extract Question (OCR)
  const handleQuestionFileChange = useCallback((file) => {
    setStepData((prev) => ({
      ...prev,
      questionFile: file,
      questionText: null,
      extractedQuestions: null,
    }));
    setQuestionError(null);
  }, []);

  const handleExtractQuestion = useCallback(async () => {
    // Prevent multiple simultaneous extractions
    if (isExtractingQuestionRef.current) {
      console.log("⚠️ Question extraction already in progress, ignoring duplicate call");
      return;
    }

    if (!stepData.questionFile) {
      setQuestionError("Please select a file first");
      return;
    }

    isExtractingQuestionRef.current = true;
    setIsExtractingQuestion(true);
    setIsExtractingQuestions(false);
    setQuestionError(null);

    try {
      // Step 1: Extract OCR text using HTTP (disable WebSocket to prevent multiple API calls)
      // Use NEW async job API (no timeout issues)
      console.log("🚀 Starting OCR job for questions...");
      const ocrResponse = await extractTextFromPDFAsync(stepData.questionFile, {
        onProgress: (update) => {
          console.log("📊 OCR Progress:", update.progress + "% - " + update.message);
          showToast(`OCR: ${update.progress}% - ${update.message}`, "info");
        },
        onError: (error) => {
          console.error("❌ OCR Error:", error);
          showToast(error.message || "OCR extraction failed", "error");
        },
        interval: 2000, // Poll every 2 seconds
      });
      if (ocrResponse.status === "success" && ocrResponse.raw_text) {
        setStepData((prev) => ({
          ...prev,
          questionText: ocrResponse.raw_text,
          mappedData: null, // Reset mapped data when new question is extracted
        }));

        // Step 2: Extract questions from OCR text
        setIsExtractingQuestions(true);
        try {
          const extractResponse = await fetch("/api/extract-questions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              text: ocrResponse.raw_text,
            }),
          });

          if (!extractResponse.ok) {
            throw new Error("Failed to extract questions");
          }

          const extractData = await extractResponse.json();

          // Normalize questions from API:
          // - Old format: { questions: [ { question_number, type, question_text, ... } ] }
          // - New format (your JSON): { Q1: { question: "..." }, "Q10 Or": { question: "..." }, ... }
          let questions = [];

          if (Array.isArray(extractData.questions)) {
            questions = extractData.questions;
          } else if (
            extractData.questions &&
            typeof extractData.questions === "object"
          ) {
            // Object under 'questions' key
            questions = Object.entries(extractData.questions).map(
              ([key, value]) => {
                const qText =
                  typeof value === "string" ? value : value.question || "";
                // Preserve OR in question_number (e.g., "11 OR" instead of just "11")
                const hasOR = /OR/i.test(key);
                const numMatch = key.match(/\d+/);
                const baseNum = numMatch ? numMatch[0] : key;
                const qNum = hasOR ? `${baseNum} OR` : baseNum;
                return {
                  question_number: qNum,
                  type: hasOR ? "OR Question" : "Question",
                  question_text: qText.trim(),
                  sub_questions: [],
                  is_or_question: hasOR,
                };
              }
            );
          } else if (
            extractData &&
            typeof extractData === "object" &&
            !Array.isArray(extractData)
          ) {
            // Top-level object like: { Q1: { question: "..." }, "Q10 Or": { question: "..." }, ... }
            questions = Object.entries(extractData).map(([key, value]) => {
              const qText =
                typeof value === "string" ? value : value.question || "";
              // Preserve OR in question_number (e.g., "11 OR" instead of just "11")
              const hasOR = /OR/i.test(key);
              const numMatch = key.match(/\d+/);
              const baseNum = numMatch ? numMatch[0] : key;
              const qNum = hasOR ? `${baseNum} OR` : baseNum;
              return {
                question_number: qNum,
                type: hasOR ? "OR Question" : "Question",
                question_text: qText.trim(),
                sub_questions: [],
                is_or_question: hasOR,
              };
            });
          }

          setStepData((prev) => ({
            ...prev,
            extractedQuestions: questions,
            mappedData: null, // Reset mapped data when new questions are extracted
          }));

          setCompletedSteps((prev) => {
            if (!prev.includes(1)) return [...prev, 1];
            return prev;
          });

          if (questions.length > 0) {
            showToast(
              `Extracted ${questions.length} question(s) successfully!`,
              "success",
            );
          } else {
            showToast(
              "OCR text extracted, but no questions found.",
              "error",
            );
          }
        } catch (extractErr) {
          console.error("Question extraction error:", extractErr);
          showToast("Failed to extract questions from text", "error");
        } finally {
          setIsExtractingQuestions(false);
        }
      } else {
        throw new Error(ocrResponse.message || "OCR extraction failed");
      }
    } catch (err) {
      const errorMsg = err.message || "Failed to extract question text";
      setQuestionError(errorMsg);
      showToast(errorMsg, "error");
    } finally {
      setIsExtractingQuestion(false);
      isExtractingQuestionRef.current = false; // Reset extraction flag
    }
  }, [stepData.questionFile, showToast]);

  // STEP 2: Model Answer (Text Input or PDF)

  const handleModelModeChange = useCallback((mode) => {
    setStepData((prev) => ({ ...prev, modelAnswerMode: mode }));
    setModelError(null);
  }, []);

  const handleModelAnswerFileChange = useCallback((file) => {
    setStepData((prev) => ({
      ...prev,
      modelAnswerFile: file,
      // If switching to file, maybe we don't clear text immediately? 
      // But we should reset mappedData if they extract.
    }));
    setModelError(null);
  }, []);

  const handleExtractModelAnswer = useCallback(async () => {
    // Prevent multiple simultaneous extractions
    if (isExtractingModelAnswer.current) {
      console.log("⚠️ Extraction already in progress, ignoring duplicate call");
      return;
    }

    if (!stepData.modelAnswerFile) {
      setModelError("Please select a file first");
      return;
    }

    isExtractingModelAnswer.current = true;
    setIsExtractingModel(true);
    setIsExtractingModelAnswers(false);
    setModelError(null);

    try {
      // Step 1: Extract OCR text from PDF using HTTP (disable WebSocket to prevent multiple calls)
      console.log("🔄 Step 1: Starting OCR extraction...");
      // Use NEW async job API (no timeout issues)
      console.log("🚀 Starting OCR job for model answer...");
      const ocrResponse = await extractTextFromPDFAsync(stepData.modelAnswerFile, {
        onProgress: (update) => {
          console.log("📊 OCR Progress:", update.progress + "% - " + update.message);
          showToast(`OCR: ${update.progress}% - ${update.message}`, "info");
        },
        onError: (error) => {
          console.error("❌ OCR Error:", error);
          showToast(error.message || "OCR extraction failed", "error");
        },
        interval: 2000, // Poll every 2 seconds
      });
      
      if (ocrResponse.status === "success" && ocrResponse.raw_text) {
        console.log("✅ OCR Text extracted, length:", ocrResponse.raw_text.length);
        console.log("📝 OCR Text preview (first 500 chars):", ocrResponse.raw_text.substring(0, 500));
        
        // Preserve existing JSON/text input if user provided both
        setStepData((prev) => ({
          ...prev,
          modelAnswerText: ocrResponse.raw_text,
          // Only update modelAnswer if it's empty (preserve user's JSON input)
          modelAnswer: prev.modelAnswer && prev.modelAnswer.trim() ? prev.modelAnswer : ocrResponse.raw_text,
          mappedData: null, // Reset mapped data
        }));
        
        showToast("OCR text extracted! Calling extract-answers API...", "success");

        // Step 2: Call extract-answers API using HTTP (WebSocket disabled by default)
        setIsExtractingModelAnswers(true);
        try {
          console.log("🔄 Step 2: Calling extract-answers API...");
          console.log("📤 Sending text length:", ocrResponse.raw_text.length);
          console.log("🌐 API URL: http://192.168.1.5:5003/api/extract-answers");
          
          const extractData = await extractAnswersWithWebSocket(ocrResponse.raw_text, {
            wsUrl: process.env.NEXT_PUBLIC_API_BASE_URL?.replace('http', 'ws') + '/ws/extract-answers' || 'ws://192.168.1.5:5003/ws/extract-answers',
            httpUrl: '/api/extract-answers', // This calls Next.js API route which forwards to 192.168.1.5:5003/api/extract-answers
            useWebSocket: false, // Disable WebSocket to prevent multiple API calls, use HTTP directly
            onProgress: (progress) => {
              console.log("📊 Progress update:", progress);
              if (progress.message) {
                showToast(progress.message, "info");
              }
            },
            onError: (error) => {
              console.error("❌ Extract answers error:", error);
              setModelError(error.message || "Failed to extract answers");
            },
            onSuccess: (data) => {
              console.log("✅ Extract answers success:", data);
            }
          });

          console.log("📊 Extract Answers API Full Response:", JSON.stringify(extractData, null, 2));
          console.log("📊 Response type:", typeof extractData);
          console.log("📊 Is array?", Array.isArray(extractData));
          console.log("📊 Has answers key?", extractData?.answers !== undefined);

          // Handle different response formats
          let answers = [];
          let rawResponse = extractData; // Store raw response for display
          
          if (Array.isArray(extractData)) {
            // If response is directly an array
            answers = extractData;
          } else if (extractData.answers && Array.isArray(extractData.answers)) {
            // If response has answers array
            answers = extractData.answers;
          } else if (extractData.data && Array.isArray(extractData.data)) {
            // If response has data array
            answers = extractData.data;
          } else if (typeof extractData === 'object' && extractData !== null) {
            // Transform object with Qx keys to array format
            answers = Object.entries(extractData).map(([key, value]) => {
              let questionNumber = key.replace(/^Q/i, '').trim();
              let answerText = '';
              if (typeof value === 'object' && value !== null) {
                if (value.answer !== undefined) {
                  answerText = Array.isArray(value.answer) ? value.answer.join('\n') : String(value.answer);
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
          } else {
            console.warn("⚠️ Unexpected response format:", extractData);
            answers = [];
          }

          console.log("✅ Processed answers count:", answers.length);
          console.log("✅ Processed answers:", JSON.stringify(answers, null, 2));

          // Save extracted answers in JSON format
          setStepData((prev) => ({
            ...prev,
            modelAnswerExtracted: answers, // JSON format: [{question_number: "1", answer_text: "..."}, ...]
            modelAnswerRawResponse: rawResponse, // Store raw response from API
            mappedData: null, // Reset mapped data when new answers are extracted
          }));

          if (answers.length > 0) {
            console.log("✅ Model answers saved in JSON format:", answers.length, "answers");
            showToast(
              `Successfully extracted ${answers.length} answer(s) from model answer PDF! Click "Save & Next" to continue.`,
              "success",
            );
            // Mark step as ready (user can click Save & Next)
            setCompletedSteps((prev) => {
              if (!prev.includes(2)) return [...prev, 2];
              return prev;
            });
          } else {
            showToast(
              "OCR text extracted, but no answers found in response.",
              "warning",
            );
          }
        } catch (extractErr) {
          console.error("❌ Answer extraction error:", extractErr);
          console.error("❌ Error details:", {
            message: extractErr.message,
            stack: extractErr.stack,
            name: extractErr.name,
          });
          const errorMsg = extractErr.message || "Failed to extract answers from text";
          setModelError(errorMsg);
          showToast(`OCR successful, but ${errorMsg}`, "error");
        } finally {
          setIsExtractingModelAnswers(false);
        }
      } else {
        throw new Error(ocrResponse.message || "OCR extraction failed");
      }
    } catch (err) {
      const errorMsg = err.message || "Failed to extract model answer";
      setModelError(errorMsg);
      showToast(errorMsg, "error");
    } finally {
      setIsExtractingModel(false);
      isExtractingModelAnswer.current = false; // Reset extraction flag
    }
  }, [stepData.modelAnswerFile, showToast]);

  const handleModelAnswerChange = useCallback((e) => {
    const text = e.target.value;
    setStepData((prev) => ({ ...prev, modelAnswer: text, mappedData: null })); // Reset mapped data on edit
  }, []);

  const handleSaveModelAnswer = useCallback(() => {
    // Prevent multiple simultaneous calls
    if (isSavingModelAnswer.current) {
      console.log("⚠️ Save already in progress, ignoring duplicate call");
      return;
    }

    // Check if JSON mode and has text, OR PDF mode and has extracted answers
    if (stepData.modelAnswerMode === "json") {
      if (!stepData.modelAnswer.trim()) {
        showToast("Please enter a model answer", "error");
        return;
      }
      
      isSavingModelAnswer.current = true;
      console.log("💾 Saving model answer (JSON mode)...");
      
      setCompletedSteps((prev) => {
        if (!prev.includes(2)) return [...prev, 2];
        return prev;
      });
      showToast("Model answer saved!", "success");
      
      // Use setTimeout to ensure state updates complete before navigation
      setTimeout(() => {
        isSavingModelAnswer.current = false;
        goToNextStep();
      }, 100);
    } else {
      // PDF mode - check if answers are extracted
      if (!stepData.modelAnswerExtracted || !Array.isArray(stepData.modelAnswerExtracted) || stepData.modelAnswerExtracted.length === 0) {
        showToast("Please extract answers from PDF first", "error");
        return;
      }
      
      isSavingModelAnswer.current = true;
      console.log("💾 Saving model answer (PDF mode)...");
      console.log("📦 Saved answers (JSON format):", stepData.modelAnswerExtracted);
      
      setCompletedSteps((prev) => {
        if (!prev.includes(2)) return [...prev, 2];
        return prev;
      });
      showToast("Model answer saved! Moving to next step...", "success");
      
      // Use setTimeout to ensure state updates complete before navigation
      setTimeout(() => {
        isSavingModelAnswer.current = false;
        goToNextStep();
      }, 100);
    }
  }, [stepData.modelAnswer, stepData.modelAnswerMode, stepData.modelAnswerExtracted, showToast, goToNextStep]);

  // STEP 3: Extract Student Answer (OCR)
  const handleStudentAnswerFileChange = useCallback((file) => {
    setStepData((prev) => ({
      ...prev,
      studentAnswerFile: file,
      studentAnswerText: null,
      extractedAnswers: null,
    }));
    setStudentError(null);
  }, []);

  const handleExtractStudentAnswer = useCallback(async () => {
    // Prevent multiple simultaneous extractions
    if (isExtractingStudentAnswer.current) {
      console.log("⚠️ Student answer extraction already in progress, ignoring duplicate call");
      return;
    }

    if (!stepData.studentAnswerFile) {
      setStudentError("Please select a file first");
      return;
    }

    isExtractingStudentAnswer.current = true;
    setIsExtractingStudent(true);
    setIsExtractingAnswers(false);
    setStudentError(null);

    try {
      // Step 1: Extract OCR text using NEW async job API (no timeout issues)
      console.log("🚀 Starting OCR job for student answer...");
      const ocrResponse = await extractTextFromPDFAsync(stepData.studentAnswerFile, {
        onProgress: (update) => {
          console.log("📊 OCR Progress:", update.progress + "% - " + update.message);
          showToast(`OCR: ${update.progress}% - ${update.message}`, "info");
        },
        onError: (error) => {
          console.error("❌ OCR Error:", error);
          showToast(error.message || "OCR extraction failed", "error");
        },
        interval: 2000, // Poll every 2 seconds
      });
      if (ocrResponse.status === "success" && ocrResponse.raw_text) {
        setStepData((prev) => ({
          ...prev,
          studentAnswerText: ocrResponse.raw_text,
          mappedData: null, // Reset mapped data when new answer is extracted
        }));

        // Step 2: Extract answers from OCR text using DIRECT HTTP (no WebSocket, no fallback to prevent OCR retry)
        setIsExtractingAnswers(true);
        try {
          // Use direct HTTP fetch instead of extractAnswersWithWebSocket to prevent any retry/fallback logic
          console.log("🔄 Step 2: Calling extract-answers API directly via HTTP...");
          console.log("📤 Sending OCR text length:", ocrResponse.raw_text.length);
          
          const extractResponse = await fetch('/api/extract-answers', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ text: ocrResponse.raw_text }),
          });

          if (!extractResponse.ok) {
            const errorText = await extractResponse.text();
            throw new Error(`Extract answers API returned ${extractResponse.status}: ${errorText}`);
          }

          const extractData = await extractResponse.json();
          console.log("📊 Extract Answers API Response (Frontend):", JSON.stringify(extractData, null, 2));

          // Handle different response formats
          let answers = [];
          if (Array.isArray(extractData)) {
            // If response is directly an array
            answers = extractData;
          } else if (extractData.answers && Array.isArray(extractData.answers)) {
            // If response has answers array
            answers = extractData.answers;
          } else if (extractData.data && Array.isArray(extractData.data)) {
            // If response has data array
            answers = extractData.data;
          } else {
            console.warn("⚠️ Unexpected response format:", extractData);
            answers = [];
          }

          console.log("✅ Processed answers:", answers.length, answers);

          setStepData((prev) => ({
            ...prev,
            extractedAnswers: answers,
            mappedData: null, // Reset mapped data when new answers are extracted
          }));

          setCompletedSteps((prev) => {
            if (!prev.includes(3)) return [...prev, 3];
            return prev;
          });

          if (answers.length > 0) {
            showToast(
              `Extracted ${answers.length} answer(s) successfully!`,
              "success",
            );
            // Mark step as completed
            setCompletedSteps((prev) => {
              if (!prev.includes(3)) return [...prev, 3];
              return prev;
            });
          } else {
            showToast(
              "OCR text extracted, but no answers found.",
              "error",
            );
          }
        } catch (extractErr) {
          console.error("❌ Answer extraction error:", extractErr);
          console.error("❌ Error details:", {
            message: extractErr.message,
            stack: extractErr.stack,
            name: extractErr.name,
          });
          const errorMsg = extractErr.message || "Failed to extract answers from text";
          setStudentError(errorMsg);
          showToast(errorMsg, "error");
        } finally {
          setIsExtractingAnswers(false);
        }
      } else {
        throw new Error(ocrResponse.message || "OCR extraction failed");
      }
    } catch (err) {
      const errorMsg = err.message || "Failed to extract student answer text";
      setStudentError(errorMsg);
      showToast(errorMsg, "error");
    } finally {
      setIsExtractingStudent(false);
      isExtractingStudentAnswer.current = false; // Reset extraction flag
    }
  }, [stepData.studentAnswerFile, showToast]);

  // Handle selection in Step 4
  const handleSelectQuestion = useCallback((index, isSelected) => {
    setStepData((prev) => {
      const newSelected = new Set(prev.selectedIndices);
      if (isSelected) {
        newSelected.add(index);
      } else {
        newSelected.delete(index);
      }
      return { ...prev, selectedIndices: newSelected };
    });
  }, []);

  // Handle edit in Step 4
  const handleEditQuestion = useCallback((index, editedData) => {
    setStepData((prev) => {
      const newMappedData = [...(prev.mappedData || [])];
      if (newMappedData[index]) {
        newMappedData[index] = {
          ...newMappedData[index],
          question: editedData.question,
          model_answer: editedData.model_answer,
          student_answer: editedData.student_answer,
        };
      }
      return { ...prev, mappedData: newMappedData };
    });
  }, []);

  // STEP 5: Evaluate Selected Answers
  const handleEvaluate = useCallback(async () => {
    // Check if we have mapped data
    if (!stepData.mappedData || stepData.mappedData.length === 0) {
      setEvaluationError("Please complete previous steps first");
      return;
    }

    // Check if any questions are selected
    if (stepData.selectedIndices.size === 0) {
      setEvaluationError("Please select at least one question to evaluate");
      return;
    }

    setIsEvaluating(true);
    setEvaluationError(null);
    setEvaluationResults([]);

    try {
      // Get selected questions
      const selectedQuestions = Array.from(stepData.selectedIndices)
        .map((idx) => stepData.mappedData[idx])
        .filter(Boolean);

      // Evaluate each selected question
      const evaluationPromises = selectedQuestions.map(async (item) => {
        try {
          const response = await fetch("/api/evaluate-answer", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              question: item.question || "",
              model_answer: item.model_answer || "",
              student_answer: item.student_answer || "",
            }),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || "Evaluation failed");
          }

          const result = await response.json();
          console.log("📊 Evaluation Result for Question", item.question_number, ":", JSON.stringify(result, null, 2));
          console.log("🔍 Question", item.question_number, "- raw_response check:", result.raw_response ? "✅ EXISTS" : "❌ MISSING");
          if (result.raw_response) {
            console.log("🔍 Question", item.question_number, "- raw_response keys:", Object.keys(result.raw_response));
            console.log("🔍 Question", item.question_number, "- layer_1_details:", result.raw_response.layer_1_details ? "✅" : "❌");
            console.log("🔍 Question", item.question_number, "- layer_2_details:", result.raw_response.layer_2_details ? "✅" : "❌");
            console.log("🔍 Question", item.question_number, "- layer_3_details:", result.raw_response.layer_3_details ? "✅" : "❌");
            console.log("🔍 Question", item.question_number, "- final_score:", result.raw_response.final_score !== undefined ? `✅ (${result.raw_response.final_score})` : "❌");
            console.log("🔍 Question", item.question_number, "- feedback:", result.raw_response.feedback ? "✅" : "❌");
          }
          return {
            ...result,
            question_number: item.question_number,
            question: item.question,
            model_answer: item.model_answer,
            student_answer: item.student_answer,
          };
        } catch (err) {
          console.error(`Error evaluating question ${item.question_number}:`, err);
          return {
            question_number: item.question_number,
            question: item.question,
            model_answer: item.model_answer,
            student_answer: item.student_answer,
            concepts_expected: [],
            concepts_covered: [],
            concepts_missing: [],
            score: { obtained: 0, total: 0, percentage: 0 },
            remarks: `Evaluation failed: ${err.message}`,
          };
        }
      });

      const results = await Promise.all(evaluationPromises);
      setEvaluationResults(results);
      // Mark both Step 4 (Review & Select) and Step 5 (Results) as completed
      setCompletedSteps((prev) => {
        const next = new Set(prev);
        next.add(4);
        next.add(5);
        return Array.from(next);
      });
      showToast(
        `Successfully evaluated ${results.length} question(s)!`,
        "success"
      );
    } catch (err) {
      const errorMsg = err.message || "Evaluation failed. Please try again.";
      setEvaluationError(errorMsg);
      showToast(errorMsg, "error");
    } finally {
      setIsEvaluating(false);
    }
  }, [stepData, showToast]);

  // Render Step Content
  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <StepCard
            title="Step 1: Question"
            footer={
              <div className="w-full flex items-center justify-between gap-2">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleExtractQuestion}
                  disabled={!stepData.questionFile || isExtractingQuestion || isExtractingQuestionRef.current}
                  className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {(isExtractingQuestion || isExtractingQuestionRef.current) ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Extracting...
                    </>
                  ) : (
                    "Extract Question (OCR)"
                  )}
                </motion.button>
                {stepData.extractedQuestions &&
                  stepData.extractedQuestions.length > 0 && (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={goToNextStep}
                      className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
                    >
                      Save & Next
                      <ArrowRight className="w-3.5 h-3.5" />
                    </motion.button>
                  )}
              </div>
            }
          >
            <div className="space-y-3">
              <FileUpload
                label="Upload Question Paper (PDF or Image)"
                accept=".pdf,.txt,.jpg,.jpeg,.png,.gif,.webp"
                file={stepData.questionFile}
                onFileChange={handleQuestionFileChange}
                icon="📄"
              />

              {questionError && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-2 bg-red-50 border border-red-200 rounded-lg text-red-800 text-xs"
                >
                  {questionError}
                </motion.div>
              )}

              {/* Show extracted questions instead of raw OCR text */}
              {stepData.extractedQuestions !== null && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-3"
                >
                  <QuestionsList
                    questions={stepData.extractedQuestions}
                    isLoading={isExtractingQuestions}
                  />
                </motion.div>
              )}
            </div>
          </StepCard>
        );

      case 2:
        return (
          <StepCard
            title="Step 2: Model Answer"
            footer={
              <div className="w-full flex items-center justify-between">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={goToPreviousStep}
                  className="bg-slate-200 text-slate-700 px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </motion.button>
                <div className="flex gap-2">
                  {/* Extract Button (only for PDF mode) */}
                  {stepData.modelAnswerMode === 'pdf' && (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleExtractModelAnswer}
                      disabled={!stepData.modelAnswerFile || isExtractingModel || isExtractingModelAnswers || isExtractingModelAnswer.current}
                      className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                    >
                      {(isExtractingModel || isExtractingModelAnswers || isExtractingModelAnswer.current) ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {isExtractingModel ? "OCR..." : "Extracting Answers..."}
                        </>
                      ) : (
                        "Extract Text"
                      )}
                    </motion.button>
                  )}

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSaveModelAnswer}
                    disabled={
                      isSavingModelAnswer.current ||
                      (stepData.modelAnswerMode === "json" 
                        ? !stepData.modelAnswer.trim()
                        : !stepData.modelAnswerExtracted || !Array.isArray(stepData.modelAnswerExtracted) || stepData.modelAnswerExtracted.length === 0)
                    }
                    className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    {isSavingModelAnswer.current ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        Save & Next
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </motion.button>
                </div>
              </div>
            }
          >
            <div className="space-y-4">
              {/* Toggle Buttons */}
              <div className="flex bg-slate-100 p-1 rounded-lg w-fit">
                <button
                  onClick={() => handleModelModeChange("json")}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${stepData.modelAnswerMode === "json"
                      ? "bg-yellow-400 text-black shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  JSON Format
                </button>
                <button
                  onClick={() => handleModelModeChange("pdf")}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${stepData.modelAnswerMode === "pdf"
                      ? "bg-slate-800 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  PDF Upload
                </button>
              </div>

              {stepData.modelAnswerMode === "json" ? (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700">
                    Enter Model Answer (Type or Paste JSON/Text):
                  </label>
                  <textarea
                    value={stepData.modelAnswer}
                    onChange={handleModelAnswerChange}
                    placeholder='Type or paste JSON format: {"Q1": "answer1", "Q2": "answer2"} or plain text format'
                    className="w-full h-64 p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none text-xs text-black"
                  />
                  <p className="text-xs text-slate-500">
                    💡 Tip: You can use both JSON input AND PDF upload - both will be mapped together in Review & Select step.
                  </p>
                  {stepData.modelAnswerExtracted && Array.isArray(stepData.modelAnswerExtracted) && stepData.modelAnswerExtracted.length > 0 && (
                    <p className="text-xs text-green-600 font-medium">
                      ✅ PDF answers also available ({stepData.modelAnswerExtracted.length} answers) - both will be mapped
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <FileUpload
                    label="Upload Model Answer (PDF or Image)"
                    accept=".pdf,.txt,.jpg,.jpeg,.png,.gif,.webp"
                    file={stepData.modelAnswerFile}
                    onFileChange={handleModelAnswerFileChange}
                    icon="📋"
                  />
                  {stepData.modelAnswer && stepData.modelAnswer.trim() && (
                    <p className="text-xs text-green-600 font-medium">
                      ✅ JSON/Text input also available - both PDF and JSON will be mapped together
                    </p>
                  )}

                  {modelError && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-2 bg-red-50 border border-red-200 rounded-lg text-red-800 text-xs"
                    >
                      {modelError}
                    </motion.div>
                  )}

                  {/* Show extracted answers if available */}
                  {stepData.modelAnswerExtracted && Array.isArray(stepData.modelAnswerExtracted) && stepData.modelAnswerExtracted.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-3"
                    >
                      <label className="text-xs font-medium text-slate-700 mb-2 block">
                        ✅ Extracted Answers from Model Answer PDF ({stepData.modelAnswerExtracted.length} answers):
                      </label>
                      <AnswersList
                        answers={stepData.modelAnswerExtracted}
                        isLoading={isExtractingModelAnswers}
                      />
                    </motion.div>
                  )}

                  {/* Show raw API response from extract-answers */}
                  {stepData.modelAnswerRawResponse && (
                    <details className="mt-3 border border-slate-200 rounded-lg p-3 bg-slate-50">
                      <summary className="text-xs font-medium text-slate-700 mb-2 cursor-pointer hover:text-slate-900">
                        📊 View Raw API Response from /api/extract-answers
                      </summary>
                      <div className="mt-2">
                        <pre className="text-xs bg-white p-3 border border-slate-200 rounded overflow-auto max-h-96 text-slate-800">
                          {JSON.stringify(stepData.modelAnswerRawResponse, null, 2)}
                        </pre>
                      </div>
                    </details>
                  )}

                  {/* Show preview of raw OCR text if available (collapsible) */}
                  {stepData.modelAnswerText && (
                    <details className="mt-3">
                      <summary className="text-xs font-medium text-slate-700 mb-1 cursor-pointer hover:text-slate-900">
                        📝 View Raw OCR Text
                      </summary>
                      <textarea
                        value={stepData.modelAnswerText}
                        onChange={(e) => {
                          setStepData((prev) => {
                            const newText = e.target.value;
                            return {
                              ...prev,
                              modelAnswerText: newText,
                              // Update modelAnswer only if user is editing (preserves JSON if provided separately)
                              modelAnswer: prev.modelAnswerMode === 'pdf' ? prev.modelAnswer : newText,
                              mappedData: null, // Reset mapped data on edit
                            };
                          });
                        }}
                        className="w-full h-40 p-3 border border-slate-300 rounded-lg bg-slate-50 text-xs text-slate-700 mt-2"
                      />
                    </details>
                  )}
                </div>
              )}
            </div>
          </StepCard>
        );

      case 3:
        return (
          <StepCard
            title="Step 3: Student Answer"
            footer={
              <div className="w-full flex items-center justify-between gap-2">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={goToPreviousStep}
                  className="bg-slate-200 text-slate-700 px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </motion.button>
                <div className="flex gap-2">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleExtractStudentAnswer}
                    disabled={!stepData.studentAnswerFile || isExtractingStudent || isExtractingStudentAnswer.current}
                    className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    {(isExtractingStudent || isExtractingStudentAnswer.current) ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Extracting...
                      </>
                    ) : (
                      "Extract Student Answer (OCR)"
                    )}
                  </motion.button>
                  {stepData.extractedAnswers &&
                    stepData.extractedAnswers.length > 0 && (
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={goToNextStep}
                        className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
                      >
                        Save & Next
                        <ArrowRight className="w-3.5 h-3.5" />
                      </motion.button>
                    )}
                </div>
              </div>
            }
          >
            <div className="space-y-3">
              <FileUpload
                label="Upload Student Answer (PDF or Image)"
                accept=".pdf,.txt,.jpg,.jpeg,.png,.gif,.webp"
                file={stepData.studentAnswerFile}
                onFileChange={handleStudentAnswerFileChange}
                icon="✍️"
                helperText="Please upload Max the 15 pages PDF only"
              />

              {studentError && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-2 bg-red-50 border border-red-200 rounded-lg text-red-800 text-xs"
                >
                  {studentError}
                </motion.div>
              )}

              {/* Show extracted answers instead of raw OCR text */}
              {stepData.extractedAnswers !== null && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-3"
                >
                  <AnswersList
                    answers={stepData.extractedAnswers}
                    isLoading={isExtractingAnswers}
                  />
                </motion.div>
              )}
            </div>
          </StepCard>
        );

      case 4:
        // Initialize mapped data when entering Step 4 (use effect hook)
        if (
          stepData.extractedQuestions &&
          stepData.extractedQuestions.length > 0 &&
          !stepData.mappedData &&
          stepData.extractedAnswers
        ) {
          // This will be handled by useEffect below
        }

        return (
          <StepCard
            title="Step 4: Review & Select"
            footer={
              <div className="w-full flex items-center justify-between">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={goToPreviousStep}
                  className="bg-slate-200 text-slate-700 px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={async () => {
                    await handleEvaluate();
                    if ((evaluationResults && evaluationResults.length > 0) || !isEvaluating) {
                      goToNextStep();
                    }
                  }}
                  disabled={
                    isEvaluating ||
                    stepData.selectedIndices.size === 0 ||
                    !stepData.mappedData ||
                    !Array.isArray(stepData.mappedData) ||
                    stepData.mappedData.length === 0
                  }
                  className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isEvaluating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Evaluating...
                    </>
                  ) : (
                    <>
                      Evaluate Selected ({stepData.selectedIndices.size})
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </div>
            }
          >
            <div className="space-y-3">
              {stepData.mappedData && stepData.mappedData.length > 0 ? (
                <EditableMappedQuestionsList
                  mappedData={stepData.mappedData}
                  selectedIndices={stepData.selectedIndices}
                  onSelect={handleSelectQuestion}
                  onEdit={handleEditQuestion}
                />
              ) : (
                <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-xs text-slate-500 text-center">
                    Please complete previous steps to review questions.
                  </p>
                </div>
              )}
            </div>
          </StepCard>
        );

      case 5:
        return (
          <StepCard
            title="Step 5: Evaluation Results"
            footer={
              <div className="w-full flex items-center justify-between">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={goToPreviousStep}
                  className="bg-slate-200 text-slate-700 px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </motion.button>
                <div className="flex gap-2">
                  {evaluationResults && Array.isArray(evaluationResults) && evaluationResults.length > 0 && (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => downloadExcelReport(evaluationResults, stepData.mappedData)}
                      className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      Excel
                    </motion.button>
                  )}
                </div>
              </div>
            }
          >
            <div className="space-y-3">
              {evaluationError && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-2 bg-red-50 border border-red-200 rounded-lg text-red-800 text-xs"
                >
                  {evaluationError}
                </motion.div>
              )}

              {evaluationResults && Array.isArray(evaluationResults) && evaluationResults.length > 0 ? (
                <EvaluationResultsList
                  results={evaluationResults}
                  isLoading={isEvaluating}
                />
              ) : (
                <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-xs text-slate-500 text-center">
                    {isEvaluating
                      ? "Evaluating selected questions..."
                      : "No evaluation results yet. Please go back and evaluate questions."}
                  </p>
                </div>
              )}
            </div>
          </StepCard>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-indigo-50">
      <div className="container mx-auto px-4 py-4 max-w-4xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 text-center"
        >
          <h1 className="text-2xl font-bold text-slate-900 mb-1">
            AI Answer Evaluation System
          </h1>
          <p className="text-slate-600 text-sm">
            Step-by-Step Evaluation Process
          </p>
        </motion.div>

        {/* Step Indicator */}
        <div className="mb-4">
          <StepIndicator
            currentStep={currentStep}
            onStepClick={handleStepClick}
            completedSteps={completedSteps}
          />
        </div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          {renderStepContent()}
        </AnimatePresence>
      </div>
    </div>
  );
}
