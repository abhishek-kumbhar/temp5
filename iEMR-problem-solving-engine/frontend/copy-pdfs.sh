#!/bin/bash
# Helper script to copy PDFs from src/data/pdf to public/pdf

SRC_DIR="src/data/pdf"
DEST_DIR="public/pdf"

if [ ! -d "$SRC_DIR" ]; then
    echo "Source directory $SRC_DIR does not exist"
    exit 1
fi

mkdir -p "$DEST_DIR"

echo "Copying PDFs from $SRC_DIR to $DEST_DIR..."
cp -v "$SRC_DIR"/*.pdf "$DEST_DIR/" 2>/dev/null

if [ $? -eq 0 ]; then
    echo "✅ PDFs copied successfully!"
    echo "PDFs are now in $DEST_DIR and accessible in the app"
else
    echo "⚠️  No PDF files found in $SRC_DIR"
fi
