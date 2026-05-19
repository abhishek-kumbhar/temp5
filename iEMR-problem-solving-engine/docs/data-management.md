# Data Management Guide

This guide covers everything about managing data files in the iEMR system.

## File Structure

```
iEMR-modified/
├── data/
│   ├── raw/                          # Source Excel files
│   │   ├── emr-data.xlsx            # PRIMARY: Main EMR data file
│   │   ├── extracted-data (1).xlsx  # Legacy (old format)
│   │   └── excel-with-new-prompt.xlsx # Legacy (old format)
│   │
│   └── processed/                    # Generated JSON files
│       ├── timeline-test.json       # PRIMARY: Test timeline data
│       └── extracted-timeline.json  # Legacy (old format)
│
├── frontend/src/data/                # Frontend data files
│   ├── timeline-test.json           # Test data (auto-copied from processed/)
│   ├── timeline.json                # Regular timeline data
│   └── stats.json                   # Statistics
│
└── scripts/
    ├── generate_timeline_test_json.py  # PRIMARY: Generate timeline-test.json
    └── generate_timeline_json.py       # Legacy: Generate extracted-timeline.json
```

## Primary Data Flow

### Input → Processing → Output

1. **Input**: `data/raw/emr-data.xlsx`
   - Contains: `visit_index`, `Problem_name`, `visit_data`, `admit_date`, `LLM_output (MedGemma)`

2. **Processing**: `scripts/generate_timeline_test_json.py`
   ```bash
   python3 scripts/generate_timeline_test_json.py
   ```

3. **Output**: 
   - Primary: `data/processed/timeline-test.json`
   - Frontend copy: `frontend/src/data/timeline-test.json`

## Excel File Format

### Required Columns

Your Excel file (`emr-data.xlsx`) must contain these columns:

- **`visit_index`** - Visit identifier (integer)
- **`Problem_name`** - Problem/diagnosis name (string)
- **`visit_data`** - Full visit text/data (string)
- **`admit_date`** - Visit date (date format: MM/DD/YYYY or YYYY-MM-DD)
- **`LLM_output (MedGemma)`** - MedGemma AI output (JSON string)

### LLM Output Format

The `LLM_output (MedGemma)` column should contain JSON in this format:

```json
[
  {
    "problemName": "Problem Name",
    "severity": "Red|Yellow|Green",
    "status": "Active|Stable|Resolved|etc",
    "reasoning": "Brief explanation with dates/evidence",
    "reasoningSource": {
      "sourceType": "visitNote|imagingReport|labReport|other",
      "sourceId": "Source identifier",
      "sourceDate": "YYYY-MM-DD",
      "sourceSnippet": "Relevant text snippet"
    }
  }
]
```

**Note**: The script handles double-quote issues (`""` → `"`) automatically.

## Processing Data

### Basic Usage

```bash
# From project root (uses defaults)
python3 scripts/generate_timeline_test_json.py
```

This will:
- Read `data/raw/emr-data.xlsx`
- Generate `data/processed/timeline-test.json`
- Copy to `frontend/src/data/timeline-test.json`

### Custom Paths

```bash
python3 scripts/generate_timeline_test_json.py data/raw/your-file.xlsx data/processed/output.json
```

### Skip Frontend Copy

```bash
python3 scripts/generate_timeline_test_json.py --no-copy
```

## Generated JSON Format

The output JSON follows this structure:

```json
{
  "success": true,
  "data": [
    {
      "row_index": 78,
      "admit_date": "06/01/2022",
      "visit_index": 100,
      "problem_name_header": "PREVENTIVE CARE, SHOULDER PAIN",
      "problem_status": "",
      "severity": "",
      "visit_data": "Full visit text...",
      "llm_outputs": {
        "MedGemma": [
          {
            "problemName": "Hyperlipidemia",
            "severity": "Yellow",
            "status": "Active",
            "reasoning": "...",
            "reasoningSource": {
              "sourceType": "visitNote",
              "sourceId": "06/01/2022",
              "sourceDate": "2022-06-01",
              "sourceSnippet": "..."
            }
          }
        ]
      }
    }
  ]
}
```

## Relative Paths Reference

### From Project Root

- **Excel file**: `data/raw/emr-data.xlsx`
- **Processed JSON**: `data/processed/timeline-test.json`
- **Frontend JSON**: `frontend/src/data/timeline-test.json`

### From Scripts Directory

- **Excel file**: `../data/raw/emr-data.xlsx`
- **Processed JSON**: `../data/processed/timeline-test.json`

### From Frontend Directory

- **Test data**: `src/data/timeline-test.json`
- **Regular data**: `src/data/timeline.json`

## Updating Data

### To Update with New Excel File

1. **Replace or update** `data/raw/emr-data.xlsx`
2. **Run the processing script:**
   ```bash
   python3 scripts/generate_timeline_test_json.py
   ```
3. **Frontend will automatically use the updated data** (if `USE_TEST_DATA = true`)

### To Switch Between Test and Regular Data

Edit `frontend/src/App.js`:

```javascript
const USE_TEST_DATA = true;  // Uses timeline-test.json
// or
const USE_TEST_DATA = false; // Uses timeline.json
```

## File Naming Convention

### Primary Files

- Use descriptive names without special characters
- Examples: `emr-data.xlsx`, `timeline-test.json`

### Legacy Files

- Old format files kept for backward compatibility
- Examples: `extracted-timeline.json`, `extracted-data (1).xlsx`

## Troubleshooting

### Excel file not found

- Check file is in `data/raw/` directory
- Verify filename matches script default or provide custom path
- Check file permissions

### JSON parsing errors

- Verify LLM output column contains valid JSON
- Check for double-quote issues (script handles this automatically)
- Look for truncated JSON strings

### Data not showing in frontend

1. Verify `timeline-test.json` exists in `frontend/src/data/`
2. Check `USE_TEST_DATA` flag in `App.js`
3. Verify JSON structure is valid
4. Check browser console for errors

## Legacy Data Files

The following files are kept for reference but are not actively used:

- `data/raw/extracted-data (1).xlsx` - Old format
- `data/raw/excel-with-new-prompt.xlsx` - Old format
- `data/processed/extracted-timeline.json` - Old format

These can be removed if not needed.

## Best Practices

1. **Always backup** your Excel files before processing
2. **Use descriptive filenames** for your data files
3. **Keep raw data** in `data/raw/` directory
4. **Let the script handle** copying to frontend directory
5. **Version control** your processed JSON files if needed

## Related Documentation

- [Getting Started Guide](getting-started.md) - Initial setup
- [Project Structure](project-structure.md) - Directory layout
- [Frontend Documentation](frontend.md) - Frontend data usage

