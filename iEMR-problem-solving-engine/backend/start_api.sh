#!/bin/bash

# Check if .env file exists
if [ ! -f .env ]; then
    echo "⚠️  Error: .env file not found!"
    echo ""
    echo "Please create backend/.env file with your OpenRouter API key:"
    echo "  OPENROUTER_API_KEY=your_key_here"
    echo ""
    echo "Or copy from the example:"
    echo "  cp .env.example .env"
    echo "  # Then edit .env with your actual key"
    echo ""
    exit 1
fi

echo "✅ Found .env file"

# Install dependencies if needed
if ! python3 -c "import flask" 2>/dev/null; then
    echo "Installing dependencies..."
    pip3 install -r requirements.txt
fi

# Start the API server
echo "Starting AI Analysis API server..."
cd api
python3 analyze_api.py
