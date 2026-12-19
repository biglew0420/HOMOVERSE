/** Local stand-in for a wagmi mock connector and an OnchainKit wallet button.
 *  The live bundle does not open a wallet provider, does not use a Coinbase key,
 *  and does not broadcast a transaction. HOMO is not sold here.
 */
export const MOCK_CONNECTOR = {
  id: 'mock',
  name: 'House wallet',
  chains: [
    { id: 1, name: 'Ethereum', token: '0x98D5C98c4BE04aD321C82Ab2adaA7dcd33E5168b' },
    { id: 8453, name: 'Base', token: '0xb09c1F3bCDc8383f0b4E347346A2157Acd74d411' },
  ],
} as const;

export function browserFill(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytes;
}
