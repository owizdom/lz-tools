import { HistoricalGasData } from '../types/index.js';
import { GasPriceOracle } from '../oracles/gas-price-oracle.js';
import { getDefaultBuffer } from '../constants/chains.js';

/**
 * Buffer recommendation based on pathway analysis
 */
export interface BufferRecommendation {
  /** Recommended buffer percentage */
  recommendedBuffer: number;
  /** Minimum safe buffer */
  minBuffer: number;
  /** Maximum suggested buffer */
  maxBuffer: number;
  /** Confidence level (0-1) */
  confidence: number;
  /** Factors affecting the recommendation */
  factors: BufferFactor[];
}

/**
 * Factor affecting buffer recommendation
 */
export interface BufferFactor {
  /** Factor name */
  name: string;
  /** Factor value */
  value: number;
  /** Impact on buffer (positive = increase) */
  impact: number;
  /** Description */
  description: string;
}

/**
 * Buffer recommender that analyzes pathway characteristics
 */
export class BufferRecommender {
  private gasPriceOracle: GasPriceOracle;

  constructor(gasPriceOracle?: GasPriceOracle) {
    this.gasPriceOracle = gasPriceOracle || new GasPriceOracle();
  }

  /**
   * Get buffer recommendation for a pathway
   */
  async recommend(
    srcChain: string,
    dstChain: string
  ): Promise<BufferRecommendation> {
    const factors: BufferFactor[] = [];

    // Get historical data for both chains
    let srcHistory: HistoricalGasData | undefined;
    let dstHistory: HistoricalGasData | undefined;

    try {
      [srcHistory, dstHistory] = await Promise.all([
        this.gasPriceOracle.getHistoricalData(srcChain),
        this.gasPriceOracle.getHistoricalData(dstChain),
      ]);
    } catch {
      // Use defaults if historical data unavailable
    }

    // Factor 1: Source chain volatility
    const srcVolatility = srcHistory?.volatilityPercent || 15;
    factors.push({
      name: 'Source Chain Volatility',
      value: srcVolatility,
      impact: srcVolatility * 0.3,
      description: `${srcChain} has ${srcVolatility.toFixed(1)}% gas price volatility`,
    });

    // Factor 2: Destination chain volatility
    const dstVolatility = dstHistory?.volatilityPercent || 15;
    factors.push({
      name: 'Destination Chain Volatility',
      value: dstVolatility,
      impact: dstVolatility * 0.5, // Destination volatility more important
      description: `${dstChain} has ${dstVolatility.toFixed(1)}% gas price volatility`,
    });

    // Factor 3: Cross-chain complexity
    const crossChainFactor = this.getCrossChainComplexity(srcChain, dstChain);
    factors.push({
      name: 'Cross-Chain Complexity',
      value: crossChainFactor,
      impact: crossChainFactor,
      description: this.getCrossChainDescription(srcChain, dstChain),
    });

    // Factor 4: Chain type mismatch
    const typeMismatch = this.getChainTypeMismatchFactor(srcChain, dstChain);
    if (typeMismatch > 0) {
      factors.push({
        name: 'Chain Type Mismatch',
        value: typeMismatch,
        impact: typeMismatch,
        description: 'Different chain types may have unpredictable gas behavior',
      });
    }

    // Calculate total buffer
    const totalImpact = factors.reduce((sum, f) => sum + f.impact, 0);
    const baseBuffer = Math.max(
      getDefaultBuffer(srcChain),
      getDefaultBuffer(dstChain)
    );

    const recommendedBuffer = Math.min(50, Math.max(10, baseBuffer + totalImpact));
    const minBuffer = Math.max(5, recommendedBuffer - 5);
    const maxBuffer = Math.min(60, recommendedBuffer + 10);

    // Calculate confidence based on data availability
    const confidence = srcHistory && dstHistory ? 0.8 : 0.5;

    return {
      recommendedBuffer: Math.round(recommendedBuffer),
      minBuffer: Math.round(minBuffer),
      maxBuffer: Math.round(maxBuffer),
      confidence,
      factors,
    };
  }

  /**
   * Get cross-chain complexity factor
   */
  private getCrossChainComplexity(srcChain: string, dstChain: string): number {
    // Same ecosystem (e.g., L2s on Ethereum)
    const ethereumL2s = ['arbitrum', 'optimism', 'base', 'linea', 'scroll', 'zksync', 'blast', 'mode'];
    
    const srcIsEthL2 = ethereumL2s.includes(srcChain.toLowerCase());
    const dstIsEthL2 = ethereumL2s.includes(dstChain.toLowerCase());
    const srcIsEth = srcChain.toLowerCase() === 'ethereum';
    const dstIsEth = dstChain.toLowerCase() === 'ethereum';

    // Same ecosystem = lower complexity
    if ((srcIsEthL2 && dstIsEthL2) || (srcIsEth && dstIsEthL2) || (srcIsEthL2 && dstIsEth)) {
      return 2;
    }

    // Alt L1 to Ethereum ecosystem
    const altL1s = ['polygon', 'avalanche', 'bsc', 'fantom', 'mantle'];
    const srcIsAlt = altL1s.includes(srcChain.toLowerCase());
    const dstIsAlt = altL1s.includes(dstChain.toLowerCase());

    if ((srcIsAlt && dstIsEthL2) || (srcIsEthL2 && dstIsAlt)) {
      return 5;
    }

    // Alt L1 to Alt L1
    if (srcIsAlt && dstIsAlt) {
      return 4;
    }

    // Default
    return 3;
  }

  /**
   * Get description for cross-chain complexity
   */
  private getCrossChainDescription(srcChain: string, dstChain: string): string {
    const complexity = this.getCrossChainComplexity(srcChain, dstChain);
    
    if (complexity <= 2) {
      return 'Same ecosystem transfer (lower complexity)';
    } else if (complexity <= 4) {
      return 'Cross-ecosystem transfer (moderate complexity)';
    } else {
      return 'Complex cross-ecosystem transfer';
    }
  }

  /**
   * Get chain type mismatch factor
   */
  private getChainTypeMismatchFactor(srcChain: string, dstChain: string): number {
    const zkChains = ['zksync', 'scroll', 'linea'];
    const srcIsZK = zkChains.includes(srcChain.toLowerCase());
    const dstIsZK = zkChains.includes(dstChain.toLowerCase());

    // ZK chains have different gas models
    if (srcIsZK !== dstIsZK) {
      return 3;
    }

    return 0;
  }
}

/**
 * Default buffer recommender instance
 */
export const bufferRecommender = new BufferRecommender();

/**
 * Quick function to get recommended buffer
 */
export async function getRecommendedBuffer(
  srcChain: string,
  dstChain: string
): Promise<number> {
  const recommendation = await bufferRecommender.recommend(srcChain, dstChain);
  return recommendation.recommendedBuffer;
}
