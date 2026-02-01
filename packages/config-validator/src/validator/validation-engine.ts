import { Address } from 'viem';
import {
  PathwayConfig,
  ValidationIssue,
  ValidationReport,
  PathwayValidationResult,
  ValidatorConfig,
} from '../types/index.js';
import { ConfigValidator } from './index.js';
import {
  validatePeer,
  validateDVN,
  validateExecutor,
  validateLibrary,
  validateOptions,
  validateOwnership,
  validateOwnershipConsistency,
} from './rules/index.js';

/**
 * Available validation rules
 */
export const VALIDATION_RULES = [
  'peer-set',
  'peer-address-match',
  'peer-bidirectional',
  'peer-bidirectional-match',
  'dvn-required-set',
  'dvn-no-zero-address',
  'dvn-single-dvn',
  'dvn-optional-threshold',
  'dvn-threshold-valid',
  'dvn-confirmations-set',
  'dvn-count-match',
  'dvn-send-receive-match',
  'dvn-receive-send-match',
  'executor-set',
  'executor-max-message-size',
  'executor-max-message-size-low',
  'executor-known',
  'library-send-set',
  'library-send-explicit',
  'library-receive-set',
  'library-receive-explicit',
  'library-version-match',
  'options-enforced-set',
  'options-send-type',
  'options-valid-bytes',
  'options-gas-set',
  'options-gas-sufficient',
  'options-native-value',
  'ownership-owner-set',
  'ownership-delegate-set',
  'ownership-delegate-separate',
  'ownership-consistent-owner',
  'ownership-consistent-delegate',
] as const;

export type ValidationRule = (typeof VALIDATION_RULES)[number];

/**
 * Validation engine that orchestrates all validation rules
 */
export class ValidationEngine {
  private config: ValidatorConfig;
  private skipRules: Set<string>;

  constructor(config: ValidatorConfig) {
    this.config = config;
    this.skipRules = new Set(config.skipRules || []);
  }

  /**
   * Validate a single pathway
   */
  validatePathway(
    pathway: PathwayConfig,
    reversePathway?: PathwayConfig
  ): PathwayValidationResult {
    const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;
    const issues: ValidationIssue[] = [];

    // Run all validation rules
    issues.push(...this.filterIssues(validatePeer(pathway, reversePathway)));
    issues.push(...this.filterIssues(validateDVN(pathway, reversePathway)));
    issues.push(...this.filterIssues(validateExecutor(pathway)));
    issues.push(...this.filterIssues(validateLibrary(pathway)));
    issues.push(...this.filterIssues(validateOptions(pathway)));
    issues.push(...this.filterIssues(validateOwnership(pathway)));

    // In strict mode, upgrade warnings to errors
    if (this.config.strict) {
      for (const issue of issues) {
        if (issue.severity === 'warning') {
          issue.severity = 'error';
        }
      }
    }

    // Determine if validation passed
    const hasErrors = issues.some((i) => i.severity === 'error');

    return {
      pathway: pathwayId,
      passed: !hasErrors,
      issues,
    };
  }

  /**
   * Filter out issues for skipped rules
   */
  private filterIssues(issues: ValidationIssue[]): ValidationIssue[] {
    return issues.filter((issue) => !this.skipRules.has(issue.rule));
  }

  /**
   * Validate all pathways and generate report
   */
  async validateAll(
    validator: ConfigValidator,
    onProgress?: (current: number, total: number, pathway: string) => void
  ): Promise<ValidationReport> {
    const pathways = await validator.readAllPathways();
    const totalPathways = pathways.length;
    const results: PathwayValidationResult[] = [];
    
    // Create a map for quick reverse pathway lookup
    const pathwayMap = new Map<string, PathwayConfig>();
    for (const pathway of pathways) {
      const key = `${pathway.srcChain}->${pathway.dstChain}`;
      pathwayMap.set(key, pathway);
    }

    // Validate each pathway
    let current = 0;
    for (const pathway of pathways) {
      current++;
      const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;
      
      if (onProgress) {
        onProgress(current, totalPathways, pathwayId);
      }

      // Find reverse pathway for bidirectional validation
      const reverseKey = `${pathway.dstChain}->${pathway.srcChain}`;
      const reversePathway = pathwayMap.get(reverseKey);

      const result = this.validatePathway(pathway, reversePathway);
      results.push(result);
    }

    // Run cross-pathway validations
    const ownershipIssues = this.filterIssues(validateOwnershipConsistency(pathways));
    if (ownershipIssues.length > 0) {
      // Add ownership consistency issues to a special "global" result
      results.push({
        pathway: 'Global Checks',
        passed: !ownershipIssues.some((i) => i.severity === 'error'),
        issues: ownershipIssues,
      });
    }

    // Calculate statistics
    const passedPathways = results.filter((r) => r.passed).length;
    const failedPathways = results.filter((r) => !r.passed).length;
    const allIssues = results.flatMap((r) => r.issues);
    const errorCount = allIssues.filter((i) => i.severity === 'error').length;
    const warningCount = allIssues.filter((i) => i.severity === 'warning').length;

    // Generate summary
    const summary = this.generateSummary(
      totalPathways,
      passedPathways,
      failedPathways,
      errorCount,
      warningCount
    );

    return {
      oappAddresses: validator.getDeploymentAddresses(),
      timestamp: new Date(),
      totalPathways,
      passedPathways,
      failedPathways,
      errorCount,
      warningCount,
      results,
      summary,
    };
  }

  /**
   * Generate summary message
   */
  private generateSummary(
    total: number,
    passed: number,
    failed: number,
    errors: number,
    warnings: number
  ): string {
    if (errors === 0 && warnings === 0) {
      return `All ${total} pathways validated successfully with no issues.`;
    }

    const parts: string[] = [];
    parts.push(`${passed}/${total} pathways passed`);
    
    if (errors > 0) {
      parts.push(`${errors} error${errors !== 1 ? 's' : ''}`);
    }
    
    if (warnings > 0) {
      parts.push(`${warnings} warning${warnings !== 1 ? 's' : ''}`);
    }

    return parts.join(', ');
  }
}

/**
 * Quick validation function for simple use cases
 */
export async function validateOApp(options: {
  deployments: Array<{
    chain: string;
    address: Address;
    rpcUrl?: string;
  }>;
  skipRules?: string[];
  strict?: boolean;
  oft?: boolean;
  onProgress?: (current: number, total: number, pathway: string) => void;
}): Promise<ValidationReport> {
  const { createValidator } = await import('./index.js');
  
  const validator = createValidator({
    deployments: options.deployments,
    skipRules: options.skipRules,
    strict: options.strict,
    oft: options.oft,
  });

  const engine = new ValidationEngine({
    chains: validator.getAllChainConfigs(),
    deployments: options.deployments.map((d) => ({
      chainName: d.chain.toLowerCase(),
      address: d.address,
      eid: validator.getChainConfig(d.chain.toLowerCase())?.eid || 0,
    })),
    skipRules: options.skipRules,
    strict: options.strict,
  });

  return engine.validateAll(validator, options.onProgress);
}
