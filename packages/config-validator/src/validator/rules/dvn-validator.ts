import { Address } from 'viem';
import { PathwayConfig, ValidationIssue, DVNConfig } from '../../types/index.js';
import { ZERO_ADDRESS } from '../../constants/chains.js';

/**
 * Validate DVN configuration for a pathway
 */
export function validateDVN(
  pathway: PathwayConfig,
  reversePathway?: PathwayConfig
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;

  // Validate send-side DVN configuration
  const sendIssues = validateDVNConfig(
    pathway.sendDVNConfig,
    'send',
    pathway.srcChain,
    pathway.dstChain,
    pathwayId
  );
  issues.push(...sendIssues);

  // Validate receive-side DVN configuration
  const receiveIssues = validateDVNConfig(
    pathway.receiveDVNConfig,
    'receive',
    pathway.dstChain,
    pathway.srcChain,
    pathwayId
  );
  issues.push(...receiveIssues);

  // Check DVN consistency between send and receive sides
  const consistencyIssues = validateDVNConsistency(
    pathway.sendDVNConfig,
    pathway.receiveDVNConfig,
    pathwayId
  );
  issues.push(...consistencyIssues);

  return issues;
}

/**
 * Validate a single DVN configuration
 */
function validateDVNConfig(
  config: DVNConfig,
  side: 'send' | 'receive',
  localChain: string,
  remoteChain: string,
  pathwayId: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Check if any required DVNs are configured
  if (config.requiredDVNs.length === 0) {
    issues.push({
      severity: 'error',
      rule: 'dvn-required-set',
      message: `No required DVNs configured on ${side} side (${localChain})`,
      pathway: pathwayId,
      suggestion: `Configure at least one required DVN for the ${side} library on ${localChain}`,
    });
    return issues;
  }

  // Check for zero addresses in required DVNs
  const zeroAddressDVNs = config.requiredDVNs.filter(
    (dvn) => dvn.toLowerCase() === ZERO_ADDRESS.toLowerCase()
  );
  if (zeroAddressDVNs.length > 0) {
    issues.push({
      severity: 'error',
      rule: 'dvn-no-zero-address',
      message: `Zero address found in required DVNs on ${side} side (${localChain})`,
      pathway: pathwayId,
      suggestion: 'Remove zero address from DVN configuration',
    });
  }

  // Warning if only one DVN (recommended to have multiple for production)
  if (config.requiredDVNs.length === 1 && config.optionalDVNs.length === 0) {
    issues.push({
      severity: 'warning',
      rule: 'dvn-single-dvn',
      message: `Only one DVN configured on ${side} side (${localChain}) - consider using multiple DVNs for production`,
      pathway: pathwayId,
      suggestion: 'Add additional required or optional DVNs for better security',
    });
  }

  // Check optional DVN threshold consistency
  if (config.optionalDVNs.length > 0 && config.optionalDVNThreshold === 0) {
    issues.push({
      severity: 'warning',
      rule: 'dvn-optional-threshold',
      message: `Optional DVNs configured but threshold is 0 on ${side} side (${localChain})`,
      pathway: pathwayId,
      suggestion: 'Set optionalDVNThreshold > 0 if optional DVNs should participate in verification',
    });
  }

  if (config.optionalDVNThreshold > config.optionalDVNs.length) {
    issues.push({
      severity: 'error',
      rule: 'dvn-threshold-valid',
      message: `Optional DVN threshold (${config.optionalDVNThreshold}) exceeds number of optional DVNs (${config.optionalDVNs.length}) on ${side} side`,
      pathway: pathwayId,
      suggestion: 'Reduce threshold or add more optional DVNs',
    });
  }

  // Check confirmations are set (warning if very low)
  if (config.confirmations === 0n) {
    issues.push({
      severity: 'warning',
      rule: 'dvn-confirmations-set',
      message: `Block confirmations set to 0 on ${side} side (${localChain})`,
      pathway: pathwayId,
      suggestion: 'Consider setting block confirmations > 0 for finality guarantees',
    });
  }

  return issues;
}

/**
 * Validate consistency between send and receive DVN configurations
 */
function validateDVNConsistency(
  sendConfig: DVNConfig,
  receiveConfig: DVNConfig,
  pathwayId: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Convert to sets for comparison
  const sendRequired = new Set(sendConfig.requiredDVNs.map((a) => a.toLowerCase()));
  const receiveRequired = new Set(receiveConfig.requiredDVNs.map((a) => a.toLowerCase()));

  // Check if required DVNs match
  if (sendRequired.size !== receiveRequired.size) {
    issues.push({
      severity: 'warning',
      rule: 'dvn-count-match',
      message: `Required DVN count mismatch: send has ${sendRequired.size}, receive has ${receiveRequired.size}`,
      pathway: pathwayId,
      suggestion: 'Ensure DVN configurations are consistent on both ends of the pathway',
    });
  }

  // Check for DVNs in send but not receive
  const sendOnly: string[] = [];
  for (const dvn of sendRequired) {
    if (!receiveRequired.has(dvn)) {
      sendOnly.push(dvn);
    }
  }

  if (sendOnly.length > 0) {
    issues.push({
      severity: 'warning',
      rule: 'dvn-send-receive-match',
      message: `DVNs configured on send but not receive: ${sendOnly.join(', ')}`,
      pathway: pathwayId,
      suggestion: 'Messages may fail if receive side requires DVNs not configured on send side',
    });
  }

  // Check for DVNs in receive but not send
  const receiveOnly: string[] = [];
  for (const dvn of receiveRequired) {
    if (!sendRequired.has(dvn)) {
      receiveOnly.push(dvn);
    }
  }

  if (receiveOnly.length > 0) {
    issues.push({
      severity: 'error',
      rule: 'dvn-receive-send-match',
      message: `DVNs required on receive but not configured on send: ${receiveOnly.join(', ')}`,
      pathway: pathwayId,
      suggestion: 'Messages will fail - receive side requires DVNs that send side does not use',
    });
  }

  return issues;
}

/**
 * Get a list of known DVN addresses by name
 */
export const KNOWN_DVNS: Record<string, Record<string, Address>> = {
  ethereum: {
    LayerZero_Labs: '0x589dEDbD617e0CBcB916A9223F4d1300c294236b',
    Google_Cloud: '0xD56e4eAb23cb81f43168F9F45211Eb027b9aC7cc',
    Polyhedra: '0x8dDf05F9A5c488b4973897E278B58895bF87Cb24',
  },
  arbitrum: {
    LayerZero_Labs: '0x2f55C492897526677C5B68fb199ea31E2c126416',
    Google_Cloud: '0x1322871e4ab09Bc7f5717189434f97bBD9546e95',
  },
  // Add more chains as needed
};

/**
 * Get DVN name from address if known
 */
export function getDVNName(chain: string, address: Address): string {
  const chainDVNs = KNOWN_DVNS[chain.toLowerCase()];
  if (!chainDVNs) return address;

  for (const [name, addr] of Object.entries(chainDVNs)) {
    if (addr.toLowerCase() === address.toLowerCase()) {
      return name;
    }
  }
  return address;
}
