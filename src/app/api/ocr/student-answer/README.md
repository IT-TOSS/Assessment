# OCR Student Answer API Route

## Endpoint
`POST /api/ocr/student-answer`

## Purpose
Extracts text from a student answer PDF using an external OCR service, preserving the exact original format (line breaks, spacing, structure).

## Request Format

**Content-Type:** `multipart/form-data`

**Form Field:**
- `file`: PDF file (required)

## Response Format

### Success Response
```json
{
  "status": "success",
  "source": "ocr-service",
  "raw_text": "<exact OCR output, unmodified>"
}
```

### Error Response
```json
{
  "status": "error",
  "message": "Human readable error message",
  "details": "Optional technical details (dev only)"
}
```

## Configuration

Set environment variable:
```env
OCR_SERVICE_URL=http://localhost:5000/ocr-text
```

If not set, defaults to `http://localhost:5000/ocr-text`

## Usage Example

```javascript
const formData = new FormData();
formData.append("file", pdfFile);

const response = await fetch("/api/ocr/student-answer", {
  method: "POST",
  body: formData,
});

const result = await response.json();
if (result.status === "success") {
  console.log(result.raw_text); // Exact OCR output
}
```

## Important Notes

- **No Text Modification**: The OCR text is returned EXACTLY as received from the OCR service
- **Format Preservation**: All line breaks, spacing, and structure are preserved
- **No Evaluation**: This endpoint only extracts text; evaluation is a separate step
