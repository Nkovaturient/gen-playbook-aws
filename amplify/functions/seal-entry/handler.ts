import { createHmac } from 'node:crypto';

export const handler = async (event) => {
  const args = event?.arguments || {};
  const payload = String(args.payload ?? '');
  const prevHash = String(args.prevHash ?? '');

  const secretValue = process.env.PROVENANCE_SECRET;
  if (!secretValue) {
    throw new Error('PROVENANCE_SECRET is not configured');
  }

  const identity = event?.identity || {};
  const subject = identity.sub || identity.username || 'anonymous';

  // Domain-separated canonical string: subject, chain link, payload.
  const message = `${subject}\n${prevHash || 'GENESIS'}\n${payload}`;
  const digest = createHmac('sha256', secretValue).update(message).digest('hex');

  return `sha256:${digest}`;
};
