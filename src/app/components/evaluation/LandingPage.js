"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { GraduationCap, CheckCircle2, FileText, Sparkles } from "lucide-react";

export function LandingPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center px-4">
      <div className="max-w-4xl w-full text-center">
        {/* Animated Title */}
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-8"
        >
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
            className="inline-block mb-4"
          >
            <GraduationCap className="w-20 h-20 text-indigo-600 mx-auto" />
          </motion.div>
          <h1 className="text-5xl md:text-6xl font-bold text-slate-900 mb-4">
            AI Answer Evaluation System
          </h1>
          <p className="text-xl md:text-2xl text-slate-600 mb-2">
            Upload • Evaluate • Get Instant Concept Analysis
          </p>
          <div className="flex items-center justify-center gap-2 text-slate-500">
            <Sparkles className="w-5 h-5" />
            <span className="text-sm">Powered by AI</span>
          </div>
        </motion.div>

        {/* Features */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12"
        >
          <motion.div
            whileHover={{ scale: 1.05 }}
            className="bg-white rounded-xl p-6 shadow-md border border-slate-200"
          >
            <FileText className="w-12 h-12 text-indigo-600 mx-auto mb-4" />
            <h3 className="font-semibold text-slate-900 mb-2">
              Upload Documents
            </h3>
            <p className="text-sm text-slate-600">
              Upload question paper, model answer, and student answer
            </p>
          </motion.div>

          <motion.div
            whileHover={{ scale: 1.05 }}
            className="bg-white rounded-xl p-6 shadow-md border border-slate-200"
          >
            <CheckCircle2 className="w-12 h-12 text-indigo-600 mx-auto mb-4" />
            <h3 className="font-semibold text-slate-900 mb-2">
              AI Evaluation
            </h3>
            <p className="text-sm text-slate-600">
              Get instant conceptual coverage analysis
            </p>
          </motion.div>

          <motion.div
            whileHover={{ scale: 1.05 }}
            className="bg-white rounded-xl p-6 shadow-md border border-slate-200"
          >
            <Sparkles className="w-12 h-12 text-indigo-600 mx-auto mb-4" />
            <h3 className="font-semibold text-slate-900 mb-2">
              Detailed Report
            </h3>
            <p className="text-sm text-slate-600">
              View covered concepts, missing concepts, and score
            </p>
          </motion.div>
        </motion.div>

        {/* CTA Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => router.push("/evaluation")}
            className="bg-indigo-600 text-white px-8 py-4 rounded-lg text-lg font-semibold shadow-lg hover:bg-indigo-700 transition-colors"
          >
            Start Evaluation
          </motion.button>
        </motion.div>

        {/* Footer Note */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-8 text-sm text-slate-500"
        >
          Focus on conceptual understanding
        </motion.p>
      </div>
    </div>
  );
}
