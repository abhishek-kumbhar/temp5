# Dataset 2 Implementation

This document describes the implementation of Dataset 2 as a separate dataset in the iEMR application.

## Overview

Dataset 2 is a separate dataset that can be viewed independently from Dataset 1. Users can switch between datasets using a selector in the UI.

## File Structure

```
data/
├── raw/
│   ├── emr-data.xlsx          # Dataset 1 source
│   └── dataset-2.xlsx         # Dataset 2 source
└── processed/
    ├── timeline-test.json     # Dataset 1 processed
    └── timeline-dataset2.json # Dataset 2 processed

frontend/src/data/
├── timeline-test.json         # Dataset 1 (frontend copy)
└── timeline-dataset2.json     # Dataset 2 (frontend copy)
```

## Excel File Format (Dataset 2)

### Required Columns

- **`visit_index`** - Visit identifier (integer)
- **`file_name`** - PDF file name (important for future PDF opening feature)
- **`Problem_name`** - Ignored (empty column)
- **`visit_data`** - Full visit text/data (string)
- **`admit_date`** - Visit date (date format)
- **`LLM_output (MedGemma)`** - MedGemma AI output (JSON string)

### Key Differences from Dataset 1

- **`file_name`** field is included and stored in JSON for future PDF opening
- **`Problem_name`** column is ignored (empty)
- All other fields are the same as Dataset 1

## Processing

### Generate Dataset 2 JSON

```bash
# From project root
python3 scripts/generate_timeline_dataset2_json.py
```

This will:
1. Read `data/raw/dataset-2.xlsx`
2. Generate `data/processed/timeline-dataset2.json`
3. Copy to `frontend/src/data/timeline-dataset2.json`

### Custom Paths

```bash
python3 scripts/generate_timeline_dataset2_json.py data/raw/your-file.xlsx data/processed/output.json
```

## JSON Structure

Dataset 2 JSON follows the same structure as Dataset 1, with the addition of `file_name`:

```json
{
  "success": true,
  "data": [
    {
      "row_index": 14,
      "admit_date": "03/15/2025",
      "visit_index": 1,
      "problem_name_header": "PROBLEM NAME",
      "problem_status": "",
      "severity": "",
      "visit_data": "Full visit text...",
      "file_name": "Frank Naeymi Rad UCSF Health Result 03_15_2025.pdf",
      "llm_outputs": {
        "MedGemma": [...]
      }
    }
  ]
}
```

## Frontend Implementation

### Dataset Selector

A dataset selector has been added to the UI header, allowing users to switch between:
- **Dataset 1** - Original dataset (timeline-test.json)
- **Dataset 2** - New dataset (timeline-dataset2.json)

### Data Loading

The frontend automatically:
1. Loads the selected dataset based on user selection
2. Calculates statistics (severities, statuses) from the current dataset
3. Updates filters based on the current dataset
4. Keeps datasets completely separate

### UI Features

- **Dataset Selector** - Buttons to switch between datasets
- **Separate Statistics** - Each dataset has its own statistics
- **Independent Filters** - Filters are dataset-specific
- **Same UI Components** - Timeline, filters, and modals work for both datasets

## Future: PDF Opening Feature

The `file_name` field is stored in Dataset 2 entries for future implementation of PDF opening. When implemented, clicking on an entry could open the corresponding PDF file.

## Usage

1. **Process Dataset 2:**
   ```bash
   python3 scripts/generate_timeline_dataset2_json.py
   ```

2. **Start Frontend:**
   ```bash
   ./start_frontend.sh
   ```

3. **Switch Datasets:**
   - Click "Dataset 1" or "Dataset 2" button in the UI header
   - The timeline will update to show the selected dataset

## Scripts

- **`scripts/generate_timeline_dataset2_json.py`** - Processes Dataset 2 Excel file
- **`scripts/generate_timeline_test_json.py`** - Processes Dataset 1 Excel file (unchanged)

## Notes

- Datasets are completely independent
- Switching datasets resets filters and statistics
- Dataset 1 remains the default on page load
- All existing features (filtering, grouping, etc.) work with both datasets

