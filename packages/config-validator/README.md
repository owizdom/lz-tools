# @layerzerolabs/config-validator

LayerZero OApp Configuration Validator - Automates the [Integration Checklist](https://docs.layerzero.network/v2/tools/integration-checklist) validation across all deployment pathways.

## Features

- **Bidirectional Pathway Validation**: Automatically checks both A→B and B→A for every chain pair
- **DVN Consistency Check**: Validates required/optional DVNs match on send and receive sides
- **Default Detection**: Warns when OApp relies on protocol defaults (potential "dead config")
- **Enforced Options Verification**: Checks gas limits are set appropriately for each message type
- **Initialization Check**: Verifies `allowInitializePath` logic is correct
- **CI/CD Integration**: GitHub Actions support with annotations and SARIF output
- **Remediation Scripts**: Outputs `setConfig`, `setPeer` calls to fix issues

## Installation

```bash
npm install @layerzerolabs/config-validator
# or
pnpm add @layerzerolabs/config-validator
```

## CLI Usage

### Validate OApp Deployments

```bash
# Validate OApp across multiple chains
npx lz-config-validator validate \
  -d ethereum:0x1234...abcd \
  -d arbitrum:0x5678...efgh \
  -d optimism:0x9abc...ijkl

# With custom RPC URLs
npx lz-config-validator validate \
  -d ethereum:0x1234...abcd \
  -d arbitrum:0x5678...efgh \
  -r ethereum:https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY \
  -r arbitrum:https://arb-mainnet.g.alchemy.com/v2/YOUR_KEY

# Generate fix transactions
npx lz-config-validator validate \
  -d ethereum:0x1234...abcd \
  -d arbitrum:0x5678...efgh \
  --fix

# Output as JSON
npx lz-config-validator validate \
  -d ethereum:0x1234...abcd \
  -d arbitrum:0x5678...efgh \
  -o json

# For GitHub Actions
npx lz-config-validator validate \
  -d ethereum:0x1234...abcd \
  -d arbitrum:0x5678...efgh \
  -o github

# Skip specific rules
npx lz-config-validator validate \
  -d ethereum:0x1234...abcd \
  -d arbitrum:0x5678...efgh \
  --skip library-send-explicit library-receive-explicit

# Strict mode (warnings become errors)
npx lz-config-validator validate \
  -d ethereum:0x1234...abcd \
  -d arbitrum:0x5678...efgh \
  --strict
```

### List Supported Chains

```bash
npx lz-config-validator chains
```

### List Validation Rules

```bash
npx lz-config-validator rules
```

## SDK Usage

```typescript
import { validateOApp, printReport } from '@layerzerolabs/config-validator';

// Validate OApp deployments
const report = await validateOApp({
  deployments: [
    { chain: 'ethereum', address: '0x1234...abcd' },
    { chain: 'arbitrum', address: '0x5678...efgh' },
    { chain: 'optimism', address: '0x9abc...ijkl' },
  ],
  strict: false,
  skipRules: [],
  onProgress: (current, total, pathway) => {
    console.log(`Validating ${current}/${total}: ${pathway}`);
  },
});

// Print report to console
printReport(report);

// Check results
if (report.errorCount > 0) {
  console.error('Validation failed!');
  process.exit(1);
}
```

### Advanced Usage

```typescript
import {
  createValidator,
  ValidationEngine,
  extractFixTransactions,
  groupByChain,
  formatAsScript,
} from '@layerzerolabs/config-validator';

// Create validator with custom configuration
const validator = createValidator({
  deployments: [
    { chain: 'ethereum', address: '0x...', rpcUrl: 'https://...' },
    { chain: 'arbitrum', address: '0x...', rpcUrl: 'https://...' },
  ],
});

// Create validation engine
const engine = new ValidationEngine({
  chains: validator.getAllChainConfigs(),
  deployments: [...],
  strict: true,
});

// Run validation
const report = await engine.validateAll(validator);

// Extract fix transactions
const transactions = extractFixTransactions(report);
const batches = groupByChain(transactions);
const script = formatAsScript(batches);
console.log(script);
```

## Validation Rules

| Rule | Severity | Description |
|------|----------|-------------|
| `peer-set` | Error | Peer must be set for each pathway |
| `peer-address-match` | Error | Peer address must match destination OApp |
| `peer-bidirectional` | Error | Peers must be set in both directions |
| `dvn-required-set` | Error | At least one required DVN must be configured |
| `dvn-single-dvn` | Warning | Using only one DVN (multiple recommended for production) |
| `dvn-receive-send-match` | Error | DVNs required on receive must be on send side |
| `executor-set` | Error | Executor must be configured |
| `library-send-explicit` | Warning | Send library should be explicitly set |
| `library-receive-explicit` | Warning | Receive library should be explicitly set |
| `options-enforced-set` | Warning | Enforced options should be configured |
| `options-gas-set` | Error | Gas limit must not be zero |
| `ownership-delegate-set` | Warning | Delegate should be set for configuration management |

## CI/CD Integration

### GitHub Actions

```yaml
name: Validate LayerZero Config

on: [push, pull_request]

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          
      - run: npm install @layerzerolabs/config-validator
      
      - name: Validate OApp Configuration
        run: |
          npx lz-config-validator validate \
            -d ethereum:${{ vars.ETHEREUM_OAPP }} \
            -d arbitrum:${{ vars.ARBITRUM_OAPP }} \
            -o github
        env:
          # Use secrets for RPC URLs if needed
          ETHEREUM_RPC: ${{ secrets.ETHEREUM_RPC }}
```

### SARIF Output for Code Scanning

```yaml
- name: Run Validation
  run: |
    npx lz-config-validator validate \
      -d ethereum:0x... \
      -d arbitrum:0x... \
      -o sarif > results.sarif

- name: Upload SARIF
  uses: github/codeql-action/upload-sarif@v3
  with:
    sarif_file: results.sarif
```

## License

MIT
