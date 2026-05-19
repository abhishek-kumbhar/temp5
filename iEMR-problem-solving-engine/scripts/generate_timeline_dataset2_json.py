#!/usr/bin/env python3
"""
Script to generate timeline-dataset2.json from Excel file with file_name column.
Saves to data/processed/ and optionally copies to frontend/src/data/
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
        
        parsed = json.loads(output_str)
        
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
                # Find the position where parsing failed
                error_pos = getattr(e, 'pos', len(output_str))
                
                # Try to extract valid JSON objects before the truncation
                partial_str = output_str[:error_pos]
                
                # Try to close incomplete structures
                open_braces = partial_str.count('{') - partial_str.count('}')
                open_brackets = partial_str.count('[') - partial_str.count(']')
                
                # Find the last complete object
                last_complete_pos = partial_str.rfind('}')
                if last_complete_pos > 0:
                    # Try to parse up to the last complete object
                    candidate = output_str[:last_complete_pos + 1]
                    if candidate.strip().startswith('['):
                        if not candidate.strip().endswith(']'):
                            candidate += ']'
                        parsed = json.loads(candidate)
                        if isinstance(parsed, list):
                            print(f"Warning: Recovered {len(parsed)} items from truncated JSON")
                            return parsed
                else:
                    # Fallback: try to fix by closing braces
                    fixed = partial_str
                    fixed += '"'  # Close unterminated string
                    fixed += '}' * open_braces
                    fixed += ']' * open_brackets
                    try:
                        parsed = json.loads(fixed)
                        if isinstance(parsed, list):
                            print(f"Warning: Recovered {len(parsed)} items from truncated JSON (fixed)")
                            return parsed
                        elif isinstance(parsed, dict):
                            if 'problems' in parsed:
                                return parsed['problems']
                            return [parsed]
                    except:
                        pass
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
    if date_str == '':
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


def generate_timeline_dataset2_json(excel_path: str, output_path: str, copy_to_frontend: bool = True):
    """
    Generate timeline-dataset2.json from Excel file.
    
    Expected Excel columns:
    - visit_index
    - file_name (important - for future PDF opening)
    - Problem_name (ignored - empty column)
    - visit_data
    - admit_date
    - LLM_output (MedGemma)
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
        if 'visit_index' in col_lower:
            column_mapping[col] = 'visit_index'
        elif 'file_name' in col_lower:
            column_mapping[col] = 'file_name'
        elif 'problem_name' in col_lower:
            column_mapping[col] = 'problem_name'  # Will be ignored
        elif 'visit_data' in col_lower:
            column_mapping[col] = 'visit_data'
        elif 'admit_date' in col_lower:
            column_mapping[col] = 'admit_date'
        elif 'llm_output' in col_lower and 'medgemma' in col_lower:
            column_mapping[col] = 'llm_output_medgemma'
    
    # Rename columns
    if column_mapping:
        df = df.rename(columns=column_mapping)
    
    # Verify required columns exist
    required_cols = ['visit_index', 'file_name', 'visit_data', 'admit_date']
    missing_cols = [col for col in required_cols if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}. Found columns: {list(df.columns)}")
    
    print(f"Found {len(df)} rows")
    print(f"Columns: {list(df.columns)}")
    
    # Build timeline data
    timeline_data = []
    
    for idx, row in df.iterrows():
        # Parse dates
        admit_date = parse_date(row.get('admit_date'))
        
        # Get visit_data (if available)
        visit_data = str(row.get('visit_data', '')).strip() if not pd.isna(row.get('visit_data')) else ''
        
        # Get file_name (important for PDF opening)
        file_name = str(row.get('file_name', '')).strip() if not pd.isna(row.get('file_name')) else ''
        
        # Parse LLM outputs
        medgemma_output = parse_llm_output(row.get('llm_output_medgemma'))
        
        # Get problem name header from first problem in LLM output, or use empty string
        problem_name = ''
        if medgemma_output and len(medgemma_output) > 0:
            problem_name = medgemma_output[0].get('problemName', '').upper()
        
        # Build entry matching timeline-test.json format but with file_name
        entry = {
            'row_index': int(row.get('visit_index', idx)),  # Use visit_index as row_index
            'admit_date': admit_date or '',
            'visit_index': int(row.get('visit_index', idx + 1)),
            'problem_name_header': problem_name,
            'problem_status': '',
            'severity': '',
            'visit_data': visit_data,
            'file_name': file_name,  # Important: store file_name for PDF opening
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
            'frontend', 'src', 'data', 'timeline-dataset2.json'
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
    default_excel = 'data/raw/dataset-2.xlsx'
    default_output = 'data/processed/timeline-dataset2.json'
    
    # Get paths from command line or use defaults
    excel_path = sys.argv[1] if len(sys.argv) > 1 else default_excel
    output_path = sys.argv[2] if len(sys.argv) > 2 else default_output
    
    # Check if --no-copy flag is set
    copy_to_frontend = '--no-copy' not in sys.argv
    
    # Check if Excel file exists
    if not os.path.exists(excel_path):
        print(f"Error: Excel file not found: {excel_path}")
        print(f"\nUsage: python generate_timeline_dataset2_json.py [excel_file] [output_json_file] [--no-copy]")
        print(f"Example: python generate_timeline_dataset2_json.py data/raw/dataset-2.xlsx data/processed/timeline-dataset2.json")
        print(f"  Use --no-copy to skip copying to frontend/src/data/")
        sys.exit(1)
    
    try:
        generate_timeline_dataset2_json(excel_path, output_path, copy_to_frontend)
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

