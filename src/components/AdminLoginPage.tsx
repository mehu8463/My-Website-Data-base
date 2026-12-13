import React, { useState } from 'react';
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { ArrowLeft, KeyRound, Lock, Mail, AlertCircle, CheckCircle2 } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { verifyAdminSession } from '../lib/api';
import { captureGmailTokenFromAuthResult, clearCachedGmailToken } from '../lib/gmailAuth';
import { WhatsAppSupportButton } from './WhatsAppSupport';

interface AdminLoginPageProps {
  onBackHome: () => void;
  authError?: string | null;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  onBackHome,
  authError,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(authError || null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Enter your administrator email and password.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const idToken = await cred.user.getIdToken();
      const check = await verifyAdminSession(idToken);
      if (!check.authorized) {
        await signOut(auth);
        setErrorMsg(check.error || 'Access denied. This account is not an authorized administrator.');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in your Firebase Console (Authentication → Sign-in method). Enable Email/Password there or sign in with your authorized Google account below.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('Invalid administrator credentials.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Too many failed sign-in attempts. Wait before trying again.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken();
      const check = await verifyAdminSession(idToken);
      if (!check.authorized) {
        clearCachedGmailToken();
        await signOut(auth);
        setErrorMsg(
          check.error ||
            `Access denied for ${cred.user.email || 'this account'}. Only authorized administrator email is permitted.`
        );
      } else {
        await captureGmailTokenFromAuthResult(cred).catch(() => {});
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Enter your administrator email address first.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfoMsg('Password reset instructions have been sent if this email account is registered in Firebase Authentication.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg('Enable Email/Password sign-in in Firebase Console to use password reset.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to send password reset email.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090b] text-zinc-100 flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-md w-full mx-auto pt-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-xl text-sm text-zinc-400 hover:text-zinc-100 hover:bg-white/5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Homepage</span>
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-8 space-y-6">
        <div className="cyber-glass rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium tracking-[0.16em] text-[#22d3ee]">
              RESTRICTED ACCESS
            </p>
            <h1 className="text-2xl font-display font-bold text-zinc-50">
              Administrator Sign-In
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400">
              ANONYMOUS X | TEMP MEDIA — Authorized administrator access only. Public registration is disabled.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-[#00ff88]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {!resetMode ? (
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-300">
                  Administrator Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@domain.com"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true);
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-xs text-[#22d3ee] hover:underline py-1"
                  >
                    Reset password
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-60 text-black font-bold text-sm transition-colors"
              >
                {loading ? 'Verifying Session...' : 'Sign In with Email'}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="block text-xs font-medium text-zinc-300">
                  Authorized Administrator Email
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@domain.com"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(false);
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="flex-1 min-h-[46px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-sm"
                >
                  {loading ? 'Sending...' : 'Send Reset Email'}
                </button>
              </div>
            </form>
          )}

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-white/10" />
            <span className="shrink mx-3 text-xs text-zinc-500">or</span>
            <div className="flex-grow border-t border-white/10" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full min-h-[48px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-100 font-semibold text-sm inline-flex items-center justify-center gap-2.5 transition-colors"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>Sign In with Authorized Google Account</span>
          </button>
        </div>

        <WhatsAppSupportButton variant="card" />
      </div>

      <p className="text-center text-xs text-zinc-500 pb-2">
        ANONYMOUS X | TEMP MEDIA · PRIVACY FIRST. CONTROL ALWAYS.
      </p>
    </div>
  );
};
