import { queryOptions } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import type { Workspace } from '@/domains/workspace';
import { renderWithProviders } from '@shared/test/render';
import { mswServer } from '@shared/test/msw/server';
import type * as AuthDomain from '@/domains/auth';
import type { CurrentUser } from '@/domains/auth';

import { AuthForm } from './auth-form/auth-form';

const authEmailStartUrlPattern = /\/auth\/email\/start\/?$/;
const authLoginUrlPattern = /\/auth\/login\/?$/;
const authEmailVerifyUrlPattern = /\/auth\/email\/verify\/?$/;
const passkeyLoginOptionsUrlPattern = /\/auth\/passkey\/login\/options\/?$/;
const passkeyLoginVerifyUrlPattern = /\/auth\/passkey\/login\/verify\/?$/;
const myWorkspacesUrlPattern = /\/me\/workspaces\/?$/;
const lastActiveWorkspaceUrlPattern = /\/me\/workspaces\/last-active\/?$/;

const {
  useSearchParamsGetMock,
  currentUserQueryOptionsMock,
  navigateAfterLoginMock,
  startAuthenticationMock,
} = vi.hoisted(() => ({
  useSearchParamsGetMock: vi.fn<(key: string) => string | null>(),
  currentUserQueryOptionsMock: vi.fn(),
  navigateAfterLoginMock: vi.fn<(path: string) => void>(),
  startAuthenticationMock: vi.fn(),
}));

vi.mock('@simplewebauthn/browser', () => ({
  browserSupportsWebAuthn: () => true,
  startAuthentication: startAuthenticationMock,
  startRegistration: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: useSearchParamsGetMock,
  }),
}));

vi.mock('@/domains/auth', async () => {
  const actual = await vi.importActual<typeof AuthDomain>('@/domains/auth');

  return {
    ...actual,
    currentUserQueryOptions: currentUserQueryOptionsMock,
  };
});

vi.mock('../../_hooks/login-navigation', () => ({
  navigateAfterLogin: navigateAfterLoginMock,
}));

const currentUserFixture: CurrentUser = {
  id: 'user-1',
  email: 'member@example.com',
  displayName: 'Member',
  status: 'active',
  sessionId: 'session-1',
  roles: ['member'],
  permissions: ['workspace:read'],
};

const workspaceFixture: Workspace = {
  id: 'workspace-1',
  version: 1,
  name: 'Acme',
  slug: 'acme',
  description: undefined,
  current_user_role: 'owner',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

const loginSuccessBody = {
  access_token: 'access-token',
  refresh_token: 'refresh-token',
  user: {
    id: currentUserFixture.id,
    email: currentUserFixture.email,
    display_name: currentUserFixture.displayName,
    status: currentUserFixture.status,
    session_id: currentUserFixture.sessionId,
    roles: currentUserFixture.roles,
    permissions: currentUserFixture.permissions,
  },
};

describe('AuthForm login integration', () => {
  let searchParams: URLSearchParams;
  let currentUserResult: CurrentUser | null;
  let workspaceListResult: Workspace[];
  let lastActiveWorkspaceResult: Workspace | null;

  beforeEach(() => {
    searchParams = new URLSearchParams();
    currentUserResult = currentUserFixture;
    workspaceListResult = [workspaceFixture];
    lastActiveWorkspaceResult = null;

    useSearchParamsGetMock.mockImplementation((key) => searchParams.get(key));
    currentUserQueryOptionsMock.mockReset();
    navigateAfterLoginMock.mockReset();
    startAuthenticationMock.mockReset();

    currentUserQueryOptionsMock.mockImplementation(() =>
      queryOptions({
        queryKey: ['test', 'current-user'],
        queryFn: async () => currentUserResult,
      }));

    mswServer.use(
      http.get(myWorkspacesUrlPattern, () => HttpResponse.json(workspaceListResult)),
      http.get(lastActiveWorkspaceUrlPattern, () => HttpResponse.json(lastActiveWorkspaceResult)),
    );
  });

  it('validates the email before requesting a code', async () => {
    const user = userEvent.setup();

    renderWithProviders(<AuthForm />);

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'invalid-email');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Invalid email address')).toBeInTheDocument();
  });

  it('links to the dedicated signup route', async () => {
    renderWithProviders(<AuthForm />);

    expect(screen.getByRole('button', { name: 'Sign up' })).toHaveAttribute('href', '/signup');
    expect(screen.getByText('or continue with')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in with a passkey' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Password' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument();
  });

  it('branches to password login after Continue while keeping the email editable', async () => {
    const user = userEvent.setup();
    let startRequestBody: unknown = null;

    mswServer.use(
      http.post(authEmailStartUrlPattern, async ({ request }) => {
        startRequestBody = await request.json();

        return HttpResponse.json({ method: 'password' });
      }),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
    const emailInput = screen.getByLabelText('Email');
    expect(emailInput).toHaveValue('member@example.com');
    expect(emailInput).toBeEnabled();
    expect(emailInput).not.toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
    expect(screen.getByText('or continue with')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in with a passkey' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Password' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Use a different email' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Enter login code')).not.toBeInTheDocument();
    expect(startRequestBody).toEqual({
      email: 'member@example.com',
      intent: 'login',
    });
  });

  it('branches to email-code login after Continue while keeping the email editable', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        })),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByLabelText('Enter login code')).toBeInTheDocument();
    expect(screen.getByText('We sent a 6-digit code to member@example.com.')).toBeInTheDocument();
    const emailInput = screen.getByLabelText('Email');
    expect(emailInput).toHaveValue('member@example.com');
    expect(emailInput).toBeEnabled();
    expect(emailInput).not.toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Password' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Use a different email' })).not.toBeInTheDocument();
    expect(screen.getByText('or continue with')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in with a passkey' })).toBeInTheDocument();
  });

  it('returns to the email step when editing the email after branching to code', async () => {
    const user = userEvent.setup();
    const startRequests: unknown[] = [];

    mswServer.use(
      http.post(authEmailStartUrlPattern, async ({ request }) => {
        startRequests.push(await request.json());

        return HttpResponse.json({
          method: 'email_code',
          challenge_id: `challenge-${startRequests.length}`,
          expires_in_seconds: 600,
        });
      }),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByLabelText('Enter login code');

    await user.clear(screen.getByLabelText('Email'));

    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Enter login code')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Resend/ })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'other@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => {
      expect(startRequests).toHaveLength(2);
    });
    expect(startRequests[1]).toEqual({
      email: 'other@example.com',
      intent: 'login',
    });
  });

  it('returns to the email step when editing the email after branching to password', async () => {
    const user = userEvent.setup();
    const startRequests: unknown[] = [];

    mswServer.use(
      http.post(authEmailStartUrlPattern, async ({ request }) => {
        startRequests.push(await request.json());

        return HttpResponse.json({ method: 'password' });
      }),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByLabelText('Password');
    await user.type(screen.getByLabelText('Password'), 'strong-password');

    await user.clear(screen.getByLabelText('Email'));

    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'other@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => {
      expect(startRequests).toHaveLength(2);
    });
    expect(startRequests[1]).toEqual({
      email: 'other@example.com',
      intent: 'login',
    });
  });

  it('logs in with a password and redirects to the requested route', async () => {
    const user = userEvent.setup();
    let startRequestBody: unknown = null;
    let loginRequestBody: unknown = null;

    searchParams = new URLSearchParams('redirectTo=/shared/doc-1');

    mswServer.use(
      http.post(authEmailStartUrlPattern, async ({ request }) => {
        startRequestBody = await request.json();

        return HttpResponse.json({ method: 'password' });
      }),
      http.post(authLoginUrlPattern, async ({ request }) => {
        loginRequestBody = await request.json();

        return HttpResponse.json(loginSuccessBody);
      }),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(await screen.findByLabelText('Password'), 'strong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(navigateAfterLoginMock).toHaveBeenCalledWith('/shared/doc-1');
    });

    expect(startRequestBody).toEqual({
      email: 'member@example.com',
      intent: 'login',
    });
    expect(loginRequestBody).toEqual({
      email: 'member@example.com',
      password: 'strong-password',
    });
  });

  it('shows an invalid credentials error on password login', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({ method: 'password' })),
      http.post(authLoginUrlPattern, () =>
        HttpResponse.json(
          {
            status_code: 401,
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid credentials.',
          },
          {
            status: 401,
          },
        )),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(await screen.findByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    const errorAlert = await screen.findByRole('alert');

    expect(errorAlert).toHaveTextContent('Invalid email or password.');
    expect(navigateAfterLoginMock).not.toHaveBeenCalled();
  });

  it('redirects to the requested route after a successful code verification', async () => {
    const user = userEvent.setup();
    let startRequestBody: unknown = null;
    let verifyRequestBody: unknown = null;

    searchParams = new URLSearchParams('redirectTo=/shared/doc-1');

    mswServer.use(
      http.post(authEmailStartUrlPattern, async ({ request }) => {
        startRequestBody = await request.json();

        return HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        });
      }),
      http.post(authEmailVerifyUrlPattern, async ({ request }) => {
        verifyRequestBody = await request.json();

        return HttpResponse.json({
          access_token: 'access-token',
          refresh_token: 'refresh-token',
          user: {
            id: currentUserFixture.id,
            email: currentUserFixture.email,
            display_name: currentUserFixture.displayName,
            status: currentUserFixture.status,
            session_id: currentUserFixture.sessionId,
            roles: currentUserFixture.roles,
            permissions: currentUserFixture.permissions,
          },
        });
      }),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(await screen.findByLabelText('Enter login code'), {
      target: { value: '123456' },
    });
    await user.click(screen.getByRole('button', { name: 'Verify code' }));

    await waitFor(() => {
      expect(navigateAfterLoginMock).toHaveBeenCalledWith('/shared/doc-1');
    });

    expect(startRequestBody).toEqual({
      email: 'member@example.com',
      intent: 'login',
    });
    expect(verifyRequestBody).toEqual({
      challenge_id: 'challenge-1',
      code: '123456',
      intent: 'login',
    });
  });

  it('accepts a null display name after verification and still redirects', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        })),
      http.post(authEmailVerifyUrlPattern, () =>
        HttpResponse.json({
          access_token: 'access-token',
          refresh_token: 'refresh-token',
          user: {
            id: currentUserFixture.id,
            email: currentUserFixture.email,
            display_name: null,
            status: currentUserFixture.status,
            session_id: currentUserFixture.sessionId,
            roles: currentUserFixture.roles,
            permissions: currentUserFixture.permissions,
          },
        })),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(await screen.findByLabelText('Enter login code'), {
      target: { value: '123456' },
    });
    await user.click(screen.getByRole('button', { name: 'Verify code' }));

    await waitFor(() => {
      expect(navigateAfterLoginMock).toHaveBeenCalledWith('/w/acme');
    });
  });

  it('prefers the last active workspace when there is no explicit redirect target', async () => {
    const user = userEvent.setup();

    lastActiveWorkspaceResult = {
      ...workspaceFixture,
      id: 'workspace-2',
      slug: 'beta',
      name: 'Beta',
    };

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        })),
      http.post(authEmailVerifyUrlPattern, () =>
        HttpResponse.json({
          access_token: 'access-token',
          refresh_token: 'refresh-token',
          user: {
            id: currentUserFixture.id,
            email: currentUserFixture.email,
            display_name: currentUserFixture.displayName,
            status: currentUserFixture.status,
            session_id: currentUserFixture.sessionId,
            roles: currentUserFixture.roles,
            permissions: currentUserFixture.permissions,
          },
        })),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(await screen.findByLabelText('Enter login code'), {
      target: { value: '123456' },
    });
    await user.click(screen.getByRole('button', { name: 'Verify code' }));

    await waitFor(() => {
      expect(navigateAfterLoginMock).toHaveBeenCalledWith('/w/beta');
    });
  });

  it('falls back to the first workspace when last-active returns an empty response body', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.get(lastActiveWorkspaceUrlPattern, () => new HttpResponse(null, { status: 200 })),
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        })),
      http.post(authEmailVerifyUrlPattern, () =>
        HttpResponse.json({
          access_token: 'access-token',
          refresh_token: 'refresh-token',
          user: {
            id: currentUserFixture.id,
            email: currentUserFixture.email,
            display_name: currentUserFixture.displayName,
            status: currentUserFixture.status,
            session_id: currentUserFixture.sessionId,
            roles: currentUserFixture.roles,
            permissions: currentUserFixture.permissions,
          },
        })),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(await screen.findByLabelText('Enter login code'), {
      target: { value: '123456' },
    });
    await user.click(screen.getByRole('button', { name: 'Verify code' }));

    await waitFor(() => {
      expect(navigateAfterLoginMock).toHaveBeenCalledWith('/w/acme');
    });
  });

  it('shows the API error when sending the code fails', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json(
          {
            message: 'Too many attempts.',
          },
          {
            status: 429,
          },
        )),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    const errorAlert = await screen.findByRole('alert');

    expect(errorAlert).toHaveTextContent(
      'Too many attempts. Please wait a moment before requesting another code.',
    );
    expect(errorAlert).not.toHaveTextContent('localhost:5100');
    expect(errorAlert).not.toHaveTextContent('Request failed');
    expect(navigateAfterLoginMock).not.toHaveBeenCalled();
  });

  it('shows the API error when code verification fails', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        })),
      http.post(authEmailVerifyUrlPattern, () =>
        HttpResponse.json(
          {
            message: 'Invalid login code.',
          },
          {
            status: 401,
          },
        )),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(await screen.findByLabelText('Enter login code'), {
      target: { value: '123456' },
    });
    await user.click(screen.getByRole('button', { name: 'Verify code' }));

    const errorAlert = await screen.findByRole('alert');

    expect(errorAlert).toHaveTextContent(
      'That code is invalid or expired. Request a new code and try again.',
    );
    expect(errorAlert).not.toHaveTextContent('localhost:5100');
    expect(errorAlert).not.toHaveTextContent('Request failed');
    expect(navigateAfterLoginMock).not.toHaveBeenCalled();
  });

  it('keeps verification disabled until the code has 6 digits', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        })),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.change(await screen.findByLabelText('Enter login code'), {
      target: { value: '123' },
    });

    expect(screen.getByRole('button', { name: 'Verify code' })).toBeDisabled();
    expect(screen.queryByText('Code must be 6 digits.')).not.toBeInTheDocument();
  });

  it('logs in with a passkey and redirects to the requested route', async () => {
    const user = userEvent.setup();
    let optionsRequestBody: unknown = null;
    let verifyRequestBody: unknown = null;

    searchParams = new URLSearchParams('redirectTo=/shared/doc-1');
    startAuthenticationMock.mockResolvedValue({
      id: 'credential-1',
      rawId: 'credential-1',
      response: {},
      type: 'public-key',
    });

    mswServer.use(
      http.post(passkeyLoginOptionsUrlPattern, async ({ request }) => {
        optionsRequestBody = await request.json();

        return HttpResponse.json({
          challenge_id: 'passkey-challenge-1',
          options: {
            challenge: 'challenge-value',
            rpId: 'localhost',
            userVerification: 'preferred',
          },
        });
      }),
      http.post(passkeyLoginVerifyUrlPattern, async ({ request }) => {
        verifyRequestBody = await request.json();

        return HttpResponse.json({
          access_token: 'access-token',
          refresh_token: 'refresh-token',
          user: {
            id: currentUserFixture.id,
            email: currentUserFixture.email,
            display_name: currentUserFixture.displayName,
            status: currentUserFixture.status,
            session_id: currentUserFixture.sessionId,
            roles: currentUserFixture.roles,
            permissions: currentUserFixture.permissions,
          },
        });
      }),
    );

    renderWithProviders(<AuthForm />);

    await user.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));

    await waitFor(() => {
      expect(navigateAfterLoginMock).toHaveBeenCalledWith('/shared/doc-1');
    });

    expect(optionsRequestBody).toEqual({});
    expect(startAuthenticationMock).toHaveBeenCalledWith({
      optionsJSON: {
        challenge: 'challenge-value',
        rpId: 'localhost',
        userVerification: 'preferred',
      },
    });
    expect(verifyRequestBody).toEqual({
      challenge_id: 'passkey-challenge-1',
      credential: {
        id: 'credential-1',
        rawId: 'credential-1',
        response: {},
        type: 'public-key',
      },
    });
  });

  it('stays silent when the user cancels the passkey prompt', async () => {
    const user = userEvent.setup();
    const cancellation = new Error('The operation was canceled');
    cancellation.name = 'NotAllowedError';
    startAuthenticationMock.mockRejectedValue(cancellation);

    mswServer.use(
      http.post(passkeyLoginOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'passkey-challenge-1',
          options: { challenge: 'challenge-value' },
        })),
    );

    renderWithProviders(<AuthForm />);

    await user.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));

    await waitFor(() => {
      expect(startAuthenticationMock).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Sign in with a passkey' })).not.toBeDisabled();
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(navigateAfterLoginMock).not.toHaveBeenCalled();
  });

  it('shows a friendly error when passkey verification fails', async () => {
    const user = userEvent.setup();

    startAuthenticationMock.mockResolvedValue({
      id: 'credential-1',
      rawId: 'credential-1',
      response: {},
      type: 'public-key',
    });

    mswServer.use(
      http.post(passkeyLoginOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'passkey-challenge-1',
          options: {
            challenge: 'challenge-value',
            rpId: 'localhost',
          },
        })),
      http.post(passkeyLoginVerifyUrlPattern, () =>
        HttpResponse.json(
          {
            status_code: 401,
            code: 'PASSKEY_VERIFICATION_FAILED',
            message: 'Passkey verification failed.',
          },
          {
            status: 401,
          },
        )),
    );

    renderWithProviders(<AuthForm />);

    await user.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We couldn\'t verify that passkey. Try again, or use another sign-in method.',
    );
    expect(navigateAfterLoginMock).not.toHaveBeenCalled();
  });

  it('shows an expired challenge error when passkey sign-in expires', async () => {
    const user = userEvent.setup();

    startAuthenticationMock.mockResolvedValue({
      id: 'credential-1',
      rawId: 'credential-1',
      response: {},
      type: 'public-key',
    });

    mswServer.use(
      http.post(passkeyLoginOptionsUrlPattern, () =>
        HttpResponse.json({
          challenge_id: 'passkey-challenge-1',
          options: {
            challenge: 'challenge-value',
            rpId: 'localhost',
          },
        })),
      http.post(passkeyLoginVerifyUrlPattern, () =>
        HttpResponse.json(
          {
            status_code: 401,
            code: 'INVALID_WEBAUTHN_CHALLENGE',
            message: 'Challenge expired.',
          },
          {
            status: 401,
          },
        )),
    );

    renderWithProviders(<AuthForm />);

    await user.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Passkey sign-in expired. Select Passkey to try again.',
    );
    expect(navigateAfterLoginMock).not.toHaveBeenCalled();
  });

  it('disables resend behind a countdown after sending the code', async () => {
    const user = userEvent.setup();

    mswServer.use(
      http.post(authEmailStartUrlPattern, () =>
        HttpResponse.json({
          method: 'email_code',
          challenge_id: 'challenge-1',
          expires_in_seconds: 600,
        })),
    );

    renderWithProviders(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'member@example.com');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('button', { name: /Resend in \d+s/ })).toBeDisabled();
  });
});
