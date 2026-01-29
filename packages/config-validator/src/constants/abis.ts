/**
 * LayerZero V2 Contract ABIs for reading configuration state
 */

/**
 * EndpointV2 ABI - essential functions for reading OApp configuration
 */
export const ENDPOINT_V2_ABI = [
  // Get send library for an OApp
  {
    inputs: [
      { name: '_sender', type: 'address' },
      { name: '_dstEid', type: 'uint32' },
    ],
    name: 'getSendLibrary',
    outputs: [{ name: 'lib', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Get receive library for an OApp
  {
    inputs: [
      { name: '_receiver', type: 'address' },
      { name: '_srcEid', type: 'uint32' },
    ],
    name: 'getReceiveLibrary',
    outputs: [
      { name: 'lib', type: 'address' },
      { name: 'isDefault', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  // Get configuration for an OApp
  {
    inputs: [
      { name: '_oapp', type: 'address' },
      { name: '_lib', type: 'address' },
      { name: '_eid', type: 'uint32' },
      { name: '_configType', type: 'uint32' },
    ],
    name: 'getConfig',
    outputs: [{ name: 'config', type: 'bytes' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Get delegate for an OApp
  {
    inputs: [{ name: '_oapp', type: 'address' }],
    name: 'delegates',
    outputs: [{ name: 'delegate', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Check if pathway is initializable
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
      { name: '_receiver', type: 'address' },
    ],
    name: 'initializable',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Get default send library
  {
    inputs: [{ name: '_dstEid', type: 'uint32' }],
    name: 'defaultSendLibrary',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Get default receive library
  {
    inputs: [{ name: '_srcEid', type: 'uint32' }],
    name: 'defaultReceiveLibrary',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

/**
 * OApp ABI - functions for reading OApp state
 */
export const OAPP_ABI = [
  // Get peer address for a destination endpoint
  {
    inputs: [{ name: '_eid', type: 'uint32' }],
    name: 'peers',
    outputs: [{ name: 'peer', type: 'bytes32' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Get owner
  {
    inputs: [],
    name: 'owner',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Get endpoint address
  {
    inputs: [],
    name: 'endpoint',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Check if path initialization is allowed
  {
    inputs: [
      {
        components: [
          { name: 'srcEid', type: 'uint32' },
          { name: 'sender', type: 'bytes32' },
          { name: 'nonce', type: 'uint64' },
        ],
        name: 'origin',
        type: 'tuple',
      },
    ],
    name: 'allowInitializePath',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

/**
 * OFT ABI - additional functions for OFT contracts
 */
export const OFT_ABI = [
  ...OAPP_ABI,
  // Get enforced options
  {
    inputs: [
      { name: '_eid', type: 'uint32' },
      { name: '_msgType', type: 'uint16' },
    ],
    name: 'enforcedOptions',
    outputs: [{ name: 'options', type: 'bytes' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Get shared decimals
  {
    inputs: [],
    name: 'sharedDecimals',
    outputs: [{ name: '', type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

/**
 * ULN (Ultra Light Node) configuration types
 */
export const ULN_CONFIG_TYPE = {
  EXECUTOR: 1,
  ULN: 2,
} as const;

/**
 * Common message types
 */
export const MESSAGE_TYPES = {
  SEND: 1,
  SEND_AND_CALL: 2,
} as const;
