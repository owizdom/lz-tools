import { Address } from 'viem';
import { PathwayConfig, ValidationIssue, ExecutorConfig } from '../../types/index.js';
import { ZERO_ADDRESS } from '../../constants/chains.js';

/**
 * Default max message size (10KB)
 */
const DEFAULT_MAX_MESSAGE_SIZE = 10000;

/**
 * Validate executor configuration for a pathway
 */
export function validateExecutor(pathway: PathwayConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;

  // Check if executor is set
  if (
    pathway.executorConfig.executorAddress.toLowerCase() === ZERO_ADDRESS.toLowerCase()
  ) {
    issues.push({
      severity: 'error',
      rule: 'executor-set',
      message: `No executor configured on ${pathway.srcChain} for ${pathway.dstChain}`,
      pathway: pathwayId,
      suggestion: 'Configure an executor address in the send library config',
    });
    return issues;
  }

  // Check max message size
  if (pathway.executorConfig.maxMessageSize === 0) {
    issues.push({
      severity: 'error',
      rule: 'executor-max-message-size',
      message: `Max message size is 0 on ${pathway.srcChain} for ${pathway.dstChain}`,
      pathway: pathwayId,
      suggestion: `Set maxMessageSize to at least ${DEFAULT_MAX_MESSAGE_SIZE}`,
    });
  } else if (pathway.executorConfig.maxMessageSize < DEFAULT_MAX_MESSAGE_SIZE) {
    issues.push({
      severity: 'warning',
      rule: 'executor-max-message-size-low',
      message: `Max message size (${pathway.executorConfig.maxMessageSize}) is below recommended minimum (${DEFAULT_MAX_MESSAGE_SIZE})`,
      pathway: pathwayId,
      suggestion: 'Consider increasing maxMessageSize if your messages may exceed this limit',
    });
  }

  // Check if executor is a known LayerZero executor
  const knownExecutor = isKnownExecutor(pathway.srcChain, pathway.executorConfig.executorAddress);
  if (!knownExecutor) {
    issues.push({
      severity: 'info',
      rule: 'executor-known',
      message: `Using custom executor ${pathway.executorConfig.executorAddress} on ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: 'Ensure the custom executor is properly configured and operational',
    });
  }

  return issues;
}

/**
 * Known LayerZero executor addresses per chain
 */
const KNOWN_EXECUTORS: Record<string, Address[]> = {
  ethereum: [
    '0x173272739Bd7Aa6e4e214714048a9fE699453059', // LayerZero Executor
  ],
  arbitrum: [
    '0x31CAe3B7fB82d847621859571f72D0EF2B2A2B2C', // LayerZero Executor
  ],
  optimism: [
    '0x2D2ea0697bdbede3F01553D2Ae4B8d0c486B666e', // LayerZero Executor
  ],
  polygon: [
    '0xCd3F213AD101472e1713C72B1697E727C803885b', // LayerZero Executor
  ],
  base: [
    '0x2CCA08ae69E0C44b18a57Ab2A87644234dAebaE4', // LayerZero Executor
  ],
  avalanche: [
    '0x90E595783E43eb89fF07f63d27B8430e6B44bD9c', // LayerZero Executor
  ],
  bsc: [
    '0x3ebD570ed38B1b3b4BC886999fcF507e9D584859', // LayerZero Executor
  ],
};

/**
 * Check if an executor address is a known LayerZero executor
 */
function isKnownExecutor(chain: string, executorAddress: Address): boolean {
  const executors = KNOWN_EXECUTORS[chain.toLowerCase()];
  if (!executors) return false;
  return executors.some(
    (addr) => addr.toLowerCase() === executorAddress.toLowerCase()
  );
}

/**
 * Get executor name from address if known
 */
export function getExecutorName(chain: string, address: Address): string {
  if (isKnownExecutor(chain, address)) {
    return 'LayerZero Executor';
  }
  return `Custom Executor (${address.slice(0, 10)}...)`;
}
