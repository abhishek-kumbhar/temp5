const fs = require('fs');
const path = require('path');

// Read the extracted timeline data
const extractedData = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'data', 'processed', 'extracted-timeline.json'), 'utf8')
);

// Transform data for the React app
const timelineData = extractedData.timeline_data.map(event => ({
  row_index: event.row_index,
  admit_date: event.admit_date,
  visit_index: event.visit_index,
  problem_name_header: event.problem_name_header,
  problem_status: event.problem_status,
  severity: event.severity,
  visit_data: event.visit_data,
  llm_outputs: event.llm_outputs // Include all 3 LLM outputs
}));

// Extract statistics ONLY from MedGemma outputs
const medgemmaStats = {
  severities: new Set(),
  statuses: new Set(),
  problems: new Set()
};

extractedData.timeline_data.forEach(event => {
  const medgemmaOutputs = event.llm_outputs?.MedGemma || [];
  medgemmaOutputs.forEach(problem => {
    if (problem.severity) medgemmaStats.severities.add(problem.severity);
    if (problem.status) medgemmaStats.statuses.add(problem.status);
    if (problem.problemName) medgemmaStats.problems.add(problem.problemName);
  });
});

const stats = {
  total_events: extractedData.statistics.total_visits,
  total_problems: medgemmaStats.problems.size,
  severities: Array.from(medgemmaStats.severities).sort(),
  statuses: Array.from(medgemmaStats.statuses).sort(),
  problems: Array.from(medgemmaStats.problems).sort(),
  llm_models: extractedData.metadata.llm_models
};

// Write data to src directory
const srcDir = path.join(__dirname, 'src', 'data');
if (!fs.existsSync(srcDir)) {
  fs.mkdirSync(srcDir, { recursive: true });
}

fs.writeFileSync(
  path.join(srcDir, 'timeline.json'),
  JSON.stringify({ success: true, data: timelineData }, null, 2)
);

fs.writeFileSync(
  path.join(srcDir, 'stats.json'),
  JSON.stringify({ success: true, stats }, null, 2)
);

console.log('Generated static data files');
console.log(`Total events: ${stats.total_events}`);
console.log(`Total problems: ${stats.total_problems}`);
console.log(`LLM Models: ${stats.llm_models.join(', ')}`);
console.log('Severities:', stats.severities);
