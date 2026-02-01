import { Address, Hex } from 'viem';

/**
 * LayerZero Endpoint ID - unique identifier for each chain
 */
export type EndpointId = number;

/**
 * Chain configuration for connecting to a network
 */
export interface ChainConfig {
  /** Chain name (e.g., 'ethereum', 'arbitrum') */
  name: string;
  /** LayerZero Endpoint ID */
  eid: EndpointId;
  /** RPC URL for the chain */
  rpcUrl: string;
  /** EndpointV2 contract address */
  endpointAddress: Address;
  /** Block explorer URL (optional) */
  explorerUrl?: string;
}

/**
 * OApp deployment information
 */
export interface OAppDeployment {
  /** Chain where OApp is deployed */
  chainName: string;
  /** OApp contract address */
  address: Address;
  /** Endpoint ID for this chain */
  eid: EndpointId;
}

/**
 * DVN (Decentralized Verifier Network) configuration
 */
export interface DVNConfig {
  /** Required DVN addresses */
  requiredDVNs: Address[];
  /** Optional DVN addresses */
  optionalDVNs: Address[];
  /** Number of optional DVNs required for verification */
  optionalDVNThreshold: number;
  /** Number of block confirmations required */
  confirmations: bigint;
}

/**
 * Executor configuration
 */
export interface ExecutorConfig {
  /** Maximum message size in bytes */
  maxMessageSize: number;
  /** Executor contract address */
  executorAddress: Address;
}

/**
 * Library configuration for send/receive
 */
export interface LibraryConfig {
  /** Send library address (zero address means using default) */
  sendLibrary: Address;
  /** Receive library address */
  receiveLibrary: Address;
  /** Whether using default send library */
  isDefaultSendLib: boolean;
  /** Whether using default receive library */
  isDefaultReceiveLib: boolean;
}

/**
 * Peer configuration between two OApps
 */
export interface PeerConfig {
  /** Source chain endpoint ID */
  srcEid: EndpointId;
  /** Destination chain endpoint ID */
  dstEid: EndpointId;
  /** Peer address as bytes32 */
  peerAddress: Hex;
  /** Whether peer is set */
  isSet: boolean;
}

/**
 * Enforced options for message execution
 */
export interface EnforcedOptions {
  /** Message type (e.g., 1 for SEND) */
  msgType: number;
  /** Encoded options bytes */
  options: Hex;
  /** Decoded gas limit (if available) */
  gasLimit?: bigint;
  /** Decoded native value (if available) */
  nativeValue?: bigint;
}

/**
 * Complete pathway configuration (A -> B)
 */
export interface PathwayConfig {
  /** Source chain name */
  srcChain: string;
  /** Source OApp address */
  srcOApp: Address;
  /** Source endpoint ID */
  srcEid: EndpointId;
  /** Destination chain name */
  dstChain: string;
  /** Destination OApp address */
  dstOApp: Address;
  /** Destination endpoint ID */
  dstEid: EndpointId;
  /** Peer configuration */
  peer: PeerConfig;
  /** Send-side DVN configuration */
  sendDVNConfig: DVNConfig;
  /** Receive-side DVN configuration */
  receiveDVNConfig: DVNConfig;
  /** Executor configuration */
  executorConfig: ExecutorConfig;
  /** Library configuration */
  libraryConfig: LibraryConfig;
  /** Enforced options */
  enforcedOptions: EnforcedOptions[];
  /** Delegate address */
  delegate: Address;
  /** Owner address */
  owner: Address;
}

/**
 * Validation severity levels
 */
export type ValidationSeverity = 'error' | 'warning' | 'info';

/**
 * Single validation issue
 */
export interface ValidationIssue {
  /** Issue severity */
  severity: ValidationSeverity;
  /** Validation rule that failed */
  rule: string;
  /** Human-readable message */
  message: string;
  /** Pathway identifier (e.g., "ethereum -> arbitrum") */
  pathway: string;
  /** Suggested fix (if available) */
  suggestion?: string;
  /** Transaction data to fix the issue */
  fixTransaction?: {
    to: Address;
    data: Hex;
    description: string;
  };
}

/**
 * Validation result for a single pathway
 */
export interface PathwayValidationResult {
  /** Pathway identifier */
  pathway: string;
  /** Whether validation passed */
  passed: boolean;
  /** List of validation issues */
  issues: ValidationIssue[];
}

/**
 * Complete validation report
 */
export interface ValidationReport {
  /** OApp addresses being validated */
  oappAddresses: Record<string, Address>;
  /** Timestamp of validation */
  timestamp: Date;
  /** Total number of pathways validated */
  totalPathways: number;
  /** Number of pathways that passed */
  passedPathways: number;
  /** Number of pathways that failed */
  failedPathways: number;
  /** Number of errors */
  errorCount: number;
  /** Number of warnings */
  warningCount: number;
  /** Per-pathway results */
  results: PathwayValidationResult[];
  /** Summary message */
  summary: string;
}

/**
 * Validator configuration options
 */
export interface ValidatorConfig {
  /** Chain configurations */
  chains: ChainConfig[];
  /** OApp deployments to validate */
  deployments: OAppDeployment[];
  /** Whether to generate fix transactions */
  generateFixes?: boolean;
  /** Validation rules to skip */
  skipRules?: string[];
  /** Whether to validate in strict mode (warnings become errors) */
  strict?: boolean;
  /** Enable OFT-specific checks (shared decimals, native cap, pathway symmetry) */
  oft?: boolean;
}

/**
 * Serializable snapshot of pathway config (for drift comparison)
 */
export interface PathwaySnapshotEntry {
  srcChain: string;
  dstChain: string;
  srcOApp: string;
  dstOApp: string;
  peerSet: boolean;
  peerAddress?: string;
  sendDvns: string[];
  receiveDvns: string[];
  confirmations: string;
  executorAddress: string;
  sendLibrary: string;
  receiveLibrary: string;
}

/**
 * Config snapshot (JSON-serializable)
 */
export interface ConfigSnapshot {
  version: string;
  timestamp: string;
  deployments: Array<{ chain: string; address: string }>;
  pathways: PathwaySnapshotEntry[];
}

/**
 * Single drift change
 */
export interface DriftChange {
  chain: string;
  pathway?: string;
  field: string;
  expected: unknown;
  actual: unknown;
  severity: 'error' | 'warn';
}

/**
 * Drift report (current vs snapshot)
 */
export interface DriftReport {
  snapshotPath: string;
  changes: DriftChange[];
  hasDrift: boolean;
}
