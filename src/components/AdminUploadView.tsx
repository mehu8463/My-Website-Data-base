import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  RotateCw,
  Upload,
  X,
} from 'lucide-react';
import { uploadSingleFileWithProgress } from '../lib/api';
import { MediaRecord } from '../types/vault';

interface QueueItem {
  id: string;
  file: File;
  previewUrl: string;
  mediaType: 'image' | 'video';
  status: 'queued' | 'uploading' | 'done' | 'error' | 'cancelled';
  progress: number;
  error?: string;
}

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.mov', '.webm'];
const ALLOWED_MIME_MEDIA: Record<string, 'image' | 'video'> = {
  'image/jpeg': 'image',
  'image/jpg': 'image',
  'image/pjpeg': 'image',
  'image/png': 'image',
  'image/x-png': 'image',
  'image/webp': 'image',
  'video/mp4': 'video',
  'application/mp4': 'video',
  'video/quicktime': 'video',
  'video/webm': 'video',
  'audio/webm': 'video',
};
const MAX_BYTES = 200 * 1024 * 1024;

function validateClientFile(file: File): { valid: boolean; mediaType: 'image' | 'video'; error?: string } {
  const name = file.name.toLowerCase();
  const ext = ALLOWED_EXTENSIONS.find((e) => name.endsWith(e));
  const mime = (file.type || '').split(';')[0].trim().toLowerCase();
  const mimeMediaType = ALLOWED_MIME_MEDIA[mime];

  if (!ext && !mimeMediaType) {
    return {
      valid: false,
      mediaType: 'image',
      error: 'Unsupported format. Allowed: JPG, JPEG, PNG, WEBP, MP4, MOV, WEBM.',
    };
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return {
      valid: false,
      mediaType: 'image',
      error: 'File size must be between 1 byte and 200 MB.',
    };
  }
  const isVideo = ext ? ext === '.mp4' || ext === '.mov' || ext === '.webm' : mimeMediaType === 'video';
  return { valid: true, mediaType: isVideo ? 'video' : 'image' };
}

export const AdminUploadView: React.FC<{
  onUploadComplete: (items: MediaRecord[]) => void;
  onGoToLibrary: () => void;
}> = ({ onUploadComplete, onGoToLibrary }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortMapRef = useRef<Map<string, () => void>>(new Map());
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const batchCancelledRef = useRef(false);

  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const addFiles = (fileList: FileList | File[]) => {
    setBanner(null);
    const files = Array.from(fileList);
    if (!files.length) return;

    const next: QueueItem[] = files.map((file) => {
      const check = validateClientFile(file);
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      return {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl,
        mediaType: check.mediaType,
        status: check.valid ? 'queued' : 'error',
        progress: 0,
        error: check.error,
      };
    });

    setQueue((prev) => [...prev, ...next]);
  };

  const removeQueueItem = (id: string) => {
    abortMapRef.current.get(id)?.();
    abortMapRef.current.delete(id);
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((q) => q.id !== id);
    });
  };

  const uploadSingleItem = async (item: QueueItem): Promise<MediaRecord | null> => {
    setQueue((prev) =>
      prev.map((q) =>
        q.id === item.id ? { ...q, status: 'uploading', progress: 0, error: undefined } : q
      )
    );
    try {
      const uploaded = await uploadSingleFileWithProgress(
        item.file,
        (pct) => {
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q))
          );
        },
        (abortFn) => {
          abortMapRef.current.set(item.id, abortFn);
        }
      );
      abortMapRef.current.delete(item.id);
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'done', progress: 100 } : q))
      );
      return uploaded;
    } catch (err) {
      abortMapRef.current.delete(item.id);
      const message = err instanceof Error ? err.message : 'Upload failed.';
      const wasCancelled = message.toLowerCase().includes('cancelled');
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? {
                ...q,
                status: wasCancelled ? 'cancelled' : 'error',
                error: message,
              }
            : q
        )
      );
      return null;
    }
  };

  const handleStartBatch = async () => {
    const targets = queue.filter((q) => q.status === 'queued' || q.status === 'error' || q.status === 'cancelled');
    if (targets.length === 0) return;

    batchCancelledRef.current = false;
    setIsUploading(true);
    setBanner(null);

    const successes: MediaRecord[] = [];
    for (const item of targets) {
      if (batchCancelledRef.current) break;
      const result = await uploadSingleItem(item);
      if (result) successes.push(result);
    }

    setIsUploading(false);
    if (successes.length > 0) {
      onUploadComplete(successes);
      setBanner({
        type: 'success',
        text: `${successes.length} file${successes.length === 1 ? '' : 's'} uploaded securely to private vault.`,
      });
    } else if (!batchCancelledRef.current) {
      setBanner({
        type: 'error',
        text: 'All files in this batch failed validation or upload. Review item errors and retry.',
      });
    }
  };

  const handleCancelBatch = () => {
    batchCancelledRef.current = true;
    abortMapRef.current.forEach((abortFn) => abortFn());
    abortMapRef.current.clear();
    setIsUploading(false);
    setBanner({ type: 'error', text: 'Active upload batch cancelled.' });
  };

  const handleRetryOne = async (item: QueueItem) => {
    if (isUploading) return;
    const check = validateClientFile(item.file);
    if (!check.valid) {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'error', error: check.error } : q))
      );
      return;
    }
    setBanner(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadSingleItem(item);
      if (uploaded) {
        onUploadComplete([uploaded]);
        setBanner({ type: 'success', text: `Uploaded ${uploaded.fileName}.` });
      }
    } finally {
      setIsUploading(false);
    }
  };

  const validQueuedCount = queue.filter((q) => q.status === 'queued' || q.status === 'cancelled').length;
  const totalBatchProgress =
    queue.length > 0
      ? Math.round(queue.reduce((acc, q) => acc + (q.status === 'done' ? 100 : q.progress), 0) / queue.length)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-zinc-50">Upload Media</h1>
          <p className="text-sm text-zinc-400">
            Upload single or mixed batches of private images and videos (JPG, PNG, WEBP, MP4, MOV, WEBM).
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToLibrary}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200 whitespace-nowrap shrink-0"
        >
          Open My Media
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-xl p-4 flex items-start gap-3 text-sm border ${
            banner.type === 'success'
              ? 'bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Dropzone & Mobile Picker */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
        }}
        className={`cyber-surface rounded-2xl p-6 sm:p-10 text-center transition-colors border-2 border-dashed ${
          dragActive ? 'border-[#00ff88] bg-[#00ff88]/5' : 'border-white/15'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,.mp4,.mov,.webm,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="max-w-md mx-auto space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#00ff88]/10 border border-[#00ff88]/30 flex items-center justify-center mx-auto">
            <Upload className="w-6 h-6 text-[#00ff88]" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-zinc-100">
              Select or Drop Images & Videos
            </p>
            <p className="text-xs sm:text-sm text-zinc-400">
              Supports Android gallery multi-select and mixed image/video batches up to 200 MB per file.
            </p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" />
            <span>Choose Files from Device</span>
          </button>
        </div>
      </div>

      {/* Batch Controls & Queue */}
      {queue.length > 0 && (
        <div className="cyber-surface rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-100">
                Upload Batch ({queue.length} file{queue.length === 1 ? '' : 's'})
              </p>
              <p className="text-xs text-zinc-400 font-mono-tabular">
                Batch progress: {totalBatchProgress}%
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isUploading ? (
                <button
                  type="button"
                  onClick={handleCancelBatch}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-sm font-semibold"
                >
                  Cancel Batch
                </button>
              ) : (
                <button
                  type="button"
                  disabled={validQueuedCount === 0}
                  onClick={handleStartBatch}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-40 text-black text-sm font-bold"
                >
                  Upload All Valid ({validQueuedCount})
                </button>
              )}
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  queue.forEach((q) => {
                    URL.revokeObjectURL(q.previewUrl);
                    objectUrlsRef.current.delete(q.previewUrl);
                  });
                  setQueue([]);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-zinc-300 text-sm"
              >
                Clear List
              </button>
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#00ff88] transition-all duration-150"
              style={{ width: `${totalBatchProgress}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {queue.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-black/40 border border-white/10 overflow-hidden flex flex-col"
              >
                <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
                  {item.mediaType === 'image' ? (
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <video
                      src={item.previewUrl}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeQueueItem(item.id)}
                    aria-label="Remove or cancel item"
                    className="absolute top-2 right-2 min-h-[36px] min-w-[36px] rounded-lg bg-black/75 text-zinc-200 hover:text-white flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                      {item.mediaType === 'video' ? (
                        <Film className="w-3.5 h-3.5 text-[#22d3ee]" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-[#00ff88]" />
                      )}
                      <span className="truncate text-zinc-100 font-medium">{item.file.name}</span>
                    </div>
                    <p className="text-[11px] font-mono-tabular text-zinc-500 mt-0.5">
                      {(item.file.size / (1024 * 1024)).toFixed(2)} MB · {item.status.toUpperCase()}
                    </p>
                  </div>

                  {item.status === 'uploading' && (
                    <div className="space-y-1">
                      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#22d3ee]"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono-tabular text-[#22d3ee]">{item.progress}%</p>
                    </div>
                  )}

                  {item.error && (
                    <div className="space-y-2">
                      <p className="text-xs text-rose-400">{item.error}</p>
                      {(item.status === 'error' || item.status === 'cancelled') && (
                        <button
                          type="button"
                          onClick={() => handleRetryOne(item)}
                          className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-100"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Retry Upload</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
