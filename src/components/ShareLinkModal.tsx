import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  QrCode,
  RefreshCw,
  Share2,
  Shield,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../lib/api';
import {
  copyTextReliable,
  getShareUrls,
  normalizeCustomDomain,
  setStoredCustomDomain,
  shareUrlNative,
} from '../lib/shareUrl';
import { MediaRecord, SharingLinkRecord } from '../types/vault';
import { QrCodeCard } from './QrCodeCard';

interface ShareLinkModalProps {
  selectedMedia: MediaRecord[];
  onClose: () => void;
  onCreated: (link: SharingLinkRecord) => void;
  onPreviewToken: (token: string) => void;
}

const EXPIRATION_PRESETS = [
  { label: '1 hour', hours: 1 },
  { label: '6 hours', hours: 6 },
  { label: '12 hours', hours: 12 },
  { label: '24 hours', hours: 24 },
  { label: '48 hours', hours: 48 },
  { label: '7 days', hours: 24 * 7 },
  { label: 'Custom', hours: 0 },
];

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  selectedMedia,
  onClose,
  onCreated,
  onPreviewToken,
}) => {
  const [presetHours, setPresetHours] = useState<number>(24);
  const [customDateTime, setCustomDateTime] = useState<string>(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [label, setLabel] = useState<string>('');
  const [passwordProtected, setPasswordProtected] = useState<boolean>(false);
  const [password, setPassword] = useState<string>('');
  const [autoDeleteMedia, setAutoDeleteMedia] = useState<boolean>(false);
  const [maxOpens, setMaxOpens] = useState<string>('0');
  const [creating, setCreating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<SharingLinkRecord | null>(null);
  const [copiedMode, setCopiedMode] = useState<'public' | 'universal' | 'dev' | 'shared' | null>(null);
  const [publicReady, setPublicReady] = useState<boolean>(false);
  const [hostChecked, setHostChecked] = useState<boolean>(false);
  const [checkingHost, setCheckingHost] = useState<boolean>(false);
  const [customDomain, setCustomDomain] = useState<string | null>(null);
  const [editingDomain, setEditingDomain] = useState<boolean>(false);
  const [domainDraft, setDomainDraft] = useState<string>('');
  const [savingDomain, setSavingDomain] = useState<boolean>(false);
  const [showQr, setShowQr] = useState<boolean>(true);

  const checkHostStatus = () => {
    setCheckingHost(true);
    return adminApi
      .getShareHostStatus()
      .then((s) => {
        setPublicReady(Boolean(s.publicReady));
        setCustomDomain(s.customDomain || null);
        setDomainDraft(s.customDomain || '');
        setStoredCustomDomain(s.customDomain);
      })
      .catch(() => {})
      .finally(() => {
        setHostChecked(true);
        setCheckingHost(false);
      });
  };

  useEffect(() => {
    let active = true;
    setCheckingHost(true);
    adminApi
      .getShareHostStatus()
      .then((s) => {
        if (!active) return;
        setPublicReady(Boolean(s.publicReady));
        setCustomDomain(s.customDomain || null);
        setDomainDraft(s.customDomain || '');
        setStoredCustomDomain(s.customDomain);
      })
      .catch(() => {})
      .finally(() => {
        if (!active) return;
        setHostChecked(true);
        setCheckingHost(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const computeExpiresAt = (): string => {
    if (presetHours > 0) {
      return new Date(Date.now() + presetHours * 3600 * 1000).toISOString();
    }
    return new Date(customDateTime).toISOString();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const expiresAt = computeExpiresAt();
    if (
      !expiresAt ||
      Number.isNaN(new Date(expiresAt).getTime()) ||
      new Date(expiresAt).getTime() <= Date.now() + 30_000
    ) {
      setError('Expiration date and time must be at least 1 minute in the future.');
      return;
    }

    if (passwordProtected && password.trim().length < 4) {
      setError('Enter a password of at least 4 characters when password protection is enabled.');
      return;
    }

    setCreating(true);
    try {
      const res = await adminApi.createLink({
        mediaIds: selectedMedia.map((m) => m.id),
        expiresAt,
        passwordProtected,
        password: passwordProtected ? password : '',
        autoDeleteMedia,
        maxOpens: Math.max(0, parseInt(maxOpens || '0', 10) || 0),
        label: label.trim(),
      });
      setCreatedLink(res.link);
      onCreated(res.link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create sharing link.');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveCustomDomain = async () => {
    setError(null);
    const trimmed = domainDraft.trim();
    if (trimmed && !normalizeCustomDomain(trimmed)) {
      setError('Enter a valid domain such as https://vault.yourdomain.com');
      return;
    }
    setSavingDomain(true);
    try {
      const res = await adminApi.updateDomainConfig(trimmed || null);
      setCustomDomain(res.config.customDomain || null);
      setStoredCustomDomain(res.config.customDomain);
      setEditingDomain(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update domain.');
    } finally {
      setSavingDomain(false);
    }
  };

  const shareUrls = createdLink
    ? getShareUrls(createdLink.token, createdLink.shortCode, customDomain)
    : null;

  const isUnpublishedDev = Boolean(
    shareUrls && shareUrls.isDevOrigin && hostChecked && !publicReady && !customDomain
  );

  const primaryLink = shareUrls ? shareUrls.publicUrl : '';

  const handleCopy = async (mode: 'public' | 'universal' | 'dev') => {
    if (!shareUrls) return;
    const text =
      mode === 'universal'
        ? shareUrls.universalUrl
        : mode === 'dev'
          ? shareUrls.currentUrl
          : shareUrls.publicUrl;
    const ok = await copyTextReliable(text);
    if (ok) {
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 2000);
    } else {
      setError('Copy failed. Select and copy the link manually.');
    }
  };

  const handleNativeShare = async () => {
    if (!createdLink || !shareUrls) return;
    const result = await shareUrlNative({
      title: `ANONYMOUS X · ${createdLink.tokenRef}`,
      text: `Open temporary media link (${createdLink.tokenRef}):`,
      url: shareUrls.publicUrl,
    });
    if (result === 'copied' || result === 'shared') {
      setCopiedMode('shared');
      setTimeout(() => setCopiedMode(null), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto cyber-surface rounded-t-3xl sm:rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-display font-bold text-zinc-100">
              {createdLink
                ? isUnpublishedDev
                  ? 'Link Created (Publish App for Other Devices)'
                  : 'Universal Branded Link Ready'
                : 'Create Temporary Sharing Link'}
            </h2>
            <p className="text-xs text-zinc-400">
              {selectedMedia.length} media item{selectedMedia.length === 1 ? '' : 's'} selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {createdLink && shareUrls ? (
          <div className="space-y-4">
            {error && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            <div className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-mono-tabular font-semibold text-[#00ff88]">
                  {createdLink.tokenRef}
                </span>
                <span className="text-zinc-300">
                  Expires {new Date(createdLink.expiresAt).toLocaleString()}
                </span>
              </div>

              <input
                type="text"
                readOnly
                value={primaryLink}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-3 py-2.5 rounded-lg bg-black/70 border border-white/15 font-mono-tabular text-xs text-zinc-100"
              />

              {/* Custom Domain Inline Quick-Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-zinc-300 inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#22d3ee]" />
                  {customDomain ? (
                    <span>Using custom domain: <strong className="text-[#00ff88]">{customDomain}</strong></span>
                  ) : (
                    <span>Using public host ({shareUrls.isDevOrigin ? 'ais-pre-' : 'current domain'})</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingDomain((v) => !v)}
                  className="text-[#22d3ee] hover:underline font-semibold"
                >
                  {editingDomain ? 'Close' : customDomain ? 'Change Domain' : 'Use My Domain'}
                </button>
              </div>

              {editingDomain && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={domainDraft}
                    onChange={(e) => setDomainDraft(e.target.value)}
                    placeholder="https://yourdomain.com"
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-black/70 border border-white/15 font-mono-tabular text-xs text-zinc-100 focus:border-[#22d3ee] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingDomain}
                    onClick={handleSaveCustomDomain}
                    className="min-h-[38px] px-3.5 rounded-lg bg-[#22d3ee] text-black font-bold text-xs whitespace-nowrap"
                  >
                    {savingDomain ? 'Saving...' : 'Apply'}
                  </button>
                </div>
              )}

              {isUnpublishedDev && (
                <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-3 space-y-2.5 text-[11px] text-amber-100 leading-relaxed">
                  <p className="font-bold text-amber-300">
                    অন্য ডিভাইসে &quot;Error: Page not found (404)&quot; কেন আসছে?
                  </p>
                  <p>
                    আপনার অ্যাপটি এখনও AI Studio থেকে <strong>Publish</strong> করা হয়নি, তাই বাইরের ফোনে <span className="font-mono-tabular">ais-pre-...</span> লিংকে <strong>404 Page not found</strong> দেখায়। অন্য ডিভাইসে লিংক চালু করতে AI Studio-এর উপরে ডানদিকে থাকা <strong>Publish / Share</strong> বাটনে একবার ক্লিক করুন (এবং Publish হওয়ার পর সেই Live সাইট থেকে আপলোড করে লিংক তৈরি করুন)।
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={checkingHost}
                      onClick={() => void checkHostStatus()}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 font-semibold inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3 h-3 ${checkingHost ? 'animate-spin' : ''}`} />
                      <span>{checkingHost ? 'Checking...' : 'Re-check Publish Status'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy('dev')}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-black/50 hover:bg-black/70 border border-white/15 text-zinc-200 font-semibold"
                    >
                      {copiedMode === 'dev' ? 'Copied Same-Browser URL!' : 'Copy Same-Browser Test URL'}
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-zinc-300 inline-flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#00ff88] shrink-0" />
                <span>Ready for Google Chrome, Opera Mini (auto Lite HTML5), &amp; iPhone Safari</span>
              </p>
            </div>

            {showQr && (
              <QrCodeCard
                value={primaryLink}
                label="Scan QR to open immediately on iPhone Safari or Chrome"
                size={136}
                compact
                downloadName={`${createdLink.tokenRef}-qr.png`}
              />
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span>{createdLink.passwordProtected ? 'Password Protected' : 'Instant Open (No Password)'}</span>
              <span aria-hidden="true">·</span>
              <span>{createdLink.autoDeleteMedia ? 'Auto-Deletes Media on Expiry' : 'Retains Media on Expiry'}</span>
              <span aria-hidden="true">·</span>
              <span>{createdLink.maxOpens > 0 ? `Max ${createdLink.maxOpens} opens` : 'Unlimited opens'}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopy('public')}
                className="col-span-2 sm:col-span-2 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs sm:text-sm px-3"
              >
                {copiedMode === 'public' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedMode === 'public' ? 'Link Copied' : 'Copy Branded Link'}</span>
              </button>

              <button
                type="button"
                onClick={handleNativeShare}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#22d3ee]/15 hover:bg-[#22d3ee]/25 border border-[#22d3ee]/30 text-[#22d3ee] font-semibold text-xs px-3"
              >
                {copiedMode === 'shared' ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedMode === 'shared' ? 'Shared' : 'Share'}</span>
              </button>

              <button
                type="button"
                onClick={() => onPreviewToken(createdLink.shortCode || createdLink.token)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-100 font-semibold text-xs px-3"
              >
                <ExternalLink className="w-4 h-4 text-[#00ff88]" />
                <span>Open</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs pt-1 border-t border-white/5">
              <button
                type="button"
                onClick={() => handleCopy('universal')}
                className="text-zinc-300 hover:text-[#22d3ee] underline"
              >
                {copiedMode === 'universal' ? 'Copied Opera Mini Lite URL!' : 'Copy Opera Mini / Lite URL (?lite=1)'}
              </button>
              <button
                type="button"
                onClick={() => setShowQr((v) => !v)}
                className="inline-flex items-center gap-1 text-zinc-300 hover:text-zinc-100"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{showQr ? 'Hide QR' : 'Show QR'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="share-label" className="block text-xs font-medium text-zinc-300">
                Link Reference Label (Optional)
              </label>
              <input
                id="share-label"
                type="text"
                maxLength={80}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Client Review Batch"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-300">Expiration Window</span>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {EXPIRATION_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setPresetHours(p.hours)}
                    className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      presetHours === p.hours
                        ? 'bg-[#00ff88]/15 border-[#00ff88] text-[#00ff88]'
                        : 'bg-black/40 border-white/10 text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {presetHours === 0 && (
                <input
                  type="datetime-local"
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className="w-full min-h-[44px] mt-2 px-3.5 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                  required
                />
              )}
            </div>

            {/* Password Protection Toggle */}
            <div className="rounded-xl bg-black/40 border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-[#22d3ee]" />
                  <div>
                    <p className="text-sm font-medium text-zinc-100">Password Protection</p>
                    <p className="text-xs text-zinc-400">Require a hashed password before viewing</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={passwordProtected}
                  onClick={() => setPasswordProtected((v) => !v)}
                  className={`min-h-[32px] w-14 rounded-full p-1 transition-colors flex items-center ${
                    passwordProtected ? 'bg-[#00ff88] justify-end' : 'bg-zinc-700 justify-start'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-black shadow" />
                </button>
              </div>

              {passwordProtected && (
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter link password (min 4 chars)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/60 border border-white/15 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
                  required
                />
              )}
            </div>

            {/* Expiration Behavior & Max Viewers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-black/40 border border-white/10 p-3.5 space-y-2">
                <label className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                  <Trash2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>On Expiration</span>
                </label>
                <select
                  value={autoDeleteMedia ? 'purge' : 'retain'}
                  onChange={(e) => setAutoDeleteMedia(e.target.value === 'purge')}
                  className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#0c1015] border border-white/10 text-xs text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                >
                  <option value="retain">Expire link only (keep media)</option>
                  <option value="purge">Expire link &amp; permanently delete media</option>
                </select>
              </div>

              <div className="rounded-xl bg-black/40 border border-white/10 p-3.5 space-y-2">
                <label htmlFor="max-opens" className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                  <Shield className="w-3.5 h-3.5 text-[#22d3ee]" />
                  <span>Max Opens (0 = Unlimited)</span>
                </label>
                <input
                  id="max-opens"
                  type="number"
                  min={0}
                  max={100000}
                  value={maxOpens}
                  onChange={(e) => setMaxOpens(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#0c1015] border border-white/10 text-xs font-mono-tabular text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[46px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="flex-1 min-h-[46px] rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-60 text-black font-bold text-sm"
              >
                {creating ? 'Generating...' : 'Generate Secure Link'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
