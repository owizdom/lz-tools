import { Address } from 'viem';
import { ChainConfig } from '../types/index.js';

/**
 * LayerZero V2 Endpoint addresses per chain
 * Source: https://docs.layerzero.network/v2/deployments/deployed-contracts
 */
export const ENDPOINT_V2_ADDRESSES: Record<string, Address> = {
  // Mainnets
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
  
  // Testnets
  'ethereum-sepolia': '0x6EDCE65403992e310A62460808c4b910D972f10f',
  'arbitrum-sepolia': '0x6EDCE65403992e310A62460808c4b910D972f10f',
  'optimism-sepolia': '0x6EDCE65403992e310A62460808c4b910D972f10f',
  'base-sepolia': '0x6EDCE65403992e310A62460808c4b910D972f10f',
  'polygon-amoy': '0x6EDCE65403992e310A62460808c4b910D972f10f',
};

/**
 * LayerZero Endpoint IDs per chain
 * Source: https://docs.layerzero.network/v2/deployments/deployed-contracts
 */
export const ENDPOINT_IDS: Record<string, number> = {
  // Mainnets
  ethereum: 30101,
  arbitrum: 30110,
  optimism: 30111,
  polygon: 30109,
  base: 30184,
  avalanche: 30106,
  bsc: 30102,
  fantom: 30112,
  linea: 30183,
  scroll: 30214,
  zksync: 30165,
  mantle: 30181,
  blast: 30243,
  mode: 30260,
  
  // Testnets
  'ethereum-sepolia': 40161,
  'arbitrum-sepolia': 40231,
  'optimism-sepolia': 40232,
  'base-sepolia': 40245,
  'polygon-amoy': 40267,
};

/**
 * Default RPC URLs (users should override with their own)
 */
export const DEFAULT_RPC_URLS: Record<string, string> = {
  // Mainnets (public RPCs - rate limited)
  ethereum: 'https://eth.llamarpc.com',
  arbitrum: 'https://arb1.arbitrum.io/rpc',
  optimism: 'https://mainnet.optimism.io',
  polygon: 'https://polygon-rpc.com',
  base: 'https://mainnet.base.org',
  avalanche: 'https://api.avax.network/ext/bc/C/rpc',
  bsc: 'https://bsc-dataseed.binance.org',
  fantom: 'https://rpc.ftm.tools',
  linea: 'https://rpc.linea.build',
  scroll: 'https://rpc.scroll.io',
  zksync: 'https://mainnet.era.zksync.io',
  mantle: 'https://rpc.mantle.xyz',
  blast: 'https://rpc.blast.io',
  mode: 'https://mainnet.mode.network',
  
  // Testnets
  'ethereum-sepolia': 'https://rpc.sepolia.org',
  'arbitrum-sepolia': 'https://sepolia-rollup.arbitrum.io/rpc',
  'optimism-sepolia': 'https://sepolia.optimism.io',
  'base-sepolia': 'https://sepolia.base.org',
  'polygon-amoy': 'https://rpc-amoy.polygon.technology',
};

/**
 * Block explorer URLs
 */
export const EXPLORER_URLS: Record<string, string> = {
  ethereum: 'https://etherscan.io',
  arbitrum: 'https://arbiscan.io',
  optimism: 'https://optimistic.etherscan.io',
  polygon: 'https://polygonscan.com',
  base: 'https://basescan.org',
  avalanche: 'https://snowtrace.io',
  bsc: 'https://bscscan.com',
  fantom: 'https://ftmscan.com',
  linea: 'https://lineascan.build',
  scroll: 'https://scrollscan.com',
  zksync: 'https://explorer.zksync.io',
  mantle: 'https://explorer.mantle.xyz',
  blast: 'https://blastscan.io',
  mode: 'https://explorer.mode.network',
  'ethereum-sepolia': 'https://sepolia.etherscan.io',
  'arbitrum-sepolia': 'https://sepolia.arbiscan.io',
  'optimism-sepolia': 'https://sepolia-optimism.etherscan.io',
  'base-sepolia': 'https://sepolia.basescan.org',
  'polygon-amoy': 'https://amoy.polygonscan.com',
};

/**
 * Get chain configuration by name
 */
export function getChainConfig(chainName: string, rpcUrl?: string): ChainConfig {
  const normalizedName = chainName.toLowerCase();
  
  const eid = ENDPOINT_IDS[normalizedName];
  if (!eid) {
    throw new Error(`Unknown chain: ${chainName}. Supported chains: ${Object.keys(ENDPOINT_IDS).join(', ')}`);
  }
  
  const endpointAddress = ENDPOINT_V2_ADDRESSES[normalizedName];
  if (!endpointAddress) {
    throw new Error(`No EndpointV2 address for chain: ${chainName}`);
  }
  
  return {
    name: normalizedName,
    eid,
    rpcUrl: rpcUrl || DEFAULT_RPC_URLS[normalizedName] || '',
    endpointAddress,
    explorerUrl: EXPLORER_URLS[normalizedName],
  };
}

/**
 * Get all supported chain names
 */
export function getSupportedChains(): string[] {
  return Object.keys(ENDPOINT_IDS);
}

/**
 * Zero address constant
 */
export const ZERO_ADDRESS: Address = '0x0000000000000000000000000000000000000000';

/**
 * Default library marker address
 */
export const DEFAULT_LIB_ADDRESS: Address = '0x0000000000000000000000000000000000000000';
