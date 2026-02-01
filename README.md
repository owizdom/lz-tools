# layerzero developer tools contribution

two high-impact developer tools for the layerzero ecosystem that address the most common pain points:

1. **config validator** - automates the [integration checklist](https://docs.layerzero.network/v2/tools/integration-checklist) validation across all deployment pathways
2. **gas simulator** - prevents "NotEnoughNative" errors with accurate multi-chain gas estimation

## packages

| package | description | status |
|---------|-------------|--------|
| [@layerzerolabs/config-validator](./packages/config-validator) | oapp configuration validator for all pathways | ready |
| [@layerzerolabs/gas-simulator](./packages/gas-simulator) | cross-chain gas estimation and simulation | ready |

## quick start

### config validator

validates oapp configurations across all bidirectional pathways:

```bash
# install
npm install @layerzerolabs/config-validator

# validate deployments
npx lz-config-validator validate \
  -d ethereum:0x1234... \
  -d arbitrum:0x5678... \
  -d optimism:0x9abc...

# generate fix transactions (script or json)
npx lz-config-validator validate \
  -d ethereum:0x1234... \
  -d arbitrum:0x5678... \
  --fix

# fix mode: report (default), calldata (hex per fix), or script
npx lz-config-validator validate -d ethereum:0x... -d arbitrum:0x... --fix-mode=calldata

# oft-specific checks (shared decimals, native cap, pathway symmetry)
npx lz-config-validator validate -d ethereum:0x... -d arbitrum:0x... --oft

# snapshot: save current config to json for drift comparison
npx lz-config-validator snapshot -d ethereum:0x... -d arbitrum:0x... -o config-snapshot.json

# drift: compare live config to snapshot (fails in ci if config changed)
npx lz-config-validator drift --snapshot=config-snapshot.json -d ethereum:0x... -d arbitrum:0x...

# output:
# Validating OApp across 3 chains (6 pathways)
# 
# [FAIL] ethereum -> arbitrum
#   ✖ DVN mismatch: Send requires [LZ_DVN, GOOGLE], Receive expects [LZ_DVN]
#   ✖ Missing enforced options for SEND message type
#
# [PASS] arbitrum -> optimism (all checks passed)
#
# Summary: 5/6 pathways valid, 2 errors, 1 warning
```

### gas simulator

estimates cross-chain gas costs with recommended buffers:

```bash
# install
npm install @layerzerolabs/gas-simulator

# estimate gas
npx lz-gas-simulator estimate \
  --src ethereum \
  --dst arbitrum \
  --gas-limit 200000

# output:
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

## config validator features

- **validate** — check peers, dvns, executor, block confirmations across all pathways
- **fix generation** — `--fix` outputs suggested `setPeer` / `setConfig` calls; `--fix-mode report` (default), `calldata` (hex per fix), or `script`; `--fix-output script` or `json`
- **snapshot** — save current on-chain config to a json file: `npx lz-config-validator snapshot -d chain:0x... -o config-snapshot.json`
- **drift** — compare live config to a snapshot to detect unexpected changes (e.g. in ci): `npx lz-config-validator drift --snapshot=config-snapshot.json -d chain:0x...`
- **oft checks** — `--oft` enables oft-specific checks (shared decimals, native cap, pathway symmetry) for oft deployments
- **output formats** — console, json, sarif, github (for github actions)

## sdk usage

### config validator sdk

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

with fix extraction (lz-kit package):

```typescript
import { validateOApp, extractFixTransactions, groupByChain, formatAsScript } from '@layerzerolabs/config-validator';

const report = await validateOApp({ deployments: [...] });
const transactions = extractFixTransactions(report);
const batches = groupByChain(transactions);
console.log(formatAsScript(batches));
```

### gas simulator sdk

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

## why these tools?

### problem 1: configuration complexity

layerzero deployments require configuring peers, dvns, executors, and libraries across 50+ chains in **both directions** for every pathway. the [integration checklist](https://docs.layerzero.network/v2/tools/integration-checklist) has 20+ critical items that must be manually verified.

**solution**: config validator automates all checklist validations and generates fix transactions.

### problem 2: gas estimation failures

"NotEnoughNative" is the most common error (github issues #143, #174). the source chain has no knowledge of destination gas prices, and the `quote()` function only works if parameters match exactly.

**solution**: gas simulator calculates all four cost components (source tx, dvn fees, executor fees, destination gas) with recommended buffers based on historical volatility.

## development

```bash
# install dependencies
pnpm install

# build all packages
pnpm build

# run tests
pnpm test
```

## contributing

these tools are designed to be contributed back to the [layerzero devtools](https://github.com/LayerZero-Labs/devtools) repository. they follow the existing monorepo structure and contribution guidelines.

## license

mit
