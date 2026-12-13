import React, { useCallback, useEffect, useState } from 'react';
import { User, signOut } from 'firebase/auth';
import {
  Activity,
  FolderLock,
  Home,
  Languages,
  LayoutDashboard,
  Link2,
  LogOut,
  Mail,
  Settings,
  ShieldCheck,
  Terminal,
  Upload,
} from 'lucide-react';
import { setStoredCustomDomain } from '../lib/shareUrl';
import { adminApi } from '../lib/api';
import { auth } from '../lib/firebase';
import {
  deleteMediaFromFirestore,
  deleteSharingLinkFromFirestore,
  deleteSimulationFromFirestore,
  ensureAdminProfileInFirestore,
  syncAccessLogsToFirestore,
  syncMediaToFirestore,
  syncSharingLinkToFirestore,
  syncSimulationToFirestore,
} from '../lib/firestoreSync';
import {
  AccessLogRecord,
  AdminEmailConfig,
  DashboardSummary,
  MediaRecord,
  SharingLinkRecord,
  SimulationLinkRecord,
  SimulationSummary,
} from '../types/vault';
import { AdminCyberToolsView } from './AdminCyberToolsView';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminLinksView } from './AdminLinksView';
import { AdminLogsView } from './AdminLogsView';
import { AdminMediaLibraryView } from './AdminMediaLibraryView';
import { AdminSettingsView } from './AdminSettingsView';
import { AdminSimulationView } from './AdminSimulationView';
import { AdminUploadView } from './AdminUploadView';
import type { UiLang } from './AiToolsHub';
import { AnonymousXEmailComposer } from './AnonymousXEmailComposer';
import { ShareLinkModal } from './ShareLinkModal';

export type AdminTab =
  | 'dashboard'
  | 'email'
  | 'upload'
  | 'media'
  | 'links'
  | 'simulation'
  | 'cybertools'
  | 'logs'
  | 'settings';

interface AdminWorkspaceProps {
  user: User;
  lang?: UiLang;
  onToggleLang?: () => void;
  onGoHome: () => void;
  onPreviewToken: (token: string) => void;
  onPreviewSimulation: (simId: string) => void;
}

const NAV_ITEMS: { id: AdminTab; label: string; labelBn: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', labelBn: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  { id: 'email', label: 'Send Email', labelBn: 'ইমেইল পাঠান', icon: Mail },
  { id: 'upload', label: 'Upload Media', labelBn: 'মিডিয়া আপলোড', icon: Upload },
  { id: 'media', label: 'My Media', labelBn: 'আমার মিডিয়া', icon: FolderLock },
  { id: 'links', label: 'Sharing Links', labelBn: 'শেয়ারিং লিংক', icon: Link2 },
  { id: 'simulation', label: 'Hacking Simulation', labelBn: 'হ্যাকিং সিমুলেশন', icon: Terminal },
  { id: 'cybertools', label: 'Cyber Toolkit', labelBn: 'সাইবার টুলকিট', icon: ShieldCheck },
  { id: 'logs', label: 'Activity Logs', labelBn: 'অ্যাক্টিভিটি লগ', icon: Activity },
  { id: 'settings', label: 'Settings', labelBn: 'সেটিংস', icon: Settings },
];

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  user,
  lang = 'en',
  onToggleLang,
  onGoHome,
  onPreviewToken,
  onPreviewSimulation,
}) => {
  const bn = lang === 'bn';
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [emailConfig, setEmailConfig] = useState<AdminEmailConfig | null>(null);
  const [media, setMedia] = useState<MediaRecord[]>([]);
  const [links, setLinks] = useState<SharingLinkRecord[]>([]);
  const [logs, setLogs] = useState<AccessLogRecord[]>([]);
  const [simulations, setSimulations] = useState<SimulationLinkRecord[]>([]);
  const [simSummary, setSimSummary] = useState<SimulationSummary>({
    totalGeneratedLinks: 0,
    activeLinks: 0,
    disabledLinks: 0,
    totalVisits: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareModalItems, setShareModalItems] = useState<MediaRecord[] | null>(null);

  const loadAll = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [dashRes, mediaRes, linksRes, logsRes, simsRes, emailCfgRes] = await Promise.all([
        adminApi.getDashboard(),
        adminApi.listMedia(),
        adminApi.listLinks(),
        adminApi.listLogs(),
        adminApi.listSimulations(),
        adminApi.getEmailConfig().catch(() => null),
      ]);
      const safeMedia = Array.isArray(mediaRes?.items) ? mediaRes.items : [];
      const safeLinks = Array.isArray(linksRes?.items) ? linksRes.items : [];
      const safeLogs = Array.isArray(logsRes?.items) ? logsRes.items : [];
      const safeSims = Array.isArray(simsRes?.items) ? simsRes.items : [];

      if (emailCfgRes) {
        setEmailConfig(emailCfgRes);
        setStoredCustomDomain(emailCfgRes.customDomain);
      }

      setSummary({
        totalUploadedMedia: dashRes?.totalUploadedMedia ?? safeMedia.length,
        activeSharingLinks: dashRes?.activeSharingLinks ?? 0,
        openedLinks: dashRes?.openedLinks ?? 0,
        notOpenedLinks: dashRes?.notOpenedLinks ?? 0,
        expiredLinks: dashRes?.expiredLinks ?? 0,
        revokedLinks: dashRes?.revokedLinks ?? 0,
        recentMedia: Array.isArray(dashRes?.recentMedia) ? dashRes.recentMedia : [],
        recentActivity: Array.isArray(dashRes?.recentActivity) ? dashRes.recentActivity : [],
      });
      setMedia(safeMedia);
      setLinks(safeLinks);
      setLogs(safeLogs);
      setSimulations(safeSims);
      setSimSummary(
        simsRes?.summary || {
          totalGeneratedLinks: safeSims.length,
          activeLinks: safeSims.filter((s) => s.enabled).length,
          disabledLinks: safeSims.filter((s) => !s.enabled).length,
          totalVisits: safeSims.reduce((acc, s) => acc + (s.visitCount || 0), 0),
        }
      );

      // Background sync to Firestore (best-effort mirror for Firestore rules & persistence)
      ensureAdminProfileInFirestore(user).catch(() => {});
      const linkIdSet = new Set(safeLinks.map((l) => l.id));
      Promise.all([
        ...safeMedia.slice(0, 100).map((m) => syncMediaToFirestore(user, m)),
        ...safeLinks.slice(0, 100).map((l) => syncSharingLinkToFirestore(user, l)),
        ...safeSims.slice(0, 100).map((s) => syncSimulationToFirestore(user, s)),
      ])
        .then(() => syncAccessLogsToFirestore(user, safeLogs, linkIdSet))
        .catch(() => {});
    } catch (err) {
      if (!opts?.silent) {
        setError(err instanceof Error ? err.message : 'Failed to load vault workspace.');
      }
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    loadAll();
    let lastSilentAt = Date.now();
    const refreshIfStale = () => {
      const now = Date.now();
      if (now - lastSilentAt < 5000) return;
      lastSilentAt = now;
      loadAll({ silent: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshIfStale();
    };
    window.addEventListener('focus', refreshIfStale);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', refreshIfStale);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadAll]);

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSetPrimaryEmail = async (email: string) => {
    const res = await adminApi.updateEmailConfig({
      action: 'set-primary',
      email,
    });
    setEmailConfig(res.config);
  };

  const handleUploadComplete = (_uploaded: MediaRecord[]) => {
    loadAll();
  };

  const handleDeletedMediaConfirmed = (deletedIds: string[]) => {
    deletedIds.forEach((id) => deleteMediaFromFirestore(user, id).catch(() => {}));
    loadAll();
  };

  const handleLinkCreated = (_link: SharingLinkRecord) => {
    loadAll();
  };

  const handleUpdatedLink = (_link: SharingLinkRecord) => {
    loadAll();
  };

  const handleDeletedLink = (linkId: string) => {
    deleteSharingLinkFromFirestore(user, linkId).catch(() => {});
    loadAll();
  };

  const handleSimCreated = (sim: SimulationLinkRecord, nextSummary: SimulationSummary) => {
    setSimulations((prev) => [sim, ...prev]);
    setSimSummary(nextSummary);
    syncSimulationToFirestore(user, sim).catch(() => {});
  };

  const handleSimUpdated = (sim: SimulationLinkRecord, nextSummary: SimulationSummary) => {
    setSimulations((prev) => prev.map((s) => (s.id === sim.id ? sim : s)));
    setSimSummary(nextSummary);
    syncSimulationToFirestore(user, sim).catch(() => {});
  };

  const handleSimDeleted = (simId: string, nextSummary: SimulationSummary) => {
    setSimulations((prev) => prev.filter((s) => s.id !== simId));
    setSimSummary(nextSummary);
    deleteSimulationFromFirestore(user, simId).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-[#07090b] text-zinc-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/10 bg-[#0a0d11] p-4 justify-between sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="px-2 pt-2 flex items-start justify-between gap-2">
            <div>
              <p className="font-display font-bold text-base text-zinc-50 tracking-tight">
                ANONYMOUS X
              </p>
              <p className="text-[11px] text-[#00ff88] tracking-wider mt-0.5">
                TEMP MEDIA VAULT
              </p>
            </div>
            {onToggleLang && (
              <button
                type="button"
                onClick={onToggleLang}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-200 inline-flex items-center gap-1"
                title="Switch Language"
              >
                <Languages className="w-3 h-3 text-[#22d3ee]" />
                <span>{bn ? 'EN' : 'বাংলা'}</span>
              </button>
            )}
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#00ff88]/15 text-[#00ff88] border border-[#00ff88]/30'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{bn ? item.labelBn : item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          <div className="px-2 space-y-0.5">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">
              {emailConfig?.primaryEmail === (user.email || '').toLowerCase()
                ? 'Primary Admin'
                : 'Signed-In Admin'}
            </p>
            <p className="text-xs text-zinc-300 truncate" title={user.email || ''}>
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoHome}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:bg-white/5 flex items-center gap-2.5"
          >
            <Home className="w-4 h-4" />
            <span>{bn ? 'হোমপেজ' : 'Homepage'}</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10 flex items-center gap-2.5"
          >
            <LogOut className="w-4 h-4" />
            <span>{bn ? 'সাইন আউট' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header (<= 52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-13 bg-[#0a0d11]/95 backdrop-blur-md border-b border-white/10 px-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onGoHome}
          className="font-display font-bold text-sm text-zinc-100 whitespace-nowrap"
        >
          ANONYMOUS X
        </button>
        <div className="flex items-center gap-1.5">
          {onToggleLang && (
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[38px] px-2.5 rounded-xl bg-white/5 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1"
            >
              <Languages className="w-3.5 h-3.5 text-[#22d3ee]" />
              <span>{bn ? 'EN' : 'বাংলা'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors ${
              activeTab === 'email'
                ? 'bg-[#00ff88]/15 text-[#00ff88]'
                : 'text-zinc-300 hover:bg-white/5'
            }`}
            aria-label="Send Email"
            title="Send Email"
          >
            <Mail className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cybertools')}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors ${
              activeTab === 'cybertools'
                ? 'bg-[#00ff88]/15 text-[#00ff88]'
                : 'text-zinc-300 hover:bg-white/5'
            }`}
            aria-label="Cyber Toolkit"
            title="Cyber Toolkit"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl transition-colors ${
              activeTab === 'settings'
                ? 'bg-[#00ff88]/15 text-[#00ff88]'
                : 'text-zinc-300 hover:bg-white/5'
            }`}
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[38px] px-2.5 rounded-xl bg-rose-500/10 text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
        <div className="max-w-6xl mx-auto space-y-6">
          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-sm text-rose-300">
              {error}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <AdminDashboardView
              summary={summary}
              primaryEmail={emailConfig?.primaryEmail}
              loading={loading}
              onNavigate={(tab) => setActiveTab(tab)}
              onQuickShare={(item) => setShareModalItems([item])}
            />
          )}

          {activeTab === 'email' && (
            <AnonymousXEmailComposer
              lang={lang}
              primaryEmail={emailConfig?.primaryEmail}
              authorizedEmails={emailConfig?.authorizedEmails}
              onSetPrimaryEmail={handleSetPrimaryEmail}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'upload' && (
            <AdminUploadView
              onUploadComplete={handleUploadComplete}
              onGoToLibrary={() => setActiveTab('media')}
            />
          )}

          {activeTab === 'media' && (
            <AdminMediaLibraryView
              media={media}
              loading={loading}
              onShareSelected={(items) => setShareModalItems(items)}
              onDeletedConfirmed={handleDeletedMediaConfirmed}
              onGoToUpload={() => setActiveTab('upload')}
            />
          )}

          {activeTab === 'links' && (
            <AdminLinksView
              links={links}
              logs={logs}
              loading={loading}
              onUpdatedLink={handleUpdatedLink}
              onDeletedLink={handleDeletedLink}
              onPreviewToken={onPreviewToken}
            />
          )}

          {activeTab === 'simulation' && (
            <AdminSimulationView
              simulations={simulations}
              summary={simSummary}
              loading={loading}
              onCreated={handleSimCreated}
              onUpdated={handleSimUpdated}
              onDeleted={handleSimDeleted}
              onPreviewSimulation={onPreviewSimulation}
            />
          )}

          {activeTab === 'cybertools' && <AdminCyberToolsView />}

          {activeTab === 'logs' && (
            <AdminLogsView logs={logs} loading={loading} onRefresh={loadAll} />
          )}

          {activeTab === 'settings' && (
            <AdminSettingsView
              user={user}
              emailConfig={emailConfig}
              onEmailConfigUpdated={(cfg) => {
                setEmailConfig(cfg);
                setStoredCustomDomain(cfg.customDomain);
              }}
              onSignOut={handleSignOut}
              onSweepComplete={loadAll}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Mobile admin navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#0a0d11]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-6"
      >
        {NAV_ITEMS.filter((item) =>
          ['dashboard', 'email', 'upload', 'media', 'links', 'logs'].includes(item.id)
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-[#00ff88]' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[54px]">
                {item.id === 'dashboard'
                  ? 'Home'
                  : item.id === 'email'
                    ? 'Email'
                    : item.id === 'upload'
                      ? 'Upload'
                      : item.id === 'media'
                        ? 'Media'
                        : item.id === 'links'
                          ? 'Links'
                          : 'Logs'}
              </span>
            </button>
          );
        })}
      </nav>

      {shareModalItems && (
        <ShareLinkModal
          selectedMedia={shareModalItems}
          onClose={() => setShareModalItems(null)}
          onCreated={handleLinkCreated}
          onPreviewToken={(token) => {
            setShareModalItems(null);
            onPreviewToken(token);
          }}
        />
      )}
    </div>
  );
};
