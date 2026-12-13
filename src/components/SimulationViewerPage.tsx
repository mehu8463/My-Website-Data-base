import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  Cpu,
  Lock,
  Radio,
  RotateCcw,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import { simulationApi } from '../lib/api';
import { SimulationPublicPayload } from '../types/vault';

interface SimulationViewerPageProps {
  simId: string;
  onExit: () => void;
}

type SimStage = 1 | 2 | 3;

const STAGE_1_COMMAND = './net_intrude --stealth --target=local_bus --ring0';

const STAGE_1_OUTPUT_LINES = [
  '[00:00.14] Allocating encrypted socket descriptor fd[07]...',
  '[00:00.48] Handshake TLSv1.3 / X25519 -> entropy_pool=LOCKED',
  '[00:00.92] Mapping virtual frame buffer 0x7FFE8A40 -> 0x7FFE9C00',
  '[00:01.36] Injecting kernel bridge payload (4096 bytes)... OK',
  '[00:01.85] Escalating privilege context -> Launching Stage 2 scanner',
];

const STAGE_2_MODULES = [
  { name: 'Kernel Ring-0 Hook', status: 'MOUNTED' },
  { name: 'Socket Multiplexer', status: 'INTERCEPTED' },
  { name: 'AES-256 Key Exchange', status: 'CRACKED' },
  { name: 'Session Bridge Layer', status: 'OPEN' },
  { name: 'System Override Hook', status: 'TRIGGERED' },
];

const STAGE_2_LIVE_PACKETS = [
  'PKT#0412  0x004FA810  SYN->ACK   ttl=64   payload=verified',
  'PKT#0419  0x004FA93C  CIPHER     aes-256  entropy=99.4%',
  'PKT#0427  0x004FAB04  RING0      hook_fd  privilege=elevated',
  'PKT#0435  0x004FAC88  FRAME      buffer   override=queued',
  'PKT#0448  0x004FAE12  ALERT      trigger  stage=breach',
];

const STAGE_3_LIVE_FEED = [
  '> ROOT OVERRIDE EXECUTED // SESSION LOCK ENGAGED',
  '> TUNNEL ESTABLISHED ON PORT 443 // STREAM ACTIVE',
  '> KERNEL RING-0 HOOK VERIFIED // DAEMON PERSISTING',
  '> CRYPTO BUFFER OVERFLOW -> ACCESS LEVEL: ROOT',
  '> TELEMETRY CHANNEL OPEN // MONITORING INTERFACE',
  '> PAYLOAD INTEGRITY CONFIRMED // CHECKSUM VALID',
];

const TARGET_CIPHER = '9A4EF01C77B23D88';
const HEX_ALPHABET = '0123456789ABCDEF';

function randomHexString(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += HEX_ALPHABET[Math.floor(Math.random() * HEX_ALPHABET.length)];
  }
  return out;
}

function formatHexChunk(raw: string): string {
  return raw.match(/.{1,4}/g)?.join(' - ') || raw;
}

class CyberSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public unlockAndEnable(): boolean {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  public playKeyTick() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180 + Math.random() * 240, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.025, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }

  public playTelemetryBeep(freq = 860, duration = 0.055, gainPeak = 0.045) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {
      // Ignore Web Audio errors
    }
  }

  public playAlarmPulse() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(720, now);
      osc1.frequency.linearRampToValueAtTime(340, now + 0.28);
      osc2.frequency.setValueAtTime(540, now);
      osc2.frequency.linearRampToValueAtTime(270, now + 0.28);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.32);
      osc2.stop(now + 0.32);
    } catch {
      // Ignore Web Audio errors
    }
  }

  public dispose() {
    this.enabled = false;
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore close error
    }
    this.ctx = null;
  }
}

export const SimulationViewerPage: React.FC<SimulationViewerPageProps> = ({ simId, onExit }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const soundRef = useRef<CyberSoundEngine | null>(null);

  const [payload, setPayload] = useState<SimulationPublicPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<SimStage>(1);

  // Stage 1 typing + live hex telemetry
  const [typedChars, setTypedChars] = useState<number>(0);
  const [visibleLines, setVisibleLines] = useState<number>(0);
  const [liveHexDump, setLiveHexDump] = useState<string>('48 89 E5 48 83 EC 20 0F AE');

  // Stage 2 scanning & cipher cracking
  const [scanPercent, setScanPercent] = useState<number>(0);
  const [cipherDisplay, setCipherDisplay] = useState<string>('0000 - 0000 - 0000 - 0000');

  // Stage 3 continuous breach counter & live stream
  const [alertTick, setAlertTick] = useState<number>(0);

  const [runNonce, setRunNonce] = useState<number>(0);
  const [exitedFallback, setExitedFallback] = useState<boolean>(false);

  const getSoundEngine = useCallback(() => {
    if (!soundRef.current) {
      soundRef.current = new CyberSoundEngine();
    }
    return soundRef.current;
  }, []);

  useEffect(() => {
    const engine = getSoundEngine();
    engine.unlockAndEnable();

    const unlockOnGesture = () => {
      engine.unlockAndEnable();
    };

    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });
    window.addEventListener('click', unlockOnGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('touchstart', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      window.removeEventListener('click', unlockOnGesture);
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, [getSoundEngine]);

  const loadSimulation = useCallback(async () => {
    setLoading(true);
    setExitedFallback(false);
    try {
      const res = await simulationApi.fetchSimulation(simId);
      setPayload(res);
      if (res.status === 'ACTIVE') {
        setStage(1);
        setTypedChars(0);
        setVisibleLines(0);
        setScanPercent(0);
        setAlertTick(0);
        setRunNonce((n) => n + 1);
      }
    } catch {
      setPayload({
        status: 'NOT_FOUND',
        error: 'Unable to connect to the simulation server. Please check your connection.',
      });
    } finally {
      setLoading(false);
    }
  }, [simId]);

  useEffect(() => {
    void loadSimulation();
    const onPageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted) {
        void loadSimulation();
      }
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [loadSimulation]);

  // Dual-layer red Matrix falling code canvas (glowing bright head + crimson trail)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const chars = '0123456789ABCDEF$#@%&*+=<>[]{}';
    const fontSize = 14;
    let columns = 0;
    let drops: number[] = [];
    let rafId = 0;
    let lastDraw = 0;
    const frameIntervalMs = 42; // ~24fps smooth & lightweight for low-end mobile phones

    const setup = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      columns = Math.max(10, Math.floor(w / fontSize));
      drops = Array.from({ length: columns }, () => Math.floor(Math.random() * 30));
    };

    setup();
    window.addEventListener('resize', setup);

    const draw = (ts: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;
      if (ts - lastDraw < frameIntervalMs) return;
      lastDraw = ts;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.fillStyle = 'rgba(5, 6, 8, 0.18)';
      ctx.fillRect(0, 0, w, h);

      ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

      for (let i = 0; i < drops.length; i += 1) {
        const ch = chars[Math.floor(Math.random() * chars.length)];
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        // Bright leading glyph
        ctx.fillStyle = 'rgba(254, 205, 211, 0.72)';
        ctx.fillText(ch, x, y);

        // Trailing crimson glyph one cell above
        if (drops[i] > 1) {
          const trailCh = chars[Math.floor(Math.random() * chars.length)];
          ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
          ctx.fillText(trailCh, x, y - fontSize);
        }

        if (y > h && Math.random() > 0.96) {
          drops[i] = 0;
        }
        drops[i] += 1;
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', setup);
    };
  }, [payload?.status]);

  // Orchestrate realistic hacking sequence: Stage 1 -> Stage 2 -> sustained Stage 3 (YOUR DEVICE HACKED!)
  useEffect(() => {
    if (loading || payload?.status !== 'ACTIVE' || exitedFallback) return;

    const timers: number[] = [];
    const intervals: number[] = [];

    setStage(1);
    setTypedChars(0);
    setVisibleLines(0);
    setScanPercent(0);
    setAlertTick(0);
    setCipherDisplay(formatHexChunk(randomHexString(TARGET_CIPHER.length)));

    // Live hex memory ticker during Stage 1 (~120ms)
    const hexInterval = window.setInterval(() => {
      const pairs = Array.from({ length: 8 }, () => randomHexString(2)).join(' ');
      setLiveHexDump(pairs);
    }, 120);
    intervals.push(hexInterval);

    // Character-by-character typing of initial hacker command (~1.1s)
    let charCount = 0;
    const typeInterval = window.setInterval(() => {
      charCount += 2;
      if (charCount >= STAGE_1_COMMAND.length) {
        setTypedChars(STAGE_1_COMMAND.length);
        window.clearInterval(typeInterval);
      } else {
        setTypedChars(charCount);
        if (charCount % 4 === 0) {
          getSoundEngine().playKeyTick();
        }
      }
    }, 42);
    intervals.push(typeInterval);

    // Stream Stage 1 output lines after command finishes typing
    STAGE_1_OUTPUT_LINES.forEach((_, idx) => {
      const t = window.setTimeout(() => {
        setVisibleLines(idx + 1);
        getSoundEngine().playTelemetryBeep(640 + idx * 80, 0.045, 0.032);
      }, 1150 + idx * 480);
      timers.push(t);
    });

    // Advance to Stage 2: DEVICE SCANNING (~3.8s)
    const stage2Timer = window.setTimeout(() => {
      window.clearInterval(hexInterval);
      setStage(2);
      setScanPercent(2);
      getSoundEngine().playTelemetryBeep(980, 0.08, 0.05);

      let pct = 2;
      const scanInterval = window.setInterval(() => {
        pct = Math.min(100, pct + 2);
        setScanPercent(pct);

        // Lock cipher hex characters left-to-right proportional to progress
        const lockedCount = Math.floor((pct / 100) * TARGET_CIPHER.length);
        const lockedPart = TARGET_CIPHER.slice(0, lockedCount);
        const scrambledPart = randomHexString(TARGET_CIPHER.length - lockedCount);
        setCipherDisplay(formatHexChunk(lockedPart + scrambledPart));

        if (pct % 12 === 0 || pct === 100) {
          getSoundEngine().playTelemetryBeep(520 + pct * 4.5, 0.04, 0.035);
        }
        if (pct >= 100) {
          window.clearInterval(scanInterval);
        }
      }, 92);
      intervals.push(scanInterval);
    }, 3800);
    timers.push(stage2Timer);

    // Advance to Stage 3: SECURITY ALERT ("YOUR DEVICE HACKED!") (~8.6s) and sustain
    const stage3Timer = window.setTimeout(() => {
      setStage(3);
      setScanPercent(100);
      setCipherDisplay(formatHexChunk(TARGET_CIPHER));
      getSoundEngine().playAlarmPulse();

      let pulses = 0;
      const alarmInterval = window.setInterval(() => {
        pulses += 1;
        setAlertTick(pulses);
        const pairs = Array.from({ length: 6 }, () => randomHexString(2)).join(' ');
        setLiveHexDump(pairs);
        if (pulses <= 6 || pulses % 3 === 0) {
          getSoundEngine().playAlarmPulse();
        }
      }, 900);
      intervals.push(alarmInterval);
    }, 8600);
    timers.push(stage3Timer);

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      intervals.forEach((i) => window.clearInterval(i));
    };
  }, [loading, payload?.status, runNonce, exitedFallback, getSoundEngine]);

  const handleJumpToAlert = () => {
    const engine = getSoundEngine();
    engine.unlockAndEnable();
    setStage(3);
    setScanPercent(100);
    setCipherDisplay(formatHexChunk(TARGET_CIPHER));
    engine.playAlarmPulse();
  };

  const handleReplay = () => {
    const engine = getSoundEngine();
    engine.unlockAndEnable();
    setExitedFallback(false);
    setStage(1);
    setTypedChars(0);
    setVisibleLines(0);
    setScanPercent(0);
    setAlertTick(0);
    setRunNonce((n) => n + 1);
    engine.playTelemetryBeep(820, 0.06, 0.045);
  };

  const handleExitSimulation = () => {
    setExitedFallback(true);
    onExit();
  };

  const activeScanModuleIndex = Math.min(
    STAGE_2_MODULES.length - 1,
    Math.floor((scanPercent / 100) * STAGE_2_MODULES.length)
  );

  const activePacketLine = useMemo(() => {
    const idx = Math.min(
      STAGE_2_LIVE_PACKETS.length - 1,
      Math.floor((scanPercent / 100) * STAGE_2_LIVE_PACKETS.length)
    );
    return STAGE_2_LIVE_PACKETS[idx];
  }, [scanPercent]);

  const stage3FeedLine = STAGE_3_LIVE_FEED[alertTick % STAGE_3_LIVE_FEED.length];

  // Loading state
  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#050608] text-zinc-100 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center mb-4 animate-pulse">
          <Terminal className="w-6 h-6 text-rose-400" />
        </div>
        <p className="font-mono-tabular text-xs uppercase tracking-[0.22em] text-rose-400">
          Initializing Link
        </p>
        <p className="text-sm text-zinc-400 mt-1.5">Establishing secure session...</p>
      </div>
    );
  }

  // Disabled / Not found states
  if (!payload || payload.status !== 'ACTIVE') {
    const isDisabled = payload?.status === 'DISABLED';
    return (
      <div className="min-h-[100dvh] bg-[#050608] text-zinc-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
        <div className="max-w-md w-full rounded-2xl bg-[#0c0e12]/95 border border-rose-500/25 p-6 sm:p-8 text-center space-y-4 shadow-2xl shadow-rose-950/20">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto">
            {isDisabled ? (
              <Ban className="w-6 h-6 text-amber-400" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-rose-400" />
            )}
          </div>
          <h1 className="text-xl font-display font-bold text-zinc-100">
            {isDisabled ? 'Simulation Link Disabled' : 'Simulation Link Unavailable'}
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            {payload?.error ||
              'This cybersecurity simulation link is no longer active or could not be found.'}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-zinc-100 transition-colors"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-[100dvh] bg-[#050608] text-zinc-100 relative overflow-x-hidden flex flex-col justify-between ${
        stage === 3 ? 'cyber-breach-shake' : ''
      }`}
    >
      {/* Matrix Code Canvas Background */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 opacity-90"
      />

      {/* CRT Scanline Texture */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[1] cyber-crt-overlay opacity-75"
      />

      {/* Ambient Crimson Radial Vignette */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 pointer-events-none z-[2] transition-colors duration-700 ${
          stage === 3
            ? 'bg-[radial-gradient(circle_at_center,rgba(225,29,72,0.34)_0%,rgba(5,6,8,0.88)_72%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(225,29,72,0.16)_0%,rgba(5,6,8,0.90)_72%)]'
        }`}
      />

      {/* Dramatic Alert Edge Frame during Stage 3 */}
      {stage === 3 && (
        <div
          aria-hidden="true"
          className="fixed inset-2 sm:inset-3 pointer-events-none z-10 rounded-2xl border-2 border-rose-500/85 cyber-alert-pulse shadow-[inset_0_0_55px_rgba(225,29,72,0.48)]"
        />
      )}

      {/* Top Cyber HUD Control Bar */}
      <header className="relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 bg-rose-500/15 border-rose-500/40 text-rose-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-zinc-400 truncate">
              Node {payload.id || simId}
            </p>
            <p className="font-mono-tabular text-xs font-semibold truncate text-rose-400">
              {stage === 1 && 'STAGE 1 / 3 · INITIALIZING SYSTEM'}
              {stage === 2 && 'STAGE 2 / 3 · DEVICE SCANNING'}
              {stage === 3 && 'STAGE 3 / 3 · SECURITY ALERT'}
            </p>
          </div>
        </div>
      </header>

      {/* Main Centered Viewport Stage */}
      <main className="relative z-20 flex-1 flex items-center justify-center px-4 sm:px-6 py-4 sm:py-6">
        <div className="w-full max-w-4xl">
          {/* STAGE 1: INITIALIZING SYSTEM */}
          {stage === 1 && (
            <section className="rounded-2xl bg-[#07090d]/95 border border-rose-500/40 p-5 sm:p-8 shadow-2xl shadow-rose-950/40 space-y-5 relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-rose-500/15 to-transparent cyber-scanbeam"
              />

              <div className="flex items-center justify-between gap-3 border-b border-rose-500/25 pb-4 relative z-10">
                <div className="flex items-center gap-2.5">
                  <Terminal className="w-5 h-5 text-rose-400 shrink-0" />
                  <h1 className="font-display font-bold text-lg sm:text-xl tracking-wide text-rose-400">
                    INITIALIZING SYSTEM
                  </h1>
                </div>
                <span className="font-mono-tabular text-xs text-rose-300 animate-pulse">
                  ROOT SHELL
                </span>
              </div>

              <div className="rounded-xl bg-black/90 border border-rose-500/20 p-4 sm:p-5 font-mono-tabular text-xs sm:text-sm space-y-2.5 min-h-[225px] relative z-10">
                <p className="text-rose-400 break-all">
                  <span className="text-zinc-500">root@node-09:~# </span>
                  <span>{STAGE_1_COMMAND.slice(0, typedChars)}</span>
                  {typedChars < STAGE_1_COMMAND.length && (
                    <span className="inline-block w-2 h-4 bg-rose-400 align-middle ml-0.5 animate-pulse" />
                  )}
                </p>

                {STAGE_1_OUTPUT_LINES.slice(0, visibleLines).map((line, idx) => (
                  <p
                    key={line}
                    className={
                      idx === visibleLines - 1
                        ? 'text-rose-200 font-medium'
                        : 'text-zinc-300'
                    }
                  >
                    {line}
                  </p>
                ))}

                {typedChars >= STAGE_1_COMMAND.length && (
                  <p className="text-rose-500/90 pt-2 text-[11px] sm:text-xs break-all">
                    [MEM 0x7FFE8A40] {liveHexDump}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 text-xs font-mono-tabular text-zinc-400 relative z-10">
                <span>Establishing remote tunnel...</span>
                <button
                  type="button"
                  onClick={handleJumpToAlert}
                  className="min-h-[38px] px-3.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 whitespace-nowrap shrink-0"
                >
                  Skip to Alert
                </button>
              </div>
            </section>
          )}

          {/* STAGE 2: DEVICE SCANNING */}
          {stage === 2 && (
            <section className="rounded-2xl bg-[#07090d]/95 border border-rose-500/45 p-5 sm:p-7 shadow-2xl shadow-rose-950/45 space-y-5 relative overflow-hidden">
              {/* Digital Scan Sweep Line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-rose-500/20 to-transparent cyber-scanbeam"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-500/25 pb-4 relative z-10">
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-5 h-5 text-rose-400 animate-pulse shrink-0" />
                  <h1 className="font-display font-bold text-lg sm:text-xl tracking-wide text-rose-400">
                    DEVICE SCANNING
                  </h1>
                </div>
                <span className="font-mono-tabular text-2xl sm:text-3xl font-bold text-rose-400">
                  {scanPercent}%
                </span>
              </div>

              {/* Animated Progress Bar */}
              <div className="space-y-2 relative z-10">
                <div className="w-full h-3.5 rounded-full bg-black/85 border border-rose-500/35 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-700 via-rose-500 to-red-400 transition-[width] duration-100 ease-linear"
                    style={{ width: `${scanPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-rose-300/80 gap-2">
                  <span className="truncate">{activePacketLine}</span>
                  <span className="shrink-0">{scanPercent} / 100%</span>
                </div>
              </div>

              {/* Two-Zone Breach HUD: Live Radar + Cipher Matrix & Modules */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center relative z-10">
                {/* Left Radar / Vector Breach Scanner */}
                <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl bg-black/75 border border-rose-500/20 p-4 space-y-3">
                  <div className="relative w-40 h-40 sm:w-44 sm:h-44 flex items-center justify-center">
                    <svg viewBox="0 0 180 180" className="w-full h-full" aria-hidden="true">
                      <circle cx="90" cy="90" r="82" fill="rgba(15,6,10,0.85)" stroke="rgba(244,63,94,0.35)" strokeWidth="1" />
                      <circle cx="90" cy="90" r="56" fill="none" stroke="rgba(244,63,94,0.22)" strokeDasharray="4 4" strokeWidth="1" />
                      <circle cx="90" cy="90" r="30" fill="none" stroke="rgba(244,63,94,0.22)" strokeWidth="1" />
                      <line x1="8" y1="90" x2="172" y2="90" stroke="rgba(244,63,94,0.18)" strokeWidth="1" />
                      <line x1="90" y1="8" x2="90" y2="172" stroke="rgba(244,63,94,0.18)" strokeWidth="1" />
                      {/* Target Nodes */}
                      <circle cx="52" cy="54" r="4" fill={scanPercent > 20 ? '#f43f5e' : '#52525b'} />
                      <circle cx="132" cy="64" r="4" fill={scanPercent > 45 ? '#f43f5e' : '#52525b'} />
                      <circle cx="122" cy="130" r="4" fill={scanPercent > 70 ? '#f43f5e' : '#52525b'} />
                      <circle cx="60" cy="122" r="4" fill={scanPercent > 88 ? '#f43f5e' : '#52525b'} />
                      <circle cx="90" cy="90" r="5" fill="#fb7185" />
                    </svg>
                    {/* Rotating Radar Beam */}
                    <svg
                      viewBox="0 0 180 180"
                      className="absolute inset-0 w-full h-full cyber-radar-spin pointer-events-none"
                      aria-hidden="true"
                    >
                      <path
                        d="M90,90 L90,8 A82,82 0 0,1 148,32 Z"
                        fill="rgba(244, 63, 94, 0.25)"
                      />
                      <line
                        x1="90"
                        y1="90"
                        x2="90"
                        y2="8"
                        stroke="#fb7185"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </div>

                  <div className="w-full rounded-lg bg-black/90 border border-rose-500/25 px-3 py-2 text-center">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      AES-256 KEY DECRYPTION
                    </p>
                    <p className="font-mono-tabular text-xs sm:text-sm font-bold text-rose-400 mt-0.5 tracking-wider">
                      {cipherDisplay}
                    </p>
                  </div>
                </div>

                {/* Right Simulated System Modules */}
                <div className="md:col-span-7 space-y-2">
                  {STAGE_2_MODULES.map((mod, idx) => {
                    const completed = idx < activeScanModuleIndex || scanPercent === 100;
                    const active = idx === activeScanModuleIndex && scanPercent < 100;
                    return (
                      <div
                        key={mod.name}
                        className={`rounded-xl px-3.5 py-2.5 border font-mono-tabular text-xs flex items-center justify-between gap-3 transition-colors ${
                          active
                            ? 'bg-rose-500/18 border-rose-500/55 text-rose-100'
                            : completed
                            ? 'bg-black/75 border-rose-500/25 text-zinc-200'
                            : 'bg-black/45 border-white/5 text-zinc-500'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 truncate">
                          <Activity className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          <span className="truncate">{mod.name}</span>
                        </span>
                        <span className={completed || active ? 'text-rose-400 font-semibold shrink-0' : 'shrink-0'}>
                          {completed ? mod.status : active ? 'BREACHING...' : 'QUEUED'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 text-xs font-mono-tabular text-zinc-400 relative z-10">
                <span>Executing system vector scan...</span>
                <button
                  type="button"
                  onClick={handleJumpToAlert}
                  className="min-h-[38px] px-3.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 whitespace-nowrap shrink-0"
                >
                  Skip to Alert
                </button>
              </div>
            </section>
          )}

          {/* STAGE 3: SUSTAINED SECURITY ALERT ("YOUR DEVICE HACKED!") */}
          {stage === 3 && (
            <section className="rounded-2xl bg-[#0a0406]/95 border-2 border-rose-500/80 p-6 sm:p-10 shadow-[0_0_75px_rgba(225,29,72,0.42)] text-center space-y-6 relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-rose-500/25 to-transparent cyber-scanbeam"
              />

              <div className="flex items-center justify-center gap-3 relative z-10">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-rose-600/25 border border-rose-500/65 flex items-center justify-center">
                  <ShieldAlert className="w-7 h-7 sm:w-8 sm:h-8 text-rose-400 animate-pulse" />
                </div>
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-rose-600/25 border border-rose-500/65 flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7 sm:w-8 sm:h-8 text-red-400 animate-pulse" />
                </div>
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-rose-600/25 border border-rose-500/65 flex items-center justify-center">
                  <Lock className="w-7 h-7 sm:w-8 sm:h-8 text-rose-400" />
                </div>
              </div>

              <div className="space-y-3 relative z-10">
                <p className="font-mono-tabular text-xs uppercase tracking-[0.26em] text-rose-400 font-semibold">
                  CRITICAL SYSTEM BREACH
                </p>

                {/* 3-Layer RGB Chromatic Aberration Glitch Headline */}
                <div className="relative inline-block max-w-full">
                  <h1 className="font-display font-black text-3xl sm:text-5xl md:text-6xl tracking-tight text-rose-500 cyber-glitch leading-[1.06]">
                    YOUR DEVICE HACKED!
                  </h1>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 font-display font-black text-3xl sm:text-5xl md:text-6xl tracking-tight text-cyan-400/80 cyber-glitch-layer-top leading-[1.06] select-none"
                  >
                    YOUR DEVICE HACKED!
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 font-display font-black text-3xl sm:text-5xl md:text-6xl tracking-tight text-red-300/80 cyber-glitch-layer-bottom leading-[1.06] select-none"
                  >
                    YOUR DEVICE HACKED!
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-black/85 border border-rose-500/40 p-4 font-mono-tabular text-xs sm:text-sm text-rose-200 space-y-1.5 text-left relative z-10">
                <p className="flex items-center gap-2 text-rose-400 font-semibold">
                  <Radio className="w-4 h-4 animate-pulse shrink-0" />
                  <span>{stage3FeedLine}</span>
                </p>
                <p className="text-zinc-300">
                  &gt; DECRYPTED VECTOR: {cipherDisplay}
                </p>
                <p className="text-rose-300/90 break-all">
                  &gt; STREAM BUFFER [0x7FFE8A40]: {liveHexDump}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1 relative z-10">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="min-h-[46px] px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-rose-900/50"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Replay Animation</span>
                </button>
                <button
                  type="button"
                  onClick={handleExitSimulation}
                  className="min-h-[46px] px-6 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-200 font-semibold text-sm transition-colors"
                >
                  EXIT SIMULATION
                </button>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Bottom Bar */}
      <footer className="relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-5 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-zinc-500">
        <span>ENCRYPTED TELEMETRY STREAM</span>
        <span>SESSION: {payload.id || simId}</span>
      </footer>
    </div>
  );
};
