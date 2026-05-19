# PDF Opening Feature

This document describes the PDF opening feature for Dataset 2 entries.

## Overview

When viewing Dataset 2 entries, users can open the associated PDF file directly from the visit text modal.

## How It Works

1. **View Dataset 2** - Switch to Dataset 2 using the dataset selector
2. **Click Reasoning** - Click on any reasoning text to open the modal
3. **Show Full Visit Data** - Click "📄 Show Full Visit Data" button
4. **Open PDF** - Click "📄 Open PDF" button to open the associated PDF file

## PDF File Location

PDF files should be placed in:
```
frontend/public/pdf/
```

This is the standard React location for static files. Files in `public/` are accessible at the root URL path.

## File Naming

PDF files must be named exactly as they appear in the `file_name` field of Dataset 2 entries.

### Examples

If the JSON has:
```json
{
  "file_name": "Frank Naeymi Rad UCSF Health Result 03_15_2025.pdf"
}
```

Then the PDF file should be:
```
frontend/public/pdf/Frank Naeymi Rad UCSF Health Result 03_15_2025.pdf
```

### URL Encoding

The system handles URL-encoded filenames automatically. For example:
- `F%20Naeymi%20Rad%20PET.pdf` → `F Naeymi Rad PET.pdf`
- Spaces and special characters are handled correctly

## Implementation Details

### Code Location

The PDF opening functionality is in `frontend/src/App.js`:

- **State**: `selectedEvent` stores the full event data including `file_name`
- **Function**: `handleOpenPDF()` opens the PDF in a new tab
- **Button**: "📄 Open PDF" button appears in the modal when `file_name` exists

### Button Visibility

The "Open PDF" button only appears when:
1. Viewing Dataset 2 (Dataset 1 entries don't have `file_name`)
2. The entry has a `file_name` field
3. The user is viewing the full visit data (not just source info)

## Adding PDFs

1. **Place PDFs** in `frontend/public/pdf/` directory
2. **Match filenames** exactly with `file_name` in `timeline-dataset2.json`
3. **Restart frontend** if needed (React serves files from `public/` at build time)

## Troubleshooting

### PDF doesn't open

- Check that the PDF file exists in `frontend/public/pdf/`
- Verify the filename matches exactly (including spaces and special characters)
- Check browser console for 404 errors
- Ensure the frontend has been restarted after adding PDFs

### Button doesn't appear

- Verify you're viewing Dataset 2 (not Dataset 1)
- Check that the entry has a `file_name` field in the JSON
- Ensure you've clicked "Show Full Visit Data" (button only appears there)

### Filename encoding issues

- The system handles URL encoding automatically
- If issues persist, check that the filename in JSON matches the actual file name
- Spaces and special characters should work correctly

## Future Enhancements

Potential improvements:
- PDF viewer embedded in modal (instead of new tab)
- PDF preview thumbnail
- Multiple PDF support per entry
- PDF search functionality

