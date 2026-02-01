/**
 * @layerzerolabs/config-validator
 * 
 * LayerZero OApp Configuration Validator
 * Automates the integration checklist validation across all deployment pathways.
 * 
 * @example
 * ```typescript
 * import { validateOApp } from '@layerzerolabs/config-validator';
 * 
 * const report = await validateOApp({
 *   deployments: [
 *     { chain: 'ethereum', address: '0x...' },
 *     { chain: 'arbitrum', address: '0x...' },
 *   ],
 * });
 * 
 * if (report.errorCount > 0) {
 *   console.error('Validation failed!');
 * }
 * ```
 */

// Core types
export type {
  ChainConfig,
  OAppDeployment,
  DVNConfig,
  ExecutorConfig,
  LibraryConfig,
  PeerConfig,
  EnforcedOptions,
  PathwayConfig,
  ValidationSeverity,
  ValidationIssue,
  PathwayValidationResult,
  ValidationReport,
  ValidatorConfig,
  EndpointId,
  ConfigSnapshot,
  PathwaySnapshotEntry,
  DriftReport,
  DriftChange,
} from './types/index.js';

// Validator
export { ConfigValidator, createValidator } from './validator/index.js';
export { ValidationEngine, validateOApp, VALIDATION_RULES } from './validator/validation-engine.js';

// Validation rules
export {
  validatePeer,
  validateDVN,
  validateExecutor,
  validateLibrary,
  validateOptions,
  validateOwnership,
  validateOwnershipConsistency,
  getDVNName,
  getExecutorName,
  getLibraryTypeName,
  formatGasLimit,
  formatAddress,
  KNOWN_DVNS,
} from './validator/rules/index.js';

// Readers
export {
  EndpointReader,
  createEndpointReaders,
  OAppReader,
  addressToBytes32,
  bytes32ToAddress,
} from './readers/index.js';

// Reporters
export {
  printReport,
  formatReport,
  setColors,
  formatProgress,
  formatJson,
  toJson,
  toSarif,
  formatGitHubAnnotations,
  formatGitHubSummary,
  setGitHubOutput,
} from './reporters/index.js';

// Fixers
export {
  extractFixTransactions,
  groupByChain,
  generateSetPeerTx,
  generateSetDelegateTx,
  generateSetSendLibraryTx,
  generateSetDVNConfigTx,
  formatAsScript,
  formatAsJson,
  type FixTransaction,
  type ChainFixBatch,
} from './fixers/index.js';

// Snapshot & drift
export { snapshotOApp } from './snapshot.js';
export { compareToSnapshot } from './drift.js';

// Constants
export {
  ENDPOINT_V2_ABI,
  OAPP_ABI,
  OFT_ABI,
  ULN_CONFIG_TYPE,
  MESSAGE_TYPES,
  ENDPOINT_V2_ADDRESSES,
  ENDPOINT_IDS,
  DEFAULT_RPC_URLS,
  EXPLORER_URLS,
  getChainConfig,
  getSupportedChains,
  ZERO_ADDRESS,
} from './constants/index.js';
