import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  FileCheck,
  Film,
  KeyRound,
  Languages,
  Link2,
  Lock,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import cyberCommandImg from '../assets/images/cyber_command_center_1797072817703.jpg';
import cyberDefenseImg from '../assets/images/cyber_defense_shield_1797072818656.jpg';
import cyberNeuralImg from '../assets/images/cyber_neural_core_1797072819443.jpg';
import cyberVaultImg from '../assets/images/cyber_vault_lock_1797072818606.jpg';
import { ALL_AI_TOOLS, type AiToolCategoryId } from '../data/aiToolsCatalog';
import { copyTextReliable } from '../lib/shareUrl';
import { AiChatbot } from './AiChatbot';
import { AiToolsHub, type UiLang } from './AiToolsHub';
import { AnonymousXMediaShowcase } from './AnonymousXMediaShowcase';
import { CyberShieldScene } from './CyberShieldScene';
import { LegalDocType, LegalModal } from './LegalModal';
import { WhatsAppSupportButton } from './WhatsAppSupport';

interface HomePageProps {
  isAuthenticated: boolean;
  lang: UiLang;
  onToggleLang: () => void;
  onNavigateAdmin: () => void;
  onNavigateAiTools?: () => void;
}

const FEATURES = [
  {
    num: '01',
    icon: Lock,
    titleEn: 'Cryptographic Link Tokens & Passwords',
    titleBn: 'ক্রিপ্টোগ্রাফিক লিংক ও পাসওয়ার্ড লক',
    descEn:
      'Every temporary link uses a 192-bit unpredictable token with optional scrypt-hashed password protection and brute-force rate limiting.',
    descBn:
      'প্রতিটি টেম্পোরারি লিংক ১৯২-বিট সিকিউর টোকেন ও ঐচ্ছিক পাসওয়ার্ড সুরক্ষার মাধ্যমে তৈরি হয়।',
  },
  {
    num: '02',
    icon: Clock,
    titleEn: 'Server-Enforced Expiry & Purge',
    titleBn: 'স্বয়ংক্রিয় মেয়াদ শেষ ও ফাইল মুছে ফেলা',
    descEn:
      'Choose 1 hour to 7 days or a custom timestamp. Expired links lock immediately on the backend and permanently purge media.',
    descBn:
      '১ ঘণ্টা থেকে ৭ দিন পর্যন্ত সময় নির্ধারণ করুন; মেয়াদ শেষে লিংক বন্ধ ও মিডিয়া অটো-ডিলিট হয়।',
  },
  {
    num: '03',
    icon: ShieldAlert,
    titleEn: 'Ethical Hacking & Defense Tools',
    titleBn: 'এথিক্যাল হ্যাকিং ও ডিফেন্স টুলকিট',
    descEn:
      'Inspect SQLi/XSS markers, verify password hashes, build authorized Nmap audit flags, and review OWASP API security checklists.',
    descBn:
      'হ্যাশ আইডেন্টিফায়ার, নিরাপদ Nmap ফ্ল্যাগ, SQLi/XSS ডিফেন্স ইন্সপেক্টর ও OWASP অডিট টুলস।',
  },
  {
    num: '04',
    icon: Share2,
    titleEn: 'Social Media Creator Engine',
    titleBn: 'সোশ্যাল মিডিয়া কনটেন্ট ও গ্রোথ টুলস',
    descEn:
      'Generate YouTube scripts, Reels hooks, Bangla/English Facebook posts, bio formatters, and character limit audits instantly.',
    descBn:
      'ইউটিউব, রিলস, ফেসবুক পোস্ট, হ্যাশট্যাগ ও বায়ো ফরম্যাট করার সম্পূর্ণ সোশ্যাল মিডিয়া টুলস।',
  },
  {
    num: '05',
    icon: Terminal,
    titleEn: 'Cyber Simulation Studio',
    titleBn: 'সাইবার সিমুলেশন ও অ্যাওয়ারনেস ল্যাব',
    descEn:
      'Generate shareable cyber alert simulation links with matrix rendering, glitch overlays, and safe visit counters.',
    descBn:
      'শেয়ারযোগ্য সাইবার সিমুলেশন লিংক তৈরি করুন ও নিরাপদ এডুকেশনাল ডেমো প্রদর্শন করুন।',
  },
  {
    num: '06',
    icon: Bot,
    titleEn: 'Live AI Chatbot & Daily Tools',
    titleBn: 'লাইভ এআই চ্যাটবট ও দরকারি টুলস',
    descEn:
      'Chat freely in Bengali or English for writing, translation, study, coding, and daily calculations with zero signups required.',
    descBn:
      'বাংলা বা ইংরেজিতে চ্যাটবটের সাথে কথা বলুন—ইমেইল, অনুবাদ, পড়াশোনা ও প্রতিদিনের হিসাব একদম ফ্রি।',
  },
  {
    num: '07',
    icon: Smartphone,
    titleEn: 'Universal Mobile & Touch Ready',
    titleBn: 'মোবাইল ও ডেস্কটপের জন্য অপ্টিমাইজড',
    descEn:
      'Built for smooth iOS Safari, Android Chrome, and desktop sessions with range-buffered playback and responsive touch controls.',
    descBn:
      'অ্যান্ড্রয়েড, আইফোন এবং ডেস্কটপ—সব স্ক্রিনেই দ্রুত ও নির্ভুলভাবে কাজ করার জন্য ডিজাইন করা।',
  },
  {
    num: '08',
    icon: Eye,
    titleEn: 'Consent-First Private Vault',
    titleBn: 'প্রাইভেসি-ফার্স্ট নিরাপদ ভল্ট',
    descEn:
      'Isolated from search engines and public directories with short-lived signed stream tickets and strict admin authentication.',
    descBn:
      'পাবলিক ইনডেক্সিং থেকে সম্পূর্ণ বিচ্ছিন্ন এবং শুধুমাত্র অনুমোদিত অ্যাডমিন নিয়ন্ত্রিত ভল্ট।',
  },
];

const ARCH_SPECS = [
  { labelEn: 'Daily Tools', labelBn: 'দরকারি টুলস', value: `${ALL_AI_TOOLS.length}`, detailEn: 'Curated & Popular', detailBn: 'প্রতিদিনের সেরা টুল' },
  { labelEn: 'AI Chatbot', labelBn: 'এআই চ্যাটবট', value: '24/7 Live', detailEn: 'Bangla & English', detailBn: 'বাংলা ও ইংরেজি' },
  { labelEn: '3D Core Rig', labelBn: '৩ডি সিস্টেম', value: 'ANONYMOUS X', detailEn: 'Computer + Shield', detailBn: 'কম্পিউটার ও শিল্ড' },
  { labelEn: 'Browser Crypto', labelBn: 'ব্রাউজার নিরাপত্তা', value: 'AES-256', detailEn: 'Zero-Upload Privacy', detailBn: 'লোকাল এনক্রিপশন' },
];

function createQuickPassword(length = 20): string {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*-_=+';
  const rand = new Uint32Array(length);
  window.crypto.getRandomValues(rand);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += charset[rand[i] % charset.length];
  }
  return out;
}

function measureEntropy(pwd: string): { bits: number; label: string } {
  let pool = 0;
  if (/[a-z]/.test(pwd)) pool += 26;
  if (/[A-Z]/.test(pwd)) pool += 26;
  if (/[0-9]/.test(pwd)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pwd)) pool += 32;
  const bits = pwd.length && pool ? Math.round(pwd.length * Math.log2(pool)) : 0;
  const label = bits >= 80 ? 'Hardened' : bits >= 60 ? 'Strong' : bits >= 40 ? 'Moderate' : 'Weak';
  return { bits, label };
}

const CYBER_VISUALS = [
  {
    id: 'command',
    src: cyberCommandImg,
    alt: 'Dark cybersecurity operations command room with floating emerald and cyan holographic network topology',
    code: 'NODE 01 · COMMAND GRID',
    titleEn: 'Zero-Trust Operations Matrix',
    titleBn: 'জিরো-ট্রাস্ট অপারেশনস ম্যাট্রিক্স',
    capEn: 'Isolated telemetry routing with ephemeral cryptographic session isolation.',
    capBn: 'এন্ড-টু-এন্ড সেশন আইসোলেশন ও নিরাপদ টেলিমেট্রি রাউটিং।',
    aspect: 'aspect-video',
  },
  {
    id: 'neural',
    src: cyberNeuralImg,
    alt: '3D obsidian glass artificial intelligence neural processor core with emerald fiber-optic pathways',
    code: 'NODE 02 · NEURAL CHAT & TOOLS',
    titleEn: 'Smart AI Chatbot & Daily Assistant',
    titleBn: 'স্মার্ট এআই চ্যাটবট ও প্রতিদিনের টুলস',
    capEn: 'Real-time AI assistant for everyday translation, writing, study, and cyber safety.',
    capBn: 'অনুবাদ, লেখালেখি, পড়াশোনা এবং দৈনন্দিন কাজের জন্য তাৎক্ষণিক এআই সহায়তা।',
    aspect: 'aspect-video',
  },
  {
    id: 'vault',
    src: cyberVaultImg,
    alt: 'High-security digital vault lock mechanism with glowing cyan micro-circuits and laser scan',
    code: 'NODE 03 · VAULT LOCK',
    titleEn: 'Hardware-Random Key Vaults',
    titleBn: 'হার্ডওয়্যার-র‍্যান্ডম কি ভল্ট',
    capEn: '192-bit token entropy, scrypt link verification, and automated disk purge.',
    capBn: '১৯২-বিট টোকেন এনট্রপি এবং সময়সীমা শেষে অটোমেটিক ফাইল পার্জ।',
    aspect: 'aspect-[4/3]',
  },
  {
    id: 'shield',
    src: cyberDefenseImg,
    alt: 'Layered hexagonal cyber defense glass shields deflecting incoming attack pulses',
    code: 'NODE 04 · ETHICAL DEFENSE',
    titleEn: 'Ethical Defense Perimeter',
    titleBn: 'এথিক্যাল ডিফেন্স পেরিমিটার',
    capEn: 'Phishing URL sanitization, OWASP defensive audits, and brute-force protection.',
    capBn: 'ফিশিং ইউআরএল ক্লিনার, পেলোড অডিট এবং অ্যাডভান্সড রেট লিমিটিং।',
    aspect: 'aspect-[4/3]',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  isAuthenticated,
  lang,
  onToggleLang,
  onNavigateAdmin,
  onNavigateAiTools,
}) => {
  const bn = lang === 'bn';
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [hubCategory, setHubCategory] = useState<AiToolCategoryId | 'all'>('all');
  const heroTiltRef = React.useRef<HTMLDivElement | null>(null);

  const handleHeroTiltMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = heroTiltRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--ry', `${(nx * 6).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${(-ny * 5).toFixed(2)}deg`);
  };

  const handleHeroTiltLeave = () => {
    const el = heroTiltRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  // Interactive Homepage Cyber Lab state
  const [labTab, setLabTab] = useState<'password' | 'hash' | 'url'>('password');
  const [labPassword, setLabPassword] = useState(() => createQuickPassword(20));
  const [hashSource, setHashSource] = useState('ANONYMOUS X | TEMP MEDIA');
  const [sha256Hex, setSha256Hex] = useState('');
  const [urlSample, setUrlSample] = useState('https://example.com/verify?utm_source=social&fbclid=123');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pwdScore = useMemo(() => measureEntropy(labPassword), [labPassword]);

  useEffect(() => {
    let active = true;
    const bytes = new TextEncoder().encode(hashSource);
    window.crypto.subtle
      .digest('SHA-256', bytes)
      .then((buf) => {
        if (!active) return;
        const hex = Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        setSha256Hex(hex);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hashSource]);

  const urlAudit = useMemo(() => {
    const raw = urlSample.trim();
    if (!raw) return null;
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(candidate);
      const clean = new URL(parsed.toString());
      const removed: string[] = [];
      Array.from(clean.searchParams.keys()).forEach((k) => {
        const lower = k.toLowerCase();
        if (lower.startsWith('utm_') || lower === 'fbclid' || lower === 'gclid' || lower === 'igshid') {
          removed.push(k);
          clean.searchParams.delete(k);
        }
      });
      const warnings: string[] = [];
      if (parsed.protocol !== 'https:') warnings.push(`Unencrypted scheme (${parsed.protocol})`);
      if (parsed.username || parsed.password) warnings.push('Embedded @ credentials detected');
      if (parsed.hostname.includes('xn--')) warnings.push('Punycode homograph domain (xn--)');
      return {
        valid: true as const,
        host: parsed.hostname,
        https: parsed.protocol === 'https:',
        warnings,
        removedCount: removed.length,
        cleanUrl: clean.toString(),
      };
    } catch {
      return { valid: false as const };
    }
  }, [urlSample]);

  const handleCopy = async (id: string, value: string) => {
    if (!value) return;
    const ok = await copyTextReliable(value);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const jumpToCategory = (cat: AiToolCategoryId | 'all') => {
    setHubCategory(cat);
    scrollToSection('ai-tools-section');
  };

  const categoryCounts = useMemo(() => {
    const map: Record<AiToolCategoryId, number> = {
      daily_ai: 0,
      social: 0,
      ethical_cyber: 0,
      daily_utils: 0,
    };
    ALL_AI_TOOLS.forEach((tool) => {
      map[tool.category] = (map[tool.category] || 0) + 1;
    });
    return map;
  }, []);

  const QUICK_SUITES: {
    id: AiToolCategoryId;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    titleEn: string;
    titleBn: string;
    subEn: string;
    subBn: string;
    count: string;
  }[] = [
    {
      id: 'daily_ai',
      icon: Sparkles,
      accent: 'text-[#00ff88]',
      titleEn: 'Daily AI Assistant',
      titleBn: 'প্রতিদিনের এআই টুলস',
      subEn: 'Bangla-English translator, email writer, CV, study, grammar & coding',
      subBn: 'বাংলা অনুবাদ, ইমেইল, সিভি, সারাংশ, পড়াশোনা ও কোডিং হেল্প',
      count: bn ? `${categoryCounts.daily_ai} টুলস` : `${categoryCounts.daily_ai} Tools`,
    },
    {
      id: 'social',
      icon: Share2,
      accent: 'text-[#22d3ee]',
      titleEn: 'Social Media Tools',
      titleBn: 'সোশ্যাল মিডিয়া টুলস',
      subEn: 'Facebook captions, YouTube scripts, Reels hooks, hashtags & bios',
      subBn: 'ফেসবুক ক্যাপশন, ইউটিউব, রিলস স্ক্রিপ্ট, হ্যাশট্যাগ ও বায়ো',
      count: bn ? `${categoryCounts.social} টুলস` : `${categoryCounts.social} Tools`,
    },
    {
      id: 'ethical_cyber',
      icon: ShieldAlert,
      accent: 'text-[#00ff88]',
      titleEn: 'Ethical Cyber & Safety',
      titleBn: 'সাইবার ও এথিক্যাল হ্যাকিং',
      subEn: 'Strong passwords, scam & phishing link checker, SHA-256 & coach',
      subBn: 'পাসওয়ার্ড, ফিশিং লিংক চেকার, হ্যাশ ও এথিক্যাল হ্যাকিং গাইড',
      count: bn ? `${categoryCounts.ethical_cyber} টুলস` : `${categoryCounts.ethical_cyber} Tools`,
    },
    {
      id: 'daily_utils',
      icon: Calculator,
      accent: 'text-[#22d3ee]',
      titleEn: 'Daily Calculators & Utils',
      titleBn: 'দৈনন্দিন হিসাব ও ইউটিলিটি',
      subEn: 'Word counter, discount, profit margin, loan EMI, BMI & Wi-Fi QR',
      subBn: 'শব্দ গণনা, ডিসকাউন্ট, লাভের হিসাব, EMI কিস্তি ও BMI',
      count: bn ? `${categoryCounts.daily_utils} টুলস` : `${categoryCounts.daily_utils} Tools`,
    },
  ];

  return (
    <div className="min-h-screen bg-[#07090b] text-zinc-100 flex flex-col">
      {/* Modern 3-Zone Top Bar with EN/বাংলা Toggle */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07090b]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-base sm:text-lg font-display font-bold tracking-tight ax-shimmer-text whitespace-nowrap shrink-0"
          >
            ANONYMOUS X
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-zinc-400">
            <a
              href="#cyber-visuals-section"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('cyber-visuals-section');
              }}
              className="text-[#22d3ee] hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Film className="w-4 h-4" />
              <span>{bn ? 'ভিডিও ও ছবি' : 'Videos & Media'}</span>
            </a>
            <a
              href="#ai-chatbot-section"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('ai-chatbot-section');
              }}
              className="text-[#00ff88] hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Bot className="w-4 h-4" />
              <span>{bn ? 'এআই চ্যাটবট' : 'AI Chatbot'}</span>
            </a>
            <a
              href="#ai-tools-section"
              onClick={(e) => {
                e.preventDefault();
                jumpToCategory('all');
              }}
              className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              {bn ? 'দরকারি এআই টুলস' : 'Daily AI Tools'}
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label="Toggle language between English and Bengali"
              className="min-h-[40px] px-3 rounded-xl bg-[#131b24] hover:bg-[#19232f] border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 ui-3d-btn whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5 text-[#22d3ee]" />
              <span>{bn ? 'EN' : 'বাংলা'}</span>
            </button>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs sm:text-sm font-semibold ui-3d-btn-emerald whitespace-nowrap shrink-0"
            >
              {isAuthenticated
                ? bn ? 'ড্যাশবোর্ড' : 'Dashboard'
                : bn ? 'অ্যাডমিন লগইন' : 'Admin Login'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section featuring 3D Cyber Computer + Shield */}
        <section className="relative overflow-hidden border-b border-white/10 ui-3d-stage">
          <div aria-hidden="true" className="absolute inset-0 cyber-grid-bg opacity-70 pointer-events-none" />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-56 cyber-3d-ceiling-grid opacity-75 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-80 cyber-3d-horizon-grid opacity-90 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute top-16 left-10 w-36 h-36 rounded-2xl border border-[#00ff88]/20 bg-[#00ff88]/[0.03] [transform:perspective(700px)_rotateX(34deg)_rotateY(28deg)_rotateZ(-14deg)] shadow-[0_24px_60px_rgba(0,255,136,0.12)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute bottom-24 right-8 w-44 h-44 rounded-3xl border border-[#22d3ee]/20 bg-[#22d3ee]/[0.03] [transform:perspective(700px)_rotateX(-28deg)_rotateY(-24deg)_rotateZ(12deg)] shadow-[0_24px_60px_rgba(34,211,238,0.12)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(34,211,238,0.16)_0%,rgba(0,255,136,0.10)_38%,transparent_72%)] pointer-events-none"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:py-14 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-3">
                  <p className="text-xs sm:text-sm font-medium tracking-[0.16em] text-[#22d3ee]">
                    {bn
                      ? 'এথিক্যাল সাইবার ওয়ার্কস্টেশন · বাংলা ও ইংরেজি'
                      : 'ETHICAL CYBER WORKSTATION · ENGLISH & বাংলা'}
                  </p>
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-extrabold tracking-tight leading-[1.08]">
                    <span className="ax-shimmer-text inline-block">ANONYMOUS X</span>
                    <span className="block text-[#00ff88] mt-1 cyber-float-slow">
                      {bn ? 'সাইবার এআই ভল্ট' : 'CYBER AI SUITE'}
                    </span>
                  </h1>
                  <p className="text-base sm:text-lg font-semibold tracking-wide text-zinc-200">
                    {bn ? 'প্রাইভেসি ফার্স্ট। পূর্ণ নিয়ন্ত্রণ সবসময়।' : 'PRIVACY FIRST. CONTROL ALWAYS.'}
                  </p>
                </div>

                <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                  {bn
                    ? 'দৈনন্দিন জীবনে প্রয়োজনীয় সেরা ফ্রি এআই টুলস, স্মার্ট এআই চ্যাটবট, এইচডি ভিডিও ও ছবি, এথিক্যাল সাইবার নিরাপত্তা এবং ANONYMOUS X ৩ডি শিল্ড ওয়ার্কস্টেশন — সব একসাথে।'
                    : 'Use practical everyday AI tools, a live bilingual AI Chatbot, HD ANONYMOUS X motion reels & visuals, ethical cyber tools, and the interactive 3D Shield workstation.'}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToSection('ai-chatbot-section')}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-sm inline-flex items-center justify-center gap-2 ui-3d-btn-emerald whitespace-nowrap shrink-0"
                  >
                    <Bot className="w-4 h-4" />
                    <span>{bn ? 'এআই চ্যাটবট চালু করুন' : 'OPEN AI CHATBOT'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('cyber-visuals-section')}
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-[#131b24] hover:bg-[#19232f] text-zinc-100 border border-[#22d3ee]/30 font-semibold text-sm inline-flex items-center justify-center gap-2 ui-3d-btn whitespace-nowrap shrink-0"
                  >
                    <Film className="w-4 h-4 text-[#22d3ee]" />
                    <span>{bn ? 'ভিডিও ও ছবি দেখুন' : 'WATCH ANONYMOUS X'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateAdmin}
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-black/50 hover:bg-white/10 text-zinc-200 border border-white/10 font-semibold text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>{bn ? 'অ্যাডমিন' : 'ADMIN'}</span>
                    <ArrowRight className="w-4 h-4 text-[#00ff88]" />
                  </button>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                  <span>{bn ? 'বাংলা ও ইংরেজি চ্যাটবট' : 'Bilingual AI Chatbot'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{bn ? 'ANONYMOUS X ৩ডি শিল্ড' : 'ANONYMOUS X 3D Shield'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{bn ? 'প্রতিদিনের সেরা টুলস' : 'Everyday Popular Tools'}</span>
                </div>
              </div>

              <div
                className="lg:col-span-6 ui-3d-stage"
                onMouseMove={handleHeroTiltMove}
                onMouseLeave={handleHeroTiltLeave}
              >
                <div
                  ref={heroTiltRef}
                  className="cyber-glass ui-3d-tilt-panel rounded-3xl p-4 sm:p-5 relative overflow-hidden border border-[#22d3ee]/30"
                >
                  <div className="flex items-center justify-between px-2 pb-2 text-[11px] font-mono-tabular text-zinc-400 border-b border-white/10">
                    <span className="text-[#00ff88]">AEGIS_SHIELD_3D // ANONYMOUS X</span>
                    <span>{bn ? 'ঘোরাতে ড্র্যাগ বা ট্যাপ করুন' : 'DRAG ORBIT · TAP PULSE'}</span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#00ff88] to-transparent cyber-horiz-sweep opacity-85"
                  />
                  <CyberShieldScene lang={lang} />
                </div>
              </div>
            </div>

            {/* Modern 4-Column Quick Suite Command Dock */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ui-3d-stage">
              {QUICK_SUITES.map((suite) => {
                const Icon = suite.icon;
                return (
                  <button
                    key={suite.titleEn}
                    type="button"
                    onClick={() => jumpToCategory(suite.id)}
                    className="text-left cyber-glass ui-3d-card rounded-2xl p-5 space-y-2.5 border border-white/10 hover:border-[#00ff88]/45 group"
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`w-5 h-5 ${suite.accent}`} />
                      <span className="font-mono-tabular text-[11px] text-zinc-300 font-semibold">
                        {suite.count}
                      </span>
                    </div>
                    <h2 className="text-base font-display font-bold text-zinc-100 group-hover:text-[#00ff88] transition-colors">
                      {bn ? suite.titleBn : suite.titleEn}
                    </h2>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {bn ? suite.subBn : suite.subEn}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* 4-Column 3D Architecture Metrics Plinth Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 ui-3d-stage">
              {ARCH_SPECS.map((spec) => (
                <div key={spec.labelEn} className="cyber-surface ui-3d-plinth rounded-2xl p-4 sm:p-5 space-y-1 border border-white/10 hover:border-[#22d3ee]/40">
                  <p className="text-xs text-zinc-400">{bn ? spec.labelBn : spec.labelEn}</p>
                  <p className="text-xl sm:text-2xl font-display font-bold font-mono-tabular text-[#00ff88]">
                    {spec.value}
                  </p>
                  <p className="text-xs text-zinc-500">{bn ? spec.detailBn : spec.detailEn}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Kinetic ANONYMOUS X Brand Marquee Strip */}
          <div className="ax-marquee-wrap border-t border-white/10 bg-[#05080b]/90 py-3 overflow-hidden select-none">
            <div className="ax-marquee-track text-xs sm:text-sm font-display font-semibold tracking-[0.18em] text-zinc-300">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-8 pr-8 whitespace-nowrap">
                  <span className="text-[#00ff88]">ANONYMOUS X</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span>{bn ? 'স্মার্ট এআই চ্যাটবট' : 'BILINGUAL AI CHATBOT'}</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="text-[#22d3ee]">{bn ? 'এইচডি ব্র্যান্ড ভিডিও ও ছবি' : 'HD MOTION VIDEO & VISUALS'}</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span>{bn ? '৩ডি সাইবার শিল্ড' : '3D CYBER SHIELD OS'}</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span>{bn ? 'প্রতিদিনের সেরা এআই টুলস' : 'CURATED DAILY AI TOOLS'}</span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ANONYMOUS X Video Cinema, Custom Artwork & Cyber Visuals */}
        <section
          id="cyber-visuals-section"
          className="relative overflow-hidden bg-[#06080b] border-b border-white/10 py-14 sm:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/3 w-96 h-96 rounded-full bg-[#00ff88]/10 blur-[120px] cyber-pulse-glow"
          />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-medium tracking-[0.16em] text-[#22d3ee]">
                  {bn ? 'ANONYMOUS X মোশন স্টুডিও ও ভিজ্যুয়ালস' : 'ANONYMOUS X MOTION STUDIO & VISUALS'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-zinc-50">
                  {bn ? 'ANONYMOUS X ভিডিও রিল ও অ্যানিমেটেড ছবি' : 'ANONYMOUS X Video Reels & Animated Artwork'}
                </h2>
                <p className="text-sm sm:text-base text-zinc-400">
                  {bn
                    ? 'ANONYMOUS X-এর নিজস্ব তৈরি এইচডি ভিডিও, হলোগ্রাফিক ছবি এবং ইন্টারঅ্যাক্টিভ সাইবার ভিজ্যুয়াল গ্যালারি দেখুন ও ডাউনলোড করুন।'
                    : 'Watch and download custom-rendered ANONYMOUS X HD motion videos alongside bespoke cyber artwork and animated telemetry visuals.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => jumpToCategory('all')}
                className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-[#00ff88] inline-flex items-center gap-1.5 self-start md:self-auto whitespace-nowrap"
              >
                <span>{bn ? 'সব প্রয়োজনীয় টুলস দেখুন' : 'Explore Daily AI Tools'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <AnonymousXMediaShowcase lang={lang} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {CYBER_VISUALS.map((vis, idx) => (
                <article
                  key={vis.id}
                  className="cyber-surface ui-3d-card rounded-2xl overflow-hidden group border border-white/10 hover:border-[#00ff88]/40"
                >
                  <div className={`relative w-full ${vis.aspect} bg-[#090e14] overflow-hidden`}>
                    {!brokenImages[vis.id] ? (
                      <img
                        src={vis.src}
                        alt={vis.alt}
                        loading={idx < 2 ? 'eager' : 'lazy'}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [vis.id]: true }))}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#0b151e] to-[#07090b] text-center">
                        <ShieldCheck className="w-10 h-10 text-[#00ff88] mb-2" />
                        <p className="text-xs font-mono-tabular text-[#22d3ee]">{vis.code}</p>
                      </div>
                    )}

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#00ff88]/15 via-[#22d3ee]/10 to-transparent cyber-scanbeam"
                      style={{ animationDelay: `${idx * 0.45}s` }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090b] via-transparent to-black/20"
                    />
                    <span className="absolute top-3.5 left-3.5 text-[11px] font-mono-tabular tracking-wider text-[#00ff88] bg-black/75 border border-[#00ff88]/30 px-2.5 py-1 rounded-md backdrop-blur-sm">
                      {vis.code}
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 space-y-1.5">
                    <h3 className="text-lg font-display font-bold text-zinc-100 group-hover:text-[#00ff88] transition-colors">
                      {bn ? vis.titleBn : vis.titleEn}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                      {bn ? vis.capBn : vis.capEn}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Live Interactive AI Chatbot Section */}
        <section id="ai-chatbot-section" className="bg-[#06090d] border-b border-white/10 py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium tracking-[0.16em] text-[#00ff88]">
                {bn ? 'তাৎক্ষণিক স্মার্ট এআই চ্যাটবট' : 'LIVE BILINGUAL AI ASSISTANT'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-zinc-50">
                {bn
                  ? 'যেকোনো প্রশ্ন করুন বাংলা বা ইংরেজিতে'
                  : 'Ask Anything in Bengali or English'}
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                {bn
                  ? 'দরকারি ইমেইল বা আবেদনপত্র লেখা, ফেসবুক পোস্ট, পড়াশোনা, কোডিং সমস্যা কিংবা সাইবার নিরাপত্তা—যেকোনো বিষয়ে চ্যাটবটের সাথে সরাসরি কথা বলুন।'
                  : 'Get instant answers for daily emails, social captions, translation, math/study help, coding fixes, and practical cyber safety guidance.'}
              </p>
              <div className="cyber-surface rounded-2xl p-4 sm:p-5 space-y-2.5 text-xs text-zinc-300">
                <p className="font-semibold text-[#22d3ee]">
                  {bn ? 'চ্যাটবট দিয়ে যা যা করতে পারবেন:' : 'Popular everyday tasks:'}
                </p>
                <ul className="space-y-1.5 text-zinc-400">
                  <li>• {bn ? 'বাংলা ও ইংরেজিতে ইমেইল, সিভি এবং আবেদনপত্র তৈরি' : 'Write clean emails, applications, and CV points'}</li>
                  <li>• {bn ? 'সহজ ভাষায় অংক, বিজ্ঞান ও ইংরেজি গ্রামার বোঝা' : 'Understand math, coding, and grammar step-by-step'}</li>
                  <li>• {bn ? 'ফিশিং, পাসওয়ার্ড ও অনলাইন নিরাপত্তা পরামর্শ' : 'Check suspicious messages & learn online safety'}</li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-7">
              <AiChatbot lang={lang} variant="inline" />
            </div>
          </div>
        </section>

        {/* Curated Everyday Working AI, Social & Ethical Cyber Tools Hub */}
        <section id="ai-tools-section" className="bg-[#070a0e] border-b border-white/10 py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <AiToolsHub
              lang={lang}
              externalCategory={hubCategory}
              onExternalCategoryChange={setHubCategory}
              onOpenFullHub={onNavigateAiTools}
            />
          </div>
        </section>

        {/* Interactive Public Cyber Security Lab */}
        <section id="cyber-lab-section" className="bg-[#080b0f] border-b border-white/10 py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-medium tracking-[0.16em] text-[#22d3ee]">
                  {bn ? 'তাৎক্ষণিক ক্লায়েন্ট-সাইড সাইবার ল্যাব' : 'INTERACTIVE CLIENT-SIDE CYBER LAB'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-zinc-50">
                  {bn ? 'ক্রিপ্টোগ্রাফি ও লিংক সেফটি লাইভ পরীক্ষা করুন' : 'Test Cryptographic & Link Hygiene Tools Live'}
                </h2>
                <p className="text-sm sm:text-base text-zinc-400">
                  {bn
                    ? 'প্রতিটি চেক আপনার ব্রাউজারের ভেতরেই রান হয় — কোনো তথ্য বাইরে পাঠানো বা সংরক্ষণ করা হয় না।'
                    : 'Every check executes locally inside your browser using native Web Crypto APIs — nothing you type is ever transmitted or stored.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-black/50 border border-white/10 w-fit">
                {[
                  { id: 'password' as const, label: bn ? 'পাসওয়ার্ড এনট্রপি' : 'Password Entropy', icon: KeyRound },
                  { id: 'hash' as const, label: bn ? 'SHA-256 হ্যাশ' : 'SHA-256 Digest', icon: FileCheck },
                  { id: 'url' as const, label: bn ? 'লিংক ইন্সপেক্টর' : 'URL Inspector', icon: Link2 },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = labTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setLabTab(t.id)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#00ff88] text-black font-bold'
                          : 'text-zinc-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cyber-surface rounded-2xl p-5 sm:p-8">
              {labTab === 'password' && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-zinc-100">
                        {bn ? 'ক্রিপ্টোগ্রাফিক পাসওয়ার্ড ও এনট্রপি বিশ্লেষক' : 'Cryptographic Password & Entropy Analyzer'}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {bn ? 'হার্ডওয়্যার র‍্যান্ডমনেস ব্যবহার করে সরাসরি ব্রাউজারে তৈরি।' : 'Generated locally using hardware-backed browser randomness.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLabPassword(createQuickPassword(20))}
                      className="min-h-[42px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 ui-3d-btn-emerald whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{bn ? 'নতুন ২০-অক্ষরের পাসওয়ার্ড' : 'New 20-Char Key'}</span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={labPassword}
                      onChange={(e) => setLabPassword(e.target.value)}
                      aria-label="Password strength input"
                      className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy('lab-pwd', labPassword)}
                      className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {copiedId === 'lab-pwd' ? (
                        <Check className="w-4 h-4 text-[#00ff88]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedId === 'lab-pwd' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs pt-1">
                    <span className="text-zinc-400">
                      {bn ? 'এনট্রপি: ' : 'Entropy: '}
                      <strong className="font-mono-tabular text-[#00ff88]">{pwdScore.bits} bits</strong>
                    </span>
                    <span className="text-zinc-400">
                      {bn ? 'রেটিং: ' : 'Rating: '}
                      <strong
                        className={
                          pwdScore.label === 'Weak'
                            ? 'text-rose-400'
                            : pwdScore.label === 'Moderate'
                            ? 'text-amber-400'
                            : 'text-[#00ff88]'
                        }
                      >
                        {pwdScore.label}
                      </strong>
                    </span>
                    <span className="text-zinc-400">
                      {bn ? 'দৈর্ঘ্য: ' : 'Length: '}
                      <strong className="font-mono-tabular text-zinc-200">{labPassword.length}</strong>
                    </span>
                  </div>
                </div>
              )}

              {labTab === 'hash' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold text-zinc-100">
                      {bn ? 'রিয়েল-টাইম SHA-256 ক্রিপ্টোগ্রাফিক হ্যাশ' : 'Real-Time SHA-256 Cryptographic Fingerprint'}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {bn ? 'ওয়েব ক্রিপ্টো SHA-256 ব্যবহার করে মুহূর্তেই হিসাব করা হয়।' : 'Computed instantly in your browser using Web Crypto SHA-256 hashing.'}
                    </p>
                  </div>

                  <input
                    type="text"
                    value={hashSource}
                    onChange={(e) => setHashSource(e.target.value)}
                    placeholder={bn ? 'হ্যাশ তৈরি করতে যেকোনো টেক্সট লিখুন...' : 'Type text to compute SHA-256 hash...'}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                  />

                  <div className="rounded-xl bg-black/70 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#22d3ee]">SHA-256 HEX DIGEST</p>
                      <p className="font-mono-tabular text-xs text-zinc-200 break-all mt-1">
                        {sha256Hex}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('lab-hash', sha256Hex)}
                      className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center"
                    >
                      {copiedId === 'lab-hash' ? (
                        <Check className="w-3.5 h-3.5 text-[#00ff88]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === 'lab-hash' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'হ্যাশ কপি' : 'Copy Hash'}</span>
                    </button>
                  </div>
                </div>
              )}

              {labTab === 'url' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold text-zinc-100">
                      {bn ? 'লিংক নিরাপত্তা ও ট্র্যাকার রিমুভার' : 'Link Safety & Tracker Stripper'}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {bn ? 'লিংক ওপেন না করেই ফিশিং ঝুঁকি ও ট্র্যাকিং প্যারামিটার আলাদা করুন।' : 'Parse suspicious links locally for phishing markers and strip ad tracking parameters without opening the page.'}
                    </p>
                  </div>

                  <input
                    type="text"
                    value={urlSample}
                    onChange={(e) => setUrlSample(e.target.value)}
                    placeholder={bn ? 'পরীক্ষা করার জন্য যেকোনো লিংক পেস্ট করুন...' : 'Paste any URL to inspect...'}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
                  />

                  {urlAudit && urlAudit.valid && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          {urlAudit.https ? (
                            <CheckCircle2 className="w-4 h-4 text-[#00ff88]" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-rose-400" />
                          )}
                          <span className={urlAudit.https ? 'text-[#00ff88]' : 'text-rose-300'}>
                            {urlAudit.https
                              ? bn ? 'HTTPS এনক্রিপ্টেড' : 'HTTPS Encrypted'
                              : bn ? 'HTTPS ছাড়া লিংক' : 'Non-HTTPS Scheme'}
                          </span>
                        </span>
                        <span className="text-zinc-400">
                          Host: <strong className="font-mono-tabular text-[#22d3ee]">{urlAudit.host}</strong>
                        </span>
                        <span className="text-zinc-400">
                          {bn ? 'ট্র্যাকার সরানো হয়েছে: ' : 'Trackers stripped: '}
                          <strong className="font-mono-tabular text-zinc-100">{urlAudit.removedCount}</strong>
                        </span>
                      </div>

                      {urlAudit.warnings.length > 0 && (
                        <p className="text-xs text-rose-300">
                          Risk flags: {urlAudit.warnings.join(' · ')}
                        </p>
                      )}

                      <div className="rounded-xl bg-black/70 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="font-mono-tabular text-xs text-zinc-200 break-all">
                          {urlAudit.cleanUrl}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopy('lab-url', urlAudit.cleanUrl)}
                          className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center"
                        >
                          {copiedId === 'lab-url' ? (
                            <Check className="w-3.5 h-3.5 text-[#00ff88]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === 'lab-url' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'পরিচ্ছন্ন লিংক কপি' : 'Copy Clean URL'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="features-section" className="bg-[#0a0d11] py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium tracking-[0.16em] text-[#22d3ee]">
                {bn ? 'সিস্টেম আর্কিটেকচার' : 'SYSTEM ARCHITECTURE'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-zinc-50">
                {bn
                  ? 'নিরাপদ মিডিয়া শেয়ারিং, এথিক্যাল ও সোশ্যাল টুলস'
                  : 'Built for Controlled Distribution & Ethical Cyber Utilities'}
              </h2>
              <p className="text-sm sm:text-base text-zinc-400">
                {bn
                  ? 'প্রতিটি আপলোড পাবলিক সার্চ থেকে সম্পূর্ণ গোপন থাকে এবং অ্যাডমিন কনসোল থেকে নিয়ন্ত্রণ করা যায়।'
                  : 'Every upload stays isolated from public search engines until you generate an explicit, revocable link — paired with built-in cryptography, ethical security checks, and social media tools.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.num}
                    className="cyber-surface ui-3d-card rounded-2xl p-6 space-y-3 hover:border-[#00ff88]/35"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-xs text-[#22d3ee]">
                        {feat.num}
                      </span>
                      <Icon className="w-5 h-5 text-[#00ff88]" />
                    </div>
                    <h3 className="text-base font-semibold text-zinc-100">
                      {bn ? feat.titleBn : feat.titleEn}
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      {bn ? feat.descBn : feat.descEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security & Ethical Disclosure */}
        <section id="security-section" className="border-t border-white/10 py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="cyber-surface rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-8 space-y-2">
                <h2 className="text-xl sm:text-2xl font-display font-bold text-zinc-100">
                  {bn
                    ? 'অনুমোদিত ব্যবহার ও এথিক্যাল সাইবার নীতিমালা'
                    : 'Authorized Media & Ethical Security Boundaries'}
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  {bn
                    ? 'সব নিরাপত্তা ও এথিক্যাল হ্যাকিং টুল শুধুমাত্র নিজস্ব সিস্টেম অডিট, শিক্ষামূলক অনুশীলন এবং ডিফেন্সিভ বিশ্লেষণের জন্য তৈরি।'
                    : 'Intended strictly for personally owned systems, authorized security education, consent-authorized media, and defensive local cryptographic utilities.'}
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200 transition-colors"
                >
                  {bn ? 'ব্যবহারের শর্তাবলি' : 'Terms of Use'}
                </button>
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-zinc-200 transition-colors"
                >
                  {bn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* WhatsApp Support Section */}
        <section id="support-section" className="pb-14 sm:pb-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <WhatsAppSupportButton variant="card" />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#050709] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <p className="font-display font-bold text-base text-zinc-100">
                ANONYMOUS X | TEMP MEDIA
              </p>
              <p className="text-xs tracking-wider text-[#00ff88]">
                {bn ? 'প্রাইভেসি ফার্স্ট। পূর্ণ নিয়ন্ত্রণ সবসময়।' : 'PRIVACY FIRST. CONTROL ALWAYS.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm text-zinc-400">
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="hover:text-zinc-100 transition-colors min-h-[44px]"
              >
                {bn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy'}
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="hover:text-zinc-100 transition-colors min-h-[44px]"
              >
                {bn ? 'শর্তাবলি' : 'Terms of Use'}
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('contact')}
                className="hover:text-zinc-100 transition-colors min-h-[44px]"
              >
                {bn ? 'যোগাযোগ' : 'Contact Us'}
              </button>
              <WhatsAppSupportButton variant="compact" />
            </div>
          </div>

          <div className="border-t border-white/5 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
            <p>© {new Date().getFullYear()} ANONYMOUS X | TEMP MEDIA. All rights reserved.</p>
            <p>
              {bn
                ? 'ব্যক্তিগত ও অনুমোদিত ডিজিটাল ব্যবহারের জন্য।'
                : 'For personally owned or consent-authorized temporary media & ethical utilities only.'}
            </p>
          </div>
        </div>
      </footer>

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
      <AiChatbot lang={lang} variant="floating" />
    </div>
  );
};
