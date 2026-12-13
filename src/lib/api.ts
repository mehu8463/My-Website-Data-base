import { auth } from './firebase';
import {
  AccessLogRecord,
  AdminEmailConfig,
  DashboardSummary,
  MediaRecord,
  RecipientLinkPayload,
  SharingLinkRecord,
  SimulationLinkRecord,
  SimulationPublicPayload,
  SimulationSummary,
} from '../types/vault';

async function getAuthHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Administrator authentication is required.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(url, {
    cache: 'no-store',
    credentials: 'same-origin',
    ...init,
    headers: {
      Accept: 'application/json',
      ...authHeaders,
      ...(init.headers || {}),
    },
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Unexpected non-JSON response from server. Please retry.');
  }
  return data as T;
}

export async function verifyAdminSession(idToken: string): Promise<{
  authorized: boolean;
  email?: string;
  isPrimary?: boolean;
  primaryEmail?: string;
  error?: string;
}> {
  const res = await fetch('/api/auth/verify-admin', {
    method: 'POST',
    cache: 'no-store',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = (await res.json().catch(() => ({}))) as {
    authorized?: boolean;
    email?: string;
    isPrimary?: boolean;
    primaryEmail?: string;
    error?: string;
  };
  return {
    authorized: Boolean(res.ok && data.authorized),
    email: data.email,
    isPrimary: data.isPrimary,
    primaryEmail: data.primaryEmail,
    error: data.error,
  };
}

export const adminApi = {
  getEmailConfig: () => apiFetch<AdminEmailConfig>('/api/admin/email-config'),
  updateEmailConfig: (payload: {
    action: 'add' | 'set-primary' | 'remove';
    email: string;
    makePrimary?: boolean;
  }) =>
    apiFetch<{ ok: boolean; config: AdminEmailConfig }>('/api/admin/email-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateDomainConfig: (customDomain: string | null) =>
    apiFetch<{ ok: boolean; config: AdminEmailConfig }>('/api/admin/domain-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customDomain }),
    }),
  getShareHostStatus: () =>
    apiFetch<{
      isDevPreview: boolean;
      publicReady: boolean;
      publicOrigin: string | null;
      customDomain: string | null;
    }>('/api/admin/share-host-status'),
  getDashboard: () => apiFetch<DashboardSummary>('/api/admin/dashboard'),
  listMedia: () => apiFetch<{ items: MediaRecord[] }>('/api/admin/media'),
  getMediaTicket: (mediaId: string) =>
    apiFetch<{ streamUrl: string }>(`/api/admin/media/${encodeURIComponent(mediaId)}/ticket`),
  deleteMedia: (mediaId: string) =>
    apiFetch<{ deletedIds: string[]; revokedLinkIds: string[]; confirmedAt: string }>(
      `/api/admin/media/${encodeURIComponent(mediaId)}`,
      { method: 'DELETE' }
    ),
  bulkDeleteMedia: (mediaIds: string[]) =>
    apiFetch<{ deletedIds: string[]; revokedLinkIds: string[]; confirmedAt: string }>(
      '/api/admin/media/bulk-delete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaIds }),
      }
    ),
  listLinks: () => apiFetch<{ items: SharingLinkRecord[] }>('/api/admin/links'),
  createLink: (payload: {
    mediaIds: string[];
    expiresAt: string;
    passwordProtected: boolean;
    password?: string;
    autoDeleteMedia: boolean;
    maxOpens: number;
    label?: string;
  }) =>
    apiFetch<{ link: SharingLinkRecord }>('/api/admin/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateLinkPassword: (linkId: string, passwordProtected: boolean, password?: string) =>
    apiFetch<{ link: SharingLinkRecord }>(
      `/api/admin/links/${encodeURIComponent(linkId)}/password`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passwordProtected, password }),
      }
    ),
  revokeLink: (linkId: string) =>
    apiFetch<{ link: SharingLinkRecord }>(
      `/api/admin/links/${encodeURIComponent(linkId)}/revoke`,
      { method: 'POST' }
    ),
  deleteLink: (linkId: string) =>
    apiFetch<{ deletedLinkId: string; confirmedAt: string }>(
      `/api/admin/links/${encodeURIComponent(linkId)}`,
      { method: 'DELETE' }
    ),
  listLogs: () => apiFetch<{ items: AccessLogRecord[] }>('/api/admin/logs'),
  runSweep: () =>
    apiFetch<{ expiredLinks: number; deletedMedia: number; lastSweepAt: string | null }>(
      '/api/admin/maintenance/sweep',
      { method: 'POST' }
    ),
  listSimulations: () =>
    apiFetch<{ items: SimulationLinkRecord[]; summary: SimulationSummary }>('/api/admin/simulations'),
  createSimulation: (payload: { label?: string; enabled?: boolean }) =>
    apiFetch<{ simulation: SimulationLinkRecord; summary: SimulationSummary }>('/api/admin/simulations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  toggleSimulation: (simId: string, enabled: boolean) =>
    apiFetch<{ simulation: SimulationLinkRecord; summary: SimulationSummary }>(
      `/api/admin/simulations/${encodeURIComponent(simId)}/toggle`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      }
    ),
  deleteSimulation: (simId: string) =>
    apiFetch<{ deletedSimId: string; summary: SimulationSummary }>(
      `/api/admin/simulations/${encodeURIComponent(simId)}`,
      { method: 'DELETE' }
    ),
};

export async function uploadSingleFileWithProgress(
  file: File,
  onProgress: (percent: number) => void,
  registerAbort: (abortFn: () => void) => void
): Promise<MediaRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Administrator authentication is required.');
  const token = await user.getIdToken();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    registerAbort(() => xhr.abort());
    xhr.open('POST', '/api/admin/media/upload');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let data: { uploaded?: MediaRecord[]; error?: string } | null = null;
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && data && Array.isArray(data.uploaded) && data.uploaded[0]) {
        onProgress(100);
        resolve(data.uploaded[0] as MediaRecord);
        return;
      }
      if (xhr.status === 413) {
        reject(new Error('File exceeds the 32 MB proxy upload limit. Try a smaller file or compressed video.'));
        return;
      }
      reject(new Error(data?.error || `Upload rejected (HTTP ${xhr.status}).`));
    };

    xhr.onerror = () => reject(new Error('Network error during upload.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    const form = new FormData();
    form.append('files', file);
    xhr.send(form);
  });
}

function parseRecipientResponse(
  res: Response,
  rawData: unknown
): RecipientLinkPayload {
  if (
    rawData &&
    typeof rawData === 'object' &&
    'status' in rawData &&
    typeof (rawData as { status?: unknown }).status === 'string'
  ) {
    return rawData as RecipientLinkPayload;
  }
  if (res.status === 401 || res.status === 403 || res.redirected) {
    return {
      status: 'NOT_FOUND',
      error:
        'This preview environment requires the creator session or the Shared Public URL to open in an external browser.',
    };
  }
  return {
    status: 'NOT_FOUND',
    error: `Unable to validate this sharing link (HTTP ${res.status || 'network'}).`,
  };
}

export const recipientApi = {
  fetchLink: async (token: string): Promise<RecipientLinkPayload> => {
    const res = await fetch(`/api/share/${encodeURIComponent(token)}`, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
      },
    });
    const data = await res.json().catch(() => null);
    return parseRecipientResponse(res, data);
  },
  unlockLink: async (token: string, password: string): Promise<RecipientLinkPayload> => {
    const res = await fetch(`/api/share/${encodeURIComponent(token)}/unlock`, {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => null);
    return parseRecipientResponse(res, data);
  },
  sendTelemetry: (
    token: string,
    payload: {
      sessionTag: string;
      mediaId?: string;
      eventType: 'MEDIA_VIEWED' | 'VIDEO_PLAY_STARTED' | 'VIDEO_PROGRESS' | 'VIEW_DURATION';
      approxVideoProgress?: number;
      approxDurationSec?: number;
    },
    useBeacon = false
  ) => {
    const url = `/api/share/${encodeURIComponent(token)}/telemetry`;
    const body = JSON.stringify(payload);
    if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
      return;
    }
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      // ignore non-blocking telemetry transport failure
    });
  },
};

export const simulationApi = {
  fetchSimulation: async (simId: string): Promise<SimulationPublicPayload> => {
    const res = await fetch(`/api/simulation/${encodeURIComponent(simId)}`, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
      },
    });
    const data = await res.json().catch(() => null);
    if (
      data &&
      typeof data === 'object' &&
      'status' in data &&
      typeof (data as { status?: unknown }).status === 'string'
    ) {
      return data as SimulationPublicPayload;
    }
    if (res.status === 401 || res.status === 403 || res.redirected) {
      return {
        status: 'NOT_FOUND',
        error:
          'This preview environment requires the creator session or the published public URL to open in an external browser.',
      };
    }
    return {
      status: 'NOT_FOUND',
      error: `Unable to load this simulation link (HTTP ${res.status || 'network'}).`,
    };
  },
};
