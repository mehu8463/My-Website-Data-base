import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  Languages,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import {
  AI_TOOL_CATEGORIES,
  ALL_AI_TOOLS,
  type AiToolCategoryId,
  type AiToolDefinition,
} from '../data/aiToolsCatalog';
import { runLocalTool } from '../lib/localToolEngine';
import { copyTextReliable } from '../lib/shareUrl';
import { AiChatbot } from './AiChatbot';

export type UiLang = 'en' | 'bn';

interface AiToolsHubProps {
  fullPage?: boolean;
  lang?: UiLang;
  onToggleLang?: () => void;
  externalCategory?: AiToolCategoryId | 'all';
  onExternalCategoryChange?: (cat: AiToolCategoryId | 'all') => void;
  onNavigateHome?: () => void;
  onNavigateAdmin?: () => void;
  onOpenFullHub?: () => void;
}

const PAGE_SIZE = 18;

export const AiToolsHub: React.FC<AiToolsHubProps> = ({
  fullPage = false,
  lang = 'en',
  onToggleLang,
  externalCategory,
  onExternalCategoryChange,
  onNavigateHome,
  onNavigateAdmin,
  onOpenFullHub,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<AiToolCategoryId | 'all'>(
    externalCategory || 'all'
  );
  const [modeFilter, setModeFilter] = useState<'all' | 'gemini' | 'local'>('all');
  const [page, setPage] = useState(1);

  // Active tool runner state
  const [activeTool, setActiveTool] = useState<AiToolDefinition | null>(null);
  const [inputText, setInputText] = useState('');
  const [extraText, setExtraText] = useState('');
  const [outputLang, setOutputLang] = useState<'en' | 'bn' | 'bilingual'>(
    lang === 'bn' ? 'bn' : 'en'
  );
  const [detailLevel, setDetailLevel] = useState<'concise' | 'balanced' | 'detailed'>('balanced');
  const [running, setRunning] = useState(false);
  const [outputText, setOutputText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedOutput, setCopiedOutput] = useState(false);

  useEffect(() => {
    if (externalCategory !== undefined) {
      setSelectedCategory(externalCategory);
      setPage(1);
    }
  }, [externalCategory]);

  useEffect(() => {
    setOutputLang(lang === 'bn' ? 'bn' : 'en');
  }, [lang]);

  const handleCategorySelect = (cat: AiToolCategoryId | 'all') => {
    setSelectedCategory(cat);
    setPage(1);
    onExternalCategoryChange?.(cat);
  };

  const categoryMap = useMemo(
    () => new Map(AI_TOOL_CATEGORIES.map((c) => [c.id, c])),
    []
  );

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_AI_TOOLS.filter((tool) => {
      if (selectedCategory !== 'all' && tool.category !== selectedCategory) return false;
      if (modeFilter !== 'all' && tool.mode !== modeFilter) return false;
      if (!q) return true;
      const cat = categoryMap.get(tool.category);
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.bnName.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.bnDescription.toLowerCase().includes(q) ||
        (cat?.label.toLowerCase().includes(q) ?? false) ||
        (cat?.bnLabel.toLowerCase().includes(q) ?? false)
      );
    });
  }, [searchQuery, selectedCategory, modeFilter, categoryMap]);

  const totalPages = Math.max(1, Math.ceil(filteredTools.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleTools = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTools.slice(start, start + PAGE_SIZE);
  }, [filteredTools, safePage]);

  const openTool = (tool: AiToolDefinition) => {
    setActiveTool(tool);
    setInputText(tool.sampleInput);
    setExtraText('');
    setOutputText('');
    setErrorMsg(null);
    setCopiedOutput(false);
  };

  const closeTool = () => {
    setActiveTool(null);
    setRunning(false);
    setErrorMsg(null);
  };

  const handleRunTool = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeTool) return;

    const trimmed = inputText.trim();
    if (!trimmed) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে ইনপুট দিন অথবা "উদাহরণ বসান" বাটনে চাপুন।'
          : 'Please enter input text or click "Load Example" before running.'
      );
      return;
    }

    setRunning(true);
    setErrorMsg(null);
    setOutputText('');
    setCopiedOutput(false);

    try {
      if (activeTool.mode === 'local' && activeTool.engineKey) {
        const res = await runLocalTool(activeTool.engineKey, inputText, extraText);
        setOutputText(res);
      } else {
        const resp = await fetch('/api/ai-tools/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            toolId: activeTool.id,
            toolName: activeTool.name,
            category: categoryMap.get(activeTool.category)?.label || activeTool.category,
            systemPrompt: activeTool.systemPrompt || '',
            input: trimmed,
            extraContext: extraText.trim(),
            language: outputLang,
            detailLevel,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          output?: string;
          error?: string;
        };
        if (!resp.ok || !data.output) {
          throw new Error(data.error || `AI request failed with HTTP ${resp.status}.`);
        }
        setOutputText(data.output);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to execute tool.');
    } finally {
      setRunning(false);
    }
  };

  const handleCopyOutput = async () => {
    if (!outputText) return;
    const ok = await copyTextReliable(outputText);
    if (ok) {
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 1800);
    }
  };

  const bn = lang === 'bn';

  const content = (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium tracking-[0.16em] text-[#00ff88]">
            {bn
              ? `${ALL_AI_TOOLS.length} টি দৈনন্দিন দরকারি এআই ও সাইবার টুল`
              : `${ALL_AI_TOOLS.length} CURATED EVERYDAY AI & CYBER TOOLS`}
          </p>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-zinc-50">
            {bn ? 'প্রয়োজনীয় ফ্রি এআই ও দৈনন্দিন টুলস' : 'Everyday Essential AI & Cyber Tools'}
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            {bn
              ? 'অপ্রয়োজনীয় টুল বাদ দিয়ে মানুষের প্রতিদিন কাজে লাগে এমন সেরা টুলগুলো রাখা হয়েছে — অনুবাদ, ইমেইল, ফেসবুক, ইউটিউব, পাসওয়ার্ড, ডিসকাউন্ট ও হিসাব সব এক জায়গায়।'
              : 'Clean, familiar tools people actually use every day — translation, emails, Facebook/YouTube scripts, password & phishing checks, discounts, EMI & more.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!fullPage && onOpenFullHub && (
            <button
              type="button"
              onClick={onOpenFullHub}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs sm:text-sm inline-flex items-center gap-2 ui-3d-btn-emerald whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>{bn ? 'ফুল-স্ক্রিন হাব খুলুন' : 'Open Full-Screen Hub'}</span>
            </button>
          )}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/60 border border-white/10">
            {[
              { id: 'all' as const, label: bn ? `সব (${ALL_AI_TOOLS.length})` : `All (${ALL_AI_TOOLS.length})` },
              { id: 'gemini' as const, label: bn ? 'এআই ইঞ্জিন' : 'AI Engine' },
              { id: 'local' as const, label: bn ? 'তাৎক্ষণিক ক্রিপ্টো' : 'Instant Local' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setModeFilter(m.id);
                  setPage(1);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  modeFilter === m.id
                    ? 'bg-[#00ff88] text-black font-bold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="cyber-glass rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                bn
                  ? 'দৈনন্দিন টুল খুঁজুন (যেমন: অনুবাদ, ইমেইল, ফেসবুক, ইউটিউব, পাসওয়ার্ড, ডিসকাউন্ট)...'
                  : 'Search daily tools (e.g. Translate, Email, Facebook, Password, Discount, EMI)...'
              }
              aria-label={bn ? 'ফ্রি এআই টুলস খুঁজুন' : 'Search free AI tools'}
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black/65 border border-white/15 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none"
            />
          </div>
          <div className="text-xs text-zinc-400 font-mono-tabular whitespace-nowrap px-1">
            {bn ? 'মিল পাওয়া গেছে: ' : 'Showing '}
            <strong className="text-[#00ff88]">{filteredTools.length}</strong>
            {bn ? ' টি টুল' : ' tools'}
          </div>
        </div>

        {/* Clean Horizontal Category Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => handleCategorySelect('all')}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#00ff88]/15 border-[#00ff88]/50 text-[#00ff88]'
                : 'bg-black/40 border-white/10 text-zinc-300 hover:border-white/25'
            }`}
          >
            {bn ? 'সব ক্যাটাগরি' : 'All Categories'}
          </button>
          {AI_TOOL_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySelect(cat.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-[#22d3ee]/15 border-[#22d3ee]/50 text-[#22d3ee]'
                    : 'bg-black/40 border-white/10 text-zinc-300 hover:border-white/25'
                }`}
              >
                {bn ? cat.bnLabel : cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tools Grid */}
      {visibleTools.length === 0 ? (
        <div className="cyber-surface rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-zinc-200">
            {bn ? 'কোনো মিল থাকা টুল পাওয়া যায়নি' : 'No matching tools found'}
          </p>
          <p className="text-sm text-zinc-400">
            {bn
              ? 'সার্চ বক্স খালি করুন অথবা সব ক্যাটাগরি নির্বাচন করুন।'
              : 'Try clearing the search query or switching to All Categories.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              handleCategorySelect('all');
              setModeFilter('all');
              setPage(1);
            }}
            className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100"
          >
            {bn ? 'ফিল্টার রিসেট' : 'Reset Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleTools.map((tool) => {
            const cat = categoryMap.get(tool.category);
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => openTool(tool)}
                className="text-left cyber-surface ui-3d-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#00ff88]/40 focus-visible:outline-2 focus-visible:outline-[#00ff88] group"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                    <span className="text-[#22d3ee] truncate">
                      {bn ? cat?.bnLabel || tool.category : cat?.label || tool.category}
                    </span>
                    <span
                      className={
                        tool.mode === 'local'
                          ? 'text-[#00ff88] font-semibold shrink-0'
                          : 'text-zinc-400 shrink-0'
                      }
                    >
                      {tool.mode === 'local'
                        ? bn ? 'তাৎক্ষণিক' : 'INSTANT LOCAL'
                        : bn ? 'এআই ইঞ্জিন' : 'AI ENGINE'}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-zinc-100 group-hover:text-[#00ff88] transition-colors">
                    {bn ? tool.bnName : tool.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed line-clamp-2">
                    {bn ? tool.bnDescription : tool.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs font-semibold text-zinc-300 group-hover:text-white">
                  <span className="inline-flex items-center gap-1.5">
                    {tool.mode === 'local' ? (
                      <Zap className="w-3.5 h-3.5 text-[#00ff88]" />
                    ) : (
                      <Cpu className="w-3.5 h-3.5 text-[#22d3ee]" />
                    )}
                    <span>{bn ? 'টুল চালু করুন' : 'Launch Tool'}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-[#00ff88] transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <p className="text-xs text-zinc-400 font-mono-tabular">
            {bn ? 'পৃষ্ঠা ' : 'Page '}
            <strong className="text-zinc-100">{safePage}</strong> /{' '}
            <strong className="text-zinc-100">{totalPages}</strong> ({filteredTools.length}{' '}
            {bn ? 'টি টুল' : 'tools available'})
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[42px] px-4 rounded-xl bg-[#131b24] hover:bg-[#1a2531] disabled:opacity-40 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 ui-3d-btn"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{bn ? 'পূর্ববর্তী' : 'Previous'}</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[42px] px-4 rounded-xl bg-[#131b24] hover:bg-[#1a2531] disabled:opacity-40 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 ui-3d-btn"
            >
              <span>{bn ? 'পরবর্তী' : 'Next'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Active Tool Interactive Runner Modal */}
      {activeTool && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="active-tool-title"
        >
          <div className="w-full max-w-3xl cyber-glass rounded-2xl border border-white/15 overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-4 bg-[#0b1016]">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
                  <span className="text-[#22d3ee]">
                    {bn
                      ? categoryMap.get(activeTool.category)?.bnLabel
                      : categoryMap.get(activeTool.category)?.label}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="text-[#00ff88]">
                    {activeTool.mode === 'local'
                      ? bn ? 'তাৎক্ষণিক ব্রাউজার ইঞ্জিন' : 'INSTANT BROWSER CRYPTO'
                      : bn ? 'লাইভ এআই ইঞ্জিন' : 'LIVE AI ENGINE'}
                  </span>
                </div>
                <h3 id="active-tool-title" className="text-lg sm:text-xl font-display font-bold text-zinc-50">
                  {bn ? activeTool.bnName : activeTool.name}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400">
                  {bn ? activeTool.bnDescription : activeTool.description}
                </p>
              </div>
              <button
                type="button"
                onClick={closeTool}
                aria-label={bn ? 'বন্ধ করুন' : 'Close tool workspace'}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/5 hover:bg-white/15 text-zinc-300 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRunTool} className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="tool-main-input" className="text-xs font-semibold text-zinc-200">
                  {bn ? activeTool.bnInputLabel : activeTool.inputLabel}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInputText(activeTool.sampleInput);
                      setErrorMsg(null);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-[#22d3ee]"
                  >
                    {bn ? 'উদাহরণ বসান' : 'Load Example'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputText('');
                      setExtraText('');
                      setOutputText('');
                      setErrorMsg(null);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-300 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{bn ? 'মুছুন' : 'Clear'}</span>
                  </button>
                </div>
              </div>

              <textarea
                id="tool-main-input"
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={activeTool.placeholder}
                className="w-full p-3.5 rounded-xl bg-black/70 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#00ff88] focus:outline-none"
              />

              {activeTool.extraLabel && (
                <div className="space-y-1.5">
                  <label htmlFor="tool-extra-input" className="text-xs font-semibold text-zinc-300">
                    {activeTool.extraLabel}
                  </label>
                  <input
                    id="tool-extra-input"
                    type="text"
                    value={extraText}
                    onChange={(e) => setExtraText(e.target.value)}
                    placeholder={activeTool.extraLabel}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/70 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                  />
                </div>
              )}

              {activeTool.mode === 'gemini' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label htmlFor="tool-lang" className="text-[11px] font-semibold text-zinc-400">
                      {bn ? 'আউটপুট ভাষা' : 'Output Language'}
                    </label>
                    <select
                      id="tool-lang"
                      value={outputLang}
                      onChange={(e) => setOutputLang(e.target.value as 'en' | 'bn' | 'bilingual')}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-black/70 border border-white/15 text-xs text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                    >
                      <option value="en">English</option>
                      <option value="bn">বাংলা (Bengali)</option>
                      <option value="bilingual">English + বাংলা Summary</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="tool-detail" className="text-[11px] font-semibold text-zinc-400">
                      {bn ? 'বিস্তারিত মাত্রা' : 'Response Depth'}
                    </label>
                    <select
                      id="tool-detail"
                      value={detailLevel}
                      onChange={(e) => setDetailLevel(e.target.value as 'concise' | 'balanced' | 'detailed')}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-black/70 border border-white/15 text-xs text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                    >
                      <option value="concise">{bn ? 'সংক্ষিপ্ত ও সরাসরি' : 'Concise & Direct'}</option>
                      <option value="balanced">{bn ? 'ব্যালেন্সড ও কার্যকর' : 'Balanced Practical'}</option>
                      <option value="detailed">{bn ? 'বিস্তারিত বিশ্লেষণ' : 'Detailed Deep-Dive'}</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="submit"
                  disabled={running}
                  className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-60 text-black font-bold text-sm inline-flex items-center justify-center gap-2 ui-3d-btn-emerald"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {running
                      ? bn ? 'প্রসেস হচ্ছে...' : 'Processing...'
                      : activeTool.mode === 'local'
                        ? bn ? 'তাৎক্ষণিক রান করুন' : 'Run Instant Tool'
                        : bn ? 'এআই দিয়ে তৈরি করুন' : 'Generate with AI'}
                  </span>
                </button>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3.5 flex items-start gap-2.5 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {outputText && (
                <div className="rounded-xl bg-black/80 border border-[#00ff88]/30 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0d141c]">
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#00ff88] inline-flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5" />
                      <span>{bn ? 'টুল আউটপুট' : 'TOOL OUTPUT'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOutput}
                      className="min-h-[32px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                    >
                      {copiedOutput ? (
                        <Check className="w-3.5 h-3.5 text-[#00ff88]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedOutput ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি করুন' : 'Copy Output'}</span>
                    </button>
                  </div>
                  <pre className="p-4 text-xs sm:text-sm font-mono-tabular text-zinc-100 whitespace-pre-wrap break-words max-h-[320px] overflow-y-auto leading-relaxed">
                    {outputText}
                  </pre>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );

  if (!fullPage) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#07090b] text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07090b]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{bn ? 'হোম' : 'Home'}</span>
              </button>
            )}
            <span className="text-sm sm:text-lg font-display font-bold tracking-tight text-zinc-100 truncate">
              ANONYMOUS X · AI HUB
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleLang && (
              <button
                type="button"
                onClick={onToggleLang}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Languages className="w-3.5 h-3.5 text-[#22d3ee]" />
                <span>{bn ? 'EN' : 'বাংলা'}</span>
              </button>
            )}
            {onNavigateAdmin && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="min-h-[40px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs sm:text-sm font-semibold ui-3d-btn-emerald whitespace-nowrap shrink-0"
              >
                {bn ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {content}
      </main>
      <AiChatbot lang={lang} variant="floating" />
    </div>
  );
};
