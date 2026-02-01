import type { ConfigSnapshot, DriftReport, DriftChange } from './types/index.js';

/**
 * Compare current snapshot to a previous snapshot and report drift.
 */
export function compareToSnapshot(
  current: ConfigSnapshot,
  snapshot: ConfigSnapshot,
  snapshotPath: string = 'snapshot'
): DriftReport {
  const changes: DriftChange[] = [];

  const currentByPathway = new Map<string, (typeof current.pathways)[0]>();
  for (const p of current.pathways) {
    currentByPathway.set(`${p.srcChain} -> ${p.dstChain}`, p);
  }

  const snapshotByPathway = new Map<string, (typeof snapshot.pathways)[0]>();
  for (const p of snapshot.pathways) {
    snapshotByPathway.set(`${p.srcChain} -> ${p.dstChain}`, p);
  }

  for (const [pathwayId, snap] of snapshotByPathway) {
    const cur = currentByPathway.get(pathwayId);
    if (!cur) {
      changes.push({
        chain: snap.srcChain,
        pathway: pathwayId,
        field: 'pathway',
        expected: pathwayId,
        actual: undefined,
        severity: 'warn',
      });
      continue;
    }

    if (snap.peerSet !== cur.peerSet || (snap.peerAddress !== cur.peerAddress)) {
      changes.push({
        chain: cur.srcChain,
        pathway: pathwayId,
        field: 'peer',
        expected: { peerSet: snap.peerSet, peerAddress: snap.peerAddress },
        actual: { peerSet: cur.peerSet, peerAddress: cur.peerAddress },
        severity: 'error',
      });
    }

    const snapDvns = snap.sendDvns.join(',');
    const curDvns = cur.sendDvns.join(',');
    if (snapDvns !== curDvns) {
      changes.push({
        chain: cur.srcChain,
        pathway: pathwayId,
        field: 'sendDvns',
        expected: snap.sendDvns,
        actual: cur.sendDvns,
        severity: 'error',
      });
    }

    const snapRecv = snap.receiveDvns.join(',');
    const curRecv = cur.receiveDvns.join(',');
    if (snapRecv !== curRecv) {
      changes.push({
        chain: cur.dstChain,
        pathway: pathwayId,
        field: 'receiveDvns',
        expected: snap.receiveDvns,
        actual: cur.receiveDvns,
        severity: 'error',
      });
    }

    if (snap.executorAddress !== cur.executorAddress) {
      changes.push({
        chain: cur.dstChain,
        pathway: pathwayId,
        field: 'executor',
        expected: snap.executorAddress,
        actual: cur.executorAddress,
        severity: 'error',
      });
    }

    if (snap.confirmations !== cur.confirmations) {
      changes.push({
        chain: cur.srcChain,
        pathway: pathwayId,
        field: 'confirmations',
        expected: snap.confirmations,
        actual: cur.confirmations,
        severity: 'error',
      });
    }
  }

  return {
    snapshotPath,
    changes,
    hasDrift: changes.length > 0,
  };
}
