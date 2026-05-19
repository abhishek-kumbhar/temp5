#!/bin/bash

echo "🚀 Starting AI Analysis Backend API"
echo "===================================="
echo ""

# Check if .env file exists in backend directory
if [ ! -f backend/.env ]; then
    echo "⚠️  Error: backend/.env file not found!"
    echo ""
    echo "Please create backend/.env file with your OpenRouter API key:"
    echo "  OPENROUTER_API_KEY=your_key_here"
    echo ""
    echo "Or copy from the example:"
    echo "  cp backend/.env.example backend/.env"
    echo "  # Then edit backend/.env with your actual key"
    echo ""
    exit 1
fi

echo "✅ Configuration found"
echo ""

cd backend
./start_api.sh

