import { Address } from 'viem';
import { PathwayConfig, ValidationIssue } from '../../types/index.js';
import { ZERO_ADDRESS } from '../../constants/chains.js';

/**
 * Validate ownership and delegate configuration for a pathway
 */
export function validateOwnership(pathway: PathwayConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;

  // Check if owner is set
  if (pathway.owner.toLowerCase() === ZERO_ADDRESS.toLowerCase()) {
    issues.push({
      severity: 'warning',
      rule: 'ownership-owner-set',
      message: `Owner not set or is zero address on ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: 'Verify owner address is correctly configured',
    });
  }

  // Check if delegate is set
  if (pathway.delegate.toLowerCase() === ZERO_ADDRESS.toLowerCase()) {
    issues.push({
      severity: 'warning',
      rule: 'ownership-delegate-set',
      message: `Delegate not set on ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: 'Set a delegate using EndpointV2.setDelegate() for configuration management',
    });
  }

  // Check if delegate is different from owner (recommended for security)
  if (
    pathway.owner.toLowerCase() !== ZERO_ADDRESS.toLowerCase() &&
    pathway.delegate.toLowerCase() !== ZERO_ADDRESS.toLowerCase() &&
    pathway.owner.toLowerCase() === pathway.delegate.toLowerCase()
  ) {
    issues.push({
      severity: 'info',
      rule: 'ownership-delegate-separate',
      message: `Delegate is same as owner on ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: 'Consider using a separate delegate address for configuration management',
    });
  }

  // Check if owner is a contract (might indicate multisig/proxy - good practice)
  // Note: This would require an additional RPC call to check code size
  // For now, we just provide informational output about the addresses

  return issues;
}

/**
 * Validate cross-pathway ownership consistency
 */
export function validateOwnershipConsistency(
  pathways: PathwayConfig[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Group pathways by source chain
  const bySourceChain = new Map<string, PathwayConfig[]>();
  for (const pathway of pathways) {
    const existing = bySourceChain.get(pathway.srcChain) || [];
    existing.push(pathway);
    bySourceChain.set(pathway.srcChain, existing);
  }

  // Check that all pathways from the same chain have consistent ownership
  for (const [chain, chainPathways] of bySourceChain) {
    const owners = new Set(chainPathways.map((p) => p.owner.toLowerCase()));
    const delegates = new Set(chainPathways.map((p) => p.delegate.toLowerCase()));

    if (owners.size > 1) {
      issues.push({
        severity: 'warning',
        rule: 'ownership-consistent-owner',
        message: `Multiple different owners found on ${chain}`,
        pathway: chain,
        suggestion: 'Verify if different owners are intentional',
      });
    }

    if (delegates.size > 1) {
      issues.push({
        severity: 'warning',
        rule: 'ownership-consistent-delegate',
        message: `Multiple different delegates found on ${chain}`,
        pathway: chain,
        suggestion: 'Verify if different delegates are intentional',
      });
    }
  }

  return issues;
}

/**
 * Check if an address looks like a contract (simple heuristic)
 */
export function isLikelyContract(address: Address): boolean {
  // Contracts often have specific patterns
  // This is a very basic heuristic - real check requires RPC call
  return address.toLowerCase() !== ZERO_ADDRESS.toLowerCase();
}

/**
 * Format address for display (shortened)
 */
export function formatAddress(address: Address): string {
  if (address.toLowerCase() === ZERO_ADDRESS.toLowerCase()) {
    return 'Not Set';
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
