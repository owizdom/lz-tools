import {
  ValidationReport,
  PathwayValidationResult,
  ValidationIssue,
  ValidationSeverity,
} from '../types/index.js';

/**
 * ANSI color codes for terminal output
 */
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

/**
 * Disable colors (for non-TTY output)
 */
let useColors = true;

export function setColors(enabled: boolean): void {
  useColors = enabled;
}

function c(color: keyof typeof colors, text: string): string {
  if (!useColors) return text;
  return `${colors[color]}${text}${colors.reset}`;
}

/**
 * Get icon for severity
 */
function getSeverityIcon(severity: ValidationSeverity): string {
  switch (severity) {
    case 'error':
      return c('red', '✖');
    case 'warning':
      return c('yellow', '⚠');
    case 'info':
      return c('blue', 'ℹ');
    default:
      return ' ';
  }
}

/**
 * Get colored severity label
 */
function getSeverityLabel(severity: ValidationSeverity): string {
  switch (severity) {
    case 'error':
      return c('red', 'ERROR');
    case 'warning':
      return c('yellow', 'WARN');
    case 'info':
      return c('blue', 'INFO');
    default:
      return severity;
  }
}

/**
 * Format a single validation issue
 */
function formatIssue(issue: ValidationIssue, indent: string = '  '): string[] {
  const lines: string[] = [];
  
  lines.push(`${indent}${getSeverityIcon(issue.severity)} ${issue.message}`);
  
  if (issue.suggestion) {
    lines.push(`${indent}  ${c('dim', '→')} ${c('cyan', issue.suggestion)}`);
  }
  
  if (issue.fixTransaction) {
    lines.push(`${indent}  ${c('dim', '→')} Fix: ${issue.fixTransaction.description}`);
  }

  return lines;
}

/**
 * Format a pathway result
 */
function formatPathwayResult(result: PathwayValidationResult): string[] {
  const lines: string[] = [];
  
  const status = result.passed ? c('green', '[PASS]') : c('red', '[FAIL]');
  const errorCount = result.issues.filter((i) => i.severity === 'error').length;
  const warnCount = result.issues.filter((i) => i.severity === 'warning').length;
  
  let stats = '';
  if (errorCount > 0 || warnCount > 0) {
    const parts: string[] = [];
    if (errorCount > 0) parts.push(c('red', `${errorCount} error${errorCount !== 1 ? 's' : ''}`));
    if (warnCount > 0) parts.push(c('yellow', `${warnCount} warning${warnCount !== 1 ? 's' : ''}`));
    stats = ` (${parts.join(', ')})`;
  }
  
  lines.push(`${status} ${c('bold', result.pathway)}${stats}`);
  
  // Show issues (errors first, then warnings, then info)
  const sortedIssues = [...result.issues].sort((a, b) => {
    const order = { error: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });
  
  for (const issue of sortedIssues) {
    lines.push(...formatIssue(issue));
  }
  
  return lines;
}

/**
 * Format the complete validation report for console output
 */
export function formatReport(report: ValidationReport): string {
  const lines: string[] = [];
  
  // Header
  lines.push('');
  lines.push(c('bold', '═══════════════════════════════════════════════════════════════'));
  lines.push(c('bold', '  LayerZero OApp Configuration Validator'));
  lines.push(c('bold', '═══════════════════════════════════════════════════════════════'));
  lines.push('');
  
  // Deployment info
  lines.push(c('cyan', 'Deployments:'));
  for (const [chain, address] of Object.entries(report.oappAddresses)) {
    lines.push(`  ${c('bold', chain)}: ${address}`);
  }
  lines.push('');
  
  // Statistics
  lines.push(c('cyan', 'Statistics:'));
  lines.push(`  Total Pathways: ${report.totalPathways}`);
  lines.push(`  Passed: ${c('green', String(report.passedPathways))}`);
  lines.push(`  Failed: ${report.failedPathways > 0 ? c('red', String(report.failedPathways)) : '0'}`);
  lines.push(`  Errors: ${report.errorCount > 0 ? c('red', String(report.errorCount)) : '0'}`);
  lines.push(`  Warnings: ${report.warningCount > 0 ? c('yellow', String(report.warningCount)) : '0'}`);
  lines.push('');
  
  // Pathway results
  lines.push(c('cyan', 'Pathway Validation Results:'));
  lines.push('');
  
  // Sort results: failed first
  const sortedResults = [...report.results].sort((a, b) => {
    if (a.passed === b.passed) return 0;
    return a.passed ? 1 : -1;
  });
  
  for (const result of sortedResults) {
    lines.push(...formatPathwayResult(result));
    lines.push('');
  }
  
  // Summary
  lines.push(c('bold', '───────────────────────────────────────────────────────────────'));
  const summaryColor = report.errorCount > 0 ? 'red' : report.warningCount > 0 ? 'yellow' : 'green';
  lines.push(c(summaryColor, `Summary: ${report.summary}`));
  lines.push('');
  
  // Timestamp
  lines.push(c('dim', `Validated at: ${report.timestamp.toISOString()}`));
  lines.push('');
  
  return lines.join('\n');
}

/**
 * Print report to console
 */
export function printReport(report: ValidationReport): void {
  console.log(formatReport(report));
}

/**
 * Format a progress message
 */
export function formatProgress(current: number, total: number, pathway: string): string {
  const percentage = Math.round((current / total) * 100);
  const bar = '█'.repeat(Math.floor(percentage / 5)) + '░'.repeat(20 - Math.floor(percentage / 5));
  return `[${bar}] ${current}/${total} - ${pathway}`;
}
