#!/bin/bash

echo "🚀 Starting Medical Timeline Viewer Frontend"
echo "============================================"
echo ""

cd frontend

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Run the startup script
./start.sh

