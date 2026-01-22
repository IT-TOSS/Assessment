"use client";

import { motion } from "framer-motion";
import { FileText, CheckCircle2, AlertCircle } from "lucide-react";

export function MappedQuestionCard({ mappedItem, index }) {
  const { question_number, question, model_answer, student_answer } = mappedItem;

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
            {question_number}
          </span>
        </div>
        <div className="flex-1">
          <h4 className="text-xs font-semibold text-slate-700 mb-2">
            Question {question_number}
          </h4>
        </div>
      </div>

      {/* Question Text */}
      <div className="mb-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 mb-1.5">
          <FileText className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-xs font-medium text-slate-600">Question</span>
        </div>
        <p className="text-xs text-slate-800 whitespace-pre-wrap ml-6">
          {question ? question : <span className="text-red-500 italic font-medium">Not found</span>}
        </p>
      </div>

      {/* Model Answer */}
      <div className="mb-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 mb-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
          <span className="text-xs font-medium text-slate-600">
            Model Answer
          </span>
        </div>
        <p className="text-xs text-slate-800 whitespace-pre-wrap ml-6">
          {model_answer ? (
            model_answer
          ) : (
            <span className="text-red-500 italic font-medium">Not found</span>
          )}
        </p>
      </div>

      {/* Student Answer */}
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-blue-600" />
          <span className="text-xs font-medium text-slate-600">
            Student Answer
          </span>
        </div>
        <p className="text-xs text-slate-800 whitespace-pre-wrap ml-6">
          {student_answer ? (
            student_answer
          ) : (
            <span className="text-red-500 italic font-medium">Not found</span>
          )}
        </p>
      </div>
    </motion.div>
  );
}

export function MappedQuestionsList({ mappedData, isLoading }) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-3" />
        <p className="text-xs text-slate-600">Mapping questions...</p>
      </div>
    );
  }

  if (!mappedData || mappedData.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-lg border border-slate-200">
        <FileText className="w-10 h-10 text-slate-300 mb-2" />
        <p className="text-xs text-slate-500 text-center">
          No mapped questions found.
          <br />
          Please ensure questions, model answers, and student answers are available.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Mapped Questions ({mappedData.length})
        </h3>
        <div className="flex items-center gap-1 text-xs text-green-600">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Ready for Evaluation</span>
        </div>
      </div>
      {mappedData.map((item, index) => (
        <MappedQuestionCard key={index} mappedItem={item} index={index} />
      ))}
    </div>
  );
}
