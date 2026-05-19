#!/usr/bin/env python3
"""
Script to process problem JSON files from iEMR and AH datasets
and create a unified JSON structure for the frontend.
"""

import json
import os
from pathlib import Path
from collections import defaultdict
from datetime import datetime

def parse_date(date_str):
    """Parse date string in various formats."""
    if not date_str:
        return None
    
    formats = [
        "%m-%d-%Y",
        "%Y-%m-%d",
        "%m/%d/%Y",
        "%Y/%m/%d"
    ]
    
    for fmt in formats:
        try:
            return datetime.strptime(date_str, fmt)
        except:
            continue
    
    return None

def get_month_key(date_str):
    """Extract YYYY-MM from date string."""
    date_obj = parse_date(date_str)
    if date_obj:
        return date_obj.strftime("%Y-%m")
    return None

def process_problems_directory(directory_path, source_name):
    """Process all JSON files in a directory and extract problems."""
    problems_data = []
    
    if not os.path.exists(directory_path):
        print(f"Directory not found: {directory_path}")
        return problems_data
    
    json_files = list(Path(directory_path).glob("*.json"))
    print(f"Found {len(json_files)} JSON files in {directory_path}")
    
    for json_file in json_files:
        try:
            with open(json_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
            
            filename = data.get('filename', json_file.name)
            visit_date = data.get('visitDate', '')
            problems = data.get('problems', [])
            
            for problem in problems:
                problem_entry = {
                    'id': f"{source_name}_{json_file.stem}_{problem.get('problemName', '').replace(' ', '_')}",
                    'filename': filename,
                    'visitDate': visit_date,
                    'source': source_name,
                    'problemName': problem.get('problemName', ''),
                    'severity': problem.get('severity', ''),
                    'status': problem.get('status', ''),
                    'reasoning': problem.get('reasoning', ''),
                    'reasoningSource': problem.get('reasoningSource', {}),
                    'month': get_month_key(visit_date)
                }
                problems_data.append(problem_entry)
        
        except Exception as e:
            print(f"Error processing {json_file}: {e}")
            continue
    
    return problems_data

def main():
    # Define paths
    base_dir = Path(__file__).parent.parent
    iemr_dir = base_dir / "data" / "Final-Dataset" / "iEMR" / "problems"
    ah_dir = base_dir / "data" / "Final-Dataset" / "AH" / "problems"
    output_file = base_dir / "frontend" / "src" / "data" / "problems-data.json"
    
    print("Processing iEMR problems...")
    iemr_problems = process_problems_directory(iemr_dir, "iEMR")
    print(f"Found {len(iemr_problems)} iEMR problems")
    
    print("Processing AH problems...")
    ah_problems = process_problems_directory(ah_dir, "AH")
    print(f"Found {len(ah_problems)} AH problems")
    
    # Group by month
    months_data = defaultdict(lambda: {"iEMR": [], "AH": []})
    
    for problem in iemr_problems:
        month = problem.get('month')
        if month:
            months_data[month]["iEMR"].append(problem)
    
    for problem in ah_problems:
        month = problem.get('month')
        if month:
            months_data[month]["AH"].append(problem)
    
    # Get all available months sorted
    available_months = sorted(months_data.keys(), reverse=True)
    
    # Get date range
    all_dates = []
    for problem in iemr_problems + ah_problems:
        date_obj = parse_date(problem.get('visitDate', ''))
        if date_obj:
            all_dates.append(date_obj)
    
    earliest_date = min(all_dates).strftime("%Y-%m-%d") if all_dates else None
    latest_date = max(all_dates).strftime("%Y-%m-%d") if all_dates else None
    
    # Create output structure
    output_data = {
        "months": {month: months_data[month] for month in available_months},
        "metadata": {
            "availableMonths": available_months,
            "dateRange": {
                "earliest": earliest_date,
                "latest": latest_date
            },
            "totalProblems": {
                "iEMR": len(iemr_problems),
                "AH": len(ah_problems)
            }
        }
    }
    
    # Write to file
    output_file.parent.mkdir(parents=True, exist_ok=True)
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(output_data, f, indent=2, ensure_ascii=False)
    
    print(f"\nSuccessfully created {output_file}")
    print(f"Total months: {len(available_months)}")
    print(f"Date range: {earliest_date} to {latest_date}")
    print(f"Total iEMR problems: {len(iemr_problems)}")
    print(f"Total AH problems: {len(ah_problems)}")

if __name__ == "__main__":
    main()




