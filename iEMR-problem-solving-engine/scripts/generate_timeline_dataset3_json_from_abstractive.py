#!/usr/bin/env python3
"""
Script to generate timeline-dataset3.json from Abstractive Health Excel file.
Reads dataset-3.xlsx with columns: Date, Cleaned_Visit_Note, Cleaned_Visit_note_MedGemma_Results
Skips rows where Cleaned_Visit_note_MedGemma_Results is empty.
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


def format_date(date_value: Any) -> str:
    """
    Format date to MM/DD/YYYY format.
    Handles various date formats from Excel.
    """
    if pd.isna(date_value) or date_value is None:
        return ''
    
    # If it's already a string in the right format
    if isinstance(date_value, str):
        date_str = date_value.strip()
        if date_str == '':
            return ''
        # If it's already in MM/DD/YYYY format, return as is
        if '/' in date_str and len(date_str.split('/')) == 3:
            return date_str
        # Try to parse it
        try:
            # Try various date formats
            for fmt in ['%m/%d/%Y', '%Y-%m-%d', '%m-%d-%Y', '%d/%m/%Y']:
                try:
                    dt = datetime.strptime(date_str, fmt)
                    return dt.strftime('%m/%d/%Y')
                except:
                    continue
        except:
            pass
        return date_str
    
    # If it's a datetime object
    if isinstance(date_value, (pd.Timestamp, datetime)):
        return date_value.strftime('%m/%d/%Y')
    
    return str(date_value)


def generate_timeline_dataset3_json(excel_path: str, output_path: str, copy_to_frontend: bool = True):
    """
    Generate timeline-dataset3.json from Abstractive Health Excel file.
    
    Expected Excel columns:
    - Date
    - Cleaned_Visit_Note
    - Cleaned_Visit_note_MedGemma_Results
    """
    
    print(f"Reading Excel file: {excel_path}")
    
    # Read Excel file
    df = pd.read_excel(excel_path)
    
    print(f"Found {len(df)} rows")
    print(f"Columns: {list(df.columns)}")
    
    # Normalize column names (handle variations)
    column_mapping = {}
    for col in df.columns:
        col_str = str(col).strip()
        col_lower = col_str.lower()
        
        # Map columns
        if 'date' in col_lower and col_lower != 'admit_date':
            column_mapping[col] = 'date'
        elif 'cleaned_visit_note' in col_lower and 'medgemma' not in col_lower:
            column_mapping[col] = 'cleaned_visit_note'
        elif 'cleaned_visit_note_medgemma_results' in col_lower or ('medgemma' in col_lower and 'result' in col_lower):
            column_mapping[col] = 'medgemma_results'
    
    # Rename columns
    if column_mapping:
        df = df.rename(columns=column_mapping)
    
    # Verify required columns exist
    required_cols = ['date', 'cleaned_visit_note', 'medgemma_results']
    missing_cols = [col for col in required_cols if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}. Found columns: {list(df.columns)}")
    
    # Filter out rows where MedGemma results are empty
    print(f"\nFiltering rows with empty MedGemma results...")
    initial_count = len(df)
    df = df[df['medgemma_results'].notna() & (df['medgemma_results'].astype(str).str.strip() != '')]
    filtered_count = len(df)
    print(f"Kept {filtered_count} rows (removed {initial_count - filtered_count} rows with empty results)")
    
    if filtered_count == 0:
        raise ValueError("No rows with valid MedGemma results found!")
    
    # Build timeline data
    timeline_data = []
    
    for idx, row in df.iterrows():
        # Get date and format it
        admit_date = format_date(row.get('date', ''))
        
        # Get visit_data (Cleaned_Visit_Note)
        visit_data = str(row.get('cleaned_visit_note', '')).strip() if not pd.isna(row.get('cleaned_visit_note')) else ''
        
        # Parse MedGemma outputs
        medgemma_output = parse_llm_output(row.get('medgemma_results'))
        
        # Skip if no problems found after parsing
        if not medgemma_output or len(medgemma_output) == 0:
            print(f"Warning: Row {idx} has no valid problems after parsing, skipping...")
            continue
        
        # Get problem name header from first problem in LLM output, or use empty string
        problem_name = ''
        if medgemma_output and len(medgemma_output) > 0:
            problem_name = medgemma_output[0].get('problemName', '').upper()
        
        # Build entry matching timeline-test.json format
        entry = {
            'row_index': len(timeline_data) + 1,  # Will be updated later
            'admit_date': admit_date,
            'visit_index': len(timeline_data) + 1,  # Will be updated later
            'problem_name_header': problem_name,
            'problem_status': '',
            'severity': '',
            'visit_data': visit_data,
            'file_name': '',  # Not available in this dataset
            'llm_outputs': {
                'MedGemma': medgemma_output
            }
        }
        
        timeline_data.append(entry)
    
    # Sort by date (most recent first)
    # Parse dates for sorting
    def parse_date_for_sort(date_str):
        if not date_str or date_str == '':
            return datetime.min
        try:
            # Try MM/DD/YYYY format
            return datetime.strptime(date_str, '%m/%d/%Y')
        except:
            return datetime.min
    
    timeline_data.sort(key=lambda x: parse_date_for_sort(x['admit_date']), reverse=True)
    
    # Update row_index and visit_index to be descending (N, N-1, N-2, ...)
    total_entries = len(timeline_data)
    for i, entry in enumerate(timeline_data):
        entry['row_index'] = total_entries - i
        entry['visit_index'] = total_entries - i
    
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
            'frontend', 'src', 'data', 'timeline-dataset3.json'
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
    default_excel = 'data/raw/dataset-3.xlsx'
    default_output = 'data/processed/timeline-dataset3.json'
    
    # Get paths from command line or use defaults
    excel_path = sys.argv[1] if len(sys.argv) > 1 else default_excel
    output_path = sys.argv[2] if len(sys.argv) > 2 else default_output
    
    # Check if --no-copy flag is set
    copy_to_frontend = '--no-copy' not in sys.argv
    
    # Check if Excel file exists
    if not os.path.exists(excel_path):
        print(f"Error: Excel file not found: {excel_path}")
        print(f"\nUsage: python generate_timeline_dataset3_json_from_abstractive.py [excel_file] [output_json_file] [--no-copy]")
        print(f"Example: python generate_timeline_dataset3_json_from_abstractive.py data/raw/dataset-3.xlsx data/processed/timeline-dataset3.json")
        print(f"  Use --no-copy to skip copying to frontend/src/data/")
        sys.exit(1)
    
    try:
        generate_timeline_dataset3_json(excel_path, output_path, copy_to_frontend)
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
















