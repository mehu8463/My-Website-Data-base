import React, { useEffect, useState } from 'react';
import { sendPasswordResetEmail, User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Shield,
  Star,
  Trash2,
} from 'lucide-react';
import { adminApi } from '../lib/api';
import { auth, FIREBASE_CONFIG_SUMMARY } from '../lib/firebase';
import { normalizeCustomDomain, setStoredCustomDomain } from '../lib/shareUrl';
import type { AdminEmailConfig } from '../types/vault';
import { WhatsAppSupportButton } from './WhatsAppSupport';

interface AdminSettingsViewProps {
  user: User;
  emailConfig: AdminEmailConfig | null;
  onEmailConfigUpdated: (config: AdminEmailConfig) => void;
  onSignOut: () => void;
  onSweepComplete: () => void;
}

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  user,
  emailConfig,
  onEmailConfigUpdated,
  onSignOut,
  onSweepComplete,
}) => {
  const [sweeping, setSweeping] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [customDomainInput, setCustomDomainInput] = useState(emailConfig?.customDomain || '');
  const [savingDomain, setSavingDomain] = useState(false);

  useEffect(() => {
    setCustomDomainInput(emailConfig?.customDomain || '');
  }, [emailConfig?.customDomain]);

  const handleSaveCustomDomain = async (clear = false) => {
    setSavingDomain(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const target = clear ? null : customDomainInput.trim();
      if (!clear && target && !normalizeCustomDomain(target)) {
        setErrorMsg('Enter a valid domain such as https://vault.yourdomain.com or yourdomain.com.');
        setSavingDomain(false);
        return;
      }
      const res = await adminApi.updateDomainConfig(target);
      setStoredCustomDomain(res.config.customDomain);
      onEmailConfigUpdated(res.config);
      setCustomDomainInput(res.config.customDomain || '');
      setMessage(
        res.config.customDomain
          ? `Custom share domain saved: ${res.config.customDomain}. All new and existing short links (/v/...) will now use your domain.`
          : 'Custom share domain cleared. Links will use the default public host.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save custom domain.');
    } finally {
      setSavingDomain(false);
    }
  };

  const handleManualSweep = async () => {
    setSweeping(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await adminApi.runSweep();
      setMessage(
        `Expiration sweep completed: ${res.expiredLinks} link(s) expired, ${res.deletedMedia} expired media file(s) permanently purged.`
      );
      onSweepComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sweep failed.');
    } finally {
      setSweeping(false);
    }
  };

  const handleSendReset = async () => {
    if (!user.email) return;
    setResetting(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setMessage(`Password reset email sent to ${user.email} (if Email/Password provider is enabled in Firebase Console).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setResetting(false);
    }
  };

  const handleAddAdminEmail = async (makePrimary: boolean) => {
    const clean = newAdminEmail.trim().toLowerCase();
    if (!clean) {
      setErrorMsg('Enter an email address first.');
      return;
    }
    setSavingEmail(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await adminApi.updateEmailConfig({
        action: 'add',
        email: clean,
        makePrimary,
      });
      onEmailConfigUpdated(res.config);
      setNewAdminEmail('');
      setMessage(
        makePrimary
          ? `${clean} is now added as an authorized Admin and set as your Primary Email.`
          : `${clean} has been added to authorized Admin emails.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update admin email.');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSetPrimary = async (email: string) => {
    setSavingEmail(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await adminApi.updateEmailConfig({
        action: 'set-primary',
        email,
      });
      onEmailConfigUpdated(res.config);
      setMessage(`${email} is now set as your Primary Admin & Sender Email.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to set primary email.');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleRemoveEmail = async (email: string) => {
    setSavingEmail(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await adminApi.updateEmailConfig({
        action: 'remove',
        email,
      });
      onEmailConfigUpdated(res.config);
      setMessage(`${email} removed from authorized admin list.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove admin email.');
    } finally {
      setSavingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-zinc-50">Settings</h1>
        <p className="text-sm text-zinc-400">
          Primary email & admin authorization, session controls, expiration status, and Firebase architecture.
        </p>
      </div>

      {message && (
        <div className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 px-4 py-3 text-sm text-[#00ff88] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Custom Branded Share Domain */}
      <div className="cyber-surface rounded-2xl p-6 space-y-4 border border-[#22d3ee]/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-[#22d3ee]" />
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Custom Branded Share Domain
              </h2>
              <p className="text-xs text-zinc-400">
                Set your own domain so every temporary media link uses your domain name (e.g. <span className="font-mono-tabular text-zinc-200">https://yourdomain.com/v/ax7k9m...</span>) across Chrome, Opera Mini &amp; iPhone Safari.
              </p>
            </div>
          </div>
          {emailConfig?.customDomain && (
            <div className="px-3 py-1.5 rounded-xl bg-[#22d3ee]/10 border border-[#22d3ee]/30 text-xs text-[#22d3ee] font-semibold shrink-0 font-mono-tabular">
              {emailConfig.customDomain}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={customDomainInput}
            onChange={(e) => setCustomDomainInput(e.target.value)}
            placeholder="https://vault.yourdomain.com"
            aria-label="Custom share domain"
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#22d3ee] focus:outline-none"
          />
          <button
            type="button"
            disabled={savingDomain}
            onClick={() => handleSaveCustomDomain(false)}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#22d3ee] hover:bg-[#06b6d4] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap"
          >
            {savingDomain ? 'Saving...' : 'Save Custom Domain'}
          </button>
          {emailConfig?.customDomain && (
            <button
              type="button"
              disabled={savingDomain}
              onClick={() => handleSaveCustomDomain(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/15 text-zinc-300 text-xs font-semibold whitespace-nowrap"
            >
              Reset Default
            </button>
          )}
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          Point your domain DNS (<span className="font-mono-tabular text-zinc-200">CNAME</span> or Cloud Run custom domain mapping) to your published app host so recipients clicking links on any browser load directly without login walls.
        </p>
      </div>

      {/* Primary Email & Authorized Admin Management */}
      <div className="cyber-surface rounded-2xl p-6 space-y-5 border border-[#00ff88]/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-[#00ff88]" />
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Primary Email & Authorized Admin Accounts
              </h2>
              <p className="text-xs text-zinc-400">
                Add a new Gmail address as Admin and promote it to your Primary Email for dashboard login and ANONYMOUS X Email Studio.
              </p>
            </div>
          </div>
          {emailConfig?.primaryEmail && (
            <div className="px-3 py-1.5 rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 text-xs text-[#00ff88] font-semibold shrink-0">
              Primary: {emailConfig.primaryEmail}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            placeholder="new-admin@gmail.com"
            aria-label="New administrator email address"
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-black/60 border border-white/15 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none"
          />
          <button
            type="button"
            disabled={savingEmail}
            onClick={() => handleAddAdminEmail(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-50 text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Star className="w-3.5 h-3.5" />
            <span>{savingEmail ? 'Saving...' : 'Add & Set as Primary Email'}</span>
          </button>
          <button
            type="button"
            disabled={savingEmail}
            onClick={() => handleAddAdminEmail(false)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/15 text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add as Admin</span>
          </button>
        </div>

        {emailConfig && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-400">Authorized Admin Emails</p>
            <div className="divide-y divide-white/5 rounded-xl border border-white/10 bg-black/40">
              {emailConfig.authorizedEmails.map((addr) => {
                const isPrimary = addr === emailConfig.primaryEmail;
                return (
                  <div
                    key={addr}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-tabular text-zinc-100 truncate">{addr}</span>
                      {isPrimary && (
                        <span className="px-2 py-0.5 rounded-md bg-[#00ff88]/15 border border-[#00ff88]/30 text-[11px] font-bold text-[#00ff88]">
                          PRIMARY
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {!isPrimary && (
                        <button
                          type="button"
                          disabled={savingEmail}
                          onClick={() => handleSetPrimary(addr)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#22d3ee]/15 hover:bg-[#22d3ee]/25 border border-[#22d3ee]/30 text-[#22d3ee] text-xs font-semibold"
                        >
                          Make Primary
                        </button>
                      )}
                      {!isPrimary && (
                        <button
                          type="button"
                          disabled={savingEmail}
                          onClick={() => handleRemoveEmail(addr)}
                          aria-label={`Remove ${addr}`}
                          className="min-h-[34px] min-w-[34px] rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 inline-flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <p className="text-xs text-zinc-400 leading-relaxed">
          <strong className="text-zinc-200">Note for Gmail sending with a new Google account:</strong> Google OAuth apps in Testing mode only issue working Gmail send tokens to accounts listed under <strong className="text-zinc-200">Test users</strong> in Google Cloud Console (APIs &amp; Services → OAuth consent screen → Audience), and you must check the <strong className="text-zinc-200">&ldquo;Send email on your behalf&rdquo;</strong> permission box in the Google popup.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Administrator Account */}
        <div className="cyber-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#00ff88]" />
            <h2 className="text-base font-semibold text-zinc-100">Current Signed-In Session</h2>
          </div>
          <div className="space-y-2 text-sm">
            <p className="text-zinc-400">
              Email: <span className="text-zinc-100 font-medium">{user.email}</span>
            </p>
            <p className="text-zinc-400">
              Verified: <span className="text-[#00ff88] font-medium">{user.emailVerified ? 'Yes' : 'No'}</span>
            </p>
            <p className="text-zinc-400">
              UID: <span className="font-mono-tabular text-xs text-zinc-300">{user.uid}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={resetting}
              onClick={handleSendReset}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-2"
            >
              <KeyRound className="w-4 h-4 text-[#22d3ee]" />
              <span>{resetting ? 'Sending...' : 'Send Password Reset Email'}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 inline-flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Scheduled Server-Side Expiration & Auto-Purge */}
        <div className="cyber-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-5 h-5 text-[#22d3ee]" />
            <h2 className="text-base font-semibold text-zinc-100">
              Automatic Expiration & Media Purge
            </h2>
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed">
            The Express backend executes a real scheduled sweep every 30 seconds to mark expired links and permanently unlink files marked for auto-deletion on expiration.
          </p>
          <button
            type="button"
            disabled={sweeping}
            onClick={handleManualSweep}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${sweeping ? 'animate-spin' : ''}`} />
            <span>{sweeping ? 'Running Sweep...' : 'Run Expiration Sweep Now'}</span>
          </button>
        </div>
      </div>

      {/* Firebase & Infrastructure Transparency */}
      <div className="cyber-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-[#22d3ee]" />
          <h2 className="text-base font-semibold text-zinc-100">
            Firebase Environment & Manual Cloud Setup Notes
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
            <p className="text-zinc-500">Firebase Project ID</p>
            <p className="font-mono-tabular text-zinc-200 mt-1">{FIREBASE_CONFIG_SUMMARY.projectId}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
            <p className="text-zinc-500">Firestore Database ID</p>
            <p className="font-mono-tabular text-zinc-200 mt-1 truncate">{FIREBASE_CONFIG_SUMMARY.databaseId}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10">
            <p className="text-zinc-500">Storage Mode</p>
            <p className="text-[#00ff88] font-medium mt-1">Private Express Vault + Firestore Sync</p>
          </div>
        </div>
        <ul className="text-xs sm:text-sm text-zinc-400 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong className="text-zinc-200">Active now:</strong> Firebase Auth (Google Sign-In + ID Token verification), Firestore Database with deployed <code className="text-zinc-200">firestore.rules</code>, private non-public server disk storage, signed short-lived video/image streaming, rate-limited scrypt link passwords, and automatic 30-second server-side purge.
          </li>
          <li>
            <strong className="text-zinc-200">Email/Password Login:</strong> To sign in with email and password, enable the <strong className="text-zinc-200">Email/Password</strong> provider in Firebase Console → Authentication → Sign-in method and add your administrator user there (leave public sign-up disabled in app code).
          </li>
          <li>
            <strong className="text-zinc-200">Optional Firebase Cloud Storage & Scheduled Cloud Functions:</strong> Starter-tier projects do not include Cloud Storage buckets or Cloud Scheduler jobs. To migrate binary media blobs and cron purges to Firebase Cloud Functions, upgrade the Firebase project to the <strong className="text-zinc-200">Blaze</strong> plan and deploy the included <code className="text-zinc-200">storage.rules</code> and <code className="text-zinc-200">functions/index.ts</code> template via Firebase CLI.
          </li>
        </ul>
      </div>

      <WhatsAppSupportButton variant="card" />
    </div>
  );
};
