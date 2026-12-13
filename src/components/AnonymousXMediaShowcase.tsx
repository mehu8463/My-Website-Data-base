import React, { useRef, useState } from 'react';
import {
  Download,
  Film,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import emblemBannerImg from '../assets/images/anonymous_x_emblem_banner_1797074383053.jpg';
import hologramDeskImg from '../assets/images/anonymous_x_hologram_desk_1797074383368.jpg';
import cyberVisorImg from '../assets/images/anonymous_x_cyber_visor_1797074385083.jpg';
import vaultPrismImg from '../assets/images/anonymous_x_vault_prism_1797074384954.jpg';
import cyberCommandImg from '../assets/images/cyber_command_center_1797072817703.jpg';
import showcaseVideoUrl from '../assets/videos/anonymous_x_showcase.mp4';
import cyberReelVideoUrl from '../assets/videos/anonymous_x_cyber_reel.mp4';
import type { UiLang } from './AiToolsHub';

interface AnonymousXMediaShowcaseProps {
  lang: UiLang;
}

interface VideoReelItem {
  id: 'showcase' | 'cyber-reel';
  src: string;
  poster: string;
  downloadName: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  duration: string;
}

const VIDEO_REELS: VideoReelItem[] = [
  {
    id: 'showcase',
    src: showcaseVideoUrl,
    poster: emblemBannerImg,
    downloadName: 'ANONYMOUS_X_Brand_Showcase.mp4',
    titleEn: 'ANONYMOUS X Official Brand Film',
    titleBn: 'ANONYMOUS X অফিশিয়াল ব্র্যান্ড ভিডিও',
    descEn:
      '720p HD motion reel featuring the ANONYMOUS X holographic monolith, workstation, titanium shield crest, and vault core.',
    descBn:
      'ANONYMOUS X হলোগ্রাফিক মনোলিথ, সাইবার ওয়ার্কস্টেশন, টাইটেনিয়াম শিল্ড ও ভল্ট কোর নিয়ে তৈরি এইচডি মোশন ভিডিও।',
    duration: '0:12 · MP4 HD',
  },
  {
    id: 'cyber-reel',
    src: cyberReelVideoUrl,
    poster: cyberCommandImg,
    downloadName: 'ANONYMOUS_X_Cyber_Operations_Reel.mp4',
    titleEn: 'ANONYMOUS X Cyber Defense Reel',
    titleBn: 'ANONYMOUS X সাইবার ডিফেন্স রিল',
    descEn:
      'Dynamic walkthrough of the zero-trust operations matrix, neural AI mesh, hardware lock vault, and cyber shield architecture.',
    descBn:
      'জিরো-ট্রাস্ট অপারেশনস ম্যাট্রিক্স, নিউরাল এআই কোর, ভল্ট লক এবং সাইবার ডিফেন্স আর্কিটেকচারের অ্যানিমেটেড ভিডিও।',
    duration: '0:10 · MP4 HD',
  },
];

interface GalleryImageItem {
  id: string;
  src: string;
  downloadName: string;
  alt: string;
  titleEn: string;
  titleBn: string;
  capEn: string;
  capBn: string;
  spanClass: string;
  aspectClass: string;
}

const GALLERY_IMAGES: GalleryImageItem[] = [
  {
    id: 'emblem',
    src: emblemBannerImg,
    downloadName: 'ANONYMOUS_X_Monolith_Shield.jpg',
    alt: 'ANONYMOUS X glowing emerald holographic cyber sphere and obsidian monolith inside dark security vault',
    titleEn: 'ANONYMOUS X Holographic Sphere',
    titleBn: 'ANONYMOUS X হলোগ্রাফিক মনোলিথ',
    capEn: 'Obsidian titanium monolith framed inside an active emerald hexagonal cyber shield.',
    capBn: 'অবসিডিয়ান টাইটেনিয়াম মনোলিথ এবং সবুজ হেক্সাগোনাল সাইবার শিল্ড।',
    spanClass: 'md:col-span-7',
    aspectClass: 'aspect-video',
  },
  {
    id: 'visor',
    src: cyberVisorImg,
    downloadName: 'ANONYMOUS_X_Titanium_Shield.jpg',
    alt: 'Sculpted dark metallic ANONYMOUS X cyber shield crest with glowing emerald lines on basalt pedestal',
    titleEn: 'Sculpted Titanium Crest',
    titleBn: 'টাইটেনিয়াম সাইবার শিল্ড ক্রেস্ট',
    capEn: 'Matte basalt armor shield inlaid with illuminated emerald fiber pathways.',
    capBn: 'ম্যাট টাইটেনিয়াম আর্মার শিল্ড ও এমারেল্ড ফাইবার সার্কিট।',
    spanClass: 'md:col-span-5',
    aspectClass: 'aspect-video md:aspect-[4/3]',
  },
  {
    id: 'prism',
    src: vaultPrismImg,
    downloadName: 'ANONYMOUS_X_Vault_Prism.jpg',
    alt: 'Concentric dark cryptographic metal rings surrounding a glowing emerald glass prism core',
    titleEn: 'Cryptographic Vault Core',
    titleBn: 'ক্রিপ্টোগ্রাফিক প্রিজম কোর',
    capEn: 'Concentric titanium security rings locking a high-energy encryption prism.',
    capBn: 'বহুস্তর বিশিষ্ট ক্রিপ্টোগ্রাফিক রিং ও প্রিজম এনক্রিপশন কোর।',
    spanClass: 'md:col-span-5',
    aspectClass: 'aspect-video md:aspect-[4/3]',
  },
  {
    id: 'desk',
    src: hologramDeskImg,
    downloadName: 'ANONYMOUS_X_Workstation_Studio.jpg',
    alt: 'Cybersecurity studio desk with holographic ANONYMOUS X emerald projection floating over dark monitors',
    titleEn: 'ANONYMOUS X Operations Studio',
    titleBn: 'ANONYMOUS X অপারেশনস স্টুডিও',
    capEn: 'Dual-display cyber command desk projecting the live ANONYMOUS X interface.',
    capBn: 'ডুয়েল-ডিসপ্লে কমান্ড ডেস্ক এবং লাইভ হলোগ্রাফিক প্রজেকশন।',
    spanClass: 'md:col-span-7',
    aspectClass: 'aspect-video',
  },
];

export const AnonymousXMediaShowcase: React.FC<AnonymousXMediaShowcaseProps> = ({ lang }) => {
  const bn = lang === 'bn';
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [selectedReelId, setSelectedReelId] = useState<'showcase' | 'cyber-reel'>('showcase');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<GalleryImageItem | null>(null);

  const activeReel = VIDEO_REELS.find((r) => r.id === selectedReelId) || VIDEO_REELS[0];

  const handleTogglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const handleToggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setIsMuted(vid.muted);
  };

  const handleSwitchReel = (id: 'showcase' | 'cyber-reel') => {
    setSelectedReelId(id);
    setIsPlaying(false);
    window.setTimeout(() => {
      const vid = videoRef.current;
      if (vid) {
        vid.load();
        vid.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }, 60);
  };

  const handleFullscreen = () => {
    const vid = videoRef.current;
    if (vid?.requestFullscreen) {
      vid.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div className="space-y-12">
      {/* 1. HD Video Cinema Showcase */}
      <div className="cyber-glass rounded-3xl overflow-hidden border border-white/15">
        <div className="px-5 sm:px-7 py-4 border-b border-white/10 bg-[#0b1016] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="w-5 h-5 text-[#00ff88] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-display font-bold text-zinc-100 truncate">
                {bn ? activeReel.titleBn : activeReel.titleEn}
              </h3>
              <p className="text-xs text-zinc-400 font-mono-tabular">
                {activeReel.duration} · ANONYMOUS X Motion Studio
              </p>
            </div>
          </div>

          {/* Reel Switcher Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/60 border border-white/10 w-fit shrink-0">
            {VIDEO_REELS.map((reel, idx) => {
              const active = reel.id === selectedReelId;
              return (
                <button
                  key={reel.id}
                  type="button"
                  onClick={() => handleSwitchReel(reel.id)}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#00ff88] text-black font-bold'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {bn ? `ভিডিও ${idx + 1}` : `Video Reel ${idx + 1}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 relative bg-black aspect-video overflow-hidden group">
            <video
              ref={videoRef}
              key={activeReel.src}
              src={activeReel.src}
              poster={activeReel.poster}
              muted={isMuted}
              loop
              playsInline
              controls
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#00ff88] to-transparent cyber-horiz-sweep opacity-80"
            />
          </div>

          <div className="lg:col-span-4 p-5 sm:p-7 flex flex-col justify-between gap-6 bg-[#0a0f15] border-t lg:border-t-0 lg:border-l border-white/10">
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-[0.14em] text-[#22d3ee]">
                {bn ? 'রেন্ডারকৃত এইচডি ব্র্যান্ড ভিডিও' : 'RENDERED HD MOTION REEL'}
              </p>
              <h4 className="text-xl font-display font-bold text-zinc-50">
                {bn ? activeReel.titleBn : activeReel.titleEn}
              </h4>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {bn ? activeReel.descBn : activeReel.descEn}
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="min-h-[44px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 ui-3d-btn-emerald whitespace-nowrap"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  <span>
                    {isPlaying
                      ? bn ? 'বিরতি দিন' : 'Pause'
                      : bn ? 'চালু করুন' : 'Play Video'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-100 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {isMuted ? <VolumeX className="w-4 h-4 text-[#22d3ee]" /> : <Volume2 className="w-4 h-4 text-[#00ff88]" />}
                  <span>
                    {isMuted
                      ? bn ? 'শব্দ চালু' : 'Unmute'
                      : bn ? 'মিউট করুন' : 'Mute'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleFullscreen}
                  className="min-h-[42px] px-3 rounded-xl bg-black/50 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{bn ? 'ফুলস্ক্রিন' : 'Fullscreen'}</span>
                </button>
                <a
                  href={activeReel.src}
                  download={activeReel.downloadName}
                  className="min-h-[42px] px-3 rounded-xl bg-[#22d3ee]/15 hover:bg-[#22d3ee]/25 border border-[#22d3ee]/30 text-xs font-semibold text-[#22d3ee] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{bn ? 'ডাউনলোড MP4' : 'Download MP4'}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Asymmetric Custom ANONYMOUS X Brand Art Gallery */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-[0.14em] text-[#00ff88]">
              {bn ? 'ANONYMOUS X এক্সক্লুসিভ ইমেজ গ্যালারি' : 'CUSTOM ANONYMOUS X BRAND VISUALS'}
            </p>
            <h3 className="text-xl sm:text-2xl font-display font-bold text-zinc-50">
              {bn ? 'অ্যানিমেটেড হাই-রেজোলিউশন ছবি ও ডাউনলোড' : 'Animated Showcase Artwork & Downloads'}
            </h3>
          </div>
          <p className="text-xs text-zinc-400">
            {bn ? 'বড় করে দেখতে বা ডাউনলোড করতে ছবিতে ক্লিক করুন' : 'Click any artwork to inspect full-size or download'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {GALLERY_IMAGES.map((img, idx) => (
            <article
              key={img.id}
              className={`${img.spanClass} cyber-surface ui-3d-card rounded-2xl overflow-hidden group border border-white/10 hover:border-[#00ff88]/45 flex flex-col`}
            >
              <button
                type="button"
                onClick={() => setLightboxImage(img)}
                className={`relative w-full ${img.aspectClass} bg-[#090e14] overflow-hidden text-left block`}
              >
                {!brokenImages[img.id] ? (
                  <img
                    src={img.src}
                    alt={img.alt}
                    loading={idx < 2 ? 'eager' : 'lazy'}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenImages((p) => ({ ...p, [img.id]: true }))}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#0b151e] to-[#07090b] text-center">
                    <ShieldCheck className="w-10 h-10 text-[#00ff88] mb-2" />
                    <p className="text-xs text-zinc-300">{bn ? img.titleBn : img.titleEn}</p>
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#00ff88]/15 via-[#22d3ee]/10 to-transparent cyber-scanbeam"
                  style={{ animationDelay: `${idx * 0.4}s` }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                />

                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-sm sm:text-base font-display font-bold text-zinc-50 truncate">
                      {bn ? img.titleBn : img.titleEn}
                    </h4>
                    <p className="text-xs text-zinc-300 line-clamp-1">
                      {bn ? img.capBn : img.capEn}
                    </p>
                  </div>
                  <span className="shrink-0 w-9 h-9 rounded-xl bg-black/70 border border-white/15 flex items-center justify-center text-zinc-200 group-hover:text-[#00ff88] group-hover:border-[#00ff88]/50">
                    <ImageIcon className="w-4 h-4" />
                  </span>
                </div>
              </button>
            </article>
          ))}
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={bn ? lightboxImage.titleBn : lightboxImage.titleEn}
        >
          <div className="w-full max-w-4xl cyber-glass rounded-2xl overflow-hidden border border-white/15">
            <div className="px-5 py-3.5 border-b border-white/10 bg-[#0b1016] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h4 className="text-base font-display font-bold text-zinc-100 truncate">
                  {bn ? lightboxImage.titleBn : lightboxImage.titleEn}
                </h4>
                <p className="text-xs text-zinc-400 truncate">
                  {bn ? lightboxImage.capBn : lightboxImage.capEn}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxImage.src}
                  download={lightboxImage.downloadName}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{bn ? 'ডাউনলোড' : 'Download'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  aria-label={bn ? 'বন্ধ করুন' : 'Close preview'}
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[76vh] overflow-hidden">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.alt}
                referrerPolicy="no-referrer"
                className="max-h-[76vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
