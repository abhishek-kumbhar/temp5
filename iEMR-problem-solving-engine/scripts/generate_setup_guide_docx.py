#!/usr/bin/env python3
"""Generate docs/iEMR-Problem-Solving-Engine-Setup-Guide.docx from project documentation."""

from pathlib import Path

try:
    from docx import Document
    from docx.shared import Inches, Pt
    from docx.enum.text import WD_ALIGN_PARAGRAPH
except ImportError:
    raise SystemExit(
        "python-docx is required. Install with: pip3 install python-docx"
    )

PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUTPUT = PROJECT_ROOT / "docs" / "iEMR-Problem-Solving-Engine-Setup-Guide.docx"


def add_heading(doc, text, level=1):
    doc.add_heading(text, level=level)


def add_para(doc, text, bold=False):
    p = doc.add_paragraph()
    run = p.add_run(text)
    if bold:
        run.bold = True
    return p


def add_bullet(doc, text):
    doc.add_paragraph(text, style="List Bullet")


def add_numbered(doc, text):
    doc.add_paragraph(text, style="List Number")


def add_code_block(doc, text):
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.name = "Courier New"
    run.font.size = Pt(9)


def build_document():
    doc = Document()

    # Title page
    title = doc.add_heading("iEMR Problem Solving Engine", 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub = doc.add_paragraph("Setup and Operations Guide")
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    doc.add_paragraph()
    meta = doc.add_paragraph(
        "This document describes what the project is, how to install it, "
        "how to prepare data, and how to run the application."
    )
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    doc.add_page_break()

    # 1. Overview
    add_heading(doc, "1. Project Overview", 1)
    add_para(
        doc,
        "The iEMR Problem Solving Engine (also referred to as the Medical Timeline Viewer) "
        "is a research tool for visualizing and analyzing Electronic Medical Record (EMR) data. "
        "It helps clinicians and researchers review a patient's problem list and visit history "
        "over time, compare outputs from different data sources or AI models, and optionally "
        "run new AI analysis on visit text."
    )
    add_para(doc, "The system has three main parts:", bold=True)
    add_bullet(doc, "Data pipeline (Python): Reads Excel exports and produces JSON timeline files.")
    add_bullet(doc, "Frontend (React): Interactive web UI at http://localhost:3000.")
    add_bullet(doc, "Backend (Flask): REST API at http://localhost:5001 for live AI analysis via OpenRouter.")

    add_heading(doc, "1.1 Key Capabilities", 2)
    add_bullet(doc, "Interactive medical timeline with color-coded severity (Red = Critical, Yellow = Moderate, Green = Stable).")
    add_bullet(doc, "Problem grouping and normalization across visits (case, punctuation, numeric suffixes).")
    add_bullet(doc, "Filtering by date range, severity, and status; sorting by severity, frequency, or alphabet.")
    add_bullet(doc, "Comparison views between iEMR and AH datasets.")
    add_bullet(doc, "Visit notes browser with PDF support.")
    add_bullet(doc, "AI analysis of visit text using models such as GPT-5 and Gemini 2.5 Pro (via OpenRouter).")

    add_heading(doc, "1.2 Intended Use", 2)
    add_para(
        doc,
        "This software is intended for research and educational purposes. "
        "It is not validated for clinical decision-making. "
        "Always verify AI-generated medical information with qualified healthcare professionals. "
        "Patient data should remain on local machines; only configure API keys when you intend to use external AI services."
    )

    doc.add_page_break()

    # 2. Architecture
    add_heading(doc, "2. System Architecture", 1)
    add_para(doc, "Data flows through the system as follows:")
    add_numbered(doc, "Raw Excel file placed in data/raw/ (typically emr-data.xlsx).")
    add_numbered(doc, "Python script (e.g. generate_timeline_test_json.py) parses Excel and writes JSON to data/processed/.")
    add_numbered(doc, "JSON is copied to frontend/src/data/ for the React app to load.")
    add_numbered(doc, "User opens the browser UI; optional backend handles live AI requests.")

    add_heading(doc, "2.1 Directory Layout", 2)
    add_code_block(
        doc,
        "iEMR-problem-solving-engine/\n"
        "  backend/          Flask API, .env, OpenRouter client\n"
        "  frontend/         React application\n"
        "  data/raw/         Input Excel files\n"
        "  data/processed/   Generated JSON\n"
        "  scripts/          Python data generators\n"
        "  docs/             Extended documentation\n"
        "  start_all.sh      Start frontend + backend\n"
    )

    add_heading(doc, "2.2 Ports and URLs", 2)
    add_bullet(doc, "Frontend: http://localhost:3000")
    add_bullet(doc, "Backend API: http://localhost:5001")
    add_bullet(doc, "Primary API endpoint: POST /api/analyze")

    doc.add_page_break()

    # 3. Prerequisites
    add_heading(doc, "3. Prerequisites", 1)
    add_para(doc, "Before setup, ensure the following are installed:")
    add_bullet(doc, "Python 3.8 or newer (for scripts and backend).")
    add_bullet(doc, "Node.js 14 or newer (18+ recommended for React).")
    add_bullet(doc, "npm (included with Node.js).")
    add_bullet(doc, "pip3 for Python package installation.")
    add_bullet(doc, "OpenRouter API key (optional; required only for AI analysis and ./start_all.sh).")

    add_para(
        doc,
        "On macOS and Linux, the provided shell scripts (start_all.sh, start_frontend.sh, "
        "start_backend.sh) require Bash."
    )

    doc.add_page_break()

    # 4. Installation
    add_heading(doc, "4. Installation", 1)

    add_heading(doc, "4.1 Obtain the Project", 2)
    add_para(doc, "Clone or copy the repository to your machine, then open a terminal in the project root folder.")

    add_heading(doc, "4.2 Install Backend Dependencies", 2)
    add_code_block(
        doc,
        "cd backend\n"
        "pip3 install -r requirements.txt\n"
    )
    add_para(
        doc,
        "Backend packages include Flask, Flask-CORS, requests, and python-dotenv."
    )

    add_heading(doc, "4.3 Configure Environment Variables", 2)
    add_para(doc, "Create backend/.env from the example template:")
    add_code_block(
        doc,
        "cd backend\n"
        "cp .env.example .env\n"
    )
    add_para(doc, "Edit backend/.env and set:")
    add_code_block(
        doc,
        "OPENROUTER_API_KEY=your_actual_key_here\n"
        "API_PORT=5001\n"
    )
    add_para(
        doc,
        "Obtain an API key from https://openrouter.ai/keys. "
        "Never commit the .env file to version control."
    )

    add_heading(doc, "4.4 Install Frontend Dependencies", 2)
    add_code_block(
        doc,
        "cd frontend\n"
        "npm install\n"
        "cd ..\n"
    )
    add_para(
        doc,
        "This installs React, react-pdf, xlsx, and other dependencies listed in frontend/package.json."
    )

    add_heading(doc, "4.5 (Optional) Install Root Python Dependencies", 2)
    add_para(
        doc,
        "The root requirements.txt includes packages for optional Streamlit or analytics workflows. "
        "For the standard timeline viewer, backend and script dependencies (pandas via scripts) are sufficient."
    )
    add_code_block(doc, "pip3 install -r requirements.txt")

    doc.add_page_break()

    # 5. Data preparation
    add_heading(doc, "5. Preparing Your Data", 1)

    add_heading(doc, "5.1 Excel Input Format", 2)
    add_para(doc, "Place your EMR export in data/raw/emr-data.xlsx (or pass a custom path to the generator script).")
    add_para(doc, "Required columns:", bold=True)
    add_bullet(doc, "visit_index — Visit identifier")
    add_bullet(doc, "Problem_name — Problem or diagnosis name")
    add_bullet(doc, "visit_data — Full visit text")
    add_bullet(doc, "admit_date — Visit date")
    add_bullet(doc, "LLM_output (MedGemma) — JSON string with AI problem analysis")

    add_heading(doc, "5.2 LLM Output JSON Shape", 2)
    add_para(doc, "Each LLM output cell should contain JSON similar to:")
    add_code_block(
        doc,
        '[\n'
        '  {\n'
        '    "problemName": "Back Pain",\n'
        '    "severity": "Yellow",\n'
        '    "status": "Active",\n'
        '    "reasoning": "Patient reported pain since 03/02/2001"\n'
        '  }\n'
        ']'
    )

    add_heading(doc, "5.3 Generate Timeline JSON", 2)
    add_para(doc, "From the project root, run:")
    add_code_block(doc, "python3 scripts/generate_timeline_test_json.py")
    add_para(doc, "This command:")
    add_bullet(doc, "Reads data/raw/emr-data.xlsx")
    add_bullet(doc, "Writes data/processed/timeline-test.json")
    add_bullet(doc, "Copies the file to frontend/src/data/timeline-test.json")

    add_heading(doc, "5.4 Other Data Scripts", 2)
    add_bullet(doc, "generate_timeline_json.py — Legacy timeline format")
    add_bullet(doc, "generate_timeline_dataset2_json.py / dataset3 — Additional comparison datasets")
    add_bullet(doc, "generate_visit_notes_json.py — Visit notes for the Visit Notes tab")
    add_bullet(doc, "generate_problems_json.py — Problem list for grouped timeline views")

    add_heading(doc, "5.5 Selecting Data in the UI", 2)
    add_para(
        doc,
        "In frontend/src/App.js, set USE_TEST_DATA to true to load timeline-test.json, "
        "or false to load timeline.json. Restart the frontend after changing this flag."
    )

    doc.add_page_break()

    # 6. Running
    add_heading(doc, "6. Running the Application", 1)

    add_heading(doc, "6.1 Full Stack (Recommended)", 2)
    add_para(doc, "From the project root:")
    add_code_block(doc, "./start_all.sh")
    add_para(doc, "This script:")
    add_bullet(doc, "Verifies backend/.env exists")
    add_bullet(doc, "Installs missing Python/npm dependencies if needed")
    add_bullet(doc, "Starts the Flask API on port 5001")
    add_bullet(doc, "Starts the React dev server on port 3000")
    add_para(doc, "Open http://localhost:3000 in your browser. Press Ctrl+C to stop both services.")

    add_heading(doc, "6.2 Frontend Only", 2)
    add_code_block(doc, "./start_frontend.sh")
    add_para(doc, "Use when you only need to view pre-generated JSON data without live AI analysis.")

    add_heading(doc, "6.3 Backend Only", 2)
    add_code_block(doc, "./start_backend.sh")
    add_para(doc, "Starts only the API at http://localhost:5001.")

    add_heading(doc, "6.4 Manual Start", 2)
    add_para(doc, "Backend:")
    add_code_block(
        doc,
        "cd backend\n"
        "./start_api.sh\n"
    )
    add_para(doc, "Frontend (separate terminal):")
    add_code_block(
        doc,
        "cd frontend\n"
        "npm start\n"
    )

    add_heading(doc, "6.5 Production Build (Frontend)", 2)
    add_code_block(
        doc,
        "cd frontend\n"
        "npm run build\n"
    )
    add_para(doc, "Serves static files from frontend/build/ using any static file server.")

    doc.add_page_break()

    # 7. Using the UI
    add_heading(doc, "7. Using the Web Interface", 1)
    add_para(doc, "After starting the frontend, use the navigation tabs:")
    add_bullet(doc, "Timeline — Main chronological view with filters and problem grouping.")
    add_bullet(doc, "Comparison — Compare iEMR and AH dataset outputs.")
    add_bullet(doc, "Analyze — Paste visit text and run AI analysis (requires backend).")
    add_bullet(doc, "Timeline View / Comparison View — Alternate layouts with dataset toggles.")
    add_bullet(doc, "Visit Notes — Browse notes by month; open linked PDFs when available.")

    add_heading(doc, "7.1 AI Analysis Workflow", 2)
    add_numbered(doc, "Ensure backend is running and OPENROUTER_API_KEY is set.")
    add_numbered(doc, "Open the Analyze tab in the UI.")
    add_numbered(doc, "Enter or paste visit text and submit.")
    add_numbered(doc, "Review structured problem output from configured models.")

    doc.add_page_break()

    # 8. Troubleshooting
    add_heading(doc, "8. Troubleshooting", 1)

    add_heading(doc, "8.1 backend/.env file not found", 2)
    add_para(doc, "Copy backend/.env.example to backend/.env and add your OpenRouter API key.")

    add_heading(doc, "8.2 Port already in use", 2)
    add_para(doc, "On macOS/Linux, free the port:")
    add_code_block(
        doc,
        "lsof -ti:3000 | xargs kill -9\n"
        "lsof -ti:5001 | xargs kill -9\n"
    )

    add_heading(doc, "8.3 Module not found (Node)", 2)
    add_code_block(doc, "cd frontend && npm install")

    add_heading(doc, "8.4 Import error (Python)", 2)
    add_code_block(doc, "cd backend && pip3 install -r requirements.txt")

    add_heading(doc, "8.5 Timeline appears empty", 2)
    add_bullet(doc, "Confirm frontend/src/data/timeline-test.json exists.")
    add_bullet(doc, "Re-run python3 scripts/generate_timeline_test_json.py.")
    add_bullet(doc, "Check USE_TEST_DATA in frontend/src/App.js.")

    doc.add_page_break()

    # 9. Security
    add_heading(doc, "9. Security and Compliance", 1)
    add_bullet(doc, "Store API keys only in backend/.env.")
    add_bullet(doc, "Do not commit patient data or secrets to git.")
    add_bullet(doc, "External AI calls send only the text you submit to the Analyze feature.")
    add_bullet(doc, "Use de-identified data when possible for development and demos.")

    add_heading(doc, "10. Additional Resources", 1)
    add_bullet(doc, "README.md — Quick reference in the project root.")
    add_bullet(doc, "docs/getting-started.md — Step-by-step setup.")
    add_bullet(doc, "docs/data-management.md — Excel and JSON details.")
    add_bullet(doc, "docs/backend-api.md — API request/response formats.")
    add_bullet(doc, "docs/frontend.md — Frontend configuration.")
    add_bullet(doc, "docs/project-structure.md — Full architecture reference.")

    add_para(doc, "")
    add_para(doc, "— End of document —", bold=True)

    return doc


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc = build_document()
    doc.save(OUTPUT)
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
