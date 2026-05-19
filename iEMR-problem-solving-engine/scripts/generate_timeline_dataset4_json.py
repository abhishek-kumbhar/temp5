#!/usr/bin/env python3
"""
Script to generate timeline-dataset4.json from Excel file with CDA documents.
Saves to data/processed/ and optionally copies to frontend/src/data/

Expected Excel columns:
- Extracted Date (skip rows where this is "Not Found" or missing)
- visit_text
- response (LLM output JSON)
"""

import pandas as pd
import json
import os
import shutil
from datetime import datetime
from typing import Dict, List, Any, Optional


def parse_llm_output(llm_output: Any) -> List[Dict[str, Any]]:
    """
    Parse LLM output which could be:
    - JSON string with double quotes ("")
    - Already parsed JSON object
    - Empty/NaN/null
    """
    if pd.isna(llm_output) or llm_output is None or str(llm_output).strip() == '':
        return []
    
    try:
        # If it's already a dict/list, return as is
        if isinstance(llm_output, (dict, list)):
            if isinstance(llm_output, dict):
                # If it has a 'problems' key, extract that
                if 'problems' in llm_output:
                    return llm_output['problems']
                # Otherwise treat the dict as a single problem
                return [llm_output]
            return llm_output
        
        # Try to parse as JSON string
        output_str = str(llm_output).strip()
        
        # Fix double quotes issue ("" -> ")
        output_str = output_str.replace('""', '"')
        
        # Remove markdown code blocks if present
        if output_str.startswith('```'):
            lines = output_str.split('\n')
            if len(lines) > 2:
                output_str = '\n'.join(lines[1:-1])
        
        # Clean control characters that break JSON parsing
        # JSON doesn't allow unescaped control characters in strings
        # Use regex to find and escape control characters within string values
        import re
        
        def escape_control_chars(text):
            """Escape control characters in JSON string values"""
            # Pattern to match string values: "..." but not escaped quotes
            # We'll process the string character by character to handle escaped quotes correctly
            result = []
            i = 0
            in_string = False
            escape_next = False
            
            while i < len(text):
                char = text[i]
                
                if escape_next:
                    result.append(char)
                    escape_next = False
                    i += 1
                    continue
                
                if char == '\\':
                    result.append(char)
                    escape_next = True
                    i += 1
                    continue
                
                if char == '"':
                    in_string = not in_string
                    result.append(char)
                    i += 1
                    continue
                
                if in_string:
                    # Inside a string value - escape control characters
                    code = ord(char)
                    if code < 32:  # Control character
                        if char == '\n':
                            result.append('\\n')
                        elif char == '\r':
                            result.append('\\r')
                        elif char == '\t':
                            result.append('\\t')
                        else:
                            # Other control characters - escape as unicode
                            result.append(f'\\u{code:04x}')
                    else:
                        result.append(char)
                else:
                    result.append(char)
                
                i += 1
            
            return ''.join(result)
        
        # Try parsing with cleaned string
        try:
            cleaned_str = escape_control_chars(output_str)
            parsed = json.loads(cleaned_str)
        except json.JSONDecodeError as parse_err:
            # If cleaning didn't work, the JSON might have structural issues
            # Try the original in case the error was misleading
            try:
                parsed = json.loads(output_str)
            except:
                # Re-raise the original error to trigger recovery logic
                raise parse_err
        
        # Handle different JSON structures
        if isinstance(parsed, list):
            return parsed
        elif isinstance(parsed, dict):
            if 'problems' in parsed:
                return parsed['problems']
            # Single problem as dict
            return [parsed]
        else:
            return []
            
    except (json.JSONDecodeError, ValueError, TypeError) as e:
        output_str = str(llm_output).strip()
        
        # Try fixing double quotes before error handling
        output_str = output_str.replace('""', '"')
        
        # Try to recover partial JSON for truncated strings
        if isinstance(e, json.JSONDecodeError):
            try:
                # First, try to parse with a more lenient approach
                # Remove markdown code blocks if present
                if output_str.startswith('```'):
                    lines = output_str.split('\n')
                    if len(lines) > 2:
                        output_str = '\n'.join(lines[1:-1])
                
                # Try to find and extract complete JSON objects more carefully
                # Look for the last complete array element
                if output_str.strip().startswith('['):
                    # Count braces to find where nested objects end
                    brace_count = 0
                    bracket_count = 0
                    in_string = False
                    escape_next = False
                    last_complete_end = -1
                    
                    for i, char in enumerate(output_str):
                        if escape_next:
                            escape_next = False
                            continue
                        if char == '\\':
                            escape_next = True
                            continue
                        if char == '"' and not escape_next:
                            in_string = not in_string
                            continue
                        if in_string:
                            continue
                        
                        if char == '[':
                            bracket_count += 1
                        elif char == ']':
                            bracket_count -= 1
                        elif char == '{':
                            brace_count += 1
                        elif char == '}':
                            brace_count -= 1
                            # If we've closed all braces and brackets, this might be a complete object
                            if brace_count == 0 and bracket_count == 1:
                                last_complete_end = i
                    
                    # If we found a complete object, try to extract it
                    if last_complete_end > 0:
                        candidate = output_str[:last_complete_end + 1]
                        # Make sure it's a complete array
                        if not candidate.strip().endswith(']'):
                            candidate += ']'
                        try:
                            parsed = json.loads(candidate)
                            if isinstance(parsed, list):
                                print(f"Warning: Recovered {len(parsed)} items from truncated JSON")
                                return parsed
                        except:
                            pass
                
                # Fallback: try simpler recovery
                error_pos = getattr(e, 'pos', len(output_str))
                partial_str = output_str[:error_pos]
                
                # Try to close incomplete structures more carefully
                open_braces = partial_str.count('{') - partial_str.count('}')
                open_brackets = partial_str.count('[') - partial_str.count(']')
                
                # Find the last complete object by looking for complete nested structures
                # Start from the end and work backwards to find complete objects
                for end_pos in range(len(partial_str) - 1, -1, -1):
                    candidate = partial_str[:end_pos + 1]
                    # Count braces in candidate
                    cand_braces = candidate.count('{') - candidate.count('}')
                    cand_brackets = candidate.count('[') - candidate.count(']')
                    
                    # If braces and brackets are balanced, try parsing
                    if cand_braces == 0 and cand_brackets >= 0:
                        if candidate.strip().startswith('['):
                            if not candidate.strip().endswith(']') and cand_brackets == 1:
                                candidate += ']'
                            try:
                                parsed = json.loads(candidate)
                                if isinstance(parsed, list) and len(parsed) > 0:
                                    # Verify the last item has complete reasoningSource
                                    last_item = parsed[-1]
                                    if isinstance(last_item, dict) and 'reasoningSource' in last_item:
                                        rs = last_item['reasoningSource']
                                        if isinstance(rs, dict) and 'sourceSnippet' in rs:
                                            print(f"Warning: Recovered {len(parsed)} items from truncated JSON")
                                            return parsed
                            except:
                                continue
                
            except Exception as recovery_error:
                pass
        
        print(f"Warning: Could not parse LLM output: {e}")
        print(f"Output preview: {output_str[:200]}...")
        return []


def parse_date(date_str: Any) -> Optional[str]:
    """Parse date string and return formatted date as MM/DD/YYYY."""
    if pd.isna(date_str) or date_str is None:
        return None
    
    # Handle pandas Timestamp objects
    if isinstance(date_str, pd.Timestamp):
        return date_str.strftime('%m/%d/%Y')
    
    date_str = str(date_str).strip()
    if date_str == '' or date_str.lower() == 'not found':
        return None
    
    # Try multiple date formats
    formats = [
        '%m/%d/%Y',
        '%Y-%m-%d',
        '%m-%d-%Y',
        '%Y/%m/%d',
        '%d/%m/%Y',
        '%m/%d/%Y %H:%M',
        '%Y-%m-%d %H:%M:%S',
        '%Y-%m-%d %H:%M:%S.%f',
    ]
    
    for fmt in formats:
        try:
            dt = datetime.strptime(date_str, fmt)
            return dt.strftime('%m/%d/%Y')
        except ValueError:
            continue
    
    # Return as-is if can't parse
    return date_str


def generate_timeline_dataset4_json(excel_path: str, output_path: str, copy_to_frontend: bool = True):
    """
    Generate timeline-dataset4.json from Excel file.
    
    Expected Excel columns:
    - Extracted Date (skip rows where this is "Not Found" or missing)
    - visit_text
    - response (LLM output JSON)
    """
    
    print(f"Reading Excel file: {excel_path}")
    
    # Read Excel file
    df = pd.read_excel(excel_path)
    
    # Normalize column names (handle variations)
    column_mapping = {}
    for col in df.columns:
        col_str = str(col).strip()
        col_lower = col_str.lower()
        
        # Map columns
        if 'extracted date' in col_lower or 'date' in col_lower:
            column_mapping[col] = 'extracted_date'
        elif 'visit_text' in col_lower or 'visit text' in col_lower:
            column_mapping[col] = 'visit_text'
        elif 'response' in col_lower:
            column_mapping[col] = 'response'
    
    # Rename columns
    if column_mapping:
        df = df.rename(columns=column_mapping)
    
    # Verify required columns exist
    required_cols = ['extracted_date', 'visit_text', 'response']
    missing_cols = [col for col in required_cols if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}. Found columns: {list(df.columns)}")
    
    print(f"Found {len(df)} rows")
    print(f"Columns: {list(df.columns)}")
    
    # Filter out rows where date is "Not Found" or missing
    initial_count = len(df)
    
    # Check for "Not Found" string or missing dates
    def is_valid_date(date_val):
        if pd.isna(date_val):
            return False
        date_str = str(date_val).strip()
        if date_str == '' or date_str.lower() == 'not found':
            return False
        return True
    
    df = df[df['extracted_date'].apply(is_valid_date)].copy()
    
    skipped_count = initial_count - len(df)
    if skipped_count > 0:
        print(f"Skipped {skipped_count} rows with missing or 'Not Found' dates")
    
    print(f"Processing {len(df)} rows with valid dates")
    
    # Build timeline data
    timeline_data = []
    
    for idx, row in df.iterrows():
        # Parse date
        extracted_date = parse_date(row.get('extracted_date'))
        
        # Skip if date parsing failed
        if extracted_date is None:
            print(f"Warning: Skipping row {idx} - could not parse date: {row.get('extracted_date')}")
            continue
        
        # Get visit_text (if available)
        visit_text = str(row.get('visit_text', '')).strip() if not pd.isna(row.get('visit_text')) else ''
        
        # Parse LLM output from response column
        medgemma_output = parse_llm_output(row.get('response'))
        
        # Get problem name header from first problem in LLM output, or use empty string
        problem_name = ''
        if medgemma_output and len(medgemma_output) > 0:
            problem_name = medgemma_output[0].get('problemName', '').upper()
        
        # Generate visit_index (use row number + 1, or use a sequential index)
        visit_index = len(timeline_data) + 1
        
        # Build entry matching timeline-test.json format
        entry = {
            'row_index': visit_index,  # Will be updated after sorting
            'admit_date': extracted_date or '',  # Use extracted_date from Excel
            'visit_index': visit_index,
            'problem_name_header': problem_name,
            'problem_status': '',
            'severity': '',
            'visit_data': visit_text,
            'file_name': '',  # Not available in Dataset 4
            'llm_outputs': {
                'MedGemma': medgemma_output
            }
        }
        
        timeline_data.append(entry)
    
    # Sort by visit_index (descending, like the example)
    timeline_data.sort(key=lambda x: x['visit_index'], reverse=True)
    
    # Update row_index to be descending (999, 998, 997, ...)
    for i, entry in enumerate(timeline_data):
        entry['row_index'] = len(timeline_data) - i
    
    # Build final JSON structure matching timeline-test.json format
    output_data = {
        'success': True,
        'data': timeline_data
    }
    
    # Ensure output directory exists
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    # Write JSON file
    print(f"\nWriting JSON to: {output_path}")
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(output_data, f, indent=2, ensure_ascii=False)
    
    print(f"Success! Generated {output_path}")
    print(f"Total entries: {len(timeline_data)}")
    
    # Copy to frontend if requested
    if copy_to_frontend:
        frontend_path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(output_path))),
            'frontend', 'src', 'data', 'timeline-dataset4.json'
        )
        
        # Ensure frontend directory exists
        os.makedirs(os.path.dirname(frontend_path), exist_ok=True)
        
        print(f"\nCopying to frontend: {frontend_path}")
        shutil.copy2(output_path, frontend_path)
        print(f"Success! Copied to {frontend_path}")
    
    return output_path


if __name__ == '__main__':
    import sys
    
    # Default paths
    default_excel = 'data/raw/dataset-4.xlsx'
    default_output = 'data/processed/timeline-dataset4.json'
    
    # Get paths from command line or use defaults
    excel_path = sys.argv[1] if len(sys.argv) > 1 else default_excel
    output_path = sys.argv[2] if len(sys.argv) > 2 else default_output
    
    # Check if --no-copy flag is set
    copy_to_frontend = '--no-copy' not in sys.argv
    
    # Check if Excel file exists
    if not os.path.exists(excel_path):
        print(f"Error: Excel file not found: {excel_path}")
        print(f"\nUsage: python generate_timeline_dataset4_json.py [excel_file] [output_json_file] [--no-copy]")
        print(f"Example: python generate_timeline_dataset4_json.py data/raw/dataset-4.xlsx data/processed/timeline-dataset4.json")
        print(f"  Use --no-copy to skip copying to frontend/src/data/")
        sys.exit(1)
    
    try:
        generate_timeline_dataset4_json(excel_path, output_path, copy_to_frontend)
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

