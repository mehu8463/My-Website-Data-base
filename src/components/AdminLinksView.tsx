import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  Check,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  LockOpen,
  QrCode,
  RefreshCw,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../lib/api';
import {
  copyTextReliable,
  getShareUrls,
  setStoredCustomDomain,
  shareUrlNative,
} from '../lib/shareUrl';
import { AccessLogRecord, SharingLinkRecord } from '../types/vault';
import { QrCodeCard } from './QrCodeCard';

interface AdminLinksViewProps {
  links: SharingLinkRecord[];
  logs: AccessLogRecord[];
  loading: boolean;
  onUpdatedLink: (link: SharingLinkRecord) => void;
  onDeletedLink: (linkId: string) => void;
  onPreviewToken: (token: string) => void;
}

export const AdminLinksView: React.FC<AdminLinksViewProps> = ({
  links,
  logs,
  loading,
  onUpdatedLink,
  onDeletedLink,
  onPreviewToken,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NOT_OPENED' | 'ACTIVE' | 'EXPIRED' | 'REVOKED'>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [detailLinkId, setDetailLinkId] = useState<string | null>(null);
  const [qrLink, setQrLink] = useState<SharingLinkRecord | null>(null);
  const [passwordEditLink, setPasswordEditLink] = useState<SharingLinkRecord | null>(null);
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [publicReady, setPublicReady] = useState<boolean>(false);
  const [hostChecked, setHostChecked] = useState<boolean>(false);
  const [checkingHost, setCheckingHost] = useState<boolean>(false);
  const [customDomain, setCustomDomain] = useState<string | null>(null);

  const checkHostStatus = () => {
    setCheckingHost(true);
    return adminApi
      .getShareHostStatus()
      .then((s) => {
        setPublicReady(Boolean(s.publicReady));
        setCustomDomain(s.customDomain || null);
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

  const filtered = links.filter((l) =>
    statusFilter === 'ALL' ? true : l.status === statusFilter
  );
  const detailLink = detailLinkId ? links.find((l) => l.id === detailLinkId) || null : null;

  const copyLink = async (link: SharingLinkRecord, lite = false) => {
    const urls = getShareUrls(link.token, link.shortCode, customDomain);
    const targetUrl = lite ? urls.universalUrl : urls.publicUrl;
    const ok = await copyTextReliable(targetUrl);
    if (ok) {
      setCopiedId(lite ? `${link.id}:lite` : link.id);
      setTimeout(() => setCopiedId(null), 1800);
    } else {
      setFeedback('Unable to copy automatically. Open Preview to inspect URL.');
    }
  };

  const shareLink = async (link: SharingLinkRecord) => {
    const urls = getShareUrls(link.token, link.shortCode, customDomain);
    const res = await shareUrlNative({
      title: `ANONYMOUS X · ${link.tokenRef}`,
      text: `Temporary media link (${link.tokenRef}):`,
      url: urls.publicUrl,
    });
    if (res === 'copied' || res === 'shared') {
      setCopiedId(link.id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleRevoke = async (link: SharingLinkRecord) => {
    setBusyId(link.id);
    setFeedback(null);
    try {
      const res = await adminApi.revokeLink(link.id);
      onUpdatedLink(res.link);
      setFeedback(`Revoked link ${link.tokenRef}. Original media remains in My Media.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to revoke link.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLinkOnly = async (link: SharingLinkRecord) => {
    setBusyId(link.id);
    setFeedback(null);
    try {
      await adminApi.deleteLink(link.id);
      onDeletedLink(link.id);
      setFeedback(`Deleted link ${link.tokenRef}. Original media remains safely in My Media.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to delete link.');
    } finally {
      setBusyId(null);
    }
  };

  const openPasswordModal = (link: SharingLinkRecord) => {
    setPasswordEditLink(link);
    setPasswordEnabled(link.passwordProtected);
    setNewPassword('');
  };

  const savePasswordPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordEditLink) return;
    if (passwordEnabled && newPassword.trim().length < 4) {
      setFeedback('Password must be at least 4 characters.');
      return;
    }
    setBusyId(passwordEditLink.id);
    setFeedback(null);
    try {
      const res = await adminApi.updateLinkPassword(
        passwordEditLink.id,
        passwordEnabled,
        passwordEnabled ? newPassword : ''
      );
      onUpdatedLink(res.link);
      setFeedback(
        passwordEnabled
          ? `Password protection updated for ${passwordEditLink.tokenRef}.`
          : `Password protection removed from ${passwordEditLink.tokenRef}.`
      );
      setPasswordEditLink(null);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to update password policy.');
    } finally {
      setBusyId(null);
    }
  };

  const statusColor = (status: SharingLinkRecord['status']) => {
    switch (status) {
      case 'ACTIVE':
        return 'text-[#00ff88]';
      case 'NOT_OPENED':
        return 'text-[#22d3ee]';
      case 'EXPIRED':
        return 'text-amber-400';
      case 'REVOKED':
        return 'text-rose-400';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-zinc-50">Sharing Links</h1>
        <p className="text-sm text-zinc-400">
          Universal branded links compatible with Google Chrome, Opera Mini &amp; iPhone Safari.
        </p>
        {customDomain ? (
          <p className="text-xs mt-1.5 text-[#00ff88] inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>Custom Branded Domain Active: <strong className="font-mono-tabular">{customDomain}</strong> (configure in Settings)</span>
          </p>
        ) : typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-') && hostChecked ? (
          publicReady ? (
            <p className="text-xs mt-1.5 text-[#00ff88]">
              Public shared links are live (<span className="font-mono-tabular">ais-pre-</span>). To make sure other devices access your uploaded media, upload &amp; create links directly on your live published site.
            </p>
          ) : (
            <div className="mt-2.5 rounded-xl bg-amber-500/10 border border-amber-400/35 p-3.5 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="leading-relaxed">
                অ্যাপটি এখনও <strong>Publish</strong> করা হয়নি—তাই অন্য ডিভাইসে <span className="font-mono-tabular">ais-pre-...</span> লিংক খুললে <strong>Error: Page not found (404)</strong> দেখাবে। AI Studio-এর উপরে ডানদিকে <strong>Publish</strong> বাটনে একবার ক্লিক করে অ্যাপটি লাইভ করুন (অথবা Settings থেকে Custom Domain দিন)।
              </p>
              <button
                type="button"
                disabled={checkingHost}
                onClick={() => void checkHostStatus()}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingHost ? 'animate-spin' : ''}`} />
                <span>{checkingHost ? 'Checking...' : 'Re-check Status'}</span>
              </button>
            </div>
          )
        ) : null}
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 px-4 py-3 text-sm text-[#00ff88] flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10 w-fit max-w-full overflow-x-auto">
        {(['ALL', 'NOT_OPENED', 'ACTIVE', 'EXPIRED', 'REVOKED'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              statusFilter === tab
                ? 'bg-[#00ff88] text-black'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {tab.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading && links.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-32 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="cyber-surface rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-zinc-200">No sharing links found</p>
          <p className="text-sm text-zinc-400">
            Select media from My Media to generate a temporary sharing link.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((link) => {
            const mediaNames =
              link.mediaSummary && link.mediaSummary.length > 0
                ? link.mediaSummary.map((m) => m.fileName).join(', ')
                : `${link.mediaIds.length} media item(s)`;
            const isBusy = busyId === link.id;
            const isTerminal = link.status === 'EXPIRED' || link.status === 'REVOKED';

            return (
              <div key={link.id} className="cyber-surface rounded-2xl p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="font-mono-tabular font-bold text-sm text-[#22d3ee]">
                        {link.tokenRef}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className={`font-semibold ${statusColor(link.status)}`}>
                        {link.status.replace('_', ' ')}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        {link.passwordProtected ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-[#00ff88]" />
                            <span>Password ON</span>
                          </>
                        ) : (
                          <>
                            <LockOpen className="w-3.5 h-3.5 text-zinc-500" />
                            <span>Password OFF</span>
                          </>
                        )}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="text-zinc-400">
                        {link.autoDeleteMedia ? 'Auto-Deletes Media' : 'Keeps Media'}
                      </span>
                    </div>

                    <p className="text-base font-semibold text-zinc-100 truncate">{link.label}</p>
                    <p className="text-xs text-zinc-400 truncate">Media: {mediaNames}</p>
                    <p className="text-[11px] font-mono-tabular text-[#22d3ee]/90 truncate">
                      {getShareUrls(link.token, link.shortCode, customDomain).publicUrl}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyLink(link, false)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#00ff88]/15 hover:bg-[#00ff88]/25 border border-[#00ff88]/30 text-xs font-semibold text-[#00ff88] inline-flex items-center gap-1.5"
                    >
                      {copiedId === link.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === link.id ? 'Copied' : 'Copy Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => shareLink(link)}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#22d3ee]" />
                      <span>Share</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQrLink(link)}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#00ff88]" />
                      <span>QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPreviewToken(link.shortCode || link.token)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#22d3ee]" />
                      <span>Preview</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDetailLinkId(link.id)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                    >
                      <Activity className="w-3.5 h-3.5 text-[#00ff88]" />
                      <span>Activity</span>
                    </button>

                    {!isTerminal && (
                      <button
                        type="button"
                        onClick={() => openPasswordModal(link)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#22d3ee]" />
                        <span>Password</span>
                      </button>
                    )}

                    {!isTerminal && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRevoke(link)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteLinkOnly(link)}
                      title="Delete link only (keeps original media)"
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Link</span>
                    </button>
                  </div>
                </div>

                {/* Tabular Lifecycle & Telemetry Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/5 text-xs">
                  <div>
                    <p className="text-zinc-500">Created</p>
                    <p className="font-mono-tabular text-zinc-300 mt-0.5">
                      {new Date(link.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Expires</p>
                    <p className="font-mono-tabular text-zinc-300 mt-0.5">
                      {new Date(link.expiresAt).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Opens / Media Loads</p>
                    <p className="font-mono-tabular text-zinc-200 mt-0.5">
                      {link.totalOpens}
                      {link.maxOpens > 0 ? ` / ${link.maxOpens}` : ''} opens · {link.mediaLoadedCount} loads
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">First / Last Opened</p>
                    <p className="font-mono-tabular text-zinc-300 mt-0.5 truncate">
                      {link.firstOpenedAt
                        ? `${new Date(link.firstOpenedAt).toLocaleTimeString()} · ${new Date(
                            link.lastOpenedAt || link.firstOpenedAt
                          ).toLocaleTimeString()}`
                        : 'Never opened'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Activity Details Modal */}
      {detailLink && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto cyber-surface rounded-t-3xl sm:rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-display font-bold text-zinc-100">
                  Activity Details · {detailLink.tokenRef}
                </h2>
                <p className="text-xs text-zinc-400">
                  Measured page opens, media loads, and approximate client-reported playback metrics.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailLinkId(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                <p className="text-zinc-500">Page Opens</p>
                <p className="text-lg font-bold font-mono-tabular text-zinc-100 mt-1">
                  {detailLink.totalOpens}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                <p className="text-zinc-500">Media Loaded</p>
                <p className="text-lg font-bold font-mono-tabular text-[#00ff88] mt-1">
                  {detailLink.mediaLoadedCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                <p className="text-zinc-500">Video Starts</p>
                <p className="text-lg font-bold font-mono-tabular text-[#22d3ee] mt-1">
                  {detailLink.videoStartedCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                <p className="text-zinc-500">Approx Max Video</p>
                <p className="text-lg font-bold font-mono-tabular text-zinc-100 mt-1">
                  {detailLink.maxApproxVideoProgress}%
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-400">
              Approximate cumulative viewing duration:{' '}
              <strong className="font-mono-tabular text-zinc-200">
                {detailLink.totalApproxDurationSec}s
              </strong>
              . Playback progress and duration are approximate client-reported measurements.
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto divide-y divide-white/5">
              {logs.filter((l) => l.linkId === detailLink.id).length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">No events logged yet for this link.</p>
              ) : (
                logs
                  .filter((l) => l.linkId === detailLink.id)
                  .map((l) => (
                    <div key={l.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-zinc-200">{l.eventType}</p>
                        <p className="text-zinc-400">{l.note || l.mediaLabel}</p>
                      </div>
                      <span className="font-mono-tabular text-zinc-500 shrink-0">
                        {new Date(l.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Password Management Modal */}
      {passwordEditLink && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={savePasswordPolicy}
            className="max-w-md w-full cyber-surface rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-bold text-zinc-100">
                Link Password · {passwordEditLink.tokenRef}
              </h2>
              <button
                type="button"
                onClick={() => setPasswordEditLink(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-400 hover:text-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-black/40 border border-white/10">
              <span className="text-sm text-zinc-200">Require Password</span>
              <button
                type="button"
                role="switch"
                aria-checked={passwordEnabled}
                onClick={() => setPasswordEnabled((v) => !v)}
                className={`min-h-[32px] w-14 rounded-full p-1 transition-colors flex items-center ${
                  passwordEnabled ? 'bg-[#00ff88] justify-end' : 'bg-zinc-700 justify-start'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-black shadow" />
              </button>
            </div>

            {passwordEnabled && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  New Password (min 4 characters)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new link password"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                  required
                />
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPasswordEditLink(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-sm text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === passwordEditLink.id}
                className="flex-1 min-h-[44px] rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-sm"
              >
                Save Policy
              </button>
            </div>
          </form>
        </div>
      )}
      {/* QR Code & Cross-Browser Share Modal */}
      {qrLink && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full cyber-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-bold text-zinc-100">
                QR &amp; Universal Share · {qrLink.tokenRef}
              </h2>
              <button
                type="button"
                onClick={() => setQrLink(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-400 hover:text-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const urls = getShareUrls(qrLink.token, qrLink.shortCode, customDomain);
              return (
                <div className="space-y-3">
                  <QrCodeCard
                    value={urls.publicUrl}
                    label="Works instantly in Chrome, Opera Mini & iPhone Safari"
                    downloadName={`${qrLink.tokenRef}-qr.png`}
                  />
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => copyLink(qrLink, false)}
                      className="min-h-[42px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs"
                    >
                      {copiedId === qrLink.id ? 'Copied Branded Link!' : 'Copy Branded Link (/v/...)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyLink(qrLink, true)}
                      className="min-h-[40px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-200 font-semibold text-xs"
                    >
                      {copiedId === `${qrLink.id}:lite`
                        ? 'Copied Opera Mini Lite Link!'
                        : 'Copy Universal Opera Mini Lite URL (?lite=1)'}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
