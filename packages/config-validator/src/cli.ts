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
  .option('--fix-output <format>', 'Fix output format: script, json', 'script')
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
      if (options.fix) {
        const transactions = extractFixTransactions(report);
        if (transactions.length > 0) {
          const batches = groupByChain(transactions);
          
          console.log('\n--- Fix Transactions ---\n');
          
          if (options.fixOutput === 'json') {
            console.log(formatFixesJson(batches));
          } else {
            console.log(formatAsScript(batches));
          }
        } else {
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

program.parse();
