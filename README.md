# LayerZero Developer Tools Contribution

Two high-impact developer tools for the LayerZero ecosystem that address the most common pain points:

1. **Config Validator** - Automates the [Integration Checklist](https://docs.layerzero.network/v2/tools/integration-checklist) validation across all deployment pathways
2. **Gas Simulator** - Prevents "NotEnoughNative" errors with accurate multi-chain gas estimation

## Packages

| Package | Description | Status |
|---------|-------------|--------|
| [@layerzerolabs/config-validator](./packages/config-validator) | OApp configuration validator for all pathways | Ready |
| [@layerzerolabs/gas-simulator](./packages/gas-simulator) | Cross-chain gas estimation and simulation | Ready |

## Quick Start

### Config Validator

Validates OApp configurations across all bidirectional pathways:

```bash
# Install
npm install @layerzerolabs/config-validator

# Validate deployments
npx lz-config-validator validate \
  -d ethereum:0x1234... \
  -d arbitrum:0x5678... \
  -d optimism:0x9abc...

# Output:
# Validating OApp across 3 chains (6 pathways)
# 
# [FAIL] Ethereum -> Arbitrum
#   ✖ DVN mismatch: Send requires [LZ_DVN, GOOGLE], Receive expects [LZ_DVN]
#   ✖ Missing enforced options for SEND message type
#
# [PASS] Arbitrum -> Optimism (all checks passed)
#
# Summary: 5/6 pathways valid, 2 errors, 1 warning
```

### Gas Simulator

Estimates cross-chain gas costs with recommended buffers:

```bash
# Install
npm install @layerzerolabs/gas-simulator

# Estimate gas
npx lz-gas-simulator estimate \
  --src ethereum \
  --dst arbitrum \
  --gas-limit 200000

# Output:
# ═══════════════════════════════════════════════════════════════
#   Gas Estimate: ethereum → arbitrum
# ═══════════════════════════════════════════════════════════════
#
# Cost Breakdown:
#   Source TX:        0.001200 ETH
#   DVN Fees:         0.000800 ETH
#   Executor Fees:    0.000500 ETH
#   Destination Gas:  0.001700 ETH
#   ─────────────────────────────────
#   Total:            0.004200 ETH
#                     ≈ $13.44 USD
#
# Recommended:
#   Buffer:           15%
#   msg.value:        0.004830 ETH
```

## SDK Usage

### Config Validator SDK

```typescript
import { validateOApp, printReport } from '@layerzerolabs/config-validator';

const report = await validateOApp({
  deployments: [
    { chain: 'ethereum', address: '0x1234...' },
    { chain: 'arbitrum', address: '0x5678...' },
  ],
});

printReport(report);

if (report.errorCount > 0) {
  process.exit(1);
}
```

### Gas Simulator SDK

```typescript
import { GasSimulator } from '@layerzerolabs/gas-simulator';
import { parseEther } from 'viem';

const simulator = new GasSimulator({
  rpcUrls: { ethereum: '...', arbitrum: '...' }
});

const estimate = await simulator.estimateOFTSend({
  srcChain: 'ethereum',
  dstChain: 'arbitrum',
  oftAddress: '0x...',
  amount: parseEther('100'),
  to: '0x...',
});

console.log('Recommended msg.value:', estimate.recommendedMsgValueFormatted);
```

## Why These Tools?

### Problem 1: Configuration Complexity

LayerZero deployments require configuring peers, DVNs, executors, and libraries across 50+ chains in **BOTH directions** for every pathway. The [Integration Checklist](https://docs.layerzero.network/v2/tools/integration-checklist) has 20+ critical items that must be manually verified.

**Solution**: Config Validator automates all checklist validations and generates fix transactions.

### Problem 2: Gas Estimation Failures

"NotEnoughNative" is the most common error (GitHub issues #143, #174). The source chain has no knowledge of destination gas prices, and the `quote()` function only works if parameters match exactly.

**Solution**: Gas Simulator calculates all four cost components (source tx, DVN fees, executor fees, destination gas) with recommended buffers based on historical volatility.

## Development

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test
```

## Contributing

These tools are designed to be contributed back to the [LayerZero devtools](https://github.com/LayerZero-Labs/devtools) repository. They follow the existing monorepo structure and contribution guidelines.

## License

MIT
