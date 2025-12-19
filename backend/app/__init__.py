from __future__ import annotations

from flask import Flask

from .routes import pdf_bp


def create_app() -> Flask:
    """Application factory for the Flask app."""
    app = Flask(__name__)
    app.register_blueprint(pdf_bp)
    return app


