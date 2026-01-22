"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  FileText,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Award,
} from "lucide-react";

export function EvaluationResultCard({ result, index, questionNumber }) {
  const [isExpanded, setIsExpanded] = useState({
    modelAnswer: false,
    studentAnswer: false,
  });

  const {
    question,
    model_answer_summary,
    student_answer_summary,
    concepts_expected,
    concepts_covered,
    concepts_missing,
    score,
    remarks,
    raw_response,
  } = result;

  // Normalize raw API response (some results may keep it on root)
  const apiResponse = raw_response || result.raw_response || {};
  
  // Debug logging for this specific question
  if (questionNumber) {
    console.log(`🔍 [Q${questionNumber}] EvaluationResultCard - Checking data:`, {
      hasRawResponse: !!raw_response,
      hasResultRawResponse: !!result.raw_response,
      apiResponseKeys: Object.keys(apiResponse),
      hasLayer1: !!apiResponse.layer_1_details,
      hasLayer2: !!apiResponse.layer_2_details,
      hasLayer3: !!apiResponse.layer_3_details,
      hasFinalScore: apiResponse.final_score !== undefined,
      hasFeedback: !!apiResponse.feedback,
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
            <span className="text-xs font-bold text-indigo-600">
              {questionNumber}
            </span>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Question {questionNumber} Evaluation
            </h4>
            <p className="text-xs text-slate-500">Concept Coverage Analysis</p>
          </div>
        </div>

      </div>

      {/* Question */}
      <div className="mb-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 mb-1.5">
          <FileText className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-xs font-medium text-slate-600">Question</span>
        </div>
        <p className="text-xs text-slate-800 whitespace-pre-wrap ml-6">
          {question}
        </p>
      </div>

      {/* Model Answer (Collapsible) */}
      <div className="mb-3 pb-3 border-b border-slate-200">
        <button
          onClick={() =>
            setIsExpanded({ ...isExpanded, modelAnswer: !isExpanded.modelAnswer })
          }
          className="flex items-center justify-between w-full mb-1.5"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
            <span className="text-xs font-medium text-slate-600">
              Model Answer
            </span>
          </div>
          {isExpanded.modelAnswer ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>
        {isExpanded.modelAnswer ? (
          <p className="text-xs text-slate-800 whitespace-pre-wrap ml-6">
            {result.model_answer || model_answer_summary}
          </p>
        ) : (
          <p className="text-xs text-slate-600 ml-6 line-clamp-2">
            {model_answer_summary}
          </p>
        )}
      </div>

      {/* Student Answer (Collapsible) */}
      <div className="mb-3 pb-3 border-b border-slate-200">
        <button
          onClick={() =>
            setIsExpanded({
              ...isExpanded,
              studentAnswer: !isExpanded.studentAnswer,
            })
          }
          className="flex items-center justify-between w-full mb-1.5"
        >
          <div className="flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            <span className="text-xs font-medium text-slate-600">
              Student Answer
            </span>
          </div>
          {isExpanded.studentAnswer ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>
        {isExpanded.studentAnswer ? (
          <p className="text-xs text-slate-800 whitespace-pre-wrap ml-6">
            {result.student_answer || student_answer_summary}
          </p>
        ) : (
          <p className="text-xs text-slate-600 ml-6 line-clamp-2">
            {student_answer_summary}
          </p>
        )}
      </div>

      {/* Concept Coverage Table */}
      {/* <div className="mb-3">
        <h5 className="text-xs font-semibold text-slate-700 mb-2">
          Concept Coverage
        </h5>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border border-slate-200 rounded">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left border-b border-slate-200 text-slate-700 font-semibold">
                  Concept
                </th>
                <th className="px-3 py-2 text-center border-b border-slate-200 text-slate-700 font-semibold">
                  Covered
                </th>
              </tr>
            </thead>
            <tbody>
              {concepts_expected && concepts_expected.length > 0 ? (
                concepts_expected.map((concept, idx) => {
                  const conceptText =
                    typeof concept === "string" ? concept : (concept.concept || String(concept));
                  const isCovered = concepts_covered.some(
                    (c) => {
                      const coveredText = typeof c === "string" ? c : (c.concept || String(c));
                      return coveredText.toLowerCase() === conceptText.toLowerCase() && 
                             (typeof c === "string" || c.matched !== false);
                    }
                  );
                  return (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-3 py-2 text-black">{conceptText}</td>
                      <td className="px-3 py-2 text-center">
                        {isCovered ? (
                          <CheckCircle2 className="w-4 h-4 text-green-600 mx-auto" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-600 mx-auto" />
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={2} className="px-3 py-4 text-center text-slate-500 text-xs">
                    No concepts defined. The evaluation may not have extracted concepts properly.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div> */}

      {/* Missing Concepts */}
      {/* {concepts_missing && concepts_missing.length > 0 && (
        <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded">
          <div className="flex items-center gap-2 mb-1">
            <XCircle className="w-3.5 h-3.5 text-red-600" />
            <span className="text-xs font-semibold text-red-900">
              Missing Concepts
            </span>
          </div>
          <ul className="ml-6 space-y-0.5">
            {concepts_missing.map((concept, idx) => (
              <li key={idx} className="text-xs text-red-800">
                • {typeof concept === "string" ? concept : concept.concept}
              </li>
            ))}
          </ul>
        </div>
      )} */}

      {/* Evaluation Metrics - ALWAYS SHOWN */}
      <div className="mb-3 space-y-2">
        <h5 className="text-xs font-semibold text-slate-700 mb-2">
          Evaluation Metrics
        </h5>
        
        {/* Layer 1 Details - ALWAYS SHOWN */}
        <div className="p-2 bg-slate-50 border border-slate-200 rounded">
          <div className="text-xs font-medium text-slate-700 mb-1">Layer 1 Details:</div>
          <div className="text-xs text-black ml-2">
            → Similarity Level: {apiResponse?.layer_1_details?.similarity_level || apiResponse?.semantic_similarity_level || "N/A"}
          </div>
          <div className="text-xs text-black ml-2">
            → Similarity Percentage: {apiResponse?.layer_1_details?.similarity_percentage !== undefined 
              ? `${apiResponse.layer_1_details.similarity_percentage}%` 
              : apiResponse?.semantic_similarity !== undefined 
                ? `${(apiResponse.semantic_similarity * 100).toFixed(0)}%`
                : "N/A"}
          </div>
          <div className="text-xs text-black ml-2">
            → Similarity Score: {apiResponse?.layer_1_details?.similarity_score !== undefined 
              ? apiResponse.layer_1_details.similarity_score.toFixed(4)
              : apiResponse?.semantic_similarity !== undefined
                ? apiResponse.semantic_similarity.toFixed(4)
                : "N/A"}
          </div>
        </div>

        {/* Layer 2 Details - ALWAYS SHOWN */}
        <div className="p-2 bg-slate-50 border border-slate-200 rounded">
          <div className="text-xs font-medium text-slate-700 mb-1">Layer 2 Details:</div>
          <div className="text-xs text-black ml-2">
            → Concept Percentage: {apiResponse?.layer_2_details?.concept_percentage !== undefined 
              ? `${apiResponse.layer_2_details.concept_percentage}%`
              : apiResponse?.concept_coverage_score !== undefined
                ? `${(apiResponse.concept_coverage_score * 100).toFixed(0)}%`
                : "N/A"}
          </div>
          <div className="text-xs text-black ml-2">
            → Concept Score: {apiResponse?.layer_2_details?.concept_score !== undefined 
              ? apiResponse.layer_2_details.concept_score.toFixed(4)
              : apiResponse?.concept_coverage_score !== undefined
                ? apiResponse.concept_coverage_score.toFixed(4)
                : "N/A"}
          </div>
        </div>

        {/* Layer 3 Details - ALWAYS SHOWN */}
        <div className="p-2 bg-slate-50 border border-slate-200 rounded">
          <div className="text-xs font-medium text-slate-700 mb-1">Layer 3 Details:</div>
          <div className="text-xs text-black ml-2">
            → Accuracy: {apiResponse?.layer_3_details?.accuracy !== undefined 
              ? apiResponse.layer_3_details.accuracy 
              : "0"}
          </div>
          <div className="text-xs text-black ml-2">
            → Clarity: {apiResponse?.layer_3_details?.clarity !== undefined 
              ? apiResponse.layer_3_details.clarity 
              : "0"}
          </div>
          <div className="text-xs text-black ml-2">
            → Completeness: {apiResponse?.layer_3_details?.completeness !== undefined 
              ? apiResponse.layer_3_details.completeness 
              : "0"}
          </div>
          <div className="text-xs text-black ml-2">
            → Final Score: {apiResponse?.layer_3_details?.final_score !== undefined 
              ? apiResponse.layer_3_details.final_score 
              : apiResponse?.rubric_score !== undefined
                ? apiResponse.rubric_score
                : "0"}
          </div>
        </div>
      </div>

      {/* Feedback - ALWAYS SHOWN */}
      <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded">
        <div className="flex items-center gap-2 mb-1.5">
          <FileText className="w-3.5 h-3.5 text-blue-600" />
          <span className="text-xs font-semibold text-blue-900">
            Feedback
          </span>
        </div>
        <p className="text-xs text-black leading-relaxed ml-6">
          {apiResponse?.feedback || "No feedback available."}
        </p>
      </div>

      {/* Final Score Display - ALWAYS SHOWN */}
      <div className="mb-3 flex items-center justify-between p-3 bg-indigo-50 border border-indigo-200 rounded">
        <span className="text-xs font-semibold text-indigo-900">Final Score:</span>
        <span className="text-sm font-bold text-indigo-900">
          {apiResponse?.final_score !== undefined 
            ? apiResponse.final_score.toFixed(1)
            : apiResponse?.score?.percentage !== undefined
              ? apiResponse.score.percentage.toFixed(1)
              : "0.0"}
        </span>
      </div>

      {/* Evaluator Remarks - ALWAYS SHOWN */}
      <div className="mt-3 p-3 bg-indigo-50 border border-indigo-200 rounded">
        <div className="flex items-center gap-2 mb-1.5">
          <Award className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-xs font-semibold text-indigo-900">
            Evaluator Remarks
          </span>
        </div>
        <p className="text-xs text-black leading-relaxed ml-6">
          {remarks || "Evaluation completed."}
        </p>
      </div>
    </motion.div>
  );
}

export function EvaluationResultsList({ results, isLoading }) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-3" />
        <p className="text-xs text-slate-600">Evaluating answers...</p>
      </div>
    );
  }

  if (!results || results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 bg-slate-50 rounded-lg border border-slate-200">
        <FileText className="w-10 h-10 text-slate-300 mb-2" />
        <p className="text-xs text-slate-500 text-center">
          No evaluation results available.
        </p>
      </div>
    );
  }

  // Calculate overall statistics
  const totalScore = results.reduce((sum, r) => sum + (r.score?.obtained || 0), 0);
  const totalMax = results.reduce((sum, r) => sum + (r.score?.total || 0), 0);
  const overallPercentage = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Overall Summary */}
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 rounded-lg p-4 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold mb-1">Overall Evaluation</h3>
            <p className="text-xs opacity-90">
              {results.length} question{results.length !== 1 ? "s" : ""} evaluated
            </p>
          </div>

        </div>
      </div>

      {/* Individual Results */}
      {results.map((result, index) => (
        <EvaluationResultCard
          key={index}
          result={result}
          index={index}
          questionNumber={result.question_number || index + 1}
        />
      ))}
    </div>
  );
}
