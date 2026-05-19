# iEMR Problem Solving Engine

A medical timeline visualization and AI analysis platform for Electronic Medical Records (EMR). The system ingests Excel-based patient data, transforms it into structured JSON, and presents it through an interactive React web application with optional Flask-backed AI analysis.

## What This Project Does

| Layer | Role |
|-------|------|
| **Data pipeline** | Python scripts read EMR Excel exports and produce timeline, visit-note, and problem-list JSON for the UI |
| **Frontend** | React app for timeline views, dataset comparison, visit notes, PDF viewing, and problem grouping |
| **Backend** | Flask API that calls OpenRouter (GPT-5, Gemini, etc.) to analyze visit text on demand |

**Typical workflow:** place raw Excel in `data/raw/` → run a generate script → start frontend (and backend if using AI) → explore the patient timeline in the browser.

## Prerequisites

| Requirement | Version | Purpose |
|-------------|---------|---------|
| Python | 3.8+ | Data scripts and Flask backend |
| Node.js | 14+ (18+ recommended) | React frontend |
| npm | Comes with Node.js | Frontend dependencies |
| OpenRouter API key | Optional | AI analysis only ([get a key](https://openrouter.ai/keys)) |

**macOS / Linux:** Bash is used by the startup scripts (`start_all.sh`, etc.).

## Quick Start (Full Stack)

From the project root:

```bash
# 1. Install backend dependencies
cd backend && pip3 install -r requirements.txt && cd ..

# 2. Configure API key (required for ./start_all.sh and AI features)
cp backend/.env.example backend/.env
# Edit backend/.env and set OPENROUTER_API_KEY=your_key_here

# 3. Install frontend dependencies
cd frontend && npm install && cd ..

# 4. (Optional) Regenerate timeline data from Excel
python3 scripts/generate_timeline_test_json.py

# 5. Start frontend + backend together
./start_all.sh
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5001 |

Press **Ctrl+C** in the terminal running `start_all.sh` to stop both services.

## Installation (Step by Step)

### 1. Clone or copy the project

```bash
cd /path/to/iEMR-problem-solving-engine
```

### 2. Backend setup

```bash
cd backend
pip3 install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env`:

```env
OPENROUTER_API_KEY=your_openrouter_api_key_here
API_PORT=5001
```

Never commit `.env` to version control.

### 3. Frontend setup

```bash
cd frontend
npm install
cd ..
```

### 4. Data setup (if you have new Excel input)

1. Place your file at `data/raw/emr-data.xlsx` (or pass a custom path to the script).
2. Required columns include: `visit_index`, `Problem_name`, `visit_data`, `admit_date`, `LLM_output (MedGemma)`.
3. Generate JSON:

```bash
python3 scripts/generate_timeline_test_json.py
```

Outputs:

- `data/processed/timeline-test.json`
- `frontend/src/data/timeline-test.json` (auto-copied)

See [docs/data-management.md](docs/data-management.md) for column formats and other scripts.

## How to Run

### Option A: Full stack (recommended)

```bash
./start_all.sh
```

Requires `backend/.env` with a valid `OPENROUTER_API_KEY`.

### Option B: Frontend only (no live AI)

```bash
./start_frontend.sh
```

Opens http://localhost:3000. Timeline and pre-processed data work; live “Analyze with AI” needs the backend.

### Option C: Backend only

```bash
./start_backend.sh
```

API at http://localhost:5001.

### Option D: Separate terminal windows (macOS)

```bash
./start_all_separate_terminals.sh
```

### Option E: Manual commands

**Backend:**

```bash
cd backend
./start_api.sh
```

**Frontend:**

```bash
cd frontend
npm start
```

## Application Views

The React app supports multiple modes (tabs in the UI):

- **Timeline** — Chronological visits with severity colors (Red / Yellow / Green)
- **Comparison** — Side-by-side iEMR vs AH datasets
- **Analyze** — Submit visit text to the backend AI API
- **Timeline View / Comparison View** — Alternate layouts with problem grouping
- **Visit Notes** — Browse visit notes and linked PDFs

Toggle test vs production timeline data in `frontend/src/App.js`:

```javascript
const USE_TEST_DATA = true;  // uses timeline-test.json
// const USE_TEST_DATA = false;  // uses timeline.json
```

## Project Structure

```
iEMR-problem-solving-engine/
├── backend/           # Flask API (analyze_api.py, OpenRouter client)
├── frontend/          # React app (src/App.js, src/data/*.json)
├── data/
│   ├── raw/           # Input Excel files
│   └── processed/     # Generated JSON
├── scripts/           # Python data generators
├── docs/              # Extended documentation
├── start_all.sh       # Start frontend + backend
├── start_frontend.sh
└── start_backend.sh
```

Details: [docs/project-structure.md](docs/project-structure.md)

## Data Processing Scripts

| Script | Purpose |
|--------|---------|
| `generate_timeline_test_json.py` | Primary timeline from `emr-data.xlsx` |
| `generate_timeline_json.py` | Legacy timeline format |
| `generate_timeline_dataset2_json.py` | Dataset 2 timeline |
| `generate_timeline_dataset3_json.py` | Dataset 3 timeline |
| `generate_visit_notes_json.py` | Visit notes for UI |
| `generate_problems_json.py` | Problem list for grouped views |

Run from the **project root**:

```bash
python3 scripts/<script_name>.py
```

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `backend/.env file not found` | `cp backend/.env.example backend/.env` and add your API key |
| Port 3000 or 5001 in use | `lsof -ti:3000 \| xargs kill -9` (or `:5001`) |
| Frontend module errors | `cd frontend && npm install` |
| Python import errors | `cd backend && pip3 install -r requirements.txt` |
| Empty timeline | Confirm `frontend/src/data/timeline-test.json` exists and `USE_TEST_DATA` in `App.js` |

## Security

- API keys live only in `backend/.env` (gitignored).
- Patient data stays on your machine except when you call external AI APIs.
- For research/education only—not validated for clinical use.

## Further Documentation

- [Getting Started](docs/getting-started.md)
- [Data Management](docs/data-management.md)
- [Backend API](docs/backend-api.md)
- [Frontend Guide](docs/frontend.md)
- [Project Structure](docs/project-structure.md)

**Word setup guide:** [docs/iEMR-Problem-Solving-Engine-Setup-Guide.docx](docs/iEMR-Problem-Solving-Engine-Setup-Guide.docx) — full narrative setup document (open in Microsoft Word or Google Docs).

---

**Disclaimer:** This tool is for research and educational purposes. Always verify AI-generated medical information with qualified healthcare professionals.
