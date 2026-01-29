# @layerzerolabs/gas-simulator

LayerZero Cross-Chain Gas Simulator - Prevents "NotEnoughNative" errors with accurate multi-chain gas estimation.

## Features

- **Multi-Component Estimation**: Calculates all four cost components (source tx, DVN fees, executor fees, destination gas)
- **Real-Time Gas Prices**: Fetches current gas prices across all 50+ supported chains
- **Recommended Buffers**: Suggests buffers based on historical volatility
- **Execution Simulation**: Simulates `lzReceive` to determine actual gas consumption
- **Quote Comparison**: Compare gas costs across multiple destinations
- **SDK + CLI + REST API**: Multiple integration options

## Installation

```bash
npm install @layerzerolabs/gas-simulator
# or
pnpm add @layerzerolabs/gas-simulator
```

## CLI Usage

### Estimate Gas for a Message

```bash
# Basic estimate
npx lz-gas-simulator estimate \
  --src ethereum \
  --dst arbitrum \
  --gas-limit 200000

# With custom RPC URLs
npx lz-gas-simulator estimate \
  --src ethereum \
  --dst arbitrum \
  -r ethereum:https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY \
  -r arbitrum:https://arb-mainnet.g.alchemy.com/v2/YOUR_KEY

# Output as JSON
npx lz-gas-simulator estimate \
  --src ethereum \
  --dst arbitrum \
  -o json
```

### Estimate OFT Transfer

```bash
npx lz-gas-simulator estimate-oft \
  --src ethereum \
  --dst arbitrum \
  --address 0x1234... \
  --amount 100 \
  --to 0x5678...
```

### Compare Destinations

```bash
npx lz-gas-simulator compare \
  --src ethereum \
  --destinations arbitrum optimism base polygon
```

### Get Buffer Recommendation

```bash
npx lz-gas-simulator buffer \
  --src ethereum \
  --dst arbitrum
```

### List Supported Chains

```bash
npx lz-gas-simulator chains
```

### Get Current Gas Prices

```bash
npx lz-gas-simulator prices
```

## SDK Usage

### Basic Estimation

```typescript
import { GasSimulator } from '@layerzerolabs/gas-simulator';
import { parseEther } from 'viem';

const simulator = new GasSimulator({
  rpcUrls: {
    ethereum: 'https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY',
    arbitrum: 'https://arb-mainnet.g.alchemy.com/v2/YOUR_KEY',
  },
});

// Estimate for generic message
const estimate = await simulator.estimate({
  srcChain: 'ethereum',
  dstChain: 'arbitrum',
  options: {
    gasLimit: 200000n,
    nativeValue: parseEther('0.01'),
  },
});

console.log('Total cost:', estimate.totalCostFormatted);
console.log('Recommended msg.value:', estimate.recommendedMsgValueFormatted);
console.log('Buffer:', estimate.recommendedBuffer, '%');
```

### OFT Transfer Estimation

```typescript
const oftEstimate = await simulator.estimateOFTSend({
  srcChain: 'ethereum',
  dstChain: 'arbitrum',
  oftAddress: '0x1234...',
  amount: parseEther('100'),
  to: '0x5678...',
});

console.log(oftEstimate);
// {
//   srcChain: 'ethereum',
//   dstChain: 'arbitrum',
//   breakdown: {
//     sourceTx: 1200000000000000n,
//     dvnFees: 800000000000000n,
//     executorFees: 500000000000000n,
//     destinationGas: 1700000000000000n,
//     total: 4200000000000000n,
//     totalUsd: 13.44
//   },
//   recommendedBuffer: 15,
//   recommendedMsgValue: 4830000000000000n,
//   recommendedMsgValueFormatted: '0.004830 ETH',
//   simulation: { success: true, gasUsed: 185000n },
//   timestamp: Date,
//   warnings: []
// }
```

### Compare Destinations

```typescript
const comparison = await simulator.compareDestinations(
  'ethereum',
  ['arbitrum', 'optimism', 'base', 'polygon'],
  { gasLimit: 200000n }
);

// Results sorted by cost (cheapest first)
for (const { chain, estimate } of comparison) {
  console.log(`${chain}: ${estimate.recommendedMsgValueFormatted}`);
}
```

### Buffer Recommendation

```typescript
import { getRecommendedBuffer, bufferRecommender } from '@layerzerolabs/gas-simulator';

// Quick function
const buffer = await getRecommendedBuffer('ethereum', 'polygon');
console.log(`Recommended buffer: ${buffer}%`);

// Detailed recommendation
const recommendation = await bufferRecommender.recommend('ethereum', 'polygon');
console.log(recommendation);
// {
//   recommendedBuffer: 25,
//   minBuffer: 20,
//   maxBuffer: 35,
//   confidence: 0.8,
//   factors: [
//     { name: 'Source Chain Volatility', value: 15, impact: 4.5, ... },
//     { name: 'Destination Chain Volatility', value: 20, impact: 10, ... },
//     ...
//   ]
// }
```

## REST API

### Start the API Server

```bash
# Using CLI
npx lz-gas-simulator start-api --port 3000

# Using environment variables
PORT=3000 ETHEREUM_RPC_URL=https://... node -e "require('@layerzerolabs/gas-simulator').startServer()"
```

### API Endpoints

#### GET /health
Health check endpoint.

#### GET /api/v1/chains
List supported chains.

#### POST /api/v1/estimate
Estimate gas for a message.

```json
{
  "srcChain": "ethereum",
  "dstChain": "arbitrum",
  "gasLimit": "200000",
  "payloadSize": 100
}
```

#### POST /api/v1/estimate/oft
Estimate gas for OFT transfer.

```json
{
  "srcChain": "ethereum",
  "dstChain": "arbitrum",
  "oftAddress": "0x...",
  "amount": "100000000000000000000",
  "to": "0x..."
}
```

#### POST /api/v1/compare
Compare gas costs across destinations.

```json
{
  "srcChain": "ethereum",
  "dstChains": ["arbitrum", "optimism", "base"],
  "gasLimit": "200000"
}
```

#### GET /api/v1/buffer/:srcChain/:dstChain
Get buffer recommendation for a pathway.

#### POST /api/v1/estimate/multi
Estimate gas for multiple pathways.

```json
{
  "srcChain": "ethereum",
  "dstChains": ["arbitrum", "optimism"],
  "gasLimit": "200000"
}
```

## Integration Example

```typescript
// In your OApp frontend
import { GasSimulator } from '@layerzerolabs/gas-simulator';

async function sendMessage(dstChain: string, payload: string) {
  const simulator = new GasSimulator({ rpcUrls });
  
  // Get recommended msg.value
  const estimate = await simulator.estimate({
    srcChain: 'ethereum',
    dstChain,
    payload: payload.length / 2, // hex bytes
    options: {
      gasLimit: 200000n,
    },
  });
  
  // Use recommended value with buffer already included
  const msgValue = estimate.recommendedMsgValue;
  
  // Send transaction
  await oappContract.send(dstEid, payload, options, { value: msgValue });
}
```

## Environment Variables

When using the API server:

- `PORT` - Server port (default: 3000)
- `{CHAIN}_RPC_URL` - RPC URL for each chain (e.g., `ETHEREUM_RPC_URL`, `ARBITRUM_RPC_URL`)

## License

MIT
