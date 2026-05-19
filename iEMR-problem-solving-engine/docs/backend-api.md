# Backend API Documentation

The backend provides a Flask API for AI-powered analysis of medical visit text.

## Configuration

The backend reads configuration from the `.env` file in the `backend/` directory.

### Setup

1. **Copy the example file:**
```bash
cd backend
cp .env.example .env
```

2. **Edit `.env` with your API key:**
```bash
# Get your key from https://openrouter.ai/keys
OPENROUTER_API_KEY=your_actual_key_here
```

### Environment Variables

- **`OPENROUTER_API_KEY`** - Your OpenRouter API key (required)
- **`API_PORT`** - Port for the Flask API (default: 5001)

### Security Note

⚠️ **Never commit `.env` to version control!**
- The `.env` file is already in `.gitignore`
- Only commit `.env.example` with placeholder values

## Running the Backend

### From Project Root

```bash
./start_backend.sh
```

### Manually

```bash
cd backend
./start_api.sh
```

### Using Python Directly

```bash
cd backend
python3 -m flask --app api.analyze_api run --port 5001
```

The API will run at http://localhost:5001

## API Endpoints

### POST /api/analyze

Analyzes visit text with multiple AI models (GPT-5 and Gemini 2.5 Pro).

**Request:**

```json
{
  "visit_text": "Visit on 03/02/2001 - Office Visit\nThe patient is 50y old Male. Problem BACK PAIN: Onset on 03/02/2001..."
}
```

**Response:**

```json
{
  "GPT 5": {
    "problems": [
      {
        "problemName": "Back Pain",
        "severity": "Yellow",
        "status": "Active",
        "reasoning": "Left flank pain for one week, trace urine blood. Working diagnosis of stone."
      }
    ]
  },
  "Gemini 2.5 Pro": {
    "problems": [
      {
        "problemName": "Back Pain",
        "severity": "Yellow",
        "status": "Active",
        "reasoning": "Left flank pain for one week, trace urine blood. Working diagnosis of stone."
      }
    ]
  }
}
```

**Error Response:**

```json
{
  "error": "Error message here"
}
```

## API Client

The backend uses `backend/scripts/openrouter_client.py` to communicate with the OpenRouter API.

### Supported Models

- **GPT-5** - OpenAI GPT-5 model
- **Gemini 2.5 Pro** - Google Gemini 2.5 Pro model

## CORS Configuration

The API is configured to allow requests from:
- `http://localhost:3000` (default frontend port)

To change this, edit `backend/api/analyze_api.py`:

```python
CORS(app, resources={r"/api/*": {"origins": "http://localhost:3000"}})
```

## Testing the API

### Using curl

```bash
curl -X POST http://localhost:5001/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"visit_text": "Your visit text here"}'
```

### Using Python

```python
import requests

response = requests.post(
    'http://localhost:5001/api/analyze',
    json={'visit_text': 'Your visit text here'}
)
print(response.json())
```

## Troubleshooting

### API key not found

- Verify `.env` file exists in `backend/` directory
- Check `OPENROUTER_API_KEY` is set correctly
- Restart the backend after changing `.env`

### Port already in use

```bash
# Kill existing process
lsof -ti:5001 | xargs kill -9
```

### CORS errors

- Verify frontend is running on `http://localhost:3000`
- Check CORS configuration in `analyze_api.py`
- Ensure backend is running before starting frontend

### API request fails

- Check OpenRouter API key is valid
- Verify internet connection
- Check API rate limits
- Review backend logs for error messages

## File Structure

```
backend/
├── api/
│   └── analyze_api.py      # Flask API endpoints
├── scripts/
│   └── openrouter_client.py # OpenRouter API client
├── requirements.txt         # Python dependencies
├── .env                     # Environment variables (not in git)
├── .env.example            # Example environment file
└── start_api.sh            # Startup script
```

## Dependencies

- **Flask** - Web framework
- **Flask-CORS** - CORS support
- **Requests** - HTTP client for OpenRouter API

Install with:
```bash
cd backend
pip3 install -r requirements.txt
```

## Related Documentation

- [Getting Started Guide](getting-started.md) - Initial setup
- [Frontend Documentation](frontend.md) - Frontend API usage

