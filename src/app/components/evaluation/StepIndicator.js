"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Circle } from "lucide-react";

const steps = [
  { id: 1, label: "Question" },
  { id: 2, label: "Model Answer" },
  { id: 3, label: "Student Answer" },
  { id: 4, label: "Review & Select" },
  { id: 5, label: "Results" },
];

export function StepIndicator({ currentStep, onStepClick, completedSteps }) {
  return (
    <div className="w-full max-w-3xl mx-auto mb-4">
      <div className="flex items-center justify-between relative">
        {/* Progress Line */}
        <div className="absolute top-4 left-0 right-0 h-0.5 bg-slate-200 -z-10">
          <motion.div
            className="h-full bg-indigo-600"
            initial={{ width: "0%" }}
            animate={{
              width: `${((currentStep - 1) / (steps.length - 1)) * 100}%`,
            }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Step Circles */}
        {steps.map((step, index) => {
          const isCompleted = completedSteps.includes(step.id);
          const isCurrent = currentStep === step.id;
          const isClickable = completedSteps.includes(step.id) || step.id <= currentStep;

          return (
            <div
              key={step.id}
              className="flex flex-col items-center flex-1 relative z-10"
            >
              <motion.button
                onClick={() => isClickable && onStepClick(step.id)}
                disabled={!isClickable}
                className={`relative flex items-center justify-center w-8 h-8 rounded-full transition-all ${
                  isCurrent
                    ? "bg-indigo-600 text-white scale-110"
                    : isCompleted
                      ? "bg-green-500 text-white"
                      : isClickable
                        ? "bg-slate-200 text-slate-600 hover:bg-slate-300 cursor-pointer"
                        : "bg-slate-100 text-slate-400 cursor-not-allowed"
                }`}
                whileHover={isClickable ? { scale: 1.1 } : {}}
                whileTap={isClickable ? { scale: 0.95 } : {}}
              >
                {isCompleted ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Circle className="w-4 h-4" />
                )}
                {isCurrent && (
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-indigo-600"
                    initial={{ scale: 1 }}
                    animate={{ scale: 1.3, opacity: 0 }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                )}
              </motion.button>
              <label
                className={`mt-1 text-xs font-medium ${
                  isCurrent
                    ? "text-indigo-600"
                    : isCompleted
                      ? "text-green-600"
                      : "text-slate-500"
                }`}
              >
                {step.label}
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
}
