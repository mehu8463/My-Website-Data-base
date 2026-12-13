import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AccessEventType, AccessLogRecord } from '../types/vault';

interface AdminLogsViewProps {
  logs: AccessLogRecord[];
  loading: boolean;
  onRefresh: () => void;
}

const EVENT_FILTERS: ('ALL' | AccessEventType)[] = [
  'ALL',
  'LINK_OPENED',
  'MEDIA_VIEWED',
  'VIDEO_PLAY_STARTED',
  'VIDEO_PROGRESS',
  'VIEW_DURATION',
  'AUTH_FAILED',
  'EXPIRED',
  'REVOKED',
  'AUTO_DELETED',
];

export const AdminLogsView: React.FC<AdminLogsViewProps> = ({
  logs,
  loading,
  onRefresh,
}) => {
  const [filter, setFilter] = useState<'ALL' | AccessEventType>('ALL');

  const filtered = useMemo(() => {
    if (filter === 'ALL') return logs;
    return logs.filter((l) => l.eventType === filter);
  }, [logs, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-50">Activity Logs</h1>
          <p className="text-sm text-zinc-400">
            Privacy-safe event audit distinguishing page opens, media loads, and approximate video playback. No personal visitor profiles are stored.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-100 inline-flex items-center gap-2 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Logs</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10">
        {EVENT_FILTERS.map((ev) => (
          <button
            key={ev}
            type="button"
            onClick={() => setFilter(ev)}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === ev ? 'bg-[#00ff88] text-black' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {ev}
          </button>
        ))}
      </div>

      <div className="cyber-surface rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-400">
            No activity log entries match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-zinc-400 text-xs">
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Link Ref</th>
                  <th className="py-3 px-4 font-medium">Event</th>
                  <th className="py-3 px-4 font-medium">Media / Details</th>
                  <th className="py-3 px-4 font-medium text-right">Session</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-mono-tabular text-xs text-zinc-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#22d3ee] whitespace-nowrap">
                      {log.tokenRef}
                    </td>
                    <td className="py-3 px-4 font-semibold text-zinc-100 whitespace-nowrap">
                      {log.eventType}
                    </td>
                    <td className="py-3 px-4 text-zinc-300">
                      <span>{log.note}</span>
                      {log.mediaLabel && (
                        <span className="block text-xs text-zinc-500 mt-0.5">
                          File: {log.mediaLabel}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-zinc-500 text-right whitespace-nowrap">
                      {log.sessionTag}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
