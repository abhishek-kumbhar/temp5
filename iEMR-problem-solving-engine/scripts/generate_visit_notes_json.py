#!/usr/bin/env python3
"""
Generate visit notes JSON file from Final-Dataset directories.
Organizes visit notes by month with separate iEMR and AH sources.
"""

import os
import json
import re
from datetime import datetime
from collections import defaultdict

# Paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AH_DIR = os.path.join(BASE_DIR, 'data', 'Final-Dataset', 'AH', 'visit-notes')
IEMR_DIR = os.path.join(BASE_DIR, 'data', 'Final-Dataset', 'iEMR', 'visit-notes')
OUTPUT_FILE = os.path.join(BASE_DIR, 'frontend', 'src', 'data', 'visit-notes-data.json')


def parse_date_from_ah_filename(filename):
    """Extract date from AH filename pattern: After_Visit_Summary_..._YYYY-MM-DD_...txt"""
    # Pattern: _YYYY-MM-DD_
    match = re.search(r'_(\d{4}-\d{2}-\d{2})_', filename)
    if match:
        return match.group(1)
    return None


def parse_date_from_iemr_content(content):
    """Extract date from iEMR file content: Visit Date: MM/DD/YYYY"""
    # Pattern: Visit Date: MM/DD/YYYY
    match = re.search(r'Visit Date:\s*(\d{2}/\d{2}/\d{4})', content)
    if match:
        date_str = match.group(1)
        try:
            # Convert MM/DD/YYYY to YYYY-MM-DD
            dt = datetime.strptime(date_str, '%m/%d/%Y')
            return dt.strftime('%Y-%m-%d')
        except ValueError:
            return None
    return None


def parse_sections(content):
    """Parse text file into structured sections."""
    sections = {}
    current_section = None
    current_content = []
    
    lines = content.split('\n')
    
    for line in lines:
        # Check if line is a section header: === SECTION NAME ===
        section_match = re.match(r'^=== (.+?) ===$', line.strip())
        if section_match:
            # Save previous section
            if current_section and current_content:
                sections[current_section] = '\n'.join(current_content).strip()
            
            # Start new section
            current_section = section_match.group(1)
            current_content = []
        else:
            if current_section:
                current_content.append(line)
    
    # Save last section
    if current_section and current_content:
        sections[current_section] = '\n'.join(current_content).strip()
    
    return sections


def parse_key_value_section(section_content):
    """Parse a section that contains key-value pairs."""
    if not section_content:
        return section_content
    
    lines = section_content.split('\n')
    result = {}
    current_key = None
    current_value = []
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
        
        # Check if line is a key-value pair: Key: Value
        kv_match = re.match(r'^([^:]+?):\s*(.+)$', line)
        if kv_match:
            # Save previous key-value
            if current_key:
                result[current_key] = '\n'.join(current_value).strip() if current_value else ''
            
            # Start new key-value
            current_key = kv_match.group(1).strip()
            current_value = [kv_match.group(2).strip()] if kv_match.group(2).strip() else []
        else:
            # Continuation of previous value
            if current_key:
                current_value.append(line)
            else:
                # If no current key, treat as plain text
                if 'plain_text' not in result:
                    result['plain_text'] = []
                result['plain_text'].append(line)
    
    # Save last key-value
    if current_key:
        result[current_key] = '\n'.join(current_value).strip() if current_value else ''
    
    # If we have plain_text, join it
    if 'plain_text' in result:
        result['plain_text'] = '\n'.join(result['plain_text'])
    
    # If result is empty or only has plain_text, return as string
    if len(result) == 1 and 'plain_text' in result:
        return result['plain_text']
    elif len(result) == 0:
        return section_content
    
    return result


def extract_metadata_from_sections(sections, source):
    """Extract metadata from parsed sections."""
    metadata = {}
    
    if source == 'AH':
        if 'DOCUMENT INFORMATION' in sections:
            doc_info = parse_key_value_section(sections['DOCUMENT INFORMATION'])
            if isinstance(doc_info, dict):
                metadata['organization'] = doc_info.get('Organization', '')
                metadata['location'] = doc_info.get('Location', '')
                metadata['documentTitle'] = doc_info.get('Document Title', '')
        
        if 'PATIENT INFORMATION' in sections:
            patient_info = parse_key_value_section(sections['PATIENT INFORMATION'])
            if isinstance(patient_info, dict):
                metadata['patientName'] = patient_info.get('Name', '')
    
    elif source == 'iEMR':
        if 'VISIT INFORMATION' in sections:
            visit_info = parse_key_value_section(sections['VISIT INFORMATION'])
            if isinstance(visit_info, dict):
                metadata['visitCode'] = visit_info.get('Visit Code', '')
                metadata['visitType'] = visit_info.get('Visit Type', '')
    
    return metadata


def process_visit_note_file(filepath, source):
    """Process a single visit note file."""
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        filename = os.path.basename(filepath)
        
        # Extract date based on source
        if source == 'AH':
            date_str = parse_date_from_ah_filename(filename)
        else:  # iEMR
            date_str = parse_date_from_iemr_content(content)
        
        if not date_str:
            print(f"Warning: Could not extract date from {filename}")
            return None
        
        # Parse sections
        sections = parse_sections(content)
        
        # Extract metadata
        metadata = extract_metadata_from_sections(sections, source)
        
        # Generate ID
        file_id = filename.replace('.txt', '').replace(' ', '_')
        note_id = f"{source.lower()}_{file_id}"
        
        # Create preview (first 200 chars of raw content)
        preview = content[:200].replace('\n', ' ').strip() + '...' if len(content) > 200 else content.strip()
        
        # Parse sections into structured format
        structured_sections = {}
        for section_name, section_content in sections.items():
            # Try to parse as key-value if it looks structured
            if section_name in ['VISIT INFORMATION', 'DOCUMENT INFORMATION', 'PATIENT INFORMATION', 'VITAL SIGNS']:
                structured_sections[section_name] = parse_key_value_section(section_content)
            else:
                # Keep as text
                structured_sections[section_name] = section_content
        
        return {
            'id': note_id,
            'source': source,
            'filename': filename,
            'date': date_str,
            'month': date_str[:7],  # YYYY-MM format
            'sections': structured_sections,
            'rawContent': content,
            'preview': preview,
            **metadata
        }
    
    except Exception as e:
        print(f"Error processing {filepath}: {str(e)}")
        return None


def main():
    """Main function to generate visit notes JSON."""
    print("Generating visit notes JSON...")
    
    # Organize by month
    months_data = defaultdict(lambda: {'iEMR': [], 'AH': []})
    all_months = set()
    
    # Process AH files
    print(f"Processing AH visit notes from: {AH_DIR}")
    if os.path.exists(AH_DIR):
        for filename in os.listdir(AH_DIR):
            if filename.endswith('.txt'):
                filepath = os.path.join(AH_DIR, filename)
                note = process_visit_note_file(filepath, 'AH')
                if note:
                    month = note['month']
                    months_data[month]['AH'].append(note)
                    all_months.add(month)
                    print(f"  Processed: {filename} -> {note['date']}")
    else:
        print(f"Warning: AH directory not found: {AH_DIR}")
    
    # Process iEMR files
    print(f"\nProcessing iEMR visit notes from: {IEMR_DIR}")
    if os.path.exists(IEMR_DIR):
        for filename in os.listdir(IEMR_DIR):
            if filename.endswith('.txt'):
                filepath = os.path.join(IEMR_DIR, filename)
                note = process_visit_note_file(filepath, 'iEMR')
                if note:
                    month = note['month']
                    months_data[month]['iEMR'].append(note)
                    all_months.add(month)
                    print(f"  Processed: {filename} -> {note['date']}")
    else:
        print(f"Warning: iEMR directory not found: {IEMR_DIR}")
    
    # Sort notes within each month by date
    for month in months_data:
        months_data[month]['iEMR'].sort(key=lambda x: x['date'], reverse=True)
        months_data[month]['AH'].sort(key=lambda x: x['date'], reverse=True)
    
    # Get date range
    all_dates = []
    for month_data in months_data.values():
        for note in month_data['iEMR'] + month_data['AH']:
            all_dates.append(note['date'])
    
    earliest = min(all_dates) if all_dates else None
    latest = max(all_dates) if all_dates else None
    
    # Create final structure
    result = {
        'months': dict(months_data),
        'metadata': {
            'availableMonths': sorted(all_months, reverse=True),  # Newest first
            'dateRange': {
                'earliest': earliest[:7] if earliest else None,  # YYYY-MM
                'latest': latest[:7] if latest else None
            },
            'totalNotes': {
                'iEMR': sum(len(months_data[m]['iEMR']) for m in months_data),
                'AH': sum(len(months_data[m]['AH']) for m in months_data)
            }
        }
    }
    
    # Write to JSON file
    os.makedirs(os.path.dirname(OUTPUT_FILE), exist_ok=True)
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(result, f, indent=2, ensure_ascii=False)
    
    print(f"\n✓ Generated visit notes JSON: {OUTPUT_FILE}")
    print(f"  Total months: {len(all_months)}")
    print(f"  Total iEMR notes: {result['metadata']['totalNotes']['iEMR']}")
    print(f"  Total AH notes: {result['metadata']['totalNotes']['AH']}")
    print(f"  Date range: {earliest} to {latest}")


if __name__ == '__main__':
    main()

