#!/usr/bin/env python3
"""
OpenRouter Client for AI Model Access
"""

import requests
# import json
import time
from typing import Dict, List, Optional

class OpenRouterClient:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.base_url = "https://openrouter.ai/api/v1"
        self.headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }
    
    def chat_completion(self, model: str, messages: List[Dict[str, str]], max_tokens: int = 4096, temperature: float = 0.2) -> Optional[Dict]:
        payload = {
            "model": model,
            "messages": messages,
            "max_tokens": max_tokens,
            "temperature": temperature
        }
        
        try:
            response = requests.post(f"{self.base_url}/chat/completions", headers=self.headers, json=payload)
            response.raise_for_status()
            return response.json()
        except requests.exceptions.RequestException as e:
            print(f"Error with {model}: {e}")
            return None
    
    def chat_with_chatgpt5(self, prompt: str, max_tokens: int = 4096) -> Optional[str]:
        messages = [
            {"role": "user", "content": prompt}
        ]
        
        response = self.chat_completion(
            model="openai/gpt-5",
            messages=messages,
            max_tokens=max_tokens
        )
        
        if response and "choices" in response:
            return response["choices"][0]["message"]["content"]
        return None
    
    def chat_with_gemini_pro(self, prompt: str, max_tokens: int = 4096) -> Optional[str]:
        messages = [{"role": "user", "content": prompt}]
        response = self.chat_completion("google/gemini-2.5-pro", messages, max_tokens)
        
        if response and "choices" in response:
            return response["choices"][0]["message"]["content"]
        return None
    
    def compare_models(self, prompt: str) -> Dict[str, Optional[str]]:
        results = {}
        
        print("Getting response from ChatGPT-5...")
        results["chatgpt5"] = self.chat_with_chatgpt5(prompt)
        
        # Add a small delay between requests
        time.sleep(1)
        
        print("Getting response from Gemini-2.5-Pro...")
        results["gemini25"] = self.chat_with_gemini_pro(prompt)
        
        return results