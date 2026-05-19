from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
import os
import sys
import time

# Load environment variables from .env file
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

# Add scripts folder to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'scripts'))
from openrouter_client import OpenRouterClient

app = Flask(__name__)
CORS(app)

# Initialize OpenRouter client
OPENROUTER_API_KEY = os.getenv('OPENROUTER_API_KEY')
if not OPENROUTER_API_KEY:
    raise ValueError("OPENROUTER_API_KEY environment variable not set. Please check backend/.env file")

openrouter_client = OpenRouterClient(OPENROUTER_API_KEY)

def analyze_with_model(visit_text, model_type):
    """Analyze visit text using OpenRouter models"""
    
    system_prompt = """You are a medical AI assistant. Read the PATIENT CASE and return ONLY JSON."""
    
    user_prompt = f"""You are a medical AI assistant. Read the PATIENT CASE and return ONLY JSON.
GOAL
Extract medical problems with Severity + Status + short reasoning.

PRIORITY / RECENCY
- Prefer last ≤3 months over older data.
- New problems and abnormal recent tests come first.

SEVERITY
- Red: new (<3 mo), acute, cancer/infection, severe red-flag sx (fever/chills/rigors/nocturnal pain/syncope), abnormal new tests, incidental serious findings pending MD review.
- Yellow: on meds/under active treatment/partially controlled, abnormal tests, chronic not at goal.
- Green: stable, well-controlled, asymptomatic, or resolved.
- Normal/negative recent results → consider downgrading one level if consistent with notes.

STATUS
- Active/Under Evaluation: new or diagnostic phase/pending tests.
- Stable: chronic at goal/no complications.
- Improving: "better/responding".
- Worsening: "worse/persistent/not responding/recurrence".
- Resolved: no current symptoms + normal follow-up or explicitly resolved.

LINKAGE / CONSISTENCY
- Every medication must map to a problem (≥ Yellow).
- Plans/tests must map to a problem or DDx of that problem.
- If consultant renames the problem (e.g., Chest Pain → Angina), use the more specific Dx unless primary explicitly overrides.

EPISODES
- Distinguish new episode vs continuation (e.g., recurrent back pain). Summarize episode count when obvious.

RED-FLAG LOGIC
- Worst-first for high-risk patterns: Fever±chills/rigors, nocturnal pain, chest pain + arm/neck pain, SOB + syncope, headache + syncope, etc.

TEXT CUES
- Map "better/improved/responding/PT helping" → Improving.
- "worse/persistent/not responding" → Worsening.
- "at goal/well controlled/no complications" → Stable/Green.

OUTPUT (strict JSON array):
[
  {{
    "problemName": "PROBLEM_NAME",
    "severity": "Red|Yellow|Green",
    "status": "Active/Under Evaluation|Stable|Improving|Worsening|Resolved",
    "reasoning": "1–2 lines citing key evidence (dates/tests/symptoms/meds)."
  }}
]
CONSTRAINTS
- Use recent dates/tests to justify ordering/severity.
- No extra text before/after JSON. If none, return [].


PATIENT CASE:
{visit_text}"""

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt}
    ]
    
    try:
        if model_type == "gpt5":
            response = openrouter_client.chat_completion("openai/gpt-5", messages, max_tokens=4096, temperature=0.2)
        elif model_type == "gemini25":
            response = openrouter_client.chat_completion("google/gemini-2.5-pro", messages, max_tokens=4096, temperature=0.2)
        else:
            return {"error": f"Unknown model type: {model_type}", "problems": []}
        
        if response and "choices" in response:
            result = response["choices"][0]["message"]["content"].strip()
            
            # Parse JSON from response
            import json
            # Remove any markdown code blocks if present
            if result.startswith("```"):
                lines = result.split('\n')
                result = '\n'.join(lines[1:-1]) if len(lines) > 2 else result
            
            # Parse JSON - can be either an array directly or wrapped in an object
            parsed = json.loads(result)
            
            # If it's an array, convert to object with problems array
            if isinstance(parsed, list):
                analysis = {"problems": parsed}
            else:
                analysis = parsed
            
            return analysis
        else:
            return {"error": "No response from model", "problems": []}
            
    except Exception as e:
        print(f"Error in analyze_with_model: {str(e)}")
        return {"error": str(e), "problems": []}

@app.route('/api/analyze', methods=['POST'])
def analyze_visit():
    """Endpoint to analyze visit text with AI models"""
    
    try:
        data = request.json
        visit_text = data.get('visit_text', '')
        
        if not visit_text:
            return jsonify({"error": "No visit text provided"}), 400
        
        print("Analyzing visit text with GPT-5...")
        gpt5_result = analyze_with_model(visit_text, "gpt5")
        
        time.sleep(1)  # Add delay between requests
        
        print("Analyzing visit text with Gemini 2.5 Pro...")
        gemini_result = analyze_with_model(visit_text, "gemini25")
        
        # Format response for the UI
        response = {
            "GPT 5": gpt5_result if "error" not in gpt5_result else {"problems": []},
            "Gemini 2.5 Pro": gemini_result if "error" not in gemini_result else {"problems": []}
        }
        
        return jsonify(response)
        
    except Exception as e:
        print(f"Error in analyze_visit endpoint: {str(e)}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    port = 5001
    print(f"Starting AI Analysis API server on http://localhost:{port}")
    print("Make sure to set OPENROUTER_API_KEY environment variable")
    print("Using models: GPT-5 and Gemini 2.5 Pro via OpenRouter")
    app.run(debug=True, port=port)
