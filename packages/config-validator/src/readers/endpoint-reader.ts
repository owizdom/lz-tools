import {
  createPublicClient,
  http,
  Address,
  Hex,
  decodeAbiParameters,
  PublicClient,
  Transport,
  Chain,
} from 'viem';
import { ENDPOINT_V2_ABI, ULN_CONFIG_TYPE } from '../constants/abis.js';
import { ChainConfig, DVNConfig, ExecutorConfig, LibraryConfig } from '../types/index.js';
import { ZERO_ADDRESS } from '../constants/chains.js';

/**
 * Reader for LayerZero EndpointV2 contract state
 */
export class EndpointReader {
  private client: PublicClient<Transport, Chain | undefined>;
  private endpointAddress: Address;
  private chainConfig: ChainConfig;

  constructor(chainConfig: ChainConfig) {
    this.chainConfig = chainConfig;
    this.endpointAddress = chainConfig.endpointAddress;
    this.client = createPublicClient({
      transport: http(chainConfig.rpcUrl),
    });
  }

  /**
   * Get the send library address for an OApp to a destination
   */
  async getSendLibrary(oappAddress: Address, dstEid: number): Promise<Address> {
    try {
      const result = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'getSendLibrary',
        args: [oappAddress, dstEid],
      });
      return result as Address;
    } catch (error) {
      throw new Error(
        `Failed to get send library for ${oappAddress} on ${this.chainConfig.name} to eid ${dstEid}: ${error}`
      );
    }
  }

  /**
   * Get the receive library address for an OApp from a source
   */
  async getReceiveLibrary(
    oappAddress: Address,
    srcEid: number
  ): Promise<{ library: Address; isDefault: boolean }> {
    try {
      const result = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'getReceiveLibrary',
        args: [oappAddress, srcEid],
      });
      const [library, isDefault] = result as [Address, boolean];
      return { library, isDefault };
    } catch (error) {
      throw new Error(
        `Failed to get receive library for ${oappAddress} on ${this.chainConfig.name} from eid ${srcEid}: ${error}`
      );
    }
  }

  /**
   * Get the default send library for a destination
   */
  async getDefaultSendLibrary(dstEid: number): Promise<Address> {
    try {
      const result = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'defaultSendLibrary',
        args: [dstEid],
      });
      return result as Address;
    } catch (error) {
      throw new Error(
        `Failed to get default send library on ${this.chainConfig.name} for eid ${dstEid}: ${error}`
      );
    }
  }

  /**
   * Get the default receive library for a source
   */
  async getDefaultReceiveLibrary(srcEid: number): Promise<Address> {
    try {
      const result = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'defaultReceiveLibrary',
        args: [srcEid],
      });
      return result as Address;
    } catch (error) {
      throw new Error(
        `Failed to get default receive library on ${this.chainConfig.name} for eid ${srcEid}: ${error}`
      );
    }
  }

  /**
   * Get the delegate address for an OApp
   */
  async getDelegate(oappAddress: Address): Promise<Address> {
    try {
      const result = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'delegates',
        args: [oappAddress],
      });
      return result as Address;
    } catch (error) {
      throw new Error(
        `Failed to get delegate for ${oappAddress} on ${this.chainConfig.name}: ${error}`
      );
    }
  }

  /**
   * Get ULN (DVN) configuration for an OApp
   */
  async getDVNConfig(
    oappAddress: Address,
    libraryAddress: Address,
    remoteEid: number
  ): Promise<DVNConfig> {
    try {
      const configBytes = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'getConfig',
        args: [oappAddress, libraryAddress, remoteEid, ULN_CONFIG_TYPE.ULN],
      });

      // Decode ULN config: (uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs)
      const decoded = decodeAbiParameters(
        [
          { name: 'confirmations', type: 'uint64' },
          { name: 'requiredDVNCount', type: 'uint8' },
          { name: 'optionalDVNCount', type: 'uint8' },
          { name: 'optionalDVNThreshold', type: 'uint8' },
          { name: 'requiredDVNs', type: 'address[]' },
          { name: 'optionalDVNs', type: 'address[]' },
        ],
        configBytes as Hex
      );

      return {
        confirmations: decoded[0],
        requiredDVNs: decoded[4] as Address[],
        optionalDVNs: decoded[5] as Address[],
        optionalDVNThreshold: decoded[3],
      };
    } catch (error) {
      // Return empty config if not set
      return {
        confirmations: 0n,
        requiredDVNs: [],
        optionalDVNs: [],
        optionalDVNThreshold: 0,
      };
    }
  }

  /**
   * Get Executor configuration for an OApp
   */
  async getExecutorConfig(
    oappAddress: Address,
    libraryAddress: Address,
    remoteEid: number
  ): Promise<ExecutorConfig> {
    try {
      const configBytes = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'getConfig',
        args: [oappAddress, libraryAddress, remoteEid, ULN_CONFIG_TYPE.EXECUTOR],
      });

      // Decode Executor config: (uint32 maxMessageSize, address executor)
      const decoded = decodeAbiParameters(
        [
          { name: 'maxMessageSize', type: 'uint32' },
          { name: 'executor', type: 'address' },
        ],
        configBytes as Hex
      );

      return {
        maxMessageSize: decoded[0],
        executorAddress: decoded[1] as Address,
      };
    } catch (error) {
      // Return empty config if not set
      return {
        maxMessageSize: 0,
        executorAddress: ZERO_ADDRESS,
      };
    }
  }

  /**
   * Get complete library configuration for a pathway
   */
  async getLibraryConfig(
    oappAddress: Address,
    remoteEid: number,
    isSendSide: boolean
  ): Promise<LibraryConfig> {
    if (isSendSide) {
      const sendLib = await this.getSendLibrary(oappAddress, remoteEid);
      const defaultSendLib = await this.getDefaultSendLibrary(remoteEid);
      const isDefault = sendLib.toLowerCase() === defaultSendLib.toLowerCase();

      return {
        sendLibrary: sendLib,
        receiveLibrary: ZERO_ADDRESS,
        isDefaultSendLib: isDefault,
        isDefaultReceiveLib: false,
      };
    } else {
      const { library: receiveLib, isDefault } = await this.getReceiveLibrary(
        oappAddress,
        remoteEid
      );

      return {
        sendLibrary: ZERO_ADDRESS,
        receiveLibrary: receiveLib,
        isDefaultSendLib: false,
        isDefaultReceiveLib: isDefault,
      };
    }
  }

  /**
   * Check if a pathway is initializable
   */
  async isInitializable(
    receiverAddress: Address,
    srcEid: number,
    senderBytes32: Hex
  ): Promise<boolean> {
    try {
      const result = await this.client.readContract({
        address: this.endpointAddress,
        abi: ENDPOINT_V2_ABI,
        functionName: 'initializable',
        args: [
          {
            srcEid,
            sender: senderBytes32,
            nonce: 0n,
          },
          receiverAddress,
        ],
      });
      return result as boolean;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get chain configuration
   */
  getChainConfig(): ChainConfig {
    return this.chainConfig;
  }
}

/**
 * Create endpoint readers for multiple chains
 */
export function createEndpointReaders(
  chainConfigs: ChainConfig[]
): Map<string, EndpointReader> {
  const readers = new Map<string, EndpointReader>();
  for (const config of chainConfigs) {
    readers.set(config.name, new EndpointReader(config));
  }
  return readers;
}
