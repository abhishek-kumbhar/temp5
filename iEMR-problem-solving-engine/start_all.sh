#!/bin/bash

echo "╔════════════════════════════════════════════════════════════════════════╗"
echo "║                                                                        ║"
echo "║           🚀 Starting iEMR Timeline Viewer - Full Stack               ║"
echo "║                                                                        ║"
echo "╚════════════════════════════════════════════════════════════════════════╝"
echo ""

# Check if backend/.env exists
if [ ! -f backend/.env ]; then
    echo "⚠️  Error: backend/.env file not found!"
    echo ""
    echo "Please create backend/.env file with your OpenRouter API key."
    echo "Your key should already be there. Please check."
    echo ""
    exit 1
fi

echo "✅ Configuration verified"
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Shutting down services..."
    kill $(jobs -p) 2>/dev/null
    exit
}

trap cleanup SIGINT SIGTERM

# Start backend in background
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🔧 Starting Backend API..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
cd backend

# Check and install backend dependencies
if ! python3 -c "import flask" 2>/dev/null; then
    echo "📦 Installing backend dependencies..."
    pip3 install -r requirements.txt
fi

# Start backend API
cd api
python3 analyze_api.py &
BACKEND_PID=$!
cd ../..

echo ""
echo "✅ Backend API starting on http://localhost:5001"
echo ""

# Wait a moment for backend to initialize
sleep 3

# Start frontend
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "⚛️  Starting Frontend..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
cd frontend

# Check and install frontend dependencies
if [ ! -d "node_modules" ]; then
    echo "📦 Installing frontend dependencies..."
    npm install
fi

# Generate data
echo "📊 Generating frontend data..."
node generate-data.js

echo ""
echo "✅ Frontend starting on http://localhost:3000"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 Both services are starting!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🌐 Frontend:  http://localhost:3000"
echo "🔌 Backend:   http://localhost:5001"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Start frontend (this will block and show output)
npm start

# This will only be reached if npm start exits
cleanup

