import { Address } from 'viem';
import { PathwayConfig, ValidationIssue } from '../../types/index.js';
import { ZERO_ADDRESS } from '../../constants/chains.js';

/**
 * Validate library configuration for a pathway
 */
export function validateLibrary(pathway: PathwayConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pathwayId = `${pathway.srcChain} -> ${pathway.dstChain}`;

  // Check send library
  if (
    pathway.libraryConfig.sendLibrary.toLowerCase() === ZERO_ADDRESS.toLowerCase()
  ) {
    issues.push({
      severity: 'error',
      rule: 'library-send-set',
      message: `No send library configured on ${pathway.srcChain} for ${pathway.dstChain}`,
      pathway: pathwayId,
      suggestion: 'Set a send library using EndpointV2.setSendLibrary()',
    });
  } else if (pathway.libraryConfig.isDefaultSendLib) {
    issues.push({
      severity: 'warning',
      rule: 'library-send-explicit',
      message: `Using default send library on ${pathway.srcChain} for ${pathway.dstChain}`,
      pathway: pathwayId,
      suggestion: `Explicitly set send library using EndpointV2.setSendLibrary() to avoid reliance on defaults that may change`,
    });
  }

  // Check receive library
  if (
    pathway.libraryConfig.receiveLibrary.toLowerCase() === ZERO_ADDRESS.toLowerCase()
  ) {
    issues.push({
      severity: 'error',
      rule: 'library-receive-set',
      message: `No receive library configured on ${pathway.dstChain} for messages from ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: 'Set a receive library using EndpointV2.setReceiveLibrary()',
    });
  } else if (pathway.libraryConfig.isDefaultReceiveLib) {
    issues.push({
      severity: 'warning',
      rule: 'library-receive-explicit',
      message: `Using default receive library on ${pathway.dstChain} for messages from ${pathway.srcChain}`,
      pathway: pathwayId,
      suggestion: `Explicitly set receive library using EndpointV2.setReceiveLibrary() to avoid reliance on defaults`,
    });
  }

  // Check if send and receive libraries are compatible versions
  // This is a simplified check - in reality, you'd check the actual library versions
  if (
    pathway.libraryConfig.sendLibrary !== ZERO_ADDRESS &&
    pathway.libraryConfig.receiveLibrary !== ZERO_ADDRESS
  ) {
    // Check if both are using the same ULN version (simplified)
    const sendIsV2 = isULNV2Library(pathway.libraryConfig.sendLibrary);
    const receiveIsV2 = isULNV2Library(pathway.libraryConfig.receiveLibrary);
    
    if (sendIsV2 !== receiveIsV2) {
      issues.push({
        severity: 'error',
        rule: 'library-version-match',
        message: `Send and receive libraries may be incompatible versions`,
        pathway: pathwayId,
        suggestion: 'Ensure both send and receive libraries are using the same ULN version',
      });
    }
  }

  return issues;
}

/**
 * Known ULN302 (V2) library addresses
 */
const KNOWN_ULN_V2_LIBRARIES: Record<string, Address[]> = {
  ethereum: [
    '0xbB2Ea70C9E858123480642Cf96acbcCE1372dCe1', // SendUln302
    '0xc02Ab410f0734EFa3F14628780e6e695156024C2', // ReceiveUln302
  ],
  arbitrum: [
    '0x975bcD720be66659e3EB3C0e4F1866a3020E493A', // SendUln302
    '0x7B9E184e07a6EE1aC23eAe0fe8D6Be2f663f05e6', // ReceiveUln302
  ],
  // Add more chains as needed
};

/**
 * Check if a library address is a known ULN V2 library
 */
function isULNV2Library(libraryAddress: Address): boolean {
  for (const libraries of Object.values(KNOWN_ULN_V2_LIBRARIES)) {
    if (libraries.some((lib) => lib.toLowerCase() === libraryAddress.toLowerCase())) {
      return true;
    }
  }
  // Assume unknown libraries are V2 for now
  return true;
}

/**
 * Get library type name
 */
export function getLibraryTypeName(address: Address): string {
  // Check if it's a known library and return its type
  for (const [chain, libraries] of Object.entries(KNOWN_ULN_V2_LIBRARIES)) {
    for (let i = 0; i < libraries.length; i++) {
      if (libraries[i].toLowerCase() === address.toLowerCase()) {
        return i % 2 === 0 ? 'SendUln302' : 'ReceiveUln302';
      }
    }
  }
  return 'Unknown Library';
}
