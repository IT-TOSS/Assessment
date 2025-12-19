from flask import Flask, request, jsonify, send_from_directory
from pdf2image import convert_from_path
from openai import OpenAI
from pathlib import Path
import base64
import uuid
import mysql.connector

from app.config import POPPLER_PATH, DPI, get_db_connection

# ---------------- CONFIG ----------------

UPLOAD_DIR = Path("uploads")
IMAGES_DIR = Path("images")
TEXTS_DIR = Path("texts")

UPLOAD_DIR.mkdir(exist_ok=True)
IMAGES_DIR.mkdir(exist_ok=True)
TEXTS_DIR.mkdir(exist_ok=True)

# LM Studio
# LMSTUDIO_BASE_URL = "http://192.168.29.62:1234/v1"
LMSTUDIO_BASE_URL = "http://192.168.1.5:1234/v1"

LMSTUDIO_API_KEY = "lm-studio"
# MODEL_NAME = "Gemma 3 27B Instruct"
MODEL_NAME = "google/gemma-3-4b"

client = OpenAI(
    base_url=LMSTUDIO_BASE_URL,
    api_key=LMSTUDIO_API_KEY
)


# ---------------- DATABASE (MySQL using config.DB_CONFIG) ----------------
def init_db():
    """
    Initialize MySQL database and table to store OCR results.
    Creates the database if it doesn't exist, then creates the table.

    Uses connection details from app.config (host=localhost, user=root, password='', database=assessment).
    """
    from app.config import DB_CONFIG
    
    # First, connect without database to create it if needed
    try:
        conn_no_db = mysql.connector.connect(
            host=DB_CONFIG["host"],
            user=DB_CONFIG["user"],
            password=DB_CONFIG["password"],
        )
        cur_no_db = conn_no_db.cursor()
        cur_no_db.execute(f"CREATE DATABASE IF NOT EXISTS {DB_CONFIG['database']}")
        conn_no_db.commit()
        cur_no_db.close()
        conn_no_db.close()
        print(f"✅ Database '{DB_CONFIG['database']}' ensured")
    except Exception as e:
        print(f"⚠️  Could not create database (may already exist): {e}")
    
    # Now connect to the database and create table
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # Drop unique constraint if it exists (for migration)
        try:
            cur.execute("ALTER TABLE ocr_results DROP INDEX unique_pdf_page")
        except:
            pass  # Index doesn't exist, that's fine
        
        # Add pdf_name column if it doesn't exist (for migration)
        try:
            cur.execute("ALTER TABLE ocr_results ADD COLUMN pdf_name VARCHAR(255)")
        except:
            pass  # Column already exists, that's fine
        
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS ocr_results (
                id INT AUTO_INCREMENT PRIMARY KEY,
                pdf_id VARCHAR(64) NOT NULL,
                pdf_name VARCHAR(255),
                page INT NOT NULL,
                image_name VARCHAR(255),
                text_file_name VARCHAR(255),
                text LONGTEXT,
                UNIQUE KEY unique_pdf_page (pdf_id, page)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            """
        )
        conn.commit()
        conn.close()
        print("✅ Table 'ocr_results' ensured")
    except Exception as e:
        print(f"❌ Error creating table: {e}")
        raise


# Initialize database on startup
try:
    init_db()
except Exception as e:
    print(f"⚠️  Database initialization warning: {e}")


# ---------------- HELPERS ----------------
def encode_image(image_path: Path) -> str:
    data = image_path.read_bytes()
    b64 = base64.b64encode(data).decode()
    return f"data:image/png;base64,{b64}"


def ensure_table_exists():
    """Ensure the ocr_results table exists, create if it doesn't."""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS ocr_results (
                id INT AUTO_INCREMENT PRIMARY KEY,
                pdf_id VARCHAR(64) NOT NULL,
                pdf_name VARCHAR(255),
                page INT NOT NULL,
                image_name VARCHAR(255),
                text_file_name VARCHAR(255),
                text LONGTEXT,
                UNIQUE KEY unique_pdf_page (pdf_id, page)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            """
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"⚠️  Error ensuring table exists: {e}")


def save_to_db(pdf_id: str, pdf_name: str, page: int, image_name: str, text_file_name: str, text: str) -> None:
    """
    Save one page of OCR results into MySQL 'ocr_results' table.
    pdf_id: Unique identifier for this upload (same for all pages)
    pdf_name: Original PDF filename
    """
    # Ensure table exists before saving
    ensure_table_exists()
    
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO ocr_results (pdf_id, pdf_name, page, image_name, text_file_name, text)
        VALUES (%s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            image_name = VALUES(image_name),
            text_file_name = VALUES(text_file_name),
            text = VALUES(text)
        """,
        (pdf_id, pdf_name, page, image_name, text_file_name, text),
    )
    conn.commit()
    conn.close()


def get_pdf_data_from_db(pdf_id: str, page: int = None):
    """
    Retrieve PDF data from MySQL database using pdf_id (unique per upload).
    
    Args:
        pdf_id: The unique PDF ID (UUID) for this upload
        page: Optional page number. If None, returns all pages.
    
    Returns:
        List of dicts with id, pdf_id, pdf_name, page, image_name, text_file_name, text
    """
    conn = get_db_connection()
    cur = conn.cursor()
    
    if page is not None:
        # Get specific page
        cur.execute(
            """
            SELECT id, pdf_id, pdf_name, page, image_name, text_file_name, text
            FROM ocr_results
            WHERE pdf_id = %s AND page = %s
            """,
            (pdf_id, page),
        )
    else:
        # Get all pages for this pdf_id
        cur.execute(
            """
            SELECT id, pdf_id, pdf_name, page, image_name, text_file_name, text
            FROM ocr_results
            WHERE pdf_id = %s
            ORDER BY page
            """,
            (pdf_id,),
        )
    
    rows = cur.fetchall()
    conn.close()
    
    # Convert tuples to dicts
    results = []
    for row in rows:
        results.append({
            "id": row[0],
            "pdf_id": row[1],
            "pdf_name": row[2],
            "page": row[3],
            "image_name": row[4],
            "text_file_name": row[5],
            "text": row[6],
        })
    
    return results

def ocr_image(image_path: Path) -> str:
    data_url = encode_image(image_path)

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "system",
                "content": "You are an OCR assistant. Extract all readable text from the image."
            },
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Extract all readable text."},
                    {"type": "image_url", "image_url": {"url": data_url}}
                ]
            }
        ],
        max_tokens=2048
    )

    return response.choices[0].message.content or ""


# ---------------- API ----------------
app = Flask(__name__)


@app.route("/pdf-to-text", methods=["POST"])
def pdf_to_text():
    """
    Accept a PDF file, convert each page to an image, run OCR to get text,
    save text into a .txt file, and store image/text file names plus text
    into the MySQL database (using config.py credentials).
    
    Stores the original PDF filename in the database as pdf_id.
    """
    if "pdf" not in request.files:
        return jsonify({"error": "PDF file required"}), 400

    pdf_file = request.files["pdf"]
    pdf_name = pdf_file.filename or "uploaded.pdf"  # Original PDF filename
    pdf_id = str(uuid.uuid4())  # Unique ID for this upload (same for all pages)

    pdf_path = UPLOAD_DIR / f"{pdf_id}.pdf"
    pdf_file.save(pdf_path)

    print(f"📄 Received PDF -> saved as: {pdf_path.name}")
    print(f"📝 PDF Name: {pdf_name}, PDF ID (unique): {pdf_id}")

    page = 1
    results = []

    while True:
        print(f"➡️  Processing page {page}...")

        try:
            images = convert_from_path(
                pdf_path,
                dpi=DPI,
                first_page=page,
                last_page=page,
                fmt="png",
                poppler_path=POPPLER_PATH,
            )
        except Exception as exc:
            # Hard error while talking to poppler / reading PDF
            print(f"❌ Error while converting page {page}: {exc}")
            return jsonify({"success": False, "error": str(exc)}), 500

        if not images:
            print("⚠️  No more images returned from pdf2image, stopping.")
            break

        image_path = IMAGES_DIR / f"{pdf_id}_page_{page}.png"
        images[0].save(image_path)
        print(f"🖼️  Saved image: {image_path.name}")

        # OCR using LM Studio
        try:
            text = ocr_image(image_path)
        except Exception as exc:
            print(f"❌ Error during OCR for image {image_path.name}: {exc}")
            return jsonify({"success": False, "error": f"OCR failed: {exc}"}), 500

        print(f"🔤 OCR completed for image: {image_path.name}")

        # Save text file
        text_file = TEXTS_DIR / f"{pdf_id}_page_{page}.txt"
        text_file.write_text(text, encoding="utf-8")
        print(f"📁 Saved text file: {text_file.name}")

        # Save to MySQL DB with unique pdf_id (same for all pages) and pdf_name
        try:
            save_to_db(pdf_id, pdf_name, page, image_path.name, text_file.name, text)
        except Exception as exc:
            print(f"❌ Error while saving to DB for page {page}: {exc}")
            return jsonify({"success": False, "error": f"DB save failed: {exc}"}), 500

        print(f"💾 Stored to DB -> pdf_id={pdf_id}, pdf_name={pdf_name}, page={page}")

        results.append(
            {
                "pdf_id": pdf_id,
                "pdf_name": pdf_name,
                "page": page,
                "image": image_path.name,
                "text_file": text_file.name,
                "text": text,
            }
        )

        page += 1

    print(f"✅ Finished processing PDF {pdf_path.name}. Total pages: {len(results)}")

    return jsonify({"success": True, "data": results})


@app.route("/images/<filename>", methods=["GET"])
def serve_image(filename):
    """Serve images from the IMAGES_DIR directory."""
    try:
        return send_from_directory(str(IMAGES_DIR), filename)
    except Exception as e:
        return jsonify({"error": f"Image not found: {str(e)}"}), 404


@app.route("/get-pdf-data", methods=["GET", "POST"])
def get_pdf_data():
    """
    Retrieve PDF data by PDF name/ID and optionally by page number.
    
    GET: /get-pdf-data?pdf_id=xxx&page=1
    POST: {"pdf_id": "xxx", "page": 1}  (page is optional)
    
    Returns:
        - pdf_name: The PDF ID/name
        - pdf_pages: List of all available pages for this PDF
        - page_data: The text content for the requested page (or all pages if page not specified)
    """
    # Support both GET (query params) and POST (JSON body)
    if request.method == "GET":
        pdf_id = request.args.get("pdf_id")
        page = request.args.get("page", type=int)  # None if not provided
    else:  # POST
        data = request.get_json() or {}
        pdf_id = data.get("pdf_id")
        page = data.get("page")  # Can be None
    
    if not pdf_id:
        return jsonify({"error": "pdf_id is required"}), 400
    
    print(f"🔍 Retrieving data for PDF: {pdf_id}, page: {page if page else 'all'}")
    
    # Get all pages for this PDF
    all_pages_data = get_pdf_data_from_db(pdf_id)
    
    if not all_pages_data:
        return jsonify({"error": f"PDF with id '{pdf_id}' not found"}), 404
    
    # Extract page numbers
    pdf_pages = sorted([row["page"] for row in all_pages_data])
    
    # Extract pdf_name from first result (all pages have same pdf_name)
    pdf_name = all_pages_data[0]["pdf_name"] if all_pages_data else None
    
    # Get specific page data if requested
    if page is not None:
        page_data = get_pdf_data_from_db(pdf_id, page)
        if not page_data:
            return jsonify({"error": f"Page {page} not found for PDF '{pdf_id}'"}), 404
        page_response = {
            "id": page_data[0]["id"],
            "pdf_id": page_data[0]["pdf_id"],
            "pdf_name": page_data[0]["pdf_name"],
            "page": page_data[0]["page"],
            "image_name": page_data[0]["image_name"],
            "text_file_name": page_data[0]["text_file_name"],
            "text": page_data[0]["text"],
        }
    else:
        # Return all pages
        page_response = [
            {
                "id": row["id"],
                "pdf_id": row["pdf_id"],
                "pdf_name": row["pdf_name"],
                "page": row["page"],
                "image_name": row["image_name"],
                "text_file_name": row["text_file_name"],
                "text": row["text"],
            }
            for row in all_pages_data
        ]
    
    print(f"✅ Found {len(pdf_pages)} pages for PDF ID: {pdf_id}, PDF Name: {pdf_name}")
    
    return jsonify(
        {
            "pdf_id": pdf_id,
            "pdf_name": pdf_name,
            "pdf_pages": pdf_pages,
            "page_data": page_response,
        }
    )


# ---------------- RUN ----------------
if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=True, port=5003)
