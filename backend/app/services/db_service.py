from __future__ import annotations

from typing import List, Tuple

import mysql.connector

from app.config import DB_CONFIG, TABLE_NAME


def ensure_table_exists() -> None:
    """Create table if it does not exist."""
    conn = mysql.connector.connect(**DB_CONFIG)
    try:
        cur = conn.cursor()
        cur.execute(
            f"""
            CREATE TABLE IF NOT EXISTS {TABLE_NAME} (
                id INT AUTO_INCREMENT PRIMARY KEY,
                file_name VARCHAR(255) NOT NULL,
                text LONGTEXT NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            """
        )
        conn.commit()
    finally:
        conn.close()


def store_texts_in_db(records: List[Tuple[str, str]]) -> int:
    """
    Insert multiple (file_name, text) records into DB.
    Returns number of inserted rows.
    """
    if not records:
        return 0

    conn = mysql.connector.connect(**DB_CONFIG)
    try:
        cur = conn.cursor()
        cur.executemany(
            f"INSERT INTO {TABLE_NAME} (file_name, text) VALUES (%s, %s)",
            records,
        )
        conn.commit()
        return cur.rowcount
    finally:
        conn.close()


