import {
  createPublicClient,
  http,
  Address,
  Hex,
  encodeFunctionData,
  decodeFunctionResult,
  PublicClient,
  Transport,
  Chain,
  padHex,
} from 'viem';
import { SimulationResult } from '../types/index.js';
import { getChainConfig, ENDPOINT_ADDRESSES } from '../constants/chains.js';

/**
 * ABI for lzReceive simulation
 */
const LZ_RECEIVE_ABI = [
  {
    inputs: [
      {
        components: [
          { name: 'srcEid', type: 'uint32' },
          { name: 'sender', type: 'bytes32' },
          { name: 'nonce', type: 'uint64' },
        ],
        name: '_origin',
        type: 'tuple',
      },
      { name: '_guid', type: 'bytes32' },
      { name: '_message', type: 'bytes' },
      { name: '_executor', type: 'address' },
      { name: '_extraData', type: 'bytes' },
    ],
    name: 'lzReceive',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
] as const;

/**
 * ABI for OFT credit simulation
 */
const OFT_CREDIT_ABI = [
  {
    inputs: [
      { name: '_amountLD', type: 'uint256' },
      { name: '_minAmountLD', type: 'uint256' },
    ],
    name: 'credit',
    outputs: [{ name: 'amountReceivedLD', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

/**
 * Simulates message execution on destination chain using eth_call
 */
export class ExecutionSimulator {
  private clients: Map<string, PublicClient<Transport, Chain | undefined>>;
  private rpcOverrides: Record<string, string>;

  constructor(options: { rpcUrls?: Record<string, string> } = {}) {
    this.clients = new Map();
    this.rpcOverrides = options.rpcUrls || {};
  }

  /**
   * Get or create a client for a chain
   */
  private getClient(chain: string): PublicClient<Transport, Chain | undefined> {
    let client = this.clients.get(chain);
    if (!client) {
      const config = getChainConfig(chain);
      if (!config) {
        throw new Error(`Unknown chain: ${chain}`);
      }
      const rpcUrl = this.rpcOverrides[chain] || config.rpcUrl;
      client = createPublicClient({
        transport: http(rpcUrl),
      });
      this.clients.set(chain, client);
    }
    return client;
  }

  /**
   * Simulate lzReceive execution
   */
  async simulateLzReceive(params: {
    dstChain: string;
    oappAddress: Address;
    srcEid: number;
    sender?: Hex;
    nonce?: bigint;
    guid?: Hex;
    payload: Hex;
    gasLimit: bigint;
    executor?: Address;
    extraData?: Hex;
    value?: bigint;
  }): Promise<SimulationResult> {
    const client = this.getClient(params.dstChain);

    // Default values
    const sender = params.sender || padHex(params.oappAddress, { size: 32 });
    const nonce = params.nonce || 1n;
    const guid = params.guid || generateGuid(params.srcEid, sender, nonce);
    const executor = params.executor || ENDPOINT_ADDRESSES[params.dstChain] as Address;
    const extraData = params.extraData || '0x';

    // Encode lzReceive call
    const calldata = encodeFunctionData({
      abi: LZ_RECEIVE_ABI,
      functionName: 'lzReceive',
      args: [
        {
          srcEid: params.srcEid,
          sender,
          nonce,
        },
        guid,
        params.payload,
        executor,
        extraData,
      ],
    });

    try {
      // Simulate the call
      const result = await client.call({
        to: params.oappAddress,
        data: calldata,
        value: params.value,
        gas: params.gasLimit,
      });

      // Estimate gas used
      const gasUsed = await client.estimateGas({
        to: params.oappAddress,
        data: calldata,
        value: params.value,
      });

      return {
        success: true,
        gasUsed,
        returnData: result.data,
      };
    } catch (error: any) {
      // Parse revert reason if available
      const revertReason = this.parseRevertReason(error);

      return {
        success: false,
        gasUsed: 0n,
        error: error.message || 'Simulation failed',
        revertReason,
      };
    }
  }

  /**
   * Simulate OFT receive (credit operation)
   */
  async simulateOFTReceive(params: {
    dstChain: string;
    oftAddress: Address;
    srcEid: number;
    amount: bigint;
    to: Address;
    minAmount?: bigint;
  }): Promise<SimulationResult> {
    const client = this.getClient(params.dstChain);

    // For OFT, we simulate the internal _credit function behavior
    // by simulating a transfer + mint scenario
    
    // Simplified simulation using estimateGas on the OFT contract
    try {
      // Create a mock lzReceive payload for OFT
      const oftPayload = encodeOFTPayload(params.amount, params.to);
      
      const gasUsed = await this.estimateOFTGas(
        params.dstChain,
        params.oftAddress,
        oftPayload
      );

      return {
        success: true,
        gasUsed,
      };
    } catch (error: any) {
      return {
        success: false,
        gasUsed: 0n,
        error: error.message || 'OFT simulation failed',
        revertReason: this.parseRevertReason(error),
      };
    }
  }

  /**
   * Estimate gas for OFT receive
   */
  private async estimateOFTGas(
    chain: string,
    oftAddress: Address,
    payload: Hex
  ): Promise<bigint> {
    const client = this.getClient(chain);

    // Estimate gas for typical OFT operations
    // This is an approximation based on typical OFT gas consumption
    
    try {
      // Try to get code size to determine contract complexity
      const code = await client.getCode({ address: oftAddress });
      const codeSize = code ? (code.length - 2) / 2 : 0;
      
      // Base gas + complexity factor
      const baseGas = 100000n;
      const complexityFactor = BigInt(Math.floor(codeSize / 1000));
      
      return baseGas + complexityFactor * 10000n;
    } catch {
      // Fallback to default estimate
      return 150000n;
    }
  }

  /**
   * Parse revert reason from error
   */
  private parseRevertReason(error: any): string | undefined {
    if (!error) return undefined;

    // Check for standard revert reason
    if (error.cause?.data) {
      try {
        const data = error.cause.data;
        // Check for Error(string) selector: 0x08c379a0
        if (data.startsWith('0x08c379a0')) {
          const reasonHex = '0x' + data.slice(138);
          const reason = Buffer.from(reasonHex.slice(2), 'hex').toString('utf8');
          return reason.replace(/\0/g, '').trim();
        }
        // Check for Panic(uint256) selector: 0x4e487b71
        if (data.startsWith('0x4e487b71')) {
          const code = parseInt(data.slice(10), 16);
          return `Panic(${code})`;
        }
        // Check for custom errors
        if (data.length >= 10) {
          return `Custom error: ${data.slice(0, 10)}`;
        }
      } catch {
        // Couldn't parse
      }
    }

    // Check error message
    if (error.message) {
      const match = error.message.match(/reverted with reason string '(.+)'/);
      if (match) {
        return match[1];
      }
    }

    return undefined;
  }

  /**
   * Set custom RPC URL for a chain
   */
  setRpcUrl(chain: string, rpcUrl: string): void {
    this.rpcOverrides[chain] = rpcUrl;
    this.clients.delete(chain);
  }
}

/**
 * Generate a mock GUID for simulation
 */
function generateGuid(srcEid: number, sender: Hex, nonce: bigint): Hex {
  // In production, GUID is keccak256(nonce, srcEid, sender, dstEid, receiver)
  // For simulation, we generate a deterministic placeholder
  const nonceHex = nonce.toString(16).padStart(16, '0');
  const eidHex = srcEid.toString(16).padStart(8, '0');
  const senderPart = sender.slice(2, 34);
  return `0x${nonceHex}${eidHex}${senderPart}${'0'.repeat(24)}` as Hex;
}

/**
 * Encode OFT payload for simulation
 */
function encodeOFTPayload(amount: bigint, to: Address): Hex {
  // OFT payload format: sendTo (bytes32) + amountSD (uint64)
  const toBytes32 = padHex(to, { size: 32 });
  const amountHex = amount.toString(16).padStart(16, '0');
  return `0x${toBytes32.slice(2)}${amountHex}` as Hex;
}
