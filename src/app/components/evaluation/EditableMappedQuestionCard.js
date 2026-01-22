"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { FileText, CheckCircle2, AlertCircle, Edit2, Check, X } from "lucide-react";

export function EditableMappedQuestionCard({
  mappedItem,
  index,
  isSelected,
  onSelect,
  onEdit,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState({
    question: mappedItem.question || "",
    model_answer: mappedItem.model_answer || "",
    student_answer: mappedItem.student_answer || "",
  });

  // Sync state with props when mappedItem changes
  useEffect(() => {
    setEditedData({
      question: mappedItem.question || "",
      model_answer: mappedItem.model_answer || "",
      student_answer: mappedItem.student_answer || "",
    });
  }, [mappedItem]);

  const handleSave = () => {
    onEdit(index, editedData);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedData({
      question: mappedItem.question || "",
      model_answer: mappedItem.model_answer || "",
      student_answer: mappedItem.student_answer || "",
    });
    setIsEditing(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`bg-white border-2 rounded-lg p-4 shadow-sm hover:shadow-md transition-all ${isSelected
          ? "border-indigo-500 bg-indigo-50"
          : "border-slate-200 hover:border-slate-300"
        }`}
    >
      {/* Header with Checkbox and Edit Button */}
      <div className="flex items-start gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={(e) => onSelect(index, e.target.checked)}
            className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 cursor-pointer"
          />
          <div className="shrink-0 w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
            <span className="text-xs font-bold text-indigo-600">
              {mappedItem.question_number}
            </span>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-sm font-semibold text-slate-800">
              Question {mappedItem.question_number}
            </h4>
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
                title="Edit"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex gap-1">
                <button
                  onClick={handleSave}
                  className="p-1.5 text-green-600 hover:text-green-700 hover:bg-green-50 rounded transition-colors"
                  title="Save"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={handleCancel}
                  className="p-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                  title="Cancel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Question Text */}
      <div className="mb-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 mb-2">
          <FileText className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-xs font-semibold text-slate-700">Question</span>
        </div>
        {isEditing ? (
          <textarea
            value={editedData.question}
            onChange={(e) =>
              setEditedData({ ...editedData, question: e.target.value })
            }
            className="w-full h-20 p-2.5 border border-slate-300 rounded text-xs text-black resize-none ml-6 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        ) : (
          <p className="text-xs text-black leading-relaxed whitespace-pre-wrap ml-6 pr-2">
            {mappedItem.question ? mappedItem.question : <span className="text-red-500 italic font-medium">Not found</span>}
          </p>
        )}
      </div>

      {/* Model Answer */}
      <div className="mb-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 mb-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
          <span className="text-xs font-semibold text-slate-700">
            Model Answer
          </span>
        </div>
        {isEditing ? (
          <textarea
            value={editedData.model_answer}
            onChange={(e) =>
              setEditedData({ ...editedData, model_answer: e.target.value })
            }
            className="w-full h-24 p-2.5 border border-slate-300 rounded text-xs text-black resize-none ml-6 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        ) : (
          <p className="text-xs text-black leading-relaxed whitespace-pre-wrap ml-6 pr-2">
            {mappedItem.model_answer ? (
              mappedItem.model_answer
            ) : (
              <span className="text-red-500 italic font-medium">Not found</span>
            )}
          </p>
        )}
      </div>

      {/* Student Answer */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <AlertCircle className="w-3.5 h-3.5 text-blue-600" />
          <span className="text-xs font-semibold text-slate-700">
            Student Answer
          </span>
        </div>
        {isEditing ? (
          <textarea
            value={editedData.student_answer}
            onChange={(e) =>
              setEditedData({ ...editedData, student_answer: e.target.value })
            }
            className="w-full h-24 p-2.5 border border-slate-300 rounded text-xs text-black resize-none ml-6 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        ) : (
          <p className="text-xs text-black leading-relaxed whitespace-pre-wrap ml-6 pr-2">
            {mappedItem.student_answer ? (
              mappedItem.student_answer
            ) : (
              <span className="text-red-500 italic font-medium">Not found</span>
            )}
          </p>
        )}
      </div>
    </motion.div>
  );
}

export function EditableMappedQuestionsList({
  mappedData,
  selectedIndices,
  onSelect,
  onEdit,
}) {
  if (!mappedData || mappedData.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-lg border border-slate-200">
        <FileText className="w-10 h-10 text-slate-300 mb-2" />
        <p className="text-xs text-slate-500 text-center">
          No mapped questions found.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">
          Select Questions for Evaluation ({selectedIndices.size} selected)
        </h3>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              mappedData.forEach((_, idx) => onSelect(idx, true));
            }}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 px-2 py-1 rounded hover:bg-indigo-50 transition-colors"
          >
            Select All
          </button>
          <span className="text-slate-300">|</span>
          <button
            onClick={() => {
              mappedData.forEach((_, idx) => onSelect(idx, false));
            }}
            className="text-xs font-medium text-slate-600 hover:text-slate-700 px-2 py-1 rounded hover:bg-slate-50 transition-colors"
          >
            Deselect All
          </button>
        </div>
      </div>
      <div className="space-y-3">
        {mappedData.map((item, index) => (
          <EditableMappedQuestionCard
            key={index}
            mappedItem={item}
            index={index}
            isSelected={selectedIndices.has(index)}
            onSelect={onSelect}
            onEdit={onEdit}
          />
        ))}
      </div>
    </div>
  );
}
