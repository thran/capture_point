import crypto from 'node:crypto';

export function sessionCookieName() {
  return 'capture_session';
}

export function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('base64url');
}
