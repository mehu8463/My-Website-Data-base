import React from 'react';

export const WHATSAPP_URL = 'https://wa.me/19047471760';
export const WHATSAPP_NUMBER = '+1 904 747 1760';

export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.391c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5.016-4.375-5.172-4.578-.156-.203-1.234-1.641-1.234-3.125s.781-2.219 1.063-2.516c.281-.297.609-.375.813-.375.203 0 .406.016.578.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.016.547-.109.203-.156.344-.313.516-.156.172-.328.391-.469.531-.156.156-.313.328-.141.641.172.313.781 1.297 1.672 2.094 1.156 1.031 2.125 1.344 2.438 1.5.313.156.484.125.672-.078.188-.203.781-.906.984-1.219.203-.313.406-.266.688-.156.281.109 1.797.844 2.109 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
  </svg>
);

export const WhatsAppSupportButton: React.FC<{ variant?: 'compact' | 'card' }> = ({
  variant = 'card',
}) => {
  if (variant === 'compact') {
    return (
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#00ff88]/10 hover:bg-[#00ff88]/20 text-[#00ff88] border border-[#00ff88]/30 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
      >
        <WhatsAppIcon className="w-4 h-4 shrink-0" />
        <span>CONTACT US ON WHATSAPP</span>
      </a>
    );
  }

  return (
    <div className="cyber-surface rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-zinc-100">Direct Support & Removal Requests</p>
        <p className="text-xs sm:text-sm text-zinc-400">
          Need assistance or urgent media removal? Reach our support desk on WhatsApp at{' '}
          <span className="font-mono-tabular text-zinc-200">{WHATSAPP_NUMBER}</span>.
        </p>
      </div>
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-5 py-3 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
      >
        <WhatsAppIcon className="w-5 h-5 shrink-0" />
        <span>CONTACT US ON WHATSAPP</span>
      </a>
    </div>
  );
};
