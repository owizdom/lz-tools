import {
  createPublicClient,
  http,
  formatGwei,
  PublicClient,
  Transport,
  Chain,
} from 'viem';
import { GasPrice, ChainConfig, HistoricalGasData } from '../types/index.js';
import { getChainConfig, getDefaultBuffer } from '../constants/chains.js';

/**
 * Gas price cache entry
 */
interface CacheEntry {
  price: GasPrice;
  expiresAt: number;
}

/**
 * Multi-chain gas price oracle
 */
export class GasPriceOracle {
  private clients: Map<string, PublicClient<Transport, Chain | undefined>>;
  private cache: Map<string, CacheEntry>;
  private cacheTtlMs: number;
  private rpcOverrides: Record<string, string>;

  constructor(options: {
    rpcUrls?: Record<string, string>;
    cacheTtlSeconds?: number;
  } = {}) {
    this.clients = new Map();
    this.cache = new Map();
    this.cacheTtlMs = (options.cacheTtlSeconds || 30) * 1000;
    this.rpcOverrides = options.rpcUrls || {};
  }

  /**
   * Get or create a client for a chain
   */
  private getClient(chain: string): PublicClient<Transport, Chain | undefined> {
    let client = this.clients.get(chain);
    if (!client) {
      const config = getChainConfig(chain);
      if (!config) {
        throw new Error(`Unknown chain: ${chain}`);
      }
      const rpcUrl = this.rpcOverrides[chain] || config.rpcUrl;
      client = createPublicClient({
        transport: http(rpcUrl),
      });
      this.clients.set(chain, client);
    }
    return client;
  }

  /**
   * Get current gas price for a chain
   */
  async getGasPrice(chain: string): Promise<GasPrice> {
    // Check cache
    const cached = this.cache.get(chain);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.price;
    }

    const config = getChainConfig(chain);
    if (!config) {
      throw new Error(`Unknown chain: ${chain}`);
    }

    const client = this.getClient(chain);

    let baseFee: bigint | undefined;
    let maxPriorityFee: bigint | undefined;
    let gasPrice: bigint;

    try {
      if (config.eip1559) {
        // Get EIP-1559 fees
        const feeData = await client.estimateFeesPerGas();
        baseFee = feeData.maxFeePerGas;
        maxPriorityFee = feeData.maxPriorityFeePerGas;
        gasPrice = (baseFee || 0n) + (maxPriorityFee || 0n);
      } else {
        // Get legacy gas price
        gasPrice = await client.getGasPrice();
      }
    } catch (error) {
      // Fallback to legacy gas price
      gasPrice = await client.getGasPrice();
    }

    // Calculate suggested price with buffer
    const buffer = getDefaultBuffer(chain);
    const bufferMultiplier = BigInt(100 + buffer);
    const suggestedGasPrice = (gasPrice * bufferMultiplier) / 100n;

    const price: GasPrice = {
      chain,
      timestamp: new Date(),
      baseFee,
      maxPriorityFee,
      gasPrice,
      suggestedGasPrice,
    };

    // Cache the result
    this.cache.set(chain, {
      price,
      expiresAt: Date.now() + this.cacheTtlMs,
    });

    return price;
  }

  /**
   * Get gas prices for multiple chains
   */
  async getMultipleGasPrices(chains: string[]): Promise<Map<string, GasPrice>> {
    const results = new Map<string, GasPrice>();
    
    // Fetch in parallel
    const promises = chains.map(async (chain) => {
      try {
        const price = await this.getGasPrice(chain);
        results.set(chain, price);
      } catch (error) {
        console.error(`Failed to get gas price for ${chain}:`, error);
      }
    });

    await Promise.all(promises);
    return results;
  }

  /**
   * Calculate historical gas data for buffer recommendations
   * Note: This is a simplified implementation. In production, you'd
   * fetch actual historical data from an API or indexer.
   */
  async getHistoricalData(
    chain: string,
    periodHours: number = 24
  ): Promise<HistoricalGasData> {
    const config = getChainConfig(chain);
    if (!config) {
      throw new Error(`Unknown chain: ${chain}`);
    }

    // Get current price as baseline
    const currentPrice = await this.getGasPrice(chain);
    
    // Simulated historical data based on typical volatility patterns
    // In production, this would fetch from LayerZero Scan API or other sources
    const volatilityMultiplier = getChainVolatilityMultiplier(chain);
    const avgGasPrice = currentPrice.gasPrice;
    const stdDev = (avgGasPrice * BigInt(Math.floor(volatilityMultiplier * 100))) / 1000n;
    
    const minGasPrice = avgGasPrice - stdDev * 2n;
    const maxGasPrice = avgGasPrice + stdDev * 3n;
    
    const volatilityPercent = Number((stdDev * 100n) / avgGasPrice);
    const recommendedBuffer = Math.max(10, Math.min(50, volatilityPercent * 2));

    return {
      chain,
      periodHours,
      avgGasPrice,
      minGasPrice: minGasPrice > 0n ? minGasPrice : 1n,
      maxGasPrice,
      stdDev,
      volatilityPercent,
      recommendedBuffer: Math.round(recommendedBuffer),
    };
  }

  /**
   * Clear the cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Set custom RPC URL for a chain
   */
  setRpcUrl(chain: string, rpcUrl: string): void {
    this.rpcOverrides[chain] = rpcUrl;
    // Clear client so it gets recreated with new URL
    this.clients.delete(chain);
  }
}

/**
 * Get volatility multiplier for a chain (simplified heuristic)
 */
function getChainVolatilityMultiplier(chain: string): number {
  const volatilityMap: Record<string, number> = {
    ethereum: 0.15, // 15% typical volatility
    arbitrum: 0.12,
    optimism: 0.12,
    polygon: 0.20, // Higher volatility
    base: 0.12,
    avalanche: 0.15,
    bsc: 0.08, // More stable
    fantom: 0.18,
    linea: 0.12,
    scroll: 0.12,
    zksync: 0.15,
    mantle: 0.12,
    blast: 0.12,
    mode: 0.12,
  };
  return volatilityMap[chain.toLowerCase()] || 0.15;
}

/**
 * Format gas price for display
 */
export function formatGasPrice(price: bigint, decimals: number = 9): string {
  return `${formatGwei(price)} gwei`;
}

/**
 * Format native token amount for display
 */
export function formatNativeAmount(
  amount: bigint,
  symbol: string,
  decimals: number = 18
): string {
  const formatted = Number(amount) / Math.pow(10, decimals);
  if (formatted < 0.0001) {
    return `<0.0001 ${symbol}`;
  }
  return `${formatted.toFixed(6)} ${symbol}`;
}
