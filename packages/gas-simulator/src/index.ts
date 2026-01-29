/**
 * @layerzerolabs/gas-simulator
 * 
 * LayerZero Cross-Chain Gas Simulator
 * Prevents NotEnoughNative errors with accurate multi-chain gas estimation.
 * 
 * @example
 * ```typescript
 * import { GasSimulator } from '@layerzerolabs/gas-simulator';
 * 
 * const simulator = new GasSimulator({
 *   rpcUrls: { ethereum: '...', arbitrum: '...' }
 * });
 * 
 * const estimate = await simulator.estimateOFTSend({
 *   srcChain: 'ethereum',
 *   dstChain: 'arbitrum',
 *   oftAddress: '0x...',
 *   amount: parseEther('100'),
 *   to: '0x...',
 * });
 * 
 * console.log(estimate.recommendedMsgValueFormatted);
 * // => "0.004830 ETH"
 * ```
 */

// Core types
export type {
  ChainConfig,
  GasPrice,
  MessageOptions,
  QuoteRequest,
  CostBreakdown,
  GasEstimate,
  SimulationResult,
  HistoricalGasData,
  SimulatorConfig,
  OFTQuoteRequest,
  OAppQuoteRequest,
  MultiPathwayRequest,
  MultiPathwayEstimate,
  ChainId,
} from './types/index.js';

// Main simulator
export { GasSimulator, QuoteAggregator, ExecutionSimulator } from './simulator/index.js';

// Oracles
export {
  GasPriceOracle,
  formatGasPrice,
  formatNativeAmount,
  TokenPriceOracle,
  formatUsd,
  type TokenPrice,
} from './oracles/index.js';

// Calculators
export {
  DVNFeeCalculator,
  dvnFeeCalculator,
  ExecutorFeeCalculator,
  executorFeeCalculator,
  DestinationGasCalculator,
  destinationGasCalculator,
  type DVNFeeEstimate,
  type ExecutorFeeEstimate,
  type DestinationGasEstimate,
} from './calculators/index.js';

// Utilities
export {
  BufferRecommender,
  bufferRecommender,
  getRecommendedBuffer,
  type BufferRecommendation,
  type BufferFactor,
} from './utils/index.js';

// Constants
export {
  CHAIN_CONFIGS,
  ENDPOINT_ADDRESSES,
  DEFAULT_GAS_BUFFERS,
  getChainConfig,
  getSupportedChains,
  getDefaultBuffer,
} from './constants/index.js';

// API server
export { createServer, startServer } from './api/index.js';
