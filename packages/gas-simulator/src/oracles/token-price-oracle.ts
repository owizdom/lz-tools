/**
 * Token price oracle for USD conversion
 * 
 * Note: In production, this would integrate with price feeds like
 * CoinGecko, CoinMarketCap, or on-chain oracles like Chainlink.
 * This implementation uses hardcoded approximate values for demonstration.
 */

/**
 * Token price in USD
 */
export interface TokenPrice {
  symbol: string;
  priceUsd: number;
  timestamp: Date;
}

/**
 * Cache entry for token price
 */
interface PriceCache {
  price: TokenPrice;
  expiresAt: number;
}

/**
 * Token price oracle
 */
export class TokenPriceOracle {
  private cache: Map<string, PriceCache>;
  private cacheTtlMs: number;

  constructor(cacheTtlSeconds: number = 60) {
    this.cache = new Map();
    this.cacheTtlMs = cacheTtlSeconds * 1000;
  }

  /**
   * Get token price in USD
   */
  async getPrice(symbol: string): Promise<TokenPrice> {
    const normalizedSymbol = symbol.toUpperCase();
    
    // Check cache
    const cached = this.cache.get(normalizedSymbol);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.price;
    }

    // Get price (in production, this would call an API)
    const priceUsd = await this.fetchPrice(normalizedSymbol);
    
    const price: TokenPrice = {
      symbol: normalizedSymbol,
      priceUsd,
      timestamp: new Date(),
    };

    // Cache
    this.cache.set(normalizedSymbol, {
      price,
      expiresAt: Date.now() + this.cacheTtlMs,
    });

    return price;
  }

  /**
   * Fetch price from source (simplified implementation)
   */
  private async fetchPrice(symbol: string): Promise<number> {
    // Approximate prices - in production, use a real price API
    const approximatePrices: Record<string, number> = {
      ETH: 3200,
      MATIC: 0.85,
      AVAX: 35,
      BNB: 580,
      FTM: 0.65,
      MNT: 0.80,
      SOL: 180,
      APT: 12,
    };

    return approximatePrices[symbol] || 1;
  }

  /**
   * Convert native amount to USD
   */
  async toUsd(
    amount: bigint,
    symbol: string,
    decimals: number = 18
  ): Promise<number> {
    const price = await this.getPrice(symbol);
    const amountNumber = Number(amount) / Math.pow(10, decimals);
    return amountNumber * price.priceUsd;
  }

  /**
   * Convert between native tokens
   */
  async convert(
    amount: bigint,
    fromSymbol: string,
    toSymbol: string,
    fromDecimals: number = 18,
    toDecimals: number = 18
  ): Promise<bigint> {
    const fromPrice = await this.getPrice(fromSymbol);
    const toPrice = await this.getPrice(toSymbol);
    
    const amountUsd = (Number(amount) / Math.pow(10, fromDecimals)) * fromPrice.priceUsd;
    const toAmount = amountUsd / toPrice.priceUsd;
    
    return BigInt(Math.floor(toAmount * Math.pow(10, toDecimals)));
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}

/**
 * Format USD amount
 */
export function formatUsd(amount: number): string {
  if (amount < 0.01) {
    return '<$0.01';
  }
  return `$${amount.toFixed(2)}`;
}
