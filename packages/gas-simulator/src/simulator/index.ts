import { Address, Hex } from 'viem';
import {
  SimulatorConfig,
  GasEstimate,
  QuoteRequest,
  OFTQuoteRequest,
  OAppQuoteRequest,
  MultiPathwayRequest,
  MultiPathwayEstimate,
  MessageOptions,
  SimulationResult,
} from '../types/index.js';
import { QuoteAggregator } from './quote-aggregator.js';
import { ExecutionSimulator } from './execution-simulator.js';
import { getChainConfig, getSupportedChains } from '../constants/chains.js';
import { formatNativeAmount } from '../oracles/gas-price-oracle.js';

/**
 * Main Gas Simulator class
 * 
 * Provides comprehensive cross-chain gas estimation for LayerZero messages.
 * 
 * @example
 * ```typescript
 * const simulator = new GasSimulator({
 *   rpcUrls: { ethereum: 'https://...', arbitrum: 'https://...' }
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
 * ```
 */
export class GasSimulator {
  private config: SimulatorConfig;
  private quoteAggregator: QuoteAggregator;
  private executionSimulator?: ExecutionSimulator;

  constructor(config: SimulatorConfig) {
    this.config = {
      defaultBuffer: 15,
      enableSimulation: true,
      cacheTtlSeconds: 30,
      ...config,
    };

    this.quoteAggregator = new QuoteAggregator({
      rpcUrls: config.rpcUrls,
      cacheTtlSeconds: config.cacheTtlSeconds,
    });

    if (this.config.enableSimulation) {
      this.executionSimulator = new ExecutionSimulator({
        rpcUrls: config.rpcUrls,
      });
    }
  }

  /**
   * Estimate gas for a generic LayerZero message
   */
  async estimate(request: QuoteRequest): Promise<GasEstimate> {
    const estimate = await this.quoteAggregator.estimateGas(request);

    // Run simulation if enabled
    if (this.executionSimulator && request.srcOApp) {
      try {
        const simulation = await this.executionSimulator.simulateLzReceive({
          dstChain: request.dstChain.toString(),
          oappAddress: request.srcOApp,
          srcEid: getChainConfig(request.srcChain.toString())?.eid || 0,
          payload: typeof request.payload === 'string' ? request.payload : '0x',
          gasLimit: request.options.gasLimit,
        });
        estimate.simulation = simulation;

        // Update estimate if simulation provides better gas data
        if (simulation.success && simulation.gasUsed > request.options.gasLimit) {
          estimate.warnings.push(
            `Simulation suggests gas limit of ${simulation.gasUsed}, but ${request.options.gasLimit} was requested`
          );
        }
      } catch (error) {
        // Simulation failed, continue with estimate
        estimate.warnings.push('Execution simulation not available');
      }
    }

    return estimate;
  }

  /**
   * Estimate gas for OFT (Omnichain Fungible Token) transfer
   */
  async estimateOFTSend(request: OFTQuoteRequest): Promise<GasEstimate> {
    const estimate = await this.quoteAggregator.estimateOFTSend(request);

    // Simulate OFT receive if enabled
    if (this.executionSimulator) {
      try {
        const simulation = await this.executionSimulator.simulateOFTReceive({
          dstChain: request.dstChain.toString(),
          oftAddress: request.oftAddress,
          srcEid: getChainConfig(request.srcChain.toString())?.eid || 0,
          amount: request.amount,
          to: request.to,
        });
        estimate.simulation = simulation;
      } catch {
        estimate.warnings.push('OFT simulation not available');
      }
    }

    return estimate;
  }

  /**
   * Estimate gas for OApp message
   */
  async estimateOAppSend(request: OAppQuoteRequest): Promise<GasEstimate> {
    return this.quoteAggregator.estimateOAppSend(request);
  }

  /**
   * Estimate gas for multiple pathways from the same source
   */
  async estimateMultiPathway(request: MultiPathwayRequest): Promise<MultiPathwayEstimate> {
    return this.quoteAggregator.estimateMultiPathway(request);
  }

  /**
   * Get current gas prices for all supported chains
   */
  async getAllGasPrices(): Promise<Map<string, { chain: string; gasPrice: string; suggested: string }>> {
    const chains = getSupportedChains();
    const results = new Map();

    const prices = await Promise.all(
      chains.map(async (chain) => {
        try {
          const config = getChainConfig(chain);
          if (!config) return null;

          const estimate = await this.quoteAggregator.estimateGas({
            srcChain: chain,
            dstChain: chain === 'ethereum' ? 'arbitrum' : 'ethereum',
            options: { gasLimit: 100000n },
          });

          return {
            chain,
            gasPrice: formatNativeAmount(estimate.breakdown.sourceTx / 100000n, config.nativeToken),
            suggested: estimate.recommendedMsgValueFormatted,
          };
        } catch {
          return null;
        }
      })
    );

    for (const price of prices) {
      if (price) {
        results.set(price.chain, price);
      }
    }

    return results;
  }

  /**
   * Compare gas costs across multiple destination chains
   */
  async compareDestinations(
    srcChain: string,
    dstChains: string[],
    options: MessageOptions
  ): Promise<Array<{ chain: string; estimate: GasEstimate }>> {
    const results = await Promise.all(
      dstChains.map(async (dstChain) => {
        const estimate = await this.estimate({
          srcChain,
          dstChain,
          options,
        });
        return { chain: dstChain, estimate };
      })
    );

    // Sort by total cost
    return results.sort(
      (a, b) => Number(a.estimate.breakdown.total - b.estimate.breakdown.total)
    );
  }

  /**
   * Set custom RPC URL for a chain
   */
  setRpcUrl(chain: string, rpcUrl: string): void {
    this.quoteAggregator.setRpcUrl(chain, rpcUrl);
    if (this.executionSimulator) {
      this.executionSimulator.setRpcUrl(chain, rpcUrl);
    }
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.quoteAggregator.clearCache();
  }

  /**
   * Get list of supported chains
   */
  getSupportedChains(): string[] {
    return getSupportedChains();
  }
}

export { QuoteAggregator } from './quote-aggregator.js';
export { ExecutionSimulator } from './execution-simulator.js';
