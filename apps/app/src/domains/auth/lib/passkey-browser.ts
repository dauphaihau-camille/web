import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

export function isPasskeySupported(): boolean {
  return browserSupportsWebAuthn();
}

export async function getPasskeyRegistrationCredential(
  options: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const credential = await startRegistration({
    optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON,
  });

  return credential as unknown as Record<string, unknown>;
}

export async function getPasskeyAuthenticationCredential(
  options: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const credential = await startAuthentication({
    optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON,
  });

  return credential as unknown as Record<string, unknown>;
}

export function isPasskeyCancellation(error: unknown): boolean {
  return error instanceof Error
    && (error.name === 'NotAllowedError' || error.name === 'AbortError');
}

function hasInvalidStateErrorName(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'name' in error
    && error.name === 'InvalidStateError';
}

export function isPasskeyInvalidState(error: unknown): boolean {
  if (hasInvalidStateErrorName(error)) {
    return true;
  }

  return typeof error === 'object'
    && error !== null
    && 'cause' in error
    && hasInvalidStateErrorName(error.cause);
}
