import { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { AccessLogRecord, MediaRecord, SharingLinkRecord } from '../types/vault';
import { db, handleFirestoreError, OperationType } from './firebase';

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function clampId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return VALID_ID_REGEX.test(cleaned) ? cleaned : 'id_fallback';
}

// Per-document mutex so concurrent sync/load calls never race on create-vs-update
const docLocks = new Map<string, Promise<void>>();

function withDocLock(path: string, task: () => Promise<void>): Promise<void> {
  const previous = docLocks.get(path) || Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  docLocks.set(path, next);
  next.finally(() => {
    if (docLocks.get(path) === next) {
      docLocks.delete(path);
    }
  });
  return next;
}

export async function ensureAdminProfileInFirestore(user: User): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const uid = clampId(user.uid);
  const path = `admins/${uid}`;
  return withDocLock(path, async () => {
    try {
      const ref = doc(db, 'admins', uid);
      const snap = await getDoc(ref);
      const displayName = (user.displayName || user.email!.split('@')[0] || 'Administrator').slice(0, 120);
      if (!snap.exists()) {
        await setDoc(ref, {
          uid,
          email: user.email!.slice(0, 254),
          displayName,
          role: 'admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          email: user.email!.slice(0, 254),
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });
}

export async function syncMediaToFirestore(user: User, item: MediaRecord): Promise<void> {
  if (!user.emailVerified) return;
  const mediaId = clampId(item.id);
  const uid = clampId(user.uid);
  const path = `media/${mediaId}`;
  return withDocLock(path, async () => {
    try {
      const ref = doc(db, 'media', mediaId);
      const existing = await getDoc(ref);
      const status = item.sharingStatus === 'shared' ? 'shared' : 'private';
      if (!existing.exists()) {
        await setDoc(ref, {
          id: mediaId,
          ownerId: uid,
          fileName: item.fileName.slice(0, 255),
          mediaType: item.mediaType,
          mimeType: item.mimeType.slice(0, 64),
          sizeBytes: Math.max(1, item.sizeBytes),
          status,
          uploadedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (existing.data().status !== status) {
        await updateDoc(ref, {
          status,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });
}

export async function deleteMediaFromFirestore(user: User, mediaId: string): Promise<void> {
  if (!user.emailVerified) return;
  const cleanId = clampId(mediaId);
  const path = `media/${cleanId}`;
  return withDocLock(path, async () => {
    try {
      const ref = doc(db, 'media', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  });
}

export async function syncSharingLinkToFirestore(user: User, link: SharingLinkRecord): Promise<void> {
  if (!user.emailVerified) return;
  const linkId = clampId(link.id);
  const uid = clampId(user.uid);
  const path = `sharing_links/${linkId}`;
  return withDocLock(path, async () => {
    try {
      const ref = doc(db, 'sharing_links', linkId);
      const existing = await getDoc(ref);
      const boundedMediaIds = (link.mediaIds.length ? link.mediaIds : ['deleted'])
        .slice(0, 100)
        .map(clampId);
      if (!existing.exists()) {
        await setDoc(ref, {
          id: linkId,
          ownerId: uid,
          tokenRef: link.tokenRef.slice(0, 32),
          mediaIds: boundedMediaIds,
          status: link.status,
          passwordProtected: Boolean(link.passwordProtected),
          autoDeleteMedia: Boolean(link.autoDeleteMedia),
          maxOpens: Math.max(0, link.maxOpens),
          totalOpens: Math.max(0, link.totalOpens),
          expiresAtIso: link.expiresAt.slice(0, 48),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          status: link.status,
          passwordProtected: Boolean(link.passwordProtected),
          autoDeleteMedia: Boolean(link.autoDeleteMedia),
          maxOpens: Math.max(0, link.maxOpens),
          totalOpens: Math.max(0, link.totalOpens),
          expiresAtIso: link.expiresAt.slice(0, 48),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });
}

export async function deleteSharingLinkFromFirestore(user: User, linkId: string): Promise<void> {
  if (!user.emailVerified) return;
  const cleanId = clampId(linkId);
  const path = `sharing_links/${cleanId}`;
  return withDocLock(path, async () => {
    try {
      const ref = doc(db, 'sharing_links', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  });
}

export async function syncAccessLogsToFirestore(
  user: User,
  logs: AccessLogRecord[],
  knownLinkIds: Set<string>
): Promise<void> {
  if (!user.emailVerified) return;
  const uid = clampId(user.uid);
  for (const log of logs.slice(0, 20)) {
    const linkId = clampId(log.linkId);
    if (!knownLinkIds.has(linkId)) continue;
    const logId = clampId(log.id);
    const path = `access_logs/${logId}`;
    await withDocLock(path, async () => {
      try {
        const ref = doc(db, 'access_logs', logId);
        const existing = await getDoc(ref);
        if (!existing.exists()) {
          await setDoc(ref, {
            id: logId,
            ownerId: uid,
            linkId,
            mediaId: (log.mediaId || '').slice(0, 128),
            eventType: log.eventType,
            approxVideoProgress: Math.min(100, Math.max(0, log.approxVideoProgress || 0)),
            approxDurationSec: Math.min(86400, Math.max(0, log.approxDurationSec || 0)),
            sessionTag: (log.sessionTag || 'anon').slice(0, 64),
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    });
  }
}

export async function syncSimulationToFirestore(
  user: User,
  sim: import('../types/vault').SimulationLinkRecord
): Promise<void> {
  if (!user.emailVerified) return;
  const simId = clampId(sim.id);
  const uid = clampId(user.uid);
  const path = `simulations/${simId}`;
  return withDocLock(path, async () => {
    try {
      const ref = doc(db, 'simulations', simId);
      const existing = await getDoc(ref);
      const safeLabel = (sim.label || '').slice(0, 80);
      const safeVisitCount = Math.min(10000000, Math.max(0, sim.visitCount || 0));
      const safeLastVisitedIso = (sim.lastVisitedAt || '').slice(0, 48);
      if (!existing.exists()) {
        await setDoc(ref, {
          id: simId,
          ownerId: uid,
          label: safeLabel,
          enabled: Boolean(sim.enabled),
          visitCount: safeVisitCount,
          lastVisitedAtIso: safeLastVisitedIso,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const data = existing.data();
        if (
          data.enabled !== Boolean(sim.enabled) ||
          data.visitCount !== safeVisitCount ||
          data.label !== safeLabel ||
          data.lastVisitedAtIso !== safeLastVisitedIso
        ) {
          await updateDoc(ref, {
            label: safeLabel,
            enabled: Boolean(sim.enabled),
            visitCount: safeVisitCount,
            lastVisitedAtIso: safeLastVisitedIso,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });
}

export async function deleteSimulationFromFirestore(user: User, simId: string): Promise<void> {
  if (!user.emailVerified) return;
  const cleanId = clampId(simId);
  const path = `simulations/${cleanId}`;
  return withDocLock(path, async () => {
    try {
      const ref = doc(db, 'simulations', cleanId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  });
}
