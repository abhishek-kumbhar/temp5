#!/bin/bash

echo "🚀 Starting Medical Timeline Viewer..."

# Generate static data
echo "📊 Generating static data..."
node generate-data.js

# Start React app
echo "⚛️  Starting React development server..."
npm start

