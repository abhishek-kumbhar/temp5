# Backend API

This directory contains the Flask backend API for AI-powered analysis.

## Quick Start

```bash
# From project root
./start_backend.sh

# Or manually
cd backend
./start_api.sh
```

## Documentation

For complete backend documentation, see:
- **[Backend API Documentation](../docs/backend-api.md)** - Complete API setup, endpoints, and configuration

## Quick Reference

### Setup

1. Copy `.env.example` to `.env`
2. Add your OpenRouter API key to `.env`
3. Run `./start_api.sh`

### API Endpoint

- **POST /api/analyze** - Analyze visit text with AI models
- Runs on http://localhost:5001

For detailed information, see [docs/backend-api.md](../docs/backend-api.md).
