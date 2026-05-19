# Project Structure

This document describes the complete directory structure and architecture of the iEMR Medical Timeline Viewer.

## Directory Structure

```
iEMR-modified/
├── backend/                    # Backend API services
│   ├── api/                   # Flask API endpoints
│   │   └── analyze_api.py    # AI analysis API (GPT-5, Gemini 2.5)
│   ├── scripts/              # Backend utility scripts
│   │   └── openrouter_client.py  # OpenRouter API client
│   ├── requirements.txt      # Python dependencies
│   ├── .env                  # Environment variables (not in git)
│   ├── .env.example         # Example environment file
│   └── start_api.sh         # Backend startup script
│
├── frontend/                  # React frontend application
│   ├── public/               # Static assets
│   ├── src/                  # React source code
│   │   ├── App.js           # Main application component
│   │   ├── App.css          # Application styles
│   │   ├── index.js         # Entry point
│   │   ├── index.css        # Global styles
│   │   └── data/            # Frontend data files (generated)
│   │       ├── timeline-test.json
│   │       ├── timeline.json
│   │       └── stats.json
│   ├── generate-data.js     # Data transformation script (legacy)
│   ├── package.json         # Node.js dependencies
│   └── start.sh            # Frontend startup script
│
├── data/                     # Data directory
│   ├── raw/                 # Raw input data (Excel files)
│   │   ├── emr-data.xlsx   # PRIMARY: Main EMR data file
│   │   ├── extracted-data (1).xlsx  # Legacy
│   │   └── excel-with-new-prompt.xlsx  # Legacy
│   └── processed/           # Processed JSON data
│       ├── timeline-test.json  # PRIMARY: Test timeline data
│       └── extracted-timeline.json  # Legacy
│
├── scripts/                  # Data processing scripts
│   ├── generate_timeline_test_json.py  # PRIMARY: Generate timeline-test.json
│   └── generate_timeline_json.py       # Legacy: Generate extracted-timeline.json
│
├── docs/                     # Documentation
│   ├── README.md            # Documentation index
│   ├── getting-started.md   # Setup guide
│   ├── data-management.md   # Data processing guide
│   ├── backend-api.md       # Backend documentation
│   ├── frontend.md          # Frontend documentation
│   └── project-structure.md # This file
│
├── config/                   # Configuration files
│
├── run_pipeline.sh          # Run full data pipeline
├── start_frontend.sh        # Quick start frontend
├── start_backend.sh         # Quick start backend
├── start_all.sh             # Start both services
├── start_all_separate_terminals.sh  # Start in separate terminals
├── requirements.txt         # Root Python dependencies
└── README.md               # Project README
```

## Data Flow

```
1. Raw Excel Data (data/raw/emr-data.xlsx)
         ↓
2. Python Script (scripts/generate_timeline_test_json.py)
         ↓
3. Processed JSON (data/processed/timeline-test.json)
         ↓
4. Auto-copy to Frontend (frontend/src/data/timeline-test.json)
         ↓
5. React App (frontend/src/App.js)
         ↓
6. User Interface (http://localhost:3000)
```

## Key Files

### Backend

- **`backend/api/analyze_api.py`** - Flask API with `/api/analyze` endpoint
- **`backend/scripts/openrouter_client.py`** - OpenRouter API client
- **`backend/.env`** - Environment variables (API keys)

### Frontend

- **`frontend/src/App.js`** - Main React component
- **`frontend/src/App.css`** - Application styles
- **`frontend/src/data/timeline-test.json`** - Primary data file

### Scripts

- **`scripts/generate_timeline_test_json.py`** - Primary data processing script
- **`scripts/generate_timeline_json.py`** - Legacy data processing script

### Data

- **`data/raw/emr-data.xlsx`** - Primary Excel input file
- **`data/processed/timeline-test.json`** - Primary processed JSON output

## Architecture

### Backend Architecture

- **Flask** - Web framework
- **Flask-CORS** - CORS support for frontend
- **OpenRouter API** - AI model access (GPT-5, Gemini 2.5 Pro)

### Frontend Architecture

- **React** - UI framework
- **Component-based** - Modular component structure
- **State Management** - React hooks (useState, useEffect)

### Data Processing

- **Pandas** - Excel file reading
- **JSON** - Data serialization
- **Python Scripts** - Data transformation

## Ports

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5001

## Dependencies

### Backend (Python)

- Flask
- Flask-CORS
- Pandas
- OpenPyXL
- Requests

### Frontend (Node.js)

- React
- React DOM

## Environment Variables

### Backend

- `OPENROUTER_API_KEY` - OpenRouter API key (required)
- `API_PORT` - Backend port (default: 5001)

## Related Documentation

- [Getting Started Guide](getting-started.md) - Setup instructions
- [Data Management Guide](data-management.md) - Data processing
- [Backend API Documentation](backend-api.md) - API details
- [Frontend Documentation](frontend.md) - Frontend details

