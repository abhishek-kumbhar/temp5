# iEMR Medical Timeline Viewer - Documentation

Welcome to the iEMR Medical Timeline Viewer documentation. This system processes Excel-based EMR data and presents it through an interactive React web interface with AI-powered analysis.

## 📚 Documentation Index

### Getting Started
- **[Getting Started Guide](getting-started.md)** - Installation, setup, and quick start
- **[Project Structure](project-structure.md)** - Directory layout and architecture

### Data Management
- **[Data Management Guide](data-management.md)** - Working with Excel files, processing data, file structure

### Development
- **[Backend API Documentation](backend-api.md)** - Flask API setup, endpoints, configuration
- **[Frontend Documentation](frontend.md)** - React app structure, data loading, test data setup

### Implementation Details
- **[Color Truth Implementation](COLOR_TRUTH_IMPLEMENTATION.md)** - Severity color coding system
- **[Persistent Visibility Implementation](PERSISTENT_VISIBILITY_IMPLEMENTATION.md)** - Critical problem visibility

## 🚀 Quick Start

```bash
# Install dependencies
cd backend && pip3 install -r requirements.txt
cd ../frontend && npm install

# Process data
python3 scripts/generate_timeline_test_json.py

# Start the application
./start_all.sh
```

Opens at http://localhost:3000

## 📋 Key Features

- **Interactive Timeline**: Chronological view of patient visits
- **Color-Coded Severity**: Red (Critical), Yellow (Moderate), Green (Stable)
- **AI Analysis**: Multi-model support (MedGemma, GPT-5, Gemini 2.5 Pro)
- **Smart Filtering**: Date ranges, severity, status filters
- **Problem Grouping**: Automatic grouping with normalization

## 📖 For More Information

- See [Getting Started](getting-started.md) for detailed setup instructions
- See [Data Management](data-management.md) for working with your data files
- See [Project Structure](project-structure.md) for technical architecture

---

**Note**: This tool is for research and educational purposes. Always verify AI-generated medical information with qualified healthcare professionals.

