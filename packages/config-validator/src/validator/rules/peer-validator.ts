import { Address, Hex } from 'viem';
import { PathwayConfig, ValidationIssue, ValidationSeverity } from '../../types/index.js';
import { addressToBytes32 } from '../../readers/oapp-reader.js';
import { ZERO_ADDRESS } from '../../constants/chains.js';

const ZERO_BYTES32: Hex = '0x0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Validate peer configuration for a pathway
 */
export function validatePeer(
  pathway: PathwayConfig,
  reversePathway?: PathwayConfig
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;

  // Check if peer is set
  if (!pathway.peer.isSet || pathway.peer.peerAddress === ZERO_BYTES32) {
    issues.push({
      severity: 'error',
      rule: 'peer-set',
      message: `Peer not set on ${pathway.srcChain} for destination ${pathway.dstChain}`,
      pathway: pathwayId,
      suggestion: `Call setPeer(${pathway.dstEid}, ${addressToBytes32(pathway.dstOApp)}) on ${pathway.srcChain}`,
      fixTransaction: {
        to: pathway.srcOApp,
        data: encodePeerSetCall(pathway.dstEid, pathway.dstOApp),
        description: `Set peer on ${pathway.srcChain} for ${pathway.dstChain}`,
      },
    });
    return issues;
  }

  // Check if peer address matches expected destination OApp
  const expectedPeerBytes32 = addressToBytes32(pathway.dstOApp);
  if (pathway.peer.peerAddress.toLowerCase() !== expectedPeerBytes32.toLowerCase()) {
    issues.push({
      severity: 'error',
      rule: 'peer-address-match',
      message: `Peer address mismatch on ${pathway.srcChain}: expected ${pathway.dstOApp}, got ${extractAddressFromBytes32(pathway.peer.peerAddress)}`,
      pathway: pathwayId,
      suggestion: `Update peer to ${pathway.dstOApp}`,
      fixTransaction: {
        to: pathway.srcOApp,
        data: encodePeerSetCall(pathway.dstEid, pathway.dstOApp),
        description: `Fix peer address on ${pathway.srcChain} for ${pathway.dstChain}`,
      },
    });
  }

  // Check bidirectional configuration if reverse pathway provided
  if (reversePathway) {
    if (!reversePathway.peer.isSet || reversePathway.peer.peerAddress === ZERO_BYTES32) {
      issues.push({
        severity: 'error',
        rule: 'peer-bidirectional',
        message: `Peer configured on ${pathway.srcChain} but not on ${pathway.dstChain} (bidirectional setup required)`,
        pathway: pathwayId,
        suggestion: `Set peer on ${pathway.dstChain} pointing to ${pathway.srcOApp}`,
      });
    } else {
      // Verify reverse peer points back correctly
      const expectedReverseBytes32 = addressToBytes32(pathway.srcOApp);
      if (reversePathway.peer.peerAddress.toLowerCase() !== expectedReverseBytes32.toLowerCase()) {
        issues.push({
          severity: 'error',
          rule: 'peer-bidirectional-match',
          message: `Bidirectional peer mismatch: ${pathway.dstChain} peer doesn't point back to ${pathway.srcOApp}`,
          pathway: pathwayId,
          suggestion: `Update peer on ${pathway.dstChain} to point to ${pathway.srcOApp}`,
        });
      }
    }
  }

  return issues;
}

/**
 * Encode setPeer function call
 */
function encodePeerSetCall(dstEid: number, peerAddress: Address): Hex {
  // setPeer(uint32 _eid, bytes32 _peer)
  // Function selector: 0x3400288b
  const selector = '0x3400288b';
  const eidHex = dstEid.toString(16).padStart(64, '0');
  const peerBytes32 = addressToBytes32(peerAddress).slice(2);
  return `${selector}${eidHex}${peerBytes32}` as Hex;
}

/**
 * Extract address from bytes32 (last 20 bytes)
 */
function extractAddressFromBytes32(bytes32: Hex): Address {
  return ('0x' + bytes32.slice(-40)) as Address;
}
