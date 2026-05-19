#!/usr/bin/env python3
"""
Script to generate extracted-timeline.json from Excel file with LLM outputs.
"""

import pandas as pd
import json
import os
from datetime import datetime
from collections import OrderedDict
from typing import Dict, List, Any, Optional


def parse_llm_output(llm_output: Any) -> List[Dict[str, Any]]:
    """
    Parse LLM output which could be:
    - JSON string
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
        
        # Try to recover partial JSON for truncated strings
        if isinstance(e, json.JSONDecodeError) and 'Unterminated string' in str(e):
            try:
                # Find the position where parsing failed
                error_pos = getattr(e, 'pos', len(output_str))
                
                # Try to extract valid JSON objects before the truncation
                # Look for complete JSON objects/arrays
                partial_str = output_str[:error_pos]
                
                # Try to close incomplete structures
                open_braces = partial_str.count('{') - partial_str.count('}')
                open_brackets = partial_str.count('[') - partial_str.count(']')
                
                # Find the last complete object
                # Look backwards from error position for a complete JSON object
                last_complete_pos = partial_str.rfind('}')
                if last_complete_pos > 0:
                    # Try to parse up to the last complete object
                    candidate = output_str[:last_complete_pos + 1]
                    if candidate.strip().startswith('['):
                        # If it starts with [, try to make it a valid array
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
                    parsed = json.loads(fixed)
                    if isinstance(parsed, list):
                        print(f"Warning: Recovered {len(parsed)} items from truncated JSON (fixed)")
                        return parsed
                    elif isinstance(parsed, dict):
                        if 'problems' in parsed:
                            return parsed['problems']
                        return [parsed]
            except Exception as recovery_error:
                print(f"Warning: Could not parse LLM output: {e}")
                print(f"Recovery also failed: {recovery_error}")
                print(f"Output was: {output_str[:200]}")
        else:
            print(f"Warning: Could not parse LLM output: {e}")
            print(f"Output was: {output_str[:200]}")
        
        return []


def extract_statistics(timeline_data: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Extract statistics from timeline data."""
    problems_set = set()
    severities_set = set()
    statuses_set = set()
    visit_indices = set()
    
    for entry in timeline_data:
        # Extract problem name from header
        if entry.get('problem_name_header'):
            problems_set.add(entry['problem_name_header'])
        
        # Track visit indices for total_visits calculation
        visit_idx = entry.get('visit_index')
        if visit_idx is not None:
            visit_indices.add(visit_idx)
        
        # Extract from LLM outputs
        llm_outputs = entry.get('llm_outputs', {})
        for model_name, problems in llm_outputs.items():
            for problem in problems:
                if 'problemName' in problem:
                    problems_set.add(problem['problemName'])
                if 'severity' in problem:
                    severities_set.add(problem['severity'])
                if 'status' in problem:
                    statuses_set.add(problem['status'])
    
    return {
        'total_visits': len(visit_indices) if visit_indices else len(timeline_data),
        'severities': sorted(list(severities_set)),
        'statuses': sorted(list(statuses_set)),
        'problems': sorted(list(problems_set))
    }


def parse_date(date_str: Any) -> Optional[str]:
    """Parse date string and return formatted date."""
    if pd.isna(date_str) or date_str is None:
        return None
    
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
    ]
    
    for fmt in formats:
        try:
            dt = datetime.strptime(date_str, fmt)
            return dt.strftime('%m/%d/%Y')
        except ValueError:
            continue
    
    # Return as-is if can't parse
    return date_str


def generate_timeline_json(excel_path: str, output_path: str):
    """
    Generate extracted-timeline.json from Excel file.
    
    Expected Excel columns:
    - visit_index
    - Problem_name
    - admit_date
    - LLM_output (MedGemma)
    - LLM_output (GPT 5)
    - LLM_output (Gemini 2.5 Pro)
    """
    
    print(f"Reading Excel file: {excel_path}")
    
    # Read Excel file
    df = pd.read_excel(excel_path)
    
    # Normalize column names (handle variations)
    # First, try exact matches for common column name formats
    exact_mappings = {
        'LLM_output (MedGemma)': 'llm_output_medgemma',
        'LLM_output (GPT 5)': 'llm_output_gpt5',
        'LLM_output (Gemini 2.5 Pro)': 'llm_output_gemini',
        'Problem_name': 'problem_name',
        'visit_index': 'visit_index',
        'admit_date': 'admit_date',
    }
    
    column_mapping = {}
    for col in df.columns:
        col_str = str(col).strip()
        col_lower = col_str.lower()
        
        # Try exact match first
        if col in exact_mappings:
            column_mapping[col] = exact_mappings[col]
            continue
        
        # Handle visit_index
        if 'visit_index' in col_lower or col_lower == 'visit_index':
            column_mapping[col] = 'visit_index'
        # Handle Problem_name (case variations)
        elif 'problem_name' in col_lower or col_lower == 'problem_name':
            column_mapping[col] = 'problem_name'
        # Handle admit_date
        elif 'admit_date' in col_lower or col_lower == 'admit_date':
            column_mapping[col] = 'admit_date'
        # Handle LLM_output (MedGemma) - exact match or contains MedGemma
        elif 'llm_output' in col_lower and 'medgemma' in col_lower:
            column_mapping[col] = 'llm_output_medgemma'
        # Handle LLM_output (GPT 5) - contains GPT and "5"
        elif 'llm_output' in col_lower and 'gpt' in col_lower and '5' in col_str:
            column_mapping[col] = 'llm_output_gpt5'
        # Handle LLM_output (Gemini 2.5 Pro) - contains Gemini and "2.5"
        elif 'llm_output' in col_lower and 'gemini' in col_lower and '2.5' in col_str:
            column_mapping[col] = 'llm_output_gemini'
    
    # Rename columns
    if column_mapping:
        df = df.rename(columns=column_mapping)
    
    # Verify required columns exist
    required_cols = ['visit_index', 'problem_name', 'admit_date']
    missing_cols = [col for col in required_cols if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}")
    
    print(f"Found {len(df)} rows")
    print(f"Columns: {list(df.columns)}")
    
    # Build timeline data
    timeline_data = []
    dates = []
    
    for idx, row in df.iterrows():
        # Parse dates
        admit_date = parse_date(row.get('admit_date'))
        if admit_date:
            dates.append(admit_date)
        
        # Parse LLM outputs
        medgemma_output = parse_llm_output(row.get('llm_output_medgemma'))
        gpt5_output = parse_llm_output(row.get('llm_output_gpt5'))
        gemini_output = parse_llm_output(row.get('llm_output_gemini'))
        
        # Build entry
        entry = {
            'row_index': int(idx),
            'visit_index': int(row.get('visit_index', idx)),
            'problem_name_header': str(row.get('problem_name', '')).strip(),
            'admit_date': admit_date or '',
            'visit_data': '',  # Not in Excel, leaving empty
            'problem_status': '',  # Not in Excel, leaving empty
            'severity': '',  # Not in Excel, leaving empty
            'llm_outputs': {
                'MedGemma': medgemma_output,
                'GPT 5': gpt5_output,
                'Gemini 2.5 Pro': gemini_output
            }
        }
        
        timeline_data.append(entry)
    
    # Calculate date range
    if dates:
        try:
            # Parse dates for sorting
            parsed_dates = []
            for d in dates:
                try:
                    parsed_dates.append(datetime.strptime(d, '%m/%d/%Y'))
                except:
                    pass
            
            if parsed_dates:
                start_date = min(parsed_dates)
                end_date = max(parsed_dates)
                date_range = {
                    'start': start_date.strftime('%m/%d/%Y %H:%M') if start_date.hour == 0 and start_date.minute == 0 else start_date.strftime('%m/%d/%Y'),
                    'end': end_date.strftime('%Y-%m-%d %H:%M:%S') if end_date.hour == 0 and end_date.minute == 0 else end_date.strftime('%Y-%m-%d %H:%M:%S')
                }
            else:
                date_range = {'start': '', 'end': ''}
        except Exception as e:
            print(f"Warning: Could not calculate date range: {e}")
            date_range = {'start': '', 'end': ''}
    else:
        date_range = {'start': '', 'end': ''}
    
    # Extract statistics
    statistics = extract_statistics(timeline_data)
    
    # Build final JSON structure
    output_data = {
        'metadata': {
            'total_visits': statistics['total_visits'],
            'date_range': date_range,
            'llm_models': ['MedGemma', 'GPT 5', 'Gemini 2.5 Pro']
        },
        'statistics': statistics,
        'timeline_data': timeline_data
    }
    
    # Write JSON file
    print(f"\nWriting JSON to: {output_path}")
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(output_data, f, indent=2, ensure_ascii=False)
    
    print(f"\nSuccess! Generated {output_path}")
    print(f"Total visits: {statistics['total_visits']}")
    print(f"Total problems: {len(statistics['problems'])}")
    print(f"Date range: {date_range['start']} to {date_range['end']}")


if __name__ == '__main__':
    import sys
    
    # Default paths (relative to project root)
    default_excel = '../data/raw/extracted-data (1).xlsx'
    default_output = '../data/processed/extracted-timeline.json'
    
    # Get paths from command line or use defaults
    excel_path = sys.argv[1] if len(sys.argv) > 1 else default_excel
    output_path = sys.argv[2] if len(sys.argv) > 2 else default_output
    
    # Check if Excel file exists
    if not os.path.exists(excel_path):
        print(f"Error: Excel file not found: {excel_path}")
        print(f"\nUsage: python generate_timeline_json.py <excel_file> [output_json_file]")
        print(f"Example: python generate_timeline_json.py data/my_data.xlsx data/extracted-timeline.json")
        sys.exit(1)
    
    try:
        generate_timeline_json(excel_path, output_path)
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

