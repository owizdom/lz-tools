import { Address, Hex } from 'viem';
import {
  ChainConfig,
  OAppDeployment,
  PathwayConfig,
  ValidationReport,
  PathwayValidationResult,
  ValidatorConfig,
} from '../types/index.js';
import { EndpointReader, createEndpointReaders } from '../readers/endpoint-reader.js';
import { OAppReader, addressToBytes32 } from '../readers/oapp-reader.js';
import { getChainConfig, ZERO_ADDRESS } from '../constants/chains.js';

/**
 * Main validator orchestrator for OApp configurations
 */
export class ConfigValidator {
  private chainConfigs: Map<string, ChainConfig>;
  private endpointReaders: Map<string, EndpointReader>;
  private deployments: OAppDeployment[];
  private config: ValidatorConfig;

  constructor(config: ValidatorConfig) {
    this.config = config;
    this.chainConfigs = new Map();
    this.deployments = config.deployments;

    // Initialize chain configs
    for (const chain of config.chains) {
      this.chainConfigs.set(chain.name, chain);
    }

    // Create endpoint readers
    this.endpointReaders = createEndpointReaders(config.chains);
  }

  /**
   * Read complete pathway configuration from on-chain state
   */
  async readPathwayConfig(
    srcDeployment: OAppDeployment,
    dstDeployment: OAppDeployment
  ): Promise<PathwayConfig> {
    const srcChainConfig = this.chainConfigs.get(srcDeployment.chainName);
    const dstChainConfig = this.chainConfigs.get(dstDeployment.chainName);

    if (!srcChainConfig || !dstChainConfig) {
      throw new Error(
        `Missing chain config for ${srcDeployment.chainName} or ${dstDeployment.chainName}`
      );
    }

    const srcEndpointReader = this.endpointReaders.get(srcDeployment.chainName);
    const dstEndpointReader = this.endpointReaders.get(dstDeployment.chainName);

    if (!srcEndpointReader || !dstEndpointReader) {
      throw new Error(
        `Missing endpoint reader for ${srcDeployment.chainName} or ${dstDeployment.chainName}`
      );
    }

    // Create OApp readers
    const srcOAppReader = new OAppReader(srcChainConfig, srcDeployment.address);
    const dstOAppReader = new OAppReader(dstChainConfig, dstDeployment.address);

    // Read peer configuration (from source perspective)
    const peer = await srcOAppReader.getPeer(dstDeployment.eid);

    // Read library configuration
    const sendLibConfig = await srcEndpointReader.getLibraryConfig(
      srcDeployment.address,
      dstDeployment.eid,
      true
    );

    const receiveLibConfig = await dstEndpointReader.getLibraryConfig(
      dstDeployment.address,
      srcDeployment.eid,
      false
    );

    // Read DVN configurations
    const sendDVNConfig = await srcEndpointReader.getDVNConfig(
      srcDeployment.address,
      sendLibConfig.sendLibrary,
      dstDeployment.eid
    );

    const receiveDVNConfig = await dstEndpointReader.getDVNConfig(
      dstDeployment.address,
      receiveLibConfig.receiveLibrary,
      srcDeployment.eid
    );

    // Read executor configuration
    const executorConfig = await srcEndpointReader.getExecutorConfig(
      srcDeployment.address,
      sendLibConfig.sendLibrary,
      dstDeployment.eid
    );

    // Read enforced options
    const enforcedOptions = await srcOAppReader.getAllEnforcedOptions(dstDeployment.eid);

    // Read delegate and owner
    const delegate = await srcEndpointReader.getDelegate(srcDeployment.address);
    const owner = await srcOAppReader.getOwner();

    return {
      srcChain: srcDeployment.chainName,
      srcOApp: srcDeployment.address,
      srcEid: srcDeployment.eid,
      dstChain: dstDeployment.chainName,
      dstOApp: dstDeployment.address,
      dstEid: dstDeployment.eid,
      peer,
      sendDVNConfig,
      receiveDVNConfig,
      executorConfig,
      libraryConfig: {
        sendLibrary: sendLibConfig.sendLibrary,
        receiveLibrary: receiveLibConfig.receiveLibrary,
        isDefaultSendLib: sendLibConfig.isDefaultSendLib,
        isDefaultReceiveLib: receiveLibConfig.isDefaultReceiveLib,
      },
      enforcedOptions,
      delegate,
      owner,
    };
  }

  /**
   * Read all pathway configurations for the OApp deployments
   */
  async readAllPathways(): Promise<PathwayConfig[]> {
    const pathways: PathwayConfig[] = [];

    // For each pair of deployments, read both directions
    for (let i = 0; i < this.deployments.length; i++) {
      for (let j = 0; j < this.deployments.length; j++) {
        if (i !== j) {
          const pathway = await this.readPathwayConfig(
            this.deployments[i],
            this.deployments[j]
          );
          pathways.push(pathway);
        }
      }
    }

    return pathways;
  }

  /**
   * Get the number of pathways to validate
   */
  getPathwayCount(): number {
    const n = this.deployments.length;
    return n * (n - 1); // All pairs, both directions
  }

  /**
   * Get deployment addresses map
   */
  getDeploymentAddresses(): Record<string, Address> {
    const addresses: Record<string, Address> = {};
    for (const deployment of this.deployments) {
      addresses[deployment.chainName] = deployment.address;
    }
    return addresses;
  }

  /**
   * Get chain config by name
   */
  getChainConfig(chainName: string): ChainConfig | undefined {
    return this.chainConfigs.get(chainName);
  }

  /**
   * Get all chain configs
   */
  getAllChainConfigs(): ChainConfig[] {
    return Array.from(this.chainConfigs.values());
  }
}

/**
 * Create a validator from a simplified configuration
 */
export function createValidator(options: {
  deployments: Array<{
    chain: string;
    address: Address;
    rpcUrl?: string;
  }>;
  generateFixes?: boolean;
  skipRules?: string[];
  strict?: boolean;
  oft?: boolean;
}): ConfigValidator {
  const chains: ChainConfig[] = [];
  const deployments: OAppDeployment[] = [];

  for (const deployment of options.deployments) {
    const chainConfig = getChainConfig(deployment.chain, deployment.rpcUrl);
    chains.push(chainConfig);
    deployments.push({
      chainName: chainConfig.name,
      address: deployment.address,
      eid: chainConfig.eid,
    });
  }

  return new ConfigValidator({
    chains,
    deployments,
    generateFixes: options.generateFixes,
    skipRules: options.skipRules,
    strict: options.strict,
    oft: options.oft,
  });
}
