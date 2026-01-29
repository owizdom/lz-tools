import {
  createPublicClient,
  http,
  Address,
  Hex,
  PublicClient,
  Transport,
  Chain,
  padHex,
} from 'viem';
import { OAPP_ABI, OFT_ABI, MESSAGE_TYPES } from '../constants/abis.js';
import { ChainConfig, PeerConfig, EnforcedOptions } from '../types/index.js';
import { ZERO_ADDRESS } from '../constants/chains.js';

/**
 * Zero bytes32 constant
 */
const ZERO_BYTES32: Hex = '0x0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Reader for OApp/OFT contract state
 */
export class OAppReader {
  private client: PublicClient<Transport, Chain | undefined>;
  private oappAddress: Address;
  private chainConfig: ChainConfig;

  constructor(chainConfig: ChainConfig, oappAddress: Address) {
    this.chainConfig = chainConfig;
    this.oappAddress = oappAddress;
    this.client = createPublicClient({
      transport: http(chainConfig.rpcUrl),
    });
  }

  /**
   * Get peer address for a destination endpoint
   */
  async getPeer(dstEid: number): Promise<PeerConfig> {
    try {
      const result = await this.client.readContract({
        address: this.oappAddress,
        abi: OAPP_ABI,
        functionName: 'peers',
        args: [dstEid],
      });
      
      const peerAddress = result as Hex;
      const isSet = peerAddress !== ZERO_BYTES32;

      return {
        srcEid: this.chainConfig.eid,
        dstEid,
        peerAddress,
        isSet,
      };
    } catch (error) {
      return {
        srcEid: this.chainConfig.eid,
        dstEid,
        peerAddress: ZERO_BYTES32,
        isSet: false,
      };
    }
  }

  /**
   * Get owner address
   */
  async getOwner(): Promise<Address> {
    try {
      const result = await this.client.readContract({
        address: this.oappAddress,
        abi: OAPP_ABI,
        functionName: 'owner',
      });
      return result as Address;
    } catch (error) {
      return ZERO_ADDRESS;
    }
  }

  /**
   * Get endpoint address the OApp is connected to
   */
  async getEndpoint(): Promise<Address> {
    try {
      const result = await this.client.readContract({
        address: this.oappAddress,
        abi: OAPP_ABI,
        functionName: 'endpoint',
      });
      return result as Address;
    } catch (error) {
      return ZERO_ADDRESS;
    }
  }

  /**
   * Check if path initialization is allowed
   */
  async allowInitializePath(srcEid: number, senderBytes32: Hex): Promise<boolean> {
    try {
      const result = await this.client.readContract({
        address: this.oappAddress,
        abi: OAPP_ABI,
        functionName: 'allowInitializePath',
        args: [
          {
            srcEid,
            sender: senderBytes32,
            nonce: 0n,
          },
        ],
      });
      return result as boolean;
    } catch (error) {
      // If the function doesn't exist, assume it's using default implementation
      return true;
    }
  }

  /**
   * Get enforced options for a message type (OFT only)
   */
  async getEnforcedOptions(dstEid: number, msgType: number): Promise<EnforcedOptions> {
    try {
      const result = await this.client.readContract({
        address: this.oappAddress,
        abi: OFT_ABI,
        functionName: 'enforcedOptions',
        args: [dstEid, msgType],
      });
      
      const options = result as Hex;
      
      // Parse options to extract gas limit and value if present
      const { gasLimit, nativeValue } = this.parseOptions(options);

      return {
        msgType,
        options,
        gasLimit,
        nativeValue,
      };
    } catch (error) {
      return {
        msgType,
        options: '0x' as Hex,
        gasLimit: undefined,
        nativeValue: undefined,
      };
    }
  }

  /**
   * Get all enforced options for common message types
   */
  async getAllEnforcedOptions(dstEid: number): Promise<EnforcedOptions[]> {
    const options: EnforcedOptions[] = [];
    
    // Check SEND and SEND_AND_CALL message types
    for (const msgType of [MESSAGE_TYPES.SEND, MESSAGE_TYPES.SEND_AND_CALL]) {
      const opt = await this.getEnforcedOptions(dstEid, msgType);
      if (opt.options !== '0x') {
        options.push(opt);
      }
    }

    return options;
  }

  /**
   * Parse LayerZero options bytes to extract gas limit and native value
   * Options format: https://docs.layerzero.network/v2/tools/sdks/options
   */
  private parseOptions(options: Hex): { gasLimit?: bigint; nativeValue?: bigint } {
    if (!options || options === '0x' || options.length < 6) {
      return {};
    }

    try {
      // Options are encoded with a type prefix
      // Type 3 options: 0x0003 + worker options
      const optionsBytes = options.slice(2); // Remove 0x prefix
      
      if (optionsBytes.length < 4) {
        return {};
      }

      const optionType = parseInt(optionsBytes.slice(0, 4), 16);
      
      if (optionType !== 3) {
        return {};
      }

      // Parse worker options
      // Each option: workerId (1 byte) + optionLength (2 bytes) + optionData
      let offset = 4; // Skip option type
      let gasLimit: bigint | undefined;
      let nativeValue: bigint | undefined;

      while (offset < optionsBytes.length) {
        if (offset + 6 > optionsBytes.length) break;
        
        const workerId = parseInt(optionsBytes.slice(offset, offset + 2), 16);
        const optionLength = parseInt(optionsBytes.slice(offset + 2, offset + 6), 16);
        offset += 6;

        if (offset + optionLength * 2 > optionsBytes.length) break;

        const optionData = optionsBytes.slice(offset, offset + optionLength * 2);
        offset += optionLength * 2;

        // Worker ID 1 = Executor options
        if (workerId === 1) {
          // Option type 1 = lzReceive gas
          // Option type 2 = native drop
          const execOptionType = parseInt(optionData.slice(0, 2), 16);
          
          if (execOptionType === 1 && optionData.length >= 34) {
            // lzReceive option: type (1) + gas (16 bytes)
            gasLimit = BigInt('0x' + optionData.slice(2, 34));
          } else if (execOptionType === 2 && optionData.length >= 82) {
            // lzReceive + native: type (1) + gas (16) + value (16) + receiver (20)
            gasLimit = BigInt('0x' + optionData.slice(2, 34));
            nativeValue = BigInt('0x' + optionData.slice(34, 66));
          }
        }
      }

      return { gasLimit, nativeValue };
    } catch (error) {
      return {};
    }
  }

  /**
   * Get the OApp address
   */
  getAddress(): Address {
    return this.oappAddress;
  }

  /**
   * Get the chain configuration
   */
  getChainConfig(): ChainConfig {
    return this.chainConfig;
  }
}

/**
 * Convert an address to bytes32 format
 */
export function addressToBytes32(address: Address): Hex {
  return padHex(address, { size: 32 });
}

/**
 * Convert bytes32 to address (extract last 20 bytes)
 */
export function bytes32ToAddress(bytes32: Hex): Address {
  if (bytes32.length !== 66) {
    throw new Error('Invalid bytes32 length');
  }
  return ('0x' + bytes32.slice(-40)) as Address;
}
