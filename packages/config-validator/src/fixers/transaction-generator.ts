import { Address, Hex, encodeFunctionData, encodeAbiParameters } from 'viem';
import { ValidationReport, ValidationIssue } from '../types/index.js';
import { addressToBytes32 } from '../readers/oapp-reader.js';

/**
 * Generated transaction for fixing a configuration issue
 */
export interface FixTransaction {
  /** Target contract address */
  to: Address;
  /** Encoded function call data */
  data: Hex;
  /** Human-readable description */
  description: string;
  /** Original validation issue */
  issue: ValidationIssue;
  /** Chain where transaction should be executed */
  chain: string;
  /** Estimated gas (if available) */
  estimatedGas?: bigint;
}

/**
 * Batch of fix transactions for a single chain
 */
export interface ChainFixBatch {
  chain: string;
  transactions: FixTransaction[];
}

/**
 * Extract fix transactions from a validation report
 */
export function extractFixTransactions(report: ValidationReport): FixTransaction[] {
  const transactions: FixTransaction[] = [];

  for (const result of report.results) {
    for (const issue of result.issues) {
      if (issue.fixTransaction) {
        // Parse chain from pathway (e.g., "ethereum -> arbitrum" -> "ethereum")
        const chain = issue.pathway.split(' -> ')[0] || 'unknown';

        transactions.push({
          to: issue.fixTransaction.to,
          data: issue.fixTransaction.data,
          description: issue.fixTransaction.description,
          issue,
          chain,
        });
      }
    }
  }

  return transactions;
}

/**
 * Group fix transactions by chain
 */
export function groupByChain(transactions: FixTransaction[]): ChainFixBatch[] {
  const byChain = new Map<string, FixTransaction[]>();

  for (const tx of transactions) {
    const existing = byChain.get(tx.chain) || [];
    existing.push(tx);
    byChain.set(tx.chain, existing);
  }

  return Array.from(byChain.entries()).map(([chain, transactions]) => ({
    chain,
    transactions,
  }));
}

/**
 * Generate setPeer transaction data
 */
export function generateSetPeerTx(
  oappAddress: Address,
  dstEid: number,
  peerAddress: Address
): { to: Address; data: Hex } {
  // setPeer(uint32 _eid, bytes32 _peer)
  const data = encodeFunctionData({
    abi: [
      {
        inputs: [
          { name: '_eid', type: 'uint32' },
          { name: '_peer', type: 'bytes32' },
        ],
        name: 'setPeer',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
    ],
    functionName: 'setPeer',
    args: [dstEid, addressToBytes32(peerAddress)],
  });

  return { to: oappAddress, data };
}

/**
 * Generate setDelegate transaction data
 */
export function generateSetDelegateTx(
  endpointAddress: Address,
  delegateAddress: Address
): { to: Address; data: Hex } {
  const data = encodeFunctionData({
    abi: [
      {
        inputs: [{ name: '_delegate', type: 'address' }],
        name: 'setDelegate',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
    ],
    functionName: 'setDelegate',
    args: [delegateAddress],
  });

  return { to: endpointAddress, data };
}

/**
 * Generate setSendLibrary transaction data
 */
export function generateSetSendLibraryTx(
  endpointAddress: Address,
  oappAddress: Address,
  dstEid: number,
  libraryAddress: Address
): { to: Address; data: Hex } {
  const data = encodeFunctionData({
    abi: [
      {
        inputs: [
          { name: '_oapp', type: 'address' },
          { name: '_eid', type: 'uint32' },
          { name: '_newLib', type: 'address' },
        ],
        name: 'setSendLibrary',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
    ],
    functionName: 'setSendLibrary',
    args: [oappAddress, dstEid, libraryAddress],
  });

  return { to: endpointAddress, data };
}

/**
 * Generate setConfig transaction data for DVN configuration
 */
export function generateSetDVNConfigTx(
  endpointAddress: Address,
  oappAddress: Address,
  libraryAddress: Address,
  remoteEid: number,
  requiredDVNs: Address[],
  optionalDVNs: Address[],
  optionalDVNThreshold: number,
  confirmations: bigint
): { to: Address; data: Hex } {
  // Encode ULN config
  const configBytes = encodeAbiParameters(
    [
      { name: 'confirmations', type: 'uint64' },
      { name: 'requiredDVNCount', type: 'uint8' },
      { name: 'optionalDVNCount', type: 'uint8' },
      { name: 'optionalDVNThreshold', type: 'uint8' },
      { name: 'requiredDVNs', type: 'address[]' },
      { name: 'optionalDVNs', type: 'address[]' },
    ],
    [
      confirmations,
      requiredDVNs.length,
      optionalDVNs.length,
      optionalDVNThreshold,
      requiredDVNs,
      optionalDVNs,
    ]
  );

  // SetConfigParam struct
  const setConfigParams = [
    {
      eid: remoteEid,
      configType: 2, // ULN config type
      config: configBytes,
    },
  ];

  const data = encodeFunctionData({
    abi: [
      {
        inputs: [
          { name: '_oapp', type: 'address' },
          { name: '_lib', type: 'address' },
          {
            components: [
              { name: 'eid', type: 'uint32' },
              { name: 'configType', type: 'uint32' },
              { name: 'config', type: 'bytes' },
            ],
            name: '_params',
            type: 'tuple[]',
          },
        ],
        name: 'setConfig',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
      },
    ],
    functionName: 'setConfig',
    args: [oappAddress, libraryAddress, setConfigParams],
  });

  return { to: endpointAddress, data };
}

/**
 * Format fix transactions as executable script
 */
export function formatAsScript(batches: ChainFixBatch[]): string {
  const lines: string[] = [];

  lines.push('// LayerZero Config Fix Transactions');
  lines.push('// Generated by lz-config-validator');
  lines.push('');
  lines.push('import { createWalletClient, http } from "viem";');
  lines.push('');

  for (const batch of batches) {
    lines.push(`// === ${batch.chain.toUpperCase()} ===`);
    lines.push('');

    for (let i = 0; i < batch.transactions.length; i++) {
      const tx = batch.transactions[i];
      lines.push(`// ${i + 1}. ${tx.description}`);
      lines.push(`// Issue: ${tx.issue.message}`);
      lines.push(`const tx${i + 1} = {`);
      lines.push(`  to: "${tx.to}",`);
      lines.push(`  data: "${tx.data}",`);
      lines.push(`};`);
      lines.push('');
    }
  }

  lines.push('// Execute transactions using your preferred method');
  lines.push('// e.g., with viem, ethers, or a multisig wallet');

  return lines.join('\n');
}

/**
 * Format fix transactions as JSON for external tools
 */
export function formatAsJson(batches: ChainFixBatch[]): string {
  const output = {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    chains: batches.map((batch) => ({
      chain: batch.chain,
      transactionCount: batch.transactions.length,
      transactions: batch.transactions.map((tx) => ({
        to: tx.to,
        data: tx.data,
        description: tx.description,
        rule: tx.issue.rule,
        pathway: tx.issue.pathway,
      })),
    })),
  };

  return JSON.stringify(output, null, 2);
}
