import React from 'react';
import { X } from 'lucide-react';
import { WHATSAPP_NUMBER, WHATSAPP_URL, WhatsAppIcon } from './WhatsAppSupport';

export type LegalDocType = 'privacy' | 'terms' | 'contact' | null;

export const LegalModal: React.FC<{
  docType: LegalDocType;
  onClose: () => void;
}> = ({ docType, onClose }) => {
  if (!docType) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto cyber-surface rounded-t-3xl sm:rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <h2 className="text-lg font-bold text-zinc-100">
            {docType === 'privacy' && 'Privacy Policy'}
            {docType === 'terms' && 'Terms of Use'}
            {docType === 'contact' && 'Contact Us & Removal Requests'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {docType === 'privacy' && (
          <div className="space-y-3 text-sm text-zinc-300 leading-relaxed">
            <p>
              <strong className="text-zinc-100">Minimal Data Collection:</strong> ANONYMOUS X | TEMP MEDIA is designed for private, temporary media sharing. We do not profile recipients, track personal identities, or index shared media in search engines.
            </p>
            <p>
              <strong className="text-zinc-100">What Is Recorded:</strong> Sharing link telemetry records only anonymous access milestones (link opened, media loaded, playback start, approximate viewing duration, and approximate video progress) using ephemeral session identifiers.
            </p>
            <p>
              <strong className="text-zinc-100">Deletion & Retention Reality:</strong> Permanent deletion immediately unlinks the file from active vault storage and revokes all active access URLs. While active copies are removed from server storage, temporary infrastructure caches or backups maintained by third-party hosting providers may take additional time to cycle out and cannot be guaranteed to erase instantaneously across all layers.
            </p>
          </div>
        )}

        {docType === 'terms' && (
          <div className="space-y-3 text-sm text-zinc-300 leading-relaxed">
            <p>
              <strong className="text-zinc-100">Authorized Media Only:</strong> This platform may strictly be used for personally owned media or content shared with the explicit consent of all depicted individuals and rights holders.
            </p>
            <p>
              <strong className="text-zinc-100">Prohibited Use:</strong> Unauthorized distribution, non-consensual sharing, coercion, harassment, or unlawful content is strictly prohibited.
            </p>
            <p>
              <strong className="text-zinc-100">Viewing Restrictions Notice:</strong> Although download controls and context-menu restrictions are applied in the recipient viewer, no web application can completely prevent external cameras, operating-system screenshots, or screen recording. Share sensitive media only with trusted recipients.
            </p>
          </div>
        )}

        {docType === 'contact' && (
          <div className="space-y-4 text-sm text-zinc-300 leading-relaxed">
            <p>
              For technical support, privacy inquiries, or urgent media removal requests, contact the system operator directly via WhatsApp. Include the link reference code (e.g. <span className="font-mono-tabular text-zinc-100">AX-XXXXXX</span>) when requesting immediate takedown.
            </p>
            <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-3">
              <p className="text-xs text-zinc-400">Official WhatsApp Support Line</p>
              <p className="font-mono-tabular text-base text-zinc-100">{WHATSAPP_NUMBER}</p>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#00ff88] text-black font-semibold text-sm px-4 py-2.5 hover:bg-[#00e077] transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>CONTACT US ON WHATSAPP</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
