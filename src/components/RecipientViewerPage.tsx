import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Lock,
  Maximize2,
  Minimize2,
  RefreshCw,
  Shield,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { recipientApi } from '../lib/api';
import { RecipientLinkPayload } from '../types/vault';

interface RecipientViewerPageProps {
  token: string;
}

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return '00:00:00';
  const totalSec = Math.floor(msRemaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hh = String(hrs).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

export const RecipientViewerPage: React.FC<RecipientViewerPageProps> = ({ token }) => {
  const viewerStageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const durationSentRef = useRef<boolean>(false);
  const viewedMediaSetRef = useRef<Set<string>>(new Set());
  const videoStartedSetRef = useRef<Set<string>>(new Set());
  const videoMilestonesRef = useRef<Record<string, number>>({});
  const touchStartXRef = useRef<number | null>(null);

  const [payload, setPayload] = useState<RecipientLinkPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [mediaLoadError, setMediaLoadError] = useState<string | null>(null);
  const [mediaReady, setMediaReady] = useState<boolean>(false);

  const liteModeHref = `/v/${encodeURIComponent(token)}?lite=1&item=${currentIndex}`;

  const loadLink = async () => {
    setLoading(true);
    setErrorMsg(null);
    setMediaLoadError(null);
    setMediaReady(false);
    try {
      const data = await recipientApi.fetchLink(token);
      setPayload(data);
      setCurrentIndex(0);
      if (data.status === 'UNLOCKED') {
        sessionStartRef.current = Date.now();
      }
    } catch {
      setPayload({ status: 'NOT_FOUND', error: 'Unable to validate this sharing link.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    viewedMediaSetRef.current = new Set();
    videoStartedSetRef.current = new Set();
    videoMilestonesRef.current = {};
    durationSentRef.current = false;
    sessionStartRef.current = Date.now();
    loadLink();
    const onPageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted) {
        loadLink();
      }
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [token]);

  useEffect(() => {
    setMediaLoadError(null);
    setMediaReady(false);
    setIsZoomed(false);
  }, [currentIndex]);

  useEffect(() => {
    if (!payload?.expiresAt || (payload.status !== 'UNLOCKED' && payload.status !== 'LOCKED')) {
      return;
    }
    const expMs = new Date(payload.expiresAt).getTime();
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= expMs) {
        clearInterval(timer);
        loadLink();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [payload?.expiresAt, payload?.status]);

  useEffect(() => {
    if (payload?.status !== 'UNLOCKED' || !payload.sessionTag) return;
    const sessionTag = payload.sessionTag;

    const sendDuration = (useBeacon: boolean) => {
      if (durationSentRef.current) return;
      const elapsedSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      durationSentRef.current = true;
      recipientApi.sendTelemetry(
        token,
        {
          sessionTag,
          eventType: 'VIEW_DURATION',
          approxDurationSec: elapsedSec,
        },
        useBeacon
      );
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        sendDuration(true);
      }
    };
    const onPageHide = () => sendDuration(true);

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      sendDuration(false);
    };
  }, [payload?.status, payload?.sessionTag, token]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (payload?.status !== 'UNLOCKED' || !payload.items || payload.items.length <= 1) return;
    const count = payload.items.length;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setCurrentIndex((i) => (i - 1 + count) % count);
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex((i) => (i + 1) % count);
      } else if (e.key === 'Escape') {
        setIsZoomed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payload?.status, payload?.items]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setUnlocking(true);
    setErrorMsg(null);
    try {
      const res = await recipientApi.unlockLink(token, password);
      if (res.status === 'UNLOCKED') {
        sessionStartRef.current = Date.now();
        durationSentRef.current = false;
        setPayload(res);
      } else if (res.status === 'LOCKED') {
        setErrorMsg(res.error || 'Incorrect password.');
        setShakeNonce((n) => n + 1);
      } else {
        setPayload(res);
      }
    } catch {
      setErrorMsg('Verification failed. Please try again.');
      setShakeNonce((n) => n + 1);
    } finally {
      setUnlocking(false);
    }
  };

  const toggleFullscreen = async () => {
    const el = viewerStageRef.current;
    const videoEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el?.requestFullscreen) {
        await el.requestFullscreen();
      } else if (videoEl?.webkitEnterFullscreen) {
        videoEl.webkitEnterFullscreen();
      }
    } catch {
      if (videoEl?.webkitEnterFullscreen) {
        try {
          videoEl.webkitEnterFullscreen();
        } catch {
          // ignore unsupported Safari fullscreen error
        }
      }
    }
  };

  const items = payload?.items || [];
  const activeItem = items[currentIndex];

  const handleMediaLoaded = (mediaId: string) => {
    setMediaReady(true);
    setMediaLoadError(null);
    if (!payload?.sessionTag || viewedMediaSetRef.current.has(mediaId)) return;
    viewedMediaSetRef.current.add(mediaId);
    recipientApi.sendTelemetry(token, {
      sessionTag: payload.sessionTag,
      mediaId,
      eventType: 'MEDIA_VIEWED',
    });
  };

  const handleVideoPlay = (mediaId: string) => {
    if (!payload?.sessionTag || videoStartedSetRef.current.has(mediaId)) return;
    videoStartedSetRef.current.add(mediaId);
    recipientApi.sendTelemetry(token, {
      sessionTag: payload.sessionTag,
      mediaId,
      eventType: 'VIDEO_PLAY_STARTED',
    });
  };

  const handleVideoTimeUpdate = (mediaId: string, videoEl: HTMLVideoElement) => {
    if (!payload?.sessionTag || !videoEl.duration || Number.isNaN(videoEl.duration)) return;
    const pct = Math.min(100, Math.round((videoEl.currentTime / videoEl.duration) * 100));
    const prevMilestone = videoMilestonesRef.current[mediaId] || 0;
    const milestones = [25, 50, 75, 95];
    const reached = milestones.filter((m) => pct >= m && m > prevMilestone).pop();
    if (reached) {
      videoMilestonesRef.current[mediaId] = reached;
      recipientApi.sendTelemetry(token, {
        sessionTag: payload.sessionTag,
        mediaId,
        eventType: 'VIDEO_PROGRESS',
        approxVideoProgress: reached,
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#07090b] cyber-grid-bg text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-xs w-full cyber-surface rounded-2xl p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#00ff88]/10 border border-[#00ff88]/30 flex items-center justify-center mx-auto">
            <Shield className="w-7 h-7 text-[#00ff88] animate-pulse" />
          </div>
          <div className="space-y-1">
            <p className="font-display font-bold text-base text-zinc-100">ANONYMOUS X</p>
            <p className="text-xs text-zinc-400">Opening secure temporary vault...</p>
          </div>
          <a
            href={liteModeHref}
            className="inline-block text-[11px] text-[#22d3ee] underline pt-1"
          >
            Slow connection? Open Lite Mode
          </a>
        </div>
      </div>
    );
  }

  // Expired / Revoked / Limit Reached / Not Found states
  if (
    !payload ||
    payload.status === 'EXPIRED' ||
    payload.status === 'REVOKED' ||
    payload.status === 'LIMIT_REACHED' ||
    payload.status === 'NOT_FOUND'
  ) {
    const isRevoked = payload?.status === 'REVOKED';
    const isExpired = payload?.status === 'EXPIRED';
    return (
      <div className="min-h-[100dvh] bg-[#07090b] cyber-grid-bg text-zinc-100 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full cyber-surface rounded-2xl p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto">
            {isRevoked ? (
              <Ban className="w-7 h-7 text-rose-400" />
            ) : isExpired ? (
              <Clock className="w-7 h-7 text-amber-400" />
            ) : (
              <AlertTriangle className="w-7 h-7 text-rose-400" />
            )}
          </div>
          <h1 className="text-xl font-display font-bold text-zinc-100">
            {isRevoked
              ? 'Access Revoked'
              : isExpired
                ? 'Sharing Link Expired'
                : payload?.status === 'LIMIT_REACHED'
                  ? 'Viewer Limit Reached'
                  : 'Link Unavailable'}
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            {payload?.error || 'This temporary media sharing link is no longer accessible.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={loadLink}
              className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <a
              href={liteModeHref}
              className="min-h-[40px] px-4 rounded-xl bg-[#22d3ee]/10 hover:bg-[#22d3ee]/20 border border-[#22d3ee]/30 text-xs font-semibold text-[#22d3ee] inline-flex items-center"
            >
              Try Universal Mode
            </a>
          </div>
          <p className="text-xs text-zinc-500 pt-2">
            ANONYMOUS X | TEMP MEDIA · Private Media Sharing System
          </p>
        </div>
      </div>
    );
  }

  // Password Gate
  if (payload.status === 'LOCKED') {
    const eqDelays = ['0ms', '160ms', '320ms', '110ms', '400ms', '240ms', '70ms', '290ms', '150ms'];
    return (
      <div className="min-h-[100dvh] bg-[#07090b] cyber-grid-bg text-zinc-100 flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
        {/* Background 3D Cyber Depth Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[48dvh] cyber-3d-horizon-grid opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[340px] rounded-full bg-[radial-gradient(circle,rgba(0,255,136,0.16)_0%,rgba(34,211,238,0.08)_45%,transparent_72%)] blur-2xl"
        />

        <div
          key={shakeNonce}
          className={`relative z-10 max-w-md w-full cyber-glass rounded-2xl border border-[#00ff88]/30 overflow-hidden ${
            shakeNonce > 0 ? 'cyber-breach-shake' : ''
          }`}
        >
          {/* Vertical Laser Scanner Beam across Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#00ff88]/15 to-transparent ax-vault-laser"
          />

          {/* Decorative Cyber Corner Brackets */}
          <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-2.5 w-5 h-5 border-t-2 border-l-2 border-[#00ff88]/80 rounded-tl-sm" />
          <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 w-5 h-5 border-t-2 border-r-2 border-[#22d3ee]/80 rounded-tr-sm" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 w-5 h-5 border-b-2 border-l-2 border-[#22d3ee]/80 rounded-bl-sm" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-2.5 w-5 h-5 border-b-2 border-r-2 border-[#00ff88]/80 rounded-br-sm" />

          <div className="relative p-7 sm:p-9 space-y-6">
            {/* Animated Cyber Orbital Shield + Team Name Only */}
            <div className="text-center space-y-4">
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <svg
                  viewBox="0 0 120 120"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full ax-orbit-slow"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="54"
                    fill="none"
                    stroke="rgba(34,211,238,0.55)"
                    strokeWidth="1.6"
                    strokeDasharray="18 10 6 10"
                  />
                  <circle cx="60" cy="6" r="2.8" fill="#22d3ee" />
                  <circle cx="60" cy="114" r="2.8" fill="#00ff88" />
                </svg>

                <svg
                  viewBox="0 0 120 120"
                  aria-hidden="true"
                  className="absolute inset-2 w-[calc(100%-16px)] h-[calc(100%-16px)] ax-orbit-reverse"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="rgba(0,255,136,0.65)"
                    strokeWidth="1.6"
                    strokeDasharray="8 8"
                  />
                </svg>

                <div className="relative w-14 h-14 rounded-2xl bg-[#071512] border border-[#00ff88]/50 flex items-center justify-center shadow-[0_0_28px_rgba(0,255,136,0.28)]">
                  <Shield className="w-7 h-7 text-[#00ff88]/35 absolute" />
                  <Lock className="w-5 h-5 text-[#00ff88] relative z-10" />
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-[0.08em] ax-shimmer-text">
                Anonymous X
              </h1>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-4 py-3 text-xs sm:text-sm text-rose-300 text-center"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleUnlock} className="space-y-4">
              {/* Animated Cyber Waveform Bars */}
              <div aria-hidden="true" className="flex items-end justify-center gap-1.5 h-4">
                {eqDelays.map((delay, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: delay }}
                    className={`w-1.5 rounded-sm ax-cyber-bar ${
                      idx % 2 === 0 ? 'h-4 bg-[#00ff88]' : 'h-3 bg-[#22d3ee]'
                    }`}
                  />
                ))}
              </div>

              {/* Cyber-Animated Password Box */}
              <div className="relative rounded-xl bg-[#04070a]/95 border border-[#00ff88]/40 focus-within:border-[#00ff88] focus-within:shadow-[0_0_26px_rgba(0,255,136,0.24)] transition-all overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/2 bg-gradient-to-r from-transparent via-[#00ff88] to-[#22d3ee] cyber-horiz-sweep"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-1/3 bg-gradient-to-r from-transparent via-[#22d3ee] to-transparent cyber-horiz-sweep"
                />

                <div className="relative flex items-center">
                  <div className="pl-4 pr-2 text-[#00ff88]/85 pointer-events-none">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="vault-access-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    aria-label="Password"
                    autoFocus
                    autoComplete="current-password"
                    className="w-full min-h-[52px] pr-2 bg-transparent text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center text-zinc-400 hover:text-[#22d3ee] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={unlocking}
                className="w-full min-h-[50px] rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-60 text-black font-bold text-sm transition-colors ui-3d-btn-emerald"
              >
                {unlocking ? 'Verifying...' : 'Unlock'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Unlocked Private Recipient Viewer
  const remainingMs = payload.expiresAt ? new Date(payload.expiresAt).getTime() - nowMs : 0;

  return (
    <div
      className="min-h-[100dvh] bg-[#07090b] text-zinc-100 flex flex-col"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Clean Isolated Recipient Header */}
      <header className="h-14 border-b border-white/10 bg-[#0a0d11]/95 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#00ff88]/10 border border-[#00ff88]/30 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-[#00ff88]" />
          </div>
          <span className="font-display font-bold text-sm text-zinc-100 truncate">
            ANONYMOUS X
          </span>
          <span aria-hidden="true" className="text-zinc-600 hidden sm:inline">·</span>
          <span className="font-mono-tabular text-xs text-[#22d3ee] shrink-0 hidden sm:inline">
            {payload.tokenRef}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs shrink-0">
          <div className="flex items-center gap-1.5 font-mono-tabular text-amber-300">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{formatCountdown(remainingMs)}</span>
          </div>
          {items.length > 0 && (
            <span className="font-mono-tabular text-zinc-300">
              {currentIndex + 1}/{items.length}
            </span>
          )}
          <a
            href={liteModeHref}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
          >
            Lite Mode
          </a>
        </div>
      </header>

      {/* Media Viewport */}
      <main
        ref={viewerStageRef}
        className="flex-1 flex flex-col items-center justify-center p-3 sm:p-6 relative bg-[#050709] cyber-grid-bg"
        onTouchStart={(e) => {
          if (isZoomed) return;
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (isZoomed || touchStartXRef.current === null || items.length <= 1) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
          const diff = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (diff > 55) {
            setCurrentIndex((i) => (i - 1 + items.length) % items.length);
          } else if (diff < -55) {
            setCurrentIndex((i) => (i + 1) % items.length);
          }
        }}
      >
        {!activeItem ? (
          <div className="text-center space-y-2 text-zinc-400">
            <p className="text-base font-medium text-zinc-200">No media items remain in this link.</p>
            <p className="text-xs">The media may have been deleted by the owner.</p>
          </div>
        ) : (
          <div className="w-full max-w-5xl flex flex-col items-center gap-4">
            <div
              className={`relative w-full h-[64dvh] sm:h-[70dvh] rounded-2xl bg-black/95 border border-white/10 flex items-center justify-center ${
                isZoomed ? 'overflow-auto' : 'overflow-hidden'
              } shadow-2xl`}
              onContextMenu={(e) => e.preventDefault()}
            >
              {!mediaReady && !mediaLoadError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 pointer-events-none">
                  <div className="w-8 h-8 rounded-full border-2 border-[#00ff88]/30 border-t-[#00ff88] animate-spin" />
                  <p className="text-xs text-zinc-400">Loading media...</p>
                </div>
              )}

              {mediaLoadError ? (
                <div className="p-6 text-center space-y-3 max-w-sm">
                  <p className="text-sm text-rose-300">{mediaLoadError}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={loadLink}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold"
                    >
                      Reload Media
                    </button>
                    <a
                      href={liteModeHref}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center"
                    >
                      Open Universal View
                    </a>
                  </div>
                </div>
              ) : activeItem.mediaType === 'image' ? (
                <img
                  key={activeItem.id}
                  src={activeItem.streamUrl}
                  alt={activeItem.fileName}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onClick={() => setIsZoomed((z) => !z)}
                  onContextMenu={(e) => e.preventDefault()}
                  onLoad={() => handleMediaLoaded(activeItem.id)}
                  onError={() => {
                    setMediaReady(true);
                    setMediaLoadError('Could not load this image. Tap Reload or switch to Universal View.');
                  }}
                  className={
                    isZoomed
                      ? 'max-w-none max-h-none w-auto h-auto min-w-full cursor-zoom-out select-none'
                      : 'max-w-full max-h-full object-contain cursor-zoom-in select-none transition-transform duration-200'
                  }
                />
              ) : (
                <video
                  ref={videoRef}
                  key={activeItem.id}
                  controls
                  playsInline
                  preload="metadata"
                  onContextMenu={(e) => e.preventDefault()}
                  onLoadedData={() => handleMediaLoaded(activeItem.id)}
                  onCanPlay={() => setMediaReady(true)}
                  onPlay={() => handleVideoPlay(activeItem.id)}
                  onTimeUpdate={(e) => handleVideoTimeUpdate(activeItem.id, e.currentTarget)}
                  onError={() => {
                    setMediaReady(true);
                    setMediaLoadError('Could not stream this video. Reload or open Universal View.');
                  }}
                  className="max-w-full max-h-full w-full rounded-xl"
                >
                  <source src={activeItem.streamUrl} type={activeItem.mimeType} />
                </video>
              )}

              {/* Floating Viewer Actions */}
              <div className="absolute top-3 right-3 flex items-center gap-2">
                {activeItem.mediaType === 'image' && !mediaLoadError && (
                  <button
                    type="button"
                    onClick={() => setIsZoomed((z) => !z)}
                    aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-black/75 border border-white/15 text-zinc-100 hover:text-[#22d3ee] flex items-center justify-center"
                  >
                    {isZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  className="min-h-[42px] min-w-[42px] rounded-xl bg-black/75 border border-white/15 text-zinc-100 hover:text-[#00ff88] flex items-center justify-center"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Previous / Counter / Next Controls */}
            <div className="w-full flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={items.length <= 1}
                onClick={() => setCurrentIndex((i) => (i - 1 + items.length) % items.length)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 border border-white/10 text-xs sm:text-sm font-medium text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <div className="text-center min-w-0 px-2">
                <p className="text-xs sm:text-sm font-medium text-zinc-200 truncate">
                  {activeItem.fileName}
                </p>
                <p className="text-[11px] font-mono-tabular text-zinc-500">
                  Item {currentIndex + 1} of {items.length}
                  {activeItem.mediaType === 'image' ? ' · Tap image to zoom' : ''}
                </p>
              </div>

              <button
                type="button"
                disabled={items.length <= 1}
                onClick={() => setCurrentIndex((i) => (i + 1) % items.length)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 border border-white/10 text-xs sm:text-sm font-medium text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Multi-Item Strip for Instant 1-Tap Switching */}
            {items.length > 1 && (
              <div className="w-full flex items-center gap-2 overflow-x-auto pb-1 justify-start sm:justify-center">
                {items.map((item, idx) => {
                  const selected = idx === currentIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                        selected
                          ? 'bg-[#00ff88]/15 border-[#00ff88] text-[#00ff88]'
                          : 'bg-black/50 border-white/10 text-zinc-400 hover:text-zinc-100 hover:bg-white/5'
                      }`}
                    >
                      {item.mediaType === 'video' ? (
                        <Film className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="max-w-[120px] truncate">{item.fileName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#07090b] px-4 py-3 text-center text-[11px] text-zinc-500 flex flex-wrap items-center justify-center gap-2">
        <span>Private temporary view · Works on Chrome, Opera Mini &amp; iPhone Safari</span>
        <span aria-hidden="true">·</span>
        <a href={liteModeHref} className="text-[#22d3ee] hover:underline">
          Switch to Universal Lite Mode
        </a>
      </footer>
    </div>
  );
};
