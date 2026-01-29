import { ChainConfig } from '../types/index.js';

/**
 * Chain configurations for gas simulation
 */
export const CHAIN_CONFIGS: Record<string, ChainConfig> = {
  ethereum: {
    name: 'ethereum',
    eid: 30101,
    rpcUrl: 'https://eth.llamarpc.com',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 12,
    chainType: 'evm',
    eip1559: true,
  },
  arbitrum: {
    name: 'arbitrum',
    eid: 30110,
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 0.25,
    chainType: 'evm',
    eip1559: true,
  },
  optimism: {
    name: 'optimism',
    eid: 30111,
    rpcUrl: 'https://mainnet.optimism.io',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
  polygon: {
    name: 'polygon',
    eid: 30109,
    rpcUrl: 'https://polygon-rpc.com',
    nativeToken: 'MATIC',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
  base: {
    name: 'base',
    eid: 30184,
    rpcUrl: 'https://mainnet.base.org',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
  avalanche: {
    name: 'avalanche',
    eid: 30106,
    rpcUrl: 'https://api.avax.network/ext/bc/C/rpc',
    nativeToken: 'AVAX',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
  bsc: {
    name: 'bsc',
    eid: 30102,
    rpcUrl: 'https://bsc-dataseed.binance.org',
    nativeToken: 'BNB',
    nativeDecimals: 18,
    blockTime: 3,
    chainType: 'evm',
    eip1559: false,
  },
  fantom: {
    name: 'fantom',
    eid: 30112,
    rpcUrl: 'https://rpc.ftm.tools',
    nativeToken: 'FTM',
    nativeDecimals: 18,
    blockTime: 1,
    chainType: 'evm',
    eip1559: false,
  },
  linea: {
    name: 'linea',
    eid: 30183,
    rpcUrl: 'https://rpc.linea.build',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
  scroll: {
    name: 'scroll',
    eid: 30214,
    rpcUrl: 'https://rpc.scroll.io',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 3,
    chainType: 'evm',
    eip1559: true,
  },
  zksync: {
    name: 'zksync',
    eid: 30165,
    rpcUrl: 'https://mainnet.era.zksync.io',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 1,
    chainType: 'evm',
    eip1559: true,
  },
  mantle: {
    name: 'mantle',
    eid: 30181,
    rpcUrl: 'https://rpc.mantle.xyz',
    nativeToken: 'MNT',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
  blast: {
    name: 'blast',
    eid: 30243,
    rpcUrl: 'https://rpc.blast.io',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
  mode: {
    name: 'mode',
    eid: 30260,
    rpcUrl: 'https://mainnet.mode.network',
    nativeToken: 'ETH',
    nativeDecimals: 18,
    blockTime: 2,
    chainType: 'evm',
    eip1559: true,
  },
};

/**
 * LayerZero Endpoint V2 addresses
 */
export const ENDPOINT_ADDRESSES: Record<string, string> = {
  ethereum: '0x1a44076050125825900e736c501f859c50fE728c',
  arbitrum: '0x1a44076050125825900e736c501f859c50fE728c',
  optimism: '0x1a44076050125825900e736c501f859c50fE728c',
  polygon: '0x1a44076050125825900e736c501f859c50fE728c',
  base: '0x1a44076050125825900e736c501f859c50fE728c',
  avalanche: '0x1a44076050125825900e736c501f859c50fE728c',
  bsc: '0x1a44076050125825900e736c501f859c50fE728c',
  fantom: '0x1a44076050125825900e736c501f859c50fE728c',
  linea: '0x1a44076050125825900e736c501f859c50fE728c',
  scroll: '0x1a44076050125825900e736c501f859c50fE728c',
  zksync: '0xd07C30aF3Ff30D96BDc9c6044958230Eb797DDBF',
  mantle: '0x1a44076050125825900e736c501f859c50fE728c',
  blast: '0x1a44076050125825900e736c501f859c50fE728c',
  mode: '0x1a44076050125825900e736c501f859c50fE728c',
};

/**
 * Default gas buffers per chain based on historical volatility
 */
export const DEFAULT_GAS_BUFFERS: Record<string, number> = {
  ethereum: 20, // 20% buffer - high volatility
  arbitrum: 15,
  optimism: 15,
  polygon: 25, // Higher volatility
  base: 15,
  avalanche: 20,
  bsc: 10, // Lower volatility
  fantom: 20,
  linea: 15,
  scroll: 15,
  zksync: 20,
  mantle: 15,
  blast: 15,
  mode: 15,
  default: 15,
};

/**
 * Get chain config by name or EID
 */
export function getChainConfig(chainId: string | number): ChainConfig | undefined {
  if (typeof chainId === 'number') {
    return Object.values(CHAIN_CONFIGS).find((c) => c.eid === chainId);
  }
  return CHAIN_CONFIGS[chainId.toLowerCase()];
}

/**
 * Get all supported chain names
 */
export function getSupportedChains(): string[] {
  return Object.keys(CHAIN_CONFIGS);
}

/**
 * Get default gas buffer for a chain
 */
export function getDefaultBuffer(chain: string): number {
  return DEFAULT_GAS_BUFFERS[chain.toLowerCase()] || DEFAULT_GAS_BUFFERS.default;
}
