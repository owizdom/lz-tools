import { Address, Hex } from 'viem';
import {
  QuoteRequest,
  GasEstimate,
  CostBreakdown,
  MessageOptions,
  OFTQuoteRequest,
  OAppQuoteRequest,
  MultiPathwayRequest,
  MultiPathwayEstimate,
} from '../types/index.js';
import { GasPriceOracle, formatNativeAmount } from '../oracles/gas-price-oracle.js';
import { TokenPriceOracle, formatUsd } from '../oracles/token-price-oracle.js';
import { dvnFeeCalculator } from '../calculators/dvn-fee-calculator.js';
import { executorFeeCalculator } from '../calculators/executor-fee-calculator.js';
import { destinationGasCalculator } from '../calculators/destination-gas-calculator.js';
import { getChainConfig, getDefaultBuffer } from '../constants/chains.js';

/**
 * Aggregates all fee components to provide comprehensive gas estimates
 */
export class QuoteAggregator {
  private gasPriceOracle: GasPriceOracle;
  private tokenPriceOracle: TokenPriceOracle;

  constructor(options: {
    rpcUrls?: Record<string, string>;
    cacheTtlSeconds?: number;
  } = {}) {
    this.gasPriceOracle = new GasPriceOracle(options);
    this.tokenPriceOracle = new TokenPriceOracle(options.cacheTtlSeconds);
  }

  /**
   * Get comprehensive gas estimate for a cross-chain message
   */
  async estimateGas(request: QuoteRequest): Promise<GasEstimate> {
    const srcChain = this.normalizeChainId(request.srcChain);
    const dstChain = this.normalizeChainId(request.dstChain);

    const srcConfig = getChainConfig(srcChain);
    const dstConfig = getChainConfig(dstChain);

    if (!srcConfig || !dstConfig) {
      throw new Error(`Unknown chain: ${srcChain} or ${dstChain}`);
    }

    // Get gas prices for both chains
    const [srcGasPrice, dstGasPrice] = await Promise.all([
      this.gasPriceOracle.getGasPrice(srcChain),
      this.gasPriceOracle.getGasPrice(dstChain),
    ]);

    // Calculate payload size
    const payloadSize = this.getPayloadSize(request.payload);

    // Calculate source transaction cost
    const sourceTxGas = this.estimateSourceTxGas(payloadSize);
    const sourceTx = sourceTxGas * srcGasPrice.suggestedGasPrice;

    // Calculate DVN fees
    const dvnEstimate = await dvnFeeCalculator.estimateFees(
      srcChain,
      dstChain,
      payloadSize
    );
    const dvnFees = dvnEstimate.totalFee;

    // Calculate executor fees
    const executorEstimate = await executorFeeCalculator.estimateFees(
      srcChain,
      dstChain,
      request.options.gasLimit,
      dstGasPrice.suggestedGasPrice,
      request.options.nativeValue
    );
    const executorFees = executorEstimate.fee;

    // Calculate destination gas cost
    const dstGasEstimate = destinationGasCalculator.calculateGasCost(
      dstChain,
      request.options.gasLimit,
      dstGasPrice.suggestedGasPrice
    );
    const destinationGas = dstGasEstimate.gasCost;

    // Total cost
    const total = sourceTx + dvnFees + executorFees + destinationGas;

    // Get recommended buffer
    const recommendedBuffer = await this.calculateRecommendedBuffer(srcChain, dstChain);

    // Calculate recommended msg.value with buffer
    const recommendedMsgValue = (total * BigInt(100 + recommendedBuffer)) / 100n;

    // Calculate USD value if possible
    let totalUsd: number | undefined;
    try {
      totalUsd = await this.tokenPriceOracle.toUsd(
        total,
        srcConfig.nativeToken,
        srcConfig.nativeDecimals
      );
    } catch {
      // USD conversion not available
    }

    // Check for warnings
    const warnings: string[] = [];
    if (request.options.gasLimit < 50000n) {
      warnings.push('Gas limit is very low, transaction may fail');
    }
    if (recommendedBuffer > 25) {
      warnings.push(`High gas volatility detected, using ${recommendedBuffer}% buffer`);
    }

    const breakdown: CostBreakdown = {
      sourceTx,
      dvnFees,
      executorFees,
      destinationGas,
      total,
      totalUsd,
    };

    return {
      srcChain,
      dstChain,
      breakdown,
      totalCostFormatted: formatNativeAmount(total, srcConfig.nativeToken),
      recommendedBuffer,
      recommendedMsgValue,
      recommendedMsgValueFormatted: formatNativeAmount(
        recommendedMsgValue,
        srcConfig.nativeToken
      ),
      timestamp: new Date(),
      warnings,
    };
  }

  /**
   * Estimate gas for OFT transfer
   */
  async estimateOFTSend(request: OFTQuoteRequest): Promise<GasEstimate> {
    const dstChain = this.normalizeChainId(request.dstChain);
    
    // Estimate gas for OFT receive
    const gasLimit = destinationGasCalculator.estimateOFTGas(
      dstChain,
      !!request.composeMsg
    );

    return this.estimateGas({
      srcChain: request.srcChain,
      dstChain: request.dstChain,
      srcOApp: request.oftAddress,
      payload: request.composeMsg || 64, // OFT payload is ~64 bytes
      options: {
        gasLimit,
        hasCompose: !!request.composeMsg,
        composeGasLimit: request.composeMsg ? 100000n : undefined,
      },
    });
  }

  /**
   * Estimate gas for OApp message
   */
  async estimateOAppSend(request: OAppQuoteRequest): Promise<GasEstimate> {
    const payloadSize = request.payload ? (request.payload.length - 2) / 2 : 100;
    const dstChain = this.normalizeChainId(request.dstChain);

    const gasLimit = destinationGasCalculator.estimateOAppGas(dstChain, payloadSize);

    return this.estimateGas({
      srcChain: request.srcChain,
      dstChain: request.dstChain,
      srcOApp: request.oappAddress,
      payload: request.payload,
      options: {
        gasLimit,
      },
    });
  }

  /**
   * Estimate gas for multiple pathways
   */
  async estimateMultiPathway(request: MultiPathwayRequest): Promise<MultiPathwayEstimate> {
    const srcChain = this.normalizeChainId(request.srcChain);
    const srcConfig = getChainConfig(srcChain);

    if (!srcConfig) {
      throw new Error(`Unknown chain: ${srcChain}`);
    }

    const estimates: Record<string, GasEstimate> = {};
    let totalCost = 0n;

    // Estimate each pathway in parallel
    const results = await Promise.all(
      request.dstChains.map(async (dstChain) => {
        const estimate = await this.estimateGas({
          srcChain: request.srcChain,
          dstChain,
          options: request.options,
        });
        return { dstChain: this.normalizeChainId(dstChain), estimate };
      })
    );

    for (const { dstChain, estimate } of results) {
      estimates[dstChain] = estimate;
      totalCost += estimate.recommendedMsgValue;
    }

    return {
      srcChain,
      estimates,
      totalCost,
      totalCostFormatted: formatNativeAmount(totalCost, srcConfig.nativeToken),
      timestamp: new Date(),
    };
  }

  /**
   * Estimate source transaction gas
   */
  private estimateSourceTxGas(payloadSize: number): bigint {
    // Base gas for lzSend call
    const baseGas = 100000n;
    // Additional gas per payload byte
    const perByte = 16n;
    return baseGas + perByte * BigInt(payloadSize);
  }

  /**
   * Get payload size from payload or estimate
   */
  private getPayloadSize(payload?: Hex | number): number {
    if (typeof payload === 'number') {
      return payload;
    }
    if (typeof payload === 'string') {
      return (payload.length - 2) / 2; // Remove 0x prefix
    }
    return 100; // Default estimate
  }

  /**
   * Calculate recommended buffer based on historical volatility
   */
  private async calculateRecommendedBuffer(
    srcChain: string,
    dstChain: string
  ): Promise<number> {
    try {
      const [srcHistory, dstHistory] = await Promise.all([
        this.gasPriceOracle.getHistoricalData(srcChain),
        this.gasPriceOracle.getHistoricalData(dstChain),
      ]);

      // Use the higher volatility as basis
      const maxVolatility = Math.max(
        srcHistory.recommendedBuffer,
        dstHistory.recommendedBuffer
      );

      // Add cross-chain premium
      return Math.min(50, maxVolatility + 5);
    } catch {
      // Fallback to default buffer
      return Math.max(
        getDefaultBuffer(srcChain),
        getDefaultBuffer(dstChain)
      );
    }
  }

  /**
   * Normalize chain ID to chain name
   */
  private normalizeChainId(chainId: string | number): string {
    if (typeof chainId === 'number') {
      const config = getChainConfig(chainId);
      if (!config) {
        throw new Error(`Unknown chain EID: ${chainId}`);
      }
      return config.name;
    }
    return chainId.toLowerCase();
  }

  /**
   * Set custom RPC URL for a chain
   */
  setRpcUrl(chain: string, rpcUrl: string): void {
    this.gasPriceOracle.setRpcUrl(chain, rpcUrl);
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.gasPriceOracle.clearCache();
    this.tokenPriceOracle.clearCache();
  }
}
