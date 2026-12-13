import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Power,
  ShieldAlert,
  Terminal,
  Trash2,
} from 'lucide-react';
import { adminApi } from '../lib/api';
import { copyTextReliable, getSimulationUrls } from '../lib/shareUrl';
import { SimulationLinkRecord, SimulationSummary } from '../types/vault';

interface AdminSimulationViewProps {
  simulations: SimulationLinkRecord[];
  summary: SimulationSummary;
  loading: boolean;
  onCreated: (sim: SimulationLinkRecord, summary: SimulationSummary) => void;
  onUpdated: (sim: SimulationLinkRecord, summary: SimulationSummary) => void;
  onDeleted: (simId: string, summary: SimulationSummary) => void;
  onPreviewSimulation: (simId: string) => void;
}

export const AdminSimulationView: React.FC<AdminSimulationViewProps> = ({
  simulations,
  summary,
  loading,
  onCreated,
  onUpdated,
  onDeleted,
  onPreviewSimulation,
}) => {
  const [labelInput, setLabelInput] = useState('');
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ENABLED' | 'DISABLED'>('ALL');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingSim, setDeletingSim] = useState<SimulationLinkRecord | null>(null);
  const [latestCreated, setLatestCreated] = useState<SimulationLinkRecord | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [publicReady, setPublicReady] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    adminApi
      .getShareHostStatus()
      .then((s) => {
        if (active) setPublicReady(Boolean(s.publicReady));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return simulations.filter((s) => {
      if (statusFilter === 'ENABLED' && !s.enabled) return false;
      if (statusFilter === 'DISABLED' && s.enabled) return false;
      if (q && !s.label.toLowerCase().includes(q) && !s.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [simulations, statusFilter, search]);

  const resolveBestUrl = (simId: string): string => {
    const urls = getSimulationUrls(simId);
    return urls.isDevOrigin && publicReady ? urls.publicUrl : urls.currentUrl;
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (creating) return;
    setCreating(true);
    setFeedback(null);
    try {
      const res = await adminApi.createSimulation({
        label: labelInput.trim() || undefined,
        enabled: true,
      });
      setLabelInput('');
      setLatestCreated(res.simulation);
      onCreated(res.simulation, res.summary);
      setFeedback({
        type: 'success',
        text: `Generated simulation link ${res.simulation.id}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate simulation link.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (simId: string) => {
    const url = resolveBestUrl(simId);
    const ok = await copyTextReliable(url);
    if (ok) {
      setCopiedId(simId);
      setTimeout(() => setCopiedId(null), 1800);
    } else {
      setFeedback({
        type: 'error',
        text: 'Automatic copy was blocked. Use Preview or select the link manually.',
      });
    }
  };

  const handleToggle = async (sim: SimulationLinkRecord) => {
    setBusyId(sim.id);
    setFeedback(null);
    try {
      const res = await adminApi.toggleSimulation(sim.id, !sim.enabled);
      onUpdated(res.simulation, res.summary);
      setFeedback({
        type: 'success',
        text: `Simulation ${sim.id} is now ${res.simulation.enabled ? 'enabled' : 'disabled'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update simulation status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deletingSim) return;
    setBusyId(deletingSim.id);
    setFeedback(null);
    try {
      const res = await adminApi.deleteSimulation(deletingSim.id);
      if (latestCreated?.id === deletingSim.id) {
        setLatestCreated(null);
      }
      onDeleted(deletingSim.id, res.summary);
      setFeedback({
        type: 'success',
        text: `Deleted simulation link ${deletingSim.id}.`,
      });
      setDeletingSim(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete simulation link.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const metrics = [
    { label: 'Total Generated Links', value: summary.totalGeneratedLinks, accent: 'text-zinc-100' },
    { label: 'Active Links', value: summary.activeLinks, accent: 'text-[#00ff88]' },
    { label: 'Disabled Links', value: summary.disabledLinks, accent: 'text-amber-400' },
    { label: 'Total Link Visits', value: summary.totalVisits, accent: 'text-rose-400' },
  ];

  const isDevHost =
    typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-50 flex items-center gap-2.5">
            <Terminal className="w-6 h-6 text-rose-500 shrink-0" />
            <span>HACKING SIMULATION</span>
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Generate shareable YOUR DEVICE HACKED visual cybersecurity awareness and prank links. Fictional effects only — zero real device access.
          </p>
          {isDevHost && (
            <p className={`text-xs mt-1.5 ${publicReady ? 'text-[#00ff88]' : 'text-amber-300'}`}>
              {publicReady
                ? 'Public simulation host is live — Copy Simulation Link uses your deployed public domain for Safari, WhatsApp, Messenger, Telegram, and SMS.'
                : 'Currently running on private dev host (ais-dev-). Publish your app once so generated /simulation/ links open publicly across Safari and messaging apps.'}
            </p>
          )}
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {metrics.map((m) => (
          <div key={m.label} className="cyber-surface ui-3d-card rounded-2xl p-4 sm:p-5 space-y-2">
            <p className="text-xs text-zinc-400 leading-snug">{m.label}</p>
            <p className={`text-2xl sm:text-3xl font-display font-bold font-mono-tabular ${m.accent}`}>
              {m.value}
            </p>
          </div>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-2 border ${
            feedback.type === 'success'
              ? 'bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* Generator Card */}
      <form onSubmit={handleGenerate} className="cyber-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-end">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="sim-label-input" className="block text-xs font-medium text-zinc-300">
              Simulation Link Name (Optional)
            </label>
            <input
              id="sim-label-input"
              type="text"
              maxLength={80}
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="e.g. Security Awareness Test or Prank Batch"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 ui-3d-btn-rose whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? 'Generating...' : 'Generate New Hacking Link'}</span>
          </button>
        </div>

        {latestCreated && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono-tabular font-semibold text-rose-300">
                New Link Ready · {latestCreated.id}
              </span>
              <span className="text-zinc-400">{latestCreated.label}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                readOnly
                value={resolveBestUrl(latestCreated.id)}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-h-[42px] px-3 rounded-lg bg-black/60 border border-white/10 font-mono-tabular text-xs text-zinc-100"
              />
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(latestCreated.id)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {copiedId === latestCreated.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedId === latestCreated.id ? 'Copied' : 'Copy Simulation Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewSimulation(latestCreated.id)}
                  className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-100 font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ExternalLink className="w-4 h-4 text-rose-400" />
                  <span>Preview</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10 w-fit">
          {(['ALL', 'ENABLED', 'DISABLED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                statusFilter === tab
                  ? 'bg-rose-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Simulation ID or label..."
          className="w-full sm:w-72 min-h-[42px] px-3.5 rounded-xl bg-black/50 border border-white/10 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
        />
      </div>

      {/* Simulation Links List */}
      {loading && simulations.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-32 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="cyber-surface rounded-2xl p-10 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-rose-400 mx-auto" />
          <p className="text-base font-medium text-zinc-200">
            {simulations.length === 0
              ? 'No cybersecurity simulation links generated yet'
              : 'No simulation links match your filter'}
          </p>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Create a unique shareable link to run the full-screen YOUR DEVICE HACKED visual simulation and track visits.
          </p>
          {simulations.length === 0 && (
            <button
              type="button"
              onClick={() => handleGenerate()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Generate First Simulation Link</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((sim) => {
            const isBusy = busyId === sim.id;
            const shareUrl = resolveBestUrl(sim.id);

            return (
              <div key={sim.id} className="cyber-surface rounded-2xl p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="font-mono-tabular font-bold text-sm text-rose-400">
                        {sim.id}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          sim.enabled ? 'text-[#00ff88]' : 'text-amber-400'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{sim.enabled ? 'Enabled' : 'Disabled'}</span>
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="font-mono-tabular text-zinc-300 inline-flex items-center gap-1">
                        <Activity className="w-3.5 h-3.5 text-rose-400" />
                        <span>{sim.visitCount} visit{sim.visitCount === 1 ? '' : 's'}</span>
                      </span>
                    </div>

                    <p className="text-base font-semibold text-zinc-100 truncate">{sim.label}</p>
                    <p className="text-xs font-mono-tabular text-zinc-400 truncate" title={shareUrl}>
                      {shareUrl}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(sim.id)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedId === sim.id ? (
                        <Check className="w-3.5 h-3.5 text-[#00ff88]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === sim.id ? 'Copied' : 'Copy Simulation Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPreviewSimulation(sim.id)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-rose-400" />
                      <span>Preview Simulation</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggle(sim)}
                      className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        sim.enabled
                          ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300'
                          : 'bg-[#00ff88]/15 hover:bg-[#00ff88]/25 border-[#00ff88]/30 text-[#00ff88]'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{sim.enabled ? 'Disable' : 'Enable'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeletingSim(sim)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {/* Tabular Visit Statistics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/5 text-xs">
                  <div>
                    <p className="text-zinc-500">Simulation ID</p>
                    <p className="font-mono-tabular text-zinc-200 mt-0.5 truncate">{sim.id}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Total Visits</p>
                    <p className="font-mono-tabular text-rose-400 font-semibold mt-0.5">
                      {sim.visitCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Created</p>
                    <p className="font-mono-tabular text-zinc-300 mt-0.5 truncate">
                      {new Date(sim.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Last Visited</p>
                    <p className="font-mono-tabular text-zinc-300 mt-0.5 truncate">
                      {sim.lastVisitedAt
                        ? new Date(sim.lastVisitedAt).toLocaleString()
                        : 'Never visited'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingSim && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full cyber-surface rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-display font-bold text-rose-400">
              Delete Simulation Link
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Permanently delete simulation <span className="font-mono-tabular text-zinc-100">{deletingSim.id}</span> ({deletingSim.label})? Visitors opening this URL will immediately see an unavailable notice.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={busyId === deletingSim.id}
                onClick={() => setDeletingSim(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deletingSim.id}
                onClick={confirmDelete}
                className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold"
              >
                {busyId === deletingSim.id ? 'Deleting...' : 'Delete Link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
