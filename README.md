# AI Answer Evaluation System (Assessment Portal)

---

## What is the Project?

**Assessment Portal** is a web app that evaluates student answers using AI. Teachers upload:

1. **Question paper** (PDF/image)  
2. **Model answers** (JSON or PDF)  
3. **Student answers** (PDF, max 15 pages)

The app extracts text via **OCR**, pulls out **questions** and **answers** with an external API, maps them, and runs **AI evaluation** (concept coverage, similarity, scores). Results can be edited, filtered, and exported to **Excel**.

| Stack | Role |
|-------|------|
| **Next.js 16** | Frontend + API routes (proxy to backend) |
| **React 19, Tailwind, Framer Motion** | UI |
| **External Flask backend** | OCR, extract-questions, extract-answers, evaluate-answer |


## How to Run

### 1. Prerequisites

- **Node.js** 18+
- **npm**
- **External backend** running (Flask on port 5003; see [How to Run External API](#how-to-run-external-api-flask-backend))

### 2. Install

```bash
cd assessment-portal
npm install
```

### 3. Environment

Create **`.env.local`** in the project root. Use the variables in [Environment Variables](#environment-variables). All API routes use these (with in-code fallbacks if missing).

### 4. Start the app

**Development:**

```bash
npm run dev
```

- App: **http://localhost:5011**
- Home: **/** → Landing  
- Evaluation: **/evaluation** → 5-step flow

**Production:**

```bash
npm run build
npm start
```

- Serves on **http://localhost:5011** (`-p 5011` in `package.json`).

### 5. Run the external backend

The app needs a Flask (or compatible) service that exposes:

- `POST /ocr-text` — OCR for PDF/images  
- `POST /api/extract-questions` — questions from text  
- `POST /api/extract-answers` — answers from text  
- `POST /api/evaluate-answer` — evaluate one Q + model + student answer  

See [How to Run External API (Flask Backend)](#how-to-run-external-api-flask-backend).

---

## File Structure

```
assessment-portal/
├── public/
│   ├── assessment_side.png
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
│
├── src/app/
│   ├── page.js                      # Home → <LandingPage />
│   ├── layout.js                    # Root layout
│   ├── globals.css
│   ├── favicon.ico
│   │
│   ├── evaluation/
│   │   ├── page.js                  # 5-step evaluation (main flow)
│   │   └── layout.js                # ToastProvider
│   │
│   ├── api/
│   │   ├── ocr/
│   │   │   ├── start/route.js       # POST – start OCR job → jobId
│   │   │   ├── status/route.js      # GET ?jobId= – poll status
│   │   │   ├── student-answer/      # POST – legacy sync OCR (deprecated)
│   │   │   │   ├── route.js
│   │   │   │   └── README.md
│   │   │   └── README.md            # OCR job API docs
│   │   ├── extract-questions/route.js   # POST { text } → external /api/extract-questions
│   │   ├── extract-answers/route.js     # POST { text } → external /api/extract-answers
│   │   ├── evaluate-answer/route.js     # POST { question, model_answer, student_answer }
│   │   ├── evaluate/route.js            # Legacy evaluate (different schema)
│   │   ├── pdf-to-text/route.js         # Legacy PDF→text
│   │   └── images/route.js              # GET – proxy backend /images/<name>
│   │
│   ├── lib/
│   │   ├── ocrJobClient.js          # extractTextFromPDFAsync, startOCRJob, pollOCRJobStatus
│   │   ├── ocrJobStore.js           # In-memory job store (createJob, getJob, updateJob)
│   │   ├── ocrProcessor.js          # processOCRJob → calls OCR_SERVICE_URL
│   │   ├── ocr.js                   # Legacy sync OCR (deprecated)
│   │   ├── websocketClient.js       # extractAnswersWithWebSocket (HTTP fallback)
│   │   ├── questionMapper.js        # mapQuestionsWithAnswers, formatForEvaluation
│   │   ├── exportUtils.js           # downloadExcelReport
│   │   ├── evaluation.js            # Evaluation helpers
│   │   └── reportGenerator.js       # HTML report (legacy)
│   │
│   ├── components/
│   │   ├── evaluation/
│   │   │   ├── StepIndicator.js     # Step 1–5 tabs
│   │   │   ├── StepCard.js          # Card wrapper per step
│   │   │   ├── FileUpload.js        # Drag-and-drop file input
│   │   │   ├── QuestionCard.js      # Questions list
│   │   │   ├── AnswerCard.js        # Answers list
│   │   │   ├── MappedQuestionCard.js
│   │   │   ├── EditableMappedQuestionCard.js
│   │   │   ├── EvaluationResultCard.js
│   │   │   ├── EvaluationResults.js
│   │   │   ├── OCRDisplay.js
│   │   │   ├── Toast.js
│   │   │   ├── ToastProvider.js
│   │   │   └── LandingPage.js
│   │   ├── Header.js
│   │   ├── Footer.js
│   │   ├── HeroSection.js
│   │   └── pdftotext.js
│   │
│   └── image/
│       └── assessment_side.png
│
├── .env.local                       # OCR_SERVICE_URL, EXTERNAL_* (create from docs)
├── .gitignore
├── jsconfig.json
├── next.config.mjs
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tsconfig.json
├── OCR_ARCHITECTURE.md              # OCR job design
└── README.md
```

---

## Flow of the Project

### High-level

```
┌─────────────┐     ┌──────────────────────────────────────────┐     ┌─────────────────┐
│   Browser   │     │         Next.js (localhost:5011)          │     │  Flask Backend  │
│  (React UI) │     │  /evaluation  +  /api/*  (proxy routes)   │     │   (:5003)       │
└──────┬──────┘     └─────────────────────┬────────────────────┘     └────────┬────────┘
       │                                  │                                  │
       │  1. Upload PDFs                  │                                  │
       │  2. Click Extract / Evaluate     │   POST /api/ocr/start             │
       │  3. Poll /api/ocr/status         │   GET  /api/ocr/status            │
       │  4. POST /api/extract-*          │ ────────────────────────────────> │ /ocr-text
       │  5. POST /api/evaluate-answer    │   POST /api/extract-questions     │
       │  6. Download Excel               │   POST /api/extract-answers   ──> │ /api/...
       │                                  │   POST /api/evaluate-answer  ──> │ /api/...
       │ <── JSON / Excel                 │ <── JSON                         │
       │                                  │                                  │
```

### 5-step user flow

| Step | Screen | User action | What runs (files / API) |
|------|--------|-------------|--------------------------|
| **1. Question** | `evaluation/page.js` | Upload question PDF → “Extract Question (OCR)” | `ocrJobClient.extractTextFromPDFAsync` → `/api/ocr/start` → poll `/api/ocr/status` → `ocrProcessor` → `OCR_SERVICE_URL`; then `POST /api/extract-questions` → `extractedQuestions` |
| **2. Model Answer** | same | JSON **or** PDF → “Extract” (if PDF) → “Save & Next” | If PDF: same OCR job flow → `POST /api/extract-answers` → `modelAnswerExtracted`. If JSON: `modelAnswer` only. |
| **3. Student Answer** | same | Upload student PDF (max 15) → “Extract Student Answer (OCR)” | Same OCR job flow → `POST /api/extract-answers`; store `extractedAnswers` |
| **4. Review & Select** | same | See mapped table; edit; select questions; “Evaluate” | `mapQuestionsWithAnswers` in `questionMapper.js`; `editedMappedData`, `selectedIndices` |
| **5. Results** | same | See results; “Excel” | For each **selected** row: `formatForEvaluation` → `POST /api/evaluate-answer` → `exportUtils.downloadExcelReport` |

### Data flow (simplified)

```
Question PDF     → OCR (async job) → raw text → /api/extract-questions → extractedQuestions[]
Model PDF/JSON   → OCR (if PDF)    → raw text → /api/extract-answers   → modelAnswerExtracted[] / modelAnswer
Student PDF      → OCR (async job) → raw text → /api/extract-answers   → extractedAnswers[]

extractedQuestions + modelAnswer/modelAnswerExtracted + extractedAnswers
    → mapQuestionsWithAnswers() → mappedData[]

User selects from mappedData
    → formatForEvaluation() → /api/evaluate-answer (per selected) → evaluationResults[]
    → downloadExcelReport(evaluationResults, mappedData) → Excel (only selected rows)
```

### API flow (Next.js → backend)

| Next.js route | Method | Forwards to (env) | Used in step |
|---------------|--------|-------------------|--------------|
| `/api/ocr/start` | POST | `OCR_SERVICE_URL` (via `ocrProcessor`) | 1, 2, 3 |
| `/api/ocr/status` | GET | — (in-memory `ocrJobStore`) | 1, 2, 3 |
| `/api/ocr/student-answer` | POST | `OCR_SERVICE_URL` | deprecated |
| `/api/extract-questions` | POST | `EXTERNAL_EXTRACT_QUESTIONS_API` | 1 |
| `/api/extract-answers` | POST | `EXTERNAL_EXTRACT_ANSWERS_API` | 2, 3 |
| `/api/evaluate-answer` | POST | `EXTERNAL_EVAL_API` | 5 |

---

## Environment Variables

Create `.env.local`. All Next.js API routes use these (with fallbacks in code if unset):

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_API_BASE_URL` | Base URL for backend (e.g. `http://192.168.1.5:5003`) |
| `API_BASE_URL` | Same for server-side |
| `OCR_SERVICE_URL` | Full OCR endpoint (e.g. `http://192.168.1.5:5003/ocr-text`) |
| `EXTERNAL_EXTRACT_ANSWERS_API` | e.g. `http://192.168.1.5:5003/api/extract-answers` |
| `EXTERNAL_EXTRACT_QUESTIONS_API` | e.g. `http://192.168.1.5:5003/api/extract-questions` |
| `EXTERNAL_EVAL_API` | e.g. `http://192.168.1.5:5003/api/evaluate-answer` |

---

## How to Run External API (Flask Backend)

The app expects a backend (e.g. Flask on port **5003**) with:

| Endpoint | Method | Body | Returns |
|----------|--------|------|---------|
| `/ocr-text` | POST | `multipart/form-data`, field `file` | `{ text }` or `{ raw_text }` or plain text |
| `/api/extract-questions` | POST | `{ "text": "..." }` | `{ questions: [...] }` or `{ Q1: {...}, ... }` |
| `/api/extract-answers` | POST | `{ "text": "..." }` | `{ answers: [...] }` or `{ Q1: { answer }, ... }` |
| `/api/evaluate-answer` | POST | `{ "question", "model_answer", "student_answer" }` | `{ final_score, layer_1_details, layer_2_details, layer_3_details, feedback, ... }` |

### Run Flask (example)

```bash
cd your-flask-backend
python -m venv venv
# Windows:   venv\Scripts\activate
# Linux/Mac: source venv/bin/activate
pip install -r requirements.txt
flask run --host=0.0.0.0 --port=5003
```

- Port **5003** must match `OCR_SERVICE_URL` and `EXTERNAL_*` in `.env.local`.
- Enable CORS for `http://localhost:5011` (and your frontend host if different).

---

## Quick Start

1. **Backend**: Run Flask on `:5003` with `/ocr-text`, `/api/extract-questions`, `/api/extract-answers`, `/api/evaluate-answer`.
2. **Frontend**: `npm install` → create `.env.local` → `npm run dev` → open **http://localhost:5011/evaluation**.
3. **Use**: Step 1 → 2 → 3 (upload + extract) → Step 4 (review, select) → Step 5 (evaluate, Excel).

---

## Troubleshooting

| Problem | Check |
|---------|--------|
| OCR never finishes / timeout | Use async OCR: `extractTextFromPDFAsync` → `/api/ocr/start` + `/api/ocr/status`. Verify `OCR_SERVICE_URL` and backend `/ocr-text`. |
| Cannot connect to extract-answers / evaluate | `.env.local`: `EXTERNAL_EXTRACT_ANSWERS_API`, `EXTERNAL_EVAL_API`; backend up; CORS; firewall. |
| OCR service unavailable | `OCR_SERVICE_URL`; backend `/ocr-text`; network from Next.js to backend. |
| Excel empty or partial | Only **selected** questions in Step 4 are evaluated and exported. Select and run Evaluate again. |
| `NEXT_PUBLIC_*` not applied | Restart `npm run dev` after editing `.env.local`. |
