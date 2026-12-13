import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface QrCodeCardProps {
  value: string;
  label?: string;
  size?: number;
  downloadName?: string;
  compact?: boolean;
}

export const QrCodeCard: React.FC<QrCodeCardProps> = ({
  value,
  label = 'Scan on iPhone, Android, or Chrome',
  size = 164,
  downloadName = 'anonymous-x-qr.png',
  compact = false,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [err, setErr] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      width: Math.max(size * 2, 320),
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#05080c',
        light: '#f8fafc',
      },
    })
      .then((url) => {
        if (mounted) {
          setDataUrl(url);
          setErr(false);
        }
      })
      .catch(() => {
        if (mounted) setErr(true);
      });
    return () => {
      mounted = false;
    };
  }, [value, size]);

  if (!value || err) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className={`rounded-xl bg-black/50 border border-white/10 ${
        compact ? 'p-3 flex items-center gap-3.5' : 'p-4 flex flex-col sm:flex-row items-center gap-4'
      }`}
    >
      <div
        className="rounded-lg bg-white p-1.5 shrink-0 shadow"
        style={{ width: size, height: size }}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt="QR code for temporary media link"
            className="w-full h-full object-contain block"
          />
        ) : (
          <div className="w-full h-full bg-zinc-200 animate-pulse rounded" />
        )}
      </div>

      <div className="space-y-2 text-center sm:text-left min-w-0 flex-1">
        <p className="text-xs font-semibold text-zinc-100">{label}</p>
        <p className="text-[11px] font-mono-tabular text-zinc-400 break-all line-clamp-2">
          {value}
        </p>
        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5 text-[#00ff88]" />
          <span>Download QR PNG</span>
        </button>
      </div>
    </div>
  );
};
