import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { verifyAdminSession } from '../lib/api';
import { auth } from '../lib/firebase';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminWorkspace } from './AdminWorkspace';
import type { UiLang } from './AiToolsHub';

interface AdminPortalProps {
  lang?: UiLang;
  onToggleLang?: () => void;
  onBackHome: () => void;
  onPreviewToken: (token: string) => void;
  onPreviewSimulation: (simId: string) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  lang = 'en',
  onToggleLang,
  onBackHome,
  onPreviewToken,
  onPreviewSimulation,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        try {
          const idToken = await nextUser.getIdToken();
          const check = await verifyAdminSession(idToken);
          if (!check.authorized) {
            await signOut(auth);
            setUser(null);
            setAuthError(
              check.error ||
                `Access denied for ${nextUser.email || 'this account'}. Add it as an authorized administrator in Admin Settings first.`
            );
          } else {
            setUser(nextUser);
            setAuthError(null);
          }
        } catch {
          await signOut(auth);
          setUser(null);
          setAuthError('Unable to verify administrator session with server. Please try again.');
        }
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#07090b] text-zinc-300 flex items-center justify-center p-6 text-sm">
        Verifying administrator session...
      </div>
    );
  }

  if (!user) {
    return <AdminLoginPage authError={authError} onBackHome={onBackHome} />;
  }

  return (
    <AdminWorkspace
      user={user}
      lang={lang}
      onToggleLang={onToggleLang}
      onGoHome={onBackHome}
      onPreviewToken={onPreviewToken}
      onPreviewSimulation={onPreviewSimulation}
    />
  );
};

export default AdminPortal;
