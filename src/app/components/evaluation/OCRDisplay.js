"use client";

import { motion } from "framer-motion";
import { FileText, Loader2 } from "lucide-react";

export function OCRDisplay({ ocrText, isExtracting, error }) {
  if (isExtracting) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-white rounded-xl shadow-lg p-6 border border-slate-200"
      >
        <div className="flex flex-col items-center justify-center py-8">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
          <p className="text-sm text-slate-600">Extracting text from file...</p>
        </div>
      </motion.div>
    );
  }

  if (error) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-red-50 border border-red-200 rounded-xl p-4"
      >
        <p className="text-sm text-red-800">{error}</p>
      </motion.div>
    );
  }

  if (!ocrText) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-white rounded-xl shadow-lg p-6 border border-slate-200"
      >
        <div className="flex flex-col items-center justify-center py-8">
          <FileText className="w-12 h-12 text-slate-300 mb-3" />
          <p className="text-sm text-slate-600 text-center">
            Upload a student answer PDF or image to see extracted text here
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl shadow-lg p-6 border border-slate-200"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-slate-900">
          Extracted Text (OCR)
        </h3>
        <span className="text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded">
          Raw OCR Output
        </span>
      </div>
      <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4">
        <pre className="whitespace-pre-wrap text-sm text-slate-800 font-mono leading-relaxed">
          {ocrText}
        </pre>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        This is the exact text extracted by OCR. All formatting, spacing, and
        line breaks are preserved as received from the OCR service.
      </p>
    </motion.div>
  );
}
