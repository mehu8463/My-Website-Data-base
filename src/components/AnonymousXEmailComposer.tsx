import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  LogOut,
  Mail,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import signatureGifUrl from '../assets/images/anonymous_x_signature.gif';
import { auth, AUTHORIZED_ADMIN_EMAIL } from '../lib/firebase';
import {
  clearCachedGmailToken,
  connectGmailAccount,
  disconnectGmailAccount,
  getCachedGmailEmail,
  getGmailAccessToken,
  subscribeGmailAuthState,
  type GmailConnectionState,
} from '../lib/gmailAuth';
import type { UiLang } from './AiToolsHub';
import { WHATSAPP_NUMBER, WHATSAPP_URL, WhatsAppIcon } from './WhatsAppSupport';

interface AnonymousXEmailComposerProps {
  lang: UiLang;
  primaryEmail?: string;
  authorizedEmails?: string[];
  onSetPrimaryEmail?: (email: string) => Promise<void>;
  onOpenSettings?: () => void;
}

interface SentMailRecord {
  id: string;
  to: string[];
  fromEmail?: string | null;
  labelIds?: string[];
  deliveryMode?: DeliveryMode;
  subject: string;
  sentAt: string;
}

type BotTone = 'cyber_team' | 'security_alert' | 'executive';
type BotLang = 'en' | 'bn' | 'bilingual';
type DeliveryMode = 'cyber_rich' | 'inbox_direct';

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const AnonymousXEmailComposer: React.FC<AnonymousXEmailComposerProps> = ({
  lang,
  primaryEmail,
  onSetPrimaryEmail,
  onOpenSettings,
}) => {
  const bn = lang === 'bn';

  const [conn, setConn] = useState<GmailConnectionState>({
    connected: Boolean(getGmailAccessToken()),
    email: getCachedGmailEmail() || auth.currentUser?.email || null,
    displayName: auth.currentUser?.displayName || null,
  });
  const [connecting, setConnecting] = useState(false);
  const [promotingPrimary, setPromotingPrimary] = useState(false);

  // Dedicated Email Writer Bot state
  const [botTopic, setBotTopic] = useState('');
  const [botRecipientName, setBotRecipientName] = useState('');
  const [botTone, setBotTone] = useState<BotTone>('cyber_team');
  const [botLang, setBotLang] = useState<BotLang>(bn ? 'bn' : 'en');
  const [botGenerating, setBotGenerating] = useState(false);
  const [botErrorMsg, setBotErrorMsg] = useState<string | null>(null);

  // Composer fields
  const [toInput, setToInput] = useState('');
  const [senderName, setSenderName] = useState('ANONYMOUS X');
  const [classificationTag, setClassificationTag] = useState('Official Notice');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('inbox_direct');
  const [includeSignature, setIncludeSignature] = useState(true);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<SentMailRecord | null>(null);
  const [sentHistory, setSentHistory] = useState<SentMailRecord[]>([]);

  useEffect(() => {
    return subscribeGmailAuthState((next) => {
      setConn(next);
    });
  }, []);

  useEffect(() => {
    setBotLang(bn ? 'bn' : 'en');
  }, [bn]);

  const parsedRecipients = toInput
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const connectedIsPrimary =
    Boolean(conn.email && primaryEmail) &&
    conn.email!.toLowerCase() === primaryEmail!.toLowerCase();

  const handleConnectGoogle = async (hintEmail?: string, forceConsent = false) => {
    setConnecting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await connectGmailAccount(hintEmail, forceConsent);
      setConn({
        connected: true,
        email: res.email,
        displayName: res.displayName,
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bn
            ? 'গুগল অ্যাকাউন্ট সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
            : 'Failed to connect Gmail account. Please try again.'
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    await disconnectGmailAccount().catch(() => {});
    setConn({ connected: false, email: null, displayName: null });
  };

  const handleMakeConnectedPrimary = async () => {
    if (!conn.email || !onSetPrimaryEmail) return;
    setPromotingPrimary(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await onSetPrimaryEmail(conn.email);
      setInfoMsg(
        bn
          ? `${conn.email} এখন আপনার প্রাইমারি ইমেইল হিসেবে সেট করা হয়েছে!`
          : `${conn.email} is now set as your Primary Email!`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update Primary Email.');
    } finally {
      setPromotingPrimary(false);
    }
  };

  const handleRunEmailBot = async (e?: React.FormEvent, topicOverride?: string) => {
    if (e) e.preventDefault();
    const topic = (topicOverride ?? botTopic).trim();
    if (!topic) {
      setBotErrorMsg(
        bn
          ? 'বটকে প্রথমে ইমেইলের বিষয় বা নির্দেশনা লিখে দিন (যেমন: ওয়েবসাইট নিরাপত্তা সতর্কতা বা টিম যোগাযোগ)।'
          : 'Enter a topic or instruction for the Email Bot first.'
      );
      return;
    }

    setBotGenerating(true);
    setBotErrorMsg(null);
    setErrorMsg(null);
    setInfoMsg(null);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30_000);
    try {
      const resp = await fetch('/api/email/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          topic,
          tone: botTone,
          language: botLang,
          recipientName: botRecipientName.trim(),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        subject?: string;
        body?: string;
        classificationTag?: string;
        error?: string;
      };
      if (!resp.ok || !data.subject || !data.body) {
        throw new Error(data.error || `Email Bot request failed (HTTP ${resp.status}).`);
      }
      setSubject(data.subject);
      setBody(data.body);
      if (data.classificationTag) {
        setClassificationTag(data.classificationTag);
      }
      setInfoMsg(
        bn
          ? 'ইমেইল বট বিষয় অনুযায়ী সাবজেক্ট ও মেসেজ তৈরি করে নিচে বসিয়ে দিয়েছে!'
          : 'Email Bot generated a tailored Subject & Body and loaded it into the composer!'
      );
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setBotErrorMsg(
          bn
            ? 'বট থেকে উত্তর আসতে সময় বেশি লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Email Bot request timed out. Please try again.'
        );
      } else {
        setBotErrorMsg(
          err instanceof Error
            ? err.message
            : bn
              ? 'ইমেইল বট দিয়ে লিখতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
              : 'Unable to generate email with bot.'
        );
      }
    } finally {
      window.clearTimeout(timer);
      setBotGenerating(false);
    }
  };

  const handleRequestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessReceipt(null);

    if (
      parsedRecipients.length === 0 ||
      parsedRecipients.length > 5 ||
      parsedRecipients.some((addr) => !EMAIL_RE.test(addr))
    ) {
      setErrorMsg(
        bn
          ? 'সঠিক প্রাপকের ইমেইল ঠিকানা লিখুন (যেমন: user@gmail.com)। সর্বোচ্চ ৫টি ঠিকানা দিতে পারবেন।'
          : 'Please enter 1 to 5 valid recipient email addresses (e.g. name@example.com).'
      );
      return;
    }

    if (!subject.trim()) {
      setErrorMsg(bn ? 'ইমেইলের বিষয় (Subject) লিখুন।' : 'Please enter an email subject.');
      return;
    }

    if (!body.trim()) {
      setErrorMsg(bn ? 'ইমেইলের মূল বার্তা লিখুন।' : 'Please write your email message.');
      return;
    }

    const token = getGmailAccessToken();
    if (!token || !conn.connected) {
      setConnecting(true);
      try {
        const res = await connectGmailAccount(primaryEmail || AUTHORIZED_ADMIN_EMAIL);
        setConn({
          connected: true,
          email: res.email,
          displayName: res.displayName,
        });
        setConfirmOpen(true);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : bn
              ? 'Google লগইন পপআপে "Send email on your behalf" বক্সে টিক দিয়ে Gmail অনুমতি দিন।'
              : 'Please sign in with Google and allow "Send email on your behalf" permission.'
        );
      } finally {
        setConnecting(false);
      }
      return;
    }

    setConfirmOpen(true);
  };

  const handleConfirmedSend = async () => {
    const token = getGmailAccessToken();
    if (!token) {
      setConfirmOpen(false);
      setConn((prev) => ({ ...prev, connected: false }));
      setErrorMsg(
        bn
          ? 'সেশন মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার Google দিয়ে লগইন করুন।'
          : 'Session expired. Please sign in with Google again.'
      );
      return;
    }

    setSending(true);
    setErrorMsg(null);

    try {
      const resp = await fetch('/api/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          to: parsedRecipients.join(', '),
          subject: subject.trim(),
          body: body.trim(),
          senderName: senderName.trim() || 'ANONYMOUS X',
          classificationTag: classificationTag.trim() || 'Official Notice',
          deliveryMode,
          includeSignature: deliveryMode === 'cyber_rich' ? includeSignature : false,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        messageId?: string;
        labelIds?: string[];
        fromEmail?: string | null;
        deliveryMode?: DeliveryMode;
        recipients?: string[];
        sentAt?: string;
        needsReauth?: boolean;
        code?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.messageId) {
        if (data.needsReauth || resp.status === 401) {
          clearCachedGmailToken();
          setConn((prev) => ({ ...prev, connected: false }));
        }
        if (data.code === 'MISSING_GMAIL_SCOPE') {
          throw new Error(
            bn
              ? 'Google পপআপে "Send email on your behalf" (ইমেইল পাঠানোর অনুমতি) বক্সে টিক দেওয়া হয়নি। আবার "Sign in with Google" এ ক্লিক করে সব বক্সে টিক দিন।'
              : data.error || 'Missing Gmail Send permission. Reconnect and tick the Gmail send permission checkbox.'
          );
        }
        if (data.code === 'GMAIL_API_DISABLED') {
          throw new Error(
            bn
              ? `Google Cloud প্রজেক্টে Gmail API এখনও চালু করা হয়নি (${data.error || ''})। Google Cloud Console থেকে Gmail API Enable করুন।`
              : data.error || 'Gmail API is disabled in your Google Cloud project.'
          );
        }
        throw new Error(data.error || `Failed to send email (HTTP ${resp.status}).`);
      }

      const record: SentMailRecord = {
        id: data.messageId,
        to: data.recipients || parsedRecipients,
        fromEmail: data.fromEmail || conn.email,
        labelIds: Array.isArray(data.labelIds) ? data.labelIds : ['SENT'],
        deliveryMode: data.deliveryMode || deliveryMode,
        subject: subject.trim(),
        sentAt: data.sentAt || new Date().toISOString(),
      };
      setSuccessReceipt(record);
      setSentHistory((prev) => [record, ...prev].slice(0, 6));
      setConfirmOpen(false);
      setToInput('');
      setSubject('');
      setBody('');
    } catch (err: unknown) {
      setConfirmOpen(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bn
            ? 'ইমেইল পাঠাতে ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'
            : 'Email delivery failed. Please check details and try again.'
      );
    } finally {
      setSending(false);
    }
  };

  const quickBotPresets = bn
    ? [
        'ANONYMOUS X সাইবার টিমের পক্ষ থেকে ওয়েবসাইট নিরাপত্তা সতর্কতা ও সরাসরি হোয়াটসঅ্যাপ যোগাযোগের আমন্ত্রণ',
        'জরুরি সিস্টেম সিকিউরিটি রিভিউ নোটিশ ও আমাদের সাইবার টিমের সাথে দ্রুত যোগাযোগের বার্তা',
        'ANONYMOUS X টিমের পক্ষ থেকে অফিসিয়াল প্রজেক্ট পার্টনারশিপ ও টেকনিক্যাল সাপোর্ট অফার',
      ]
    : [
        'Official ANONYMOUS X Cyber Team security advisory notice and direct WhatsApp consultation invitation',
        'High-priority web architecture audit briefing from ANONYMOUS X Cyber Operations Team',
        'Authorized cyber defense collaboration outreach with immediate WhatsApp team response link',
      ];

  return (
    <div className="space-y-6">
      {/* Header + Primary Email Status + Gmail OAuth Action */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium tracking-[0.16em] text-rose-400">
            {bn ? 'ANONYMOUS X · সাইবার টিম মেইল স্টুডিও' : 'ANONYMOUS X · CYBER TEAM MAIL STUDIO'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-zinc-50">
            {bn
              ? 'এআই ইমেইল বট ও ইনবক্স-রেডি টেম্পলেট'
              : 'AI Email Writer Bot & Inbox-Ready Mail Studio'}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            {bn
              ? 'ইমেইল বটকে বিষয় লিখে দিন—সে সম্পূর্ণ সাবজেক্ট ও মেসেজ তৈরি করে দেবে। সব ডিভাইস ও আইফোনের Gmail অ্যাপে পরিষ্কার দেখানোর জন্য সিঙ্গেল-কলাম টেম্পলেট ও ক্লিকেবল হোয়াটসঅ্যাপ বাটন যুক্ত থাকবে।'
              : 'Give the Email Bot a topic and it writes a complete Subject & Body. Every email uses a clean mobile-first single-column layout built for iPhone Gmail and Primary Inbox delivery with a clickable WhatsApp contact card.'}
          </p>
        </div>

        <div className="shrink-0 flex flex-wrap items-center gap-2.5">
          {conn.connected ? (
            <div className="cyber-surface rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3 border border-[#00ff88]/30">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#00ff88] flex items-center gap-1.5">
                  <span>{bn ? 'Gmail সংযুক্ত আছে' : 'Gmail Connected'}</span>
                  {connectedIsPrimary && (
                    <span className="px-1.5 py-0.5 rounded bg-[#00ff88]/15 text-[10px] font-bold">
                      PRIMARY
                    </span>
                  )}
                </p>
                <p className="text-xs sm:text-sm font-mono-tabular text-zinc-100 truncate max-w-[230px]">
                  {conn.email || 'Authorized Google Account'}
                </p>
              </div>
              {!connectedIsPrimary && conn.email && onSetPrimaryEmail && (
                <button
                  type="button"
                  disabled={promotingPrimary}
                  onClick={handleMakeConnectedPrimary}
                  className="min-h-[36px] px-3 rounded-xl bg-[#22d3ee]/15 hover:bg-[#22d3ee]/25 border border-[#22d3ee]/35 text-xs font-semibold text-[#22d3ee] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>
                    {promotingPrimary
                      ? bn ? 'সেট হচ্ছে...' : 'Saving...'
                      : bn ? 'প্রাইমারি করুন' : 'Make Primary'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDisconnect}
                className="min-h-[36px] px-3 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{bn ? 'পরিবর্তন / বিচ্ছিন্ন' : 'Switch / Disconnect'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={connecting}
                onClick={() => handleConnectGoogle(primaryEmail)}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-sm inline-flex items-center gap-3 shadow-lg border border-white/20 disabled:opacity-60 whitespace-nowrap"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>
                  {connecting
                    ? bn ? 'সংযোগ হচ্ছে...' : 'Connecting Google...'
                    : bn ? 'Sign in with Google (Gmail চালু)' : 'Sign in with Google'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Primary Email Info Bar */}
      <div className="cyber-surface rounded-2xl p-4 sm:p-5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3 text-xs text-zinc-300 leading-relaxed">
          <Info className="w-4 h-4 text-[#22d3ee] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              <strong className="text-zinc-100">
                {bn ? 'সক্রিয় প্রাইমারি ইমেইল: ' : 'Active Primary Email: '}
              </strong>
              <span className="font-mono-tabular text-[#00ff88]">
                {primaryEmail || conn.email || AUTHORIZED_ADMIN_EMAIL}
              </span>
            </p>
            <p className="text-zinc-400">
              {bn
                ? `ইমেইল পাঠাতে ${primaryEmail || AUTHORIZED_ADMIN_EMAIL} দিয়ে Google লগইন করে "Send email on your behalf" বক্সে টিক দিন।`
                : `Sign in with ${primaryEmail || AUTHORIZED_ADMIN_EMAIL} and tick the "Send email on your behalf" permission checkbox in Google popup.`}
            </p>
          </div>
        </div>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 shrink-0 self-start md:self-center whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 text-[#22d3ee]" />
            <span>{bn ? 'প্রাইমারি ইমেইল পরিবর্তন' : 'Manage Primary Email'}</span>
          </button>
        )}
      </div>

      {/* DEDICATED ANONYMOUS X EMAIL WRITER BOT */}
      <form
        onSubmit={handleRunEmailBot}
        className="cyber-glass rounded-2xl p-5 sm:p-6 border border-rose-500/35 space-y-4 shadow-[0_18px_45px_rgba(244,63,94,0.12)]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-display font-bold text-zinc-100">
                {bn ? 'ANONYMOUS X এআই ইমেইল লেখার বট' : 'ANONYMOUS X Dedicated Email Writer Bot'}
              </h2>
              <p className="text-xs text-zinc-400">
                {bn
                  ? 'যেকোনো বিষয় লিখে দিন—বট সরাসরি আপনার টিমের জন্য সাবজেক্ট ও পূর্ণ ইমেইল লিখে দিবে।'
                  : 'Enter any topic or instruction—the bot writes a complete Subject + Email Body tailored for your team.'}
              </p>
            </div>
          </div>

          <span className="font-mono-tabular text-[11px] font-semibold text-[#00ff88] bg-[#00ff88]/10 border border-[#00ff88]/30 px-2.5 py-1 rounded-lg self-start sm:self-auto">
            EMAIL_BOT_v2
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 space-y-1.5">
            <label htmlFor="ax-bot-topic" className="text-xs font-semibold text-zinc-200">
              {bn ? 'ইমেইলের বিষয় / বটকে নির্দেশনা দিন' : 'Email Topic / Instructions for Bot'}
            </label>
            <textarea
              id="ax-bot-topic"
              rows={2}
              value={botTopic}
              onChange={(e) => {
                setBotTopic(e.target.value);
                if (botErrorMsg) setBotErrorMsg(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!botGenerating) void handleRunEmailBot();
                }
              }}
              placeholder={
                bn
                  ? 'যেমন: ওয়েবসাইটের নিরাপত্তা দুর্বলতা নিয়ে জরুরি সতর্কবার্তা এবং হোয়াটসঅ্যাপে যোগাযোগ করার অনুরোধ...'
                  : 'e.g. Urgent security audit notice from our cyber team inviting them to contact us on WhatsApp...'
              }
              className="w-full p-3 rounded-xl bg-black/75 border border-white/15 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label htmlFor="ax-bot-recipient" className="text-xs font-semibold text-zinc-200">
              {bn ? 'প্রাপকের নাম (ঐচ্ছিক)' : 'Recipient Name (Opt)'}
            </label>
            <input
              id="ax-bot-recipient"
              type="text"
              value={botRecipientName}
              onChange={(e) => setBotRecipientName(e.target.value)}
              placeholder={bn ? 'যেমন: করিম / টিম' : 'e.g. Admin / Alex'}
              className="w-full min-h-[44px] px-3 rounded-xl bg-black/75 border border-white/15 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label htmlFor="ax-bot-tone" className="text-xs font-semibold text-zinc-200">
              {bn ? 'লেখার স্টাইল' : 'Team Tone'}
            </label>
            <select
              id="ax-bot-tone"
              value={botTone}
              onChange={(e) => setBotTone(e.target.value as BotTone)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-black/75 border border-white/15 text-xs text-zinc-100 focus:border-rose-400 focus:outline-none"
            >
              <option value="cyber_team">{bn ? 'সাইবার টিম (তীব্র)' : 'Cyber Team (Intense)'}</option>
              <option value="security_alert">{bn ? 'নিরাপত্তা সতর্কতা' : 'Security Advisory'}</option>
              <option value="executive">{bn ? 'অফিসিয়াল ফরমাল' : 'Formal Executive'}</option>
            </select>
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label htmlFor="ax-bot-lang" className="text-xs font-semibold text-zinc-200">
              {bn ? 'ইমেইলের ভাষা' : 'Bot Language'}
            </label>
            <select
              id="ax-bot-lang"
              value={botLang}
              onChange={(e) => setBotLang(e.target.value as BotLang)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-black/75 border border-white/15 text-xs text-zinc-100 focus:border-rose-400 focus:outline-none"
            >
              <option value="en">English</option>
              <option value="bn">বাংলা (Bengali)</option>
              <option value="bilingual">English + বাংলা</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-zinc-400 mr-1">
              {bn ? 'দ্রুত নমুনা:' : 'Quick Topics:'}
            </span>
            {quickBotPresets.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                disabled={botGenerating}
                onClick={() => {
                  setBotTopic(preset);
                  setBotErrorMsg(null);
                  void handleRunEmailBot(undefined, preset);
                }}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/40 text-zinc-300 transition-colors disabled:opacity-50"
              >
                {bn ? `নমুনা ${idx + 1}` : `Preset ${idx + 1}`}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={botGenerating}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 ui-3d-btn-rose whitespace-nowrap shrink-0"
          >
            <Sparkles className={`w-4 h-4 ${botGenerating ? 'animate-spin' : ''}`} />
            <span>
              {botGenerating
                ? bn ? 'বট ইমেইল লিখছে...' : 'Bot Writing Email...'
                : bn ? 'বিষয় অনুযায়ী ইমেইল লিখুন' : 'Generate Email with Bot'}
            </span>
          </button>
        </div>

        {botErrorMsg && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{botErrorMsg}</span>
          </div>
        )}
      </form>

      {infoMsg && (
        <div className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/30 px-4 py-3 text-xs sm:text-sm text-[#00ff88] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Main 2-Column Compose + Live Cyber-Team Template Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleRequestSend}
          className="lg:col-span-6 cyber-glass rounded-2xl p-5 sm:p-6 space-y-4 border border-white/15"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <span className="text-xs font-semibold text-[#22d3ee] inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4" />
              <span>{bn ? 'ইমেইল পাঠানোর ফর্ম' : 'Compose & Dispatch'}</span>
            </span>
            <span className="text-[11px] font-mono-tabular text-[#00ff88]">
              {deliveryMode === 'inbox_direct'
                ? bn ? 'ANTI-SPAM INBOX MODE' : 'INBOX DIRECT MODE'
                : bn ? 'TEMPLATE + GIF MODE' : 'RICH TEMPLATE + GIF'}
            </span>
          </div>

          {!conn.connected && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-100 leading-relaxed">
                  <p className="font-semibold text-amber-300">
                    {bn
                      ? 'ইমেইল পাঠাতে আগে Gmail অনুমতি কানেক্ট করুন'
                      : 'Connect Gmail Send Permission Before Dispatching'}
                  </p>
                  <p className="text-amber-200/80 mt-0.5">
                    {bn
                      ? `${primaryEmail || AUTHORIZED_ADMIN_EMAIL} দিয়ে পপআপে লগইন করে "Send email on your behalf" বক্সে টিক দিন।`
                      : `Sign in with ${primaryEmail || AUTHORIZED_ADMIN_EMAIL} and allow "Send email on your behalf".`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => handleConnectGoogle(primaryEmail || AUTHORIZED_ADMIN_EMAIL)}
                  className="min-h-[38px] px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs whitespace-nowrap shrink-0"
                >
                  {connecting
                    ? bn ? 'সংযোগ হচ্ছে...' : 'Connecting...'
                    : bn ? 'Gmail কানেক্ট করুন' : 'Connect Gmail'}
                </button>
              </div>

              <div className="rounded-lg bg-black/50 border border-amber-400/20 p-3 text-[11px] text-zinc-300 space-y-1.5 leading-relaxed">
                <p className="font-semibold text-amber-200">
                  {bn
                    ? 'Google পপআপে "Google hasn\'t verified this app" লেখা এলে যা করবেন:'
                    : 'Seeing "Google hasn\'t verified this app"? Follow these 2 quick taps:'}
                </p>
                <ol className="list-decimal list-inside space-y-1 text-zinc-300">
                  <li>
                    {bn
                      ? 'নীল রঙের "Back to safety" বাটনে নয় — বাম পাশের সাধারণ লেখা "Continue" বাটনে ট্যাপ করুন।'
                      : 'Do NOT tap blue "Back to safety" — tap the plain "Continue" button on the bottom-left.'}
                  </li>
                  <li>
                    {bn
                      ? 'পরের স্ক্রিনে "Send email on your behalf" বক্সে টিক দিয়ে আবার "Continue" দিন।'
                      : 'On the next screen, check "Send email on your behalf" and tap "Continue".'}
                  </li>
                </ol>
                <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px]">
                  <a
                    href="https://console.cloud.google.com/auth/audience?project=aerial-moonlight-n6t0w"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#22d3ee] hover:underline"
                  >
                    <span>{bn ? 'Cloud Console (Test Users / Publish)' : 'Cloud Console Audience'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href="https://console.cloud.google.com/apis/api/gmail.googleapis.com/overview?project=aerial-moonlight-n6t0w"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#00ff88] hover:underline"
                  >
                    <span>{bn ? 'Gmail API চালু চেক করুন' : 'Verify Gmail API Enabled'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="ax-mail-to" className="text-xs font-semibold text-zinc-200">
                {bn ? 'প্রাপকের ইমেইল (To)' : 'Recipient Email (To)'}
              </label>
              <input
                id="ax-mail-to"
                type="text"
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                placeholder="recipient@gmail.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/70 border border-white/15 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ax-mail-sender" className="text-xs font-semibold text-zinc-200">
                {bn ? 'টিমের নাম (Header)' : 'Cyber Team Name'}
              </label>
              <input
                id="ax-mail-sender"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="ANONYMOUS X"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/70 border border-white/15 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="ax-mail-subject" className="text-xs font-semibold text-zinc-200">
                {bn ? 'বিষয় (Subject)' : 'Subject'}
              </label>
              <input
                id="ax-mail-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={bn ? 'ইমেইলের বিষয় লিখুন...' : 'Enter email subject...'}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/70 border border-white/15 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ax-mail-tag" className="text-xs font-semibold text-zinc-200">
                {bn ? 'ক্যাটাগরি ট্যাগ' : 'Notice Label'}
              </label>
              <input
                id="ax-mail-tag"
                type="text"
                value={classificationTag}
                onChange={(e) => setClassificationTag(e.target.value)}
                placeholder="Official Notice"
                className="w-full min-h-[44px] px-3 rounded-xl bg-black/70 border border-white/15 font-mono-tabular text-xs text-[#00ff88] placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ax-mail-body" className="text-xs font-semibold text-zinc-200">
              {bn ? 'মূল বার্তা (Message)' : 'Message Body'}
            </label>
            <textarea
              id="ax-mail-body"
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                bn
                  ? 'বাংলা অথবা ইংরেজিতে আপনার বার্তা লিখুন অথবা উপরের বট ব্যবহার করুন...'
                  : 'Write your message or use the Email Writer Bot above...'
              }
              className="w-full p-3.5 rounded-xl bg-black/70 border border-white/15 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none leading-relaxed"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDeliveryMode('inbox_direct')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  deliveryMode === 'inbox_direct'
                    ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
                    : 'bg-white/5 border-white/10 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {bn ? 'ডাইরেক্ট ইনবক্স (Anti-Spam · প্রস্তাবিত)' : 'Direct Inbox (Anti-Spam · Recommended)'}
              </button>
              <button
                type="button"
                onClick={() => setDeliveryMode('cyber_rich')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  deliveryMode === 'cyber_rich'
                    ? 'bg-[#00ff88]/15 border-[#00ff88] text-[#00ff88]'
                    : 'bg-white/5 border-white/10 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {bn ? 'রিচ টেম্পলেট + GIF সিগনেচার' : 'Rich Template + GIF'}
              </button>
            </div>

            {deliveryMode === 'cyber_rich' ? (
              <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSignature}
                  onChange={(e) => setIncludeSignature(e.target.checked)}
                  className="w-4 h-4 accent-[#00ff88] rounded"
                />
                <span>
                  {bn
                    ? 'অ্যানিমেটেড ANONYMOUS X সিগনেচার ছবি ও ক্লিকেবল হোয়াটসঅ্যাপ আইকন যুক্ত করুন'
                    : 'Include animated ANONYMOUS X GIF signature & clickable WhatsApp contact bar'}
                </span>
              </label>
            ) : (
              <p className="text-[11px] text-[#22d3ee]/90 leading-relaxed">
                {bn
                  ? 'Direct Inbox মোডে ভারী GIF/PNG ছাড়াই পরিষ্কার টেক্সট + হোয়াটসঅ্যাপ বাটন পাঠানো হয়—যাতে স্প্যাম ফিল্টার এড়িয়ে সরাসরি Primary Inbox-এ যায়।'
                  : 'Direct Inbox sends clean HTML + plain-text + clickable WhatsApp link without binary image attachments to maximize Primary Inbox delivery.'}
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3.5 space-y-2.5 text-xs text-rose-200 leading-relaxed">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!conn.connected && (
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => handleConnectGoogle(primaryEmail || AUTHORIZED_ADMIN_EMAIL, true)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <span>
                      {connecting
                        ? bn ? 'সংযোগ হচ্ছে...' : 'Connecting...'
                        : bn
                          ? `${primaryEmail || AUTHORIZED_ADMIN_EMAIL} দিয়ে পারমিশন দিন`
                          : `Authorize ${primaryEmail || AUTHORIZED_ADMIN_EMAIL}`}
                    </span>
                  </button>
                )}
                <a
                  href="https://console.cloud.google.com/auth/audience?project=aerial-moonlight-n6t0w"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-100 font-semibold text-xs inline-flex items-center gap-1.5"
                >
                  <span>{bn ? 'Cloud Console (Test Users)' : 'Google Cloud Test Users'}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#22d3ee]" />
                </a>
              </div>
            </div>
          )}

          {successReceipt && (
            <div className="rounded-xl bg-[#00ff88]/10 border border-[#00ff88]/35 p-3.5 flex items-start gap-2.5 text-xs text-zinc-100">
              <CheckCircle2 className="w-4 h-4 text-[#00ff88] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#00ff88]">
                  {bn ? 'ইমেইল Gmail-এ পাঠানো হয়েছে!' : 'Email submitted via Gmail API!'}
                </p>
                <p className="text-zinc-300">
                  From: {successReceipt.fromEmail || conn.email || primaryEmail} → To:{' '}
                  {successReceipt.to.join(', ')} · ID:{' '}
                  <span className="font-mono-tabular">{successReceipt.id}</span>
                  {successReceipt.labelIds && successReceipt.labelIds.length > 0
                    ? ` (${successReceipt.labelIds.join(', ')})`
                    : ''}
                </p>
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  {bn
                    ? 'Primary Inbox-এ না দেখালে প্রাপকের Spam / All Mail ফোল্ডার দেখুন এবং আপনার প্রেরক Gmail-এর Sent ফোল্ডার যাচাই করুন। স্প্যাম এড়াতে ওপর থেকে "ডাইরেক্ট ইনবক্স (Anti-Spam)" মোড ব্যবহার করতে পারেন।'
                    : 'If not visible in Primary Inbox, check Spam / All Mail on the recipient inbox and Sent folder on sender Gmail, or switch to "Direct Inbox" mode above.'}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-[11px] text-zinc-400">
              {conn.connected
                ? bn
                  ? `প্রেরক: ${conn.email || primaryEmail || AUTHORIZED_ADMIN_EMAIL}`
                  : `Sending from: ${conn.email || primaryEmail || AUTHORIZED_ADMIN_EMAIL}`
                : bn
                  ? 'ইমেইল পাঠান চাপলেই Google অনুমতি নিয়ে চলে যাবে'
                  : 'Clicking Send will connect Google if needed'}
            </span>

            <button
              type="submit"
              disabled={sending || connecting}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-50 text-black font-bold text-sm inline-flex items-center gap-2 ui-3d-btn-emerald whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>
                {connecting
                  ? bn ? 'Gmail কানেক্ট হচ্ছে...' : 'Connecting Gmail...'
                  : bn ? 'ইমেইল পাঠান' : 'Send Email'}
              </span>
            </button>
          </div>
        </form>

        {/* Right: Mobile/iPhone-First Live Email Template Preview */}
        <div className="lg:col-span-6 space-y-4">
          <div className="cyber-surface rounded-2xl overflow-hidden border border-white/15">
            <div className="px-4 py-3 border-b border-white/10 bg-[#0b1016] flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#00ff88]" />
                <span>{bn ? 'মোবাইল ও আইফোন ইনবক্স প্রিভিউ' : 'iPhone & Desktop Inbox Preview'}</span>
              </span>
              <a
                href={signatureGifUrl}
                download="ANONYMOUS_X_Signature.gif"
                className="text-[11px] font-semibold text-[#22d3ee] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{bn ? 'GIF সেভ' : 'Save GIF'}</span>
              </a>
            </div>

            <div className="p-4 sm:p-5 bg-slate-100 space-y-4">
              {/* Matches outgoing server MIME HTML template exactly */}
              <div className="max-w-[580px] mx-auto rounded-[14px] bg-white border border-slate-300 overflow-hidden shadow-md">
                {/* Crisp Cross-Theme Header */}
                <div className="px-5 py-4 bg-[#0f172a] border-b-[3px] border-[#10b981]">
                  <p className="text-lg font-extrabold tracking-[1.2px] text-white break-words">
                    {senderName.trim() || 'ANONYMOUS X'}
                  </p>
                  <p className="text-xs font-semibold text-[#34d399] mt-1 break-words">
                    {classificationTag.trim() || 'Official Notice'}
                  </p>
                </div>

                {/* Clear Subject Heading */}
                <div className="px-5 pt-5 pb-2.5 bg-white">
                  <p className="text-lg sm:text-xl font-bold text-[#0f172a] leading-snug break-words">
                    {subject.trim() ||
                      (bn ? 'ইমেইলের বিষয় এখানে সুন্দরভাবে দেখাবে' : 'Your Email Subject Appears Here')}
                  </p>
                </div>

                {/* Clean Readable Body */}
                <div className="px-5 pt-2 pb-5 bg-white">
                  <div className="rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0] p-4 text-sm text-[#1e293b] whitespace-pre-wrap break-words min-h-[100px] leading-relaxed">
                    {body.trim() ||
                      (bn
                        ? 'আপনি বট দিয়ে বা নিজে যে মেসেজ লিখবেন তা আইফোন, অ্যান্ড্রয়েড ও ডেস্কটপ Gmail-এ ঠিক এই পরিষ্কার সিঙ্গেল-কলাম ডিজাইনে কোনো লেখা ভেঙে যাওয়া ছাড়াই সুন্দরভাবে দেখাবে।'
                        : 'Messages you compose or generate render inside this clean single-column layout—built so iPhone Gmail shows every word and the WhatsApp button cleanly without squeezed columns.')}
                  </div>
                </div>

                {/* Mobile-First Single-Column WhatsApp Contact Card */}
                <div className="px-5 pb-5 bg-white">
                  <div className="rounded-xl bg-[#f0fdf4] border border-[#86efac] p-4 space-y-2.5">
                    {deliveryMode === 'cyber_rich' && (
                      <div>
                        <a
                          href={WHATSAPP_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={bn ? 'সরাসরি WhatsApp-এ যোগাযোগ করুন' : 'Click to chat on WhatsApp'}
                          className="w-9 h-9 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white inline-flex items-center justify-center shadow-sm"
                        >
                          <WhatsAppIcon className="w-5 h-5" />
                        </a>
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#166534] tracking-wide">
                        Direct WhatsApp Contact
                      </p>
                      <p className="text-sm font-semibold text-[#0f172a] mt-0.5">
                        {WHATSAPP_NUMBER}
                      </p>
                    </div>
                    <div>
                      <a
                        href={WHATSAPP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-5 py-2.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm"
                      >
                        Chat on WhatsApp
                      </a>
                    </div>
                  </div>
                </div>

                {/* Optional Animated Signature GIF (only in Rich Template + GIF mode) */}
                {deliveryMode === 'cyber_rich' && includeSignature && (
                  <div className="px-5 pb-5 bg-white">
                    <div className="relative rounded-[10px] overflow-hidden border border-slate-300">
                      <img
                        src={signatureGifUrl}
                        alt="ANONYMOUS X"
                        referrerPolicy="no-referrer"
                        className="w-full h-auto block"
                      />
                    </div>
                  </div>
                )}

                <div className="px-5 py-3.5 bg-[#f8fafc] border-t border-[#e2e8f0] text-xs text-[#64748b]">
                  <span>{senderName.trim() || 'ANONYMOUS X'}</span>
                  <span> · </span>
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#15803d] font-semibold hover:underline"
                  >
                    WhatsApp {WHATSAPP_NUMBER}
                  </a>
                </div>
              </div>

              {sentHistory.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-semibold text-zinc-400">
                    {bn ? 'সদ্য পাঠানো ইমেইলসমূহ' : 'Recently Sent in Session'}
                  </p>
                  <div className="space-y-1.5">
                    {sentHistory.map((item) => (
                      <div
                        key={item.id}
                        className="px-3 py-2 rounded-lg bg-black/60 border border-white/10 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="truncate text-zinc-200">{item.to.join(', ')}</span>
                        <span className="text-[11px] text-[#00ff88] shrink-0 font-mono-tabular">
                          {new Date(item.sentAt).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Modal before sending via Gmail */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-email-title"
        >
          <div className="w-full max-w-md cyber-glass rounded-2xl border border-white/15 overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 bg-[#0b1016] flex items-center justify-between gap-3">
              <h3 id="confirm-email-title" className="text-base font-display font-bold text-zinc-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#00ff88]" />
                <span>{bn ? 'ইমেইল পাঠানো নিশ্চিত করুন' : 'Confirm Email Dispatch'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label={bn ? 'বাতিল করুন' : 'Cancel'}
                className="min-w-[36px] min-h-[36px] rounded-lg bg-white/5 hover:bg-white/15 text-zinc-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-zinc-300">
              <p>
                {bn
                  ? 'আপনি কি আপনার সংযুক্ত Gmail অ্যাকাউন্ট থেকে নিচের ঠিকানায় ANONYMOUS X ইনবক্স-রেডি টেম্পলেট ও হোয়াটসঅ্যাপ বাটনসহ এই ইমেইলটি পাঠাতে চান?'
                  : 'Send this email via your connected Gmail account using the ANONYMOUS X inbox-ready template & WhatsApp contact button?'}
              </p>

              <div className="rounded-xl bg-black/65 border border-white/10 p-3.5 space-y-1.5 text-xs">
                <p>
                  <span className="text-zinc-400">{bn ? 'প্রেরক: ' : 'From: '}</span>
                  <strong className="text-zinc-100">{conn.email || 'Google Account'}</strong>
                </p>
                <p>
                  <span className="text-zinc-400">{bn ? 'প্রাপক: ' : 'To: '}</span>
                  <strong className="text-[#00ff88] break-all">{parsedRecipients.join(', ')}</strong>
                </p>
                <p>
                  <span className="text-zinc-400">{bn ? 'বিষয়: ' : 'Subject: '}</span>
                  <strong className="text-zinc-100">{subject.trim()}</strong>
                </p>
                <p>
                  <span className="text-zinc-400">{bn ? 'ডেলিভারি মোড: ' : 'Delivery Mode: '}</span>
                  <strong className="text-[#22d3ee]">
                    {deliveryMode === 'inbox_direct'
                      ? bn ? 'ডাইরেক্ট ইনবক্স (Anti-Spam · কোনো অ্যাটাচমেন্ট ছাড়া)' : 'Direct Inbox (Anti-Spam · No Binary Attachments)'
                      : includeSignature
                        ? bn ? 'রিচ টেম্পলেট + GIF সিগনেচার + WhatsApp আইকন' : 'Rich Template + GIF + WhatsApp Icon'
                        : bn ? 'রিচ টেম্পলেট + WhatsApp আইকন' : 'Rich Template + WhatsApp Icon'}
                  </strong>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => setConfirmOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleConfirmedSend}
                  className="min-h-[42px] px-5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-60 text-black text-xs font-bold inline-flex items-center gap-1.5 ui-3d-btn-emerald"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {sending
                      ? bn ? 'পাঠানো হচ্ছে...' : 'Sending...'
                      : bn ? 'নিশ্চিত করে পাঠান' : 'Confirm & Send'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
