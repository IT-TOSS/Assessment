from __future__ import annotations

from pathlib import Path

import mysql.connector


BASE_DIR = Path(__file__).resolve().parent.parent

# Folders
UPLOADS_DIR = BASE_DIR / "uploads"
IMAGES_DIR = BASE_DIR / "images"

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
IMAGES_DIR.mkdir(parents=True, exist_ok=True)

# PDF / Poppler
# On Linux, poppler utilities (pdftoppm, etc.) are typically installed into /usr/bin.
# Make sure the 'poppler-utils' package is installed on your system.
POPPLER_PATH = "/usr/bin"
DPI = 300

# LM Studio (OCR via vision model)
LMSTUDIO_BASE_URL = "http://192.168.1.11:1234/v1"  # note the /v1
LMSTUDIO_API_KEY = "lm-studio"  # LM Studio accepts any non-empty key
MODEL_NAME = "google/gemma-3-4b"

# MySQL
DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "",
    "database": "assessment",
}

TABLE_NAME = "pdf_pages"


def get_db_connection():
    """
    Create and return a new MySQL connection using the above settings.

    Example:
        conn = get_db_connection()
        cur = conn.cursor()
        ...
    """
    return mysql.connector.connect(**DB_CONFIG)

