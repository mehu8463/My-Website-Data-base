import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { copyTextReliable } from '../lib/shareUrl';
import type { UiLang } from './AiToolsHub';

export interface ChatTurn {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface AiChatbotProps {
  lang: UiLang;
  variant?: 'inline' | 'floating';
}

const SUGGESTIONS_BN = [
  'অফিসে ২ দিনের ছুটির জন্য সুন্দর ইমেইল লিখে দাও',
  'ফেসবুকে পোস্ট দেওয়ার জন্য কয়েকটি আধুনিক ক্যাপশন দাও',
  'অনলাইনে নিরাপদ থাকার ৫টি গুরুত্বপূর্ণ নিয়ম বলো',
  'পড়াশোনা ও প্রতিদিনের কাজের জন্য রুটিন বানিয়ে দাও',
];

const SUGGESTIONS_EN = [
  'Write a polite leave request email to my manager',
  'Give me 3 engaging Facebook post captions',
  'Share 5 practical tips to protect my online accounts',
  'Help me plan a productive daily study schedule',
];

export const AiChatbot: React.FC<AiChatbotProps> = ({ lang, variant = 'inline' }) => {
  const bn = lang === 'bn';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || loading) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    if (!overrideText) setInput('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!resp.ok || !data.reply) {
        throw new Error(data.error || `Chat request failed (HTTP ${resp.status}).`);
      }

      const botTurn: ChatTurn = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'model',
        text: data.reply,
      };
      setMessages((prev) => [...prev, botTurn]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bn
            ? 'চ্যাটবট থেকে উত্তর পেতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
            : 'Unable to reach AI Assistant. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyTextReliable(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setErrorMsg(null);
  };

  const suggestions = bn ? SUGGESTIONS_BN : SUGGESTIONS_EN;

  const chatPanel = (
    <div
      className={`flex flex-col cyber-glass border border-white/15 overflow-hidden ${
        variant === 'floating'
          ? 'w-[calc(100vw-1.5rem)] sm:w-[410px] h-[540px] max-h-[80vh] rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.75)]'
          : 'rounded-2xl h-[540px]'
      }`}
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 bg-[#0b1016] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#00ff88]/15 border border-[#00ff88]/40 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-[#00ff88]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-display font-bold text-zinc-100 truncate">
              {bn ? 'ANONYMOUS X এআই চ্যাটবট' : 'ANONYMOUS X AI Assistant'}
            </h3>
            <p className="text-[11px] text-[#22d3ee] truncate">
              {bn ? 'বাংলা ও ইংরেজিতে তাৎক্ষণিক সাহায্য' : 'Instant answers in বাংলা & English'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              title={bn ? 'চ্যাট মুছুন' : 'Clear chat'}
              aria-label={bn ? 'চ্যাট মুছুন' : 'Clear chat'}
              className="min-w-[34px] min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{bn ? 'নতুন চ্যাট' : 'Clear'}</span>
            </button>
          )}
          {variant === 'floating' && (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={bn ? 'চ্যাটবট বন্ধ করুন' : 'Close AI chatbot'}
              className="min-w-[34px] min-h-[34px] rounded-lg bg-white/5 hover:bg-white/15 text-zinc-300 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#070a0e]/85">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center space-y-4 py-2">
            <div className="space-y-1.5 text-center max-w-md mx-auto">
              <div className="w-11 h-11 rounded-2xl bg-[#00ff88]/10 border border-[#00ff88]/30 flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5 text-[#00ff88]" />
              </div>
              <p className="text-sm font-semibold text-zinc-100">
                {bn ? 'কীভাবে সাহায্য করতে পারি?' : 'How can I help you today?'}
              </p>
              <p className="text-xs text-zinc-400">
                {bn
                  ? 'ইমেইল লেখা, অনুবাদ, পড়াশোনা, কোডিং, ফেসবুক ক্যাপশন বা সাইবার নিরাপত্তা—যেকোনো প্রশ্ন করুন।'
                  : 'Ask anything about daily writing, translation, study, coding, social media posts, or cybersecurity.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl mx-auto w-full">
              {suggestions.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="text-left p-3 rounded-xl bg-white/[0.04] hover:bg-[#00ff88]/10 border border-white/10 hover:border-[#00ff88]/40 text-xs text-zinc-200 transition-colors leading-relaxed"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-lg bg-[#00ff88]/15 border border-[#00ff88]/35 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4 text-[#00ff88]" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed space-y-2 ${
                    isUser
                      ? 'bg-[#00ff88]/15 border border-[#00ff88]/35 text-zinc-100'
                      : 'bg-[#101720] border border-white/10 text-zinc-200'
                  }`}
                >
                  <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                  {!isUser && (
                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="text-[11px] text-zinc-400 hover:text-[#00ff88] inline-flex items-center gap-1"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3 text-[#00ff88]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === msg.id ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-7 h-7 rounded-lg bg-[#22d3ee]/15 border border-[#22d3ee]/35 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4 text-[#22d3ee]" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#00ff88]/15 border border-[#00ff88]/35 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-[#00ff88]" />
            </div>
            <div className="rounded-2xl px-4 py-2.5 bg-[#101720] border border-white/10 text-xs text-zinc-300 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
              <span>{bn ? 'উত্তর তৈরি হচ্ছে...' : 'Thinking...'}</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3 flex items-start gap-2 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div ref={listEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 sm:p-4 border-t border-white/10 bg-[#0b1016] flex items-end gap-2"
      >
        <textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={bn ? 'এখানে আপনার প্রশ্ন লিখুন...' : 'Type your message in English or বাংলা...'}
          aria-label={bn ? 'চ্যাটবটে বার্তা লিখুন' : 'Message AI Assistant'}
          className="flex-1 min-h-[44px] max-h-28 px-3.5 py-2.5 rounded-xl bg-black/70 border border-white/15 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none resize-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label={bn ? 'পাঠান' : 'Send message'}
          className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-45 text-black font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 ui-3d-btn-emerald shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{bn ? 'পাঠান' : 'Send'}</span>
        </button>
      </form>
    </div>
  );

  if (variant === 'inline') {
    return chatPanel;
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3">
      {drawerOpen && chatPanel}

      <button
        type="button"
        onClick={() => setDrawerOpen((v) => !v)}
        aria-label={bn ? 'এআই চ্যাটবট খুলুন' : 'Toggle AI Chatbot'}
        className="min-h-[48px] px-4 sm:px-5 py-2.5 rounded-2xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs sm:text-sm inline-flex items-center gap-2 shadow-[0_12px_36px_rgba(0,255,136,0.32)] ui-3d-btn-emerald"
      >
        {drawerOpen ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
        <span>{drawerOpen ? (bn ? 'বন্ধ করুন' : 'Close Chat') : bn ? 'এআই চ্যাটবট' : 'AI Chatbot'}</span>
      </button>
    </div>
  );
};
