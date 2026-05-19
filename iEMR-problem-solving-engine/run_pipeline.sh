#!/bin/bash

echo "🔄 Running iEMR Data Processing Pipeline"
echo "========================================"
echo ""

# Navigate to scripts directory
cd scripts

# Check if input file exists
if [ ! -f "../data/raw/extracted-data (1).xlsx" ]; then
    echo "❌ Error: Input file not found at data/raw/extracted-data (1).xlsx"
    exit 1
fi

# Run the data generation script
echo "📊 Step 1: Generating timeline JSON from Excel..."
python3 generate_timeline_json.py

if [ $? -eq 0 ]; then
    echo "✅ Timeline JSON generated successfully"
else
    echo "❌ Error generating timeline JSON"
    exit 1
fi

# Navigate to frontend directory
cd ../frontend

# Generate frontend data files
echo ""
echo "📊 Step 2: Generating frontend data files..."
node generate-data.js

if [ $? -eq 0 ]; then
    echo "✅ Frontend data files generated successfully"
else
    echo "❌ Error generating frontend data files"
    exit 1
fi

echo ""
echo "✅ Pipeline completed successfully!"
echo ""
echo "Next steps:"
echo "  • To start the frontend: cd frontend && npm start"
echo "  • To start the backend API: cd backend && ./start_api.sh"

