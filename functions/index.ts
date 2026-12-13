/**
 * Optional Firebase Cloud Functions v2 scheduled cleanup template.
 * Requires Firebase Blaze (pay-as-you-go) plan and `firebase deploy --only functions`.
 * Note: In this application, server.ts already executes an active 30-second server-side
 * expiration & permanent deletion sweep for private server-stored media.
 */
export const CLOUD_FUNCTION_REFERENCE = `
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

initializeApp();

export const purgeExpiredTempMedia = onSchedule('every 5 minutes', async () => {
  const db = getFirestore();
  const bucket = getStorage().bucket();
  const nowIso = new Date().toISOString();

  const expiredSnap = await db
    .collection('sharing_links')
    .where('status', 'in', ['NOT_OPENED', 'ACTIVE'])
    .where('expiresAtIso', '<=', nowIso)
    .get();

  for (const linkDoc of expiredSnap.docs) {
    const data = linkDoc.data();
    await linkDoc.ref.update({ status: 'EXPIRED', updatedAt: new Date() });
    if (data.autoDeleteMedia && Array.isArray(data.mediaIds)) {
      for (const mediaId of data.mediaIds) {
        await bucket.file(\`private_vault/\${data.ownerId}/\${mediaId}\`).delete({ ignoreNotFound: true });
        await db.collection('media').doc(mediaId).delete();
      }
    }
  }
});
`;
