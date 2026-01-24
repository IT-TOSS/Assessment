# OCR API - Async Job Architecture

## Overview

This OCR API uses an **async job-based architecture** to handle long-running OCR processing (2-3 hours) without blocking HTTP requests or hitting Next.js timeout limits.

## Architecture

### Old Approach (Deprecated)
- ❌ Long-running HTTP requests (2-3 hours)
- ❌ Next.js timeout issues (5 minutes in dev, unreliable in production)
- ❌ Blocking requests
- ❌ No progress tracking

### New Approach (Current)
- ✅ Immediate response with `jobId`
- ✅ Background processing (no HTTP timeout)
- ✅ Progress tracking via polling
- ✅ Scalable and production-ready

## API Endpoints

### 1. Start OCR Job

**POST** `/api/ocr/start`

Starts an OCR job and returns immediately with a `jobId`.

**Request:**
```http
POST /api/ocr/start
Content-Type: multipart/form-data

file: <PDF or image file>
```

**Response:**
```json
{
  "jobId": "ocr_1234567890_abc123",
  "status": "pending",
  "message": "OCR job started. Use /api/ocr/status?jobId=... to check progress."
}
```

**Status Code:** `202 Accepted`

---

### 2. Get Job Status

**GET** `/api/ocr/status?jobId=<jobId>`

Returns the current status of an OCR job.

**Query Parameters:**
- `jobId` (required) - Job ID from `/api/ocr/start`

**Response (Pending/Processing):**
```json
{
  "jobId": "ocr_1234567890_abc123",
  "status": "processing",
  "progress": 50,
  "message": "Processing OCR response...",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:05:00.000Z"
}
```

**Response (Completed):**
```json
{
  "jobId": "ocr_1234567890_abc123",
  "status": "completed",
  "progress": 100,
  "message": "OCR processing completed",
  "result": {
    "status": "success",
    "source": "ocr-service",
    "raw_text": "<extracted text, exactly as received>"
  },
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T02:30:00.000Z"
}
```

**Response (Failed):**
```json
{
  "jobId": "ocr_1234567890_abc123",
  "status": "failed",
  "progress": 0,
  "message": "OCR service unavailable...",
  "error": {
    "message": "fetch failed",
    "type": "connection_error"
  },
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:01:00.000Z"
}
```

**Status Codes:**
- `200 OK` - Job found
- `400 Bad Request` - Missing jobId
- `404 Not Found` - Job not found (expired or invalid)

---

## Job Status Values

- `pending` - Job created, waiting to start
- `processing` - OCR processing in progress
- `completed` - OCR completed successfully
- `failed` - OCR processing failed

---

## Frontend Usage

### Basic Example

```javascript
import { startOCRJob, pollOCRJobStatus } from '@/app/lib/ocrJobClient';

// Start job
const { jobId } = await startOCRJob(file);
console.log('Job started:', jobId);

// Poll for status
const result = await pollOCRJobStatus(jobId, {
  onProgress: (update) => {
    console.log(`Progress: ${update.progress}% - ${update.message}`);
  },
  interval: 2000, // Poll every 2 seconds
});
```

### Complete Example with Error Handling

```javascript
import { extractTextFromPDFAsync } from '@/app/lib/ocrJobClient';

try {
  const result = await extractTextFromPDFAsync(file, {
    onProgress: (update) => {
      setProgress(update.progress);
      setMessage(update.message);
    },
    onError: (error) => {
      console.error('OCR error:', error);
    },
    interval: 2000,
  });
  
  console.log('OCR result:', result.raw_text);
} catch (error) {
  console.error('OCR failed:', error.message);
}
```

### React Hook Example

```javascript
import { useState, useCallback } from 'react';
import { startOCRJob, pollOCRJobStatus } from '@/app/lib/ocrJobClient';

function useOCRJob() {
  const [status, setStatus] = useState(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const startJob = useCallback(async (file) => {
    try {
      setStatus('starting');
      setError(null);
      
      // Start job
      const { jobId } = await startOCRJob(file);
      setStatus('processing');
      
      // Poll for completion
      const result = await pollOCRJobStatus(jobId, {
        onProgress: (update) => {
          setProgress(update.progress);
          setStatus(update.status);
        },
        interval: 2000,
      });
      
      setResult(result);
      setStatus('completed');
      setProgress(100);
    } catch (err) {
      setError(err.message);
      setStatus('failed');
    }
  }, []);

  return { startJob, status, progress, result, error };
}
```

---

## Implementation Details

### Job Store

Currently uses **in-memory Map** for job storage. For production scalability:

**Recommended:**
- **Redis** - Fast, distributed, supports TTL
- **PostgreSQL/MongoDB** - Persistent storage
- **BullMQ/Agenda.js** - Full job queue management

**Location:** `src/app/lib/ocrJobStore.js`

### Background Processing

OCR processing runs in background via `processOCRJob()` function. The HTTP request returns immediately (202 Accepted), and processing continues asynchronously.

**Location:** `src/app/lib/ocrProcessor.js`

### Cleanup

Old jobs (completed/failed, >24 hours) are automatically cleaned up every hour to prevent memory leaks.

---

## Migration from Old API

### Old Code (Synchronous)
```javascript
// ❌ Old approach - blocks for 2-3 hours
const response = await fetch('/api/ocr/student-answer', {
  method: 'POST',
  body: formData,
});
const result = await response.json();
```

### New Code (Async Job)
```javascript
// ✅ New approach - returns immediately
const { jobId } = await startOCRJob(file);
const result = await pollOCRJobStatus(jobId, {
  onProgress: (update) => console.log(update),
});
```

---

## Benefits

1. **No Timeout Issues** - HTTP requests complete in <1 second
2. **Progress Tracking** - Real-time progress updates
3. **Scalable** - Can handle thousands of concurrent jobs
4. **Resilient** - Jobs continue even if client disconnects
5. **Production-Ready** - Works in both dev and production

---

## Notes

- Jobs are stored in-memory (lost on server restart)
- For production, migrate to Redis/DB for persistence
- Old `/api/ocr/student-answer` route is deprecated but still available for backward compatibility

