import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Film,
  Image as ImageIcon,
  Maximize2,
  Search,
  Share2,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../lib/api';
import { MediaRecord } from '../types/vault';

interface AdminMediaLibraryViewProps {
  media: MediaRecord[];
  loading: boolean;
  onShareSelected: (items: MediaRecord[]) => void;
  onDeletedConfirmed: (deletedIds: string[]) => void;
  onGoToUpload: () => void;
}

const AuthenticatedThumbnail: React.FC<{
  item: MediaRecord;
  streamUrl?: string;
  failed?: boolean;
  onMediaLoad: (mediaId: string) => void;
  onMediaError: (mediaId: string) => void;
}> = ({ item, streamUrl, failed, onMediaLoad, onMediaError }) => {
  if (!streamUrl || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-black/60 text-zinc-500">
        {item.mediaType === 'video' ? <Film className="w-7 h-7" /> : <ImageIcon className="w-7 h-7" />}
      </div>
    );
  }
  if (item.mediaType === 'image') {
    return (
      <img
        src={streamUrl}
        alt={item.fileName}
        loading="lazy"
        onLoad={() => onMediaLoad(item.id)}
        onError={() => onMediaError(item.id)}
        className="w-full h-full object-cover"
      />
    );
  }
  return (
    <video
      src={streamUrl}
      muted
      playsInline
      preload="metadata"
      onLoadedData={() => onMediaLoad(item.id)}
      onError={() => onMediaError(item.id)}
      className="w-full h-full object-cover"
    />
  );
};

export const AdminMediaLibraryView: React.FC<AdminMediaLibraryViewProps> = ({
  media,
  loading,
  onShareSelected,
  onDeletedConfirmed,
  onGoToUpload,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'shared' | 'private'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [ticketUrls, setTicketUrls] = useState<Record<string, string>>({});
  const ticketUrlsRef = useRef<Record<string, string>>({});
  const [failedPreviewIds, setFailedPreviewIds] = useState<Set<string>>(new Set());
  const retriedTicketIdsRef = useRef<Set<string>>(new Set());
  const [previewItem, setPreviewItem] = useState<MediaRecord | null>(null);
  const [deletingIds, setDeletingIds] = useState<string[] | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    ticketUrlsRef.current = ticketUrls;
  }, [ticketUrls]);

  useEffect(() => {
    if (previewItem && !media.some((m) => m.id === previewItem.id)) {
      setPreviewItem(null);
    }
  }, [media, previewItem]);

  useEffect(() => {
    let active = true;
    const mediaIdSet = new Set(media.map((m) => m.id));
    setTicketUrls((prev) => {
      const hasStale = Object.keys(prev).some((id) => !mediaIdSet.has(id));
      if (!hasStale) return prev;
      const next: Record<string, string> = {};
      for (const [id, url] of Object.entries(prev)) {
        if (mediaIdSet.has(id)) next[id] = url;
      }
      return next;
    });

    const missing = media.filter((m) => !ticketUrlsRef.current[m.id]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (m) => {
        try {
          const res = await adminApi.getMediaTicket(m.id);
          return [m.id, res.streamUrl] as const;
        } catch {
          return null;
        }
      })
    ).then((pairs) => {
      if (!active) return;
      const updates: Record<string, string> = {};
      for (const p of pairs) {
        if (p) updates[p[0]] = p[1];
      }
      if (Object.keys(updates).length > 0) {
        setTicketUrls((prev) => ({ ...prev, ...updates }));
        setFailedPreviewIds((prev) => {
          const next = new Set(prev);
          Object.keys(updates).forEach((id) => next.delete(id));
          return next;
        });
      }
    });

    return () => {
      active = false;
    };
  }, [media]);

  const handleMediaPreviewLoaded = useCallback((mediaId: string) => {
    retriedTicketIdsRef.current.delete(mediaId);
    setFailedPreviewIds((prev) => {
      if (!prev.has(mediaId)) return prev;
      const next = new Set(prev);
      next.delete(mediaId);
      return next;
    });
  }, []);

  const handleMediaPreviewError = useCallback(async (mediaId: string) => {
    if (retriedTicketIdsRef.current.has(mediaId)) {
      setFailedPreviewIds((prev) => {
        const next = new Set(prev);
        next.add(mediaId);
        return next;
      });
      return;
    }
    retriedTicketIdsRef.current.add(mediaId);
    try {
      const res = await adminApi.getMediaTicket(mediaId);
      setTicketUrls((prev) => ({ ...prev, [mediaId]: res.streamUrl }));
      setFailedPreviewIds((prev) => {
        const next = new Set(prev);
        next.delete(mediaId);
        return next;
      });
    } catch {
      setFailedPreviewIds((prev) => {
        const next = new Set(prev);
        next.add(mediaId);
        return next;
      });
    }
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (q && !m.fileName.toLowerCase().includes(q)) return false;
      if (typeFilter !== 'all' && m.mediaType !== typeFilter) return false;
      if (statusFilter === 'shared' && m.sharingStatus !== 'shared') return false;
      if (statusFilter === 'private' && m.sharingStatus === 'shared') return false;
      return true;
    });
  }, [media, search, typeFilter, statusFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((m) => selectedIds.has(m.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((m) => m.id)));
    }
  };

  const selectedMedia = media.filter((m) => selectedIds.has(m.id));

  const confirmPermanentDelete = async () => {
    if (!deletingIds || deletingIds.length === 0) return;
    setDeleteBusy(true);
    setFeedback(null);
    try {
      const result =
        deletingIds.length === 1
          ? await adminApi.deleteMedia(deletingIds[0])
          : await adminApi.bulkDeleteMedia(deletingIds);

      setSelectedIds((prev) => {
        const next = new Set(prev);
        result.deletedIds.forEach((id) => next.delete(id));
        return next;
      });
      onDeletedConfirmed(result.deletedIds);
      setFeedback(
        `Confirmed permanent deletion of ${result.deletedIds.length} media file(s). Associated sharing links have been invalidated.`
      );
      setDeletingIds(null);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Permanent deletion failed.');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-50">My Media</h1>
          <p className="text-sm text-zinc-400">
            Private administrator gallery. Files stay unindexed until you issue a temporary link.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToUpload}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-semibold text-sm whitespace-nowrap shrink-0"
        >
          Upload More Media
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 px-4 py-3 text-sm text-[#00ff88] flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filter & Bulk Actions Bar */}
      <div className="cyber-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by file name..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-black/50 border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="flex items-center p-1 rounded-xl bg-black/50 border border-white/10">
              {(['all', 'image', 'video'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    typeFilter === t ? 'bg-[#00ff88] text-black' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {t === 'all' ? 'All Types' : `${t}s`}
                </button>
              ))}
            </div>

            <div className="flex items-center p-1 rounded-xl bg-black/50 border border-white/10">
              {(['all', 'shared', 'private'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    statusFilter === s ? 'bg-[#22d3ee] text-black' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {s === 'all' ? 'All Status' : s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
          <button
            type="button"
            onClick={toggleSelectAll}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 inline-flex items-center gap-2"
          >
            {allFilteredSelected ? (
              <CheckSquare className="w-4 h-4 text-[#00ff88]" />
            ) : (
              <Square className="w-4 h-4 text-zinc-400" />
            )}
            <span>{allFilteredSelected ? 'Deselect All' : `Select All (${filtered.length})`}</span>
          </button>

          {selectedMedia.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-400 font-mono-tabular">
                {selectedMedia.length} selected
              </span>
              <button
                type="button"
                onClick={() => onShareSelected(selectedMedia)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Selected</span>
              </button>
              <button
                type="button"
                onClick={() => setDeletingIds(selectedMedia.map((m) => m.id))}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Permanently Delete</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Media Grid */}
      {loading && media.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-56 rounded-2xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="cyber-surface rounded-2xl p-12 text-center space-y-3">
          <p className="text-base font-medium text-zinc-200">No media items match your filter</p>
          <p className="text-sm text-zinc-400">
            Upload private images or videos or clear your search filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const streamUrl = ticketUrls[item.id];
            return (
              <div
                key={item.id}
                className={`cyber-surface rounded-2xl overflow-hidden flex flex-col transition-colors ${
                  isSelected ? 'border-[#00ff88]' : ''
                }`}
              >
                <div className="relative aspect-video bg-black group">
                  <AuthenticatedThumbnail
                    item={item}
                    streamUrl={streamUrl}
                    failed={failedPreviewIds.has(item.id)}
                    onMediaLoad={handleMediaPreviewLoaded}
                    onMediaError={handleMediaPreviewError}
                  />
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    aria-label={`Select ${item.fileName}`}
                    className="absolute top-2.5 left-2.5 min-h-[40px] min-w-[40px] rounded-xl bg-black/75 border border-white/15 flex items-center justify-center text-zinc-100"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-5 h-5 text-[#00ff88]" />
                    ) : (
                      <Square className="w-5 h-5 text-zinc-300" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    aria-label={`Preview ${item.fileName}`}
                    className="absolute top-2.5 right-2.5 min-h-[40px] min-w-[40px] rounded-xl bg-black/75 border border-white/15 flex items-center justify-center text-zinc-100 hover:text-[#00ff88]"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-zinc-100 truncate" title={item.fileName}>
                      {item.fileName}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                      <span className="uppercase font-mono-tabular">{item.mediaType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.sharingStatus === 'shared'
                            ? 'text-[#00ff88]'
                            : item.sharingStatus === 'expired'
                              ? 'text-amber-400'
                              : 'text-zinc-400'
                        }
                      >
                        {item.sharingStatus === 'shared'
                          ? `Shared (${item.activeLinkCount || 1} active)`
                          : item.sharingStatus === 'expired'
                            ? 'Expired'
                            : item.sharingStatus === 'revoked'
                              ? 'Revoked'
                              : 'Private'}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono-tabular text-zinc-500">
                      Uploaded {new Date(item.uploadedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onShareSelected([item])}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-100 inline-flex items-center justify-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#00ff88]" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingIds([item.id])}
                      aria-label={`Permanently delete ${item.fileName}`}
                      className="min-h-[42px] px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-100 truncate">{previewItem.fileName}</p>
              <p className="text-xs text-zinc-400">
                {previewItem.mimeType} · Uploaded {new Date(previewItem.uploadedAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 text-zinc-100 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center overflow-hidden py-4">
            {ticketUrls[previewItem.id] && !failedPreviewIds.has(previewItem.id) ? (
              previewItem.mediaType === 'image' ? (
                <img
                  src={ticketUrls[previewItem.id]}
                  alt={previewItem.fileName}
                  onLoad={() => handleMediaPreviewLoaded(previewItem.id)}
                  onError={() => handleMediaPreviewError(previewItem.id)}
                  className="max-w-full max-h-full object-contain rounded-xl"
                />
              ) : (
                <video
                  src={ticketUrls[previewItem.id]}
                  controls
                  playsInline
                  autoPlay
                  onLoadedData={() => handleMediaPreviewLoaded(previewItem.id)}
                  onError={() => handleMediaPreviewError(previewItem.id)}
                  className="max-w-full max-h-full rounded-xl"
                />
              )
            ) : failedPreviewIds.has(previewItem.id) ? (
              <p className="text-sm text-rose-300">Unable to load media preview. Try refreshing your session.</p>
            ) : (
              <p className="text-sm text-zinc-400">Loading private preview...</p>
            )}
          </div>
        </div>
      )}

      {/* Permanent Deletion Confirmation Modal */}
      {deletingIds && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full cyber-surface rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-display font-bold text-rose-400">
              Confirm Permanent Media Deletion
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              This will permanently delete {deletingIds.length} media file{deletingIds.length === 1 ? '' : 's'} from private server storage, revoke all associated sharing links, and invalidate active viewer sessions. This action cannot be undone.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingIds(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={confirmPermanentDelete}
                className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold"
              >
                {deleteBusy ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
