# Getting Started Guide

## 🎯 New User? Start Here!

This guide will help you set up and run the iEMR Medical Timeline Viewer.

## Prerequisites

- **Python 3.8+** - For backend and data processing
- **Node.js 14+** - For frontend React application
- **npm or yarn** - Node package manager

## Step 1: Install Dependencies

### Backend Setup

```bash
cd backend
pip3 install -r requirements.txt
```

### Frontend Setup

```bash
cd frontend
npm install
```

## Step 2: Configure Backend (Optional)

If you want to use AI analysis features:

1. **Copy the example environment file:**
```bash
cd backend
cp .env.example .env
```

2. **Edit `.env` with your API key:**
```bash
# Get your key from https://openrouter.ai/keys
OPENROUTER_API_KEY=your_actual_key_here
```

⚠️ **Security Note**: Never commit `.env` to version control!

## Step 3: Process Your Data

### If you have new Excel data:

1. **Place your Excel file** in `data/raw/`:
   - Rename it to `emr-data.xlsx` (or update the script path)
   - Required columns: `visit_index`, `Problem_name`, `visit_data`, `admit_date`, `LLM_output (MedGemma)`

2. **Generate timeline JSON:**
```bash
# From project root
python3 scripts/generate_timeline_test_json.py
```

This will:
- Read `data/raw/emr-data.xlsx`
- Generate `data/processed/timeline-test.json`
- Copy to `frontend/src/data/timeline-test.json`

### If data is already processed:

Skip this step - the app will use existing JSON files.

## Step 4: Launch the Application

### Option A: Full Stack - Single Command (Recommended) ⭐

```bash
./start_all.sh
```

- Starts both backend and frontend
- Opens at http://localhost:3000
- API at http://localhost:5001
- Press Ctrl+C to stop both services

### Option B: Full Stack - Separate Terminals

```bash
./start_all_separate_terminals.sh
```

- Opens 2 terminal windows automatically
- Backend and frontend in separate windows

### Option C: Frontend Only

```bash
./start_frontend.sh
```

- Opens at http://localhost:3000
- No AI analysis features (backend not running)

### Option D: Backend Only

```bash
./start_backend.sh
```

- API runs at http://localhost:5001
- Use this if you only need the API

## Common Tasks

### View Existing Data

```bash
cd frontend
npm start
```

Opens at http://localhost:3000

### Process New Excel File

```bash
# From project root
python3 scripts/generate_timeline_test_json.py data/raw/your-file.xlsx data/processed/timeline-test.json
```

### Update Test Data Mode

Edit `frontend/src/App.js`:

```javascript
const USE_TEST_DATA = true;  // Use timeline-test.json
// or
const USE_TEST_DATA = false; // Use timeline.json
```

## Troubleshooting

### "Module not found" errors

```bash
cd frontend
npm install
```

### "Import error" in Python

```bash
cd backend
pip3 install -r requirements.txt
```

### Port already in use

```bash
# Kill existing process
lsof -ti:3000 | xargs kill -9  # Frontend
lsof -ti:5001 | xargs kill -9  # Backend
```

### Data not showing

1. Check `data/processed/timeline-test.json` exists
2. Verify `frontend/src/data/timeline-test.json` exists
3. Check `USE_TEST_DATA` flag in `App.js`

## Example Workflow

```bash
# 1. Setup
cd iEMR-modified
pip3 install -r backend/requirements.txt
cd frontend && npm install && cd ..

# 2. Process data (if needed)
python3 scripts/generate_timeline_test_json.py

# 3. Start viewing
./start_all.sh
```

That's it! 🎉

## Next Steps

- See [Data Management Guide](data-management.md) for detailed data processing
- See [Backend API Documentation](backend-api.md) for API setup
- See [Frontend Documentation](frontend.md) for frontend details

