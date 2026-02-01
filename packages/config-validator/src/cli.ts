#!/usr/bin/env node

import { Command } from 'commander';
import { Address } from 'viem';
import { createValidator } from './validator/index.js';
import { ValidationEngine, validateOApp } from './validator/validation-engine.js';
import {
  printReport,
  setColors,
  formatProgress,
  formatJson,
  toSarif,
} from './reporters/index.js';
import {
  formatGitHubAnnotations,
  formatGitHubSummary,
  setGitHubOutput,
} from './reporters/github-reporter.js';
import {
  extractFixTransactions,
  groupByChain,
  formatAsScript,
  formatAsJson as formatFixesJson,
} from './fixers/index.js';
import { getSupportedChains } from './constants/chains.js';
import { snapshotOApp } from './snapshot.js';
import { compareToSnapshot } from './drift.js';

const program = new Command();

program
  .name('lz-config-validator')
  .description('LayerZero OApp Configuration Validator - Validates OApp deployments across all pathways')
  .version('0.1.0');

program
  .command('validate')
  .description('Validate OApp configuration across multiple chains')
  .requiredOption(
    '-d, --deployment <chain:address...>',
    'OApp deployments in format chain:address (can specify multiple)'
  )
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs in format chain:url')
  .option('--skip <rules...>', 'Validation rules to skip')
  .option('--strict', 'Treat warnings as errors')
  .option('-o, --output <format>', 'Output format: console, json, sarif, github', 'console')
  .option('--no-color', 'Disable colored output')
  .option('--fix', 'Generate fix transactions')
  .option('--fix-mode <mode>', 'Fix output mode: report, calldata, script', 'report')
  .option('--fix-output <format>', 'Fix output format: script, json', 'script')
  .option('--oft', 'Enable OFT-specific checks (shared decimals, native cap, pathway symmetry)')
  .option('-q, --quiet', 'Suppress progress output')
  .action(async (options) => {
    try {
      // Parse deployments
      const deployments: Array<{ chain: string; address: Address; rpcUrl?: string }> = [];
      const rpcOverrides = new Map<string, string>();

      // Parse RPC overrides
      if (options.rpc) {
        for (const rpc of options.rpc) {
          const [chain, url] = rpc.split(':');
          if (chain && url) {
            rpcOverrides.set(chain.toLowerCase(), url);
          }
        }
      }

      // Parse deployments
      for (const dep of options.deployment) {
        const parts = dep.split(':');
        if (parts.length < 2) {
          console.error(`Invalid deployment format: ${dep}. Use chain:address`);
          process.exit(1);
        }
        const chain = parts[0].toLowerCase();
        const address = parts.slice(1).join(':') as Address; // Handle addresses with colons (shouldn't happen but be safe)
        
        deployments.push({
          chain,
          address,
          rpcUrl: rpcOverrides.get(chain),
        });
      }

      if (deployments.length < 2) {
        console.error('At least 2 deployments are required to validate pathways');
        process.exit(1);
      }

      // Set colors
      setColors(options.color !== false && process.stdout.isTTY);

      // Progress callback
      const onProgress = options.quiet
        ? undefined
        : (current: number, total: number, pathway: string) => {
            if (options.output === 'console') {
              process.stdout.write(`\r${formatProgress(current, total, pathway)}`);
            }
          };

      // Run validation
      const report = await validateOApp({
        deployments,
        skipRules: options.skip,
        strict: options.strict,
        oft: options.oft,
        onProgress,
      });

      // Clear progress line
      if (!options.quiet && options.output === 'console') {
        process.stdout.write('\r' + ' '.repeat(80) + '\r');
      }

      // Output results
      switch (options.output) {
        case 'json':
          console.log(formatJson(report));
          break;

        case 'sarif':
          console.log(JSON.stringify(toSarif(report), null, 2));
          break;

        case 'github':
          // Output GitHub Actions annotations
          console.log(formatGitHubAnnotations(report));
          // Output to step summary if available
          if (process.env.GITHUB_STEP_SUMMARY) {
            const fs = await import('fs');
            fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, formatGitHubSummary(report));
          }
          // Set outputs
          console.log(setGitHubOutput(report));
          break;

        case 'console':
        default:
          printReport(report);
          break;
      }

      // Generate fix transactions if requested
      const fixMode = options.fixMode || 'report';
      if (options.fix || fixMode === 'calldata' || fixMode === 'script') {
        const transactions = extractFixTransactions(report);
        if (transactions.length > 0) {
          const batches = groupByChain(transactions);
          
          console.log('\n--- Fix Transactions ---\n');
          
          if (fixMode === 'calldata') {
            for (const tx of transactions) {
              console.log(`[${tx.chain}] ${tx.description}`);
              console.log(`  calldata: ${tx.data}`);
            }
          } else if (options.fixOutput === 'json') {
            console.log(formatFixesJson(batches));
          } else {
            console.log(formatAsScript(batches));
          }
        } else if (options.fix) {
          console.log('\nNo auto-fixable issues found.');
        }
      }

      // Exit with error code if validation failed
      if (report.errorCount > 0) {
        process.exit(1);
      }
    } catch (error) {
      console.error('Validation failed:', error);
      process.exit(1);
    }
  });

program
  .command('chains')
  .description('List supported chains')
  .action(() => {
    const chains = getSupportedChains();
    console.log('Supported chains:');
    for (const chain of chains) {
      console.log(`  - ${chain}`);
    }
  });

program
  .command('rules')
  .description('List all validation rules')
  .action(async () => {
    const { VALIDATION_RULES } = await import('./validator/validation-engine.js');
    console.log('Validation rules:');
    for (const rule of VALIDATION_RULES) {
      console.log(`  - ${rule}`);
    }
  });

program
  .command('snapshot')
  .description('Save current on-chain config to a JSON file for drift comparison')
  .requiredOption(
    '-d, --deployment <chain:address...>',
    'OApp deployments in format chain:address (can specify multiple)'
  )
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs in format chain:url')
  .option('-o, --output <path>', 'Output file path', 'config-snapshot.json')
  .action(async (options) => {
    try {
      const deployments: Array<{ chain: string; address: Address; rpcUrl?: string }> = [];
      const rpcOverrides = new Map<string, string>();

      if (options.rpc) {
        for (const rpc of options.rpc) {
          const [chain, url] = rpc.split(':');
          if (chain && url) rpcOverrides.set(chain.toLowerCase(), url);
        }
      }

      for (const dep of options.deployment) {
        const parts = dep.split(':');
        if (parts.length < 2) {
          console.error(`Invalid deployment format: ${dep}. Use chain:address`);
          process.exit(1);
        }
        const chain = parts[0].toLowerCase();
        const address = parts.slice(1).join(':') as Address;
        deployments.push({
          chain,
          address,
          rpcUrl: rpcOverrides.get(chain),
        });
      }

      if (deployments.length < 1) {
        console.error('At least 1 deployment is required for snapshot');
        process.exit(1);
      }

      const validator = createValidator({ deployments });
      const snapshot = await snapshotOApp(validator);
      const fs = await import('fs/promises');
      await fs.writeFile(options.output, JSON.stringify(snapshot, null, 2));
      console.log(`Snapshot written to ${options.output}`);
    } catch (error) {
      console.error('Snapshot failed:', error);
      process.exit(1);
    }
  });

program
  .command('drift')
  .description('Compare current on-chain config to a snapshot file')
  .requiredOption('-s, --snapshot <path>', 'Path to snapshot JSON file')
  .requiredOption(
    '-d, --deployment <chain:address...>',
    'OApp deployments (same as when snapshot was created)'
  )
  .option('-r, --rpc <chain:url...>', 'Custom RPC URLs in format chain:url')
  .action(async (options) => {
    try {
      const deployments: Array<{ chain: string; address: Address; rpcUrl?: string }> = [];
      const rpcOverrides = new Map<string, string>();

      if (options.rpc) {
        for (const rpc of options.rpc) {
          const [chain, url] = rpc.split(':');
          if (chain && url) rpcOverrides.set(chain.toLowerCase(), url);
        }
      }

      for (const dep of options.deployment) {
        const parts = dep.split(':');
        if (parts.length < 2) {
          console.error(`Invalid deployment format: ${dep}. Use chain:address`);
          process.exit(1);
        }
        const chain = parts[0].toLowerCase();
        const address = parts.slice(1).join(':') as Address;
        deployments.push({
          chain,
          address,
          rpcUrl: rpcOverrides.get(chain),
        });
      }

      const fs = await import('fs/promises');
      const content = await fs.readFile(options.snapshot, 'utf-8');
      const snapshot = JSON.parse(content);

      const validator = createValidator({ deployments });
      const current = await snapshotOApp(validator);
      const drift = compareToSnapshot(current, snapshot, options.snapshot);

      if (drift.hasDrift) {
        console.log('Config drift detected:');
        for (const c of drift.changes) {
          console.log(`  ${c.severity} [${c.chain}] ${c.field}: expected ${JSON.stringify(c.expected)}, got ${JSON.stringify(c.actual)}`);
        }
        process.exit(1);
      }
      console.log('No drift detected.');
    } catch (error) {
      console.error('Drift check failed:', error);
      process.exit(1);
    }
  });

program.parse();
