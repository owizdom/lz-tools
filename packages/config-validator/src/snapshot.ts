import type { ConfigValidator } from './validator/index.js';
import type { ConfigSnapshot, PathwaySnapshotEntry } from './types/index.js';

/**
 * Build a serializable snapshot of current on-chain config for the validator's deployments.
 */
export async function snapshotOApp(validator: ConfigValidator): Promise<ConfigSnapshot> {
  const pathways = await validator.readAllPathways();
  const deployments = validator.getDeploymentAddresses();

  const pathwayEntries: PathwaySnapshotEntry[] = pathways.map((p) => ({
    srcChain: p.srcChain,
    dstChain: p.dstChain,
    srcOApp: p.srcOApp,
    dstOApp: p.dstOApp,
    peerSet: p.peer.isSet,
    peerAddress: p.peer.isSet ? p.peer.peerAddress : undefined,
    sendDvns: p.sendDVNConfig.requiredDVNs.map((a) => String(a)),
    receiveDvns: p.receiveDVNConfig.requiredDVNs.map((a) => String(a)),
    confirmations: String(p.sendDVNConfig.confirmations),
    executorAddress: p.executorConfig.executorAddress,
    sendLibrary: p.libraryConfig.sendLibrary,
    receiveLibrary: p.libraryConfig.receiveLibrary,
  }));

  return {
    version: '1',
    timestamp: new Date().toISOString(),
    deployments: Object.entries(deployments).map(([chain, address]) => ({
      chain,
      address: String(address),
    })),
    pathways: pathwayEntries,
  };
}
