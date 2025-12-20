"use client";

import { useCallback, useState, useRef, useEffect } from "react";
import jsPDF from "jspdf";
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import { saveAs } from "file-saver";
import Image from "next/image";
import assessmentImage from "../image/assessment_side.png"

export default function DashboardPage() {
  const [apiFile, setApiFile] = useState(null);
  const [apiIsLoading, setApiIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [apiResponse, setApiResponse] = useState("");
  const [pagesData, setPagesData] = useState(null);
  const [selectedPage, setSelectedPage] = useState(1);
  const [imageError, setImageError] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const validateFile = useCallback((file) => {
    if (!file) return false;
    
    // Check file type
    if (file.type !== "application/pdf") {
      setApiError("Only PDF files are allowed. Please select a .pdf file.");
      return false;
    }
    
    // Check file extension as additional validation
    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith(".pdf")) {
      setApiError("Only PDF files are allowed. Please select a .pdf file.");
      return false;
    }
    
    return true;
  }, []);

  const handleFileSelect = useCallback((file) => {
    if (validateFile(file)) {
      setApiFile(file);
      setApiError("");
      setApiResponse("");
    } else {
      setApiFile(null);
    }
  }, [validateFile]);

  const handleApiFileChange = useCallback(
    (event) => {
      const file = event.target.files?.[0] ?? null;
      handleFileSelect(file);
    },
    [handleFileSelect],
  );

  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);

      const file = event.dataTransfer.files?.[0] ?? null;
      handleFileSelect(file);
    },
    [handleFileSelect],
  );

  const handleApiSubmit = useCallback(
    async (event) => {
      event.preventDefault();

      if (!apiFile) {
        setApiError("Please select a PDF file first.");
        return;
      }

      if (!validateFile(apiFile)) {
        return;
      }

      try {
        setApiIsLoading(true);
        setApiError("");
        setApiResponse("");

        const formData = new FormData();
        formData.append("pdf", apiFile, apiFile.name);

        // No client-side timeout; allow very long-running requests (up to 5 minutes)
        // The API route has a 5-minute timeout configured
        const response = await fetch("/api/pdf-to-text", {
          method: "POST",
          body: formData,
          // Note: Browser fetch doesn't support timeout directly
          // The timeout is handled by the Next.js API route (5 minutes)
        });

        if (!response.ok) {
          let errorData;
          try {
            errorData = await response.json();
          } catch {
            const errorText = await response.text();
            throw new Error(
              `Request failed with status ${response.status}: ${errorText}`,
            );
          }
          
          // Format error message with hint if available
          let errorMessage = errorData.error || "Request failed.";
          if (errorData.details) {
            errorMessage += `. ${errorData.details}`;
          }
          if (errorData.hint) {
            errorMessage += ` ${errorData.hint}`;
          }
          throw new Error(errorMessage);
        }

        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const data = await response.json();
          setApiResponse(JSON.stringify(data, null, 2));
          
          // Parse and store page data if response has the expected structure
          if (data.success && Array.isArray(data.data) && data.data.length > 0) {
            setPagesData(data.data);
            setSelectedPage(1); // Select first page by default
          }
        } else {
          const text = await response.text();
          setApiResponse(text);
          setPagesData(null);
        }
      } catch (err) {
        console.error("API pdf-to-text error:", err);
        
        // Better error message handling
        let errorMessage = "Failed to call pdf-to-text API.";
        if (err?.message) {
          errorMessage = `Failed to call pdf-to-text API. Details: ${err.message}`;
          
          // Add helpful hints for timeout errors
          if (err.message.includes("timeout") || err.message.includes("Timeout")) {
            errorMessage += " Large PDFs (29+ pages) can take several minutes to process. Please try again.";
          }
        }
        
        setApiError(errorMessage);
      } finally {
        setApiIsLoading(false);
      }
    },
    [apiFile, validateFile],
  );

  const handleRemoveFile = useCallback(() => {
    setApiFile(null);
    setApiError("");
    setApiResponse("");
    setPagesData(null);
    setSelectedPage(1);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const currentPageData = pagesData?.find((page) => page.page === selectedPage);
  const imageUrl = currentPageData
    ? `/api/images?name=${encodeURIComponent(currentPageData.image)}`
    : null;

  // Reset image error when page changes
  useEffect(() => {
    setImageError(false);
  }, [selectedPage]);

  // Download PDF function
  const handleDownloadPDF = useCallback(() => {
    if (!pagesData || pagesData.length === 0) {
      setApiError("No data available to download. Please process a PDF first.");
      return;
    }

    try {
      // Get PDF info from first page
      const pdfName = pagesData[0]?.pdf_name || "PDF";
      const pdfId = pagesData[0]?.pdf_id || "";

      // Create new PDF document
      const doc = new jsPDF();
      
      // Set initial position
      let yPosition = 20;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 20;
      const maxWidth = pageWidth - (margin * 2);
      const lineHeight = 7;

      // Function to add text with word wrap
      const addText = (text, isBold = false, fontSize = 12) => {
        doc.setFontSize(fontSize);
        if (isBold) {
          doc.setFont(undefined, "bold");
        } else {
          doc.setFont(undefined, "normal");
        }
        
        // Split text into lines that fit the page width
        const lines = doc.splitTextToSize(text, maxWidth);
        
        // Check if we need a new page
        if (yPosition + (lines.length * lineHeight) > pageHeight - margin) {
          doc.addPage();
          yPosition = margin;
        }
        
        // Add each line
        lines.forEach((line) => {
          doc.text(line, margin, yPosition);
          yPosition += lineHeight;
        });
        
        // Add spacing after text block
        yPosition += 5;
      };

      // First line: PDF Name (bold, larger font)
      addText(`PDF Name: ${pdfName}`, true, 14);
      
      // Second line: PDF ID (bold)
      addText(`PDF ID: ${pdfId}`, true, 12);
      
      // Add separator
      yPosition += 5;
      
      // Then for each page: Page number and Text
      pagesData.forEach((page) => {
        // Page number (bold)
        addText(`Page ${page.page}`, true, 12);
        
        // Page text
        const pageText = page.text || "No text extracted";
        addText(pageText, false, 10);
        
        // Add spacing between pages
        yPosition += 5;
      });

      // Generate filename with timestamp
      const sanitizedPdfName = pdfName.replace(/[^a-z0-9]/gi, "_").substring(0, 30);
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `${sanitizedPdfName}_${timestamp}.pdf`;

      // Download the PDF
      doc.save(filename);
    } catch (error) {
      console.error("Error generating PDF file:", error);
      setApiError("Failed to generate PDF file. Please try again.");
    }
  }, [pagesData]);

  // Download Word function
  const handleDownloadWord = useCallback(async () => {
    if (!pagesData || pagesData.length === 0) {
      setApiError("No data available to download. Please process a PDF first.");
      return;
    }

    try {
      // Get PDF info from first page
      const pdfName = pagesData[0]?.pdf_name || "PDF";
      const pdfId = pagesData[0]?.pdf_id || "";

      // Create paragraphs array
      const paragraphs = [];

      // First line: PDF Name (bold, larger font)
      paragraphs.push(
        new Paragraph({
          text: `PDF Name: ${pdfName}`,
          heading: HeadingLevel.HEADING_1,
          spacing: { after: 200 },
        })
      );

      // Second line: PDF ID (bold)
      paragraphs.push(
        new Paragraph({
          text: `PDF ID: ${pdfId}`,
          heading: HeadingLevel.HEADING_2,
          spacing: { after: 200 },
        })
      );

      // Add separator
      paragraphs.push(
        new Paragraph({
          text: "",
          spacing: { after: 200 },
        })
      );

      // Then for each page: Page number and Text
      pagesData.forEach((page) => {
        // Page number (bold)
        paragraphs.push(
          new Paragraph({
            text: `Page ${page.page}`,
            heading: HeadingLevel.HEADING_3,
            spacing: { before: 200, after: 200 },
          })
        );

        // Page text
        const pageText = page.text || "No text extracted";
        // Split text into paragraphs for better formatting
        const textLines = pageText.split("\n").filter((line) => line.trim());
        
        if (textLines.length > 0) {
          textLines.forEach((line) => {
            paragraphs.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: line.trim(),
                    size: 22, // 11pt
                  }),
                ],
                spacing: { after: 100 },
              })
            );
          });
        } else {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: pageText,
                  size: 22,
                }),
              ],
              spacing: { after: 200 },
            })
          );
        }

        // Add spacing between pages
        paragraphs.push(
          new Paragraph({
            text: "",
            spacing: { after: 300 },
          })
        );
      });

      // Create document
      const doc = new Document({
        sections: [
          {
            properties: {},
            children: paragraphs,
          },
        ],
      });

      // Generate filename with timestamp
      const sanitizedPdfName = pdfName.replace(/[^a-z0-9]/gi, "_").substring(0, 30);
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `${sanitizedPdfName}_${timestamp}.docx`;

      // Generate and download the Word document
      const blob = await Packer.toBlob(doc);
      saveAs(blob, filename);
    } catch (error) {
      console.error("Error generating Word file:", error);
      setApiError("Failed to generate Word file. Please try again.");
    }
  }, [pagesData]);

  return (
    <div className="min-h-screen bg-linear-to-br from-zinc-50 via-white to-zinc-50 px-4 py-8 text-zinc-900">
      <div className="mx-auto w-full max-w-4xl">
        {/* Header Section */}
        <div className="mb-8 text-center">
          <h1 className="mb-3 text-4xl font-bold tracking-tight text-zinc-900 md:text-5xl">
          OCR Extraction
          </h1>
          <p className="mx-auto max-w-2xl text-base text-zinc-600 md:text-lg">
            Convert your PDF documents to text with ease. Simply upload a PDF
            file and get instant text extraction.
          </p>
        </div>

        {/* Intro: How it works + illustration */}
        <section className="mb-8 rounded-2xl bg-white p-6 shadow-lg shadow-zinc-200/50 md:p-8">
          <div className="flex flex-col items-center gap-8 md:flex-row">
            {/* Left: interaction / instructions */}
            <div className="w-full flex-1 space-y-3 text-left">
              <h2 className="text-xl font-semibold text-zinc-900 md:text-2xl">
                How it works
              </h2>
              <p className="text-sm text-zinc-600 md:text-base">
                Follow these simple steps to convert your PDF into clean, readable text.
              </p>
              <ul className="space-y-2 text-sm text-zinc-700 md:text-base">
                <li className="flex items-start gap-2">
                  <span className="mt-1 text-blue-600">•</span>
                  <span>
                    Upload a PDF file using the drag-and-drop area or click to browse.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 text-blue-600">•</span>
                  <span>Only PDF files (.pdf) are accepted.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 text-blue-600">•</span>
                  <span>Click &quot;Convert to Text&quot; to process your document.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 text-blue-600">•</span>
                  <span>View the extracted text in the response area below.</span>
                </li>
              </ul>
              <p className="text-xs text-zinc-500 md:text-sm">
                For the best results, please upload a <strong>clear and clean PDF</strong>
                &nbsp;(sharp text, not blurry photos).
              </p>
              <p className="text-xs text-zinc-500 md:text-sm">
                  Please wait while we process your PDF.
                <strong> Processing time depends on the number of pages in the PDF.</strong>
              </p>
            </div>

            {/* Right: banner image */}
            <div className="w-full flex-1">
              <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 aspect-[4/3]">
                <Image
                  src={assessmentImage}
                  alt="Illustration of PDF conversion workflow"
                  fill
                  className="object-cover"
                  sizes="(min-width: 768px) 50vw, 100vw"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Main Upload Card */}
        <div className="rounded-2xl bg-white p-6 shadow-lg shadow-zinc-200/50 md:p-8">
          {/* Drag and Drop Area */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative mb-6 rounded-xl border-2 border-dashed transition-all duration-200 ${
              isDragging
                ? "border-blue-500 bg-blue-50"
                : apiFile
                  ? "border-green-500 bg-green-50/30"
                  : "border-zinc-300 bg-zinc-50/50 hover:border-zinc-400 hover:bg-zinc-100/50"
            }`}
          >
            <input
              ref={fileInputRef}
              id="api-pdf-input"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleApiFileChange}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              {apiFile ? (
                <>
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                    <svg
                      className="h-8 w-8 text-green-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <p className="mb-2 text-lg font-semibold text-zinc-900">
                    {apiFile.name}
                  </p>
                  <p className="mb-4 text-sm text-zinc-600">
                    {(apiFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="text-sm font-medium text-red-600 hover:text-red-700 transition-colors"
                  >
                    Remove file
                  </button>
                </>
              ) : (
                <>
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
                    <svg
                      className="h-8 w-8 text-zinc-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      />
                    </svg>
                  </div>
                  <p className="mb-2 text-lg font-semibold text-zinc-900">
                    {isDragging
                      ? "Drop your PDF file here"
                      : "Choose PDF file or drag and drop"}
                  </p>
                  <p className="text-sm text-zinc-500">
                    Only <strong className="text-zinc-700">.pdf</strong> files
                    are allowed <strong className="text-zinc-700">max 29 pages</strong> pages.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <form onSubmit={handleApiSubmit} className="mb-6">
            <button
              type="submit"
              disabled={apiIsLoading || !apiFile}
              className="w-full rounded-lg bg-linear-to-r from-zinc-900 to-zinc-800 px-6 py-3.5 text-base font-semibold text-white shadow-md transition-all duration-200 hover:from-zinc-800 hover:to-zinc-700 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-md"
            >
              {apiIsLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    className="h-5 w-5 animate-spin text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Processing...
                </span>
              ) : (
                "Convert to Text"
              )}
            </button>
          </form>

          {/* Error Message */}
          {apiError && (
            <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4">
              <div className="flex items-start gap-3">
                <svg
                  className="h-5 w-5 shrink-0 text-red-600 mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="text-sm font-medium text-red-800">{apiError}</p>
              </div>
            </div>
          )}

          {/* Pages Display Section */}
          {pagesData && pagesData.length > 0 && (
            <div className="mb-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-zinc-900">
                  PDF Pages
                </h3>
                <p className="text-sm text-zinc-600">
                  PDF: <span className="font-medium">{pagesData[0].pdf_name}</span>
                </p>
              </div>

              {/* Page Navigation */}
              <div className="flex flex-wrap gap-2">
                {pagesData.map((page) => (
                  <button
                    key={page.page}
                    onClick={() => setSelectedPage(page.page)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
                      selectedPage === page.page
                        ? "bg-zinc-900 text-white shadow-md"
                        : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                    }`}
                  >
                    Page {page.page}
                  </button>
                ))}
              </div>

              {/* Selected Page Content */}
              {currentPageData && (
                <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6">
                  <div className="flex items-center justify-between border-b pb-3">
                    <h4 className="text-base font-semibold text-zinc-900">
                      Page {currentPageData.page}
                    </h4>
                    <span className="text-xs text-zinc-500">
                      {currentPageData.pdf_name}
                    </span>
                  </div>

                  {/* Image Displa  y */}
                  {imageUrl && (
                    <div className="space-y-2">
                      <h5 className="text-sm font-medium text-zinc-700">
                        Page Image
                      </h5>
                      <div className="flex justify-center rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                        {imageError ? (
                          <div className="flex flex-col items-center justify-center py-8 text-center">
                            <svg
                              className="h-12 w-12 text-zinc-400 mb-2"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                              />
                            </svg>
                            <p className="text-sm text-zinc-500">
                              Image not available
                            </p>
                          </div>
                        ) : (
                          <img
                            src={imageUrl}
                            alt={`Page ${currentPageData.page} of ${currentPageData.pdf_name}`}
                            className="max-h-[600px] max-w-full rounded-lg shadow-md"
                            onError={() => setImageError(true)}
                            onLoad={() => setImageError(false)}
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Extracted Text */}
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium text-zinc-700">
                      Extracted Text
                    </h5>
                    <div className="max-h-96 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                      <pre className="whitespace-pre-wrap wrap-break-word text-sm text-zinc-800">
                        {currentPageData.text || "No text extracted"}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* API Response Section (Raw JSON) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900">
                Download Here 
              </h3>
              {apiResponse && pagesData && pagesData.length > 0 && (
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleDownloadPDF}
                    className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:bg-red-700 hover:shadow-lg"
                  >
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    Download PDF
                  </button>
                  <button
                    onClick={handleDownloadWord}
                    className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:bg-blue-700 hover:shadow-lg"
                  >
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    Download Word
                  </button>
                </div>
              )}
            </div>
            {/* <div className="max-h-96 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              {apiResponse ? (
                <pre className="whitespace-pre-wrap wrap-break-word text-sm text-zinc-800 font-mono">
                  {apiResponse}
                </pre>
              ) : (
                <p className="text-center text-sm text-zinc-500 py-8">
                  No response yet. Select a PDF and click the button above to see
                  the output from{" "}
                  <code className="rounded bg-zinc-200 px-1.5 py-0.5 text-xs font-mono">
                    /pdf-to-text
                  </code>
                  .
                </p>
              )}
            </div> */}
          </div>
        </div>

      </div>
    </div>
  );
}


