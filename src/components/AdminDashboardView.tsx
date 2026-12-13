import React from 'react';
import {
  Activity,
  Clock,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Link2,
  Mail,
  Upload,
} from 'lucide-react';
import { DashboardSummary, MediaRecord } from '../types/vault';

interface AdminDashboardViewProps {
  summary: DashboardSummary | null;
  primaryEmail?: string;
  loading: boolean;
  onNavigate: (tab: 'email' | 'upload' | 'media' | 'links' | 'logs' | 'settings') => void;
  onQuickShare: (media: MediaRecord) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  summary,
  primaryEmail,
  loading,
  onNavigate,
  onQuickShare,
}) => {
  if (loading && !summary) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-2xl bg-white/5" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-white/5" />
      </div>
    );
  }

  const recentMedia = Array.isArray(summary?.recentMedia) ? summary.recentMedia : [];
  const recentActivity = Array.isArray(summary?.recentActivity) ? summary.recentActivity : [];

  const metrics = [
    { label: 'Total Uploaded Media', value: summary?.totalUploadedMedia ?? 0, accent: 'text-zinc-100' },
    { label: 'Active Sharing Links', value: summary?.activeSharingLinks ?? 0, accent: 'text-[#00ff88]' },
    { label: 'Opened Links', value: summary?.openedLinks ?? 0, accent: 'text-[#22d3ee]' },
    { label: 'Not Opened Links', value: summary?.notOpenedLinks ?? 0, accent: 'text-zinc-300' },
    { label: 'Expired Links', value: summary?.expiredLinks ?? 0, accent: 'text-amber-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-50">Dashboard</h1>
          <p className="text-sm text-zinc-400">
            Temporary media vault overview, ANONYMOUS X email dispatch, and recent sharing activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('email')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#22d3ee]/15 hover:bg-[#22d3ee]/25 border border-[#22d3ee]/35 text-[#22d3ee] font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Mail className="w-4 h-4" />
            <span>Send Email</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Media</span>
          </button>
        </div>
      </div>

      {/* Primary Email & ANONYMOUS X Email Studio Quick Bar */}
      <div className="cyber-surface rounded-2xl p-4 sm:p-5 border border-[#22d3ee]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#22d3ee]/15 border border-[#22d3ee]/30 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-[#22d3ee]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#00ff88]">
              ANONYMOUS X Email Studio · Admin Only
            </p>
            <p className="text-xs sm:text-sm text-zinc-300 truncate">
              Primary Admin Email:{' '}
              <strong className="font-mono-tabular text-zinc-100">
                {primaryEmail || 'Loading...'}
              </strong>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 whitespace-nowrap"
          >
            Change Primary Email
          </button>
          <button
            type="button"
            onClick={() => onNavigate('email')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Open Email Studio</span>
          </button>
        </div>
      </div>

      {/* 5 Requested Operational Metrics (No permanent storage usage charts or albums) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {metrics.map((m) => (
          <div key={m.label} className="cyber-surface rounded-2xl p-4 sm:p-5 space-y-2">
            <p className="text-xs text-zinc-400 leading-snug">{m.label}</p>
            <p className={`text-2xl sm:text-3xl font-display font-bold font-mono-tabular ${m.accent}`}>
              {m.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recently Uploaded Media */}
        <div className="lg:col-span-6 cyber-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">Recently Uploaded Media</h2>
            <button
              type="button"
              onClick={() => onNavigate('media')}
              className="text-xs font-medium text-[#22d3ee] hover:underline py-1"
            >
              Open Library
            </button>
          </div>

          {recentMedia.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-zinc-400">No temporary media uploaded yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200"
              >
                Upload First Media Batch
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {recentMedia.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center shrink-0">
                      {item.mediaType === 'video' ? (
                        <Film className="w-4 h-4 text-[#22d3ee]" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-[#00ff88]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-100 truncate">{item.fileName}</p>
                      <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                        <span className="uppercase">{item.mediaType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(item.uploadedAt).toLocaleString()}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickShare(item)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#00ff88]" />
                    <span>Share</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Access Activity */}
        <div className="lg:col-span-6 cyber-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">Recent Access Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('logs')}
              className="text-xs font-medium text-[#22d3ee] hover:underline py-1"
            >
              View All Logs
            </button>
          </div>

          {recentActivity.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Activity className="w-6 h-6 text-zinc-500 mx-auto" />
              <p className="text-sm text-zinc-400">No link access events recorded yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {recentActivity.map((log) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono-tabular font-semibold text-[#22d3ee]">
                        {log.tokenRef}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="font-medium text-zinc-200">{log.eventType}</span>
                    </div>
                    <p className="text-xs text-zinc-400 truncate">{log.note || log.mediaLabel}</p>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-zinc-500 shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Links Summary Footer Strip */}
      <div className="cyber-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#00ff88]" />
            Opened: <strong className="text-zinc-200 font-mono-tabular">{summary?.openedLinks ?? 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
            Not Opened: <strong className="text-zinc-200 font-mono-tabular">{summary?.notOpenedLinks ?? 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Revoked: <strong className="text-zinc-200 font-mono-tabular">{summary?.revokedLinks ?? 0}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('links')}
          className="text-[#00ff88] font-medium hover:underline"
        >
          Manage Sharing Links
        </button>
      </div>
    </div>
  );
};
