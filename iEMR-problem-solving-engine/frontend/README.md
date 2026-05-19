# Frontend - Medical Timeline Viewer

React-based interactive timeline visualization for medical problems.

## Quick Start

```bash
# From project root
./start_frontend.sh

# Or manually
cd frontend
npm start
```

The app will open at http://localhost:3000

## Documentation

For complete frontend documentation, see:
- **[Frontend Documentation](../docs/frontend.md)** - Complete frontend setup, features, and configuration
- **[Getting Started Guide](../docs/getting-started.md)** - Installation and setup

## Quick Reference

### Features

- 📅 Interactive timeline with color-coded severity indicators
- 🔍 Filter by severity (Red, Yellow, Green) and status
- 💡 Clickable reasoning with source text
- 📱 Responsive design
- 🤖 AI analysis integration

### Data Files

- `src/data/timeline-test.json` - Test data (when `USE_TEST_DATA = true`)
- `src/data/timeline.json` - Regular data (when `USE_TEST_DATA = false`)

### Updating Data

```bash
# From project root
python3 scripts/generate_timeline_test_json.py
```

For detailed information, see [docs/frontend.md](../docs/frontend.md).
