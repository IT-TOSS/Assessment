"use client";

import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, AlertTriangle, FileText } from "lucide-react";
import { downloadEvaluationReport } from "../../lib/reportGenerator";

export function EvaluationResults({ result, isEvaluating, onReset }) {
  if (isEvaluating) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-white rounded-xl shadow-lg p-8 border border-slate-200"
      >
        <div className="flex flex-col items-center justify-center py-12">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full mb-4"
          />
          <h3 className="text-lg font-semibold text-slate-900 mb-2">
            Evaluating Answer...
          </h3>
          <p className="text-sm text-slate-600 text-center">
            Analyzing conceptual coverage against model answer
          </p>
        </div>
      </motion.div>
    );
  }

  if (!result) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-white rounded-xl shadow-lg p-8 border border-slate-200"
      >
        <div className="flex flex-col items-center justify-center py-12">
          <FileText className="w-16 h-16 text-slate-300 mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 mb-2">
            Evaluation Results
          </h3>
          <p className="text-sm text-slate-600 text-center">
            Upload documents and click "Evaluate Answer" to see results
          </p>
        </div>
      </motion.div>
    );
  }

  const score = result.conceptCoverageScore || 0;
  const circumference = 2 * Math.PI * 45;
  const offset = circumference - (score / 100) * circumference;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl shadow-lg p-6 border border-slate-200"
    >
      <div className="space-y-6">
        {/* Score Circle */}
        <div className="flex flex-col items-center py-4">
          <div className="relative w-32 h-32">
            <svg className="transform -rotate-90 w-32 h-32">
              <circle
                cx="64"
                cy="64"
                r="45"
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                className="text-slate-200"
              />
              <motion.circle
                cx="64"
                cy="64"
                r="45"
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="text-indigo-600"
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 1, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className="text-3xl font-bold text-slate-900">
                  {score}
                </div>
                <div className="text-xs text-slate-500">Score</div>
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm font-medium text-slate-700">
            Concept Coverage Score
          </p>
        </div>

        {/* Covered Concepts */}
        {result.coveredConcepts && result.coveredConcepts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-green-50 border border-green-200 rounded-lg p-4"
          >
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
              <h4 className="font-semibold text-green-900">
                Covered Concepts
              </h4>
            </div>
            <ul className="space-y-1">
              {result.coveredConcepts.map((concept, idx) => (
                <li key={idx} className="text-sm text-green-800 flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">•</span>
                  <span>{concept}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}

        {/* Missing Concepts */}
        {result.missingConcepts && result.missingConcepts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-red-50 border border-red-200 rounded-lg p-4"
          >
            <div className="flex items-center gap-2 mb-3">
              <XCircle className="w-5 h-5 text-red-600" />
              <h4 className="font-semibold text-red-900">Missing Concepts</h4>
            </div>
            <ul className="space-y-1">
              {result.missingConcepts.map((concept, idx) => (
                <li key={idx} className="text-sm text-red-800 flex items-start gap-2">
                  <span className="text-red-600 mt-0.5">•</span>
                  <span>{concept}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}

        {/* Irrelevant Content */}
        {result.irrelevantContent && result.irrelevantContent.length > 0 && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-yellow-50 border border-yellow-200 rounded-lg p-4"
          >
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600" />
              <h4 className="font-semibold text-yellow-900">
                Irrelevant Content
              </h4>
            </div>
            <ul className="space-y-1">
              {result.irrelevantContent.map((content, idx) => (
                <li key={idx} className="text-sm text-yellow-800 flex items-start gap-2">
                  <span className="text-yellow-600 mt-0.5">•</span>
                  <span>{content}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}

        {/* Examiner Remark */}
        {result.examinerRemark && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-indigo-50 border border-indigo-200 rounded-lg p-4"
          >
            <h4 className="font-semibold text-indigo-900 mb-2">
              Examiner Remark
            </h4>
            <p className="text-sm text-indigo-800">{result.examinerRemark}</p>
          </motion.div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t border-slate-200">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => downloadEvaluationReport(result)}
            className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-lg font-medium text-sm hover:bg-indigo-700 transition-colors"
          >
            Download Report
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={async () => {
              try {
                const textToCopy = `Concept Coverage Score: ${result.conceptCoverageScore || 0}/100\n\n` +
                  `Covered Concepts:\n${(result.coveredConcepts || []).map(c => `- ${c}`).join('\n')}\n\n` +
                  `Missing Concepts:\n${(result.missingConcepts || []).map(c => `- ${c}`).join('\n')}\n\n` +
                  `Examiner Remark: ${result.examinerRemark || 'N/A'}`;
                await navigator.clipboard.writeText(textToCopy);
                alert("Evaluation copied to clipboard!");
              } catch (err) {
                console.error("Failed to copy:", err);
                alert("Failed to copy to clipboard");
              }
            }}
            className="flex-1 bg-slate-200 text-slate-700 py-2 px-4 rounded-lg font-medium text-sm hover:bg-slate-300 transition-colors"
          >
            Copy
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onReset}
            className="flex-1 bg-slate-100 text-slate-700 py-2 px-4 rounded-lg font-medium text-sm hover:bg-slate-200 transition-colors"
          >
            Reset
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
