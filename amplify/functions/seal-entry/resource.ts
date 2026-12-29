import { defineFunction, secret } from '@aws-amplify/backend';

/**
 * Server-side provenance seal.
 * HMAC-SHA256 over (user subject + previous hash + canonical entry payload)
 * using a secret that never reaches the browser, so hashes cannot be forged
 * from devtools.
 */
export const sealEntryFn = defineFunction({
  name: 'seal-entry',
  entry: './handler.ts',
  timeoutSeconds: 10,
  memoryMB: 128,
  environment: {
    PROVENANCE_SECRET: secret('PROVENANCE_SECRET'),
  },
});
