import { Address, Hex } from 'viem';

/**
 * Chain identifier (name or endpoint ID)
 */
export type ChainId = string | number;

/**
 * Chain configuration for gas simulation
 */
export interface ChainConfig {
  /** Chain name */
  name: string;
  /** LayerZero Endpoint ID */
  eid: number;
  /** RPC URL */
  rpcUrl: string;
  /** Native token symbol */
  nativeToken: string;
  /** Native token decimals */
  nativeDecimals: number;
  /** Average block time in seconds */
  blockTime: number;
  /** Chain type for gas estimation */
  chainType: 'evm' | 'solana' | 'aptos';
  /** Whether chain uses EIP-1559 */
  eip1559: boolean;
}

/**
 * Gas price data for a chain
 */
export interface GasPrice {
  /** Chain name */
  chain: string;
  /** Timestamp of price fetch */
  timestamp: Date;
  /** Base fee (for EIP-1559 chains) */
  baseFee?: bigint;
  /** Max priority fee (for EIP-1559 chains) */
  maxPriorityFee?: bigint;
  /** Legacy gas price */
  gasPrice: bigint;
  /** Suggested gas price (with buffer) */
  suggestedGasPrice: bigint;
  /** Gas price in USD (if available) */
  gasPriceUsd?: number;
  /** Native token price in USD */
  nativeTokenPriceUsd?: number;
}

/**
 * Message options for LayerZero
 */
export interface MessageOptions {
  /** Gas limit for lzReceive execution */
  gasLimit: bigint;
  /** Native value to send with message */
  nativeValue?: bigint;
  /** Whether message includes compose call */
  hasCompose?: boolean;
  /** Gas limit for lzCompose execution */
  composeGasLimit?: bigint;
}

/**
 * Quote request parameters
 */
export interface QuoteRequest {
  /** Source chain */
  srcChain: ChainId;
  /** Destination chain */
  dstChain: ChainId;
  /** OApp address on source chain */
  srcOApp?: Address;
  /** Message payload (or estimated size) */
  payload?: Hex | number;
  /** Message execution options */
  options: MessageOptions;
  /** Whether to pay in LZ token */
  payInLzToken?: boolean;
}

/**
 * Cost breakdown for a cross-chain message
 */
export interface CostBreakdown {
  /** Source chain transaction cost */
  sourceTx: bigint;
  /** DVN verification fees */
  dvnFees: bigint;
  /** Executor fees */
  executorFees: bigint;
  /** Destination chain gas cost */
  destinationGas: bigint;
  /** Total cost in native tokens */
  total: bigint;
  /** Cost in USD (if available) */
  totalUsd?: number;
}

/**
 * Gas estimation result
 */
export interface GasEstimate {
  /** Source chain */
  srcChain: string;
  /** Destination chain */
  dstChain: string;
  /** Cost breakdown */
  breakdown: CostBreakdown;
  /** Formatted total cost */
  totalCostFormatted: string;
  /** Recommended buffer percentage */
  recommendedBuffer: number;
  /** Recommended msg.value with buffer */
  recommendedMsgValue: bigint;
  /** Formatted recommended value */
  recommendedMsgValueFormatted: string;
  /** On-chain quote (if available) */
  onChainQuote?: bigint;
  /** Simulation result (if available) */
  simulation?: SimulationResult;
  /** Timestamp */
  timestamp: Date;
  /** Warnings */
  warnings: string[];
}

/**
 * Execution simulation result
 */
export interface SimulationResult {
  /** Whether simulation succeeded */
  success: boolean;
  /** Estimated gas used */
  gasUsed: bigint;
  /** Return data (if any) */
  returnData?: Hex;
  /** Error message (if failed) */
  error?: string;
  /** Revert reason (if available) */
  revertReason?: string;
}

/**
 * Historical gas data for buffer calculation
 */
export interface HistoricalGasData {
  /** Chain name */
  chain: string;
  /** Time period in hours */
  periodHours: number;
  /** Average gas price */
  avgGasPrice: bigint;
  /** Min gas price */
  minGasPrice: bigint;
  /** Max gas price */
  maxGasPrice: bigint;
  /** Standard deviation */
  stdDev: bigint;
  /** Volatility percentage */
  volatilityPercent: number;
  /** Recommended buffer based on volatility */
  recommendedBuffer: number;
}

/**
 * Simulator configuration
 */
export interface SimulatorConfig {
  /** RPC URLs per chain */
  rpcUrls: Record<string, string>;
  /** Default buffer percentage */
  defaultBuffer?: number;
  /** Enable execution simulation */
  enableSimulation?: boolean;
  /** Cache TTL in seconds */
  cacheTtlSeconds?: number;
  /** LayerZero Scan API URL */
  lzScanApiUrl?: string;
}

/**
 * OFT-specific quote request
 */
export interface OFTQuoteRequest {
  /** Source chain */
  srcChain: ChainId;
  /** Destination chain */
  dstChain: ChainId;
  /** OFT address on source chain */
  oftAddress: Address;
  /** Amount to send (in token decimals) */
  amount: bigint;
  /** Recipient address on destination */
  to: Address;
  /** Extra options (if any) */
  extraOptions?: Hex;
  /** Compose message (if any) */
  composeMsg?: Hex;
}

/**
 * OApp-specific quote request
 */
export interface OAppQuoteRequest {
  /** Source chain */
  srcChain: ChainId;
  /** Destination chain */
  dstChain: ChainId;
  /** OApp address on source chain */
  oappAddress: Address;
  /** Message payload */
  payload: Hex;
  /** Message options */
  options: Hex;
}

/**
 * Multi-pathway estimate request
 */
export interface MultiPathwayRequest {
  /** Source chain */
  srcChain: ChainId;
  /** Destination chains */
  dstChains: ChainId[];
  /** Common options */
  options: MessageOptions;
}

/**
 * Multi-pathway estimate result
 */
export interface MultiPathwayEstimate {
  /** Source chain */
  srcChain: string;
  /** Per-destination estimates */
  estimates: Record<string, GasEstimate>;
  /** Total cost for all pathways */
  totalCost: bigint;
  /** Total cost formatted */
  totalCostFormatted: string;
  /** Timestamp */
  timestamp: Date;
}
