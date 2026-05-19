#!/bin/bash

echo "╔════════════════════════════════════════════════════════════════════════╗"
echo "║                                                                        ║"
echo "║     🚀 Starting iEMR Timeline Viewer - Separate Terminal Windows      ║"
echo "║                                                                        ║"
echo "╚════════════════════════════════════════════════════════════════════════╝"
echo ""

# Check if backend/.env exists
if [ ! -f backend/.env ]; then
    echo "⚠️  Error: backend/.env file not found!"
    echo ""
    echo "Please create backend/.env file with your OpenRouter API key."
    exit 1
fi

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Detect OS and open terminals accordingly
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    echo "🍎 Opening terminals on macOS..."
    echo ""
    
    # Start backend in new terminal
    osascript <<EOF
tell application "Terminal"
    do script "cd '$PROJECT_DIR' && echo '🔧 Starting Backend API...' && echo '' && ./start_backend.sh"
    activate
end tell
EOF
    
    sleep 2
    
    # Start frontend in new terminal
    osascript <<EOF
tell application "Terminal"
    do script "cd '$PROJECT_DIR' && echo '⚛️  Starting Frontend...' && echo '' && ./start_frontend.sh"
    activate
end tell
EOF

elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    echo "🐧 Opening terminals on Linux..."
    echo ""
    
    # Try different terminal emulators
    if command -v gnome-terminal &> /dev/null; then
        gnome-terminal -- bash -c "cd '$PROJECT_DIR' && ./start_backend.sh; exec bash"
        sleep 1
        gnome-terminal -- bash -c "cd '$PROJECT_DIR' && ./start_frontend.sh; exec bash"
    elif command -v xterm &> /dev/null; then
        xterm -e "cd '$PROJECT_DIR' && ./start_backend.sh; bash" &
        sleep 1
        xterm -e "cd '$PROJECT_DIR' && ./start_frontend.sh; bash" &
    else
        echo "⚠️  No supported terminal found. Please run manually:"
        echo "   Terminal 1: ./start_backend.sh"
        echo "   Terminal 2: ./start_frontend.sh"
        exit 1
    fi
else
    echo "⚠️  OS not supported for automatic terminal opening"
    echo ""
    echo "Please open two terminals manually and run:"
    echo "   Terminal 1: ./start_backend.sh"
    echo "   Terminal 2: ./start_frontend.sh"
    exit 1
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Services starting in separate terminals!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🌐 Frontend:  http://localhost:3000"
echo "🔌 Backend:   http://localhost:5001"
echo ""
echo "Check the new terminal windows for service output."

