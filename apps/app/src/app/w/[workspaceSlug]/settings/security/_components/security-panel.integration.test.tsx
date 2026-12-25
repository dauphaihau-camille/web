import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderWithProviders } from '@shared/test/render';
import { mswServer } from '@shared/test/msw/server';

import { SecurityPanel } from './security-panel';

const passkeysUrlPattern = /\/auth\/passkeys\/?$/;
const passkeyRegisterOptionsUrlPattern = /\/auth\/passkeys\/register\/options\/?$/;
const passkeyRegisterVerifyUrlPattern = /\/auth\/passkeys\/register\/verify\/?$/;
const passkeyDeleteUrlPattern = /\/auth\/passkeys\/[^/]+\/?$/;

const { startRegistrationMock } = vi.hoisted(() => ({
  startRegistrationMock: vi.fn(),
}));

vi.mock('@simplewebauthn/browser', () => ({
  browserSupportsWebAuthn: () => true,
  startAuthentication: vi.fn(),
  startRegistration: startRegistrationMock,
}));

const existingPasskey = {
  id: 'passkey-1',
  device_label: 'MacBook Pro',
  created_at: '2026-01-01T00:00:00.000Z',
  last_used_at: null,
};

describe('SecurityPanel integration', () => {
  beforeEach(() => {
    startRegistrationMock.mockReset();
  });

  it('lists passkeys and removes one by id', async () => {
    const user = userEvent.setup();
    let passkeys = [existingPasskey];
    let deletedPath: string | null = null;

    mswServer.use(
      http.get(passkeysUrlPattern, () => HttpResponse.json({ passkeys })),
      http.delete(passkeyDeleteUrlPattern, ({ request }) => {
        deletedPath = new URL(request.url).pathname;
        passkeys = [];

        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderWithProviders(<SecurityPanel />);

    expect(await screen.findByText('MacBook Pro')).toBeInTheDocument();
    expect(screen.getByText('1 passkey')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Actions for MacBook Pro' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Remove' }),
    );

    expect(await screen.findByText('Remove passkey?')).toBeInTheDocument();
    expect(deletedPath).toBeNull();
    expect(screen.getByText('MacBook Pro')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove passkey' }));

    await waitFor(() => {
      expect(screen.getByText('No passkeys registered')).toBeInTheDocument();
    });
    expect(deletedPath).toContain('/auth/passkeys/passkey-1');
  });

  it('does not remove a passkey when removal is canceled', async () => {
    const user = userEvent.setup();
    let deleteCount = 0;

    mswServer.use(
      http.get(passkeysUrlPattern, () =>
        HttpResponse.json({ passkeys: [existingPasskey] })),
      http.delete(passkeyDeleteUrlPattern, () => {
        deleteCount += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderWithProviders(<SecurityPanel />);

    expect(await screen.findByText('MacBook Pro')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Actions for MacBook Pro' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Remove' }),
    );

    expect(await screen.findByText('Remove passkey?')).toBeInTheDocument();
    expect(screen.getByText(/You won't be able to sign in with this passkey anymore./))
      .toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      expect(screen.queryByText('Remove passkey?')).not.toBeInTheDocument();
    });
    expect(deleteCount).toBe(0);
    expect(screen.getByText('MacBook Pro')).toBeInTheDocument();
  });

  it('renames a passkey from the actions menu', async () => {
    const user = userEvent.setup();
    let passkeys = [existingPasskey];
    let renameRequestBody: unknown = null;
    let renamePath: string | null = null;

    mswServer.use(
      http.get(passkeysUrlPattern, () => HttpResponse.json({ passkeys })),
      http.patch(passkeyDeleteUrlPattern, async ({ request }) => {
        renamePath = new URL(request.url).pathname;
        renameRequestBody = await request.json();
        const updatedPasskey = {
          ...existingPasskey,
          device_label: 'Work MacBook',
        };
        passkeys = [updatedPasskey];
        return HttpResponse.json(updatedPasskey);
      }),
    );

    renderWithProviders(<SecurityPanel />);

    expect(await screen.findByText('MacBook Pro')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Actions for MacBook Pro' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Rename' }),
    );

    const nameInput = screen.getByRole('textbox', { name: 'Passkey name' });
    expect(nameInput).toHaveValue('MacBook Pro');

    await user.clear(nameInput);
    await user.type(nameInput, 'Work MacBook');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Work MacBook')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Passkey name' })).not.toBeInTheDocument();
    expect(renamePath).toContain('/auth/passkeys/passkey-1');
    expect(renameRequestBody).toEqual({ device_label: 'Work MacBook' });
  });

  it('cancels renaming a passkey without sending a request', async () => {
    const user = userEvent.setup();
    let patchCount = 0;

    mswServer.use(
      http.get(passkeysUrlPattern, () =>
        HttpResponse.json({ passkeys: [existingPasskey] })),
      http.patch(passkeyDeleteUrlPattern, () => {
        patchCount += 1;
        return HttpResponse.json(existingPasskey);
      }),
    );

    renderWithProviders(<SecurityPanel />);

    expect(await screen.findByText('MacBook Pro')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Actions for MacBook Pro' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Rename' }),
    );

    const nameInput = screen.getByRole('textbox', { name: 'Passkey name' });
    expect(nameInput).toHaveValue('MacBook Pro');
    await user.clear(nameInput);
    await user.type(nameInput, 'Temporary name');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('textbox', { name: 'Passkey name' })).not.toBeInTheDocument();
    expect(screen.getByText('MacBook Pro')).toBeInTheDocument();
    expect(patchCount).toBe(0);
  });

  it('registers a passkey from the New passkey action', async () => {
    const user = userEvent.setup();
    let verifyRequestBody: unknown = null;
    let passkeys: typeof existingPasskey[] = [];

    startRegistrationMock.mockResolvedValue({
      id: 'new-credential',
      rawId: 'new-credential',
      response: {},
      type: 'public-key',
    });

    mswServer.use(
      http.get(passkeysUrlPattern, () => HttpResponse.json({ passkeys })),
      http.post(passkeyRegisterOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'register-challenge-1',
          options: {
            challenge: 'challenge-value',
            rp: { id: 'localhost', name: 'Camille' },
          },
        })),
      http.post(passkeyRegisterVerifyUrlPattern, async ({ request }) => {
        verifyRequestBody = await request.json();
        const createdPasskey = {
          id: 'passkey-2',
          device_label: 'Passkey 1',
          created_at: '2026-12-23T00:00:00.000Z',
          last_used_at: null,
        };
        passkeys = [createdPasskey];
        return HttpResponse.json(createdPasskey, { status: 201 });
      }),
    );

    renderWithProviders(<SecurityPanel />);

    expect(await screen.findByText('No passkeys registered')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New passkey' }));

    await waitFor(() => {
      expect(verifyRequestBody).toEqual({
        challenge_id: 'register-challenge-1',
        credential: {
          id: 'new-credential',
          rawId: 'new-credential',
          response: {},
          type: 'public-key',
        },
        device_label: 'Passkey 1',
      });
    });
    expect(await screen.findByText('Passkey 1')).toBeInTheDocument();
    expect(screen.getByText('1 passkey')).toBeInTheDocument();
    expect(startRegistrationMock).toHaveBeenCalledWith({
      optionsJSON: {
        challenge: 'challenge-value',
        rp: { id: 'localhost', name: 'Camille' },
      },
    });
  });

  it('uses the next numbered default label when adding another passkey', async () => {
    const user = userEvent.setup();
    let verifyRequestBody: unknown = null;
    let passkeys = [
      {
        ...existingPasskey,
        id: 'passkey-1',
        device_label: 'Passkey 1',
      },
    ];

    startRegistrationMock.mockResolvedValue({
      id: 'new-credential',
      rawId: 'new-credential',
      response: {},
      type: 'public-key',
    });

    mswServer.use(
      http.get(passkeysUrlPattern, () => HttpResponse.json({ passkeys })),
      http.post(passkeyRegisterOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'register-challenge-1',
          options: { challenge: 'challenge-value' },
        })),
      http.post(passkeyRegisterVerifyUrlPattern, async ({ request }) => {
        verifyRequestBody = await request.json();
        const createdPasskey = {
          id: 'passkey-2',
          device_label: 'Passkey 2',
          created_at: '2026-12-23T00:00:00.000Z',
          last_used_at: null,
        };
        passkeys = [...passkeys, createdPasskey];
        return HttpResponse.json(createdPasskey, { status: 201 });
      }),
    );

    renderWithProviders(<SecurityPanel />);

    expect(await screen.findByText('Passkey 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New passkey' }));

    await waitFor(() => {
      expect(verifyRequestBody).toEqual({
        challenge_id: 'register-challenge-1',
        credential: {
          id: 'new-credential',
          rawId: 'new-credential',
          response: {},
          type: 'public-key',
        },
        device_label: 'Passkey 2',
      });
    });
    expect(await screen.findByText('Passkey 2')).toBeInTheDocument();
    expect(screen.getByText('2 passkeys')).toBeInTheDocument();
  });

  it('stays silent when the user cancels passkey registration', async () => {
    const user = userEvent.setup();
    const cancellation = new Error('The operation was canceled');
    cancellation.name = 'NotAllowedError';
    startRegistrationMock.mockRejectedValue(cancellation);

    mswServer.use(
      http.get(passkeysUrlPattern, () => HttpResponse.json({ passkeys: [] })),
      http.post(passkeyRegisterOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'register-challenge-1',
          options: { challenge: 'challenge-value' },
        })),
    );

    renderWithProviders(<SecurityPanel />);

    await screen.findByText('No passkeys registered');
    await user.click(screen.getByRole('button', { name: 'New passkey' }));

    await waitFor(() => {
      expect(startRegistrationMock).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'New passkey' })).not.toBeDisabled();
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a friendly error when the credential is already registered', async () => {
    const user = userEvent.setup();

    startRegistrationMock.mockResolvedValue({
      id: 'existing-credential',
      rawId: 'existing-credential',
      response: {},
      type: 'public-key',
    });

    mswServer.use(
      http.get(passkeysUrlPattern, () => HttpResponse.json({ passkeys: [] })),
      http.post(passkeyRegisterOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'register-challenge-1',
          options: { challenge: 'challenge-value' },
        })),
      http.post(passkeyRegisterVerifyUrlPattern, () =>
        HttpResponse.json(
          {
            status_code: 409,
            code: 'PASSKEY_ALREADY_REGISTERED',
            message: 'Passkey already registered.',
          },
          { status: 409 },
        )),
    );

    renderWithProviders(<SecurityPanel />);

    await screen.findByText('No passkeys registered');
    await user.click(screen.getByRole('button', { name: 'New passkey' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This passkey is already registered.',
    );
  });

  it('shows a device-specific error when the credential is already on this device', async () => {
    const user = userEvent.setup();
    let verifyCalled = false;
    const invalidStateError = new Error(
      'The authenticator already contains a matching credential.',
    );
    invalidStateError.name = 'InvalidStateError';
    startRegistrationMock.mockRejectedValue(invalidStateError);

    mswServer.use(
      http.get(passkeysUrlPattern, () => HttpResponse.json({ passkeys: [] })),
      http.post(passkeyRegisterOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'register-challenge-1',
          options: { challenge: 'challenge-value' },
        })),
      http.post(passkeyRegisterVerifyUrlPattern, () => {
        verifyCalled = true;
        return HttpResponse.json({ id: 'unexpected-credential' }, { status: 201 });
      }),
    );

    renderWithProviders(<SecurityPanel />);

    await screen.findByText('No passkeys registered');
    await user.click(screen.getByRole('button', { name: 'New passkey' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This device already has a passkey for your account. Use a different device or security key, or remove the existing passkey first.',
    );
    expect(verifyCalled).toBe(false);
  });
});
