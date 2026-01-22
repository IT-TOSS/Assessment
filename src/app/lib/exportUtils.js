/**
 * Export utilities for PDF and Excel generation
 */

import jsPDF from "jspdf";
import * as XLSX from "xlsx";

/**
 * Generate and download PDF report
 */
export function downloadPDFReport(evaluationResults, studentName = "", examName = "") {
  const doc = new jsPDF();
  let yPos = 20;

  // Title
  doc.setFontSize(18);
  doc.text("Evaluation Report", 105, yPos, { align: "center" });
  yPos += 10;

  // Student/Exam Info
  if (studentName || examName) {
    doc.setFontSize(12);
    if (examName) {
      doc.text(`Exam: ${examName}`, 20, yPos);
      yPos += 7;
    }
    if (studentName) {
      doc.text(`Student: ${studentName}`, 20, yPos);
      yPos += 7;
    }
    yPos += 3;
  }

  // Overall Summary
  const totalScore = evaluationResults.reduce(
    (sum, r) => sum + (r.score?.obtained || 0),
    0
  );
  const totalMax = evaluationResults.reduce(
    (sum, r) => sum + (r.score?.total || 0),
    0
  );
  const overallPercentage =
    totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

  doc.setFontSize(14);
  doc.text("Overall Score", 20, yPos);
  yPos += 7;
  doc.setFontSize(12);
  doc.text(
    `Total: ${totalScore}/${totalMax} marks (${overallPercentage}%)`,
    20,
    yPos
  );
  yPos += 10;

  // Each Question Section
  evaluationResults.forEach((result, index) => {
    // Check if we need a new page
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    // Question Header
    doc.setFontSize(14);
    doc.text(
      `Question ${result.question_number || index + 1}`,
      20,
      yPos
    );
    yPos += 7;

    // Question Text
    doc.setFontSize(10);
    const questionLines = doc.splitTextToSize(
      result.question || "N/A",
      170
    );
    doc.text(questionLines, 20, yPos);
    yPos += questionLines.length * 5 + 3;

    // Score
    doc.setFontSize(11);
    doc.text(
      `Score: ${result.score?.obtained || 0}/${result.score?.total || 0} (${result.score?.percentage || 0}%)`,
      20,
      yPos
    );
    yPos += 7;

    // Concept Coverage Table
    if (result.concepts_expected && result.concepts_expected.length > 0) {
      doc.setFontSize(10);
      doc.text("Concept Coverage:", 20, yPos);
      yPos += 6;

      // Table header
      doc.setFontSize(9);
      doc.text("Concept", 20, yPos);
      doc.text("Covered", 150, yPos);
      yPos += 5;

      // Table rows
      result.concepts_expected.forEach((concept) => {
        const conceptText =
          typeof concept === "string" ? concept : concept.concept;
        const isCovered = result.concepts_covered.some(
          (c) =>
            (typeof c === "string" ? c : c.concept) === conceptText &&
            c.matched !== false
        );

        doc.text(conceptText.substring(0, 50), 20, yPos);
        doc.text(isCovered ? "Yes" : "No", 150, yPos);
        yPos += 5;

        if (yPos > 280) {
          doc.addPage();
          yPos = 20;
        }
      });
      yPos += 3;
    }

    // Remarks
    if (result.remarks) {
      doc.setFontSize(10);
      const remarkLines = doc.splitTextToSize(
        `Remarks: ${result.remarks}`,
        170
      );
      doc.text(remarkLines, 20, yPos);
      yPos += remarkLines.length * 5 + 5;
    }

    yPos += 5; // Space between questions
  });

  // Save PDF
  const fileName = `Evaluation_Report_${new Date().toISOString().split("T")[0]}.pdf`;
  doc.save(fileName);
}

/**
 * Generate and download Excel report
 * @param {Array} evaluationResults - Evaluation results from Step 5
 * @param {Array} mappedData - Mapped data from Step 4 (optional)
 * @param {String} studentName - Student name (optional)
 * @param {String} examName - Exam name (optional)
 */
export function downloadExcelReport(evaluationResults, mappedData = null, studentName = "", examName = "") {
  console.log("📊 Excel Export - Selected/Evaluated Questions:", evaluationResults.length);
  console.log("📊 Excel Export - Evaluation Results:", JSON.stringify(evaluationResults, null, 2));
  console.log("📊 Excel Export - Mapped Data (for reference only):", mappedData ? mappedData.length + " items" : "None");
  console.log("📊 Excel Export - Will export ONLY selected questions from Step 5 (Results)");

  // Helper function to build Excel row with simplified format
  function buildExcelRow(mappedItem, result, index) {
    // Use mappedItem data from Step 4 (Review & Select) for question, model_answer, student_answer
    // Use result data from Step 5 (Results) for evaluation metrics
    const concepts_expected = result?.concepts_expected || [];
    const concepts_covered = result?.concepts_covered || [];
    const coveredCount = concepts_covered.filter(
      (c) => c.matched !== false
    ).length;

    // Extract raw response data if available
    const rawResponse = result?.raw_response || {};
    const layer1Details = rawResponse.layer_1_details || {};
    const layer2Details = rawResponse.layer_2_details || {};
    const layer3Details = rawResponse.layer_3_details || {};

    // Get Final Score
    const finalScore = rawResponse.final_score !== undefined 
      ? rawResponse.final_score 
      : result?.score?.percentage !== undefined 
        ? result.score.percentage 
        : "N/A";

    // Get Layer 1 metrics
    const similarityLevel = layer1Details.similarity_level || rawResponse.semantic_similarity_level || "N/A";
    const similarityPercentage = layer1Details.similarity_percentage !== undefined 
      ? layer1Details.similarity_percentage 
      : rawResponse.semantic_similarity !== undefined 
        ? (rawResponse.semantic_similarity * 100).toFixed(2)
        : "N/A";
    const similarityScore = layer1Details.similarity_score !== undefined 
      ? layer1Details.similarity_score 
      : rawResponse.semantic_similarity !== undefined 
        ? rawResponse.semantic_similarity 
        : rawResponse.semantic_similarity_raw !== undefined
          ? rawResponse.semantic_similarity_raw
          : "N/A";

    // Get Layer 2 metrics
    const conceptPercentage = layer2Details.concept_percentage !== undefined 
      ? layer2Details.concept_percentage 
      : rawResponse.concept_coverage_score !== undefined 
        ? (rawResponse.concept_coverage_score * 100).toFixed(2)
        : "N/A";
    const conceptScore = layer2Details.concept_score !== undefined 
      ? layer2Details.concept_score 
      : rawResponse.concept_coverage_score !== undefined 
        ? rawResponse.concept_coverage_score 
        : rawResponse.concept_coverage_raw !== undefined
          ? rawResponse.concept_coverage_raw
          : "N/A";

    // Get Layer 3 metrics
    const accuracy = layer3Details.accuracy !== undefined ? layer3Details.accuracy : "N/A";
    const clarity = layer3Details.clarity !== undefined ? layer3Details.clarity : "N/A";
    const completeness = layer3Details.completeness !== undefined ? layer3Details.completeness : "N/A";
    const layer3FinalScore = layer3Details.final_score !== undefined ? layer3Details.final_score : "N/A";

    // Build Evaluation Metrics as a formatted string
    const evaluationMetrics = [
      `Layer 1 - Similarity Level: ${similarityLevel}`,
      `Layer 1 - Similarity Percentage: ${similarityPercentage}%`,
      `Layer 1 - Similarity Score: ${similarityScore}`,
      `Layer 2 - Concept Percentage: ${conceptPercentage}%`,
      `Layer 2 - Concept Score: ${conceptScore}`,
      `Layer 3 - Accuracy: ${accuracy}`,
      `Layer 3 - Clarity: ${clarity}`,
      `Layer 3 - Completeness: ${completeness}`,
      `Layer 3 - Final Score: ${layer3FinalScore}`,
      `Score Obtained: ${result?.score?.obtained || 0}`,
      `Score Total: ${result?.score?.total || 0}`,
      `Score Percentage: ${result?.score?.percentage !== undefined ? `${result.score.percentage}%` : "N/A"}`,
      `Total Concepts: ${concepts_expected.length}`,
      `Concepts Covered: ${coveredCount}`,
      `Concepts Missing: ${concepts_expected.length - coveredCount}`,
    ].join("\n");

    // Build simplified row with only required columns
    const row = {
      "question number": mappedItem.question_number || result?.question_number || index + 1,
      "modalAnswer": mappedItem.model_answer || result?.model_answer || "Not found",
      "student answer": mappedItem.student_answer || result?.student_answer || "Not found",
      "Evaluation Metrics": evaluationMetrics,
      "Final Score": finalScore,
      "Feedback": rawResponse.feedback || result?.feedback || "N/A",
      "Evaluator Remarks": result?.remarks || "N/A",
    };

    return row;
  }

  // IMPORTANT: Only export SELECTED/EVALUATED questions from Step 5 (Results)
  // Do NOT export all mappedData from Review & Select step
  
  // Create a map of mappedData by question_number for quick lookup (only for getting question/model/student answers)
  const mappedDataMap = new Map();
  if (mappedData && Array.isArray(mappedData)) {
    mappedData.forEach((item) => {
      const qNum = String(item.question_number || (item.question_number === 0 ? "0" : ""));
      if (qNum && qNum !== "undefined" && qNum !== "null") {
        mappedDataMap.set(qNum, item);
      }
    });
  }

  // Prepare data for Excel - ONLY from evaluationResults (selected questions)
  let excelData = [];
  
  if (evaluationResults && Array.isArray(evaluationResults) && evaluationResults.length > 0) {
    // Only process questions that were evaluated (selected in Step 5)
    excelData = evaluationResults.map((result, index) => {
      // Try to get mapped data for this question (for better question/model/student answer)
      const qNum = String(result.question_number || (result.question_number === 0 ? "0" : ""));
      let mappedItem = mappedDataMap.get(qNum);
      
      // If not found by question_number, try to find by question text
      if (!mappedItem && mappedData && Array.isArray(mappedData)) {
        const questionText = result.question || "";
        mappedItem = mappedData.find(item => item.question === questionText);
      }
      
      // Use mappedItem if available, otherwise use data from result
      const finalMappedItem = mappedItem || {
        question_number: result.question_number || index + 1,
        question: result.question || "N/A",
        model_answer: result.model_answer || "N/A",
        student_answer: result.student_answer || "N/A",
      };
      
      return buildExcelRow(finalMappedItem, result, index);
    });
  }

  console.log("📊 Excel Export - Excel Data (Selected Questions Only):", excelData.length, "rows");
  if (excelData.length > 0) {
    console.log("📊 Excel Export - First Row Sample:", excelData[0]);
  }

  // Create workbook
  const wb = XLSX.utils.book_new();

  // Summary sheet
  const totalScore = evaluationResults.reduce(
    (sum, r) => sum + (r.score?.obtained || 0),
    0
  );
  const totalMax = evaluationResults.reduce(
    (sum, r) => sum + (r.score?.total || 0),
    0
  );
  const overallPercentage =
    totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

  const summaryData = [
    ["Evaluation Report Summary"],
    examName ? ["Exam", examName] : [],
    studentName ? ["Student", studentName] : [],
    [],
    ["Total Questions", evaluationResults.length],
    ["Total Score", `${totalScore}/${totalMax}`],
    ["Overall Percentage", `${overallPercentage}%`],
  ];

  const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);

  // Detailed results sheet - Always create with data FIRST (so it's the active sheet)
  if (excelData.length > 0) {
    const ws = XLSX.utils.json_to_sheet(excelData);
    // Add Detailed Results sheet first (will be the active/default sheet)
    XLSX.utils.book_append_sheet(wb, ws, "Detailed Results");
  } else {
    // Create empty sheet with headers if no data
    const headers = ["question number", "modalAnswer", "student answer", "Evaluation Metrics", "Final Score", "Feedback", "Evaluator Remarks"];
    const emptyWs = XLSX.utils.aoa_to_sheet([headers]);
    XLSX.utils.book_append_sheet(wb, emptyWs, "Detailed Results");
    console.warn("⚠️ No data to export - created empty Detailed Results sheet with headers");
  }
  
  // Add Summary sheet second
  XLSX.utils.book_append_sheet(wb, summaryWs, "Summary");

  // Save Excel file
  const fileName = `Evaluation_Report_${new Date().toISOString().split("T")[0]}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
