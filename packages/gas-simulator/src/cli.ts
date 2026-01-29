#!/usr/bin/env node

import { Command } from 'commander';
import { Address, parseEther } from 'viem';
import { GasSimulator } from './simulator/index.js';
import { bufferRecommender } from './utils/buffer-recommender.js';
import { getSupportedChains, getChainConfig } from './constants/chains.js';
import { formatNativeAmount } from './oracles/gas-price-oracle.js';

const program = new Command();

program
  .name('lz-gas-simulator')
  .description('LayerZero Cross-Chain Gas Simulator - Prevents NotEnoughNative errors')
  .version('0.1.0');

/**
 * Colors for terminal output
 */
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function c(color: keyof typeof colors, text: string): string {
  if (!process.stdout.isTTY) return text;
  return `${colors[color]}${text}${colors.reset}`;
}

program
  .command('estimate')
  .description('Estimate gas for a cross-chain message')
  .requiredOption('-s, --src <chain>', 'Source chain')
  .requiredOption('-d, --dst <chain>', 'Destination chain')
  .option('-g, --gas-limit <amount>', 'Gas limit for destination execution', '200000')
  .option('-v, --value <amount>', 'Native value to send (in ETH)', '0')
  .option('--payload-size <bytes>', 'Payload size in bytes', '100')
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs')
  .option('-o, --output <format>', 'Output format: text, json', 'text')
  .action(async (options) => {
    try {
      const rpcUrls = parseRpcUrls(options.rpc);
      
      const simulator = new GasSimulator({ rpcUrls });

      const estimate = await simulator.estimate({
        srcChain: options.src,
        dstChain: options.dst,
        payload: parseInt(options.payloadSize),
        options: {
          gasLimit: BigInt(options.gasLimit),
          nativeValue: parseEther(options.value),
        },
      });

      if (options.output === 'json') {
        console.log(JSON.stringify({
          srcChain: estimate.srcChain,
          dstChain: estimate.dstChain,
          breakdown: {
            sourceTx: estimate.breakdown.sourceTx.toString(),
            dvnFees: estimate.breakdown.dvnFees.toString(),
            executorFees: estimate.breakdown.executorFees.toString(),
            destinationGas: estimate.breakdown.destinationGas.toString(),
            total: estimate.breakdown.total.toString(),
            totalUsd: estimate.breakdown.totalUsd,
          },
          recommendedBuffer: estimate.recommendedBuffer,
          recommendedMsgValue: estimate.recommendedMsgValue.toString(),
          recommendedMsgValueFormatted: estimate.recommendedMsgValueFormatted,
          warnings: estimate.warnings,
          timestamp: estimate.timestamp.toISOString(),
        }, null, 2));
      } else {
        printEstimate(estimate);
      }
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
  });

program
  .command('estimate-oft')
  .description('Estimate gas for an OFT transfer')
  .requiredOption('-s, --src <chain>', 'Source chain')
  .requiredOption('-d, --dst <chain>', 'Destination chain')
  .requiredOption('-a, --address <address>', 'OFT contract address')
  .requiredOption('--amount <amount>', 'Amount to transfer (in token units)')
  .requiredOption('--to <address>', 'Recipient address')
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs')
  .option('-o, --output <format>', 'Output format: text, json', 'text')
  .action(async (options) => {
    try {
      const rpcUrls = parseRpcUrls(options.rpc);
      
      const simulator = new GasSimulator({ rpcUrls });

      const estimate = await simulator.estimateOFTSend({
        srcChain: options.src,
        dstChain: options.dst,
        oftAddress: options.address as Address,
        amount: parseEther(options.amount),
        to: options.to as Address,
      });

      if (options.output === 'json') {
        console.log(JSON.stringify({
          srcChain: estimate.srcChain,
          dstChain: estimate.dstChain,
          totalCost: estimate.breakdown.total.toString(),
          recommendedMsgValue: estimate.recommendedMsgValue.toString(),
          recommendedMsgValueFormatted: estimate.recommendedMsgValueFormatted,
          simulation: estimate.simulation,
          warnings: estimate.warnings,
        }, null, 2));
      } else {
        console.log('');
        console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
        console.log(c('bold', '  OFT Transfer Gas Estimate'));
        console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
        printEstimate(estimate);
      }
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
  });

program
  .command('compare')
  .description('Compare gas costs across multiple destinations')
  .requiredOption('-s, --src <chain>', 'Source chain')
  .requiredOption('-d, --destinations <chains...>', 'Destination chains')
  .option('-g, --gas-limit <amount>', 'Gas limit', '200000')
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs')
  .action(async (options) => {
    try {
      const rpcUrls = parseRpcUrls(options.rpc);
      
      const simulator = new GasSimulator({ rpcUrls });

      const comparison = await simulator.compareDestinations(
        options.src,
        options.destinations,
        { gasLimit: BigInt(options.gasLimit) }
      );

      console.log('');
      console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
      console.log(c('bold', `  Gas Comparison from ${options.src}`));
      console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
      console.log('');
      console.log(c('cyan', 'Destination'.padEnd(15)) + c('cyan', 'Total Cost'.padEnd(20)) + c('cyan', 'Recommended'));
      console.log('─'.repeat(55));

      for (const { chain, estimate } of comparison) {
        const total = estimate.totalCostFormatted.padEnd(20);
        const recommended = estimate.recommendedMsgValueFormatted;
        console.log(`${chain.padEnd(15)}${total}${recommended}`);
      }

      console.log('');
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
  });

program
  .command('buffer')
  .description('Get recommended buffer for a pathway')
  .requiredOption('-s, --src <chain>', 'Source chain')
  .requiredOption('-d, --dst <chain>', 'Destination chain')
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs')
  .action(async (options) => {
    try {
      const recommendation = await bufferRecommender.recommend(
        options.src,
        options.dst
      );

      console.log('');
      console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
      console.log(c('bold', `  Buffer Recommendation: ${options.src} → ${options.dst}`));
      console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
      console.log('');
      console.log(c('green', `Recommended Buffer: ${recommendation.recommendedBuffer}%`));
      console.log(`Min Buffer: ${recommendation.minBuffer}%`);
      console.log(`Max Buffer: ${recommendation.maxBuffer}%`);
      console.log(`Confidence: ${(recommendation.confidence * 100).toFixed(0)}%`);
      console.log('');
      console.log(c('cyan', 'Factors:'));
      for (const factor of recommendation.factors) {
        const impact = factor.impact > 0 ? `+${factor.impact.toFixed(1)}%` : `${factor.impact.toFixed(1)}%`;
        console.log(`  • ${factor.name}: ${c('yellow', impact)}`);
        console.log(`    ${c('dim', factor.description)}`);
      }
      console.log('');
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
  });

program
  .command('chains')
  .description('List supported chains')
  .action(() => {
    const chains = getSupportedChains();
    console.log('');
    console.log(c('bold', 'Supported Chains:'));
    console.log('');
    console.log(c('cyan', 'Chain'.padEnd(15)) + c('cyan', 'EID'.padEnd(10)) + c('cyan', 'Native Token'));
    console.log('─'.repeat(40));
    
    for (const chain of chains) {
      const config = getChainConfig(chain);
      if (config) {
        console.log(`${chain.padEnd(15)}${String(config.eid).padEnd(10)}${config.nativeToken}`);
      }
    }
    console.log('');
  });

program
  .command('prices')
  .description('Get current gas prices for all chains')
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs')
  .action(async (options) => {
    try {
      const rpcUrls = parseRpcUrls(options.rpc);
      const simulator = new GasSimulator({ rpcUrls });

      console.log('');
      console.log(c('bold', 'Fetching gas prices...'));
      console.log('');

      const prices = await simulator.getAllGasPrices();

      console.log(c('cyan', 'Chain'.padEnd(15)) + c('cyan', 'Gas Price'));
      console.log('─'.repeat(35));

      for (const [chain, data] of prices) {
        console.log(`${chain.padEnd(15)}${data.gasPrice}`);
      }
      console.log('');
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
  });

/**
 * Parse RPC URL arguments
 */
function parseRpcUrls(rpcArgs?: string[]): Record<string, string> {
  const rpcUrls: Record<string, string> = {};
  if (rpcArgs) {
    for (const rpc of rpcArgs) {
      const colonIndex = rpc.indexOf(':');
      if (colonIndex > 0) {
        const chain = rpc.slice(0, colonIndex);
        const url = rpc.slice(colonIndex + 1);
        rpcUrls[chain.toLowerCase()] = url;
      }
    }
  }
  return rpcUrls;
}

/**
 * Print estimate in formatted text
 */
function printEstimate(estimate: any): void {
  const srcConfig = getChainConfig(estimate.srcChain);
  const symbol = srcConfig?.nativeToken || 'ETH';

  console.log('');
  console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
  console.log(c('bold', `  Gas Estimate: ${estimate.srcChain} → ${estimate.dstChain}`));
  console.log(c('bold', '═══════════════════════════════════════════════════════════════'));
  console.log('');

  console.log(c('cyan', 'Cost Breakdown:'));
  console.log(`  Source TX:        ${formatNativeAmount(estimate.breakdown.sourceTx, symbol)}`);
  console.log(`  DVN Fees:         ${formatNativeAmount(estimate.breakdown.dvnFees, symbol)}`);
  console.log(`  Executor Fees:    ${formatNativeAmount(estimate.breakdown.executorFees, symbol)}`);
  console.log(`  Destination Gas:  ${formatNativeAmount(estimate.breakdown.destinationGas, symbol)}`);
  console.log('  ─────────────────────────────────');
  console.log(`  ${c('bold', 'Total:')}            ${c('bold', estimate.totalCostFormatted)}`);
  
  if (estimate.breakdown.totalUsd) {
    console.log(`                    ${c('dim', `≈ $${estimate.breakdown.totalUsd.toFixed(2)} USD`)}`);
  }

  console.log('');
  console.log(c('cyan', 'Recommended:'));
  console.log(`  Buffer:           ${c('yellow', `${estimate.recommendedBuffer}%`)}`);
  console.log(`  msg.value:        ${c('green', estimate.recommendedMsgValueFormatted)}`);

  if (estimate.simulation) {
    console.log('');
    console.log(c('cyan', 'Simulation:'));
    if (estimate.simulation.success) {
      console.log(`  Status:           ${c('green', 'Success')}`);
      console.log(`  Gas Used:         ${estimate.simulation.gasUsed.toString()}`);
    } else {
      console.log(`  Status:           ${c('yellow', 'Failed')}`);
      if (estimate.simulation.revertReason) {
        console.log(`  Reason:           ${estimate.simulation.revertReason}`);
      }
    }
  }

  if (estimate.warnings.length > 0) {
    console.log('');
    console.log(c('yellow', 'Warnings:'));
    for (const warning of estimate.warnings) {
      console.log(`  ⚠ ${warning}`);
    }
  }

  console.log('');
  console.log(c('dim', `Estimated at: ${estimate.timestamp.toISOString()}`));
  console.log('');
}

program.parse();
