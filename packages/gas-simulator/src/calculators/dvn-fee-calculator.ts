import { Address } from 'viem';
import { getChainConfig } from '../constants/chains.js';

/**
 * DVN fee estimate
 */
export interface DVNFeeEstimate {
  /** Total DVN fees */
  totalFee: bigint;
  /** Per-DVN breakdown */
  perDvn: Array<{
    dvnAddress: Address;
    fee: bigint;
  }>;
}

/**
 * Calculate DVN verification fees
 * 
 * Note: In production, this would query the actual DVN fee oracles.
 * DVN fees depend on:
 * - Source and destination chains
 * - Message size
 * - Current gas prices
 * - DVN-specific pricing
 */
export class DVNFeeCalculator {
  /**
   * Estimate DVN fees for a pathway
   */
  async estimateFees(
    srcChain: string,
    dstChain: string,
    payloadSize: number,
    dvnAddresses?: Address[]
  ): Promise<DVNFeeEstimate> {
    const srcConfig = getChainConfig(srcChain);
    const dstConfig = getChainConfig(dstChain);

    if (!srcConfig || !dstConfig) {
      throw new Error(`Unknown chain: ${srcChain} or ${dstChain}`);
    }

    // Base DVN fee estimation
    // In production, query the DVN worker contracts for actual fees
    const baseFee = this.calculateBaseDVNFee(srcChain, dstChain, payloadSize);

    // If specific DVNs provided, estimate per-DVN
    if (dvnAddresses && dvnAddresses.length > 0) {
      const perDvn = dvnAddresses.map((addr) => ({
        dvnAddress: addr,
        fee: baseFee,
      }));
      return {
        totalFee: baseFee * BigInt(dvnAddresses.length),
        perDvn,
      };
    }

    // Default: assume 2 DVNs (common setup)
    return {
      totalFee: baseFee * 2n,
      perDvn: [],
    };
  }

  /**
   * Calculate base DVN fee based on pathway and payload size
   */
  private calculateBaseDVNFee(
    srcChain: string,
    dstChain: string,
    payloadSize: number
  ): bigint {
    // Base fee varies by pathway complexity
    // These are approximate values - real values come from DVN oracles
    
    // Base fee in source chain native token (wei equivalent)
    let baseFeeGwei = 0.001; // ~0.001 gwei base

    // Adjust for destination chain type
    const dstConfig = getChainConfig(dstChain);
    if (dstConfig) {
      // Higher fees for certain chains
      if (['ethereum'].includes(dstChain)) {
        baseFeeGwei *= 2;
      } else if (['zksync', 'scroll', 'linea'].includes(dstChain)) {
        baseFeeGwei *= 1.5;
      }
    }

    // Adjust for payload size (larger payloads = higher fees)
    const sizeMultiplier = 1 + Math.floor(payloadSize / 1000) * 0.1;
    baseFeeGwei *= sizeMultiplier;

    // Convert to wei (18 decimals)
    const feeWei = BigInt(Math.floor(baseFeeGwei * 1e18));

    return feeWei;
  }
}

/**
 * Default DVN fee calculator instance
 */
export const dvnFeeCalculator = new DVNFeeCalculator();
