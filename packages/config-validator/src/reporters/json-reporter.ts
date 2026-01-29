import { ValidationReport, PathwayValidationResult, ValidationIssue } from '../types/index.js';

/**
 * JSON-friendly version of ValidationIssue
 */
interface JsonValidationIssue {
  severity: string;
  rule: string;
  message: string;
  pathway: string;
  suggestion?: string;
  fixTransaction?: {
    to: string;
    data: string;
    description: string;
  };
}

/**
 * JSON-friendly version of PathwayValidationResult
 */
interface JsonPathwayResult {
  pathway: string;
  passed: boolean;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  issues: JsonValidationIssue[];
}

/**
 * JSON-friendly version of ValidationReport
 */
interface JsonValidationReport {
  version: string;
  oappAddresses: Record<string, string>;
  timestamp: string;
  statistics: {
    totalPathways: number;
    passedPathways: number;
    failedPathways: number;
    errorCount: number;
    warningCount: number;
  };
  summary: string;
  results: JsonPathwayResult[];
  fixTransactions: Array<{
    pathway: string;
    rule: string;
    to: string;
    data: string;
    description: string;
  }>;
}

/**
 * Convert ValidationReport to JSON-friendly format
 */
export function toJson(report: ValidationReport): JsonValidationReport {
  const results: JsonPathwayResult[] = report.results.map((result) => ({
    pathway: result.pathway,
    passed: result.passed,
    errorCount: result.issues.filter((i) => i.severity === 'error').length,
    warningCount: result.issues.filter((i) => i.severity === 'warning').length,
    infoCount: result.issues.filter((i) => i.severity === 'info').length,
    issues: result.issues.map((issue) => ({
      severity: issue.severity,
      rule: issue.rule,
      message: issue.message,
      pathway: issue.pathway,
      suggestion: issue.suggestion,
      fixTransaction: issue.fixTransaction
        ? {
            to: issue.fixTransaction.to,
            data: issue.fixTransaction.data,
            description: issue.fixTransaction.description,
          }
        : undefined,
    })),
  }));

  // Extract all fix transactions
  const fixTransactions: JsonValidationReport['fixTransactions'] = [];
  for (const result of report.results) {
    for (const issue of result.issues) {
      if (issue.fixTransaction) {
        fixTransactions.push({
          pathway: result.pathway,
          rule: issue.rule,
          to: issue.fixTransaction.to,
          data: issue.fixTransaction.data,
          description: issue.fixTransaction.description,
        });
      }
    }
  }

  return {
    version: '1.0.0',
    oappAddresses: report.oappAddresses,
    timestamp: report.timestamp.toISOString(),
    statistics: {
      totalPathways: report.totalPathways,
      passedPathways: report.passedPathways,
      failedPathways: report.failedPathways,
      errorCount: report.errorCount,
      warningCount: report.warningCount,
    },
    summary: report.summary,
    results,
    fixTransactions,
  };
}

/**
 * Format report as JSON string
 */
export function formatJson(report: ValidationReport, pretty: boolean = true): string {
  const json = toJson(report);
  return pretty ? JSON.stringify(json, null, 2) : JSON.stringify(json);
}

/**
 * Generate SARIF format for GitHub Code Scanning
 */
export function toSarif(report: ValidationReport): object {
  const results: object[] = [];

  for (const pathwayResult of report.results) {
    for (const issue of pathwayResult.issues) {
      results.push({
        ruleId: issue.rule,
        level: issue.severity === 'error' ? 'error' : issue.severity === 'warning' ? 'warning' : 'note',
        message: {
          text: `${issue.message}${issue.suggestion ? `\n\nSuggestion: ${issue.suggestion}` : ''}`,
        },
        locations: [
          {
            physicalLocation: {
              artifactLocation: {
                uri: 'layerzero.config.ts',
              },
            },
            logicalLocations: [
              {
                name: issue.pathway,
                kind: 'pathway',
              },
            ],
          },
        ],
      });
    }
  }

  return {
    $schema: 'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'lz-config-validator',
            version: '0.1.0',
            informationUri: 'https://github.com/LayerZero-Labs/devtools',
            rules: [
              {
                id: 'peer-set',
                shortDescription: { text: 'Peer must be set for each pathway' },
              },
              {
                id: 'dvn-required-set',
                shortDescription: { text: 'Required DVNs must be configured' },
              },
              {
                id: 'executor-set',
                shortDescription: { text: 'Executor must be configured' },
              },
              {
                id: 'library-send-explicit',
                shortDescription: { text: 'Send library should be explicitly set' },
              },
              {
                id: 'options-enforced-set',
                shortDescription: { text: 'Enforced options should be set' },
              },
            ],
          },
        },
        results,
      },
    ],
  };
}
