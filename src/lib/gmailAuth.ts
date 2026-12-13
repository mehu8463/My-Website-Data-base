import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { auth, AUTHORIZED_ADMIN_EMAIL } from './firebase';

export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.send'] as const;

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;
let cachedGmailEmail: string | null = null;
let isSigningIn = false;

export interface GmailConnectionState {
  connected: boolean;
  email: string | null;
  displayName: string | null;
}

type Listener = (state: GmailConnectionState) => void;
const listeners = new Set<Listener>();
let authUnsubscribe: (() => void) | null = null;

function buildSnapshot(user: User | null = auth.currentUser): GmailConnectionState {
  const connected = Boolean(user && cachedGmailAccessToken);
  return {
    connected,
    email: connected ? cachedGmailEmail || user?.email || null : user?.email || null,
    displayName: user?.displayName || null,
  };
}

function emitGmailState(user: User | null = auth.currentUser): void {
  const snapshot = buildSnapshot(user);
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore subscriber callback error
    }
  });
}

function ensureAuthSubscription(): void {
  if (authUnsubscribe) return;
  authUnsubscribe = onAuthStateChanged(auth, (user: User | null) => {
    if (!user && !isSigningIn) {
      cachedGmailAccessToken = null;
      cachedGmailEmail = null;
    } else if (user && cachedGmailEmail && user.email && cachedGmailEmail.toLowerCase() !== user.email.toLowerCase() && !isSigningIn) {
      cachedGmailAccessToken = null;
      cachedGmailEmail = null;
    }
    emitGmailState(user);
  });
}

export function subscribeGmailAuthState(onChange: Listener): () => void {
  ensureAuthSubscription();
  listeners.add(onChange);
  onChange(buildSnapshot(auth.currentUser));
  return () => {
    listeners.delete(onChange);
  };
}

async function verifyTokenHasGmailSendScope(
  accessToken: string,
  strictThrow = true
): Promise<{ ok: boolean; email: string | null }> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
      { method: 'GET' }
    );
    if (!res.ok) return { ok: false, email: null };
    const data = (await res.json().catch(() => ({}))) as {
      email?: string;
      scope?: string;
    };
    const scopes = (data.scope || '').split(/\s+/).filter(Boolean);
    const hasSend =
      scopes.includes('https://www.googleapis.com/auth/gmail.send') ||
      scopes.includes('https://mail.google.com/') ||
      scopes.includes('https://www.googleapis.com/auth/gmail.compose') ||
      scopes.includes('https://www.googleapis.com/auth/gmail.modify');
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : null;
    if (!hasSend) {
      if (strictThrow) {
        throw new Error(
          'Gmail send permission was not granted. Click Connect Gmail again and make sure to tick the "Send email on your behalf" checkbox on Google’s consent screen.'
        );
      }
      return { ok: false, email };
    }
    return { ok: true, email };
  } catch (err) {
    if (
      strictThrow &&
      err instanceof Error &&
      err.message.includes('Gmail send permission was not granted')
    ) {
      throw err;
    }
    return { ok: true, email: null };
  }
}

export function primeGmailTokenFromAuthResult(result: UserCredential): void {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) return;
  cachedGmailAccessToken = credential.accessToken;
  cachedGmailEmail = result.user.email ? result.user.email.trim().toLowerCase() : null;
  emitGmailState(result.user);
}

export async function captureGmailTokenFromAuthResult(result: UserCredential): Promise<boolean> {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) return false;
  const check = await verifyTokenHasGmailSendScope(credential.accessToken, false);
  if (!check.ok) {
    cachedGmailAccessToken = null;
    cachedGmailEmail = null;
    emitGmailState(result.user);
    return false;
  }
  cachedGmailAccessToken = credential.accessToken;
  cachedGmailEmail = check.email || result.user.email?.trim().toLowerCase() || null;
  emitGmailState(result.user);
  return true;
}

export async function connectGmailAccount(
  loginHint?: string,
  forceConsent = false
): Promise<{
  email: string | null;
  displayName: string | null;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const provider = new GoogleAuthProvider();
    GMAIL_SCOPES.forEach((scope) => provider.addScope(scope));
    const targetHint = (loginHint || AUTHORIZED_ADMIN_EMAIL).trim().toLowerCase();
    const params: Record<string, string> = {
      prompt: forceConsent ? 'select_account consent' : 'select_account',
    };
    if (targetHint.includes('@')) {
      params.login_hint = targetHint;
    }
    provider.setCustomParameters(params);

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Gmail send permission token. Please try connecting again.');
    }

    const check = await verifyTokenHasGmailSendScope(credential.accessToken, true);
    cachedGmailAccessToken = credential.accessToken;
    cachedGmailEmail = check.email || result.user.email?.trim().toLowerCase() || null;
    emitGmailState(result.user);

    return {
      email: cachedGmailEmail,
      displayName: result.user.displayName || null,
      accessToken: credential.accessToken,
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error(
        'Google পপআপ সম্পূর্ণ হওয়ার আগেই বন্ধ হয়েছে। "Google hasn\'t verified this app" দেখালে বাম পাশের "Continue" চাপুন (Back to safety নয়)।'
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'ব্রাউজার পপআপ ব্লক করেছে। পপআপ Allow করে আবার "Sign in with Google" বাটনে ক্লিক করুন।'
      );
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getGmailAccessToken(): string | null {
  return cachedGmailAccessToken;
}

export function getCachedGmailEmail(): string | null {
  return cachedGmailEmail;
}

export function clearCachedGmailToken(): void {
  cachedGmailAccessToken = null;
  cachedGmailEmail = null;
  emitGmailState(auth.currentUser);
}

export async function disconnectGmailAccount(): Promise<void> {
  // Keep admin Firebase session signed in; only clear Gmail OAuth send token
  clearCachedGmailToken();
}
