"use client";

import { motion } from "framer-motion";
import { FileText, CheckCircle2 } from "lucide-react";

export function AnswerCard({ answer, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow"
    >
      {/* Answer Header */}
      <div className="flex items-start gap-3 mb-2">
        <div className="shrink-0 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
          <span className="text-xs font-bold text-green-600">
            {answer.question_number}
          </span>
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
              Answer
            </span>
          </div>
        </div>
      </div>

      {/* Answer Text */}
      <div className="ml-11">
        <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
          {answer.answer_text}
        </p>
      </div>
    </motion.div>
  );
}

export function AnswersList({ answers, isLoading }) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <div className="w-8 h-8 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-xs text-slate-600">Extracting answers...</p>
      </div>
    );
  }

  if (!answers || answers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-lg border border-slate-200">
        <FileText className="w-10 h-10 text-slate-300 mb-2" />
        <p className="text-xs text-slate-500 text-center">
          No answers found in the extracted text.
          <br />
          Please ensure the OCR text contains student-written answers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Extracted Answers ({answers.length})
        </h3>
        <div className="flex items-center gap-1 text-xs text-green-600">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Valid</span>
        </div>
      </div>
      {answers.map((answer, index) => (
        <AnswerCard key={index} answer={answer} index={index} />
      ))}
    </div>
  );
}
