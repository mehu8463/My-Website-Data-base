export type MediaType = 'image' | 'video';

export type LinkStatus = 'NOT_OPENED' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export type AccessEventType =
  | 'NOT_OPENED'
  | 'LINK_OPENED'
  | 'MEDIA_VIEWED'
  | 'VIDEO_PLAY_STARTED'
  | 'VIDEO_PROGRESS'
  | 'VIEW_DURATION'
  | 'EXPIRED'
  | 'REVOKED'
  | 'AUTH_FAILED'
  | 'AUTO_DELETED';

export interface MediaRecord {
  id: string;
  ownerId: string;
  fileName: string;
  mediaType: MediaType;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  updatedAt: string;
  activeLinkCount?: number;
  sharingStatus?: 'private' | 'shared' | 'expired' | 'revoked';
}

export interface SharingLinkRecord {
  id: string;
  ownerId: string;
  token: string;
  shortCode?: string;
  tokenRef: string;
  label: string;
  mediaIds: string[];
  mediaSummary?: {
    id: string;
    fileName: string;
    mediaType: MediaType;
  }[];
  status: LinkStatus;
  passwordProtected: boolean;
  autoDeleteMedia: boolean;
  maxOpens: number;
  totalOpens: number;
  mediaLoadedCount: number;
  videoStartedCount: number;
  maxApproxVideoProgress: number;
  totalApproxDurationSec: number;
  createdAt: string;
  expiresAt: string;
  firstOpenedAt: string | null;
  lastOpenedAt: string | null;
  revokedAt: string | null;
  updatedAt: string;
}

export interface AccessLogRecord {
  id: string;
  ownerId: string;
  linkId: string;
  tokenRef: string;
  mediaId: string;
  mediaLabel: string;
  eventType: AccessEventType;
  approxVideoProgress: number;
  approxDurationSec: number;
  sessionTag: string;
  note: string;
  createdAt: string;
}

export interface DashboardSummary {
  totalUploadedMedia: number;
  activeSharingLinks: number;
  openedLinks: number;
  notOpenedLinks: number;
  expiredLinks: number;
  revokedLinks: number;
  recentMedia: MediaRecord[];
  recentActivity: AccessLogRecord[];
}

export interface RecipientMediaItem {
  id: string;
  fileName: string;
  mediaType: MediaType;
  mimeType: string;
  streamUrl: string;
}

export interface RecipientLinkPayload {
  status: 'UNLOCKED' | 'LOCKED' | 'EXPIRED' | 'REVOKED' | 'LIMIT_REACHED' | 'NOT_FOUND';
  tokenRef?: string;
  expiresAt?: string;
  revokedAt?: string | null;
  sessionTag?: string;
  mediaCount?: number;
  items?: RecipientMediaItem[];
  retryAfterSec?: number;
  error?: string;
}

export interface SimulationLinkRecord {
  id: string;
  ownerId: string;
  label: string;
  enabled: boolean;
  visitCount: number;
  firstVisitedAt: string | null;
  lastVisitedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SimulationSummary {
  totalGeneratedLinks: number;
  activeLinks: number;
  disabledLinks: number;
  totalVisits: number;
}

export interface SimulationPublicPayload {
  status: 'ACTIVE' | 'DISABLED' | 'NOT_FOUND';
  id?: string;
  label?: string;
  createdAt?: string;
  error?: string;
}

export interface AdminEmailConfig {
  primaryEmail: string;
  authorizedEmails: string[];
  customDomain?: string | null;
  updatedAt: string;
}
