"use client";

import { useCallback, useState } from "react";
import { motion } from "framer-motion";

export function FileUpload({ label, accept, file, onFileChange, icon, helperText }) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) {
        onFileChange(droppedFile);
      }
    },
    [onFileChange],
  );

  const handleFileSelect = useCallback(
    (e) => {
      const selectedFile = e.target.files[0];
      if (selectedFile) {
        onFileChange(selectedFile);
      }
    },
    [onFileChange],
  );

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-slate-700">{label}</label>
      {helperText && (
        <p className="text-xs text-slate-500 italic -mt-1">
          {helperText}
        </p>
      )}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-lg p-3 transition-all ${
          isDragging
            ? "border-indigo-500 bg-indigo-50"
            : file
              ? "border-green-500 bg-green-50"
              : "border-slate-300 bg-slate-50 hover:border-slate-400"
        }`}
      >
        <input
          type="file"
          accept={accept}
          onChange={handleFileSelect}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        {file ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-2"
          >
            <div className="text-xl">{icon}</div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-900 truncate text-xs">
                {file.name}
              </p>
              <p className="text-xs text-slate-500">
                {formatFileSize(file.size)}
              </p>
            </div>
            <div className="flex-shrink-0">
              <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                <svg
                  className="w-4 h-4 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="text-center">
            <div className="text-2xl mb-1">{icon}</div>
            <p className="text-xs text-slate-600 mb-0.5">
              Drag & drop or click to upload
            </p>
            <p className="text-xs text-slate-400">
              {accept === ".pdf,.txt" 
                ? "PDF or Text files" 
                : accept === ".pdf,.txt,.jpg,.jpeg,.png,.gif,.webp"
                ? "PDF or Image files"
                : accept}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
