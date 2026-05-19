# PDF Files Directory

This directory contains PDF files that can be opened from the timeline viewer.

## How It Works

1. When viewing Dataset 2 entries in the timeline
2. Click on reasoning text to open the modal
3. Click "Show Full Visit Data" to view the full visit text
4. Click "📄 Open PDF" button to open the associated PDF file

## File Naming

PDF files should be named exactly as they appear in the `file_name` field of Dataset 2 entries.

For example, if the `file_name` in the JSON is:
```
Frank Naeymi Rad UCSF Health Result 03_15_2025.pdf
```

Then the PDF file should be named:
```
Frank Naeymi Rad UCSF Health Result 03_15_2025.pdf
```

## Adding PDFs

1. Place your PDF files in this directory (`frontend/public/pdf/`)
2. Ensure the filename matches exactly with the `file_name` field in `timeline-dataset2.json`
3. The PDF will automatically be accessible when clicking "Open PDF" in the UI

## Notes

- PDFs are served from `/pdf/filename.pdf` in the React app
- Files in `public/` are accessible at the root URL path
- Only Dataset 2 entries with `file_name` field will show the "Open PDF" button

