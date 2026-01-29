import { getChainConfig } from '../constants/chains.js';

/**
 * Executor fee estimate
 */
export interface ExecutorFeeEstimate {
  /** Executor fee in source native token */
  fee: bigint;
  /** Breakdown of fee components */
  breakdown: {
    /** Base fee */
    baseFee: bigint;
    /** Gas price premium */
    gasPremium: bigint;
    /** Value handling fee (if native value sent) */
    valueHandlingFee: bigint;
  };
}

/**
 * Calculate executor fees for message delivery
 * 
 * Executor fees cover:
 * - Base execution cost
 * - Destination gas at estimated prices
 * - Risk premium for gas price volatility
 * - Native value handling (if applicable)
 */
export class ExecutorFeeCalculator {
  /**
   * Estimate executor fees for a pathway
   */
  async estimateFees(
    srcChain: string,
    dstChain: string,
    gasLimit: bigint,
    dstGasPrice: bigint,
    nativeValue: bigint = 0n
  ): Promise<ExecutorFeeEstimate> {
    const srcConfig = getChainConfig(srcChain);
    const dstConfig = getChainConfig(dstChain);

    if (!srcConfig || !dstConfig) {
      throw new Error(`Unknown chain: ${srcChain} or ${dstChain}`);
    }

    // Base executor fee (operational cost)
    const baseFee = this.calculateBaseFee(srcChain, dstChain);

    // Gas premium (markup on destination gas)
    // Executors charge ~10-20% premium to cover gas price volatility
    const premiumPercent = this.getExecutorPremium(dstChain);
    const estimatedDstGas = gasLimit * dstGasPrice;
    const gasPremium = (estimatedDstGas * BigInt(premiumPercent)) / 100n;

    // Value handling fee (if sending native value)
    let valueHandlingFee = 0n;
    if (nativeValue > 0n) {
      // Typically 0.1-0.5% of value transferred
      valueHandlingFee = (nativeValue * 5n) / 1000n; // 0.5%
    }

    const totalFee = baseFee + gasPremium + valueHandlingFee;

    return {
      fee: totalFee,
      breakdown: {
        baseFee,
        gasPremium,
        valueHandlingFee,
      },
    };
  }

  /**
   * Calculate base executor fee
   */
  private calculateBaseFee(srcChain: string, dstChain: string): bigint {
    // Base fee varies by pathway
    // More expensive for cross-ecosystem transfers
    
    const srcConfig = getChainConfig(srcChain);
    const dstConfig = getChainConfig(dstChain);

    if (!srcConfig || !dstConfig) {
      return BigInt(1e15); // Default 0.001 ETH equivalent
    }

    // Same native token = lower base fee
    if (srcConfig.nativeToken === dstConfig.nativeToken) {
      return BigInt(5e14); // 0.0005 ETH
    }

    // Cross-token = higher base fee (exchange risk)
    return BigInt(1e15); // 0.001 ETH
  }

  /**
   * Get executor premium percentage for a destination chain
   */
  private getExecutorPremium(dstChain: string): number {
    // Higher premium for volatile chains
    const premiums: Record<string, number> = {
      ethereum: 15,
      arbitrum: 12,
      optimism: 12,
      polygon: 18, // Higher volatility
      base: 12,
      avalanche: 15,
      bsc: 10,
      fantom: 18,
      linea: 12,
      scroll: 12,
      zksync: 15,
      mantle: 12,
      blast: 12,
      mode: 12,
    };
    return premiums[dstChain.toLowerCase()] || 15;
  }
}

/**
 * Default executor fee calculator instance
 */
export const executorFeeCalculator = new ExecutorFeeCalculator();
