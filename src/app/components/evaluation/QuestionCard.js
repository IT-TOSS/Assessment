"use client";

import { motion } from "framer-motion";
import { FileText, CheckCircle2 } from "lucide-react";

export function QuestionCard({ question, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow"
    >
      {/* Question Header */}
      <div className="flex items-start gap-3 mb-3">
        <div className="shrink-0 w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
          <span className="text-xs font-bold text-indigo-600">
            {/* If this is an OR question, always show like \"11 OR\" */}
            {question.is_or_question
              ? `${parseInt(
                  String(question.question_number).replace(/[^0-9]/g, "")
                ) || question.question_number} OR`
              : question.question_number}
          </span>
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
              question.is_or_question 
                ? "bg-orange-100 text-orange-700" 
                : "bg-slate-100 text-slate-500"
            }`}>
              {question.type || "Question"}
            </span>
            {question.is_or_question && (
              <span className="text-xs font-bold text-orange-600">(OR)</span>
            )}
          </div>
          {/* For MCQ or questions with sub-questions, show the main stem in the header.
              For simple/short-answer questions (no sub-questions), we only show the text once
              in the body below, to avoid duplication. */}
          {question.question_text &&
            question.sub_questions &&
            question.sub_questions.length > 0 && (
              <p className="text-xs font-medium text-slate-700 mb-2">
                {question.question_text}
              </p>
            )}
        </div>
      </div>

      {/* Sub Questions */}
      {question.sub_questions && question.sub_questions.length > 0 && (
        <div className="ml-11 space-y-3">
          {question.sub_questions.map((subQ, subIndex) => (
            <div key={subIndex} className="border-l-2 border-indigo-200 pl-3">
              {subQ.label && (
                <span className="text-xs font-semibold text-indigo-600 mr-2">
                  {subQ.label}
                </span>
              )}
              <p className="text-xs text-slate-800 mb-2 whitespace-pre-wrap">
                {subQ.text}
              </p>

              {/* MCQ Options */}
              {subQ.options && subQ.options.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {subQ.options.map((option, optIndex) => (
                    <div
                      key={optIndex}
                      className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 p-2 rounded border border-slate-100"
                    >
                      <span className="font-semibold text-indigo-600 mt-0.5">
                        {String.fromCharCode(65 + optIndex)}.
                      </span>
                      <span className="flex-1">{option}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Question Text (for questions without sub-questions) */}
      {(!question.sub_questions || question.sub_questions.length === 0) && (
        <div className="ml-11">
          <p className="text-xs text-slate-800 whitespace-pre-wrap">
            {question.question_text || "No question text available"}
          </p>
        </div>
      )}
    </motion.div>
  );
}

export function QuestionsList({ questions, isLoading }) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-3" />
        <p className="text-xs text-slate-600">Extracting questions...</p>
      </div>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-lg border border-slate-200">
        <FileText className="w-10 h-10 text-slate-300 mb-2" />
        <p className="text-xs text-slate-500 text-center">
          No questions found in the extracted text.
          <br />
          Please ensure the OCR text contains valid exam questions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Extracted Questions ({questions.length})
        </h3>
        <div className="flex items-center gap-1 text-xs text-green-600">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Valid</span>
        </div>
      </div>
      {questions.map((question, index) => (
        <QuestionCard key={index} question={question} index={index} />
      ))}
    </div>
  );
}
