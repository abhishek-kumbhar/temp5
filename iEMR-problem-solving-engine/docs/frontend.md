# Frontend Documentation

The frontend is a React application that visualizes medical timeline data with interactive filtering and AI analysis.

## Data Files

The frontend uses JSON data files located in `frontend/src/data/`:

- **`timeline-test.json`** - Test timeline data with reasoning sources
  - Source: `data/processed/timeline-test.json` (auto-copied during generation)
  - Used when `USE_TEST_DATA = true` in `App.js`
  - Contains full visit data and LLM outputs with reasoningSource objects

- **`timeline.json`** - Regular timeline data
  - Used when `USE_TEST_DATA = false` in `App.js`
  - Standard timeline format

- **`stats.json`** - Statistics data
  - Contains aggregated statistics about the timeline data

## Data Loading

The frontend automatically loads the appropriate data file based on the `USE_TEST_DATA` flag in `App.js`:

```javascript
// In frontend/src/App.js
const USE_TEST_DATA = true; // Set to true to use timeline-test.json
let testTimelineData = null;
if (USE_TEST_DATA) {
  try {
    testTimelineData = require('./data/timeline-test.json');
  } catch (e) {
    console.warn('Test data not found, using regular data');
  }
}
```

## Test Data Setup

### Enable Test Data Mode

1. **Open** `frontend/src/App.js`
2. **Find** the line: `const USE_TEST_DATA = false;`
3. **Change** it to: `const USE_TEST_DATA = true;`
4. **Save** the file

### Test Data Format

The test data includes problems with the `reasoningSource` format:

```json
{
  "problemName": "Coronary Artery Disease",
  "severity": "Yellow",
  "status": "Stable",
  "reasoning": "...",
  "reasoningSource": {
    "sourceType": "imagingReport",
    "sourceId": "CT CORONARY ANGIOGRAM WITH CONTRAST",
    "sourceDate": "2022-03-08",
    "sourceSnippet": "1. Overall, mild detectable"
  }
}
```

Each event also has `visit_data` containing the full source text.

### Testing the Feature

1. Start the frontend: `npm start` (from frontend directory)
2. Navigate to the timeline view
3. Click on any reasoning text (it will be blue and underlined)
4. A modal will open showing the full visit text source

## Features

### Timeline Visualization

- **Interactive Timeline**: Chronological view of patient visits with problem details
- **Color-Coded Severity**: Red (Critical), Yellow (Moderate), Green (Stable)
- **Problem Grouping**: Group problems across visits with smart normalization
- **Visit Navigation**: Easy navigation through patient's medical history

### Filtering & Sorting

- **Date Range Filters**: Quick filters (3M, 6M, 1Y, 2Y) or custom date range
- **Severity Filtering**: Filter by problem severity levels
- **Status Filtering**: Filter by problem status (Active, Stable, Resolved, etc.)
- **Smart Sorting**: Sort by severity, frequency, or alphabetically

### AI Analysis

- **Real-time Analysis**: Analyze visit text with multiple AI models
- **Backend Integration**: Connects to backend API at http://localhost:5001

### Problem Intelligence

- **Name Normalization**: Handles case variations, punctuation, and numeric suffixes
- **Automatic Grouping**: Groups similar problems across visits
- **Collapsible Groups**: Expand/collapse problem groups for better organization

## Regenerating Data

To update the test data:

```bash
# From project root
python3 scripts/generate_timeline_test_json.py
```

This will automatically copy the generated file to `frontend/src/data/timeline-test.json`.

## Running the Frontend

### Development Mode

```bash
cd frontend
npm start
```

Opens at http://localhost:3000

### Production Build

```bash
cd frontend
npm run build
```

Builds the app for production to the `build` folder.

## Configuration

### API Endpoint

The frontend connects to the backend API. The endpoint is configured in `App.js`:

```javascript
const response = await fetch('http://localhost:5001/api/analyze', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    visit_text: visitText,
  }),
});
```

To change the API URL, update this fetch call.

## File Structure

```
frontend/
├── public/              # Static assets
├── src/
│   ├── App.js          # Main application component
│   ├── App.css         # Application styles
│   ├── index.js        # Entry point
│   ├── index.css       # Global styles
│   └── data/           # Data files
│       ├── timeline-test.json
│       ├── timeline.json
│       └── stats.json
├── package.json        # Dependencies
└── start.sh           # Startup script
```

## Dependencies

Key dependencies:
- **React** - UI framework
- **React DOM** - React rendering

Install with:
```bash
cd frontend
npm install
```

## Troubleshooting

### Data not loading

1. Verify `timeline-test.json` exists in `frontend/src/data/`
2. Check `USE_TEST_DATA` flag in `App.js`
3. Verify JSON structure is valid
4. Check browser console for errors

### API connection fails

1. Verify backend is running at http://localhost:5001
2. Check CORS configuration in backend
3. Verify API endpoint URL in `App.js`
4. Check browser console for network errors

### Port already in use

```bash
# Kill existing process
lsof -ti:3000 | xargs kill -9
```

## Related Documentation

- [Getting Started Guide](getting-started.md) - Initial setup
- [Data Management Guide](data-management.md) - Data processing
- [Backend API Documentation](backend-api.md) - API details

