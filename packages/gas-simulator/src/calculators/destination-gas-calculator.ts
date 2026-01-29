import { Address, Hex } from 'viem';
import { getChainConfig } from '../constants/chains.js';

/**
 * Destination gas estimate
 */
export interface DestinationGasEstimate {
  /** Estimated gas units */
  gasUnits: bigint;
  /** Gas price on destination */
  gasPrice: bigint;
  /** Total gas cost in destination native token */
  gasCost: bigint;
  /** Recommended gas limit with buffer */
  recommendedGasLimit: bigint;
}

/**
 * Base gas costs for different operations
 */
const BASE_GAS_COSTS = {
  /** Base lzReceive overhead */
  lzReceiveBase: 50000n,
  /** Per-byte cost for payload processing */
  perPayloadByte: 16n,
  /** Storage slot write */
  storageWrite: 20000n,
  /** Storage slot read */
  storageRead: 2100n,
  /** Event emission */
  eventEmission: 375n,
  /** Token transfer (ERC20) */
  tokenTransfer: 65000n,
  /** lzCompose base overhead */
  lzComposeBase: 30000n,
};

/**
 * Calculate destination chain gas requirements
 */
export class DestinationGasCalculator {
  /**
   * Estimate gas for lzReceive execution
   */
  estimateGasForReceive(
    dstChain: string,
    payloadSize: number,
    options: {
      hasTokenTransfer?: boolean;
      hasStorageWrites?: number;
      hasCompose?: boolean;
    } = {}
  ): bigint {
    let gasEstimate = BASE_GAS_COSTS.lzReceiveBase;

    // Add payload processing cost
    gasEstimate += BASE_GAS_COSTS.perPayloadByte * BigInt(payloadSize);

    // Add storage write costs
    if (options.hasStorageWrites) {
      gasEstimate += BASE_GAS_COSTS.storageWrite * BigInt(options.hasStorageWrites);
    } else {
      // Default: assume at least one storage write
      gasEstimate += BASE_GAS_COSTS.storageWrite;
    }

    // Add token transfer cost (for OFT)
    if (options.hasTokenTransfer) {
      gasEstimate += BASE_GAS_COSTS.tokenTransfer;
    }

    // Add compose overhead
    if (options.hasCompose) {
      gasEstimate += BASE_GAS_COSTS.lzComposeBase;
    }

    // Add event emission
    gasEstimate += BASE_GAS_COSTS.eventEmission;

    // Apply chain-specific multipliers
    gasEstimate = this.applyChainMultiplier(dstChain, gasEstimate);

    return gasEstimate;
  }

  /**
   * Calculate total destination gas cost
   */
  calculateGasCost(
    dstChain: string,
    gasLimit: bigint,
    gasPrice: bigint
  ): DestinationGasEstimate {
    const config = getChainConfig(dstChain);
    if (!config) {
      throw new Error(`Unknown chain: ${dstChain}`);
    }

    // Add buffer to gas limit
    const bufferPercent = this.getGasLimitBuffer(dstChain);
    const recommendedGasLimit = (gasLimit * BigInt(100 + bufferPercent)) / 100n;

    const gasCost = gasLimit * gasPrice;

    return {
      gasUnits: gasLimit,
      gasPrice,
      gasCost,
      recommendedGasLimit,
    };
  }

  /**
   * Apply chain-specific gas multipliers
   * Some chains have different gas mechanics
   */
  private applyChainMultiplier(chain: string, gas: bigint): bigint {
    const multipliers: Record<string, number> = {
      // L2s with lower gas costs might need adjustment
      arbitrum: 1.0,
      optimism: 1.0,
      base: 1.0,
      // ZK rollups have different gas models
      zksync: 1.5, // Higher computational overhead
      scroll: 1.2,
      linea: 1.2,
      // Other chains
      polygon: 1.0,
      avalanche: 1.0,
      bsc: 1.0,
      fantom: 1.0,
      mantle: 1.0,
      blast: 1.0,
      mode: 1.0,
      ethereum: 1.0,
    };

    const multiplier = multipliers[chain.toLowerCase()] || 1.0;
    return BigInt(Math.floor(Number(gas) * multiplier));
  }

  /**
   * Get recommended gas limit buffer for a chain
   */
  private getGasLimitBuffer(chain: string): number {
    const buffers: Record<string, number> = {
      ethereum: 10,
      arbitrum: 15,
      optimism: 15,
      polygon: 15,
      base: 15,
      avalanche: 10,
      bsc: 10,
      fantom: 15,
      linea: 15,
      scroll: 15,
      zksync: 20, // Higher buffer for ZK
      mantle: 15,
      blast: 15,
      mode: 15,
    };
    return buffers[chain.toLowerCase()] || 15;
  }

  /**
   * Estimate gas for OFT transfer
   */
  estimateOFTGas(dstChain: string, hasCompose: boolean = false): bigint {
    return this.estimateGasForReceive(dstChain, 64, {
      hasTokenTransfer: true,
      hasStorageWrites: 2, // Balance updates
      hasCompose,
    });
  }

  /**
   * Estimate gas for generic OApp message
   */
  estimateOAppGas(
    dstChain: string,
    payloadSize: number,
    expectedStorageWrites: number = 1
  ): bigint {
    return this.estimateGasForReceive(dstChain, payloadSize, {
      hasStorageWrites: expectedStorageWrites,
    });
  }
}

/**
 * Default destination gas calculator instance
 */
export const destinationGasCalculator = new DestinationGasCalculator();
