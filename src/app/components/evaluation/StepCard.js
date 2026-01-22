"use client";

import { motion } from "framer-motion";

export function StepCard({ title, children, footer }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
      className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden"
    >
      {/* Card Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-4 py-2.5">
        <h2 className="text-base font-semibold text-white">{title}</h2>
      </div>

      {/* Card Body */}
      <div className="p-4">{children}</div>

      {/* Card Footer (Buttons) */}
      {footer && (
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          {footer}
        </div>
      )}
    </motion.div>
  );
}
