import React, { useState, useEffect, useRef, useLayoutEffect, useMemo } from 'react';
import './App.css';
import timelineData from './data/timeline.json';

// Import test data (optional - set USE_TEST_DATA to true to test)
const USE_TEST_DATA = true; // Set to true to use test data with reasoningSource
let testTimelineData = null;
if (USE_TEST_DATA) {
  try {
    testTimelineData = require('./data/timeline-test.json');
  } catch (e) {
    // Test data not found, using regular data
  }
}

// Import Dataset 2
let dataset2Data = null;
try {
  dataset2Data = require('./data/timeline-dataset2.json');
} catch (e) {
    // Dataset 2 not found
  }

// Import Dataset 3
let dataset3Data = null;
try {
  dataset3Data = require('./data/timeline-dataset3.json');
} catch (e) {
    // Dataset 3 not found
  }

// Import Visit Notes Data
let visitNotesData = null;
try {
  visitNotesData = require('./data/visit-notes-data.json');
} catch (e) {
  // Visit notes data not found
}

// Import Problems Data
let problemsData = null;
try {
  problemsData = require('./data/problems-data.json');
  // Problems data imported successfully
} catch (e) {
  // Error loading problems data
}

function App() {
  const [data, setData] = useState([]);
  const [stats, setStats] = useState({});
  const [selectedModel] = useState('MedGemma'); // Fixed to MedGemma only
  const [selectedDataset, setSelectedDataset] = useState('dataset1'); // 'dataset1', 'dataset2', or 'dataset3' (for old timeline view)
  const [timelineViewDataset, setTimelineViewDataset] = useState('iEMR'); // 'iEMR' or 'AH' (for new Timeline View)
  const [viewMode, setViewMode] = useState('timeline'); // 'timeline', 'comparison', 'analyze', 'timelineview', 'comparisonview', 'visitnotes'
  const [dateRange, setDateRange] = useState({ start: null, end: null });
  const [comparisonDateRange, setComparisonDateRange] = useState({ startMonth: null, startYear: null, endMonth: null, endYear: null });
  const [showOnlyBothDatasets, setShowOnlyBothDatasets] = useState(false);
  const [groupedByProblem, setGroupedByProblem] = useState(true);
  const [collapsedProblems, setCollapsedProblems] = useState(new Set());
  const [groupSortMode, setGroupSortMode] = useState('severity'); // 'severity', 'alphabetical', 'frequency'
  const [filters, setFilters] = useState({
    severities: [],
    statuses: [],
    showReasoning: true,
    showComments: true,
    activityFilter: 'active' // 'all', 'active', 'resolved'
  });
  
  // AI Analysis state
  const [visitText, setVisitText] = useState('');
  const [analysisResults, setAnalysisResults] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState(null);
  
  // Visit Notes state
  const [visitNotesDataState, setVisitNotesDataState] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [selectedNote, setSelectedNote] = useState(null);
  const [selectedNoteData, setSelectedNoteData] = useState(null);
  const [showComparableMonthsOnly, setShowComparableMonthsOnly] = useState(false);
  const [comparisonMode, setComparisonMode] = useState(false);
  const [selectedIEMRNote, setSelectedIEMRNote] = useState(null);
  const [selectedAHNote, setSelectedAHNote] = useState(null);

  // Initialize visit notes data on mount
  useEffect(() => {
    if (visitNotesData) {
      setVisitNotesDataState(visitNotesData);
      if (visitNotesData.metadata && visitNotesData.metadata.availableMonths.length > 0) {
        setSelectedMonth(visitNotesData.metadata.availableMonths[0]);
      }
    }
  }, []);
  
  // Initialize problems data on mount
  useEffect(() => {
    if (problemsData) {
      setProblemsDataState(problemsData);
    }
  }, []);
  
  // Visit text modal state
  const [showVisitTextModal, setShowVisitTextModal] = useState(false);
  const [selectedVisitText, setSelectedVisitText] = useState(null);
  const [selectedProblemName, setSelectedProblemName] = useState(null);
  const [selectedReasoningSource, setSelectedReasoningSource] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null); // Store the full event for file_name
  const [showFullVisitData, setShowFullVisitData] = useState(false);
  const [showPDFView, setShowPDFView] = useState(false); // Track if PDF view is active
  const snippetRef = useRef(null);
  
  // Comparison view state - store both datasets
  const [comparisonData, setComparisonData] = useState({
    iemr: [],
    ah: []
  });
  
  // Problems comparison view state
  const [problemsDataState, setProblemsDataState] = useState(null);
  const [problemsComparisonMode, setProblemsComparisonMode] = useState(false);
  const [selectedIEMRProblem, setSelectedIEMRProblem] = useState(null);
  const [selectedAHProblem, setSelectedAHProblem] = useState(null);
  
  // Timeline View visit note state
  const [timelineViewSelectedNote, setTimelineViewSelectedNote] = useState(null);
  const [timelineViewSelectedNoteData, setTimelineViewSelectedNoteData] = useState(null);
  const [timelineViewSourceSnippet, setTimelineViewSourceSnippet] = useState(null);
  const highlightRef = useRef(null);

  // Handler to show visit text modal
  const handleReasoningClick = (event, problem) => {
    // Check if problem has reasoningSource (new format)
    const visitText = event.visit_data || '';
    const reasoningSource = problem.reasoningSource || null;
    
    // Only show modal if we have either reasoningSource or visit_data
    if (reasoningSource || visitText) {
      setSelectedVisitText(visitText);
      setSelectedProblemName(problem.problemName || problem.problem_name || '');
      setSelectedReasoningSource(reasoningSource);
      setSelectedEvent(event); // Store the full event for file_name access
      // Show visit text directly if no meaningful sourceSnippet, otherwise start with source info
      const hasMeaningfulSource = reasoningSource && reasoningSource.sourceSnippet && reasoningSource.sourceSnippet.trim() !== '';
      setShowFullVisitData(!hasMeaningfulSource); // Show visit text directly if no meaningful source
      setShowVisitTextModal(true);
    }
  };

  // Handler to show PDF in iframe
  const handleOpenPDF = () => {
    if (selectedEvent && selectedEvent.file_name) {
      setShowPDFView(true);
    }
  };

  // Get PDF path
  const getPDFPath = () => {
    if (!selectedEvent || !selectedEvent.file_name) return '';
    // Handle URL encoding in filename (e.g., %20 for spaces)
    let fileName = selectedEvent.file_name;
    // If filename is already URL encoded, decode it first, then encode properly
    try {
      fileName = decodeURIComponent(fileName);
    } catch (e) {
      // If decoding fails, use original filename
    }
    // Encode the filename properly for URL
    const encodedFileName = encodeURIComponent(fileName);
    return `/pdf/${encodedFileName}`;
  };

  // Close modal
  const closeVisitTextModal = () => {
    setShowVisitTextModal(false);
    setSelectedVisitText(null);
    setSelectedProblemName(null);
    setSelectedReasoningSource(null);
    setSelectedEvent(null);
    setShowFullVisitData(false);
    setShowPDFView(false);
  };

  useEffect(() => {
    // Select dataset based on selectedDataset state
    let dataToUse = null;
    
    if (selectedDataset === 'dataset2' && dataset2Data) {
      // Use Dataset 2
      dataToUse = dataset2Data;
    } else if (selectedDataset === 'dataset3' && dataset3Data) {
      // Use Dataset 3
      dataToUse = dataset3Data;
    } else {
      // Use Dataset 1 (test data if enabled, otherwise regular data)
      dataToUse = (USE_TEST_DATA && testTimelineData) ? testTimelineData : timelineData;
    }
    
    if (dataToUse && dataToUse.success) {
      let processedData = dataToUse.data;
      
      // For Dataset 3, sort records with PDFs (non-empty file_name) first
      if (selectedDataset === 'dataset3') {
        processedData = [...dataToUse.data].sort((a, b) => {
          const aHasPDF = a.file_name && a.file_name.trim() !== '';
          const bHasPDF = b.file_name && b.file_name.trim() !== '';
          
          // Records with PDFs come first
          if (aHasPDF && !bHasPDF) return -1;
          if (!aHasPDF && bHasPDF) return 1;
          
          // If both have PDFs or both don't, maintain original order (by visit_index)
          return 0;
        });
      }
      
      setData(processedData);
      
      // Calculate stats from current dataset
      const severitiesSet = new Set();
      const statusesSet = new Set();
      
      dataToUse.data.forEach(entry => {
        const llmOutputs = entry.llm_outputs || {};
        const problems = llmOutputs[selectedModel] || [];
        problems.forEach(problem => {
          if (problem.severity) severitiesSet.add(problem.severity);
          if (problem.status) statusesSet.add(problem.status);
        });
      });
      
      const calculatedStats = {
        severities: Array.from(severitiesSet).sort(),
        statuses: Array.from(statusesSet).sort(),
        total_visits: new Set(dataToUse.data.map(e => e.visit_index)).size
      };
      
      setStats(calculatedStats);
      setFilters({
        severities: calculatedStats.severities,
        statuses: calculatedStats.statuses,
        showReasoning: true,
        showComments: true,
        activityFilter: 'active' // Default to active problems when changing datasets
      });
      
      // Reset collapsed problems when dataset changes so they can be re-initialized
      setCollapsedProblems(new Set());
    }
  }, [selectedDataset, selectedModel]);

  // Scroll to highlighted snippet when visit note modal opens
  useEffect(() => {
    if (highlightRef.current && timelineViewSelectedNoteData && timelineViewSourceSnippet) {
      // Small delay to ensure DOM is rendered
      const timer = setTimeout(() => {
        if (highlightRef.current) {
          highlightRef.current.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center',
            inline: 'nearest'
          });
        }
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [timelineViewSelectedNoteData, timelineViewSourceSnippet]);

  // Track when grouping is enabled to initialize collapsed state
  const groupingEnabledRef = useRef(false);
  
  // Initialize all problem groups as collapsed when grouping is enabled in Timeline View
  useEffect(() => {
    if (viewMode === 'timelineview' && groupedByProblem && problemsDataState) {
      // Mark that grouping is enabled - reset this when dataset changes
      groupingEnabledRef.current = true;
      // Reset collapsed state - will be set by the render logic
      setCollapsedProblems(new Set());
    } else if (viewMode === 'timelineview' && !groupedByProblem) {
      // Reset when grouping is disabled
      groupingEnabledRef.current = false;
      setCollapsedProblems(new Set());
    }
  }, [viewMode, groupedByProblem, problemsDataState, timelineViewDataset]);

  // Update selected month when viewMode changes to visitnotes
  useEffect(() => {
    if (viewMode === 'visitnotes' && visitNotesDataState && !selectedMonth) {
      // Set default selected month to the most recent month if not already set
      if (visitNotesDataState.metadata && visitNotesDataState.metadata.availableMonths.length > 0) {
        setSelectedMonth(visitNotesDataState.metadata.availableMonths[0]);
      }
    }
  }, [viewMode, visitNotesDataState, selectedMonth]);


  // Load both datasets for comparison view (only for 'comparison' mode, not 'comparisonview')
  useEffect(() => {
    if (viewMode === 'comparison') {
      // Load iEMR data (dataset1)
      const iemrData = (USE_TEST_DATA && testTimelineData) ? testTimelineData : timelineData;
      // Load AH data (dataset3)
      const ahData = dataset3Data;
      
      const comparison = {
        iemr: [],
        ah: []
      };
      
      if (iemrData && iemrData.success) {
        comparison.iemr = iemrData.data || [];
      }
      
      if (ahData && ahData.success) {
        comparison.ah = ahData.data || [];
      }
      
      setComparisonData(comparison);
    }
  }, [viewMode, timelineData, dataset3Data, testTimelineData]);

  // Initialize comparison date range when data is loaded
  useEffect(() => {
    if (viewMode === 'comparison' && (comparisonData.iemr.length > 0 || comparisonData.ah.length > 0)) {
      if (!comparisonDateRange.startMonth && !comparisonDateRange.startYear && !comparisonDateRange.endMonth && !comparisonDateRange.endYear) {
        const allDates = [];
        comparisonData.iemr.forEach(event => {
          const date = parseDate(event.admit_date);
          if (date) allDates.push(date);
        });
        comparisonData.ah.forEach(event => {
          const date = parseDate(event.admit_date);
          if (date) allDates.push(date);
        });
        
        if (allDates.length > 0) {
          const minDate = new Date(Math.min(...allDates));
          const maxDate = new Date(Math.max(...allDates));
          setComparisonDateRange({
            startMonth: String(minDate.getMonth() + 1).padStart(2, '0'),
            startYear: String(minDate.getFullYear()),
            endMonth: String(maxDate.getMonth() + 1).padStart(2, '0'),
            endYear: String(maxDate.getFullYear())
          });
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, comparisonData]);

  // Scroll to highlighted snippet when full visit data is shown
  useEffect(() => {
    if (showFullVisitData && snippetRef.current) {
      setTimeout(() => {
        snippetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 200);
    }
  }, [showFullVisitData]);

  // Initialize all problems as collapsed when grouped view is enabled
  useEffect(() => {
    if (groupedByProblem && data && data.length > 0) {
      // Compute all problem names from data using the same logic as groupedData
      const groups = {};
      const normalizedNames = {};
      
      data.forEach(event => {
        const llmOutputs = event.llm_outputs || {};
        const problems = llmOutputs[selectedModel] || [];
        
        problems.forEach(problem => {
          // Use the same normalization logic as in groupedData
          const normalizedName = problem.problemName
            .toLowerCase()
            .trim()
            .replace(/\s*#\d+$/g, '')
            .replace(/['''`]/g, '')
            .replace(/[.,/#!$%^&*;:{}=_~()-]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
          
          // Use the first occurrence's name as the display name (same as groupedData)
          if (!normalizedNames[normalizedName]) {
            normalizedNames[normalizedName] = problem.problemName;
          }
          
          const displayName = normalizedNames[normalizedName];
          if (!groups[displayName]) {
            groups[displayName] = [];
          }
        });
      });
      
      // Always set all problems as collapsed (reset on every dataset/data change)
      const allProblemNames = new Set(Object.keys(groups));
      if (allProblemNames.size > 0) {
        setCollapsedProblems(allProblemNames);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupedByProblem, data.length, selectedModel, selectedDataset]);


  const getSeverityColor = (severity) => {
    const colorMap = {
      'red': '#ef4444',
      'yellow': '#facc15',
      'green': '#10b981'
    };
    return colorMap[severity.toLowerCase()] || '#6c757d';
  };

  // Parse date string to Date object
  const parseDate = (dateStr) => {
    if (!dateStr) return null;
    try {
      // Handle MM/DD/YYYY format (from JSON data)
      if (dateStr.includes('/')) {
        const parts = dateStr.split(' ');
        const datePart = parts[0];
        const [month, day, year] = datePart.split('/');
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
      // Handle YYYY-MM-DD format (from HTML date input)
      if (dateStr.includes('-') && dateStr.match(/^\d{4}-\d{2}-\d{2}/)) {
        const [year, month, day] = dateStr.split('-').map(s => parseInt(s));
        return new Date(year, month - 1, day);
      }
      // Fallback to default Date parsing
      return new Date(dateStr);
    } catch {
      return null;
    }
  };

  // Sort by date descending (most recent first)
  const sortByDateDesc = (events) => {
    return [...events].sort((a, b) => {
      const dateA = parseDate(a.admit_date);
      const dateB = parseDate(b.admit_date);
      if (!dateA && !dateB) return 0;
      if (!dateA) return 1;
      if (!dateB) return -1;
      return dateB - dateA;
    });
  };

  // Get problems for selected LLM model
  const getProblemsForModel = (event) => {
    const llmOutputs = event.llm_outputs || {};
    return llmOutputs[selectedModel] || [];
  };

  // Check if event has critical (Red-severity) problems
  const hasCriticalProblems = (event) => {
    const problems = getProblemsForModel(event);
    return problems.some(problem => 
      problem.severity && problem.severity.toLowerCase() === 'red'
    );
  };

  // Filter by date range (with exception for critical problems)
  const isInDateRange = (event) => {
    // No date filter applied - show everything
    if (!dateRange.start && !dateRange.end) return true;
    
    // PERSISTENT VISIBILITY: Critical (Red) problems always visible
    if (hasCriticalProblems(event)) return true;
    
    const eventDate = parseDate(event.admit_date);
    if (!eventDate) return true;
    
    // Parse filter dates (YYYY-MM-DD format from HTML input)
    const startDate = dateRange.start ? parseDate(dateRange.start) : null;
    const endDate = dateRange.end ? parseDate(dateRange.end) : null;
    
    // Compare dates (set time to start/end of day for accurate comparison)
    if (startDate) {
      startDate.setHours(0, 0, 0, 0);
      const eventDateCopy = new Date(eventDate);
      eventDateCopy.setHours(0, 0, 0, 0);
      if (eventDateCopy < startDate) return false;
    }
    
    if (endDate) {
      endDate.setHours(23, 59, 59, 999);
      const eventDateCopy = new Date(eventDate);
      eventDateCopy.setHours(0, 0, 0, 0);
      if (eventDateCopy > endDate) return false;
    }
    
    return true;
  };

  // Check if event is outside date range (but shown due to critical problems)
  const isPinnedEvent = (event) => {
    // Only pinned if date filter is active
    if (!dateRange.start && !dateRange.end) return false;
    
    // Check if event has critical problems
    if (!hasCriticalProblems(event)) return false;
    
    // Check if event is actually outside the date range
    const eventDate = parseDate(event.admit_date);
    if (!eventDate) return false;
    
    const startDate = dateRange.start ? parseDate(dateRange.start) : null;
    const endDate = dateRange.end ? parseDate(dateRange.end) : null;
    
    if (startDate) {
      startDate.setHours(0, 0, 0, 0);
      const eventDateCopy = new Date(eventDate);
      eventDateCopy.setHours(0, 0, 0, 0);
      if (eventDateCopy < startDate) return true;
    }
    
    if (endDate) {
      endDate.setHours(23, 59, 59, 999);
      const eventDateCopy = new Date(eventDate);
      eventDateCopy.setHours(0, 0, 0, 0);
      if (eventDateCopy > endDate) return true;
    }
    
    return false;
  };

  // Helper function to get severity priority (lower number = higher priority)
  const getSeverityPriority = (severity) => {
    const priorityMap = {
      'red': 1,
      'severe': 1,
      'yellow': 2,
      'moderate': 2,
      'green': 3,
      'mild': 3
    };
    return priorityMap[severity.toLowerCase()] || 99;
  };

  // Helper function to determine if a problem is Active or Resolved
  // Only "Resolved" status = Resolved, everything else = Active
  const isActiveProblem = (status) => {
    return status.toLowerCase() !== 'resolved';
  };

  // Helper function to get activity priority (Active = 1, Resolved = 2)
  const getActivityPriority = (status) => {
    return isActiveProblem(status) ? 1 : 2;
  };

  // Helper function to check if a line is a section header
  // Based on actual section headers found in all three datasets (iEMR, PDF Reports, Abstractive Health)
  const isSectionHeader = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    
    // Check for markdown-style headers (## Header) - common in Dataset 1 (iEMR)
    if (trimmed.startsWith('##')) {
      const headerText = trimmed.replace(/^#+\s*/, '').trim();
      if (headerText && headerText.length < 100) {
        return true;
      }
    }
    
    // Check for all-caps headers (common in Dataset 2 - PDF Reports)
    if (trimmed === trimmed.toUpperCase() && trimmed.length < 100 && trimmed.length > 3) {
      const headerKeywords = ['FINDINGS', 'IMPRESSION', 'ASSESSMENT', 'CLINICAL', 'HISTORY', 
                             'COMPARISON', 'REASON', 'STUDY', 'CONTRAST', 'RADIATION', 'DOSE',
                             'PROCEDURE', 'DIAGNOSIS', 'RECOMMENDATION', 'PLAN', 'MEDICATION',
                             'LAB', 'TEST', 'RESULT', 'REPORT', 'SUMMARY'];
      if (headerKeywords.some(keyword => trimmed.includes(keyword))) {
        return true;
      }
    }
    
    // Remove trailing colon if present for matching
    const textToMatch = trimmed.replace(/:\s*$/, '').trim();
    
    // Common section header patterns (case-insensitive) - based on actual data from all datasets
    const sectionPatterns = [
      // Markdown headers (Dataset 1)
      /^##\s+.+$/,
      
      // Encounter/Visit info
      /^encounter date$/i,
      /^encounter type$/i,
      /^encounter types?$/i,
      /^visit date$/i,
      /^reason for visit$/i,
      /^reason for the study$/i,
      /^admit date$/i,
      /^received$/i,
      /^accession number$/i,
      
      // Chief Complaint
      /^chief complaint$/i,
      /^chief complaint\s*\/\s*indication$/i,
      /^chief complaints?\s*\/\s*indications?$/i,
      /^indication$/i,
      /^clinical indication$/i,
      
      // History sections
      /^history of present illness$/i,
      /^relevant past history$/i,
      /^relevant past history\s*\/\s*(risk factors|social history)$/i,
      /^relevant medical history$/i,
      /^relevant social history$/i,
      /^past medical history$/i,
      /^medical history$/i,
      /^clinical history$/i,
      /^social history$/i,
      /^family history$/i,
      /^history of tobacco use$/i,
      /^tobacco use history$/i,
      /^tobacco smoking status$/i,
      /^tobacco$/i,
      /^tobacco use$/i,
      /^smokeless tobacco$/i,
      /^alcohol$/i,
      /^alcohol use$/i,
      
      // Physical Examination
      /^physical examination$/i,
      /^physical exam$/i,
      /^examination$/i,
      
      // Imaging/Diagnostics
      /^imaging\s*\/\s*(labs?\s*\/\s*)?diagnostics$/i,
      /^imaging\s*\/\s*diagnostics$/i,
      /^imaging\s*\/\s*labs\s*\/\s*diagnostics$/i,
      /^labs?\s*\/\s*diagnostics$/i,
      /^diagnostics$/i,
      /^diagnostics\s*\/\s*procedures$/i,
      /^imaging$/i,
      /^imaging ordered$/i,
      /^diagnostic studies$/i,
      /^laboratory results?$/i,
      /^lab interpretation$/i,
      /^lab$/i,
      /^blood lab tests$/i,
      
      // Assessment/Impression
      /^assessment$/i,
      /^assessment\s*\/\s*impressions?$/i,
      /^assessment\s*\/\s*impression$/i,
      /^assessment\s*\/\s*plan$/i,
      /^assessments?\s*&\s*plans?$/i,  // Dataset 1 format
      /^impression$/i,
      /^interpretation$/i,
      
      // Plan/Recommendations
      /^plan$/i,
      /^recommendations?$/i,
      
      // Medications
      /^medications?$/i,
      /^medications?\s*\([^)]+\)$/i,  // Medications (Perioperative), etc.
      /^current outpatient medication$/i,
      /^allergies?$/i,
      /^discontinued$/i,
      
      // Vitals
      /^vitals?$/i,
      /^vitals?\s*\([^)]+\)$/i,  // Vitals (04/02/2003), etc.
      /^pre-procedure vitals$/i,
      /^blood pressure$/i,
      /^heart rate$/i,
      /^temperature$/i,
      /^temp$/i,
      /^pulse$/i,
      /^respiratory rate$/i,
      /^oxygen saturation$/i,
      /^spo[₂2]$/i,
      /^height$/i,
      /^weight$/i,
      
      // Procedures
      /^procedures?$/i,
      /^procedure$/i,
      /^pre-procedure$/i,
      /^intra-procedure$/i,
      /^post-procedure$/i,
      /^post-anesthesia note$/i,
      /^nursing notes$/i,
      /^anesthesia$/i,
      /^recovery$/i,
      
      // Location/Provider/Organization
      /^location$/i,
      /^provider$/i,
      /^organization$/i,
      /^diagnostic physician$/i,
      /^interpreting physician$/i,
      /^radiologist$/i,
      /^technician$/i,
      
      // Findings/Results
      /^findings$/i,
      /^level-specific findings$/i,
      /^echocardiographic findings$/i,
      /^ecg findings$/i,
      /^ophthalmic examination findings$/i,
      /^extracardiac findings$/i,
      /^ct findings$/i,
      
      // Pathology
      /^pathology$/i,
      /^pathology\s*\([^)]+\)$/i,  // Pathology (Surgical Pathology Result, ...)
      /^gross$/i,
      /^microscopic$/i,
      /^specimen$/i,
      
      // Orders
      /^orders?$/i,
      
      // Patient info
      /^patient$/i,
      /^patient name$/i,
      /^patient id$/i,
      /^age\/sex$/i,
      /^gender$/i,
      /^bio sex$/i,
      /^sex assigned at birth$/i,
      /^legal sex$/i,
      /^gender identity$/i,
      /^sexual orientation$/i,
      /^related person$/i,
      
      // Test History (Dataset 1)
      /^test history$/i,
      /^problem note$/i,
      
      // Comparison (Dataset 2)
      /^comparison$/i,
      
      // Other common sections
      /^general$/i,
      /^cardiovascular$/i,
      /^respiratory$/i,
      /^neurological$/i,
      /^psychiatric$/i,
      /^skin$/i,
      /^extremities$/i,
      /^head\s*\/\s*neck$/i,
      /^eyes$/i,
      /^gu exam$/i,
      /^rectal exam$/i,
      
      // Dataset 2 specific patterns
      /^stenosis$/i,
      /^stenosis severity$/i,
      /^plaque$/i,
      /^vascular remodeling$/i,
      /^relative risk$/i,
      /^pi-rads category$/i,
      /^status$/i,
      /^size$/i,
    ];
    
    // Check if text matches any pattern
    const matchesPattern = sectionPatterns.some(pattern => {
      // For markdown patterns, test against full trimmed text
      if (pattern.source.includes('^##')) {
        return pattern.test(trimmed);
      }
      // For other patterns, test against textToMatch (without colon)
      return pattern.test(textToMatch);
    });
    
    if (matchesPattern) {
      return true;
    }
    
    // Additional check: if line ends with colon and is relatively short, it might be a header
    // But exclude lines that look like data (contain numbers, dates, etc. as the main content)
    if (trimmed.endsWith(':') && trimmed.length < 100) {
      const beforeColon = trimmed.slice(0, -1).trim();
      // Check if it's not just a data value (like "Date: 01/01/2023" - we want "Date:" but not the full line)
      // For our purposes, if the line before colon is short and matches our keywords, it's a header
      if (beforeColon.length < 80) {
        const headerKeywords = ['history', 'examination', 'assessment', 'impression', 'plan', 
                               'medication', 'allergy', 'vital', 'lab', 'imaging', 'procedure',
                               'social', 'family', 'chief', 'complaint', 'diagnostic', 'recommendation',
                               'encounter', 'document', 'location', 'provider', 'organization', 'order',
                               'past', 'present', 'relevant', 'physical', 'review', 'system', 'date',
                               'type', 'indication', 'nursing', 'pathology', 'finding', 'result',
                               'test', 'comparison', 'clinical', 'study', 'contrast', 'radiation',
                               'stenosis', 'plaque', 'vascular', 'remodeling', 'risk', 'status'];
        return headerKeywords.some(keyword => beforeColon.toLowerCase().includes(keyword));
      }
    }
    
    return false;
  };

  // Filter data and sort by date descending
  let filteredData = [];
  if (data && data.length > 0) {
    filteredData = data.map(event => {
      const problems = getProblemsForModel(event);
    const filteredProblems = problems.filter(problem => {
      const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
      const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
      
      // Apply activity filter (Active/Resolved)
      let activityMatch = true;
      if (filters.activityFilter === 'active') {
        activityMatch = isActiveProblem(problem.status);
      } else if (filters.activityFilter === 'resolved') {
        activityMatch = !isActiveProblem(problem.status);
      }
      
      return severityMatch && statusMatch && activityMatch;
    });
    
    // Sort problems by severity priority (Red > Yellow > Green)
    const sortedProblems = filteredProblems.sort((a, b) => {
      return getSeverityPriority(a.severity) - getSeverityPriority(b.severity);
    });
    
      return { ...event, problems: sortedProblems };
    }).filter(event => event.problems.length > 0 && isInDateRange(event));
  }

  // Sort filtered data by date (most recent first)
  filteredData = sortByDateDesc(filteredData);

  // Group by problem if enabled
  const toggleProblemCollapse = (problemName) => {
    setCollapsedProblems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(problemName)) {
        newSet.delete(problemName);
      } else {
        newSet.add(problemName);
      }
      return newSet;
    });
  };

  // Quick date range helpers
  const setQuickDateRange = (months) => {
    // Find the most recent date in the data instead of using today
    let mostRecentDate = null;
    data.forEach(event => {
      const eventDate = parseDate(event.admit_date);
      if (eventDate && (!mostRecentDate || eventDate > mostRecentDate)) {
        mostRecentDate = eventDate;
      }
    });
    
    // Fallback to today if no dates found
    const endDate = mostRecentDate || new Date();
    const startDate = new Date(endDate);
    startDate.setMonth(endDate.getMonth() - months);
    
    // Round start date to the beginning of the month for more inclusive filtering
    startDate.setDate(1);
    
    const formatDateForInput = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    
    setDateRange({
      start: formatDateForInput(startDate),
      end: formatDateForInput(endDate)
    });
  };

  // Handle AI Analysis submission
  const handleAnalyze = async () => {
    if (!visitText.trim()) {
      setError('Please enter visit text to analyze');
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setAnalysisResults(null);

    try {
      // Call your backend API endpoint
      const response = await fetch('http://localhost:5001/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          visit_text: visitText,
        }),
      });

      if (!response.ok) {
        throw new Error('Analysis failed');
      }

      const data = await response.json();
      setAnalysisResults(data);
    } catch (err) {
      setError(err.message || 'Failed to analyze visit text. Make sure your backend server is running.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Helper function to get month-year key from date
  const getMonthYearKey = (dateStr) => {
    const date = parseDate(dateStr);
    if (!date) return null;
    const month = date.getMonth() + 1; // 1-12
    const year = date.getFullYear();
    return `${year}-${String(month).padStart(2, '0')}`;
  };

  // Helper function to format month-year for display
  const formatMonthYear = (monthYearKey) => {
    if (!monthYearKey) return 'Unknown';
    const [year, month] = monthYearKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  // Helper function to check if a month is within date range
  const isMonthInRange = (monthYearKey, startMonth, startYear, endMonth, endYear) => {
    if (!startMonth && !startYear && !endMonth && !endYear) return true;
    
    const [year, month] = monthYearKey.split('-');
    const monthNum = parseInt(month);
    const yearNum = parseInt(year);
    
    // Check start range
    if (startMonth && startYear) {
      const startMonthNum = parseInt(startMonth);
      const startYearNum = parseInt(startYear);
      if (yearNum < startYearNum || (yearNum === startYearNum && monthNum < startMonthNum)) {
        return false;
      }
    }
    
    // Check end range
    if (endMonth && endYear) {
      const endMonthNum = parseInt(endMonth);
      const endYearNum = parseInt(endYear);
      if (yearNum > endYearNum || (yearNum === endYearNum && monthNum > endMonthNum)) {
        return false;
      }
    }
    
    return true;
  };

  // Get all available months and years from comparison data
  const getAvailableMonthsYears = () => {
    const monthYearSet = new Set();
    
    comparisonData.iemr.forEach(event => {
      const monthKey = getMonthYearKey(event.admit_date);
      if (monthKey) monthYearSet.add(monthKey);
    });
    
    comparisonData.ah.forEach(event => {
      const monthKey = getMonthYearKey(event.admit_date);
      if (monthKey) monthYearSet.add(monthKey);
    });
    
    const months = [];
    const years = new Set();
    
    monthYearSet.forEach(monthKey => {
      const [year, month] = monthKey.split('-');
      months.push({ month, year, key: monthKey });
      years.add(year);
    });
    
    return {
      months: months.sort((a, b) => b.key.localeCompare(a.key)), // Most recent first
      years: Array.from(years).sort((a, b) => parseInt(b) - parseInt(a)) // Most recent first
    };
  };

  // Get month name from number
  const getMonthName = (monthNum) => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 
                    'July', 'August', 'September', 'October', 'November', 'December'];
    return months[parseInt(monthNum) - 1] || monthNum;
  };

  // Group problems by month for comparison view
  const getProblemsByMonth = (dataset) => {
    const monthGroups = {};
    
    dataset.forEach(event => {
      const monthKey = getMonthYearKey(event.admit_date);
      if (!monthKey) return;
      
      const llmOutputs = event.llm_outputs || {};
      const problems = llmOutputs[selectedModel] || [];
      
      if (!monthGroups[monthKey]) {
        monthGroups[monthKey] = [];
      }
      
      problems.forEach(problem => {
        monthGroups[monthKey].push({
          ...problem,
          eventDate: event.admit_date,
          event: event
        });
      });
    });
    
    // Sort months (most recent first)
    return Object.entries(monthGroups).sort((a, b) => {
      return b[0].localeCompare(a[0]); // Descending order
    });
  };

  // Group events by problem
  const groupedData = groupedByProblem && filteredData ? (() => {
    const groups = {};
    const normalizedNames = {}; // Track normalized name -> display name mapping
    
    filteredData.forEach(event => {
      event.problems.forEach(problem => {
        // Normalize problem name (case-insensitive + remove punctuation + numeric suffixes for grouping)
        const normalizedName = problem.problemName
          .toLowerCase()
          .trim()
          .replace(/\s*#\d+$/g, '')    // Remove numeric suffixes like "#2", " #3"
          .replace(/['''`]/g, '')      // Remove apostrophes/quotes
          .replace(/[.,/#!$%^&*;:{}=_~()-]/g, '') // Remove punctuation
          .replace(/\s+/g, ' ')        // Normalize whitespace
          .trim();                     // Final trim after replacements
        
        // Use the first occurrence's name as the display name
        if (!normalizedNames[normalizedName]) {
          normalizedNames[normalizedName] = problem.problemName;
        }
        
        const displayName = normalizedNames[normalizedName];
        
        if (!groups[displayName]) {
          groups[displayName] = [];
        }
        groups[displayName].push({ ...event, displayProblem: problem });
      });
    });
    
    // Sort each group's events by date (most recent first)
    Object.keys(groups).forEach(key => {
      groups[key] = sortByDateDesc(groups[key]);
    });
    
    // Sort groups based on selected sort mode
    return Object.entries(groups).sort((a, b) => {
      // FIRST: Always sort by Active/Resolved status (Active problems first)
      const statusA = a[1][0]?.displayProblem?.status || '';
      const statusB = b[1][0]?.displayProblem?.status || '';
      const activityDiff = getActivityPriority(statusA) - getActivityPriority(statusB);
      
      if (activityDiff !== 0) {
        return activityDiff; // Active (1) comes before Resolved (2)
      }
      
      // SECOND: Within Active or Resolved groups, apply selected sort mode
      if (groupSortMode === 'status') {
        // Status mode: Sort by most recent date within each activity group
        const dateA = parseDate(a[1][0]?.admit_date);
        const dateB = parseDate(b[1][0]?.admit_date);
        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateB - dateA; // Most recent first
      } else if (groupSortMode === 'alphabetical') {
        // Sort alphabetically by problem name
        return a[0].localeCompare(b[0]);
      } else if (groupSortMode === 'frequency') {
        // Sort by number of events (most occurred first)
        const countDiff = b[1].length - a[1].length;
        if (countDiff !== 0) return countDiff;
        
        // If same count, sort by most recent date
        const dateA = parseDate(a[1][0]?.admit_date);
        const dateB = parseDate(b[1][0]?.admit_date);
        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateB - dateA;
      } else {
        // Severity mode: Sort by severity first (Red > Yellow > Green), then by most recent date
        const severityA = a[1][0]?.displayProblem?.severity || 'unknown';
        const severityB = b[1][0]?.displayProblem?.severity || 'unknown';
        
        // Compare by severity priority first
        const priorityDiff = getSeverityPriority(severityA) - getSeverityPriority(severityB);
        if (priorityDiff !== 0) {
          return priorityDiff; // Lower priority number = higher severity = comes first
        }
        
        // If same severity, sort by most recent date
        const dateA = parseDate(a[1][0]?.admit_date);
        const dateB = parseDate(b[1][0]?.admit_date);
        if (!dateA && !dateB) return 0;
        if (!dateA) return 1;
        if (!dateB) return -1;
        return dateB - dateA;
      }
    });
  })() : null;

  return (
    <div className="App">
      <header className="app-header">
        <h1>Medical Problem Timeline</h1>
        
        {/* View Mode Selector - Simplified tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '2px solid #f3f4f6', paddingBottom: '0', flexWrap: 'wrap' }}>
          <button
            onClick={() => setViewMode('timeline')}
            style={{
              display: 'none',
              padding: '0.75rem 1.5rem',
              backgroundColor: 'transparent',
              color: viewMode === 'timeline' ? '#3b82f6' : '#6b7280',
              border: 'none',
              borderBottom: viewMode === 'timeline' ? '2px solid #3b82f6' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '0.95rem',
              fontWeight: viewMode === 'timeline' ? '600' : '500',
              transition: 'all 0.2s ease',
              marginBottom: '-2px'
            }}
          >
            Timeline
          </button>
          <button
            onClick={() => setViewMode('comparison')}
            style={{
              display: 'none',
              padding: '0.75rem 1.5rem',
              backgroundColor: 'transparent',
              color: viewMode === 'comparison' ? '#3b82f6' : '#6b7280',
              border: 'none',
              borderBottom: viewMode === 'comparison' ? '2px solid #3b82f6' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '0.95rem',
              fontWeight: viewMode === 'comparison' ? '600' : '500',
              transition: 'all 0.2s ease',
              marginBottom: '-2px'
            }}
          >
            Comparison
          </button>
          <button
            onClick={() => setViewMode('analyze')}
            style={{
              display: 'none',
              padding: '0.75rem 1.5rem',
              backgroundColor: 'transparent',
              color: viewMode === 'analyze' ? '#3b82f6' : '#6b7280',
              border: 'none',
              borderBottom: viewMode === 'analyze' ? '2px solid #3b82f6' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '0.95rem',
              fontWeight: viewMode === 'analyze' ? '600' : '500',
              transition: 'all 0.2s ease',
              marginBottom: '-2px'
            }}
          >
            AI Analysis
          </button>
          <button
            onClick={() => setViewMode('timelineview')}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: 'transparent',
              color: viewMode === 'timelineview' ? '#3b82f6' : '#6b7280',
              border: 'none',
              borderBottom: viewMode === 'timelineview' ? '2px solid #3b82f6' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '0.95rem',
              fontWeight: viewMode === 'timelineview' ? '600' : '500',
              transition: 'all 0.2s ease',
              marginBottom: '-2px'
            }}
          >
            Timeline View
          </button>
          <button
            onClick={() => setViewMode('comparisonview')}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: 'transparent',
              color: viewMode === 'comparisonview' ? '#3b82f6' : '#6b7280',
              border: 'none',
              borderBottom: viewMode === 'comparisonview' ? '2px solid #3b82f6' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '0.95rem',
              fontWeight: viewMode === 'comparisonview' ? '600' : '500',
              transition: 'all 0.2s ease',
              marginBottom: '-2px'
            }}
          >
            Comparison View
          </button>
          <button
            onClick={() => {
              setViewMode('visitnotes');
            }}
            style={{
              padding: '0.75rem 1.5rem',
              backgroundColor: 'transparent',
              color: viewMode === 'visitnotes' ? '#3b82f6' : '#6b7280',
              border: 'none',
              borderBottom: viewMode === 'visitnotes' ? '2px solid #3b82f6' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '0.95rem',
              fontWeight: viewMode === 'visitnotes' ? '600' : '500',
              transition: 'all 0.2s ease',
              marginBottom: '-2px'
            }}
          >
            Visit Notes
          </button>
        </div>
      </header>

      <div className="app-content">
        {viewMode !== 'visitnotes' && viewMode !== 'comparisonview' && (
        <div className="sidebar">
          {/* Color Legend - "Color = Truth" */}
          {(viewMode === 'timeline' || viewMode === 'timelineview') && (
            <div className="color-legend">
              <h3>Severity Color Guide</h3>
              <div className="legend-items">
                <div className="legend-item">
                  <div className="legend-color-box green"></div>
                  <span className="legend-text">Green: Stable / Controlled</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color-box yellow"></div>
                  <span className="legend-text">Yellow: Moderate / Monitor</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color-box red"></div>
                  <span className="legend-text">Red: Critical / Urgent</span>
                </div>
              </div>
            </div>
          )}

          {/* COMMENTED OUT: LLM Model selector - only using MedGemma
          {false && (
            <div className="filter-section" style={{ marginBottom: '2rem', paddingBottom: '1.5rem', borderBottom: '2px solid #e9ecef' }}>
              <h2 style={{ marginTop: 0 }}>🤖 LLM Model</h2>
              <select 
                value={selectedModel} 
                onChange={(e) => setSelectedModel(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  fontSize: '1rem',
                  borderRadius: '6px',
                  border: '1px solid #ced4da',
                  backgroundColor: 'white',
                  cursor: 'pointer'
                }}
              >
                <option value="MedGemma">MedGemma</option>
                {stats.llm_models && stats.llm_models.map(model => (
                  model !== 'MedGemma' && <option key={model} value={model}>{model}</option>
                ))}
              </select>
              <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#6c757d' }}>
                Select which LLM's analysis to display
              </p>
            </div>
          )}
          */}

          <div style={{ 
            marginBottom: '1.5rem',
            paddingBottom: '1rem',
            borderBottom: '2px solid #e2e8f0'
          }}>
            <h2 style={{ 
              margin: 0, 
              color: '#1e293b', 
              fontSize: '1.5rem', 
              fontWeight: 700,
              letterSpacing: '-0.02em'
            }}>
              Filters
            </h2>
            <p style={{ 
              margin: '0.5rem 0 0 0', 
              color: '#64748b', 
              fontSize: '0.875rem',
              fontWeight: 400
            }}>
              Refine your view with these options
            </p>
          </div>
          
          <div className="filter-section">
            <h3>Filter by Severity</h3>
            {(() => {
              // Calculate stats based on current view mode
              let currentStats = stats;
              
              if (viewMode === 'timelineview' && problemsDataState) {
                // Calculate stats from problems data for Timeline View
                const severitiesSet = new Set();
                const statusesSet = new Set();
                
                const monthsData = problemsDataState.months || {};
                const source = timelineViewDataset;
                
                Object.keys(monthsData).forEach(monthKey => {
                  const monthData = monthsData[monthKey];
                  const problems = monthData[source] || [];
                  problems.forEach(problem => {
                    if (problem.severity) severitiesSet.add(problem.severity);
                    if (problem.status) statusesSet.add(problem.status);
                  });
                });
                
                currentStats = {
                  severities: Array.from(severitiesSet),
                  statuses: Array.from(statusesSet).sort()
                };
              }
              
              // Sort severities in order: Green, Yellow, Red
              const severityOrder = { 'Green': 1, 'Yellow': 2, 'Red': 3 };
              const sortedSeverities = currentStats.severities ? [...currentStats.severities].sort((a, b) => {
                const orderA = severityOrder[a] || 999;
                const orderB = severityOrder[b] || 999;
                return orderA - orderB;
              }) : [];
              
              return sortedSeverities.map(severity => {
                const isChecked = filters.severities.includes(severity);
                return (
                  <label 
                    key={severity} 
                    className="filter-option"
                    style={{
                      backgroundColor: isChecked ? 'rgba(59, 130, 246, 0.06)' : 'transparent',
                      border: isChecked ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid transparent'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFilters(prev => ({ ...prev, severities: [...prev.severities, severity] }));
                        } else {
                          setFilters(prev => ({ ...prev, severities: prev.severities.filter(s => s !== severity) }));
                        }
                      }}
                    />
                    <span className="severity-label">
                      <span 
                        className="severity-indicator"
                        style={{ 
                          backgroundColor: getSeverityColor(severity),
                          opacity: isChecked ? 1 : 0.7
                        }}
                      />
                      <span style={{ 
                        fontWeight: isChecked ? 600 : 500,
                        color: isChecked ? '#1e293b' : '#475569'
                      }}>
                        {severity}
                      </span>
                    </span>
                  </label>
                );
              });
            })()}
          </div>

          <div className="filter-section">
            <h3>Filter by Status</h3>
            {(() => {
              // Calculate stats based on current view mode
              let currentStats = stats;
              
              if (viewMode === 'timelineview' && problemsDataState) {
                // Calculate stats from problems data for Timeline View
                const severitiesSet = new Set();
                const statusesSet = new Set();
                
                const monthsData = problemsDataState.months || {};
                const source = timelineViewDataset;
                
                Object.keys(monthsData).forEach(monthKey => {
                  const monthData = monthsData[monthKey];
                  const problems = monthData[source] || [];
                  problems.forEach(problem => {
                    if (problem.severity) severitiesSet.add(problem.severity);
                    if (problem.status) statusesSet.add(problem.status);
                  });
                });
                
                currentStats = {
                  severities: Array.from(severitiesSet).sort(),
                  statuses: Array.from(statusesSet).sort()
                };
              }
              
              return currentStats.statuses && currentStats.statuses.map(status => {
                const isChecked = filters.statuses.includes(status);
                return (
                  <label 
                    key={status} 
                    className="filter-option"
                    style={{
                      backgroundColor: isChecked ? 'rgba(59, 130, 246, 0.06)' : 'transparent',
                      border: isChecked ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid transparent'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFilters(prev => ({ ...prev, statuses: [...prev.statuses, status] }));
                        } else {
                          setFilters(prev => ({ ...prev, statuses: prev.statuses.filter(s => s !== status) }));
                        }
                      }}
                    />
                    <span style={{ 
                      fontWeight: isChecked ? 600 : 500,
                      color: isChecked ? '#1e293b' : '#475569',
                      fontSize: '0.9rem'
                    }}>
                      {status}
                    </span>
                  </label>
                );
              });
            })()}
          </div>

          <div className="filter-section">
            <h3>View Options</h3>
            
            {/* Active/Resolved Filter Toggle - Segmented Control - MOVED TO TOP */}
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.85rem', color: '#6c757d', display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                Display Problems:
              </label>
              <div style={{ 
                display: 'flex', 
                backgroundColor: '#f3f4f6',
                borderRadius: '6px',
                padding: '0.25rem',
                gap: '0.25rem'
              }}>
                <button
                  onClick={() => setFilters(prev => ({ ...prev, activityFilter: 'all' }))}
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.25rem',
                    backgroundColor: filters.activityFilter === 'all' ? 'white' : 'transparent',
                    color: filters.activityFilter === 'all' ? '#374151' : '#6b7280',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: filters.activityFilter === 'all' ? '600' : '500',
                    transition: 'all 0.2s ease',
                    boxShadow: filters.activityFilter === 'all' ? '0 1px 3px rgba(0, 0, 0, 0.1)' : 'none'
                  }}
                >
                  All
                </button>
                <button
                  onClick={() => setFilters(prev => ({ ...prev, activityFilter: 'active' }))}
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.25rem',
                    backgroundColor: filters.activityFilter === 'active' ? 'white' : 'transparent',
                    color: filters.activityFilter === 'active' ? '#374151' : '#6b7280',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: filters.activityFilter === 'active' ? '600' : '500',
                    transition: 'all 0.2s ease',
                    boxShadow: filters.activityFilter === 'active' ? '0 1px 3px rgba(0, 0, 0, 0.1)' : 'none'
                  }}
                >
                  Active
                </button>
                <button
                  onClick={() => setFilters(prev => ({ ...prev, activityFilter: 'resolved' }))}
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.25rem',
                    backgroundColor: filters.activityFilter === 'resolved' ? 'white' : 'transparent',
                    color: filters.activityFilter === 'resolved' ? '#374151' : '#6b7280',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: filters.activityFilter === 'resolved' ? '600' : '500',
                    transition: 'all 0.2s ease',
                    boxShadow: filters.activityFilter === 'resolved' ? '0 1px 3px rgba(0, 0, 0, 0.1)' : 'none'
                  }}
                >
                  Resolved
                </button>
              </div>
            </div>
            
            <label className="filter-option">
              <input
                type="checkbox"
                checked={groupedByProblem}
                onChange={(e) => setGroupedByProblem(e.target.checked)}
              />
              Group by Problem
            </label>
            
            {/* Sort options for grouped view */}
            {groupedByProblem && (
              <div style={{ marginLeft: '1.5rem', marginTop: '0.5rem', marginBottom: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#6c757d', display: 'block', marginBottom: '0.25rem' }}>
                  Sort groups by:
                </label>
                <select
                  value={groupSortMode}
                  onChange={(e) => setGroupSortMode(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.4rem',
                    fontSize: '0.9rem',
                    borderRadius: '4px',
                    border: '1px solid #ced4da',
                    backgroundColor: 'white',
                    cursor: 'pointer'
                  }}
                >
                  <option value="status">Most Recent (Active → Resolved)</option>
                  <option value="severity">Severity (Red → Yellow → Green)</option>
                  <option value="frequency">Most Occurred (High → Low)</option>
                  <option value="alphabetical">Alphabetically (A → Z)</option>
                </select>
              </div>
            )}
            
            <label className="filter-option">
              <input
                type="checkbox"
                checked={filters.showReasoning}
                onChange={(e) => setFilters(prev => ({ ...prev, showReasoning: e.target.checked }))}
              />
              Show Reasoning
            </label>
            {/* COMMENTED OUT: Show Comments/Warnings - no comment data in JSON
            <label className="filter-option">
              <input
                type="checkbox"
                checked={filters.showComments}
                onChange={(e) => setFilters(prev => ({ ...prev, showComments: e.target.checked }))}
              />
              Show Comments/Warnings
            </label>
            */}
          </div>

          {viewMode !== 'timelineview' && (
            <div className="filter-section">
              <h3>Date Range</h3>
              
              {/* Quick Filter Buttons */}
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setQuickDateRange(3)}
                  style={{
                    flex: 1,
                    minWidth: '60px',
                    padding: '0.5rem',
                    backgroundColor: '#e9ecef',
                    border: '1px solid #ced4da',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: '500'
                  }}
                  title="Last 3 months"
                >
                  3M
                </button>
                <button
                  onClick={() => setQuickDateRange(6)}
                  style={{
                    flex: 1,
                    minWidth: '60px',
                    padding: '0.5rem',
                    backgroundColor: '#e9ecef',
                    border: '1px solid #ced4da',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: '500'
                  }}
                  title="Last 6 months"
                >
                  6M
                </button>
                <button
                  onClick={() => setQuickDateRange(12)}
                  style={{
                    flex: 1,
                    minWidth: '60px',
                    padding: '0.5rem',
                    backgroundColor: '#e9ecef',
                    border: '1px solid #ced4da',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: '500'
                  }}
                  title="Last year"
                >
                  1Y
                </button>
                <button
                  onClick={() => setQuickDateRange(24)}
                  style={{
                    flex: 1,
                    minWidth: '60px',
                    padding: '0.5rem',
                    backgroundColor: '#e9ecef',
                    border: '1px solid #ced4da',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: '500'
                  }}
                  title="Last 2 years"
                >
                  2Y
                </button>
                <button
                  onClick={() => setDateRange({ start: null, end: null })}
                  style={{
                    flex: 1,
                    minWidth: '60px',
                    padding: '0.5rem',
                    backgroundColor: '#f8f9fa',
                    border: '1px solid #dee2e6',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: '500',
                    color: '#ef4444'
                  }}
                  title="Show all dates"
                >
                  All
                </button>
              </div>

              <div style={{ marginBottom: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#6c757d' }}>From:</label>
                <input
                  type="date"
                  value={dateRange.start || ''}
                  onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                  style={{ width: '100%', padding: '0.5rem', marginTop: '0.25rem', borderRadius: '4px', border: '1px solid #ced4da' }}
                />
              </div>
              <div style={{ marginBottom: '0.5rem' }}>
                <label style={{ fontSize: '0.85rem', color: '#6c757d' }}>To:</label>
                <input
                  type="date"
                  value={dateRange.end || ''}
                  onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                  style={{ width: '100%', padding: '0.5rem', marginTop: '0.25rem', borderRadius: '4px', border: '1px solid #ced4da' }}
                />
              </div>
            </div>
          )}

          {/* COMMENTED OUT: Statistics section
          <div className="stats-section">
            <h2>📊 Statistics</h2>
            <div className="stat-item">
              <span className="stat-label">Total Events:</span>
              <span className="stat-value">{stats.total_events || 0}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Total Problems:</span>
              <span className="stat-value">{stats.total_problems || 0}</span>
            </div>
          </div>
          */}
        </div>
        )}

        <main className="timeline-container" style={(viewMode === 'visitnotes' || viewMode === 'comparisonview') ? { maxWidth: '100%', width: '100%' } : {}}>
          <div className="timeline-wrapper" style={(viewMode === 'visitnotes' || viewMode === 'comparisonview') ? { maxWidth: '100%', width: '100%', margin: 0 } : {}}>
            {/* COMMENTED OUT: Vertical timeline line - using colored card borders instead
            <div className="timeline-line"></div>
            */}
            
            {viewMode === 'comparisonview' ? (
              // Comparison View - Problems comparison using problems data
              (() => {
                if (!problemsDataState) {
                  return (
                    <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
                      <h2 style={{ marginBottom: '2rem', color: '#495057' }}>Problems Comparison View</h2>
                      <div style={{ 
                        backgroundColor: '#fff3cd', 
                        border: '1px solid #ffc107', 
                        borderRadius: '6px', 
                        padding: '1rem',
                        marginBottom: '1rem'
                      }}>
                        <p style={{ margin: 0, color: '#856404' }}>
                          Problems data is loading...
                        </p>
                      </div>
                    </div>
                  );
                }

                const allAvailableMonths = problemsDataState.metadata?.availableMonths || [];
                const monthsData = problemsDataState.months || {};
                
                // Get available months and years from problems data
                const getAvailableMonthsYears = () => {
                  const monthYearSet = new Set();
                  allAvailableMonths.forEach(monthKey => {
                    monthYearSet.add(monthKey);
                  });
                  
                  const months = [];
                  const years = new Set();
                  
                  monthYearSet.forEach(monthKey => {
                    const [year, month] = monthKey.split('-');
                    months.push({ month, year, key: monthKey });
                    years.add(year);
                  });
                  
                  return {
                    months: months.sort((a, b) => b.key.localeCompare(a.key)), // Most recent first
                    years: Array.from(years).sort((a, b) => parseInt(b) - parseInt(a)) // Most recent first
                  };
                };
                
                const availableData = getAvailableMonthsYears();
                
                // Helper function to check if a month is in the selected range
                const isMonthInRange = (monthKey, startMonth, startYear, endMonth, endYear) => {
                  if (!startMonth || !startYear || !endMonth || !endYear) return true;
                  
                  const [year, month] = monthKey.split('-');
                  const monthNum = parseInt(month);
                  const yearNum = parseInt(year);
                  const startMonthNum = parseInt(startMonth);
                  const startYearNum = parseInt(startYear);
                  const endMonthNum = parseInt(endMonth);
                  const endYearNum = parseInt(endYear);
                  
                  const monthDate = new Date(yearNum, monthNum - 1);
                  const startDate = new Date(startYearNum, startMonthNum - 1);
                  const endDate = new Date(endYearNum, endMonthNum);
                  
                  return monthDate >= startDate && monthDate < endDate;
                };
                
                // Filter months based on date range and checkbox
                let filteredMonths = [...allAvailableMonths];
                
                // Apply date range filter
                if ((comparisonDateRange.startMonth && comparisonDateRange.startYear) || 
                    (comparisonDateRange.endMonth && comparisonDateRange.endYear)) {
                  filteredMonths = filteredMonths.filter(monthKey => 
                    isMonthInRange(
                      monthKey, 
                      comparisonDateRange.startMonth, 
                      comparisonDateRange.startYear,
                      comparisonDateRange.endMonth,
                      comparisonDateRange.endYear
                    )
                  );
                }
                
                // Apply "show only both datasets" filter
                if (showOnlyBothDatasets) {
                  filteredMonths = filteredMonths.filter(monthKey => {
                    const monthData = monthsData[monthKey] || {};
                    const iemrProblems = monthData.iEMR || [];
                    const ahProblems = monthData.AH || [];
                    return iemrProblems.length > 0 && ahProblems.length > 0;
                  });
                }
                
                // Format month for display
                const formatMonth = (monthStr) => {
                  if (!monthStr) return '';
                  const [year, month] = monthStr.split('-');
                  const date = new Date(parseInt(year), parseInt(month) - 1);
                  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                };

                // Get severity color
                const getSeverityColor = (severity) => {
                  const severityLower = (severity || '').toLowerCase();
                  if (severityLower.includes('red')) return '#ef4444';
                  if (severityLower.includes('yellow')) return '#eab308';
                  if (severityLower.includes('green')) return '#22c55e';
                  return '#6b7280';
                };

                // Get status color
                const getStatusColor = (status) => {
                  const statusLower = (status || '').toLowerCase();
                  if (statusLower.includes('active')) return '#3b82f6';
                  if (statusLower.includes('resolved')) return '#10b981';
                  return '#6b7280';
                };

                return (
                  <div style={{ padding: '2rem 1.5rem', maxWidth: '100%', width: '100%', margin: '0', boxSizing: 'border-box' }}>
                    <div style={{ marginBottom: '2rem' }}>
                      <h2 style={{ marginBottom: '1rem', color: '#495057' }}>Problems Comparison View</h2>
                      <p style={{ color: '#6c757d', fontSize: '0.9rem', marginBottom: '1rem' }}>
                        Compare medical problems from iEMR and AH systems, organized by month. View problems side-by-side to identify patterns and differences. Enable "Comparison Mode" to select specific problems and view them in a detailed side-by-side comparison.
                      </p>
                    </div>

                    {/* Month Range Selector - Compact Left Side */}
                    <div style={{ 
                      marginBottom: '2rem',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '1rem',
                      flexWrap: 'wrap'
                    }}>
                      <div style={{ 
                        padding: '1rem',
                        backgroundColor: 'white',
                        borderRadius: '8px',
                        border: '1px solid #e5e7eb',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
                        minWidth: 'fit-content'
                      }}>
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'center',
                          gap: '0.75rem',
                          marginBottom: '0.75rem'
                        }}>
                          <span style={{ 
                            fontSize: '0.95rem', 
                            fontWeight: '600', 
                            color: '#495057'
                          }}>
                            Comparison Period:
                          </span>
                        </div>
                        <div style={{ 
                          display: 'flex', 
                          gap: '1rem',
                          alignItems: 'center',
                          flexWrap: 'wrap'
                        }}>
                          {/* From */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ 
                              fontSize: '0.9rem', 
                              fontWeight: '500',
                              color: '#6c757d',
                              whiteSpace: 'nowrap'
                            }}>
                              From:
                            </label>
                            <select
                              value={comparisonDateRange.startMonth || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                startMonth: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '100px'
                              }}
                            >
                              <option value="">Month</option>
                              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(month => (
                                <option key={month} value={month}>{getMonthName(month)}</option>
                              ))}
                            </select>
                            <select
                              value={comparisonDateRange.startYear || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                startYear: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '80px'
                              }}
                            >
                              <option value="">Year</option>
                              {availableData.years.map(year => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </div>
                          
                          {/* To */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ 
                              fontSize: '0.9rem', 
                              fontWeight: '500',
                              color: '#6c757d',
                              whiteSpace: 'nowrap'
                            }}>
                              To:
                            </label>
                            <select
                              value={comparisonDateRange.endMonth || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                endMonth: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '100px'
                              }}
                            >
                              <option value="">Month</option>
                              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(month => (
                                <option key={month} value={month}>{getMonthName(month)}</option>
                              ))}
                            </select>
                            <select
                              value={comparisonDateRange.endYear || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                endYear: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '80px'
                              }}
                            >
                              <option value="">Year</option>
                              {availableData.years.map(year => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </div>
                          
                          {/* Clear Button */}
                          <button
                            onClick={() => setComparisonDateRange({ 
                              startMonth: null, 
                              startYear: null, 
                              endMonth: null, 
                              endYear: null 
                            })}
                            style={{
                              padding: '0.5rem 1rem',
                              backgroundColor: '#f8f9fa',
                              color: '#6c757d',
                              border: '1px solid #dee2e6',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '0.9rem',
                              fontWeight: '500',
                              transition: 'all 0.2s ease',
                              whiteSpace: 'nowrap',
                              height: 'fit-content'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = '#e9ecef';
                              e.currentTarget.style.borderColor = '#ced4da';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = '#f8f9fa';
                              e.currentTarget.style.borderColor = '#dee2e6';
                            }}
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      
                      {/* Show only months with data in both datasets button */}
                      <button
                        type="button"
                        onClick={() => setShowOnlyBothDatasets(!showOnlyBothDatasets)}
                        style={{ 
                          padding: '0.875rem 1.5rem',
                          backgroundColor: showOnlyBothDatasets ? '#eff6ff' : 'white',
                          borderRadius: '10px',
                          border: showOnlyBothDatasets ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                          transition: 'all 0.2s ease',
                          boxShadow: showOnlyBothDatasets ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                          cursor: 'pointer',
                          fontSize: '0.95rem',
                          color: showOnlyBothDatasets ? '#1e40af' : '#374151',
                          fontWeight: showOnlyBothDatasets ? '600' : '500',
                          userSelect: 'none',
                          outline: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          whiteSpace: 'nowrap',
                          height: 'fit-content'
                        }}
                        onMouseEnter={(e) => {
                          if (!showOnlyBothDatasets) {
                            e.currentTarget.style.backgroundColor = '#f9fafb';
                            e.currentTarget.style.borderColor = '#9ca3af';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!showOnlyBothDatasets) {
                            e.currentTarget.style.backgroundColor = 'white';
                            e.currentTarget.style.borderColor = '#d1d5db';
                          }
                        }}
                      >
                        Filter: Both datasets only
                      </button>
                      
                      {/* Comparison Mode button */}
                      <button
                        type="button"
                        onClick={() => {
                          const newValue = !problemsComparisonMode;
                          setProblemsComparisonMode(newValue);
                          if (!newValue) {
                            setSelectedIEMRProblem(null);
                            setSelectedAHProblem(null);
                          }
                        }}
                        style={{ 
                          padding: '0.875rem 1.5rem',
                          backgroundColor: problemsComparisonMode ? '#eff6ff' : 'white',
                          borderRadius: '10px',
                          border: problemsComparisonMode ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                          transition: 'all 0.2s ease',
                          boxShadow: problemsComparisonMode ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                          cursor: 'pointer',
                          fontSize: '0.95rem',
                          color: problemsComparisonMode ? '#1e40af' : '#374151',
                          fontWeight: problemsComparisonMode ? '600' : '500',
                          userSelect: 'none',
                          outline: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          whiteSpace: 'nowrap',
                          height: 'fit-content'
                        }}
                        onMouseEnter={(e) => {
                          if (!problemsComparisonMode) {
                            e.currentTarget.style.backgroundColor = '#f9fafb';
                            e.currentTarget.style.borderColor = '#9ca3af';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!problemsComparisonMode) {
                            e.currentTarget.style.backgroundColor = 'white';
                            e.currentTarget.style.borderColor = '#d1d5db';
                          }
                        }}
                      >
                        Comparison Mode: Side-by-side view
                      </button>
                    </div>

                    {filteredMonths.length > 0 ? (
                      <div>
                        {filteredMonths.map(monthKey => {
                          const monthData = monthsData[monthKey] || {};
                          const iemrProblems = monthData.iEMR || [];
                          const ahProblems = monthData.AH || [];
                          
                          // Only show months with at least one problem
                          if (iemrProblems.length === 0 && ahProblems.length === 0) {
                            return null;
                          }

                          return (
                            <div key={monthKey} style={{ 
                              marginBottom: '2rem', 
                              padding: '1.5rem', 
                              backgroundColor: 'white', 
                              borderRadius: '8px', 
                              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                            }}>
                              <h3 style={{ 
                                marginTop: 0, 
                                marginBottom: '1rem', 
                                color: '#495057',
                                fontSize: '1.25rem',
                                fontWeight: '600'
                              }}>
                                {formatMonth(monthKey)}
                              </h3>
                              <div style={{ 
                                display: 'grid', 
                                gridTemplateColumns: '1fr 1fr', 
                                gap: '1.5rem',
                                alignItems: 'start',
                                width: '100%',
                                maxWidth: '1400px',
                                margin: '0 auto',
                                boxSizing: 'border-box'
                              }}>
                                {/* iEMR Column */}
                                <div style={{ width: '100%', boxSizing: 'border-box' }}>
                                  <div style={{
                                    backgroundColor: '#3b82f6',
                                    color: 'white',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px 8px 0 0',
                                    fontWeight: '600',
                                    marginBottom: '0'
                                  }}>
                                    iEMR ({iemrProblems.length} {iemrProblems.length === 1 ? 'problem' : 'problems'})
                                  </div>
                                  <div style={{
                                    backgroundColor: 'white',
                                    border: '1px solid #e5e7eb',
                                    borderTop: 'none',
                                    borderRadius: '0 0 8px 8px',
                                    padding: '0.75rem',
                                    minHeight: '200px',
                                    maxHeight: '600px',
                                    overflowY: 'auto'
                                  }}>
                                    {iemrProblems.length > 0 ? (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                        {iemrProblems.map((problem, idx) => {
                                          const isSelected = problemsComparisonMode ? selectedIEMRProblem === problem.id : false;
                                          return (
                                          <div 
                                            key={problem.id || idx} 
                                            onClick={() => {
                                              if (problemsComparisonMode) {
                                                setSelectedIEMRProblem(problem.id);
                                              }
                                            }}
                                            style={{ 
                                              padding: '0.75rem', 
                                              backgroundColor: isSelected ? '#eff6ff' : '#f8f9fa', 
                                              borderRadius: '6px',
                                              border: isSelected ? '2px solid #3b82f6' : '1px solid #e5e7eb',
                                              boxSizing: 'border-box',
                                              width: '100%',
                                              cursor: problemsComparisonMode ? 'pointer' : 'default',
                                              transition: 'all 0.2s ease'
                                            }}
                                            onMouseEnter={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#e9ecef';
                                                e.currentTarget.style.borderColor = '#3b82f6';
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#f8f9fa';
                                                e.currentTarget.style.borderColor = '#e5e7eb';
                                              }
                                            }}
                                          >
                                            <div style={{ 
                                              display: 'flex', 
                                              justifyContent: 'space-between', 
                                              alignItems: 'flex-start',
                                              marginBottom: '0.5rem',
                                              gap: '0.5rem'
                                            }}>
                                              <strong style={{ color: '#495057', fontSize: '0.95rem', flex: '1 1 auto', minWidth: 0, wordBreak: 'break-word' }}>
                                                {problem.problemName || 'Unknown Problem'}
                                              </strong>
                                              {problem.visitDate && (
                                                <span style={{
                                                  fontSize: '0.85rem',
                                                  color: '#6c757d',
                                                  fontWeight: '500',
                                                  whiteSpace: 'nowrap',
                                                  flexShrink: 0,
                                                  marginLeft: 'auto'
                                                }}>
                                                  {problem.visitDate}
                                                </span>
                                              )}
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                                              <span style={{
                                                backgroundColor: getSeverityColor(problem.severity),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.severity || 'N/A'}
                                              </span>
                                              <span style={{
                                                backgroundColor: getStatusColor(problem.status),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.status || 'N/A'}
                                              </span>
                                            </div>
                                            {problem.reasoning && (
                                              <div style={{
                                                fontSize: '0.85rem',
                                                color: '#6c757d',
                                                marginTop: '0.5rem',
                                                padding: '0.5rem',
                                                backgroundColor: '#ffffff',
                                                borderRadius: '4px',
                                                border: '1px solid #e5e7eb',
                                                lineHeight: '1.5'
                                              }}>
                                                <strong>Reasoning:</strong> {problem.reasoning}
                                              </div>
                                            )}
                                          </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <p style={{ color: '#6c757d', fontStyle: 'italic', textAlign: 'center', padding: '2rem' }}>
                                        No iEMR problems for this month
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {/* AH Column */}
                                <div style={{ width: '100%', boxSizing: 'border-box' }}>
                                  <div style={{
                                    backgroundColor: '#10b981',
                                    color: 'white',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px 8px 0 0',
                                    fontWeight: '600',
                                    marginBottom: '0'
                                  }}>
                                    AH ({ahProblems.length} {ahProblems.length === 1 ? 'problem' : 'problems'})
                                  </div>
                                  <div style={{
                                    backgroundColor: 'white',
                                    border: '1px solid #e5e7eb',
                                    borderTop: 'none',
                                    borderRadius: '0 0 8px 8px',
                                    padding: '0.75rem',
                                    minHeight: '200px',
                                    maxHeight: '600px',
                                    overflowY: 'auto'
                                  }}>
                                    {ahProblems.length > 0 ? (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                        {ahProblems.map((problem, idx) => {
                                          const isSelected = problemsComparisonMode ? selectedAHProblem === problem.id : false;
                                          return (
                                          <div 
                                            key={problem.id || idx} 
                                            onClick={() => {
                                              if (problemsComparisonMode) {
                                                setSelectedAHProblem(problem.id);
                                              }
                                            }}
                                            style={{ 
                                              padding: '0.75rem', 
                                              backgroundColor: isSelected ? '#ecfdf5' : '#f8f9fa', 
                                              borderRadius: '6px',
                                              border: isSelected ? '2px solid #10b981' : '1px solid #e5e7eb',
                                              boxSizing: 'border-box',
                                              width: '100%',
                                              cursor: problemsComparisonMode ? 'pointer' : 'default',
                                              transition: 'all 0.2s ease'
                                            }}
                                            onMouseEnter={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#d1fae5';
                                                e.currentTarget.style.borderColor = '#10b981';
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#f8f9fa';
                                                e.currentTarget.style.borderColor = '#e5e7eb';
                                              }
                                            }}
                                          >
                                            <div style={{ 
                                              display: 'flex', 
                                              justifyContent: 'space-between', 
                                              alignItems: 'flex-start',
                                              marginBottom: '0.5rem',
                                              gap: '0.5rem'
                                            }}>
                                              <strong style={{ color: '#495057', fontSize: '0.95rem', flex: '1 1 auto', minWidth: 0, wordBreak: 'break-word' }}>
                                                {problem.problemName || 'Unknown Problem'}
                                              </strong>
                                              {problem.visitDate && (
                                                <span style={{
                                                  fontSize: '0.85rem',
                                                  color: '#6c757d',
                                                  fontWeight: '500',
                                                  whiteSpace: 'nowrap',
                                                  flexShrink: 0,
                                                  marginLeft: 'auto'
                                                }}>
                                                  {problem.visitDate}
                                                </span>
                                              )}
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                                              <span style={{
                                                backgroundColor: getSeverityColor(problem.severity),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.severity || 'N/A'}
                                              </span>
                                              <span style={{
                                                backgroundColor: getStatusColor(problem.status),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.status || 'N/A'}
                                              </span>
                                            </div>
                                            {problem.reasoning && (
                                              <div style={{
                                                fontSize: '0.85rem',
                                                color: '#6c757d',
                                                marginTop: '0.5rem',
                                                padding: '0.5rem',
                                                backgroundColor: '#ffffff',
                                                borderRadius: '4px',
                                                border: '1px solid #e5e7eb',
                                                lineHeight: '1.5'
                                              }}>
                                                <strong>Reasoning:</strong> {problem.reasoning}
                                              </div>
                                            )}
                                          </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <p style={{ color: '#6c757d', fontStyle: 'italic', textAlign: 'center', padding: '2rem' }}>
                                        No AH problems for this month
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                        <p style={{ color: '#6c757d', fontSize: '1rem', marginBottom: '0.5rem' }}>No data available for comparison.</p>
                        <p style={{ color: '#9ca3af', fontSize: '0.9rem' }}>Try adjusting your date range or filters.</p>
                      </div>
                    )}

                    {/* Comparison Modal */}
                    {problemsComparisonMode && selectedIEMRProblem && selectedAHProblem && (() => {
                      const iemrProblem = Object.values(monthsData).flatMap(month => (month.iEMR || [])).find(p => p.id === selectedIEMRProblem);
                      const ahProblem = Object.values(monthsData).flatMap(month => (month.AH || [])).find(p => p.id === selectedAHProblem);
                      
                      if (!iemrProblem || !ahProblem) return null;
                      
                      return (
                        <div style={{
                          position: 'fixed',
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          backgroundColor: 'rgba(0, 0, 0, 0.5)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 1000,
                          padding: '2rem',
                          boxSizing: 'border-box'
                        }}
                        onClick={() => {
                          setSelectedIEMRProblem(null);
                          setSelectedAHProblem(null);
                        }}
                        >
                          <div style={{
                            backgroundColor: 'white',
                            borderRadius: '12px',
                            padding: '2rem',
                            maxWidth: '1400px',
                            width: '100%',
                            maxHeight: '90vh',
                            overflowY: 'auto',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
                            boxSizing: 'border-box'
                          }}
                          onClick={(e) => e.stopPropagation()}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                              <h2 style={{ margin: 0, color: '#495057' }}>Side-by-Side Comparison</h2>
                              <button
                                onClick={() => {
                                  setSelectedIEMRProblem(null);
                                  setSelectedAHProblem(null);
                                }}
                                style={{
                                  padding: '0.5rem 1rem',
                                  backgroundColor: '#f3f4f6',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '0.9rem',
                                  fontWeight: '500',
                                  color: '#374151'
                                }}
                              >
                                Close
                              </button>
                            </div>
                            <div style={{ 
                              display: 'grid', 
                              gridTemplateColumns: '1fr 1fr', 
                              gap: '1.5rem'
                            }}>
                              <div style={{ border: '2px solid #3b82f6', borderRadius: '8px', padding: '1rem' }}>
                                <h3 style={{ marginTop: 0, color: '#3b82f6' }}>iEMR Problem</h3>
                                <div style={{ marginBottom: '1rem' }}>
                                  <strong>Problem Name:</strong> {iemrProblem.problemName}
                                </div>
                                <div style={{ marginBottom: '1rem' }}>
                                  <strong>Severity:</strong> {iemrProblem.severity}
                                </div>
                                <div style={{ marginBottom: '1rem' }}>
                                  <strong>Status:</strong> {iemrProblem.status}
                                </div>
                                {iemrProblem.reasoning && (
                                  <div>
                                    <strong>Reasoning:</strong>
                                    <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                                      {iemrProblem.reasoning}
                                    </div>
                                  </div>
                                )}
                              </div>
                              <div style={{ border: '2px solid #10b981', borderRadius: '8px', padding: '1rem' }}>
                                <h3 style={{ marginTop: 0, color: '#10b981' }}>AH Problem</h3>
                                <div style={{ marginBottom: '1rem' }}>
                                  <strong>Problem Name:</strong> {ahProblem.problemName}
                                </div>
                                <div style={{ marginBottom: '1rem' }}>
                                  <strong>Severity:</strong> {ahProblem.severity}
                                </div>
                                <div style={{ marginBottom: '1rem' }}>
                                  <strong>Status:</strong> {ahProblem.status}
                                </div>
                                {ahProblem.reasoning && (
                                  <div>
                                    <strong>Reasoning:</strong>
                                    <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                                      {ahProblem.reasoning}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()
            ) : viewMode === 'analyze' ? (
              // AI Analysis view
              <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
                <div style={{ backgroundColor: 'white', borderRadius: '8px', padding: '2rem', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                  <h2 style={{ marginTop: 0, marginBottom: '1.5rem', color: '#495057' }}>
                    🔬 AI Visit Analysis
                  </h2>
                  
                  <div style={{ marginBottom: '1.5rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#495057' }}>
                      Enter Visit Text:
                    </label>
                    <textarea
                      value={visitText}
                      onChange={(e) => setVisitText(e.target.value)}
                      placeholder="Paste or type the visit text here..."
                      style={{
                        width: '100%',
                        minHeight: '200px',
                        padding: '1rem',
                        borderRadius: '6px',
                        border: '1px solid #ced4da',
                        fontSize: '1rem',
                        fontFamily: 'monospace',
                        resize: 'vertical'
                      }}
                    />
                  </div>

                  <button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    style={{
                      padding: '0.75rem 2rem',
                      backgroundColor: isAnalyzing ? '#6c757d' : '#007bff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: isAnalyzing ? 'not-allowed' : 'pointer',
                      fontSize: '1rem',
                      fontWeight: '600',
                      marginBottom: '1rem'
                    }}
                  >
                    {isAnalyzing ? '⏳ Analyzing...' : '🚀 Analyze with AI'}
                  </button>

                  {error && (
                    <div style={{ 
                      padding: '1rem', 
                      backgroundColor: '#f8d7da', 
                      color: '#721c24', 
                      borderRadius: '6px',
                      marginBottom: '1.5rem',
                      border: '1px solid #f5c6cb'
                    }}>
                      <strong>Error:</strong> {error}
                    </div>
                  )}

                  {analysisResults && (
                    <div style={{ marginTop: '2rem' }}>
                      <h3 style={{ marginTop: 0, marginBottom: '1.5rem', color: '#495057' }}>
                        🤖 MedGemma Results
                      </h3>
                      
                      {/* Single result display */}
                      {Object.entries(analysisResults).map(([model, results]) => (
                        <div key={model}>
                          {results.problems && results.problems.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              {results.problems.map((problem, idx) => {
                                const severityClass = `severity-${problem.severity.toLowerCase()}`;
                                return (
                                <div key={idx} className={`problem-card ${severityClass}`} style={{
                                  padding: '1.5rem'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                                    <span style={{
                                      padding: '0.4rem 1rem',
                                      borderRadius: '6px',
                                      backgroundColor: getSeverityColor(problem.severity),
                                      color: problem.severity.toLowerCase() === 'yellow' ? '#000000' : '#ffffff',
                                      fontSize: '0.9rem',
                                      fontWeight: '600'
                                    }}>
                                      {problem.severity}
                                    </span>
                                    <span style={{
                                      padding: '0.4rem 1rem',
                                      borderRadius: '6px',
                                      backgroundColor: '#6c757d',
                                      color: 'white',
                                      fontSize: '0.9rem',
                                      fontWeight: '600'
                                    }}>
                                      {problem.status}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.5rem', color: '#2c3e50' }}>
                                    {problem.problemName}
                                  </div>
                                  {problem.reasoning && (
                                    <div style={{ fontSize: '0.95rem', color: '#6c757d', marginTop: '0.75rem', lineHeight: '1.6' }}>
                                      💡 {problem.reasoning}
                                    </div>
                                  )}
                                </div>
                              )})}
                            </div>
                          ) : (
                            <div style={{ 
                              padding: '2rem', 
                              textAlign: 'center', 
                              color: '#6c757d', 
                              fontStyle: 'italic',
                              backgroundColor: '#f8f9fa',
                              borderRadius: '8px',
                              border: '1px dashed #dee2e6'
                            }}>
                              No problems detected in the visit text
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : viewMode === 'comparison' ? (
              // Month-by-month comparison view: iEMR vs Abstractive Health
              (() => {
                const iemrByMonth = getProblemsByMonth(comparisonData.iemr);
                const ahByMonth = getProblemsByMonth(comparisonData.ah);
                
                // Get all unique months from both datasets
                const allMonths = new Set([
                  ...iemrByMonth.map(([month]) => month),
                  ...ahByMonth.map(([month]) => month)
                ]);
                
                // Get available months and years
                const availableData = getAvailableMonthsYears();
                
                // Filter months based on selected date range
                let sortedMonths = Array.from(allMonths).sort((a, b) => b.localeCompare(a)); // Most recent first
                
                if ((comparisonDateRange.startMonth && comparisonDateRange.startYear) || 
                    (comparisonDateRange.endMonth && comparisonDateRange.endYear)) {
                  sortedMonths = sortedMonths.filter(monthKey => 
                    isMonthInRange(
                      monthKey, 
                      comparisonDateRange.startMonth, 
                      comparisonDateRange.startYear,
                      comparisonDateRange.endMonth,
                      comparisonDateRange.endYear
                    )
                  );
                }
                
                // Filter out months that have no problems after applying filters
                sortedMonths = sortedMonths.filter(monthKey => {
                  const iemrProblems = iemrByMonth.find(([m]) => m === monthKey)?.[1] || [];
                  const ahProblems = ahByMonth.find(([m]) => m === monthKey)?.[1] || [];
                  
                  // Apply filters to both datasets
                  const filteredIemr = iemrProblems.filter(problem => {
                    const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                    const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                    let activityMatch = true;
                    if (filters.activityFilter === 'active') {
                      activityMatch = isActiveProblem(problem.status);
                    } else if (filters.activityFilter === 'resolved') {
                      activityMatch = !isActiveProblem(problem.status);
                    }
                    return severityMatch && statusMatch && activityMatch;
                  });
                  
                  const filteredAh = ahProblems.filter(problem => {
                    const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                    const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                    let activityMatch = true;
                    if (filters.activityFilter === 'active') {
                      activityMatch = isActiveProblem(problem.status);
                    } else if (filters.activityFilter === 'resolved') {
                      activityMatch = !isActiveProblem(problem.status);
                    }
                    return severityMatch && statusMatch && activityMatch;
                  });
                  
                  // Only show month if it has at least one problem in either dataset
                  // If checkbox is checked, require both datasets to have data
                  if (showOnlyBothDatasets) {
                    return filteredIemr.length > 0 && filteredAh.length > 0;
                  }
                  return filteredIemr.length > 0 || filteredAh.length > 0;
                });
                
                if (sortedMonths.length === 0) {
                  return (
                    <div className="no-results" style={{ padding: '2rem', textAlign: 'center' }}>
                      <p>No data available for comparison.</p>
                      <p>Make sure both iEMR and Abstractive Health datasets are loaded.</p>
                    </div>
                  );
                }
                
                // Calculate total counts for header (using filtered months)
                const totalIemr = sortedMonths.reduce((sum, monthKey) => {
                  const iemrProblems = iemrByMonth.find(([m]) => m === monthKey)?.[1] || [];
                  return sum + iemrProblems.filter(problem => {
                    const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                    const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                    let activityMatch = true;
                    if (filters.activityFilter === 'active') {
                      activityMatch = isActiveProblem(problem.status);
                    } else if (filters.activityFilter === 'resolved') {
                      activityMatch = !isActiveProblem(problem.status);
                    }
                    return severityMatch && statusMatch && activityMatch;
                  }).length;
                }, 0);
                
                const totalAh = sortedMonths.reduce((sum, monthKey) => {
                  const ahProblems = ahByMonth.find(([m]) => m === monthKey)?.[1] || [];
                  return sum + ahProblems.filter(problem => {
                    const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                    const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                    let activityMatch = true;
                    if (filters.activityFilter === 'active') {
                      activityMatch = isActiveProblem(problem.status);
                    } else if (filters.activityFilter === 'resolved') {
                      activityMatch = !isActiveProblem(problem.status);
                    }
                    return severityMatch && statusMatch && activityMatch;
                  }).length;
                }, 0);
                
                return (
                  <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
                    {/* Month Range Selector */}
                    <div style={{ 
                      marginBottom: '2rem',
                      padding: '1.5rem',
                      backgroundColor: 'white',
                      borderRadius: '12px',
                      border: '1px solid #e9ecef',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)'
                    }}>
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        marginBottom: '1rem'
                      }}>
                        <h3 style={{ 
                          margin: 0, 
                          fontSize: '1.1rem', 
                          fontWeight: '600', 
                          color: '#495057'
                        }}>
                          Comparison Period
                        </h3>
                        <button
                          onClick={() => setComparisonDateRange({ 
                            startMonth: null, 
                            startYear: null, 
                            endMonth: null, 
                            endYear: null 
                          })}
                          style={{
                            padding: '0.5rem 1rem',
                            backgroundColor: '#f8f9fa',
                            color: '#495057',
                            border: '1px solid #dee2e6',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '0.9rem',
                            fontWeight: '500',
                            transition: 'all 0.2s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = '#e9ecef';
                            e.currentTarget.style.borderColor = '#ced4da';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = '#f8f9fa';
                            e.currentTarget.style.borderColor = '#dee2e6';
                          }}
                        >
                          Clear Filter
                        </button>
                      </div>
                      <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: '1fr 1fr', 
                        gap: '1.5rem',
                        alignItems: 'end'
                      }}>
                        {/* From Month/Year */}
                        <div>
                          <label style={{ 
                            display: 'block', 
                            marginBottom: '0.5rem', 
                            fontSize: '0.9rem', 
                            fontWeight: '500',
                            color: '#6c757d'
                          }}>
                            From:
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <select
                              value={comparisonDateRange.startMonth || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                startMonth: e.target.value 
                              }))}
                              style={{ 
                                flex: 1,
                                padding: '0.625rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.95rem',
                                backgroundColor: 'white',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="">Month</option>
                              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(month => (
                                <option key={month} value={month}>{getMonthName(month)}</option>
                              ))}
                            </select>
                            <select
                              value={comparisonDateRange.startYear || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                startYear: e.target.value 
                              }))}
                              style={{ 
                                flex: 1,
                                padding: '0.625rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.95rem',
                                backgroundColor: 'white',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="">Year</option>
                              {availableData.years.map(year => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        
                        {/* To Month/Year */}
                        <div>
                          <label style={{ 
                            display: 'block', 
                            marginBottom: '0.5rem', 
                            fontSize: '0.9rem', 
                            fontWeight: '500',
                            color: '#6c757d'
                          }}>
                            To:
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <select
                              value={comparisonDateRange.endMonth || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                endMonth: e.target.value 
                              }))}
                              style={{ 
                                flex: 1,
                                padding: '0.625rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.95rem',
                                backgroundColor: 'white',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="">Month</option>
                              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(month => (
                                <option key={month} value={month}>{getMonthName(month)}</option>
                              ))}
                            </select>
                            <select
                              value={comparisonDateRange.endYear || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                endYear: e.target.value 
                              }))}
                              style={{ 
                                flex: 1,
                                padding: '0.625rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.95rem',
                                backgroundColor: 'white',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="">Year</option>
                              {availableData.years.map(year => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                      <div style={{ 
                        marginTop: '1rem',
                        paddingTop: '1rem',
                        borderTop: '1px solid #e9ecef'
                      }}>
                        <label style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '0.5rem',
                          cursor: 'pointer',
                          fontSize: '0.95rem',
                          color: '#495057'
                        }}>
                          <input
                            type="checkbox"
                            checked={showOnlyBothDatasets}
                            onChange={(e) => setShowOnlyBothDatasets(e.target.checked)}
                            style={{
                              width: '1.1rem',
                              height: '1.1rem',
                              cursor: 'pointer'
                            }}
                          />
                          <span>Show only months with data in both datasets</span>
                        </label>
                      </div>
                    </div>
                    
                    {/* Header Row */}
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: '1fr 1fr', 
                      gap: '1.5rem',
                      marginBottom: '2rem'
                    }}>
                      <div style={{ 
                        border: '2px solid #3b82f6', 
                        borderRadius: '8px', 
                        padding: '1rem',
                        backgroundColor: '#f8f9ff',
                        textAlign: 'center'
                      }}>
                        <h3 style={{ 
                          margin: 0, 
                          fontSize: '1.2rem', 
                          fontWeight: '600', 
                          color: '#3b82f6'
                        }}>
                          iEMR ({totalIemr} problem{totalIemr !== 1 ? 's' : ''})
                        </h3>
                      </div>
                      <div style={{ 
                        border: '2px solid #10b981', 
                        borderRadius: '8px', 
                        padding: '1rem',
                        backgroundColor: '#f0fdf4',
                        textAlign: 'center'
                      }}>
                        <h3 style={{ 
                          margin: 0, 
                          fontSize: '1.2rem', 
                          fontWeight: '600', 
                          color: '#10b981'
                        }}>
                          Abstractive Health ({totalAh} problem{totalAh !== 1 ? 's' : ''})
                        </h3>
                      </div>
                    </div>
                    
                    {/* Month Blocks */}
                    {sortedMonths.map((monthKey) => {
                      const iemrProblems = iemrByMonth.find(([m]) => m === monthKey)?.[1] || [];
                      const ahProblems = ahByMonth.find(([m]) => m === monthKey)?.[1] || [];
                      
                      // Apply filters
                      const filteredIemr = iemrProblems.filter(problem => {
                        const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                        const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                        let activityMatch = true;
                        if (filters.activityFilter === 'active') {
                          activityMatch = isActiveProblem(problem.status);
                        } else if (filters.activityFilter === 'resolved') {
                          activityMatch = !isActiveProblem(problem.status);
                        }
                        return severityMatch && statusMatch && activityMatch;
                      });
                      
                      const filteredAh = ahProblems.filter(problem => {
                        const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                        const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                        let activityMatch = true;
                        if (filters.activityFilter === 'active') {
                          activityMatch = isActiveProblem(problem.status);
                        } else if (filters.activityFilter === 'resolved') {
                          activityMatch = !isActiveProblem(problem.status);
                        }
                        return severityMatch && statusMatch && activityMatch;
                      });
                      
                      return (
                        <div key={monthKey} style={{ 
                          marginBottom: '2.5rem', 
                          border: '1px solid #e9ecef', 
                          borderRadius: '12px', 
                          padding: '1.5rem',
                          backgroundColor: 'white',
                          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)'
                        }}>
                          <h2 style={{ 
                            margin: '0 0 1.5rem 0', 
                            fontSize: '1.5rem', 
                            fontWeight: '600', 
                            color: '#495057',
                            borderBottom: '2px solid #e9ecef',
                            paddingBottom: '0.75rem'
                          }}>
                            📅 {formatMonthYear(monthKey)}
                          </h2>
                          
                          <div style={{ 
                            display: 'grid', 
                            gridTemplateColumns: '1fr 1fr', 
                            gap: '1.5rem'
                          }}>
                            {/* iEMR Column */}
                            <div style={{ 
                              border: '2px solid #3b82f6', 
                              borderRadius: '8px', 
                              padding: '1rem',
                              backgroundColor: '#f8f9ff'
                            }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {filteredIemr.length > 0 ? (
                                  filteredIemr.map((problem, idx) => (
                                    <div key={idx} style={{ 
                                      border: '1px solid #e9ecef', 
                                      borderRadius: '6px', 
                                      padding: '0.75rem',
                                      backgroundColor: 'white',
                                      borderLeft: `4px solid ${getSeverityColor(problem.severity)}`
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                                        <span style={{ 
                                          padding: '0.25rem 0.5rem', 
                                          borderRadius: '4px',
                                          backgroundColor: getSeverityColor(problem.severity),
                                          color: problem.severity.toLowerCase() === 'yellow' ? '#000000' : '#ffffff',
                                          fontSize: '0.75rem',
                                          fontWeight: '600'
                                        }}>
                                          {problem.severity}
                                        </span>
                                        <span style={{ 
                                          padding: '0.25rem 0.5rem', 
                                          borderRadius: '4px',
                                          backgroundColor: '#6c757d',
                                          color: 'white',
                                          fontSize: '0.75rem',
                                          fontWeight: '600'
                                        }}>
                                          {problem.status}
                                        </span>
                                        <span style={{ fontSize: '0.75rem', color: '#6c757d' }}>
                                          {problem.eventDate}
                                        </span>
                                      </div>
                                      <div style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.25rem', color: '#2c3e50' }}>
                                        {problem.problemName}
                                      </div>
                                      {filters.showReasoning && problem.reasoning && (
                                        <div 
                                          style={{ 
                                            fontSize: '0.8rem', 
                                            color: (problem.event?.visit_data || problem.reasoningSource) ? '#0ea5e9' : '#6c757d', 
                                            marginTop: '0.5rem',
                                            cursor: (problem.event?.visit_data || problem.reasoningSource) ? 'pointer' : 'default'
                                          }}
                                          onClick={() => problem.event && handleReasoningClick(problem.event, problem)}
                                          title={(problem.event?.visit_data || problem.reasoningSource) ? 'Click to view source visit text' : ''}
                                        >
                                          💡 {problem.reasoning || problem.reasoning_summary}
                                        </div>
                                      )}
                                    </div>
                                  ))
                                ) : (
                                  <div style={{ 
                                    color: '#6c757d', 
                                    fontStyle: 'italic', 
                                    fontSize: '0.9rem',
                                    padding: '1rem',
                                    textAlign: 'center',
                                    backgroundColor: '#f8f9fa',
                                    borderRadius: '6px'
                                  }}>
                                    No problems found
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            {/* Abstractive Health Column */}
                            <div style={{ 
                              border: '2px solid #10b981', 
                              borderRadius: '8px', 
                              padding: '1rem',
                              backgroundColor: '#f0fdf4'
                            }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {filteredAh.length > 0 ? (
                                  filteredAh.map((problem, idx) => (
                                    <div key={idx} style={{ 
                                      border: '1px solid #e9ecef', 
                                      borderRadius: '6px', 
                                      padding: '0.75rem',
                                      backgroundColor: 'white',
                                      borderLeft: `4px solid ${getSeverityColor(problem.severity)}`
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                                        <span style={{ 
                                          padding: '0.25rem 0.5rem', 
                                          borderRadius: '4px',
                                          backgroundColor: getSeverityColor(problem.severity),
                                          color: problem.severity.toLowerCase() === 'yellow' ? '#000000' : '#ffffff',
                                          fontSize: '0.75rem',
                                          fontWeight: '600'
                                        }}>
                                          {problem.severity}
                                        </span>
                                        <span style={{ 
                                          padding: '0.25rem 0.5rem', 
                                          borderRadius: '4px',
                                          backgroundColor: '#6c757d',
                                          color: 'white',
                                          fontSize: '0.75rem',
                                          fontWeight: '600'
                                        }}>
                                          {problem.status}
                                        </span>
                                        <span style={{ fontSize: '0.75rem', color: '#6c757d' }}>
                                          {problem.eventDate}
                                        </span>
                                      </div>
                                      <div style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.25rem', color: '#2c3e50' }}>
                                        {problem.problemName}
                                      </div>
                                      {filters.showReasoning && problem.reasoning && (
                                        <div 
                                          style={{ 
                                            fontSize: '0.8rem', 
                                            color: (problem.event?.visit_data || problem.reasoningSource) ? '#0ea5e9' : '#6c757d', 
                                            marginTop: '0.5rem',
                                            cursor: (problem.event?.visit_data || problem.reasoningSource) ? 'pointer' : 'default'
                                          }}
                                          onClick={() => problem.event && handleReasoningClick(problem.event, problem)}
                                          title={(problem.event?.visit_data || problem.reasoningSource) ? 'Click to view source visit text' : ''}
                                        >
                                          💡 {problem.reasoning || problem.reasoning_summary}
                                        </div>
                                      )}
                                    </div>
                                  ))
                                ) : (
                                  <div style={{ 
                                    color: '#6c757d', 
                                    fontStyle: 'italic', 
                                    fontSize: '0.9rem',
                                    padding: '1rem',
                                    textAlign: 'center',
                                    backgroundColor: '#f8f9fa',
                                    borderRadius: '6px'
                                  }}>
                                    No problems found
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            ) : viewMode === 'timelineview' ? (
              // Timeline View - separate view using problems data
              (() => {
                if (!problemsDataState) {
                  return (
                    <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
                      <h2 style={{ marginBottom: '2rem', color: '#495057' }}>Timeline View</h2>
                      <div style={{ 
                        backgroundColor: '#fff3cd', 
                        border: '1px solid #ffc107', 
                        borderRadius: '6px', 
                        padding: '1rem',
                        marginBottom: '1rem'
                      }}>
                        <p style={{ margin: 0, color: '#856404' }}>
                          Problems data is loading...
                        </p>
                      </div>
                    </div>
                  );
                }

                // Transform problems data into timeline format
                const transformProblemsToTimeline = (problemsData, source) => {
                  const timelineEvents = [];
                  const monthsData = problemsData.months || {};
                  
                  // Iterate through all months
                  Object.keys(monthsData).forEach(monthKey => {
                    const monthData = monthsData[monthKey];
                    const problems = monthData[source] || [];
                    
                    // Group problems by visit date
                    const problemsByDate = {};
                    problems.forEach(problem => {
                      const visitDate = problem.visitDate || '';
                      if (!problemsByDate[visitDate]) {
                        problemsByDate[visitDate] = [];
                      }
                      problemsByDate[visitDate].push(problem);
                    });
                    
                    // Create timeline events for each date
                    Object.keys(problemsByDate).forEach(date => {
                      const dateProblems = problemsByDate[date];
                      if (dateProblems.length > 0) {
                        // Parse date to format it properly (MM-DD-YYYY to YYYY-MM-DD)
                        let formattedDate = date;
                        if (date.includes('-')) {
                          const parts = date.split('-');
                          if (parts.length === 3) {
                            const [month, day, year] = parts;
                            formattedDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
                          }
                        }
                        
                        timelineEvents.push({
                          row_index: timelineEvents.length + 1,
                          admit_date: formattedDate,
                          visitDate: date,
                          source: source,
                          problems: dateProblems.map(p => ({
                            problemName: p.problemName || 'Unknown Problem',
                            severity: p.severity || 'N/A',
                            status: p.status || 'N/A',
                            reasoning: p.reasoning || '',
                            reasoningSource: p.reasoningSource || null,
                            filename: p.filename || '', // Store filename for visit note lookup
                            originalProblem: p // Store original problem data
                          }))
                        });
                      }
                    });
                  });
                  
                  // Sort by date descending (most recent first)
                  timelineEvents.sort((a, b) => {
                    const dateA = new Date(a.admit_date);
                    const dateB = new Date(b.admit_date);
                    return dateB - dateA;
                  });
                  
                  return timelineEvents;
                };

                // Get timeline data based on selected dataset
                const timelineData = transformProblemsToTimeline(problemsDataState, timelineViewDataset);
                
                // Calculate stats from problems data for Timeline View
                const timelineStats = (() => {
                  const severitiesSet = new Set();
                  const statusesSet = new Set();
                  
                  timelineData.forEach(event => {
                    event.problems.forEach(problem => {
                      if (problem.severity) severitiesSet.add(problem.severity);
                      if (problem.status) statusesSet.add(problem.status);
                    });
                  });
                  
                  return {
                    severities: Array.from(severitiesSet).sort(),
                    statuses: Array.from(statusesSet).sort(),
                    total_visits: new Set(timelineData.map(e => e.admit_date)).size
                  };
                })();
                
                // Apply filters (similar to main timeline view)
                let filteredTimelineData = timelineData.filter(event => {
                  if (dateRange.start && dateRange.end) {
                    const eventDate = new Date(event.admit_date);
                    const startDate = new Date(dateRange.start);
                    const endDate = new Date(dateRange.end);
                    if (eventDate < startDate || eventDate > endDate) {
                      return false;
                    }
                  }
                  
                  // Filter by severity, status, activity
                  return event.problems.some(problem => {
                    const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                    const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                    
                    let activityMatch = true;
                    if (filters.activityFilter === 'active') {
                      activityMatch = isActiveProblem(problem.status);
                    } else if (filters.activityFilter === 'resolved') {
                      activityMatch = !isActiveProblem(problem.status);
                    }
                    
                    return severityMatch && statusMatch && activityMatch;
                  });
                }).map(event => {
                  // Filter problems within each event
                  const filteredProblems = event.problems.filter(problem => {
                    const severityMatch = filters.severities.length === 0 || filters.severities.includes(problem.severity);
                    const statusMatch = filters.statuses.length === 0 || filters.statuses.includes(problem.status);
                    
                    let activityMatch = true;
                    if (filters.activityFilter === 'active') {
                      activityMatch = isActiveProblem(problem.status);
                    } else if (filters.activityFilter === 'resolved') {
                      activityMatch = !isActiveProblem(problem.status);
                    }
                    
                    return severityMatch && statusMatch && activityMatch;
                  }).sort((a, b) => {
                    return getSeverityPriority(a.severity) - getSeverityPriority(b.severity);
                  });
                  
                  return { ...event, problems: filteredProblems };
                }).filter(event => event.problems.length > 0);

                // Group by problem if enabled (with smart normalization)
                const groupedTimelineData = groupedByProblem ? (() => {
                  // Smart normalization function
                  const normalizeProblemName = (name) => {
                    if (!name) return 'Unknown Problem';
                    
                    let normalized = name.trim();
                    
                    // Remove numeric suffixes like "#1", "#2", " #3", etc.
                    normalized = normalized.replace(/\s*#\d+\s*$/g, '').trim();
                    
                    // Normalize common variations
                    // Remove common prefixes/suffixes that don't change meaning
                    normalized = normalized.replace(/^(history of|h\/o|h\/o of|status post|s\/p|s\/p of)\s+/i, '').trim();
                    normalized = normalized.replace(/\s+(history|hx)$/i, '').trim();
                    
                    // Normalize case (title case)
                    normalized = normalized.split(' ').map(word => {
                      if (word.length === 0) return word;
                      // Keep acronyms uppercase (2+ consecutive uppercase letters)
                      if (/^[A-Z]{2,}$/.test(word)) return word;
                      // Keep Roman numerals uppercase
                      if (/^[IVXLCDM]+$/.test(word.toUpperCase())) return word.toUpperCase();
                      // Title case for other words
                      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
                    }).join(' ');
                    
                    // Normalize common medical abbreviations
                    const abbreviations = {
                      'DM': 'Diabetes Mellitus',
                      'T2DM': 'Type 2 Diabetes Mellitus',
                      'T1DM': 'Type 1 Diabetes Mellitus',
                      'HTN': 'Hypertension',
                      'CAD': 'Coronary Artery Disease',
                      'CHF': 'Congestive Heart Failure',
                      'COPD': 'Chronic Obstructive Pulmonary Disease',
                      'MI': 'Myocardial Infarction',
                      'CVA': 'Cerebrovascular Accident',
                      'TIA': 'Transient Ischemic Attack',
                      'GERD': 'Gastroesophageal Reflux Disease',
                      'PUD': 'Peptic Ulcer Disease',
                      'IBD': 'Inflammatory Bowel Disease',
                      'IBS': 'Irritable Bowel Syndrome',
                      'UTI': 'Urinary Tract Infection',
                      'URI': 'Upper Respiratory Infection',
                      'PNA': 'Pneumonia',
                      'DVT': 'Deep Vein Thrombosis',
                      'PE': 'Pulmonary Embolism',
                      'AFib': 'Atrial Fibrillation',
                      'A-Fib': 'Atrial Fibrillation',
                      'AF': 'Atrial Fibrillation'
                    };
                    
                    // Replace abbreviations (case-insensitive)
                    Object.keys(abbreviations).forEach(abbr => {
                      const regex = new RegExp(`\\b${abbr}\\b`, 'gi');
                      normalized = normalized.replace(regex, abbreviations[abbr]);
                    });
                    
                    // Normalize common word variations
                    normalized = normalized.replace(/\b(type|type-)\s*(\d+)\b/gi, 'Type $2');
                    normalized = normalized.replace(/\b(type)\s*(\d+)\b/gi, 'Type $2');
                    
                    // Remove extra whitespace
                    normalized = normalized.replace(/\s+/g, ' ').trim();
                    
                    return normalized;
                  };
                  
                  const groups = {};
                  const nameMapping = {}; // Track original -> normalized mapping
                  
                  filteredTimelineData.forEach(event => {
                    event.problems.forEach(problem => {
                      const originalName = problem.problemName || 'Unknown Problem';
                      const normalizedName = normalizeProblemName(originalName);
                      
                      // Store mapping for display (use first occurrence as display name)
                      if (!nameMapping[normalizedName]) {
                        nameMapping[normalizedName] = originalName;
                      }
                      
                      if (!groups[normalizedName]) {
                        groups[normalizedName] = [];
                      }
                      groups[normalizedName].push({ ...event, displayProblem: problem });
                    });
                  });
                  
                  // Sort each group's events by date (most recent first)
                  Object.keys(groups).forEach(key => {
                    groups[key] = groups[key].sort((a, b) => {
                      const dateA = new Date(a.admit_date);
                      const dateB = new Date(b.admit_date);
                      return dateB - dateA;
                    });
                  });
                  
                  // Sort groups based on selected sort mode
                  const sortedGroups = Object.entries(groups).sort((a, b) => {
                    // FIRST: Always sort by Active/Resolved status (Active problems first)
                    const statusA = a[1][0]?.displayProblem?.status || '';
                    const statusB = b[1][0]?.displayProblem?.status || '';
                    const activityDiff = getActivityPriority(statusA) - getActivityPriority(statusB);
                    
                    if (activityDiff !== 0) {
                      return activityDiff; // Active (1) comes before Resolved (2)
                    }
                    
                    // SECOND: Within Active or Resolved groups, apply selected sort mode
                    if (groupSortMode === 'status') {
                      // Status mode: Sort by most recent date within each activity group
                      const dateA = new Date(a[1][0]?.admit_date);
                      const dateB = new Date(b[1][0]?.admit_date);
                      if (!dateA && !dateB) return 0;
                      if (!dateA) return 1;
                      if (!dateB) return -1;
                      return dateB - dateA; // Most recent first
                    } else if (groupSortMode === 'alphabetical') {
                      // Sort alphabetically by problem name
                      return a[0].localeCompare(b[0]);
                    } else if (groupSortMode === 'frequency') {
                      // Sort by number of events (most occurred first)
                      const countDiff = b[1].length - a[1].length;
                      if (countDiff !== 0) return countDiff;
                      
                      // If same count, sort by most recent date
                      const dateA = new Date(a[1][0]?.admit_date);
                      const dateB = new Date(b[1][0]?.admit_date);
                      if (!dateA && !dateB) return 0;
                      if (!dateA) return 1;
                      if (!dateB) return -1;
                      return dateB - dateA;
                    } else {
                      // Severity mode: Sort by severity first (Red > Yellow > Green), then by most recent date
                      const severityA = a[1][0]?.displayProblem?.severity || 'unknown';
                      const severityB = b[1][0]?.displayProblem?.severity || 'unknown';
                      
                      // Compare by severity priority first
                      const priorityDiff = getSeverityPriority(severityA) - getSeverityPriority(severityB);
                      if (priorityDiff !== 0) {
                        return priorityDiff;
                      }
                      
                      // If same severity, sort by most recent date
                      const dateA = new Date(a[1][0]?.admit_date);
                      const dateB = new Date(b[1][0]?.admit_date);
                      if (!dateA && !dateB) return 0;
                      if (!dateA) return 1;
                      if (!dateB) return -1;
                      return dateB - dateA;
                    }
                  });
                  
                  // Return both sorted groups and name mapping
                  const result = { groups: sortedGroups, nameMapping };
                  
                  // Initialize all groups as collapsed when grouping is first enabled
                  // This runs during render, so we use a ref to track if we've already done this
                  if (viewMode === 'timelineview' && groupingEnabledRef.current && sortedGroups.length > 0) {
                    const allNormalizedNames = new Set(sortedGroups.map(([name]) => name));
                    // Check if we need to initialize (if current set is empty or different)
                    const currentSet = collapsedProblems;
                    const needsInit = currentSet.size === 0 || 
                      !Array.from(allNormalizedNames).every(name => currentSet.has(name)) ||
                      currentSet.size !== allNormalizedNames.size;
                    
                    if (needsInit) {
                      // Use setTimeout to avoid state update during render
                      setTimeout(() => {
                        setCollapsedProblems(allNormalizedNames);
                        groupingEnabledRef.current = false; // Mark as initialized
                      }, 0);
                    }
                  }
                  
                  return result;
                })() : null;

                return (
                  <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ marginBottom: '2rem' }}>
                      <h2 style={{ marginBottom: '1rem', color: '#495057' }}>Timeline View</h2>
                      <p style={{ color: '#6c757d', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                        View medical problems from {timelineViewDataset} in chronological timeline format.
                      </p>
                      
                      {/* Dataset Selector */}
                      <div style={{ 
                        marginBottom: '2rem',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '1rem',
                        flexWrap: 'wrap'
                      }}>
                        <button
                          type="button"
                          onClick={() => setTimelineViewDataset('iEMR')}
                          style={{ 
                            padding: '0.875rem 1.5rem',
                            backgroundColor: timelineViewDataset === 'iEMR' ? '#eff6ff' : 'white',
                            borderRadius: '10px',
                            border: timelineViewDataset === 'iEMR' ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                            transition: 'all 0.2s ease',
                            boxShadow: timelineViewDataset === 'iEMR' ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                            cursor: 'pointer',
                            fontSize: '0.95rem',
                            color: timelineViewDataset === 'iEMR' ? '#1e40af' : '#374151',
                            fontWeight: timelineViewDataset === 'iEMR' ? '600' : '500',
                            userSelect: 'none',
                            outline: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            whiteSpace: 'nowrap',
                            height: 'fit-content'
                          }}
                          onMouseEnter={(e) => {
                            if (timelineViewDataset !== 'iEMR') {
                              e.currentTarget.style.backgroundColor = '#f9fafb';
                              e.currentTarget.style.borderColor = '#9ca3af';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (timelineViewDataset !== 'iEMR') {
                              e.currentTarget.style.backgroundColor = 'white';
                              e.currentTarget.style.borderColor = '#d1d5db';
                            }
                          }}
                        >
                          iEMR data
                        </button>
                        <button
                          type="button"
                          onClick={() => setTimelineViewDataset('AH')}
                          style={{ 
                            padding: '0.875rem 1.5rem',
                            backgroundColor: timelineViewDataset === 'AH' ? '#eff6ff' : 'white',
                            borderRadius: '10px',
                            border: timelineViewDataset === 'AH' ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                            transition: 'all 0.2s ease',
                            boxShadow: timelineViewDataset === 'AH' ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                            cursor: 'pointer',
                            fontSize: '0.95rem',
                            color: timelineViewDataset === 'AH' ? '#1e40af' : '#374151',
                            fontWeight: timelineViewDataset === 'AH' ? '600' : '500',
                            userSelect: 'none',
                            outline: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            whiteSpace: 'nowrap',
                            height: 'fit-content'
                          }}
                          onMouseEnter={(e) => {
                            if (timelineViewDataset !== 'AH') {
                              e.currentTarget.style.backgroundColor = '#f9fafb';
                              e.currentTarget.style.borderColor = '#9ca3af';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (timelineViewDataset !== 'AH') {
                              e.currentTarget.style.backgroundColor = 'white';
                              e.currentTarget.style.borderColor = '#d1d5db';
                            }
                          }}
                        >
                          Abstractive Health data
                        </button>
                      </div>
                    </div>
                    
                    {groupedByProblem && groupedTimelineData ? (
                      // Grouped view by problem
                      groupedTimelineData.groups.map(([normalizedName, events]) => {
                        const isCollapsed = collapsedProblems.has(normalizedName);
                        // Get display name (first original name that maps to this normalized name)
                        const displayName = groupedTimelineData.nameMapping[normalizedName] || normalizedName;
                        
                        return (
                          <div key={normalizedName} style={{ marginBottom: '2rem', border: '1px solid #e9ecef', borderRadius: '8px', padding: '1rem', backgroundColor: 'white' }}>
                            <div 
                              onClick={() => toggleProblemCollapse(normalizedName)}
                              style={{ 
                                cursor: 'pointer', 
                                display: 'flex', 
                                justifyContent: 'space-between', 
                                alignItems: 'center',
                                padding: '0.75rem',
                                backgroundColor: '#f8f9fa',
                                borderRadius: '6px',
                                borderBottom: '2px solid #dee2e6',
                                marginBottom: '1rem'
                              }}
                            >
                              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '600', color: '#495057' }}>
                                {displayName}
                              </h3>
                              <span style={{ fontSize: '0.9rem', color: '#6c757d' }}>
                                {events.length} event{events.length !== 1 ? 's' : ''} 
                                <span style={{ marginLeft: '0.5rem' }}>{isCollapsed ? '▼' : '▲'}</span>
                              </span>
                            </div>
                            
                            {!isCollapsed && events.map((event, index) => {
                              const primarySeverity = event.displayProblem?.severity || 'unknown';
                              const primaryColor = getSeverityColor(primarySeverity);
                              const isPinned = isPinnedEvent(event);
                              
                              // Function to find visit note by filename and source
                              const findVisitNote = (filename, source) => {
                                if (!visitNotesDataState || !filename) return null;
                                
                                const monthsData = visitNotesDataState.months || {};
                                for (const monthKey in monthsData) {
                                  const monthData = monthsData[monthKey];
                                  const notes = monthData[source] || [];
                                  const foundNote = notes.find(note => note.filename === filename);
                                  if (foundNote) return foundNote;
                                }
                                return null;
                              };
                              
                              const handleProblemClick = () => {
                                const problem = event.displayProblem;
                                if (problem?.filename && event.source) {
                                  const visitNote = findVisitNote(problem.filename, event.source);
                                  if (visitNote) {
                                    setTimelineViewSelectedNote(visitNote.id);
                                    setTimelineViewSelectedNoteData(visitNote);
                                    // Store the source snippet for highlighting
                                    setTimelineViewSourceSnippet(problem.reasoningSource?.sourceSnippet || null);
                                  }
                                }
                              };
                              
                              return (
                                <div key={`${event.row_index}-${index}`} className="timeline-event" style={{ margin: '1rem 0' }}>
                                  <div className="timeline-content" style={{ borderLeftColor: primaryColor }}>
                                    <div className={`timeline-date ${isPinned ? 'pinned' : ''}`}>
                                      📅 {event.admit_date}
                                      {isPinned && <span className="pinned-indicator">Critical</span>}
                                    </div>
                                    <div className="problems-container">
                                      <div 
                                        className={`problem-card severity-${(event.displayProblem?.severity || 'unknown').toLowerCase()}`}
                                        onClick={handleProblemClick}
                                        style={{
                                          backgroundColor: isActiveProblem(event.displayProblem?.status) ? 'white' : '#e5e7eb',
                                          opacity: isActiveProblem(event.displayProblem?.status) ? 1 : 0.85,
                                          cursor: event.displayProblem?.filename ? 'pointer' : 'default',
                                          transition: 'all 0.2s ease'
                                        }}
                                        onMouseEnter={(e) => {
                                          if (event.displayProblem?.filename) {
                                            e.currentTarget.style.transform = 'translateY(-2px)';
                                            e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.15)';
                                          }
                                        }}
                                        onMouseLeave={(e) => {
                                          if (event.displayProblem?.filename) {
                                            e.currentTarget.style.transform = 'translateY(0)';
                                            e.currentTarget.style.boxShadow = 'none';
                                          }
                                        }}
                                      >
                                        <div className="problem-header">
                                          <span 
                                            className="severity-badge"
                                            style={{ 
                                              backgroundColor: primaryColor, 
                                              color: (event.displayProblem?.severity || '').toLowerCase() === 'yellow' ? '#000000' : '#ffffff'
                                            }}
                                          >
                                            {event.displayProblem?.severity || 'N/A'}
                                          </span>
                                          <span className="status-badge">{event.displayProblem?.status || 'N/A'}</span>
                                        </div>
                                        <div className="problem-name">{event.displayProblem?.problemName || 'Unknown Problem'}</div>
                                        {event.displayProblem?.reasoning && (
                                          <div className="problem-reasoning">
                                            💡 {event.displayProblem.reasoning}
                                          </div>
                                        )}
                                        {event.displayProblem?.filename && (
                                          <div style={{ 
                                            fontSize: '0.75rem', 
                                            color: '#6c757d', 
                                            marginTop: '0.5rem',
                                            fontStyle: 'italic'
                                          }}>
                                            Click to view visit note
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })
                    ) : filteredTimelineData.length > 0 ? (
                      // Chronological view (not grouped)
                      filteredTimelineData.map((event, index) => {
                        const primarySeverity = event.problems[0]?.severity || 'unknown';
                        const primaryColor = getSeverityColor(primarySeverity);
                        const isPinned = isPinnedEvent(event);
                        
                        return (
                          <div key={`${event.row_index}-${index}`} className="timeline-event">
                            <div className="timeline-content" style={{ borderLeftColor: primaryColor }}>
                              <div className={`timeline-date ${isPinned ? 'pinned' : ''}`}>
                                📅 {event.admit_date}
                                {isPinned && <span className="pinned-indicator">Critical</span>}
                              </div>
                              <div className="problems-container">
                                {event.problems.map((problem, problemIndex) => {
                                  const severityColor = getSeverityColor(problem.severity);
                                  const severityClass = `severity-${problem.severity.toLowerCase()}`;
                                  
                                  // Function to find visit note by filename and source
                                  const findVisitNote = (filename, source) => {
                                    if (!visitNotesDataState || !filename) return null;
                                    
                                    const monthsData = visitNotesDataState.months || {};
                                    for (const monthKey in monthsData) {
                                      const monthData = monthsData[monthKey];
                                      const notes = monthData[source] || [];
                                      const foundNote = notes.find(note => note.filename === filename);
                                      if (foundNote) return foundNote;
                                    }
                                    return null;
                                  };
                                  
                                  const handleProblemClick = () => {
                                    if (problem.filename && event.source) {
                                      const visitNote = findVisitNote(problem.filename, event.source);
                                      if (visitNote) {
                                        setTimelineViewSelectedNote(visitNote.id);
                                        setTimelineViewSelectedNoteData(visitNote);
                                        // Store the source snippet for highlighting
                                        setTimelineViewSourceSnippet(problem.reasoningSource?.sourceSnippet || null);
                                      }
                                    }
                                  };
                                  
                                  return (
                                    <div 
                                      key={problemIndex} 
                                      className={`problem-card ${severityClass}`}
                                      onClick={handleProblemClick}
                                      style={{
                                        backgroundColor: isActiveProblem(problem.status) ? 'white' : '#e5e7eb',
                                        opacity: isActiveProblem(problem.status) ? 1 : 0.85,
                                        cursor: problem.filename ? 'pointer' : 'default',
                                        transition: 'all 0.2s ease'
                                      }}
                                      onMouseEnter={(e) => {
                                        if (problem.filename) {
                                          e.currentTarget.style.transform = 'translateY(-2px)';
                                          e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.15)';
                                        }
                                      }}
                                      onMouseLeave={(e) => {
                                        if (problem.filename) {
                                          e.currentTarget.style.transform = 'translateY(0)';
                                          e.currentTarget.style.boxShadow = 'none';
                                        }
                                      }}
                                    >
                                      <div className="problem-header">
                                        <span 
                                          className="severity-badge"
                                          style={{ 
                                            backgroundColor: severityColor, 
                                            color: problem.severity.toLowerCase() === 'yellow' ? '#000000' : '#ffffff'
                                          }}
                                        >
                                          {problem.severity}
                                        </span>
                                        <span className="status-badge">{problem.status}</span>
                                      </div>
                                      <div className="problem-name">{problem.problemName}</div>
                                      {problem.reasoning && (
                                        <div className="problem-reasoning">
                                          💡 {problem.reasoning}
                                        </div>
                                      )}
                                      {problem.filename && (
                                        <div style={{ 
                                          fontSize: '0.75rem', 
                                          color: '#6c757d', 
                                          marginTop: '0.5rem',
                                          fontStyle: 'italic'
                                        }}>
                                          Click to view visit note
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ textAlign: 'center', padding: '3rem', color: '#6c757d' }}>
                        No data available for the selected filters.
                      </div>
                    )}

                    {/* Visit Note Modal for Timeline View */}
                    {timelineViewSelectedNoteData && (() => {
                      // Track if we've attached the ref to the first highlight (for scrolling)
                      const refTracker = { hasAttachedRef: false };
                      
                      // Function to highlight source snippet in text (all occurrences, but ref only on first)
                      const highlightSnippet = (text, snippet, shouldAttachRef = false) => {
                        if (!snippet || !text) return text;
                        
                        // Try to find the snippet in the text (case-insensitive)
                        const snippetLower = snippet.trim();
                        const textLower = text.toLowerCase();
                        const snippetLowerSearch = snippetLower.toLowerCase();
                        
                        // Find all occurrences
                        const parts = [];
                        let lastIndex = 0;
                        let searchIndex = 0;
                        
                        while (true) {
                          const foundIndex = textLower.indexOf(snippetLowerSearch, searchIndex);
                          if (foundIndex === -1) {
                            // No more matches, add remaining text
                            parts.push(text.substring(lastIndex));
                            break;
                          }
                          
                          // Add text before the match
                          if (foundIndex > lastIndex) {
                            parts.push(text.substring(lastIndex, foundIndex));
                          }
                          
                          // Add the highlighted match
                          const shouldAttach = shouldAttachRef && !refTracker.hasAttachedRef;
                          if (shouldAttach) {
                            refTracker.hasAttachedRef = true;
                          }
                          
                          parts.push(
                            <mark 
                              key={`highlight-${foundIndex}`}
                              ref={shouldAttach ? highlightRef : null}
                              style={{ 
                                backgroundColor: '#fef3c7', 
                                padding: '2px 4px',
                                borderRadius: '3px',
                                fontWeight: '600',
                                scrollMarginTop: '100px'
                              }}>
                              {text.substring(foundIndex, foundIndex + snippet.length)}
                            </mark>
                          );
                          
                          lastIndex = foundIndex + snippet.length;
                          searchIndex = foundIndex + 1;
                        }
                        
                        // If no exact match found, try partial match
                        if (parts.length === 1 && typeof parts[0] === 'string') {
                          const words = snippetLower.split(/\s+/).filter(w => w.length > 3);
                          if (words.length > 0) {
                            for (const word of words) {
                              const wordLower = word.toLowerCase();
                              const wordIndex = textLower.indexOf(wordLower);
                              if (wordIndex !== -1) {
                                const shouldAttach = shouldAttachRef && !refTracker.hasAttachedRef;
                                if (shouldAttach) {
                                  refTracker.hasAttachedRef = true;
                                }
                                
                                return (
                                  <>
                                    {text.substring(0, wordIndex)}
                                    <mark 
                                      ref={shouldAttach ? highlightRef : null}
                                      style={{ 
                                        backgroundColor: '#fef3c7', 
                                        padding: '2px 4px',
                                        borderRadius: '3px',
                                        fontWeight: '600',
                                        scrollMarginTop: '100px'
                                      }}>
                                      {text.substring(wordIndex, wordIndex + word.length)}
                                    </mark>
                                    {text.substring(wordIndex + word.length)}
                                  </>
                                );
                              }
                            }
                          }
                        }
                        
                        return parts.length > 1 ? <>{parts}</> : parts[0];
                      };
                      
                      // Render section content (same as Visit Notes view)
                      const renderSection = (sectionName, sectionData) => {
                        if (!sectionData) return null;

                        if (typeof sectionData === 'object' && !Array.isArray(sectionData)) {
                          // Key-value pairs
                          return (
                            <div key={sectionName} style={{ marginBottom: '1.5rem' }}>
                              <h4 style={{ 
                                margin: '0 0 0.75rem 0', 
                                color: '#0ea5e9', 
                                fontSize: '1rem',
                                fontWeight: '700',
                                textTransform: 'uppercase',
                                borderBottom: '2px solid #0ea5e9',
                                paddingBottom: '0.5rem'
                              }}>
                                {sectionName}
                              </h4>
                              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <tbody>
                                  {Object.entries(sectionData).map(([key, value], idx) => {
                                    const valueStr = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
                                    const shouldAttachRef = !refTracker.hasAttachedRef && idx === 0 && key === Object.keys(sectionData)[0];
                                    const highlightedValue = timelineViewSourceSnippet ? highlightSnippet(valueStr, timelineViewSourceSnippet, shouldAttachRef) : valueStr;
                                    
                                    return (
                                      <tr key={key} style={{ borderBottom: '1px solid #e5e7eb' }}>
                                        <td style={{ 
                                          padding: '0.5rem', 
                                          fontWeight: '600', 
                                          color: '#6b7280',
                                          width: '40%',
                                          verticalAlign: 'top'
                                        }}>
                                          {key}:
                                        </td>
                                        <td style={{ 
                                          padding: '0.5rem', 
                                          color: '#1f2937',
                                          lineHeight: '1.6'
                                        }}>
                                          {highlightedValue}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          );
                        } else if (Array.isArray(sectionData)) {
                          // Array of items
                          return (
                            <div key={sectionName} style={{ marginBottom: '1.5rem' }}>
                              <h4 style={{ 
                                margin: '0 0 0.75rem 0', 
                                color: '#0ea5e9', 
                                fontSize: '1rem',
                                fontWeight: '700',
                                textTransform: 'uppercase',
                                borderBottom: '2px solid #0ea5e9',
                                paddingBottom: '0.5rem'
                              }}>
                                {sectionName}
                              </h4>
                              <ul style={{ margin: 0, paddingLeft: '1.5rem' }}>
                                {sectionData.map((item, idx) => {
                                  const itemStr = typeof item === 'string' ? item : JSON.stringify(item, null, 2);
                                  const shouldAttachRef = !refTracker.hasAttachedRef && idx === 0;
                                  const highlightedItem = timelineViewSourceSnippet ? highlightSnippet(itemStr, timelineViewSourceSnippet, shouldAttachRef) : itemStr;
                                  
                                  return (
                                    <li key={idx} style={{ marginBottom: '0.5rem', color: '#1f2937', lineHeight: '1.6' }}>
                                      {highlightedItem}
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          );
                        } else {
                          // Plain text
                          const textStr = String(sectionData);
                          const shouldAttachRef = !refTracker.hasAttachedRef;
                          const highlightedText = timelineViewSourceSnippet ? highlightSnippet(textStr, timelineViewSourceSnippet, shouldAttachRef) : textStr;
                          
                          return (
                            <div key={sectionName} style={{ marginBottom: '1.5rem' }}>
                              <h4 style={{ 
                                margin: '0 0 0.75rem 0', 
                                color: '#0ea5e9', 
                                fontSize: '1rem',
                                fontWeight: '700',
                                textTransform: 'uppercase',
                                borderBottom: '2px solid #0ea5e9',
                                paddingBottom: '0.5rem'
                              }}>
                                {sectionName}
                              </h4>
                              <div style={{ 
                                color: '#1f2937', 
                                lineHeight: '1.6',
                                whiteSpace: 'pre-wrap'
                              }}>
                                {highlightedText}
                              </div>
                            </div>
                          );
                        }
                      };

                      return (
                        <div style={{
                          position: 'fixed',
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          backgroundColor: 'rgba(0,0,0,0.5)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 1000,
                          padding: '2rem'
                        }}
                        onClick={() => {
                          setTimelineViewSelectedNote(null);
                          setTimelineViewSelectedNoteData(null);
                          setTimelineViewSourceSnippet(null);
                        }}
                        >
                          <div style={{
                            backgroundColor: 'white',
                            borderRadius: '8px',
                            padding: '2rem',
                            maxWidth: '1000px',
                            maxHeight: '90vh',
                            overflow: 'auto',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                            width: '100%'
                          }}
                          onClick={(e) => e.stopPropagation()}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                              <div>
                                <h3 style={{ margin: '0 0 0.5rem 0', color: '#495057' }}>
                                  Visit Note - {timelineViewSelectedNoteData.date}
                                </h3>
                                <div style={{ fontSize: '0.9rem', color: '#6c757d' }}>
                                  Source: {timelineViewSelectedNoteData.source} | {timelineViewSelectedNoteData.filename}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  setTimelineViewSelectedNote(null);
                                  setTimelineViewSelectedNoteData(null);
                                  setTimelineViewSourceSnippet(null);
                                }}
                                style={{
                                  padding: '0.5rem 1rem',
                                  backgroundColor: '#ef4444',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '0.9rem',
                                  fontWeight: '600'
                                }}
                              >
                                Close
                              </button>
                            </div>

                            {/* Render sections */}
                            {timelineViewSelectedNoteData.sections && Object.keys(timelineViewSelectedNoteData.sections).length > 0 ? (
                              <div>
                                {Object.entries(timelineViewSelectedNoteData.sections).map(([sectionName, sectionData]) => 
                                  renderSection(sectionName, sectionData)
                                )}
                              </div>
                            ) : (
                              <div style={{
                                whiteSpace: 'pre-wrap',
                                lineHeight: '1.6',
                                color: '#374151',
                                fontFamily: 'monospace',
                                fontSize: '0.9rem'
                              }}>
                                {timelineViewSourceSnippet ? highlightSnippet(timelineViewSelectedNoteData.rawContent, timelineViewSourceSnippet, !refTracker.hasAttachedRef) : timelineViewSelectedNoteData.rawContent}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()
            ) : viewMode === 'comparisonview' ? (
              // Comparison View - Problems comparison using problems data
              (() => {
                if (!problemsDataState) {
                  return (
                    <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
                      <h2 style={{ marginBottom: '2rem', color: '#495057' }}>Problems Comparison View</h2>
                      <div style={{ 
                        backgroundColor: '#fff3cd', 
                        border: '1px solid #ffc107', 
                        borderRadius: '6px', 
                        padding: '1rem',
                        marginBottom: '1rem'
                      }}>
                        <p style={{ margin: 0, color: '#856404' }}>
                          Problems data is loading...
                        </p>
                      </div>
                    </div>
                  );
                }

                const allAvailableMonths = problemsDataState.metadata?.availableMonths || [];
                const monthsData = problemsDataState.months || {};
                
                // Get available months and years from problems data
                const getAvailableMonthsYears = () => {
                  const monthYearSet = new Set();
                  allAvailableMonths.forEach(monthKey => {
                    monthYearSet.add(monthKey);
                  });
                  
                  const months = [];
                  const years = new Set();
                  
                  monthYearSet.forEach(monthKey => {
                    const [year, month] = monthKey.split('-');
                    months.push({ month, year, key: monthKey });
                    years.add(year);
                  });
                  
                  return {
                    months: months.sort((a, b) => b.key.localeCompare(a.key)), // Most recent first
                    years: Array.from(years).sort((a, b) => parseInt(b) - parseInt(a)) // Most recent first
                  };
                };
                
                const availableData = getAvailableMonthsYears();
                
                // Helper function to check if a month is in the selected range
                const isMonthInRange = (monthKey, startMonth, startYear, endMonth, endYear) => {
                  if (!startMonth || !startYear || !endMonth || !endYear) return true;
                  
                  const [year, month] = monthKey.split('-');
                  const monthNum = parseInt(month);
                  const yearNum = parseInt(year);
                  const startMonthNum = parseInt(startMonth);
                  const startYearNum = parseInt(startYear);
                  const endMonthNum = parseInt(endMonth);
                  const endYearNum = parseInt(endYear);
                  
                  const monthDate = new Date(yearNum, monthNum - 1);
                  const startDate = new Date(startYearNum, startMonthNum - 1);
                  const endDate = new Date(endYearNum, endMonthNum);
                  
                  return monthDate >= startDate && monthDate < endDate;
                };
                
                // Filter months based on date range and checkbox
                let filteredMonths = [...allAvailableMonths];
                
                // Apply date range filter
                if ((comparisonDateRange.startMonth && comparisonDateRange.startYear) || 
                    (comparisonDateRange.endMonth && comparisonDateRange.endYear)) {
                  filteredMonths = filteredMonths.filter(monthKey => 
                    isMonthInRange(
                      monthKey, 
                      comparisonDateRange.startMonth, 
                      comparisonDateRange.startYear,
                      comparisonDateRange.endMonth,
                      comparisonDateRange.endYear
                    )
                  );
                }
                
                // Apply "show only both datasets" filter
                if (showOnlyBothDatasets) {
                  filteredMonths = filteredMonths.filter(monthKey => {
                    const monthData = monthsData[monthKey] || {};
                    const iemrProblems = monthData.iEMR || [];
                    const ahProblems = monthData.AH || [];
                    return iemrProblems.length > 0 && ahProblems.length > 0;
                  });
                }
                
                // Format month for display
                const formatMonth = (monthStr) => {
                  if (!monthStr) return '';
                  const [year, month] = monthStr.split('-');
                  const date = new Date(parseInt(year), parseInt(month) - 1);
                  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                };

                // Get severity color
                const getSeverityColor = (severity) => {
                  const severityLower = (severity || '').toLowerCase();
                  if (severityLower.includes('red')) return '#ef4444';
                  if (severityLower.includes('yellow')) return '#eab308';
                  if (severityLower.includes('green')) return '#22c55e';
                  return '#6b7280';
                };

                // Get status color
                const getStatusColor = (status) => {
                  const statusLower = (status || '').toLowerCase();
                  if (statusLower.includes('active')) return '#3b82f6';
                  if (statusLower.includes('resolved')) return '#10b981';
                  return '#6b7280';
                };

                return (
                  <div style={{ padding: '2rem 1.5rem', maxWidth: '100%', width: '100%', margin: '0', boxSizing: 'border-box' }}>
                    <div style={{ marginBottom: '2rem' }}>
                      <h2 style={{ marginBottom: '1rem', color: '#495057' }}>Problems Comparison View</h2>
                      <p style={{ color: '#6c757d', fontSize: '0.9rem', marginBottom: '1rem' }}>
                        Compare medical problems from iEMR and AH systems, organized by month. View problems side-by-side to identify patterns and differences. Enable "Comparison Mode" to select specific problems and view them in a detailed side-by-side comparison.
                      </p>
                    </div>

                    {/* Month Range Selector - Compact Left Side */}
                    <div style={{ 
                      marginBottom: '2rem',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '1rem',
                      flexWrap: 'wrap'
                    }}>
                      <div style={{ 
                        padding: '1rem',
                        backgroundColor: 'white',
                        borderRadius: '8px',
                        border: '1px solid #e5e7eb',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
                        minWidth: 'fit-content'
                      }}>
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'center',
                          gap: '0.75rem',
                          marginBottom: '0.75rem'
                        }}>
                          <span style={{ 
                            fontSize: '0.95rem', 
                            fontWeight: '600', 
                            color: '#495057'
                          }}>
                            Comparison Period:
                          </span>
                        </div>
                        <div style={{ 
                          display: 'flex', 
                          gap: '1rem',
                          alignItems: 'center',
                          flexWrap: 'wrap'
                        }}>
                          {/* From */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ 
                              fontSize: '0.9rem', 
                              fontWeight: '500',
                              color: '#6c757d',
                              whiteSpace: 'nowrap'
                            }}>
                              From:
                            </label>
                            <select
                              value={comparisonDateRange.startMonth || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                startMonth: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '100px'
                              }}
                            >
                              <option value="">Month</option>
                              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(month => (
                                <option key={month} value={month}>{getMonthName(month)}</option>
                              ))}
                            </select>
                            <select
                              value={comparisonDateRange.startYear || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                startYear: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '80px'
                              }}
                            >
                              <option value="">Year</option>
                              {availableData.years.map(year => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </div>
                          
                          {/* To */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ 
                              fontSize: '0.9rem', 
                              fontWeight: '500',
                              color: '#6c757d',
                              whiteSpace: 'nowrap'
                            }}>
                              To:
                            </label>
                            <select
                              value={comparisonDateRange.endMonth || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                endMonth: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '100px'
                              }}
                            >
                              <option value="">Month</option>
                              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(month => (
                                <option key={month} value={month}>{getMonthName(month)}</option>
                              ))}
                            </select>
                            <select
                              value={comparisonDateRange.endYear || ''}
                              onChange={(e) => setComparisonDateRange(prev => ({ 
                                ...prev, 
                                endYear: e.target.value 
                              }))}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '6px', 
                                border: '1px solid #ced4da',
                                fontSize: '0.9rem',
                                backgroundColor: 'white',
                                cursor: 'pointer',
                                minWidth: '80px'
                              }}
                            >
                              <option value="">Year</option>
                              {availableData.years.map(year => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </div>
                          
                          {/* Clear Button */}
                          <button
                            onClick={() => setComparisonDateRange({ 
                              startMonth: null, 
                              startYear: null, 
                              endMonth: null, 
                              endYear: null 
                            })}
                            style={{
                              padding: '0.5rem 1rem',
                              backgroundColor: '#f8f9fa',
                              color: '#6c757d',
                              border: '1px solid #dee2e6',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '0.9rem',
                              fontWeight: '500',
                              transition: 'all 0.2s ease',
                              whiteSpace: 'nowrap',
                              height: 'fit-content'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = '#e9ecef';
                              e.currentTarget.style.borderColor = '#ced4da';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = '#f8f9fa';
                              e.currentTarget.style.borderColor = '#dee2e6';
                            }}
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      
                      {/* Show only months with data in both datasets button */}
                      <button
                        type="button"
                        onClick={() => setShowOnlyBothDatasets(!showOnlyBothDatasets)}
                        style={{ 
                          padding: '0.875rem 1.5rem',
                          backgroundColor: showOnlyBothDatasets ? '#eff6ff' : 'white',
                          borderRadius: '10px',
                          border: showOnlyBothDatasets ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                          transition: 'all 0.2s ease',
                          boxShadow: showOnlyBothDatasets ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                          cursor: 'pointer',
                          fontSize: '0.95rem',
                          color: showOnlyBothDatasets ? '#1e40af' : '#374151',
                          fontWeight: showOnlyBothDatasets ? '600' : '500',
                          userSelect: 'none',
                          outline: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          whiteSpace: 'nowrap',
                          height: 'fit-content'
                        }}
                        onMouseEnter={(e) => {
                          if (!showOnlyBothDatasets) {
                            e.currentTarget.style.backgroundColor = '#f9fafb';
                            e.currentTarget.style.borderColor = '#9ca3af';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!showOnlyBothDatasets) {
                            e.currentTarget.style.backgroundColor = 'white';
                            e.currentTarget.style.borderColor = '#d1d5db';
                          }
                        }}
                      >
                        Filter: Both datasets only
                      </button>
                      
                      {/* Comparison Mode button */}
                      <button
                        type="button"
                        onClick={() => {
                          const newValue = !problemsComparisonMode;
                          setProblemsComparisonMode(newValue);
                          if (!newValue) {
                            setSelectedIEMRProblem(null);
                            setSelectedAHProblem(null);
                          }
                        }}
                        style={{ 
                          padding: '0.875rem 1.5rem',
                          backgroundColor: problemsComparisonMode ? '#eff6ff' : 'white',
                          borderRadius: '10px',
                          border: problemsComparisonMode ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                          transition: 'all 0.2s ease',
                          boxShadow: problemsComparisonMode ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                          cursor: 'pointer',
                          fontSize: '0.95rem',
                          color: problemsComparisonMode ? '#1e40af' : '#374151',
                          fontWeight: problemsComparisonMode ? '600' : '500',
                          userSelect: 'none',
                          outline: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          whiteSpace: 'nowrap',
                          height: 'fit-content'
                        }}
                        onMouseEnter={(e) => {
                          if (!problemsComparisonMode) {
                            e.currentTarget.style.backgroundColor = '#f9fafb';
                            e.currentTarget.style.borderColor = '#9ca3af';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!problemsComparisonMode) {
                            e.currentTarget.style.backgroundColor = 'white';
                            e.currentTarget.style.borderColor = '#d1d5db';
                          }
                        }}
                      >
                        Comparison Mode: Side-by-side view
                      </button>
                    </div>

                    {filteredMonths.length > 0 ? (
                      <div>
                        {filteredMonths.map(monthKey => {
                          const monthData = monthsData[monthKey] || {};
                          const iemrProblems = monthData.iEMR || [];
                          const ahProblems = monthData.AH || [];
                          
                          // Only show months with at least one problem
                          if (iemrProblems.length === 0 && ahProblems.length === 0) {
                            return null;
                          }

                          return (
                            <div key={monthKey} style={{ 
                              marginBottom: '2rem', 
                              padding: '1.5rem', 
                              backgroundColor: 'white', 
                              borderRadius: '8px', 
                              boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                            }}>
                              <h3 style={{ 
                                marginTop: 0, 
                                marginBottom: '1rem', 
                                color: '#495057',
                                fontSize: '1.25rem',
                                fontWeight: '600'
                              }}>
                                {formatMonth(monthKey)}
                              </h3>
                              <div style={{ 
                                display: 'grid', 
                                gridTemplateColumns: '1fr 1fr', 
                                gap: '1.5rem',
                                alignItems: 'start',
                                width: '100%',
                                maxWidth: '1400px',
                                margin: '0 auto',
                                boxSizing: 'border-box'
                              }}>
                                {/* iEMR Column */}
                                <div style={{ width: '100%', boxSizing: 'border-box' }}>
                                  <div style={{
                                    backgroundColor: '#3b82f6',
                                    color: 'white',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px 8px 0 0',
                                    fontWeight: '600',
                                    marginBottom: '0'
                                  }}>
                                    iEMR ({iemrProblems.length} {iemrProblems.length === 1 ? 'problem' : 'problems'})
                                  </div>
                                  <div style={{
                                    backgroundColor: 'white',
                                    border: '1px solid #e5e7eb',
                                    borderTop: 'none',
                                    borderRadius: '0 0 8px 8px',
                                    padding: '0.75rem',
                                    minHeight: '200px',
                                    maxHeight: '600px',
                                    overflowY: 'auto'
                                  }}>
                                    {iemrProblems.length > 0 ? (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                        {iemrProblems.map((problem, idx) => {
                                          const isSelected = problemsComparisonMode ? selectedIEMRProblem === problem.id : false;
                                          return (
                                          <div 
                                            key={problem.id || idx} 
                                            onClick={() => {
                                              if (problemsComparisonMode) {
                                                setSelectedIEMRProblem(problem.id);
                                              }
                                            }}
                                            style={{ 
                                              padding: '0.75rem', 
                                              backgroundColor: isSelected ? '#eff6ff' : '#f8f9fa', 
                                              borderRadius: '6px',
                                              border: isSelected ? '2px solid #3b82f6' : '1px solid #e5e7eb',
                                              boxSizing: 'border-box',
                                              width: '100%',
                                              cursor: problemsComparisonMode ? 'pointer' : 'default',
                                              transition: 'all 0.2s ease'
                                            }}
                                            onMouseEnter={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#e9ecef';
                                                e.currentTarget.style.borderColor = '#3b82f6';
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#f8f9fa';
                                                e.currentTarget.style.borderColor = '#e5e7eb';
                                              }
                                            }}
                                          >
                                            <div style={{ 
                                              display: 'flex', 
                                              justifyContent: 'space-between', 
                                              alignItems: 'flex-start',
                                              marginBottom: '0.5rem',
                                              gap: '0.5rem'
                                            }}>
                                              <strong style={{ color: '#495057', fontSize: '0.95rem', flex: '1 1 auto', minWidth: 0, wordBreak: 'break-word' }}>
                                                {problem.problemName || 'Unknown Problem'}
                                              </strong>
                                              {problem.visitDate && (
                                                <span style={{
                                                  fontSize: '0.85rem',
                                                  color: '#6c757d',
                                                  fontWeight: '500',
                                                  whiteSpace: 'nowrap',
                                                  flexShrink: 0,
                                                  marginLeft: 'auto'
                                                }}>
                                                  {problem.visitDate}
                                                </span>
                                              )}
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                                              <span style={{
                                                backgroundColor: getSeverityColor(problem.severity),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.severity || 'N/A'}
                                              </span>
                                              <span style={{
                                                backgroundColor: getStatusColor(problem.status),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.status || 'N/A'}
                                              </span>
                                            </div>
                                            {problem.reasoning && (
                                              <div style={{
                                                fontSize: '0.85rem',
                                                color: '#6c757d',
                                                marginTop: '0.5rem',
                                                padding: '0.5rem',
                                                backgroundColor: '#ffffff',
                                                borderRadius: '4px',
                                                border: '1px solid #e5e7eb',
                                                lineHeight: '1.5'
                                              }}>
                                                <strong>Reasoning:</strong> {problem.reasoning}
                                              </div>
                                            )}
                                          </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <p style={{ color: '#6c757d', fontStyle: 'italic', textAlign: 'center', padding: '2rem' }}>
                                        No iEMR problems for this month
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {/* AH Column */}
                                <div style={{ width: '100%', boxSizing: 'border-box' }}>
                                  <div style={{
                                    backgroundColor: '#10b981',
                                    color: 'white',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '8px 8px 0 0',
                                    fontWeight: '600',
                                    marginBottom: '0'
                                  }}>
                                    AH ({ahProblems.length} {ahProblems.length === 1 ? 'problem' : 'problems'})
                                  </div>
                                  <div style={{
                                    backgroundColor: 'white',
                                    border: '1px solid #e5e7eb',
                                    borderTop: 'none',
                                    borderRadius: '0 0 8px 8px',
                                    padding: '0.75rem',
                                    minHeight: '200px',
                                    maxHeight: '600px',
                                    overflowY: 'auto'
                                  }}>
                                    {ahProblems.length > 0 ? (
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                        {ahProblems.map((problem, idx) => {
                                          const isSelected = problemsComparisonMode ? selectedAHProblem === problem.id : false;
                                          return (
                                          <div 
                                            key={problem.id || idx} 
                                            onClick={() => {
                                              if (problemsComparisonMode) {
                                                setSelectedAHProblem(problem.id);
                                              }
                                            }}
                                            style={{ 
                                              padding: '0.75rem', 
                                              backgroundColor: isSelected ? '#ecfdf5' : '#f8f9fa', 
                                              borderRadius: '6px',
                                              border: isSelected ? '2px solid #10b981' : '1px solid #e5e7eb',
                                              boxSizing: 'border-box',
                                              width: '100%',
                                              cursor: problemsComparisonMode ? 'pointer' : 'default',
                                              transition: 'all 0.2s ease'
                                            }}
                                            onMouseEnter={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#e9ecef';
                                                e.currentTarget.style.borderColor = '#10b981';
                                              }
                                            }}
                                            onMouseLeave={(e) => {
                                              if (problemsComparisonMode && !isSelected) {
                                                e.currentTarget.style.backgroundColor = '#f8f9fa';
                                                e.currentTarget.style.borderColor = '#e5e7eb';
                                              }
                                            }}
                                          >
                                            <div style={{ 
                                              display: 'flex', 
                                              justifyContent: 'space-between', 
                                              alignItems: 'flex-start',
                                              marginBottom: '0.5rem',
                                              gap: '0.5rem'
                                            }}>
                                              <strong style={{ color: '#495057', fontSize: '0.95rem', flex: '1 1 auto', minWidth: 0, wordBreak: 'break-word' }}>
                                                {problem.problemName || 'Unknown Problem'}
                                              </strong>
                                              {problem.visitDate && (
                                                <span style={{
                                                  fontSize: '0.85rem',
                                                  color: '#6c757d',
                                                  fontWeight: '500',
                                                  whiteSpace: 'nowrap',
                                                  flexShrink: 0,
                                                  marginLeft: 'auto'
                                                }}>
                                                  {problem.visitDate}
                                                </span>
                                              )}
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                                              <span style={{
                                                backgroundColor: getSeverityColor(problem.severity),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.severity || 'N/A'}
                                              </span>
                                              <span style={{
                                                backgroundColor: getStatusColor(problem.status),
                                                color: 'white',
                                                padding: '0.25rem 0.5rem',
                                                borderRadius: '4px',
                                                fontSize: '0.8rem',
                                                fontWeight: '600'
                                              }}>
                                                {problem.status || 'N/A'}
                                              </span>
                                            </div>
                                            {problem.reasoning && (
                                              <div style={{
                                                fontSize: '0.85rem',
                                                color: '#6c757d',
                                                marginTop: '0.5rem',
                                                padding: '0.5rem',
                                                backgroundColor: '#ffffff',
                                                borderRadius: '4px',
                                                border: '1px solid #e5e7eb',
                                                lineHeight: '1.5'
                                              }}>
                                                <strong>Reasoning:</strong> {problem.reasoning}
                                              </div>
                                            )}
                                          </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <p style={{ color: '#6c757d', fontStyle: 'italic', textAlign: 'center', padding: '2rem' }}>
                                        No AH problems for this month
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '3rem', color: '#6c757d' }}>
                        No problems data available.
                      </div>
                    )}

                    {/* Side-by-side Comparison Modal for Problems */}
                    {problemsComparisonMode && selectedIEMRProblem && selectedAHProblem && (() => {
                      // Find the selected problems from all months (not just filtered)
                      let iemrProblemData = null;
                      let ahProblemData = null;
                      
                      // Search through all available months
                      const allAvailableMonths = problemsDataState?.metadata?.availableMonths || [];
                      for (const monthKey of allAvailableMonths) {
                        const monthData = monthsData[monthKey] || {};
                        const iemrProblems = monthData.iEMR || [];
                        const ahProblems = monthData.AH || [];
                        
                        if (!iemrProblemData) {
                          iemrProblemData = iemrProblems.find(p => p.id === selectedIEMRProblem);
                        }
                        if (!ahProblemData) {
                          ahProblemData = ahProblems.find(p => p.id === selectedAHProblem);
                        }
                        
                        if (iemrProblemData && ahProblemData) break;
                      }
                      
                      if (!iemrProblemData || !ahProblemData) return null;
                      
                      return (
                        <div style={{
                          position: 'fixed',
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          backgroundColor: 'rgba(0,0,0,0.5)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 1000,
                          padding: '1rem'
                        }}
                        onClick={() => {
                          setSelectedIEMRProblem(null);
                          setSelectedAHProblem(null);
                        }}
                        >
                          <div style={{
                            backgroundColor: 'white',
                            borderRadius: '8px',
                            padding: '1.5rem',
                            maxWidth: '95vw',
                            maxHeight: '95vh',
                            overflow: 'hidden',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                            width: '100%',
                            display: 'flex',
                            flexDirection: 'column'
                          }}
                          onClick={(e) => e.stopPropagation()}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }}>
                              <h3 style={{ margin: 0, color: '#495057', fontSize: '1.25rem', fontWeight: '700' }}>
                                Problem Comparison
                              </h3>
                              <button
                                onClick={() => {
                                  setSelectedIEMRProblem(null);
                                  setSelectedAHProblem(null);
                                }}
                                style={{
                                  padding: '0.5rem 1rem',
                                  backgroundColor: '#ef4444',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '0.9rem',
                                  fontWeight: '600'
                                }}
                              >
                                Close
                              </button>
                            </div>
                            
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr',
                              gap: '1.5rem',
                              overflow: 'auto',
                              flex: 1
                            }}>
                              {/* Left: iEMR Problem */}
                              <div style={{
                                border: '2px solid #3b82f6',
                                borderRadius: '8px',
                                padding: '1.5rem',
                                backgroundColor: '#f8f9fa',
                                maxHeight: 'calc(95vh - 120px)',
                                overflow: 'auto'
                              }}>
                                <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #cbd5e1' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                    <span style={{ 
                                      backgroundColor: '#3b82f6', 
                                      color: 'white', 
                                      padding: '0.25rem 0.75rem', 
                                      borderRadius: '4px',
                                      fontSize: '0.85rem',
                                      fontWeight: '700'
                                    }}>
                                      iEMR
                                    </span>
                                    <span style={{ fontWeight: '600', color: '#495057' }}>{iemrProblemData.problemName || 'Unknown Problem'}</span>
                                  </div>
                                  {iemrProblemData.visitDate && (
                                    <div style={{ fontSize: '0.85rem', color: '#6c757d' }}>
                                      Visit Date: {iemrProblemData.visitDate}
                                    </div>
                                  )}
                                </div>
                                
                                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                                  <span style={{
                                    backgroundColor: getSeverityColor(iemrProblemData.severity),
                                    color: 'white',
                                    padding: '0.375rem 0.75rem',
                                    borderRadius: '4px',
                                    fontSize: '0.9rem',
                                    fontWeight: '600'
                                  }}>
                                    {iemrProblemData.severity || 'N/A'}
                                  </span>
                                  <span style={{
                                    backgroundColor: getStatusColor(iemrProblemData.status),
                                    color: 'white',
                                    padding: '0.375rem 0.75rem',
                                    borderRadius: '4px',
                                    fontSize: '0.9rem',
                                    fontWeight: '600'
                                  }}>
                                    {iemrProblemData.status || 'N/A'}
                                  </span>
                                </div>
                                
                                {iemrProblemData.reasoning && (
                                  <div style={{
                                    fontSize: '0.95rem',
                                    color: '#374151',
                                    lineHeight: '1.6',
                                    padding: '1rem',
                                    backgroundColor: '#ffffff',
                                    borderRadius: '6px',
                                    border: '1px solid #e5e7eb'
                                  }}>
                                    <strong style={{ color: '#495057', display: 'block', marginBottom: '0.5rem' }}>Reasoning:</strong>
                                    {iemrProblemData.reasoning}
                                  </div>
                                )}
                                
                                {iemrProblemData.filename && (
                                  <div style={{
                                    fontSize: '0.85rem',
                                    color: '#9ca3af',
                                    marginTop: '1rem',
                                    paddingTop: '1rem',
                                    borderTop: '1px solid #e5e7eb'
                                  }}>
                                    Source: {iemrProblemData.filename}
                                  </div>
                                )}
                              </div>
                              
                              {/* Right: AH Problem */}
                              <div style={{
                                border: '2px solid #10b981',
                                borderRadius: '8px',
                                padding: '1.5rem',
                                backgroundColor: '#f8f9fa',
                                maxHeight: 'calc(95vh - 120px)',
                                overflow: 'auto'
                              }}>
                                <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #cbd5e1' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                    <span style={{ 
                                      backgroundColor: '#10b981', 
                                      color: 'white', 
                                      padding: '0.25rem 0.75rem', 
                                      borderRadius: '4px',
                                      fontSize: '0.85rem',
                                      fontWeight: '700'
                                    }}>
                                      AH
                                    </span>
                                    <span style={{ fontWeight: '600', color: '#495057' }}>{ahProblemData.problemName || 'Unknown Problem'}</span>
                                  </div>
                                  {ahProblemData.visitDate && (
                                    <div style={{ fontSize: '0.85rem', color: '#6c757d' }}>
                                      Visit Date: {ahProblemData.visitDate}
                                    </div>
                                  )}
                                </div>
                                
                                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                                  <span style={{
                                    backgroundColor: getSeverityColor(ahProblemData.severity),
                                    color: 'white',
                                    padding: '0.375rem 0.75rem',
                                    borderRadius: '4px',
                                    fontSize: '0.9rem',
                                    fontWeight: '600'
                                  }}>
                                    {ahProblemData.severity || 'N/A'}
                                  </span>
                                  <span style={{
                                    backgroundColor: getStatusColor(ahProblemData.status),
                                    color: 'white',
                                    padding: '0.375rem 0.75rem',
                                    borderRadius: '4px',
                                    fontSize: '0.9rem',
                                    fontWeight: '600'
                                  }}>
                                    {ahProblemData.status || 'N/A'}
                                  </span>
                                </div>
                                
                                {ahProblemData.reasoning && (
                                  <div style={{
                                    fontSize: '0.95rem',
                                    color: '#374151',
                                    lineHeight: '1.6',
                                    padding: '1rem',
                                    backgroundColor: '#ffffff',
                                    borderRadius: '6px',
                                    border: '1px solid #e5e7eb'
                                  }}>
                                    <strong style={{ color: '#495057', display: 'block', marginBottom: '0.5rem' }}>Reasoning:</strong>
                                    {ahProblemData.reasoning}
                                  </div>
                                )}
                                
                                {ahProblemData.filename && (
                                  <div style={{
                                    fontSize: '0.85rem',
                                    color: '#9ca3af',
                                    marginTop: '1rem',
                                    paddingTop: '1rem',
                                    borderTop: '1px solid #e5e7eb'
                                  }}>
                                    Source: {ahProblemData.filename}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()
            ) : viewMode === 'visitnotes' ? (
              // Visit Notes View - Side by Side
              (() => {
                // Show a simple test message first
                if (!visitNotesDataState) {
                  return (
                    <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
                      <h2 style={{ marginBottom: '1rem', color: '#495057' }}>Visit Notes</h2>
                      <div style={{ 
                        backgroundColor: '#fff3cd', 
                        border: '1px solid #ffc107', 
                        borderRadius: '6px', 
                        padding: '1rem',
                        marginBottom: '1rem'
                      }}>
                        <p style={{ margin: 0, color: '#856404' }}>
                          <strong>Debug Info:</strong>
                        </p>
                        <ul style={{ margin: '0.5rem 0 0 0', paddingLeft: '1.5rem', color: '#856404' }}>
                          <li>visitNotesData imported: {visitNotesData ? 'Yes' : 'No'}</li>
                          <li>visitNotesDataState: {visitNotesDataState ? 'Set' : 'Not set'}</li>
                          <li>viewMode: {viewMode}</li>
                        </ul>
                      </div>
                      <p style={{ color: '#6c757d' }}>
                        Visit notes data not available. Please ensure visit-notes-data.json exists in the data folder.
                      </p>
                    </div>
                  );
                }

                const allAvailableMonths = visitNotesDataState.metadata?.availableMonths || [];
                
                // Filter months based on checkbox: only show months with both iEMR and AH notes
                const availableMonths = showComparableMonthsOnly
                  ? allAvailableMonths.filter(month => {
                      const monthData = visitNotesDataState.months[month];
                      const iemrCount = monthData?.iEMR?.length || 0;
                      const ahCount = monthData?.AH?.length || 0;
                      return iemrCount > 0 && ahCount > 0;
                    })
                  : allAvailableMonths;
                
                const currentMonthData = selectedMonth ? visitNotesDataState.months[selectedMonth] : null;
                const iemrNotes = currentMonthData?.iEMR || [];
                const ahNotes = currentMonthData?.AH || [];

                // Format month for display (e.g., "2024-12" -> "December 2024")
                const formatMonth = (monthStr) => {
                  if (!monthStr) return '';
                  const [year, month] = monthStr.split('-');
                  const date = new Date(parseInt(year), parseInt(month) - 1);
                  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                };

                // Render section content
                const renderSection = (sectionName, sectionData) => {
                  if (!sectionData) return null;

                  if (typeof sectionData === 'object' && !Array.isArray(sectionData)) {
                    // Key-value pairs
                    return (
                      <div key={sectionName} style={{ marginBottom: '1.5rem' }}>
                        <h4 style={{ 
                          margin: '0 0 0.75rem 0', 
                          color: '#0ea5e9', 
                          fontSize: '1rem',
                          fontWeight: '700',
                          textTransform: 'uppercase',
                          borderBottom: '2px solid #0ea5e9',
                          paddingBottom: '0.5rem'
                        }}>
                          {sectionName}
                        </h4>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <tbody>
                            {Object.entries(sectionData).map(([key, value]) => (
                              <tr key={key} style={{ borderBottom: '1px solid #e5e7eb' }}>
                                <td style={{ 
                                  padding: '0.5rem', 
                                  fontWeight: '600', 
                                  color: '#6b7280',
                                  width: '40%',
                                  verticalAlign: 'top'
                                }}>
                                  {key}:
                                </td>
                                <td style={{ 
                                  padding: '0.5rem', 
                                  color: '#1f2937',
                                  whiteSpace: 'pre-wrap'
                                }}>
                                  {value}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  } else {
                    // Plain text
                    return (
                      <div key={sectionName} style={{ marginBottom: '1.5rem' }}>
                        <h4 style={{ 
                          margin: '0 0 0.75rem 0', 
                          color: '#0ea5e9', 
                          fontSize: '1rem',
                          fontWeight: '700',
                          textTransform: 'uppercase',
                          borderBottom: '2px solid #0ea5e9',
                          paddingBottom: '0.5rem'
                        }}>
                          {sectionName}
                        </h4>
                        <div style={{ 
                          color: '#374151', 
                          lineHeight: '1.6',
                          whiteSpace: 'pre-wrap'
                        }}>
                          {sectionData}
                        </div>
                      </div>
                    );
                  }
                };

                return (
                  <div style={{ 
                    padding: '2rem 1.5rem', 
                    width: '100%', 
                    minHeight: '400px', 
                    maxWidth: '100%',
                    margin: 0,
                    boxSizing: 'border-box'
                  }}>
                    <div style={{ marginBottom: '2rem' }}>
                      <h2 style={{ marginBottom: '1rem', color: '#495057' }}>Visit Notes</h2>
                      <p style={{ color: '#6c757d', fontSize: '0.9rem', marginBottom: '1rem' }}>
                        Browse and compare visit notes from iEMR and AH systems, organized by month. Use filters to find comparable months or enable comparison mode to view notes side-by-side.
                      </p>
                      
                      {/* Filter Buttons */}
                      <div style={{ 
                        marginBottom: '1.5rem', 
                        display: 'flex', 
                        flexDirection: 'row',
                        gap: '1rem',
                        flexWrap: 'wrap',
                        alignItems: 'center'
                      }}>
                        <button
                          type="button"
                          onClick={() => {
                            const newValue = !showComparableMonthsOnly;
                            setShowComparableMonthsOnly(newValue);
                            if (newValue && visitNotesDataState) {
                              const allMonths = visitNotesDataState.metadata?.availableMonths || [];
                              const filteredMonths = allMonths.filter(month => {
                                const monthData = visitNotesDataState.months[month];
                                const iemrCount = monthData?.iEMR?.length || 0;
                                const ahCount = monthData?.AH?.length || 0;
                                return iemrCount > 0 && ahCount > 0;
                              });
                              if (filteredMonths.length > 0 && (!selectedMonth || !filteredMonths.includes(selectedMonth))) {
                                setSelectedMonth(filteredMonths[0]);
                              }
                            }
                          }}
                          style={{ 
                            padding: '0.875rem 1.5rem',
                            backgroundColor: showComparableMonthsOnly ? '#eff6ff' : 'white',
                            borderRadius: '10px',
                            border: showComparableMonthsOnly ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                            transition: 'all 0.2s ease',
                            boxShadow: showComparableMonthsOnly ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                            cursor: 'pointer',
                            fontSize: '0.95rem',
                            color: showComparableMonthsOnly ? '#1e40af' : '#374151',
                            fontWeight: showComparableMonthsOnly ? '600' : '500',
                            userSelect: 'none',
                            outline: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          onMouseEnter={(e) => {
                            if (!showComparableMonthsOnly) {
                              e.currentTarget.style.backgroundColor = '#f9fafb';
                              e.currentTarget.style.borderColor = '#9ca3af';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!showComparableMonthsOnly) {
                              e.currentTarget.style.backgroundColor = 'white';
                              e.currentTarget.style.borderColor = '#d1d5db';
                            }
                          }}
                        >
                          Filter: Comparable months only
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => {
                            const newValue = !comparisonMode;
                            setComparisonMode(newValue);
                            if (!newValue) {
                              setSelectedIEMRNote(null);
                              setSelectedAHNote(null);
                              setSelectedNote(null);
                              setSelectedNoteData(null);
                            }
                          }}
                          style={{ 
                            padding: '0.875rem 1.5rem',
                            backgroundColor: comparisonMode ? '#eff6ff' : 'white',
                            borderRadius: '10px',
                            border: comparisonMode ? '2px solid #3b82f6' : '1.5px solid #d1d5db',
                            transition: 'all 0.2s ease',
                            boxShadow: comparisonMode ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0, 0, 0, 0.1)',
                            cursor: 'pointer',
                            fontSize: '0.95rem',
                            color: comparisonMode ? '#1e40af' : '#374151',
                            fontWeight: comparisonMode ? '600' : '500',
                            userSelect: 'none',
                            outline: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          onMouseEnter={(e) => {
                            if (!comparisonMode) {
                              e.currentTarget.style.backgroundColor = '#f9fafb';
                              e.currentTarget.style.borderColor = '#9ca3af';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!comparisonMode) {
                              e.currentTarget.style.backgroundColor = 'white';
                              e.currentTarget.style.borderColor = '#d1d5db';
                            }
                          }}
                        >
                          Comparison Mode: Side-by-side view
                        </button>
                      </div>

                      {/* Month Selector - Horizontal Scrollable Tabs */}
                      <div style={{ marginBottom: '2.5rem', width: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
                        <div style={{
                          display: 'flex',
                          overflowX: 'auto',
                          gap: '0.75rem',
                          padding: '1rem 0',
                          paddingBottom: '1rem',
                          scrollbarWidth: 'thin',
                          scrollbarColor: '#cbd5e1 #f1f5f9',
                          WebkitOverflowScrolling: 'touch',
                          width: '100%',
                          boxSizing: 'border-box',
                          maxWidth: '100%'
                        }}
                        onWheel={(e) => {
                          // Allow horizontal scrolling with mouse wheel
                          if (e.deltaY !== 0) {
                            e.preventDefault();
                            e.currentTarget.scrollLeft += e.deltaY;
                          }
                        }}
                        >
                          {availableMonths.map(month => {
                            const monthData = visitNotesDataState.months[month];
                            const iemrCount = monthData?.iEMR?.length || 0;
                            const ahCount = monthData?.AH?.length || 0;
                            const totalCount = iemrCount + ahCount;
                            const isSelected = selectedMonth === month;
                            
                            return (
                              <button
                                key={month}
                                onClick={() => setSelectedMonth(month)}
                                style={{
                                  padding: '1rem 1.5rem',
                                  backgroundColor: isSelected ? '#f0f9ff' : 'white',
                                  color: isSelected ? '#1e40af' : '#6b7280',
                                  border: isSelected ? '1.5px solid #60a5fa' : '1px solid #e5e7eb',
                                  borderRadius: '10px',
                                  cursor: 'pointer',
                                  fontSize: '1rem',
                                  fontWeight: isSelected ? '600' : '500',
                                  transition: 'all 0.2s ease',
                                  whiteSpace: 'nowrap',
                                  minWidth: '140px',
                                  width: '140px',
                                  flexShrink: 0,
                                  boxSizing: 'border-box',
                                  boxShadow: isSelected ? '0 2px 8px rgba(59, 130, 246, 0.15)' : '0 1px 3px rgba(0,0,0,0.08)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  transform: isSelected ? 'scale(1.01)' : 'scale(1)'
                                }}
                                onMouseEnter={(e) => {
                                  if (!isSelected) {
                                    e.currentTarget.style.backgroundColor = '#f8f9fa';
                                    e.currentTarget.style.borderColor = '#3b82f6';
                                    e.currentTarget.style.transform = 'translateY(-2px)';
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  if (!isSelected) {
                                    e.currentTarget.style.backgroundColor = 'white';
                                    e.currentTarget.style.borderColor = '#e5e7eb';
                                    e.currentTarget.style.transform = 'translateY(0)';
                                  }
                                }}
                              >
                                <span>{formatMonth(month)}</span>
                                {totalCount > 0 && (
                                  <span style={{
                                    fontSize: '0.9rem',
                                    opacity: 0.95,
                                    display: 'flex',
                                    gap: '0.5rem',
                                    alignItems: 'center',
                                    marginTop: '0.25rem'
                                  }}>
                                    <span style={{
                                      backgroundColor: isSelected ? '#60a5fa' : '#93c5fd',
                                      color: 'white',
                                      padding: '0.3rem 0.65rem',
                                      borderRadius: '6px',
                                      fontSize: '0.8rem',
                                      fontWeight: '600',
                                      minWidth: '32px',
                                      textAlign: 'center'
                                    }}>
                                      {iemrCount}
                                    </span>
                                    <span style={{ 
                                      color: isSelected ? '#1e40af' : '#9ca3af',
                                      fontSize: '0.9rem',
                                      fontWeight: '500'
                                    }}>/</span>
                                    <span style={{
                                      backgroundColor: isSelected ? '#34d399' : '#6ee7b7',
                                      color: 'white',
                                      padding: '0.3rem 0.65rem',
                                      borderRadius: '6px',
                                      fontSize: '0.8rem',
                                      fontWeight: '600',
                                      minWidth: '32px',
                                      textAlign: 'center'
                                    }}>
                                      {ahCount}
                                    </span>
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {/* Scroll hint */}
                        {availableMonths.length > 8 && (
                          <p style={{
                            fontSize: '0.9rem',
                            color: '#6c757d',
                            marginTop: '1rem',
                            textAlign: 'center',
                            fontStyle: 'italic',
                            fontWeight: '500'
                          }}>
                            ← Scroll horizontally to see more months →
                          </p>
                        )}
                      </div>

                      {selectedMonth && currentMonthData ? (
                        <div style={{ 
                          display: 'grid', 
                          gridTemplateColumns: '1fr 1fr', 
                          gap: '1.5rem',
                          alignItems: 'start',
                          width: '100%',
                          maxWidth: '1400px',
                          margin: '0 auto',
                          boxSizing: 'border-box'
                        }}>
                          {/* Left Column: iEMR */}
                          <div style={{ width: '100%', boxSizing: 'border-box' }}>
                            <div style={{
                              backgroundColor: '#3b82f6',
                              color: 'white',
                              padding: '0.75rem 1rem',
                              borderRadius: '8px 8px 0 0',
                              fontWeight: '600',
                              marginBottom: '0'
                            }}                            >
                              iEMR ({iemrNotes.length} {iemrNotes.length === 1 ? 'note' : 'notes'})
                            </div>
                            <div style={{
                              backgroundColor: 'white',
                              border: '1px solid #e5e7eb',
                              borderTop: 'none',
                              borderRadius: '0 0 8px 8px',
                              padding: '1.5rem',
                              minHeight: '500px',
                              maxHeight: '85vh',
                              overflowY: 'auto',
                              width: '100%',
                              boxSizing: 'border-box'
                            }}>
                              {iemrNotes.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
                                  {iemrNotes.map((note) => {
                                    const isSelected = comparisonMode ? selectedIEMRNote === note.id : selectedNote === note.id;
                                    return (
                                    <div
                                      key={note.id}
                                      onClick={() => {
                                        if (comparisonMode) {
                                          setSelectedIEMRNote(note.id);
                                          // If both notes are selected, they will be shown in comparison view
                                        } else {
                                          setSelectedNote(note.id);
                                          setSelectedNoteData(note);
                                        }
                                      }}
                                      style={{
                                        padding: '1rem',
                                        backgroundColor: isSelected ? '#eff6ff' : '#f8f9fa',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease',
                                        border: isSelected ? '2px solid #3b82f6' : '1px solid #dee2e6',
                                        boxSizing: 'border-box',
                                        width: '100%',
                                        maxWidth: '100%',
                                        overflow: 'hidden',
                                        wordWrap: 'break-word',
                                        overflowWrap: 'break-word'
                                      }}
                                      onMouseEnter={(e) => {
                                        if (!isSelected) {
                                          e.currentTarget.style.backgroundColor = '#e9ecef';
                                          e.currentTarget.style.borderColor = '#3b82f6';
                                        }
                                      }}
                                      onMouseLeave={(e) => {
                                        if (!isSelected) {
                                          e.currentTarget.style.backgroundColor = '#f8f9fa';
                                          e.currentTarget.style.borderColor = '#dee2e6';
                                        }
                                      }}
                                    >
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', width: '100%', boxSizing: 'border-box', flexWrap: 'wrap', gap: '0.5rem' }}>
                                        <span style={{ fontWeight: '600', color: '#495057', wordWrap: 'break-word', overflowWrap: 'break-word' }}>
                                          <span style={{ fontSize: '0.85rem', color: '#6c757d', fontWeight: '500', marginRight: '0.5rem' }}>Date:</span>
                                          {note.date}
                                        </span>
                                        {note.visitType && (
                                          <span style={{ 
                                            fontSize: '0.75rem', 
                                            color: '#6c757d',
                                            backgroundColor: '#e5e7eb',
                                            padding: '0.25rem 0.5rem',
                                            borderRadius: '4px',
                                            whiteSpace: 'nowrap',
                                            flexShrink: 0
                                          }}>
                                            {note.visitType}
                                          </span>
                                        )}
                                      </div>
                                      {note.visitCode && (
                                        <div style={{ fontSize: '0.85rem', color: '#6c757d', marginBottom: '0.5rem', wordWrap: 'break-word', overflowWrap: 'break-word', width: '100%' }}>
                                          Code: {note.visitCode}
                                        </div>
                                      )}
                                      <div style={{ 
                                        fontSize: '0.9rem', 
                                        color: '#6c757d',
                                        marginTop: '0.5rem',
                                        maxHeight: '60px',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        wordWrap: 'break-word',
                                        overflowWrap: 'break-word',
                                        width: '100%',
                                        boxSizing: 'border-box'
                                      }}>
                                        {note.preview}
                                      </div>
                                    </div>
                                  );
                                  })}
                                </div>
                              ) : (
                                <div style={{ textAlign: 'center', padding: '2rem', color: '#6c757d', fontStyle: 'italic' }}>
                                  No iEMR visit notes for this month
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Right Column: AH */}
                          <div style={{ width: '100%', boxSizing: 'border-box' }}>
                            <div style={{
                              backgroundColor: '#10b981',
                              color: 'white',
                              padding: '0.75rem 1rem',
                              borderRadius: '8px 8px 0 0',
                              fontWeight: '600',
                              marginBottom: '0'
                            }}                            >
                              AH ({ahNotes.length} {ahNotes.length === 1 ? 'note' : 'notes'})
                            </div>
                            <div style={{
                              backgroundColor: 'white',
                              border: '1px solid #e5e7eb',
                              borderTop: 'none',
                              borderRadius: '0 0 8px 8px',
                              padding: '1.5rem',
                              minHeight: '500px',
                              maxHeight: '85vh',
                              overflowY: 'auto',
                              width: '100%',
                              boxSizing: 'border-box'
                            }}>
                              {ahNotes.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
                                  {ahNotes.map((note) => {
                                    const isSelected = comparisonMode ? selectedAHNote === note.id : selectedNote === note.id;
                                    return (
                                    <div
                                      key={note.id}
                                      onClick={() => {
                                        if (comparisonMode) {
                                          setSelectedAHNote(note.id);
                                          // If both notes are selected, they will be shown in comparison view
                                        } else {
                                          setSelectedNote(note.id);
                                          setSelectedNoteData(note);
                                        }
                                      }}
                                      style={{
                                        padding: '1rem',
                                        backgroundColor: isSelected ? '#ecfdf5' : '#f8f9fa',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease',
                                        border: isSelected ? '2px solid #10b981' : '1px solid #dee2e6',
                                        boxSizing: 'border-box',
                                        width: '100%',
                                        maxWidth: '100%',
                                        overflow: 'hidden',
                                        wordWrap: 'break-word',
                                        overflowWrap: 'break-word'
                                      }}
                                      onMouseEnter={(e) => {
                                        if (!isSelected) {
                                          e.currentTarget.style.backgroundColor = '#e9ecef';
                                          e.currentTarget.style.borderColor = '#10b981';
                                        }
                                      }}
                                      onMouseLeave={(e) => {
                                        if (!isSelected) {
                                          e.currentTarget.style.backgroundColor = '#f8f9fa';
                                          e.currentTarget.style.borderColor = '#dee2e6';
                                        }
                                      }}
                                    >
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', width: '100%', boxSizing: 'border-box', flexWrap: 'wrap', gap: '0.5rem' }}>
                                        <span style={{ fontWeight: '600', color: '#495057', wordWrap: 'break-word', overflowWrap: 'break-word' }}>
                                          <span style={{ fontSize: '0.85rem', color: '#6c757d', fontWeight: '500', marginRight: '0.5rem' }}>Date:</span>
                                          {note.date}
                                        </span>
                                        {note.organization && (
                                          <span style={{ 
                                            fontSize: '0.75rem', 
                                            color: '#6c757d',
                                            backgroundColor: '#e5e7eb',
                                            padding: '0.25rem 0.5rem',
                                            borderRadius: '4px',
                                            whiteSpace: 'nowrap',
                                            flexShrink: 0
                                          }}>
                                            {note.organization}
                                          </span>
                                        )}
                                      </div>
                                      {note.location && (
                                        <div style={{ fontSize: '0.85rem', color: '#6c757d', marginBottom: '0.5rem', wordWrap: 'break-word', overflowWrap: 'break-word', width: '100%' }}>
                                          📍 {note.location}
                                        </div>
                                      )}
                                      <div style={{ 
                                        fontSize: '0.9rem', 
                                        color: '#6c757d',
                                        marginTop: '0.5rem',
                                        maxHeight: '60px',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        wordWrap: 'break-word',
                                        overflowWrap: 'break-word',
                                        width: '100%',
                                        boxSizing: 'border-box'
                                      }}>
                                        {note.preview}
                                      </div>
                                    </div>
                                  );
                                  })}
                                </div>
                              ) : (
                                <div style={{ textAlign: 'center', padding: '2rem', color: '#6c757d', fontStyle: 'italic' }}>
                                  No AH visit notes for this month
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div style={{ textAlign: 'center', padding: '3rem', color: '#6c757d' }}>
                          Please select a month to view visit notes
                        </div>
                      )}

                      {/* Side-by-side Comparison Modal */}
                      {comparisonMode && selectedIEMRNote && selectedAHNote && (() => {
                        const iemrNoteData = iemrNotes.find(n => n.id === selectedIEMRNote);
                        const ahNoteData = ahNotes.find(n => n.id === selectedAHNote);
                        if (!iemrNoteData || !ahNoteData) return null;
                        
                        return (
                          <div style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'rgba(0,0,0,0.5)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 1000,
                            padding: '1rem'
                          }}
                          onClick={() => {
                            setSelectedIEMRNote(null);
                            setSelectedAHNote(null);
                          }}
                          >
                            <div style={{
                              backgroundColor: 'white',
                              borderRadius: '8px',
                              padding: '1.5rem',
                              maxWidth: '95vw',
                              maxHeight: '95vh',
                              overflow: 'hidden',
                              boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                              width: '100%',
                              display: 'flex',
                              flexDirection: 'column'
                            }}
                            onClick={(e) => e.stopPropagation()}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }}>
                                <h3 style={{ margin: 0, color: '#495057', fontSize: '1.25rem', fontWeight: '700' }}>
                                  Side-by-Side Comparison
                                </h3>
                                <button
                                  onClick={() => {
                                    setSelectedIEMRNote(null);
                                    setSelectedAHNote(null);
                                  }}
                                  style={{
                                    padding: '0.5rem 1rem',
                                    backgroundColor: '#ef4444',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    fontSize: '0.9rem',
                                    fontWeight: '600'
                                  }}
                                >
                                  Close
                                </button>
                              </div>
                              
                              <div style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: '1.5rem',
                                overflow: 'auto',
                                flex: 1
                              }}>
                                {/* Left: iEMR Note */}
                                <div style={{
                                  border: '2px solid #3b82f6',
                                  borderRadius: '8px',
                                  padding: '1.5rem',
                                  backgroundColor: '#f8f9fa',
                                  maxHeight: 'calc(95vh - 120px)',
                                  overflow: 'auto'
                                }}>
                                  <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #cbd5e1' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                      <span style={{ 
                                        backgroundColor: '#3b82f6', 
                                        color: 'white', 
                                        padding: '0.25rem 0.75rem', 
                                        borderRadius: '4px',
                                        fontSize: '0.85rem',
                                        fontWeight: '700'
                                      }}>
                                        iEMR
                                      </span>
                                      <span style={{ fontWeight: '600', color: '#495057' }}>{iemrNoteData.date}</span>
                                    </div>
                                    {iemrNoteData.visitCode && (
                                      <div style={{ fontSize: '0.85rem', color: '#6c757d' }}>
                                        Code: {iemrNoteData.visitCode}
                                      </div>
                                    )}
                                    {iemrNoteData.visitType && (
                                      <div style={{ fontSize: '0.85rem', color: '#6c757d', marginTop: '0.25rem' }}>
                                        Type: {iemrNoteData.visitType}
                                      </div>
                                    )}
                                  </div>
                                  
                                  {iemrNoteData.sections && Object.keys(iemrNoteData.sections).length > 0 ? (
                                    <div>
                                      {Object.entries(iemrNoteData.sections).map(([sectionName, sectionData]) => 
                                        renderSection(sectionName, sectionData)
                                      )}
                                    </div>
                                  ) : (
                                    <div style={{
                                      whiteSpace: 'pre-wrap',
                                      lineHeight: '1.6',
                                      color: '#374151',
                                      fontFamily: 'monospace',
                                      fontSize: '0.9rem'
                                    }}>
                                      {iemrNoteData.rawContent}
                                    </div>
                                  )}
                                </div>
                                
                                {/* Right: AH Note */}
                                <div style={{
                                  border: '2px solid #10b981',
                                  borderRadius: '8px',
                                  padding: '1.5rem',
                                  backgroundColor: '#f8f9fa',
                                  maxHeight: 'calc(95vh - 120px)',
                                  overflow: 'auto'
                                }}>
                                  <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #cbd5e1' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                      <span style={{ 
                                        backgroundColor: '#10b981', 
                                        color: 'white', 
                                        padding: '0.25rem 0.75rem', 
                                        borderRadius: '4px',
                                        fontSize: '0.85rem',
                                        fontWeight: '700'
                                      }}>
                                        AH
                                      </span>
                                      <span style={{ fontWeight: '600', color: '#495057' }}>{ahNoteData.date}</span>
                                    </div>
                                    {ahNoteData.organization && (
                                      <div style={{ fontSize: '0.85rem', color: '#6c757d' }}>
                                        Organization: {ahNoteData.organization}
                                      </div>
                                    )}
                                    {ahNoteData.location && (
                                      <div style={{ fontSize: '0.85rem', color: '#6c757d', marginTop: '0.25rem' }}>
                                        Location: {ahNoteData.location}
                                      </div>
                                    )}
                                  </div>
                                  
                                  {ahNoteData.sections && Object.keys(ahNoteData.sections).length > 0 ? (
                                    <div>
                                      {Object.entries(ahNoteData.sections).map(([sectionName, sectionData]) => 
                                        renderSection(sectionName, sectionData)
                                      )}
                                    </div>
                                  ) : (
                                    <div style={{
                                      whiteSpace: 'pre-wrap',
                                      lineHeight: '1.6',
                                      color: '#374151',
                                      fontFamily: 'monospace',
                                      fontSize: '0.9rem'
                                    }}>
                                      {ahNoteData.rawContent}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Modal for viewing full note with sections (normal mode) */}
                      {!comparisonMode && selectedNote && selectedNoteData && (
                        <div style={{
                          position: 'fixed',
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          backgroundColor: 'rgba(0,0,0,0.5)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 1000,
                          padding: '2rem'
                        }}
                        onClick={() => {
                          setSelectedNote(null);
                          setSelectedNoteData(null);
                        }}
                        >
                          <div style={{
                            backgroundColor: 'white',
                            borderRadius: '8px',
                            padding: '2rem',
                            maxWidth: '1000px',
                            maxHeight: '90vh',
                            overflow: 'auto',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                            width: '100%'
                          }}
                          onClick={(e) => e.stopPropagation()}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                              <div>
                                <h3 style={{ margin: '0 0 0.5rem 0', color: '#495057' }}>
                                  Visit Note - {selectedNoteData.date}
                                </h3>
                                <div style={{ fontSize: '0.9rem', color: '#6c757d' }}>
                                  Source: {selectedNoteData.source} | {selectedNoteData.filename}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  setSelectedNote(null);
                                  setSelectedNoteData(null);
                                }}
                                style={{
                                  padding: '0.5rem 1rem',
                                  backgroundColor: '#ef4444',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  fontSize: '0.9rem',
                                  fontWeight: '600'
                                }}
                              >
                                Close
                              </button>
                            </div>

                            {/* Render sections */}
                            {selectedNoteData.sections && Object.keys(selectedNoteData.sections).length > 0 ? (
                              <div>
                                {Object.entries(selectedNoteData.sections).map(([sectionName, sectionData]) => 
                                  renderSection(sectionName, sectionData)
                                )}
                              </div>
                            ) : (
                              <div style={{
                                whiteSpace: 'pre-wrap',
                                lineHeight: '1.6',
                                color: '#374151',
                                fontFamily: 'monospace',
                                fontSize: '0.9rem'
                              }}>
                                {selectedNoteData.rawContent}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              // Normal timeline view
              filteredData.map((event, index) => {
                const primarySeverity = event.problems[0]?.severity || 'unknown';
                const primaryColor = getSeverityColor(primarySeverity);
                const isPinned = isPinnedEvent(event);
                
                return (
                  <div key={`${event.row_index}-${index}`} className="timeline-event">
                    {/* COMMENTED OUT: Timeline dot - using colored card border instead
                    <div 
                      className="timeline-dot"
                      style={{ backgroundColor: primaryColor }}
                    />
                    */}
                    
                    <div className="timeline-content" style={{ borderLeftColor: primaryColor }}>
                      <div className={`timeline-date ${isPinned ? 'pinned' : ''}`}>
                        {selectedDataset !== 'dataset3' && '📅 '}{event.admit_date}
                        {isPinned && <span className="pinned-indicator">Critical</span>}
                      </div>

                      <div className="problems-container">
                        {event.problems.map((problem, problemIndex) => {
                          const severityColor = getSeverityColor(problem.severity);
                          const severityClass = `severity-${problem.severity.toLowerCase()}`;
                          
                          return (
                            <div 
                              key={problemIndex} 
                              className={`problem-card ${severityClass}`}
                              style={{
                                backgroundColor: isActiveProblem(problem.status) ? 'white' : '#e5e7eb',
                                opacity: isActiveProblem(problem.status) ? 1 : 0.85
                              }}
                            >
                              <div className="problem-header">
                                <span 
                                  className="severity-badge"
                                  style={{ 
                                    backgroundColor: severityColor, 
                                    color: problem.severity.toLowerCase() === 'yellow' ? '#000000' : '#ffffff'
                                  }}
                                >
                                  {problem.severity}
                                </span>
                                <span className="problem-name">{problem.problemName}</span>
                                <span className="status-badge">{problem.status}</span>
                              </div>
                              
                              {filters.showReasoning && (
                                <div className="reasoning-tooltip">
                                  <div 
                                    className="tooltip-content"
                                    onClick={() => handleReasoningClick(event, problem)}
                                    style={{ cursor: (event.visit_data || problem.reasoningSource) ? 'pointer' : 'default' }}
                                    title={(event.visit_data || problem.reasoningSource) ? 'Click to view source visit text' : ''}
                                  >
                                    💡 {problem.reasoning || problem.reasoning_summary}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* COMMENTED OUT: Comments/Warnings display - no comment data in JSON
                      {filters.showComments && event.comment && (
                        <div className="comment-warning">
                          ⚠️ <strong>Note:</strong> {event.comment}
                        </div>
                      )}
                      */}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {filteredData.length > 0 && filteredData.length < data.length && (
            <div className="filter-info">
              Showing {filteredData.length} of {data.length} events
            </div>
          )}
        </main>
      </div>

      {/* Visit Text Modal */}
      {showVisitTextModal && (selectedReasoningSource || selectedVisitText) && (
        <div className="modal-overlay" onClick={closeVisitTextModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Source Information</h2>
              {selectedProblemName && (
                <div className="modal-subtitle">Problem: {selectedProblemName}</div>
              )}
              <button className="modal-close" onClick={closeVisitTextModal}>×</button>
            </div>
            <div className="modal-body">
              {!showFullVisitData && selectedReasoningSource && selectedReasoningSource.sourceSnippet ? (
                // Show source info (sourceSnippet, sourceType, sourceDate) - only if sourceSnippet exists
                <div className="source-info-content">
                  <div className="source-info-item">
                    <div className="source-info-label">Source Type:</div>
                    <div className="source-info-value">{selectedReasoningSource.sourceType || 'N/A'}</div>
                  </div>
                  {/* Source ID field commented out - 93.6% are redundant (just dates) or empty */}
                  {/* <div className="source-info-item">
                    <div className="source-info-label">Source ID:</div>
                    <div className="source-info-value">{selectedReasoningSource.sourceId || 'N/A'}</div>
                  </div> */}
                  <div className="source-info-item">
                    <div className="source-info-label">Source Date:</div>
                    <div className="source-info-value">{selectedReasoningSource.sourceDate || 'N/A'}</div>
                  </div>
                  <div className="source-info-item">
                    <div className="source-info-label">Source Snippet:</div>
                    <div className="source-info-snippet">{selectedReasoningSource.sourceSnippet || 'No snippet available'}</div>
                  </div>
                  {selectedVisitText && (
                    <button 
                      className="show-full-data-button"
                      onClick={() => setShowFullVisitData(true)}
                    >
                      📄 Show Full Visit Data
                    </button>
                  )}
                </div>
              ) : showPDFView && selectedEvent && selectedEvent.file_name ? (
                // Show PDF in iframe
                <div className="pdf-view-content">
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                    <button 
                      className="show-source-info-button"
                      onClick={() => setShowPDFView(false)}
                    >
                      ← Back to Visit Text
                    </button>
                    <div style={{ 
                      flex: 1, 
                      textAlign: 'right', 
                      color: '#6c757d', 
                      fontSize: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end'
                    }}>
                      📄 {selectedEvent.file_name}
                    </div>
                  </div>
                  <iframe
                    src={getPDFPath()}
                    style={{
                      width: '100%',
                      height: '70vh',
                      minHeight: '500px',
                      border: '1px solid #dee2e6',
                      borderRadius: '4px'
                    }}
                    title={`PDF: ${selectedEvent.file_name}`}
                  />
                </div>
              ) : selectedVisitText ? (
                // Show full visit data
                <div className="visit-text-content">
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                    {selectedReasoningSource && selectedReasoningSource.sourceSnippet && (
                      <button 
                        className="show-source-info-button"
                        onClick={() => setShowFullVisitData(false)}
                      >
                        ← Back to Source Info
                      </button>
                    )}
                    {selectedEvent && selectedEvent.file_name && (
                      <button
                        onClick={handleOpenPDF}
                        style={{
                          padding: '0.5rem 1rem',
                          backgroundColor: '#dc3545',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '0.9rem',
                          fontWeight: '500',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem'
                        }}
                        title={`View PDF: ${selectedEvent.file_name}`}
                      >
                        📄 View PDF
                      </button>
                    )}
                  </div>
                  {(() => {
                    // Highlight sourceSnippet in the visit text
                    const snippet = selectedReasoningSource?.sourceSnippet || '';
                    if (!snippet) {
                      // No snippet to highlight, just show text normally with section header highlighting
                      return selectedVisitText.split('\n').map((paragraph, idx) => {
                        if (!paragraph.trim()) return null;
                        const paraText = paragraph.trim();
                        const isHeader = isSectionHeader(paraText);
                        // Remove markdown prefix (##) if present for display
                        const displayText = paraText.replace(/^#+\s*/, '');
                        return (
                          <p 
                            key={idx} 
                            className={isHeader ? "visit-text-section-header" : "visit-text-paragraph"}
                          >
                            {displayText}
                          </p>
                        );
                      });
                    }
                    
                    // Normalize whitespace for matching (collapse multiple spaces/newlines to single space)
                    const normalizeText = (text) => text.replace(/\s+/g, ' ').trim();
                    const normalizedSnippet = normalizeText(snippet);
                    
                    // Try to extract the core part of the snippet (remove common suffixes that might not be in visit text)
                    // Remove common endings like "showed abnormalities", "performed", etc.
                    const cleanSnippet = normalizedSnippet
                      .replace(/\s+(showed|shows|showing|demonstrates?|reveals?|indicates?|suggests?|confirms?|consistent with|performed|noted|documented).*$/i, '')
                      .replace(/\s+(no|with|without|and|or)\s+.*$/i, '') // Remove trailing phrases
                      .trim();
                    
                    // Split into paragraphs and search for snippet
                    const paragraphs = selectedVisitText.split('\n');
                    const highlightedParagraphs = [];
                    let foundSnippet = false;
                    
                    paragraphs.forEach((paragraph, idx) => {
                      if (!paragraph.trim()) {
                        return; // Skip empty paragraphs
                      }
                      
                      const paraText = paragraph.trim();
                      const normalizedPara = normalizeText(paraText);
                      const isHeader = isSectionHeader(paraText);
                      
                      // Check if normalized snippet appears in normalized paragraph
                      // Also try matching with cleaned snippet (without extra descriptive text)
                      const snippetMatches = normalizedPara.includes(normalizedSnippet);
                      const cleanedMatches = cleanSnippet.length > 10 && cleanSnippet !== normalizedSnippet && normalizedPara.includes(cleanSnippet);
                      
                      if (!foundSnippet && (snippetMatches || cleanedMatches)) {
                        // Find the actual snippet text in the original paragraph
                        // Try to find a substring that matches when normalized
                        let bestMatch = null;
                        let bestMatchStart = -1;
                        
                        // Search for the snippet by trying different starting positions
                        // Try both the full snippet and the cleaned version (prioritize full snippet)
                        const searchTexts = snippetMatches ? [normalizedSnippet, cleanSnippet] : [cleanSnippet];
                        
                        for (const searchText of searchTexts) {
                          if (searchText.length < 5) continue; // Skip very short search texts
                          
                          for (let i = 0; i < paraText.length; i++) {
                            for (let len = Math.max(searchText.length * 0.5, 10); len <= searchText.length * 2 && i + len <= paraText.length; len++) {
                              const candidate = paraText.substring(i, i + len);
                              const normalizedCandidate = normalizeText(candidate);
                              
                              // More flexible matching: check if search text is contained in candidate or vice versa
                              if (normalizedCandidate === searchText || 
                                  normalizedCandidate.includes(searchText) ||
                                  searchText.includes(normalizedCandidate) ||
                                  // Also try matching without punctuation
                                  normalizedCandidate.replace(/[.,:;!?]/g, '') === searchText.replace(/[.,:;!?]/g, '')) {
                                // Found a match - prefer longer, more specific matches
                                if (!bestMatch || 
                                    (candidate.length > bestMatch.length && candidate.length <= searchText.length * 1.5) ||
                                    Math.abs(candidate.length - searchText.length) < Math.abs(bestMatch.length - searchText.length)) {
                                  bestMatch = candidate;
                                  bestMatchStart = i;
                                }
                              }
                            }
                          }
                        }
                        
                        if (bestMatch && bestMatchStart !== -1) {
                          // Found match, highlight it
                          const beforeSnippet = paraText.substring(0, bestMatchStart);
                          const afterSnippet = paraText.substring(bestMatchStart + bestMatch.length);
                          foundSnippet = true;
                          // Remove markdown prefix (##) if present for display
                          const displayBefore = beforeSnippet.replace(/^#+\s*/, '');
                          
                          highlightedParagraphs.push(
                            <p 
                              key={idx} 
                              className={isHeader ? "visit-text-section-header" : "visit-text-paragraph"}
                              ref={snippetRef}
                            >
                              {displayBefore}
                              <span className="highlighted-snippet">{bestMatch}</span>
                              {afterSnippet}
                            </p>
                          );
                        } else {
                          // Couldn't find exact match, highlight the whole paragraph
                          foundSnippet = true;
                          // Remove markdown prefix (##) if present for display
                          const displayText = paraText.replace(/^#+\s*/, '');
                          highlightedParagraphs.push(
                            <p 
                              key={idx} 
                              className={isHeader ? "visit-text-section-header highlighted-paragraph" : "visit-text-paragraph highlighted-paragraph"}
                              ref={snippetRef}
                            >
                              {displayText}
                            </p>
                          );
                        }
                      } else {
                        // No snippet in this paragraph, show normally with section header detection
                        // Remove markdown prefix (##) if present for display
                        const displayText = paraText.replace(/^#+\s*/, '');
                        highlightedParagraphs.push(
                          <p 
                            key={idx} 
                            className={isHeader ? "visit-text-section-header" : "visit-text-paragraph"}
                          >
                            {displayText}
                          </p>
                        );
                      }
                    });
                    
                    return highlightedParagraphs;
                  })()}
                </div>
              ) : (
                <div className="no-data-message">No source information available</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
