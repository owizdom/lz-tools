import { Hex } from 'viem';
import { PathwayConfig, ValidationIssue, EnforcedOptions } from '../../types/index.js';
import { MESSAGE_TYPES } from '../../constants/abis.js';

/**
 * Minimum recommended gas limits per chain
 */
const RECOMMENDED_MIN_GAS: Record<string, bigint> = {
  ethereum: 50000n,
  arbitrum: 100000n,
  optimism: 100000n,
  polygon: 100000n,
  base: 100000n,
  avalanche: 100000n,
  bsc: 100000n,
  fantom: 100000n,
  default: 50000n,
};

/**
 * Validate enforced options configuration for a pathway
 */
export function validateOptions(pathway: PathwayConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;

  // Check if any enforced options are set
  if (pathway.enforcedOptions.length === 0) {
    issues.push({
      severity: 'warning',
      rule: 'options-enforced-set',
      message: `No enforced options configured on ${pathway.srcChain} for ${pathway.dstChain}`,
      pathway: pathwayId,
      suggestion: 'Set enforced options to ensure users pay enough gas for destination execution',
    });
    return issues;
  }

  // Check for SEND message type options
  const sendOptions = pathway.enforcedOptions.find(
    (opt) => opt.msgType === MESSAGE_TYPES.SEND
  );
  if (!sendOptions) {
    issues.push({
      severity: 'warning',
      rule: 'options-send-type',
      message: `No enforced options for SEND message type on ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: 'Configure enforced options for message type 1 (SEND)',
    });
  } else {
    // Validate the SEND options
    const sendIssues = validateSingleOption(sendOptions, pathway, 'SEND');
    issues.push(...sendIssues);
  }

  // Check for SEND_AND_CALL message type options (if used)
  const sendAndCallOptions = pathway.enforcedOptions.find(
    (opt) => opt.msgType === MESSAGE_TYPES.SEND_AND_CALL
  );
  if (sendAndCallOptions) {
    const callIssues = validateSingleOption(sendAndCallOptions, pathway, 'SEND_AND_CALL');
    issues.push(...callIssues);
  }

  return issues;
}

/**
 * Validate a single enforced options configuration
 */
function validateSingleOption(
  options: EnforcedOptions,
  pathway: PathwayConfig,
  msgTypeName: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;

  // Check if options bytes are valid
  if (!options.options || options.options === '0x' || options.options.length < 6) {
    issues.push({
      severity: 'error',
      rule: 'options-valid-bytes',
      message: `Invalid enforced options bytes for ${msgTypeName} on ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: 'Ensure options are properly encoded using OptionsBuilder',
    });
    return issues;
  }

  // Check gas limit
  const minGas = RECOMMENDED_MIN_GAS[pathway.dstChain.toLowerCase()] || RECOMMENDED_MIN_GAS.default;
  
  if (options.gasLimit !== undefined) {
    if (options.gasLimit === 0n) {
      issues.push({
        severity: 'error',
        rule: 'options-gas-set',
        message: `Gas limit is 0 for ${msgTypeName} options on ${pathway.srcChain}`,
        pathway: pathwayId,
        suggestion: `Set a gas limit of at least ${minGas} for ${pathway.dstChain}`,
      });
    } else if (options.gasLimit < minGas) {
      issues.push({
        severity: 'warning',
        rule: 'options-gas-sufficient',
        message: `Gas limit (${options.gasLimit}) may be too low for ${msgTypeName} on ${pathway.dstChain}`,
        pathway: pathwayId,
        suggestion: `Consider increasing gas limit to at least ${minGas}`,
      });
    }
  }

  // Check native value (if specified)
  if (options.nativeValue !== undefined && options.nativeValue > 0n) {
    issues.push({
      severity: 'info',
      rule: 'options-native-value',
      message: `Native value of ${options.nativeValue} specified in ${msgTypeName} options`,
      pathway: pathwayId,
      suggestion: 'Verify this native value is intended and will be handled correctly',
    });
  }

  return issues;
}

/**
 * Check options format version
 */
export function getOptionsVersion(options: Hex): number {
  if (!options || options === '0x' || options.length < 6) {
    return 0;
  }
  
  try {
    const optionsBytes = options.slice(2); // Remove 0x prefix
    const version = parseInt(optionsBytes.slice(0, 4), 16);
    return version;
  } catch {
    return 0;
  }
}

/**
 * Format gas limit for display
 */
export function formatGasLimit(gasLimit: bigint | undefined): string {
  if (gasLimit === undefined) {
    return 'not specified';
  }
  return gasLimit.toLocaleString();
}
