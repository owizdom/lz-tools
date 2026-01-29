import { ValidationReport, ValidationIssue, ValidationSeverity } from '../types/index.js';

/**
 * Format issues as GitHub Actions workflow commands
 * https://docs.github.com/en/actions/using-workflows/workflow-commands-for-github-actions
 */
export function formatGitHubAnnotations(report: ValidationReport): string {
  const lines: string[] = [];

  for (const result of report.results) {
    for (const issue of result.issues) {
      const command = getGitHubCommand(issue.severity);
      const title = `${issue.rule}: ${result.pathway}`;
      const message = issue.suggestion
        ? `${issue.message}\n\nSuggestion: ${issue.suggestion}`
        : issue.message;

      // GitHub annotation format: ::warning file=app.js,line=1,col=5,endColumn=7::Missing semicolon
      lines.push(`::${command} title=${escapeValue(title)}::${escapeValue(message)}`);
    }
  }

  return lines.join('\n');
}

/**
 * Get GitHub workflow command for severity
 */
function getGitHubCommand(severity: ValidationSeverity): string {
  switch (severity) {
    case 'error':
      return 'error';
    case 'warning':
      return 'warning';
    case 'info':
      return 'notice';
    default:
      return 'notice';
  }
}

/**
 * Escape value for GitHub annotation
 */
function escapeValue(value: string): string {
  return value
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A')
    .replace(/:/g, '%3A')
    .replace(/,/g, '%2C');
}

/**
 * Format report as GitHub Actions job summary markdown
 */
export function formatGitHubSummary(report: ValidationReport): string {
  const lines: string[] = [];

  // Header
  lines.push('# LayerZero Config Validation Report');
  lines.push('');

  // Status badge
  const statusEmoji = report.errorCount > 0 ? '❌' : report.warningCount > 0 ? '⚠️' : '✅';
  const statusText = report.errorCount > 0 ? 'Failed' : report.warningCount > 0 ? 'Passed with warnings' : 'Passed';
  lines.push(`## ${statusEmoji} Status: ${statusText}`);
  lines.push('');

  // Statistics table
  lines.push('### Statistics');
  lines.push('');
  lines.push('| Metric | Count |');
  lines.push('|--------|-------|');
  lines.push(`| Total Pathways | ${report.totalPathways} |`);
  lines.push(`| ✅ Passed | ${report.passedPathways} |`);
  lines.push(`| ❌ Failed | ${report.failedPathways} |`);
  lines.push(`| 🔴 Errors | ${report.errorCount} |`);
  lines.push(`| 🟡 Warnings | ${report.warningCount} |`);
  lines.push('');

  // Deployments
  lines.push('### Deployments');
  lines.push('');
  lines.push('| Chain | Address |');
  lines.push('|-------|---------|');
  for (const [chain, address] of Object.entries(report.oappAddresses)) {
    lines.push(`| ${chain} | \`${address}\` |`);
  }
  lines.push('');

  // Issues by pathway
  if (report.errorCount > 0 || report.warningCount > 0) {
    lines.push('### Issues');
    lines.push('');

    for (const result of report.results) {
      if (result.issues.length === 0) continue;

      const emoji = result.passed ? '⚠️' : '❌';
      lines.push(`<details>`);
      lines.push(`<summary>${emoji} <strong>${result.pathway}</strong> (${result.issues.length} issue${result.issues.length !== 1 ? 's' : ''})</summary>`);
      lines.push('');

      for (const issue of result.issues) {
        const issueEmoji = issue.severity === 'error' ? '🔴' : issue.severity === 'warning' ? '🟡' : '🔵';
        lines.push(`- ${issueEmoji} **${issue.rule}**: ${issue.message}`);
        if (issue.suggestion) {
          lines.push(`  - 💡 ${issue.suggestion}`);
        }
      }

      lines.push('');
      lines.push('</details>');
      lines.push('');
    }
  }

  // Fix transactions
  const fixTransactions = report.results
    .flatMap((r) => r.issues)
    .filter((i) => i.fixTransaction);

  if (fixTransactions.length > 0) {
    lines.push('### Auto-fix Transactions');
    lines.push('');
    lines.push('The following transactions can be executed to fix some issues:');
    lines.push('');

    for (const issue of fixTransactions) {
      lines.push(`<details>`);
      lines.push(`<summary>🔧 ${issue.fixTransaction!.description}</summary>`);
      lines.push('');
      lines.push('```');
      lines.push(`To: ${issue.fixTransaction!.to}`);
      lines.push(`Data: ${issue.fixTransaction!.data}`);
      lines.push('```');
      lines.push('');
      lines.push('</details>');
      lines.push('');
    }
  }

  // Footer
  lines.push('---');
  lines.push(`*Validated at: ${report.timestamp.toISOString()}*`);

  return lines.join('\n');
}

/**
 * Set GitHub Actions output
 */
export function setGitHubOutput(report: ValidationReport): string {
  const lines: string[] = [];

  // Set outputs for GitHub Actions
  lines.push(`::set-output name=passed::${report.errorCount === 0}`);
  lines.push(`::set-output name=total_pathways::${report.totalPathways}`);
  lines.push(`::set-output name=passed_pathways::${report.passedPathways}`);
  lines.push(`::set-output name=failed_pathways::${report.failedPathways}`);
  lines.push(`::set-output name=error_count::${report.errorCount}`);
  lines.push(`::set-output name=warning_count::${report.warningCount}`);

  return lines.join('\n');
}
