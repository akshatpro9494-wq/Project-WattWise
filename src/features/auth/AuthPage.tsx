import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { InlineNotice } from '../../components/StateFeedback';
import { useWorkspace } from '../../context/WorkspaceContext';
import { magicLinkSchema, passwordAuthSchema } from '../../lib/validation';
import type { WorkspaceMode } from '../../types/energy';

interface AuthPageProps {
  onBackToLanding: () => void;
  onEnterDemo: (mode: WorkspaceMode) => void;
  onAuthenticated: () => void;
  reasonMessage?: string | null;
}

type EmailTab = 'password' | 'magic_link';
type PasswordMode = 'signin' | 'signup';

export const AuthPage: React.FC<AuthPageProps> = ({
  onBackToLanding,
  onEnterDemo,
  onAuthenticated,
  reasonMessage,
}) => {
  const {
    supabaseConfigured,
    missingEnvVars,
    configInvalidReason,
    oauthCallbackUrl,
    embeddedInIframe,
    authError,
    clearAuthError,
    demoMode,
    signInWithGoogle,
    signInWithPassword,
    signUpWithPassword,
    sendMagicLink,
  } = useWorkspace();

  const [emailTab, setEmailTab] = useState<EmailTab>('password');
  const [passwordMode, setPasswordMode] = useState<PasswordMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [oauthExternalUrl, setOauthExternalUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<
    'google' | 'password' | 'magic_link' | null
  >(null);

  const resetMessages = () => {
    setFieldErrors({});
    setLocalError(null);
    setStatusMessage(null);
    clearAuthError();
  };

  const handleGoogleClick = async () => {
    if (submitting) return;
    resetMessages();
    setOauthExternalUrl(null);
    setSubmitting('google');
    const res = await signInWithGoogle();
    setSubmitting(null);
    if (!res.ok) {
      setLocalError(res.error ?? 'Could not start Google Sign-In.');
      return;
    }
    if (res.data?.externalUrl) {
      setOauthExternalUrl(res.data.externalUrl);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    resetMessages();

    const parsed = passwordAuthSchema.safeParse({ email, password });
    if (!parsed.success) {
      const next: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email' && !next.email) next.email = issue.message;
        if (issue.path[0] === 'password' && !next.password) next.password = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setSubmitting('password');
    if (passwordMode === 'signin') {
      const res = await signInWithPassword(parsed.data.email, parsed.data.password);
      setSubmitting(null);
      if (!res.ok) {
        setLocalError(res.error ?? 'Sign-in failed.');
        return;
      }
      onAuthenticated();
    } else {
      const res = await signUpWithPassword(parsed.data.email, parsed.data.password);
      setSubmitting(null);
      if (!res.ok) {
        setLocalError(res.error ?? 'Account creation failed.');
        return;
      }
      if (res.data?.requiresEmailConfirmation) {
        setStatusMessage(
          `Confirmation link sent to ${parsed.data.email}. Check your inbox to complete account setup.`
        );
      } else {
        onAuthenticated();
      }
    }
  };

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    resetMessages();

    const parsed = magicLinkSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors({ email: parsed.error.issues[0]?.message ?? 'Enter a valid email.' });
      return;
    }

    setSubmitting('magic_link');
    const res = await sendMagicLink(parsed.data.email);
    setSubmitting(null);
    if (!res.ok) {
      setLocalError(res.error ?? 'Could not send magic link.');
      return;
    }
    setStatusMessage(
      `Sign-in link sent to ${parsed.data.email}. Open the email on this device to continue.`
    );
  };

  const visibleError = localError || authError;

  return (
    <div className="min-h-screen bg-[#F4F3EC] text-[#222925] flex flex-col">
      <header className="max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToLanding}
          className="text-2xl font-semibold tracking-tight text-[#193C31] min-h-[44px] flex items-center rounded-[8px]"
        >
          wattwise.
        </button>

        <button
          type="button"
          onClick={onBackToLanding}
          className="min-h-[44px] px-4 rounded-[8px] text-sm font-medium text-[#586B60] hover:text-[#193C31] hover:bg-[#E2EBD6] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </header>

      <main className="flex-1 flex items-start justify-center px-4 sm:px-8 pt-4 pb-16">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#648575]">Account & workspace access</p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#193C31] tracking-tight">
              Sign in to WattWise
            </h1>
            <p className="text-sm text-[#586B60] leading-relaxed">
              Save electricity records, track custom tariffs, and review historical anomaly
              investigations in your own workspace.
            </p>
          </div>

          {reasonMessage && (
            <InlineNotice tone="info">{reasonMessage}</InlineNotice>
          )}

          {!supabaseConfigured && (
            <InlineNotice
              tone="warning"
              title="Supabase project not configured"
            >
              <p>
                Authentication and cloud database persistence require public Supabase client
                credentials. Missing or placeholder environment variables:{' '}
                <span className="font-medium">
                  {missingEnvVars.length > 0
                    ? missingEnvVars.join(', ')
                    : configInvalidReason ?? 'check .env configuration'}
                </span>
                .
              </p>
              <p className="mt-2 text-xs">
                Copy <span className="font-mono">.env.example</span> to{' '}
                <span className="font-mono">.env</span>, run the SQL migrations, and register
                redirect URL <span className="font-mono break-all">{oauthCallbackUrl}</span> in
                Supabase Auth. Meanwhile, you can explore the full interactive demo preview below.
              </p>
            </InlineNotice>
          )}

          {visibleError && (
            <InlineNotice tone="error" title="Authentication error">
              {visibleError}
            </InlineNotice>
          )}

          {statusMessage && (
            <InlineNotice tone="success" title="Check your email">
              {statusMessage}
            </InlineNotice>
          )}

          <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 sm:p-8 space-y-6">
            {/* Google OAuth via Supabase */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleGoogleClick}
                disabled={!supabaseConfigured || submitting !== null}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-[#193C31] text-sm font-medium inline-flex items-center justify-center gap-2.5 hover:bg-[#E2EBD6] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {submitting === 'google' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#193C31"
                      d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.72 4.34-5.27 4.34-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.5s4.01 9.3 8.97 9.3c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.29-.17-1.93z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              {oauthExternalUrl && (
                <div className="p-3 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3] text-xs text-[#222925] space-y-2">
                  <p>
                    Google blocks sign-in inside embedded preview frames. Open the authorization
                    page directly in a new tab:
                  </p>
                  <a
                    href={oauthExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-[#193C31] underline underline-offset-2"
                  >
                    <span>Open Google Sign-In</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              {supabaseConfigured && embeddedInIframe && !oauthExternalUrl && (
                <p className="text-xs text-[#586B60]">
                  Embedded preview detected: Google OAuth opens directly on the provider URL.
                </p>
              )}
            </div>

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-[#D8DED3]" />
              <span className="px-3 text-xs text-[#586B60]">or use email</span>
              <div className="flex-1 border-t border-[#D8DED3]" />
            </div>

            {/* Email sign-in mode tabs */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#F4F3EC] border border-[#D8DED3]"
              role="tablist"
              aria-label="Email sign-in method"
            >
              <button
                type="button"
                role="tab"
                aria-selected={emailTab === 'password'}
                onClick={() => {
                  setEmailTab('password');
                  resetMessages();
                }}
                className={`min-h-[40px] rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap ${
                  emailTab === 'password'
                    ? 'bg-[#FFFFFF] text-[#193C31] border border-[#D8DED3]'
                    : 'text-[#586B60] hover:text-[#222925]'
                }`}
              >
                Email & password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={emailTab === 'magic_link'}
                onClick={() => {
                  setEmailTab('magic_link');
                  resetMessages();
                }}
                className={`min-h-[40px] rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap ${
                  emailTab === 'magic_link'
                    ? 'bg-[#FFFFFF] text-[#193C31] border border-[#D8DED3]'
                    : 'text-[#586B60] hover:text-[#222925]'
                }`}
              >
                Magic link
              </button>
            </div>

            {emailTab === 'password' ? (
              <form onSubmit={handlePasswordSubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="auth-email" className="block text-xs font-medium text-[#222925]">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    disabled={!supabaseConfigured || submitting !== null}
                    className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] disabled:bg-[#F4F3EC]"
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-[#991B1B]" role="alert">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#222925]"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={passwordMode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    disabled={!supabaseConfigured || submitting !== null}
                    className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] disabled:bg-[#F4F3EC]"
                  />
                  {fieldErrors.password && (
                    <p className="text-xs text-[#991B1B]" role="alert">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!supabaseConfigured || submitting !== null}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#222925] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {submitting === 'password' && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{passwordMode === 'signin' ? 'Sign in' : 'Create account'}</span>
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordMode((prev) => (prev === 'signin' ? 'signup' : 'signin'));
                      resetMessages();
                    }}
                    className="text-xs font-medium text-[#193C31] hover:underline underline-offset-2 min-h-[36px] px-2"
                  >
                    {passwordMode === 'signin'
                      ? 'Need an account? Create one'
                      : 'Already have an account? Sign in'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleMagicLinkSubmit} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="magic-email"
                    className="block text-xs font-medium text-[#222925]"
                  >
                    Email address
                  </label>
                  <input
                    id="magic-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    disabled={!supabaseConfigured || submitting !== null}
                    className="w-full min-h-[44px] px-3 rounded-[8px] border border-[#D8DED3] bg-[#FFFFFF] text-sm text-[#222925] disabled:bg-[#F4F3EC]"
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-[#991B1B]" role="alert">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!supabaseConfigured || submitting !== null}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-[8px] bg-[#193C31] text-[#FFFFFF] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#222925] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {submitting === 'magic_link' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>Send sign-in link</span>
                </button>
                <p className="text-xs text-[#586B60]">
                  Requires Supabase Email OTP / Magic Link enabled for this project.
                </p>
              </form>
            )}
          </div>

          {/* Account-independent demo mode */}
          <div className="bg-[#E2EBD6] border border-[#D8DED3] rounded-[10px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#193C31]">
                Explore without an account
              </p>
              <p className="text-xs text-[#222925]">
                No personal information collected. Uses synthetic School & Household datasets with
                unsaved in-memory preview.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterDemo(demoMode)}
              className="min-h-[44px] px-4 rounded-[8px] bg-[#FFFFFF] border border-[#D8DED3] text-[#193C31] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#F4F3EC] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Open demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* School eligibility & privacy notice */}
          <div className="flex items-start gap-2.5 text-xs text-[#586B60] leading-relaxed px-1">
            <ShieldCheck className="w-4 h-4 text-[#648575] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              School workspaces should be managed by authorized adult administrators or educators.
              Students can explore calculations and charts anonymously in demonstration mode
              without sharing names, ages, or email addresses.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
