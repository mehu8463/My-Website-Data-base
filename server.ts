import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import multer from 'multer';

dotenv.config();

const PORT = 3000;
const ROOT_DIR = process.cwd();
const VAULT_DIR = path.resolve(ROOT_DIR, '.vault_data');
const MEDIA_DIR = path.resolve(VAULT_DIR, 'media');
const VAULT_DB_PATH = path.resolve(VAULT_DIR, 'vault.json');

fs.mkdirSync(MEDIA_DIR, { recursive: true });

// Load Firebase client config (public projectId used strictly for verifyIdToken)
const firebaseConfigPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = String(parsed.projectId);
    }
  } catch (err) {
    console.error('Failed to parse firebase-applet-config.json:', err);
  }
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

const PRIMARY_ADMIN_EMAIL = 'anonymousx536@gmail.com';
const REVOKED_LEGACY_ADMINS = new Set(['mehedimozumder27@gmail.com']);

const AUTHORIZED_ADMINS = (
  process.env.AUTHORIZED_ADMIN_EMAILS || PRIMARY_ADMIN_EMAIL
)
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((s) => Boolean(s) && !REVOKED_LEGACY_ADMINS.has(s));

// Ephemeral HMAC key fallback so secrets are never written to disk or hardcoded
const STREAM_SECRET =
  process.env.STREAM_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredMedia {
  id: string;
  ownerId: string;
  fileName: string;
  storedFileName: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  updatedAt: string;
}

interface StoredLink {
  id: string;
  ownerId: string;
  token: string;
  shortCode?: string;
  tokenRef: string;
  label: string;
  mediaIds: string[];
  status: 'NOT_OPENED' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  passwordProtected: boolean;
  passwordHash: string | null;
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

interface StoredAccessLog {
  id: string;
  ownerId: string;
  linkId: string;
  tokenRef: string;
  mediaId: string;
  mediaLabel: string;
  eventType:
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
  approxVideoProgress: number;
  approxDurationSec: number;
  sessionTag: string;
  note: string;
  createdAt: string;
}

interface StoredSimulation {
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

interface AdminEmailConfig {
  primaryEmail: string;
  authorizedEmails: string[];
  customDomain?: string | null;
  updatedAt: string;
}

interface VaultStore {
  media: StoredMedia[];
  links: StoredLink[];
  logs: StoredAccessLog[];
  simulations: StoredSimulation[];
  adminConfig: AdminEmailConfig;
  lastSweepAt: string | null;
}

function normalizeServerCustomDomain(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function buildDefaultAdminConfig(existing?: Partial<AdminEmailConfig>): AdminEmailConfig {
  const bootstrap = AUTHORIZED_ADMINS.length ? AUTHORIZED_ADMINS : [PRIMARY_ADMIN_EMAIL];
  const savedList = Array.isArray(existing?.authorizedEmails)
    ? existing.authorizedEmails
        .map((e) => (typeof e === 'string' ? e.trim().toLowerCase() : ''))
        .filter((e) => Boolean(e) && !REVOKED_LEGACY_ADMINS.has(e))
    : [];
  const mergedSet = new Set<string>([PRIMARY_ADMIN_EMAIL, ...bootstrap, ...savedList]);
  const authorizedEmails = Array.from(mergedSet);
  const rawPrimary =
    typeof existing?.primaryEmail === 'string' ? existing.primaryEmail.trim().toLowerCase() : '';
  const primaryEmail =
    rawPrimary && !REVOKED_LEGACY_ADMINS.has(rawPrimary) && authorizedEmails.includes(rawPrimary)
      ? rawPrimary
      : PRIMARY_ADMIN_EMAIL;
  return {
    primaryEmail,
    authorizedEmails,
    customDomain: normalizeServerCustomDomain(existing?.customDomain),
    updatedAt: existing?.updatedAt || new Date().toISOString(),
  };
}

function loadVault(): VaultStore {
  if (!fs.existsSync(VAULT_DB_PATH)) {
    const empty: VaultStore = {
      media: [],
      links: [],
      logs: [],
      simulations: [],
      adminConfig: buildDefaultAdminConfig(),
      lastSweepAt: null,
    };
    fs.writeFileSync(VAULT_DB_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(VAULT_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<VaultStore>;
    return {
      media: Array.isArray(parsed.media) ? parsed.media : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      simulations: Array.isArray(parsed.simulations) ? parsed.simulations : [],
      adminConfig: buildDefaultAdminConfig(parsed.adminConfig),
      lastSweepAt: parsed.lastSweepAt || null,
    };
  } catch {
    return {
      media: [],
      links: [],
      logs: [],
      simulations: [],
      adminConfig: buildDefaultAdminConfig(),
      lastSweepAt: null,
    };
  }
}

const vault: VaultStore = loadVault();

function saveVault(): void {
  const tmpPath = `${VAULT_DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(vault, null, 2), 'utf8');
  fs.renameSync(tmpPath, VAULT_DB_PATH);
}

function safeMediaPath(storedFileName: string): string {
  const cleanName = path.basename(storedFileName);
  const resolved = path.resolve(MEDIA_DIR, cleanName);
  if (!resolved.startsWith(MEDIA_DIR + path.sep)) {
    throw new Error('Invalid media path');
  }
  return resolved;
}

function deletePhysicalMediaFile(storedFileName: string): boolean {
  try {
    const filePath = safeMediaPath(storedFileName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
  } catch (err) {
    console.error('Error deleting media file:', err);
  }
  return false;
}

function hashLinkPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyLinkPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createStreamTicket(linkId: string, mediaId: string, ttlSec = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = Buffer.from(JSON.stringify({ linkId, mediaId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', STREAM_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyStreamTicket(ticket: string, expectedLinkId: string, expectedMediaId: string): boolean {
  const parts = ticket.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', STREAM_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      linkId?: string;
      mediaId?: string;
      exp?: number;
    };
    if (decoded.linkId !== expectedLinkId || decoded.mediaId !== expectedMediaId) return false;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}

function createAdminStreamTicket(uid: string, mediaId: string, ttlSec = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = Buffer.from(JSON.stringify({ uid, mediaId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', STREAM_SECRET).update(`adm:${payload}`).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminStreamTicket(ticket: string, expectedMediaId: string): boolean {
  const parts = ticket.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', STREAM_SECRET).update(`adm:${payload}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      mediaId?: string;
      exp?: number;
    };
    if (!decoded.uid || decoded.mediaId !== expectedMediaId) return false;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}

function appendLog(entry: Omit<StoredAccessLog, 'id' | 'createdAt'>): StoredAccessLog {
  const log: StoredAccessLog = {
    ...entry,
    id: `log_${crypto.randomBytes(8).toString('hex')}`,
    createdAt: new Date().toISOString(),
  };
  vault.logs.unshift(log);
  if (vault.logs.length > 2500) {
    vault.logs.length = 2500;
  }
  return log;
}

// Rate limiter state (in-memory only, hashed IP keys)
const passwordFailTracker = new Map<string, { count: number; resetAt: number; lockedUntil: number }>();
const publicRateTracker = new Map<string, { count: number; resetAt: number }>();

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip || 'unknown';
  return crypto.createHash('sha256').update(`${rawIp}:${STREAM_SECRET}`).digest('hex').slice(0, 16);
}

function checkPublicRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = getClientKey(req);
  const now = Date.now();
  const rec = publicRateTracker.get(key);
  if (!rec || now > rec.resetAt) {
    publicRateTracker.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  rec.count += 1;
  if (rec.count > 180) {
    res.status(429).json({ error: 'Too many requests. Please slow down.' });
    return;
  }
  next();
}

// Server-side scheduled expiration & automatic deletion sweep
function runExpirationSweep(): { expiredLinks: number; deletedMedia: number } {
  const now = Date.now();
  let expiredLinks = 0;
  let deletedMedia = 0;
  const mediaIdsToDelete = new Set<string>();

  for (const link of vault.links) {
    if (link.status === 'NOT_OPENED' || link.status === 'ACTIVE') {
      const expMs = new Date(link.expiresAt).getTime();
      if (Number.isFinite(expMs) && now >= expMs) {
        link.status = 'EXPIRED';
        link.updatedAt = new Date().toISOString();
        expiredLinks += 1;
        appendLog({
          ownerId: link.ownerId,
          linkId: link.id,
          tokenRef: link.tokenRef,
          mediaId: '',
          mediaLabel: '',
          eventType: 'EXPIRED',
          approxVideoProgress: 0,
          approxDurationSec: 0,
          sessionTag: 'scheduler',
          note: link.autoDeleteMedia
            ? 'Link expired automatically; permanent media purge triggered.'
            : 'Link expired automatically; media retained in private library.',
        });
        if (link.autoDeleteMedia) {
          for (const mId of link.mediaIds) {
            mediaIdsToDelete.add(mId);
          }
        }
      }
    }
  }

  if (mediaIdsToDelete.size > 0) {
    for (const mId of mediaIdsToDelete) {
      const idx = vault.media.findIndex((m) => m.id === mId);
      if (idx !== -1) {
        const mediaItem = vault.media[idx];
        deletePhysicalMediaFile(mediaItem.storedFileName);
        vault.media.splice(idx, 1);
        deletedMedia += 1;

        for (const link of vault.links) {
          if (link.mediaIds.includes(mId)) {
            link.mediaIds = link.mediaIds.filter((id) => id !== mId);
            if (link.mediaIds.length === 0 && link.status !== 'EXPIRED') {
              link.status = 'REVOKED';
              link.revokedAt = new Date().toISOString();
            }
            link.updatedAt = new Date().toISOString();
          }
        }
        for (const log of vault.logs) {
          if (log.mediaId === mId) {
            log.mediaLabel = '[Auto-Deleted Media]';
          }
        }
        appendLog({
          ownerId: mediaItem.ownerId,
          linkId: 'scheduler',
          tokenRef: 'AUTO-PURGE',
          mediaId: mId,
          mediaLabel: '[Auto-Deleted Media]',
          eventType: 'AUTO_DELETED',
          approxVideoProgress: 0,
          approxDurationSec: 0,
          sessionTag: 'scheduler',
          note: 'Expired media file permanently deleted from private storage.',
        });
      }
    }
  }

  vault.lastSweepAt = new Date().toISOString();
  if (expiredLinks > 0 || deletedMedia > 0) {
    saveVault();
  }
  return { expiredLinks, deletedMedia };
}

// Allowed upload extensions & MIME mapping
const ALLOWED_FILES: Record<string, { mimeTypes: string[]; canonicalMime: string; mediaType: 'image' | 'video' }> = {
  '.jpg': { mimeTypes: ['image/jpeg', 'image/jpg', 'image/pjpeg'], canonicalMime: 'image/jpeg', mediaType: 'image' },
  '.jpeg': { mimeTypes: ['image/jpeg', 'image/jpg', 'image/pjpeg'], canonicalMime: 'image/jpeg', mediaType: 'image' },
  '.png': { mimeTypes: ['image/png', 'image/x-png'], canonicalMime: 'image/png', mediaType: 'image' },
  '.webp': { mimeTypes: ['image/webp'], canonicalMime: 'image/webp', mediaType: 'image' },
  '.mp4': { mimeTypes: ['video/mp4', 'application/mp4'], canonicalMime: 'video/mp4', mediaType: 'video' },
  '.mov': { mimeTypes: ['video/quicktime'], canonicalMime: 'video/quicktime', mediaType: 'video' },
  '.webm': { mimeTypes: ['video/webm', 'audio/webm', 'video/x-matroska'], canonicalMime: 'video/webm', mediaType: 'video' },
};

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/x-png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'application/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'audio/webm': '.webm',
};

function detectMediaByMagicBytes(
  filePath: string,
  hintExt: string
): { mediaType: 'image' | 'video'; mimeType: string; canonicalExt: string } | null {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return null;

    // JPEG (FF D8 FF)
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { mediaType: 'image', mimeType: 'image/jpeg', canonicalExt: '.jpg' };
    }
    // PNG (89 50 4E 47 0D 0A 1A 0A)
    if (
      bytesRead >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return { mediaType: 'image', mimeType: 'image/png', canonicalExt: '.png' };
    }
    // WEBP (RIFF....WEBP)
    if (
      bytesRead >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { mediaType: 'image', mimeType: 'image/webp', canonicalExt: '.webp' };
    }
    // MP4 / MOV (ISO Base Media File Format: ....ftyp or QuickTime top-level atoms)
    if (bytesRead >= 12) {
      const boxType = buf.subarray(4, 8).toString('ascii');
      if (boxType === 'ftyp') {
        const majorBrand = buf.subarray(8, 12).toString('ascii').toLowerCase();
        if (hintExt === '.mov' || majorBrand === 'qt  ') {
          return { mediaType: 'video', mimeType: 'video/quicktime', canonicalExt: '.mov' };
        }
        return { mediaType: 'video', mimeType: 'video/mp4', canonicalExt: '.mp4' };
      }
      if (boxType === 'moov' || boxType === 'wide' || boxType === 'free' || boxType === 'mdat') {
        if (hintExt === '.mp4') {
          return { mediaType: 'video', mimeType: 'video/mp4', canonicalExt: '.mp4' };
        }
        return { mediaType: 'video', mimeType: 'video/quicktime', canonicalExt: '.mov' };
      }
    }
    // WEBM / Matroska EBML header (1A 45 DF A3)
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      return { mediaType: 'video', mimeType: 'video/webm', canonicalExt: '.webm' };
    }
    return null;
  } catch {
    return null;
  }
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, MEDIA_DIR),
    filename: (_req, file, cb) => {
      const rawExt = path.extname(file.originalname).toLowerCase();
      const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
      const mimeExt = MIME_TO_EXT[baseMime] || '';
      const ext = ALLOWED_FILES[rawExt] ? rawExt : mimeExt || '.bin';
      const unique = `med_${crypto.randomBytes(12).toString('hex')}${ext}`;
      cb(null, unique);
    },
  }),
  limits: {
    fileSize: 200 * 1024 * 1024, // 200 MB max per file
    files: 20,
  },
  fileFilter: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
    const inferredExt = rawExt || MIME_TO_EXT[mime] || '';
    const rule = ALLOWED_FILES[inferredExt];
    if (!rule) {
      cb(new Error(`Unsupported file format (${rawExt || mime || 'unknown'}). Allowed: JPG, JPEG, PNG, WEBP, MP4, MOV, WEBM.`));
      return;
    }
    const isGenericMime = mime === '' || mime === 'application/octet-stream' || mime === 'binary/octet-stream';
    const isCompatibleMediaMime =
      rule.mimeTypes.includes(mime) ||
      (rule.mediaType === 'image' && mime.startsWith('image/')) ||
      (rule.mediaType === 'video' && mime.startsWith('video/'));

    if (!isGenericMime && !isCompatibleMediaMime) {
      cb(new Error(`Invalid MIME type (${file.mimetype}) for ${inferredExt}.`));
      return;
    }
    cb(null, true);
  },
});

interface AuthenticatedRequest extends Request {
  adminUser?: {
    uid: string;
    email: string;
  };
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase project configuration is missing on the server.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Invalid authorization header.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !vault.adminConfig.authorizedEmails.includes(email)) {
      res.status(403).json({ error: 'Access denied. Account is not an authorized administrator.' });
      return;
    }
    req.adminUser = { uid: decoded.uid, email };
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid authentication token.' });
  }
}

function streamFileWithRanges(req: Request, res: Response, filePath: string, mimeType: string): void {
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Media file not found on disk.' });
    return;
  }
  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  const range = req.headers.range;

  // Private short-lived cache enables iOS Safari AVPlayer 206 byte-range video playback & seeking
  res.setHeader('Cache-Control', 'private, max-age=60, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Vary', 'Range');

  if (totalSize === 0) {
    res.writeHead(200, {
      'Content-Length': 0,
      'Content-Type': mimeType,
    });
    res.end();
    return;
  }

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
    if (!match) {
      res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
      return;
    }

    let start: number;
    let end: number;
    if (match[1] === '' && match[2] !== '') {
      // Suffix byte range (used by Safari probes): bytes=-N
      const suffixLen = parseInt(match[2], 10);
      if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      start = Math.max(0, totalSize - suffixLen);
      end = totalSize - 1;
    } else if (match[1] !== '') {
      start = parseInt(match[1], 10);
      end = match[2] !== '' ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
    } else {
      res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
      return;
    }

    if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= totalSize || start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
      return;
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Content-Length': chunkSize,
      'Content-Type': mimeType,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': totalSize,
      'Content-Type': mimeType,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }
}

function enrichMedia(media: StoredMedia) {
  const associatedLinks = vault.links.filter((l) => l.mediaIds.includes(media.id));
  const activeLinks = associatedLinks.filter((l) => l.status === 'ACTIVE' || l.status === 'NOT_OPENED');
  let sharingStatus: 'private' | 'shared' | 'expired' | 'revoked' = 'private';
  if (activeLinks.length > 0) sharingStatus = 'shared';
  else if (associatedLinks.some((l) => l.status === 'EXPIRED')) sharingStatus = 'expired';
  else if (associatedLinks.some((l) => l.status === 'REVOKED')) sharingStatus = 'revoked';
  return {
    id: media.id,
    ownerId: media.ownerId,
    fileName: media.fileName,
    mediaType: media.mediaType,
    mimeType: media.mimeType,
    sizeBytes: media.sizeBytes,
    uploadedAt: media.uploadedAt,
    updatedAt: media.updatedAt,
    activeLinkCount: activeLinks.length,
    sharingStatus,
  };
}

function sanitizeLink(link: StoredLink) {
  const mediaSummary = link.mediaIds
    .map((mId) => vault.media.find((m) => m.id === mId))
    .filter((m): m is StoredMedia => Boolean(m))
    .map((m) => ({ id: m.id, fileName: m.fileName, mediaType: m.mediaType }));

  return {
    id: link.id,
    ownerId: link.ownerId,
    token: link.token,
    shortCode: link.shortCode || link.token,
    tokenRef: link.tokenRef,
    label: link.label,
    mediaIds: link.mediaIds,
    mediaSummary,
    status: link.status,
    passwordProtected: link.passwordProtected,
    autoDeleteMedia: link.autoDeleteMedia,
    maxOpens: link.maxOpens,
    totalOpens: link.totalOpens,
    mediaLoadedCount: link.mediaLoadedCount,
    videoStartedCount: link.videoStartedCount,
    maxApproxVideoProgress: link.maxApproxVideoProgress,
    totalApproxDurationSec: link.totalApproxDurationSec,
    createdAt: link.createdAt,
    expiresAt: link.expiresAt,
    firstOpenedAt: link.firstOpenedAt,
    lastOpenedAt: link.lastOpenedAt,
    revokedAt: link.revokedAt,
    updatedAt: link.updatedAt,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      lastSweepAt: vault.lastSweepAt,
    });
  });

  // Verify whether the signed-in Firebase user is an authorized administrator
  app.post('/api/auth/verify-admin', checkPublicRateLimit, async (req, res) => {
    if (!adminApp) {
      res.status(503).json({ authorized: false, error: 'Firebase project configuration is missing.' });
      return;
    }
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ authorized: false, error: 'Authentication required.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      res.status(401).json({ authorized: false, error: 'Invalid authorization header.' });
      return;
    }
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      const email = (decoded.email || '').trim().toLowerCase();
      if (!decoded.email_verified) {
        res.status(403).json({
          authorized: false,
          error: 'Your email address must be verified before accessing the administrator portal.',
        });
        return;
      }
      if (!vault.adminConfig.authorizedEmails.includes(email)) {
        res.status(403).json({
          authorized: false,
          error: `Access denied for ${decoded.email || 'this account'}. Add this email as an authorized admin from the Primary Admin Dashboard first.`,
        });
        return;
      }
      res.json({
        authorized: true,
        email,
        isPrimary: email === vault.adminConfig.primaryEmail,
        primaryEmail: vault.adminConfig.primaryEmail,
      });
    } catch {
      res.status(401).json({ authorized: false, error: 'Session expired or invalid token.' });
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN AUTHENTICATED ENDPOINTS
  // ---------------------------------------------------------------------------
  app.get('/api/admin/email-config', requireAdmin, (_req: AuthenticatedRequest, res) => {
    res.json({
      primaryEmail: vault.adminConfig.primaryEmail,
      authorizedEmails: vault.adminConfig.authorizedEmails,
      customDomain: vault.adminConfig.customDomain || null,
      updatedAt: vault.adminConfig.updatedAt,
    });
  });

  app.post('/api/admin/domain-config', requireAdmin, (req: AuthenticatedRequest, res) => {
    const rawDomain = req.body?.customDomain;
    if (rawDomain === null || rawDomain === undefined || String(rawDomain).trim() === '') {
      vault.adminConfig.customDomain = null;
      vault.adminConfig.updatedAt = new Date().toISOString();
      saveVault();
      res.json({ ok: true, config: vault.adminConfig });
      return;
    }
    const normalized = normalizeServerCustomDomain(rawDomain);
    if (!normalized) {
      res.status(400).json({
        error: 'Enter a valid domain such as https://vault.yourdomain.com or yourdomain.com.',
      });
      return;
    }
    vault.adminConfig.customDomain = normalized;
    vault.adminConfig.updatedAt = new Date().toISOString();
    saveVault();
    res.json({ ok: true, config: vault.adminConfig });
  });

  app.post('/api/admin/email-config', requireAdmin, (req: AuthenticatedRequest, res) => {
    const action = typeof req.body?.action === 'string' ? req.body.action : 'set-primary';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const makePrimary = req.body?.makePrimary !== false;
    const emailRe = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    if (!rawEmail || !emailRe.test(rawEmail)) {
      res.status(400).json({ error: 'Enter a valid Gmail / email address.' });
      return;
    }

    if (action === 'add' || action === 'set-primary') {
      if (!vault.adminConfig.authorizedEmails.includes(rawEmail)) {
        if (vault.adminConfig.authorizedEmails.length >= 15) {
          res.status(400).json({ error: 'Maximum of 15 authorized admin emails reached.' });
          return;
        }
        vault.adminConfig.authorizedEmails.push(rawEmail);
      }
      if (action === 'set-primary' || makePrimary) {
        vault.adminConfig.primaryEmail = rawEmail;
      }
      vault.adminConfig.updatedAt = new Date().toISOString();
      saveVault();
      res.json({
        ok: true,
        config: vault.adminConfig,
      });
      return;
    }

    if (action === 'remove') {
      if (rawEmail === vault.adminConfig.primaryEmail) {
        res.status(400).json({ error: 'Cannot remove the active Primary Email. Switch Primary Email first.' });
        return;
      }
      if (vault.adminConfig.authorizedEmails.length <= 1) {
        res.status(400).json({ error: 'At least one authorized admin email must remain.' });
        return;
      }
      vault.adminConfig.authorizedEmails = vault.adminConfig.authorizedEmails.filter(
        (item) => item !== rawEmail
      );
      vault.adminConfig.updatedAt = new Date().toISOString();
      saveVault();
      res.json({
        ok: true,
        config: vault.adminConfig,
      });
      return;
    }

    res.status(400).json({ error: 'Unsupported email configuration action.' });
  });
  app.get('/api/admin/share-host-status', requireAdmin, async (_req: AuthenticatedRequest, res) => {
    const rawAppUrl = process.env.APP_URL || '';
    const customDomain = vault.adminConfig.customDomain || null;
    try {
      const parsed = new URL(rawAppUrl);
      if (parsed.hostname.startsWith('ais-dev-') && parsed.hostname.endsWith('.run.app')) {
        const publicOrigin = `https://${parsed.hostname.replace(/^ais-dev-/, 'ais-pre-')}`;
        let publicReady = false;
        try {
          const checkRes = await fetch(`${publicOrigin}/api/health`, {
            method: 'GET',
            signal: AbortSignal.timeout(5000),
          });
          publicReady = checkRes.ok;
        } catch {
          publicReady = false;
        }
        res.json({
          isDevPreview: true,
          publicReady,
          publicOrigin,
          customDomain,
        });
        return;
      }
      res.json({
        isDevPreview: false,
        publicReady: true,
        publicOrigin: parsed.origin,
        customDomain,
      });
    } catch {
      res.json({
        isDevPreview: false,
        publicReady: true,
        publicOrigin: null,
        customDomain,
      });
    }
  });

  app.get('/api/admin/dashboard', requireAdmin, (_req: AuthenticatedRequest, res) => {
    runExpirationSweep();
    const activeLinks = vault.links.filter((l) => l.status === 'ACTIVE' || l.status === 'NOT_OPENED');
    const openedLinks = vault.links.filter((l) => l.totalOpens > 0);
    const notOpenedLinks = vault.links.filter((l) => l.status === 'NOT_OPENED');
    const expiredLinks = vault.links.filter((l) => l.status === 'EXPIRED');
    const revokedLinks = vault.links.filter((l) => l.status === 'REVOKED');

    res.json({
      totalUploadedMedia: vault.media.length,
      activeSharingLinks: activeLinks.length,
      openedLinks: openedLinks.length,
      notOpenedLinks: notOpenedLinks.length,
      expiredLinks: expiredLinks.length,
      revokedLinks: revokedLinks.length,
      recentMedia: vault.media.slice(0, 6).map(enrichMedia),
      recentActivity: vault.logs.slice(0, 12),
    });
  });

  app.get('/api/admin/media', requireAdmin, (_req: AuthenticatedRequest, res) => {
    runExpirationSweep();
    res.json({
      items: vault.media.map(enrichMedia),
    });
  });

  app.post('/api/admin/media/upload', requireAdmin, (req: AuthenticatedRequest, res) => {
    upload.array('files', 20)(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Upload failed.';
        res.status(400).json({ error: message });
        return;
      }
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        res.status(400).json({ error: 'No valid files provided.' });
        return;
      }

      const uploadedItems: ReturnType<typeof enrichMedia>[] = [];
      const rejected: { fileName: string; reason: string }[] = [];

      for (const file of files) {
        const rawExt = path.extname(file.originalname).toLowerCase();
        const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
        const hintExt = rawExt || MIME_TO_EXT[baseMime] || '';
        const detected = detectMediaByMagicBytes(file.path, hintExt);
        if (!detected) {
          try {
            fs.unlinkSync(file.path);
          } catch {
            // ignore cleanup error
          }
          rejected.push({
            fileName: file.originalname,
            reason: 'File contents did not match a valid image or video signature.',
          });
          continue;
        }

        const nowIso = new Date().toISOString();
        const cleanName =
          path.basename(file.originalname).replace(/[^\w.\-() ]+/g, '_').slice(0, 180) ||
          `media${detected.canonicalExt}`;
        const mediaId = `med_${crypto.randomBytes(10).toString('hex')}`;
        const stored: StoredMedia = {
          id: mediaId,
          ownerId: req.adminUser!.uid,
          fileName: cleanName,
          storedFileName: path.basename(file.filename),
          mediaType: detected.mediaType,
          mimeType: detected.mimeType,
          sizeBytes: file.size,
          uploadedAt: nowIso,
          updatedAt: nowIso,
        };
        vault.media.unshift(stored);
        uploadedItems.push(enrichMedia(stored));
      }

      saveVault();

      if (uploadedItems.length === 0 && rejected.length > 0) {
        res.status(400).json({ error: rejected[0].reason, rejected });
        return;
      }

      res.status(201).json({
        uploaded: uploadedItems,
        rejected,
      });
    });
  });

  app.get('/api/admin/media/:mediaId/ticket', requireAdmin, (req: AuthenticatedRequest, res) => {
    const media = vault.media.find((m) => m.id === req.params.mediaId);
    if (!media) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }
    const ticket = createAdminStreamTicket(req.adminUser!.uid, media.id);
    res.json({
      streamUrl: `/api/admin/media/${encodeURIComponent(media.id)}/stream?ticket=${encodeURIComponent(ticket)}`,
    });
  });

  app.get('/api/admin/media/:mediaId/stream', (req, res) => {
    const mediaId = String(req.params.mediaId || '');
    const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
    if (!ticket || !verifyAdminStreamTicket(ticket, mediaId)) {
      res.status(401).json({ error: 'Invalid or expired admin preview ticket.' });
      return;
    }
    const media = vault.media.find((m) => m.id === mediaId);
    if (!media) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }
    try {
      const filePath = safeMediaPath(media.storedFileName);
      streamFileWithRanges(req, res, filePath, media.mimeType);
    } catch {
      res.status(400).json({ error: 'Invalid media file path.' });
    }
  });

  function permanentlyDeleteMediaByIds(ids: string[], ownerId: string) {
    const deletedIds: string[] = [];
    const revokedLinkIds = new Set<string>();

    for (const id of ids) {
      const idx = vault.media.findIndex((m) => m.id === id);
      if (idx === -1) continue;
      const target = vault.media[idx];
      const fileDeleted = deletePhysicalMediaFile(target.storedFileName);
      vault.media.splice(idx, 1);
      deletedIds.push(id);

      for (const link of vault.links) {
        if (link.mediaIds.includes(id)) {
          link.mediaIds = link.mediaIds.filter((mId) => mId !== id);
          if (link.mediaIds.length === 0 && link.status !== 'REVOKED' && link.status !== 'EXPIRED') {
            link.status = 'REVOKED';
            link.revokedAt = new Date().toISOString();
          }
          link.updatedAt = new Date().toISOString();
          revokedLinkIds.add(link.id);
        }
      }

      for (const log of vault.logs) {
        if (log.mediaId === id) {
          log.mediaLabel = '[Permanently Deleted Media]';
        }
      }

      appendLog({
        ownerId,
        linkId: 'admin',
        tokenRef: 'PERMA-DEL',
        mediaId: id,
        mediaLabel: '[Permanently Deleted Media]',
        eventType: 'AUTO_DELETED',
        approxVideoProgress: 0,
        approxDurationSec: 0,
        sessionTag: 'admin-action',
        note: fileDeleted
          ? 'Media file permanently deleted from private storage and associated links invalidated.'
          : 'Media metadata purged and associated links invalidated.',
      });
    }

    if (deletedIds.length > 0) {
      saveVault();
    }
    return {
      deletedIds,
      revokedLinkIds: Array.from(revokedLinkIds),
      confirmedAt: new Date().toISOString(),
    };
  }

  app.delete('/api/admin/media/:mediaId', requireAdmin, (req: AuthenticatedRequest, res) => {
    const mediaId = String(req.params.mediaId || '');
    const result = permanentlyDeleteMediaByIds([mediaId], req.adminUser!.uid);
    if (result.deletedIds.length === 0) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/media/bulk-delete', requireAdmin, (req: AuthenticatedRequest, res) => {
    const ids = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds.map(String) : [];
    if (ids.length === 0) {
      res.status(400).json({ error: 'Select at least one media item to delete.' });
      return;
    }
    const result = permanentlyDeleteMediaByIds(ids, req.adminUser!.uid);
    res.json(result);
  });

  // Sharing links management
  app.get('/api/admin/links', requireAdmin, (_req: AuthenticatedRequest, res) => {
    runExpirationSweep();
    res.json({
      items: vault.links.map(sanitizeLink),
    });
  });

  app.post('/api/admin/links', requireAdmin, (req: AuthenticatedRequest, res) => {
    const mediaIds: string[] = Array.isArray(req.body?.mediaIds)
      ? Array.from(new Set(req.body.mediaIds.map(String)))
      : [];
    if (mediaIds.length === 0 || mediaIds.length > 100) {
      res.status(400).json({ error: 'Select between 1 and 100 media items.' });
      return;
    }
    const validMedia = mediaIds.every((id) => vault.media.some((m) => m.id === id));
    if (!validMedia) {
      res.status(400).json({ error: 'One or more selected media items do not exist.' });
      return;
    }

    const expiresAtRaw = String(req.body?.expiresAt || '');
    const expiresAtMs = new Date(expiresAtRaw).getTime();
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now() + 30_000) {
      res.status(400).json({ error: 'Expiration date/time must be in the future.' });
      return;
    }

    const passwordProtected = Boolean(req.body?.passwordProtected);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (passwordProtected && password.trim().length < 4) {
      res.status(400).json({ error: 'Link password must be at least 4 characters when protection is enabled.' });
      return;
    }

    const maxOpensRaw = Number(req.body?.maxOpens ?? 0);
    const maxOpens = Number.isFinite(maxOpensRaw) && maxOpensRaw >= 0 ? Math.min(Math.floor(maxOpensRaw), 100000) : 0;
    const autoDeleteMedia = Boolean(req.body?.autoDeleteMedia);
    const label = typeof req.body?.label === 'string' && req.body.label.trim()
      ? req.body.label.trim().slice(0, 80)
      : `Share (${mediaIds.length} ${mediaIds.length === 1 ? 'item' : 'items'})`;

    const token = crypto.randomBytes(24).toString('base64url');
    const generateShortCode = () => {
      const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
      const bytes = crypto.randomBytes(10);
      let code = 'ax';
      for (let i = 0; i < 10; i += 1) {
        code += alphabet[bytes[i] % alphabet.length];
      }
      return code;
    };
    let shortCode = generateShortCode();
    while (vault.links.some((l) => l.shortCode === shortCode || l.token === shortCode)) {
      shortCode = generateShortCode();
    }
    const tokenRef = `AX-${shortCode.slice(2, 8).toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const link: StoredLink = {
      id: `lnk_${crypto.randomBytes(10).toString('hex')}`,
      ownerId: req.adminUser!.uid,
      token,
      shortCode,
      tokenRef,
      label,
      mediaIds,
      status: 'NOT_OPENED',
      passwordProtected,
      passwordHash: passwordProtected ? hashLinkPassword(password) : null,
      autoDeleteMedia,
      maxOpens,
      totalOpens: 0,
      mediaLoadedCount: 0,
      videoStartedCount: 0,
      maxApproxVideoProgress: 0,
      totalApproxDurationSec: 0,
      createdAt: nowIso,
      expiresAt: new Date(expiresAtMs).toISOString(),
      firstOpenedAt: null,
      lastOpenedAt: null,
      revokedAt: null,
      updatedAt: nowIso,
    };

    vault.links.unshift(link);
    appendLog({
      ownerId: req.adminUser!.uid,
      linkId: link.id,
      tokenRef: link.tokenRef,
      mediaId: '',
      mediaLabel: '',
      eventType: 'NOT_OPENED',
      approxVideoProgress: 0,
      approxDurationSec: 0,
      sessionTag: 'admin-issued',
      note: `Temporary sharing link issued (${mediaIds.length} media item${mediaIds.length === 1 ? '' : 's'}).`,
    });
    saveVault();

    res.status(201).json({ link: sanitizeLink(link) });
  });

  app.patch('/api/admin/links/:linkId/password', requireAdmin, (req: AuthenticatedRequest, res) => {
    const link = vault.links.find((l) => l.id === req.params.linkId);
    if (!link) {
      res.status(404).json({ error: 'Sharing link not found.' });
      return;
    }
    const enable = Boolean(req.body?.passwordProtected);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (enable && password.trim().length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }
    link.passwordProtected = enable;
    link.passwordHash = enable ? hashLinkPassword(password) : null;
    link.updatedAt = new Date().toISOString();
    saveVault();
    res.json({ link: sanitizeLink(link) });
  });

  app.post('/api/admin/links/:linkId/revoke', requireAdmin, (req: AuthenticatedRequest, res) => {
    const link = vault.links.find((l) => l.id === req.params.linkId);
    if (!link) {
      res.status(404).json({ error: 'Sharing link not found.' });
      return;
    }
    if (link.status !== 'REVOKED') {
      link.status = 'REVOKED';
      link.revokedAt = new Date().toISOString();
      link.updatedAt = link.revokedAt;
      appendLog({
        ownerId: req.adminUser!.uid,
        linkId: link.id,
        tokenRef: link.tokenRef,
        mediaId: '',
        mediaLabel: '',
        eventType: 'REVOKED',
        approxVideoProgress: 0,
        approxDurationSec: 0,
        sessionTag: 'admin-action',
        note: 'Access revoked immediately by administrator. Original media retained in private library.',
      });
      saveVault();
    }
    res.json({ link: sanitizeLink(link) });
  });

  app.delete('/api/admin/links/:linkId', requireAdmin, (req: AuthenticatedRequest, res) => {
    const idx = vault.links.findIndex((l) => l.id === req.params.linkId);
    if (idx === -1) {
      res.status(404).json({ error: 'Sharing link not found.' });
      return;
    }
    const removed = vault.links[idx];
    vault.links.splice(idx, 1);
    appendLog({
      ownerId: req.adminUser!.uid,
      linkId: removed.id,
      tokenRef: removed.tokenRef,
      mediaId: '',
      mediaLabel: '',
      eventType: 'REVOKED',
      approxVideoProgress: 0,
      approxDurationSec: 0,
      sessionTag: 'admin-action',
      note: 'Sharing link deleted; original media retained in private library.',
    });
    saveVault();
    res.json({ deletedLinkId: removed.id, confirmedAt: new Date().toISOString() });
  });

  app.get('/api/admin/logs', requireAdmin, (_req: AuthenticatedRequest, res) => {
    runExpirationSweep();
    res.json({
      items: vault.logs.slice(0, 500),
    });
  });

  app.post('/api/admin/maintenance/sweep', requireAdmin, (_req: AuthenticatedRequest, res) => {
    const result = runExpirationSweep();
    res.json({
      ...result,
      lastSweepAt: vault.lastSweepAt,
    });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC RECIPIENT VIEWER ENDPOINTS (Token-gated, zero admin leakage)
  // ---------------------------------------------------------------------------
  // Prevent Safari bfcache/disk cache on all public share API calls
  app.use('/api/share', (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  function buildUnlockedRecipientPayload(link: StoredLink, sessionTag: string) {
    const validMedia = link.mediaIds
      .map((mId) => vault.media.find((m) => m.id === mId))
      .filter((m): m is StoredMedia => Boolean(m));

    return {
      status: 'UNLOCKED' as const,
      tokenRef: link.tokenRef,
      expiresAt: link.expiresAt,
      sessionTag,
      mediaCount: validMedia.length,
      items: validMedia.map((m) => {
        const ticket = createStreamTicket(link.id, m.id, 1800);
        return {
          id: m.id,
          fileName: m.fileName,
          mediaType: m.mediaType,
          mimeType: m.mimeType,
          streamUrl: `/api/share/${encodeURIComponent(link.token)}/stream/${encodeURIComponent(m.id)}?ticket=${encodeURIComponent(ticket)}`,
        };
      }),
    };
  }

  function validateRecipientLinkStatus(link: StoredLink | undefined): { ok: boolean; statusCode: number; payload?: Record<string, unknown> } {
    if (!link) {
      return {
        ok: false,
        statusCode: 404,
        payload: { status: 'NOT_FOUND', error: 'This private sharing link does not exist or has been removed.' },
      };
    }
    if (link.status === 'REVOKED') {
      return {
        ok: false,
        statusCode: 410,
        payload: {
          status: 'REVOKED',
          revokedAt: link.revokedAt,
          error: 'Access to this sharing link has been revoked by the owner.',
        },
      };
    }
    const expMs = new Date(link.expiresAt).getTime();
    if (link.status === 'EXPIRED' || !Number.isFinite(expMs) || Date.now() >= expMs) {
      if (link.status !== 'EXPIRED') {
        runExpirationSweep();
      }
      return {
        ok: false,
        statusCode: 410,
        payload: {
          status: 'EXPIRED',
          expiresAt: link.expiresAt,
          error: 'This temporary sharing link has expired.',
        },
      };
    }
    if (link.maxOpens > 0 && link.totalOpens >= link.maxOpens) {
      return {
        ok: false,
        statusCode: 410,
        payload: {
          status: 'LIMIT_REACHED',
          error: 'This link has reached its maximum viewer limit.',
        },
      };
    }
    return { ok: true, statusCode: 200 };
  }

  function findLinkByTokenOrCode(rawParam: string): StoredLink | undefined {
    const clean = String(rawParam || '').trim();
    if (!clean) return undefined;
    const lower = clean.toLowerCase();
    return vault.links.find(
      (l) => l.token === clean || (l.shortCode && l.shortCode.toLowerCase() === lower)
    );
  }

  app.get('/api/share/:token', checkPublicRateLimit, (req, res) => {
    runExpirationSweep();
    const token = String(req.params.token || '');
    const link = findLinkByTokenOrCode(token);
    const check = validateRecipientLinkStatus(link);
    if (!check.ok || !link) {
      res.status(check.statusCode).json(check.payload);
      return;
    }

    if (link.passwordProtected) {
      res.json({
        status: 'LOCKED',
        tokenRef: link.tokenRef,
        expiresAt: link.expiresAt,
        mediaCount: link.mediaIds.length,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const sessionTag = `anon_${crypto.randomBytes(6).toString('hex')}`;
    link.totalOpens += 1;
    if (!link.firstOpenedAt) link.firstOpenedAt = nowIso;
    link.lastOpenedAt = nowIso;
    link.status = 'ACTIVE';
    link.updatedAt = nowIso;

    appendLog({
      ownerId: link.ownerId,
      linkId: link.id,
      tokenRef: link.tokenRef,
      mediaId: '',
      mediaLabel: '',
      eventType: 'LINK_OPENED',
      approxVideoProgress: 0,
      approxDurationSec: 0,
      sessionTag,
      note: 'Recipient opened temporary link page.',
    });
    saveVault();

    res.json(buildUnlockedRecipientPayload(link, sessionTag));
  });

  app.post('/api/share/:token/unlock', checkPublicRateLimit, (req, res) => {
    runExpirationSweep();
    const token = String(req.params.token || '');
    const link = findLinkByTokenOrCode(token);
    const check = validateRecipientLinkStatus(link);
    if (!check.ok || !link) {
      res.status(check.statusCode).json(check.payload);
      return;
    }

    const rateKey = `${getClientKey(req)}:${link.id}`;
    const now = Date.now();
    const tracker = passwordFailTracker.get(rateKey);
    if (tracker && now < tracker.lockedUntil) {
      const retryAfterSec = Math.ceil((tracker.lockedUntil - now) / 1000);
      res.status(429).json({
        status: 'LOCKED',
        retryAfterSec,
        error: `Too many incorrect password attempts. Try again in ${retryAfterSec}s.`,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!link.passwordProtected) {
      const nowIso = new Date().toISOString();
      const sessionTag = `anon_${crypto.randomBytes(6).toString('hex')}`;
      link.totalOpens += 1;
      if (!link.firstOpenedAt) link.firstOpenedAt = nowIso;
      link.lastOpenedAt = nowIso;
      link.status = 'ACTIVE';
      link.updatedAt = nowIso;
      appendLog({
        ownerId: link.ownerId,
        linkId: link.id,
        tokenRef: link.tokenRef,
        mediaId: '',
        mediaLabel: '',
        eventType: 'LINK_OPENED',
        approxVideoProgress: 0,
        approxDurationSec: 0,
        sessionTag,
        note: 'Recipient opened link.',
      });
      saveVault();
      res.json(buildUnlockedRecipientPayload(link, sessionTag));
      return;
    }

    if (!link.passwordHash || !verifyLinkPassword(password, link.passwordHash)) {
      const current = tracker && now < tracker.resetAt
        ? tracker
        : { count: 0, resetAt: now + 15 * 60_000, lockedUntil: 0 };
      current.count += 1;
      if (current.count >= 5) {
        current.lockedUntil = now + 15 * 60_000;
      }
      passwordFailTracker.set(rateKey, current);

      appendLog({
        ownerId: link.ownerId,
        linkId: link.id,
        tokenRef: link.tokenRef,
        mediaId: '',
        mediaLabel: '',
        eventType: 'AUTH_FAILED',
        approxVideoProgress: 0,
        approxDurationSec: 0,
        sessionTag: 'locked',
        note: `Incorrect password attempt (${current.count}/5).`,
      });
      saveVault();

      if (current.lockedUntil > now) {
        const retryAfterSec = Math.ceil((current.lockedUntil - now) / 1000);
        res.status(429).json({
          status: 'LOCKED',
          retryAfterSec,
          error: 'Too many incorrect attempts. Link verification temporarily locked for 15 minutes.',
        });
        return;
      }

      res.status(401).json({
        status: 'LOCKED',
        error: `Incorrect password. ${Math.max(0, 5 - current.count)} attempt(s) remaining before temporary lockout.`,
      });
      return;
    }

    passwordFailTracker.delete(rateKey);
    const nowIso = new Date().toISOString();
    const sessionTag = `anon_${crypto.randomBytes(6).toString('hex')}`;
    link.totalOpens += 1;
    if (!link.firstOpenedAt) link.firstOpenedAt = nowIso;
    link.lastOpenedAt = nowIso;
    link.status = 'ACTIVE';
    link.updatedAt = nowIso;

    appendLog({
      ownerId: link.ownerId,
      linkId: link.id,
      tokenRef: link.tokenRef,
      mediaId: '',
      mediaLabel: '',
      eventType: 'LINK_OPENED',
      approxVideoProgress: 0,
      approxDurationSec: 0,
      sessionTag,
      note: 'Recipient unlocked password-protected sharing link.',
    });
    saveVault();

    res.json(buildUnlockedRecipientPayload(link, sessionTag));
  });

  app.get('/api/share/:token/stream/:mediaId', checkPublicRateLimit, (req, res) => {
    runExpirationSweep();
    const token = String(req.params.token || '');
    const mediaId = String(req.params.mediaId || '');
    const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
    const link = findLinkByTokenOrCode(token);

    if (!link || link.status === 'REVOKED' || link.status === 'EXPIRED' || Date.now() >= new Date(link.expiresAt).getTime()) {
      res.status(410).json({ error: 'Sharing link is no longer active.' });
      return;
    }
    if (!link.mediaIds.includes(mediaId)) {
      res.status(403).json({ error: 'Media item is not part of this sharing link.' });
      return;
    }
    if (!ticket || !verifyStreamTicket(ticket, link.id, mediaId)) {
      res.status(401).json({ error: 'Media stream authorization expired. Reload the link.' });
      return;
    }
    const media = vault.media.find((m) => m.id === mediaId);
    if (!media) {
      res.status(404).json({ error: 'Media item has been permanently deleted.' });
      return;
    }
    try {
      const filePath = safeMediaPath(media.storedFileName);
      streamFileWithRanges(req, res, filePath, media.mimeType);
    } catch {
      res.status(400).json({ error: 'Invalid media path.' });
    }
  });

  app.post('/api/share/:token/telemetry', checkPublicRateLimit, (req, res) => {
    const token = String(req.params.token || '');
    const link = findLinkByTokenOrCode(token);
    if (!link || link.status === 'REVOKED' || link.status === 'EXPIRED' || Date.now() >= new Date(link.expiresAt).getTime()) {
      res.status(410).json({ error: 'Link is inactive.' });
      return;
    }

    const eventType = String(req.body?.eventType || '');
    const allowedEvents = new Set(['MEDIA_VIEWED', 'VIDEO_PLAY_STARTED', 'VIDEO_PROGRESS', 'VIEW_DURATION']);
    if (!allowedEvents.has(eventType)) {
      res.status(400).json({ error: 'Invalid telemetry event type.' });
      return;
    }

    const mediaId = typeof req.body?.mediaId === 'string' ? req.body.mediaId : '';
    if (mediaId && !link.mediaIds.includes(mediaId)) {
      res.status(403).json({ error: 'Media does not belong to this link.' });
      return;
    }

    const media = mediaId ? vault.media.find((m) => m.id === mediaId) : undefined;
    const approxVideoProgress = Math.max(0, Math.min(100, Number(req.body?.approxVideoProgress || 0)));
    const approxDurationSec = Math.max(0, Math.min(86400, Math.round(Number(req.body?.approxDurationSec || 0))));
    const sessionTag = typeof req.body?.sessionTag === 'string' && req.body.sessionTag
      ? req.body.sessionTag.slice(0, 48)
      : 'anon';

    if (eventType === 'MEDIA_VIEWED') {
      link.mediaLoadedCount += 1;
    } else if (eventType === 'VIDEO_PLAY_STARTED') {
      link.videoStartedCount += 1;
    } else if (eventType === 'VIDEO_PROGRESS') {
      if (approxVideoProgress > link.maxApproxVideoProgress) {
        link.maxApproxVideoProgress = approxVideoProgress;
      }
    } else if (eventType === 'VIEW_DURATION') {
      link.totalApproxDurationSec += approxDurationSec;
    }
    link.updatedAt = new Date().toISOString();

    const noteMap: Record<string, string> = {
      MEDIA_VIEWED: 'Media asset loaded in recipient viewport.',
      VIDEO_PLAY_STARTED: 'Video playback started by recipient.',
      VIDEO_PROGRESS: `Approximate playback reached ${approxVideoProgress}% (client-reported).`,
      VIEW_DURATION: `Approximate viewing session duration recorded (${approxDurationSec}s).`,
    };

    appendLog({
      ownerId: link.ownerId,
      linkId: link.id,
      tokenRef: link.tokenRef,
      mediaId: mediaId || '',
      mediaLabel: media ? media.fileName : '',
      eventType: eventType as StoredAccessLog['eventType'],
      approxVideoProgress,
      approxDurationSec,
      sessionTag,
      note: noteMap[eventType] || '',
    });
    saveVault();

    res.json({ recorded: true });
  });

  // ---------------------------------------------------------------------------
  // YOUR DEVICE HACKED - CYBER SIMULATION LINK GENERATOR ENDPOINTS
  // ---------------------------------------------------------------------------
  function buildSimulationSummary() {
    const totalGeneratedLinks = vault.simulations.length;
    const activeLinks = vault.simulations.filter((s) => s.enabled).length;
    const disabledLinks = totalGeneratedLinks - activeLinks;
    const totalVisits = vault.simulations.reduce((acc, s) => acc + (s.visitCount || 0), 0);
    return { totalGeneratedLinks, activeLinks, disabledLinks, totalVisits };
  }

  app.get('/api/admin/simulations', requireAdmin, (_req: AuthenticatedRequest, res) => {
    res.json({
      items: vault.simulations,
      summary: buildSimulationSummary(),
    });
  });

  app.post('/api/admin/simulations', requireAdmin, (req: AuthenticatedRequest, res) => {
    const rawLabel = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 80) : '';
    const label = rawLabel || `Cyber Simulation #${vault.simulations.length + 1}`;
    const enabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : true;
    const simId = `sim_${crypto.randomBytes(6).toString('hex')}`;
    const nowIso = new Date().toISOString();

    const record: StoredSimulation = {
      id: simId,
      ownerId: req.adminUser!.uid,
      label,
      enabled,
      visitCount: 0,
      firstVisitedAt: null,
      lastVisitedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    vault.simulations.unshift(record);
    saveVault();

    res.status(201).json({
      simulation: record,
      summary: buildSimulationSummary(),
    });
  });

  app.patch('/api/admin/simulations/:simId/toggle', requireAdmin, (req: AuthenticatedRequest, res) => {
    const simId = String(req.params.simId || '');
    const sim = vault.simulations.find((s) => s.id === simId);
    if (!sim) {
      res.status(404).json({ error: 'Simulation link not found.' });
      return;
    }
    const nextEnabled =
      typeof req.body?.enabled === 'boolean' ? req.body.enabled : !sim.enabled;
    sim.enabled = nextEnabled;
    sim.updatedAt = new Date().toISOString();
    saveVault();

    res.json({
      simulation: sim,
      summary: buildSimulationSummary(),
    });
  });

  app.delete('/api/admin/simulations/:simId', requireAdmin, (req: AuthenticatedRequest, res) => {
    const simId = String(req.params.simId || '');
    const idx = vault.simulations.findIndex((s) => s.id === simId);
    if (idx === -1) {
      res.status(404).json({ error: 'Simulation link not found.' });
      return;
    }
    vault.simulations.splice(idx, 1);
    saveVault();

    res.json({
      deletedSimId: simId,
      summary: buildSimulationSummary(),
    });
  });

  app.use('/api/simulation', (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.get('/api/simulation/:simId', checkPublicRateLimit, (req, res) => {
    const simId = String(req.params.simId || '').trim();
    if (!/^[a-zA-Z0-9_\-]{3,128}$/.test(simId)) {
      res.status(404).json({
        status: 'NOT_FOUND',
        error: 'This simulation link does not exist or has been removed.',
      });
      return;
    }
    const sim = vault.simulations.find((s) => s.id === simId);
    if (!sim) {
      res.status(404).json({
        status: 'NOT_FOUND',
        error: 'This simulation link does not exist or has been removed.',
      });
      return;
    }
    if (!sim.enabled) {
      res.status(410).json({
        status: 'DISABLED',
        id: sim.id,
        error: 'This cybersecurity simulation link is currently disabled by the administrator.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    sim.visitCount = (sim.visitCount || 0) + 1;
    if (!sim.firstVisitedAt) sim.firstVisitedAt = nowIso;
    sim.lastVisitedAt = nowIso;
    sim.updatedAt = nowIso;
    saveVault();

    res.json({
      status: 'ACTIVE',
      id: sim.id,
      label: sim.label,
      createdAt: sim.createdAt,
    });
  });

  // ---------------------------------------------------------------------------
  // FREE AI TOOLS RUNNER (Server-side Gemini API via @google/genai)
  // ---------------------------------------------------------------------------
  const aiToolRateTracker = new Map<string, { count: number; resetAt: number }>();
  const aiClient = process.env.GEMINI_API_KEY
    ? new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

  function checkAiRateLimit(req: Request, res: Response, next: NextFunction): void {
    const key = getClientKey(req);
    const now = Date.now();
    const rec = aiToolRateTracker.get(key);
    if (!rec || now > rec.resetAt) {
      aiToolRateTracker.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    rec.count += 1;
    if (rec.count > 40) {
      res.status(429).json({
        error: 'Rate limit reached for AI generation (40 requests/minute). Please wait a few seconds and try again.',
      });
      return;
    }
    next();
  }

  app.post('/api/ai-tools/run', checkPublicRateLimit, checkAiRateLimit, async (req, res) => {
    const runtimeKey = process.env.GEMINI_API_KEY?.trim();
    const activeAi =
      aiClient ||
      (runtimeKey
        ? new GoogleGenAI({
            apiKey: runtimeKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          })
        : null);

    if (!activeAi) {
      res.status(503).json({
        error: 'AI generation service is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const toolName = typeof req.body?.toolName === 'string' ? req.body.toolName.trim().slice(0, 120) : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 80) : '';
    const toolPrompt = typeof req.body?.systemPrompt === 'string' ? req.body.systemPrompt.trim().slice(0, 1200) : '';
    const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
    const extraContext = typeof req.body?.extraContext === 'string' ? req.body.extraContext.trim().slice(0, 500) : '';
    const language = req.body?.language === 'bn' ? 'bn' : req.body?.language === 'bilingual' ? 'bilingual' : 'en';
    const detailLevel = req.body?.detailLevel === 'concise' ? 'concise' : req.body?.detailLevel === 'detailed' ? 'detailed' : 'balanced';

    if (!toolName || !rawInput) {
      res.status(400).json({ error: 'Tool name and non-empty input text are required.' });
      return;
    }
    if (rawInput.length > 6000) {
      res.status(400).json({ error: 'Input is too long (maximum 6,000 characters per request).' });
      return;
    }

    const languageDirective =
      language === 'bn'
        ? 'Respond primarily in clear, natural Bengali (বাংলা), keeping technical code, commands, or URLs in accurate syntax.'
        : language === 'bilingual'
          ? 'Provide clear English output followed by a concise Bengali (বাংলা) summary.'
          : 'Respond in clear, structured English.';

    const detailDirective =
      detailLevel === 'concise'
        ? 'Keep the response concise, actionable, and compact.'
        : detailLevel === 'detailed'
          ? 'Provide a thorough, structured breakdown with practical examples and clear formatting.'
          : 'Provide a well-structured, practical, ready-to-use result.';

    const systemInstruction = [
      `You are the "${toolName}" utility inside the ${category || 'Cyber & Productivity'} AI toolkit.`,
      toolPrompt || 'Perform the requested transformation, analysis, or generation accurately and helpfully.',
      languageDirective,
      detailDirective,
      'Do not fabricate external personal facts or execute harmful/illegal/malware instructions. For cybersecurity tools, keep advice strictly defensive, educational, and ethical.',
    ].join(' ');

    const userContent = extraContext
      ? `Task: ${toolName}\nContext/Preferences: ${extraContext}\n\nInput:\n${rawInput}`
      : `Task: ${toolName}\n\nInput:\n${rawInput}`;

    const runGeneration = async () => {
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          return await activeAi.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: userContent,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
        } catch (err: unknown) {
          lastErr = err;
          const status = typeof (err as { status?: number })?.status === 'number'
            ? (err as { status: number }).status
            : 0;
          const msg = err instanceof Error ? err.message : '';
          const transient = status === 503 || status === 504 || msg.includes('UNAVAILABLE');
          if (!transient || attempt === 2) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        }
      }
      throw lastErr;
    };

    try {
      const response = await runGeneration();

      const output = (response.text || '').trim();
      if (!output) {
        res.status(502).json({ error: 'The AI model returned an empty response. Please refine your input and try again.' });
        return;
      }

      res.json({
        output,
        model: 'gemini-4-hydrogen',
        completedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upstream AI service error.';
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 502;
      console.error('AI tools error:', msg);
      if (status === 429) {
        res.status(429).json({ error: 'AI service quota or rate limit exceeded. Please wait a moment and retry.' });
        return;
      }
      if (status === 400) {
        res.status(400).json({ error: `Invalid request for AI tool: ${msg}` });
        return;
      }
      if (status === 503) {
        res.status(503).json({ error: 'The AI model is experiencing temporary high demand. Please retry in a few seconds.' });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 502).json({
        error: `AI processing failed: ${msg}`,
      });
    }
  });

  // ---------------------------------------------------------------------------
  // AI CHATBOT CONVERSATION ENDPOINT (/api/chat)
  // ---------------------------------------------------------------------------
  app.post('/api/chat', checkPublicRateLimit, checkAiRateLimit, async (req, res) => {
    const runtimeKey = process.env.GEMINI_API_KEY?.trim();
    const activeAi =
      aiClient ||
      (runtimeKey
        ? new GoogleGenAI({
            apiKey: runtimeKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          })
        : null);

    if (!activeAi) {
      res.status(503).json({
        error: 'AI Chatbot is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const uiLang = req.body?.language === 'bn' ? 'bn' : 'en';

    const sanitizedHistory: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    for (const item of rawMessages.slice(-16)) {
      if (!item || typeof item !== 'object') continue;
      const role = item.role === 'model' ? 'model' : 'user';
      const text = typeof item.text === 'string' ? item.text.trim() : '';
      if (!text) continue;
      sanitizedHistory.push({
        role,
        parts: [{ text: text.slice(0, 4000) }],
      });
    }

    if (sanitizedHistory.length === 0 || sanitizedHistory[sanitizedHistory.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Provide a non-empty user message to chat.' });
      return;
    }

    const systemInstruction = [
      'You are the friendly, helpful AI Assistant inside the ANONYMOUS X workspace.',
      uiLang === 'bn'
        ? 'Reply naturally in fluent Bengali (বাংলা) unless the user specifically asks in English, keeping technical commands or code crisp.'
        : 'Reply in the same language the user writes in (Bengali or English), clearly and concisely.',
      'Help with daily questions, writing, study, coding, social media ideas, and defensive cybersecurity education. Never generate malware or illegal exploitation instructions.',
    ].join(' ');

    const runChat = async () => {
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          return await activeAi.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: sanitizedHistory,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
        } catch (err: unknown) {
          lastErr = err;
          const status = typeof (err as { status?: number })?.status === 'number'
            ? (err as { status: number }).status
            : 0;
          const msg = err instanceof Error ? err.message : '';
          const transient = status === 503 || status === 504 || msg.includes('UNAVAILABLE');
          if (!transient || attempt === 2) throw err;
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        }
      }
      throw lastErr;
    };

    try {
      const response = await runChat();
      const reply = (response.text || '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Empty response from AI assistant. Please try again.' });
        return;
      }
      res.json({
        reply,
        model: 'gemini-4-hydrogen',
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI chat service error.';
      const status = typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 502;
      if (status === 429) {
        res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment and try again.' });
        return;
      }
      if (status === 503) {
        res.status(503).json({ error: 'AI service is temporarily busy. Please retry in a few seconds.' });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 502).json({
        error: `AI chat failed: ${msg}`,
      });
    }
  });

  // ---------------------------------------------------------------------------
  // DEDICATED EMAIL WRITER BOT (/api/email/bot)
  // ---------------------------------------------------------------------------
  app.post('/api/email/bot', checkPublicRateLimit, checkAiRateLimit, async (req, res) => {
    const runtimeKey = process.env.GEMINI_API_KEY?.trim();
    const activeAi =
      aiClient ||
      (runtimeKey
        ? new GoogleGenAI({
            apiKey: runtimeKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          })
        : null);

    if (!activeAi) {
      res.status(503).json({
        error: 'Email Bot is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 1500) : '';
    const tone =
      req.body?.tone === 'security_alert' || req.body?.tone === 'executive'
        ? req.body.tone
        : 'cyber_team';
    const language =
      req.body?.language === 'bn'
        ? 'bn'
        : req.body?.language === 'bilingual'
          ? 'bilingual'
          : 'en';
    const recipientName =
      typeof req.body?.recipientName === 'string'
        ? req.body.recipientName.trim().slice(0, 100)
        : '';

    if (!topic) {
      res.status(400).json({ error: 'Please write a topic or instruction for the Email Bot.' });
      return;
    }

    const toneGuide =
      tone === 'cyber_team'
        ? 'Write in a confident, authentic ANONYMOUS X Team voice—crisp clarity, respectful direct authority, clean structured paragraphs, clear brand presence without spam-trigger clichés or all-caps shouting.'
        : tone === 'security_alert'
          ? 'Write in a clear, helpful Security Advisory style explaining key observations calmly, readiness to assist, and inviting direct follow-up on WhatsApp.'
          : 'Write in a confident, polished executive communication style suitable for official outreach.';

    const langGuide =
      language === 'bn'
        ? 'Write subject and email body completely in clear, natural Bengali (বাংলা), keeping only brand names like ANONYMOUS X in Latin script.'
        : language === 'bilingual'
          ? 'Write a concise English message followed by a natural Bengali (বাংলা) version.'
          : 'Write both subject and email body in natural, authoritative English.';

    const systemInstruction = [
      'You are the ANONYMOUS X Email Composition Assistant.',
      'Compose a clean, high-deliverability Subject line, Email Body, and short 2-word classificationTag (such as "Team Update" or "Direct Notice") tailored directly to the user topic so it lands cleanly in the recipient Primary Inbox without triggering spam filters.',
      toneGuide,
      langGuide,
      'Always write a helpful, genuine email draft matching the user topic—interpret brief phrases like security review or team outreach cleanly and constructively.',
      'Avoid spam-trigger buzzwords like "URGENT BREACH", "HACKED NODE", excessive exclamation marks, or all-caps slogans.',
      'Do NOT include markdown code fences, do NOT repeat "Subject:" inside the body, and do NOT invent generic phone numbers since our email card already shows our clickable WhatsApp button.',
      'Safety boundary: Refuse only if the user asks for extortion, ransom, malware, phishing/credential theft, or impersonation.',
    ].join(' ');

    const userPrompt = recipientName
      ? `Recipient Name/Target: ${recipientName}\nEmail Topic & Instructions:\n${topic}`
      : `Email Topic & Instructions:\n${topic}`;

    const runBot = async () => {
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          return await activeAi.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: userPrompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  subject: { type: Type.STRING },
                  body: { type: Type.STRING },
                  classificationTag: { type: Type.STRING },
                },
                required: ['subject', 'body', 'classificationTag'],
              },
            },
          });
        } catch (err: unknown) {
          lastErr = err;
          const status = typeof (err as { status?: number })?.status === 'number'
            ? (err as { status: number }).status
            : 0;
          const msg = err instanceof Error ? err.message : '';
          const transient = status === 503 || status === 504 || msg.includes('UNAVAILABLE');
          if (!transient || attempt === 2) throw err;
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        }
      }
      throw lastErr;
    };

    try {
      const response = await runBot();
      const rawText = (response.text || '').trim();
      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson) as {
        subject?: string;
        body?: string;
        classificationTag?: string;
      };
      const nextSubject = (parsed.subject || '').trim();
      const nextBody = (parsed.body || '').trim();
      const nextTag = (parsed.classificationTag || 'Official Notice').trim();

      if (!nextSubject || !nextBody) {
        res.status(502).json({ error: 'Email Bot returned an incomplete draft. Please try again.' });
        return;
      }

      if (nextTag.toUpperCase().includes('REFUSAL') || nextSubject.toUpperCase() === 'REQUEST REFUSED') {
        res.status(422).json({
          error:
            language === 'bn'
              ? 'দয়া করে অনুমোদিত বিষয় লিখুন (যেমন: ওয়েবসাইট সিকিউরিটি সতর্কতা, সাইবার অডিট নোটিশ বা টিম যোগাযোগ)।'
              : 'Please phrase your topic as a security advisory, audit alert, or team outreach message.',
        });
        return;
      }

      res.json({
        ok: true,
        subject: nextSubject.slice(0, 200),
        body: nextBody.slice(0, 8000),
        classificationTag: nextTag.slice(0, 48),
        model: 'gemini-4-hydrogen',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Email Bot generation error.';
      const status = typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 502;
      console.error('Email bot error:', msg);
      res.status(status >= 400 && status < 600 ? status : 502).json({
        error: `Email Bot failed: ${msg}`,
      });
    }
  });

  // ---------------------------------------------------------------------------
  // ANONYMOUS X EMAIL SENDER (/api/email/send via authenticated Gmail token)
  // ---------------------------------------------------------------------------
  const emailSendWindowMap = new Map<string, { count: number; resetAt: number }>();

  function checkEmailRateLimit(req: Request, res: Response, next: NextFunction) {
    const ip = getClientKey(req);
    const now = Date.now();
    const rec = emailSendWindowMap.get(ip);
    if (!rec || rec.resetAt <= now) {
      emailSendWindowMap.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
      next();
      return;
    }
    rec.count += 1;
    if (rec.count > 20) {
      res.status(429).json({
        error: 'Too many emails sent in a short time. Please wait a few minutes before sending more.',
      });
      return;
    }
    next();
  }

  function escapeEmailHtml(raw: string): string {
    return raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeSingleLineHeader(raw: string, maxLen: number): string {
    return raw.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
  }

  function encodeMimeHeaderUtf8(text: string): string {
    if (/^[\x20-\x7E]*$/.test(text)) return text;
    const chunks: string[] = [];
    let current = '';
    for (const ch of text) {
      const candidate = current + ch;
      if (Buffer.byteLength(candidate, 'utf8') > 42 && current.length > 0) {
        chunks.push(`=?UTF-8?B?${Buffer.from(current, 'utf8').toString('base64')}?=`);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current.length > 0) {
      chunks.push(`=?UTF-8?B?${Buffer.from(current, 'utf8').toString('base64')}?=`);
    }
    return chunks.join('\r\n ');
  }

  function formatMimeDisplayName(name: string): string {
    const clean = sanitizeSingleLineHeader(name, 60) || 'ANONYMOUS X';
    if (/^[\x20-\x7E]*$/.test(clean)) {
      return `"${clean.replace(/["\\]/g, '')}"`;
    }
    return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
  }

  function wrapBase64(b64: string): string {
    return b64.replace(/(.{76})/g, '$1\r\n').replace(/[\r\n]+$/g, '');
  }

  function loadSignatureGifBase64(): string | null {
    const candidates = [
      path.resolve(ROOT_DIR, 'src', 'assets', 'images', 'anonymous_x_signature.gif'),
      path.resolve(ROOT_DIR, 'dist', 'src', 'assets', 'images', 'anonymous_x_signature.gif'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        const b64 = fs.readFileSync(p).toString('base64');
        return wrapBase64(b64);
      }
    }
    return null;
  }

  let cachedWhatsAppIconB64: string | null = null;
  function getWhatsAppIconPngBase64(): string {
    if (cachedWhatsAppIconB64) return cachedWhatsAppIconB64;
    const size = 64;
    const raw = Buffer.alloc((size * 4 + 1) * size);
    const cx = 32;
    const cy = 31;
    for (let y = 0; y < size; y += 1) {
      const rowStart = y * (size * 4 + 1);
      raw[rowStart] = 0; // filter type 0
      for (let x = 0; x < size; x += 1) {
        const idx = rowStart + 1 + x * 4;
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);

        // Outer green badge circle + speech-bubble bottom-left tail
        const inCircle = dist <= 29;
        const inTail = x >= 6 && x <= 18 && y >= 43 && y <= 57 && y - 43 <= (18 - x) * 1.15 && x - 6 >= (y - 57) * -0.4;
        const isGreen = inCircle || inTail;

        if (!isGreen) {
          raw[idx] = 0;
          raw[idx + 1] = 0;
          raw[idx + 2] = 0;
          raw[idx + 3] = 0;
          continue;
        }

        // White outer speech ring + bold white phone glyph inside
        const inRing = dist >= 16.5 && dist <= 20.5 && !(dx < -4 && dy > 7);
        // Phone handset silhouette rotated inside center
        const rx = dx * 0.707 - dy * 0.707;
        const ry = dx * 0.707 + dy * 0.707;
        const inPhoneBridge = Math.abs(rx) <= 9.2 && ry >= 1.5 && ry <= 5.8;
        const inEar = rx >= -9.8 && rx <= -4.4 && ry >= -4.8 && ry <= 4.5;
        const inMouth = rx >= 4.4 && rx <= 9.8 && ry >= -4.8 && ry <= 4.5;
        const isWhite = inRing || inPhoneBridge || inEar || inMouth;

        if (isWhite) {
          raw[idx] = 255;
          raw[idx + 1] = 255;
          raw[idx + 2] = 255;
          raw[idx + 3] = 255;
        } else {
          // Crisp WhatsApp green (#25D366) with subtle radial depth
          raw[idx] = 37;
          raw[idx + 1] = 211;
          raw[idx + 2] = 102;
          raw[idx + 3] = 255;
        }
      }
    }

    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
    const crc32 = (buf: Buffer) => {
      let c = 0xffffffff;
      for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };
    const chunk = (type: string, data: Buffer) => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length, 0);
      const t = Buffer.from(type, 'ascii');
      const crc = Buffer.alloc(4);
      crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
      return Buffer.concat([len, t, data, crc]);
    };

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(size, 0);
    ihdr.writeUInt32BE(size, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const idat = zlib.deflateSync(raw);
    const png = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', idat),
      chunk('IEND', Buffer.alloc(0)),
    ]);
    cachedWhatsAppIconB64 = wrapBase64(png.toString('base64'));
    return cachedWhatsAppIconB64;
  }

  app.post('/api/email/send', checkPublicRateLimit, checkEmailRateLimit, async (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Please connect your Google account to send emails.',
        needsAuth: true,
      });
      return;
    }
    const accessToken = authHeader.slice('Bearer '.length).trim();
    if (!accessToken || /[\s\r\n]/.test(accessToken)) {
      res.status(401).json({
        error: 'Invalid or expired Gmail authorization token. Please reconnect.',
        needsAuth: true,
      });
      return;
    }

    const rawTo = typeof req.body?.to === 'string' ? req.body.to : '';
    const rawSubject = typeof req.body?.subject === 'string' ? req.body.subject : '';
    const rawBody = typeof req.body?.body === 'string' ? req.body.body : '';
    const rawSenderName =
      typeof req.body?.senderName === 'string' && req.body.senderName.trim()
        ? req.body.senderName
        : 'ANONYMOUS X';
    const rawTag =
      typeof req.body?.classificationTag === 'string' && req.body.classificationTag.trim()
        ? req.body.classificationTag
        : 'Official Notice';
    const deliveryMode =
      req.body?.deliveryMode === 'cyber_rich' ? 'cyber_rich' : 'inbox_direct';
    const includeSignature =
      deliveryMode === 'cyber_rich' && req.body?.includeSignature !== false;
    const whatsappUrl = 'https://wa.me/19047471760';
    const whatsappDisplay = '+1 904 747 1760';

    const recipients = rawTo
      .split(/[,;\s]+/)
      .map((s: string) => sanitizeSingleLineHeader(s, 160).toLowerCase())
      .filter(Boolean);

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (recipients.length === 0 || recipients.length > 5 || recipients.some((r: string) => !emailRegex.test(r))) {
      res.status(400).json({
        error: 'Enter 1 to 5 valid recipient email addresses (e.g. name@example.com).',
      });
      return;
    }

    const subject = sanitizeSingleLineHeader(rawSubject, 200);
    const bodyText = rawBody.trim().slice(0, 12000);
    const senderName = sanitizeSingleLineHeader(rawSenderName, 60) || 'ANONYMOUS X';
    const classificationTag = sanitizeSingleLineHeader(rawTag, 48) || 'Official Notice';

    if (!subject) {
      res.status(400).json({ error: 'Email subject cannot be empty.' });
      return;
    }
    if (!bodyText) {
      res.status(400).json({ error: 'Email message body cannot be empty.' });
      return;
    }

    // Verify OAuth access token validity, email identity, and granted Gmail scopes
    let verifiedSenderEmail = '';
    try {
      const tokenInfoResp = await fetch(
        `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
        { method: 'GET', signal: AbortSignal.timeout(5000) }
      );
      if (!tokenInfoResp.ok) {
        res.status(401).json({
          error: 'Gmail session expired or invalid. Please reconnect your Google account.',
          needsReauth: true,
          code: 'TOKEN_EXPIRED',
        });
        return;
      }
      const tokenInfo = (await tokenInfoResp.json().catch(() => ({}))) as {
        email?: string;
        scope?: string;
      };
      const scopes = (tokenInfo.scope || '').split(/\s+/).filter(Boolean);
      const hasSendScope =
        scopes.includes('https://www.googleapis.com/auth/gmail.send') ||
        scopes.includes('https://mail.google.com/') ||
        scopes.includes('https://www.googleapis.com/auth/gmail.compose') ||
        scopes.includes('https://www.googleapis.com/auth/gmail.modify');
      if (!hasSendScope) {
        res.status(403).json({
          error:
            'Gmail send permission was not granted during Google sign-in. Reconnect and make sure to tick the "Send email on your behalf" checkbox.',
          needsReauth: true,
          code: 'MISSING_GMAIL_SCOPE',
        });
        return;
      }
      if (typeof tokenInfo.email === 'string' && emailRegex.test(tokenInfo.email.trim())) {
        verifiedSenderEmail = tokenInfo.email.trim().toLowerCase();
      }
    } catch {
      // Proceed to userinfo / Gmail API call if tokeninfo lookup transiently times out
    }

    if (!verifiedSenderEmail) {
      try {
        const uiResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(3500),
        });
        if (uiResp.ok) {
          const uiData = (await uiResp.json().catch(() => ({}))) as { email?: string };
          if (typeof uiData.email === 'string' && emailRegex.test(uiData.email.trim())) {
            verifiedSenderEmail = uiData.email.trim().toLowerCase();
          }
        }
      } catch {
        // Gmail API still determines sender automatically if userinfo scope is absent
      }
    }

    const safeBodyHtml = escapeEmailHtml(bodyText).replace(/\r?\n/g, '<br />');
    const safeSubjectHtml = escapeEmailHtml(subject);
    const safeSenderHtml = escapeEmailHtml(senderName);
    const safeTagHtml = escapeEmailHtml(classificationTag);

    const signatureGifB64 = includeSignature ? loadSignatureGifBase64() : null;
    const whatsappIconB64 = deliveryMode === 'cyber_rich' ? getWhatsAppIconPngBase64() : null;

    const plainTextDocument = [
      subject,
      '',
      bodyText,
      '',
      `WhatsApp: ${whatsappDisplay} (${whatsappUrl})`,
      `-- ${senderName}`,
    ].join('\r\n');

    const htmlDocument = [
      '<!DOCTYPE html>',
      '<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><meta name="color-scheme" content="light" /><meta name="supported-color-schemes" content="light" /></head>',
      '<body style="margin:0;padding:12px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;color:#0f172a;-webkit-text-size-adjust:100%;">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;margin:0 auto;background-color:#ffffff;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;">',

      // Sleek Cross-Theme Header (Crisp on iPhone Light & Dark Mode)
      '<tr><td style="padding:18px 22px;background-color:#0f172a;border-bottom:3px solid #10b981;">',
      `<div style="font-size:18px;font-weight:800;letter-spacing:1.2px;color:#ffffff;margin:0;">${safeSenderHtml}</div>`,
      `<div style="font-size:12px;font-weight:600;color:#34d399;margin-top:4px;">${safeTagHtml}</div>`,
      '</td></tr>',

      // Clear Subject Heading
      '<tr><td style="padding:22px 22px 10px 22px;background-color:#ffffff;">',
      `<h1 style="margin:0;font-size:20px;font-weight:700;color:#0f172a;line-height:1.35;">${safeSubjectHtml}</h1>`,
      '</td></tr>',

      // Clean Readable Body
      '<tr><td style="padding:8px 22px 20px 22px;background-color:#ffffff;">',
      '<div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 18px;font-size:15px;line-height:1.7;color:#1e293b;">',
      safeBodyHtml,
      '</div>',
      '</td></tr>',

      // Mobile-First Single-Column WhatsApp Contact Card (Zero Column Squeeze on iPhone)
      '<tr><td style="padding:0 22px 22px 22px;background-color:#ffffff;">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f0fdf4;border:1px solid #86efac;border-radius:12px;">',
      '<tr><td style="padding:16px 18px;">',
      whatsappIconB64
        ? `<div style="margin-bottom:10px;"><a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;text-decoration:none;"><img src="cid:whatsapp-icon" alt="WhatsApp" width="36" height="36" style="display:block;border:0;border-radius:50%;" /></a></div>`
        : '',
      '<div style="font-size:12px;font-weight:700;color:#166534;letter-spacing:0.4px;">Direct WhatsApp Contact</div>',
      `<div style="font-size:14px;font-weight:600;color:#0f172a;margin-top:3px;margin-bottom:12px;">${whatsappDisplay}</div>`,
      `<a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 20px;background-color:#16a34a;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;border-radius:8px;">Chat on WhatsApp</a>`,
      '</td></tr></table>',
      '</td></tr>',

      // Optional Signature GIF Banner (when user selects Cyber Template + GIF)
      includeSignature && signatureGifB64
        ? [
            '<tr><td style="padding:0 22px 20px 22px;background-color:#ffffff;">',
            '<img src="cid:anonymous-x-sig" alt="ANONYMOUS X" width="536" style="display:block;width:100%;max-width:536px;height:auto;border-radius:10px;border:1px solid #cbd5e1;" />',
            '</td></tr>',
          ].join('')
        : '',

      // Clean Minimal Footer
      '<tr><td style="padding:14px 22px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">',
      `${safeSenderHtml} &middot; <a href="${whatsappUrl}" style="color:#15803d;font-weight:600;text-decoration:none;">WhatsApp ${whatsappDisplay}</a>`,
      '</td></tr>',

      '</table>',
      '</body></html>',
    ].join('');

    const altBoundary = `ax_alt_${crypto.randomBytes(10).toString('hex')}`;
    const relBoundary = `ax_rel_${crypto.randomBytes(10).toString('hex')}`;
    const hasInlineImages = Boolean(whatsappIconB64 || (includeSignature && signatureGifB64));

    const mimeLines: string[] = [];
    mimeLines.push(`Date: ${new Date().toUTCString()}`);
    if (verifiedSenderEmail) {
      mimeLines.push(`From: ${formatMimeDisplayName(senderName)} <${verifiedSenderEmail}>`);
      mimeLines.push(`Reply-To: ${verifiedSenderEmail}`);
    }
    mimeLines.push(
      `To: ${recipients.join(', ')}`,
      `Subject: ${encodeMimeHeaderUtf8(subject)}`,
      'MIME-Version: 1.0'
    );

    const buildAlternativeLines = (): string[] => [
      `--${altBoundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64(Buffer.from(plainTextDocument, 'utf8').toString('base64')),
      '',
      `--${altBoundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64(Buffer.from(htmlDocument, 'utf8').toString('base64')),
      '',
      `--${altBoundary}--`,
    ];

    if (hasInlineImages) {
      mimeLines.push(
        `Content-Type: multipart/related; boundary="${relBoundary}"`,
        '',
        `--${relBoundary}`,
        `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
        '',
        ...buildAlternativeLines()
      );

      if (whatsappIconB64) {
        mimeLines.push(
          '',
          `--${relBoundary}`,
          'Content-Type: image/png; name="whatsapp_contact.png"',
          'Content-Transfer-Encoding: base64',
          'Content-Disposition: inline; filename="whatsapp_contact.png"',
          'Content-ID: <whatsapp-icon>',
          'X-Attachment-Id: whatsapp-icon',
          '',
          whatsappIconB64
        );
      }

      if (includeSignature && signatureGifB64) {
        mimeLines.push(
          '',
          `--${relBoundary}`,
          'Content-Type: image/gif; name="anonymous_x_signature.gif"',
          'Content-Transfer-Encoding: base64',
          'Content-Disposition: inline; filename="anonymous_x_signature.gif"',
          'Content-ID: <anonymous-x-sig>',
          'X-Attachment-Id: anonymous-x-sig',
          '',
          signatureGifB64
        );
      }

      mimeLines.push('', `--${relBoundary}--`);
    } else {
      mimeLines.push(
        `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
        '',
        ...buildAlternativeLines()
      );
    }

    const rawMime = Buffer.from(mimeLines.join('\r\n'), 'utf8').toString('base64url');

    try {
      const gmailResp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: rawMime }),
      });

      const gmailData = (await gmailResp.json().catch(() => ({}))) as {
        id?: string;
        threadId?: string;
        labelIds?: string[];
        error?: {
          code?: number;
          message?: string;
          status?: string;
          errors?: { reason?: string; message?: string }[];
        };
      };

      if (!gmailResp.ok) {
        const rawErr = gmailData.error?.message || `Gmail delivery failed (HTTP ${gmailResp.status}).`;
        const reason = (gmailData.error?.errors?.[0]?.reason || '').toLowerCase();
        const lowerErr = rawErr.toLowerCase();
        const isScopeErr =
          lowerErr.includes('insufficient') ||
          lowerErr.includes('scope') ||
          reason === 'insufficientpermissions';
        const isApiDisabled =
          lowerErr.includes('has not been used in project') ||
          lowerErr.includes('is disabled') ||
          reason === 'accessnotconfigured';
        const needsReauth = gmailResp.status === 401 || isScopeErr;
        const code = isScopeErr
          ? 'MISSING_GMAIL_SCOPE'
          : isApiDisabled
            ? 'GMAIL_API_DISABLED'
            : gmailResp.status === 401
              ? 'TOKEN_EXPIRED'
              : 'GMAIL_ERROR';
        res.status(gmailResp.status).json({
          error: isScopeErr
            ? 'Gmail send permission was not checked during Google sign-in. Reconnect Gmail and allow "Send email on your behalf".'
            : isApiDisabled
              ? `Gmail API is disabled on this Google Cloud project. Enable Gmail API here: https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=793498182141 (${rawErr})`
              : rawErr,
          needsReauth,
          code,
        });
        return;
      }

      if (!gmailData.id) {
        res.status(502).json({
          error: 'Gmail did not confirm a message ID. Reconnect Gmail and try again.',
          needsReauth: true,
        });
        return;
      }

      res.json({
        ok: true,
        messageId: gmailData.id,
        threadId: gmailData.threadId || null,
        labelIds: Array.isArray(gmailData.labelIds) ? gmailData.labelIds : [],
        fromEmail: verifiedSenderEmail || null,
        deliveryMode,
        recipients,
        sentAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Network error sending email via Gmail.',
      });
    }
  });

  // Periodic background expiration & automatic deletion sweep (every 30 seconds)
  setInterval(() => {
    try {
      runExpirationSweep();
    } catch (err) {
      console.error('Expiration sweep failed:', err);
    }
  }, 30_000);

  // Run one sweep on boot
  runExpirationSweep();

  // ---------------------------------------------------------------------------
  // UNIVERSAL CROSS-BROWSER SHARE HANDLER (Opera Mini / Lite / Social Previews)
  // ---------------------------------------------------------------------------
  function isLiteOrProxyBrowser(req: Request): boolean {
    if (req.query.full === '1') return false;
    if (req.query.lite === '1' || req.query.universal === '1' || req.query.mode === 'lite') {
      return true;
    }
    const ua = String(req.headers['user-agent'] || '');
    if (
      /Opera Mini|Opera Mobi|OPiOS|Presto|UCBrowser|UCWEB|NetFront|Kindle|BlackBerry|Symbian|Series40|Nokia/i.test(
        ua
      )
    ) {
      return true;
    }
    if (req.headers['x-operamini-phone'] || req.headers['x-operamini-features']) {
      return true;
    }
    return false;
  }

  function isSocialCrawler(req: Request): boolean {
    const ua = String(req.headers['user-agent'] || '');
    return /WhatsApp|TelegramBot|facebookexternalhit|Facebot|Twitterbot|Discordbot|Slackbot|LinkedInBot|Applebot|vkShare/i.test(
      ua
    );
  }

  function escapeHtmlAttr(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRemainingShort(expiresAt: string): string {
    const diff = new Date(expiresAt).getTime() - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) return 'Expired';
    const totalMin = Math.floor(diff / 60000);
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    const days = Math.floor(hrs / 24);
    if (days > 0) return `${days}d ${hrs % 24}h remaining`;
    if (hrs > 0) return `${hrs}h ${mins}m remaining`;
    return `${Math.max(1, mins)}m remaining`;
  }

  function renderUniversalPageShell(title: string, bodyHtml: string, description = 'Private temporary media vault link.'): string {
    return [
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<head>',
      '<meta charset="UTF-8" />',
      '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      '<meta name="robots" content="noindex, nofollow" />',
      `<title>${escapeHtmlAttr(title)}</title>`,
      `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
      `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
      `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
      '<meta property="og:type" content="website" />',
      '<style>',
      '*{box-sizing:border-box}body{margin:0;padding:16px;background:#07090b;background-image:linear-gradient(to right,rgba(34,211,238,.05) 1px,transparent 1px),linear-gradient(to bottom,rgba(0,255,136,.04) 1px,transparent 1px);background-size:40px 40px;color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;line-height:1.5}',
      '.wrap{max-width:760px;margin:0 auto;background:#0b1016;border:1px solid #1e293b;border-radius:14px;overflow:hidden}',
      '.hdr{padding:14px 18px;background:#090d12;border-bottom:1px solid #1e293b;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}',
      '.brand{font-weight:800;font-size:15px;letter-spacing:0.6px;color:#f8fafc}',
      '.badge{font-family:monospace;font-size:12px;color:#22d3ee}',
      '.meta{font-family:monospace;font-size:12px;color:#fbbf24}',
      '.main{padding:20px 18px}',
      '.card{background:#070a0e;border:1px solid #1e293b;border-radius:12px;padding:18px;text-align:center}',
      '.vault-card{position:relative;max-width:460px;margin:8px auto;background:linear-gradient(165deg,#0f1720 0%,#06090d 100%);border:1px solid rgba(0,255,136,.32);border-radius:16px;padding:24px 20px;text-align:center;overflow:hidden}',
      '.vault-scan{position:absolute;left:0;right:0;top:0;height:42px;background:linear-gradient(to bottom,transparent,rgba(0,255,136,.12),transparent);pointer-events:none;animation:axLaser 3.2s linear infinite}',
      '.crest{position:relative;width:74px;height:74px;margin:0 auto 12px;display:flex;align-items:center;justify-content:center}',
      '.crest-ring{position:absolute;inset:0;border-radius:50%;border:2px dashed rgba(34,211,238,.55);animation:axSpin 14s linear infinite}',
      '.crest-ring2{position:absolute;inset:8px;border-radius:50%;border:1.5px dotted rgba(0,255,136,.65);animation:axSpinRev 9s linear infinite}',
      '.crest-core{width:38px;height:38px;border-radius:10px;background:#071813;border:1px solid rgba(0,255,136,.5);color:#00ff88;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}',
      '.team-title{margin:0 0 14px;font-size:24px;font-weight:800;letter-spacing:1.4px;color:#00ff88}',
      '.pw-box{position:relative;max-width:340px;margin:10px auto 14px;background:#030609;border:1px solid rgba(0,255,136,.42);border-radius:10px;padding:3px;overflow:hidden}',
      '.pw-trace{position:absolute;top:0;left:0;width:45%;height:2px;background:linear-gradient(90deg,transparent,#00ff88,#22d3ee,transparent);animation:axSweep 3s linear infinite}',
      '.eq{display:flex;justify-content:center;align-items:flex-end;gap:4px;height:14px;margin:0 auto 10px}',
      '.eq i{display:block;width:3px;height:10px;border-radius:2px;background:#00ff88;font-style:normal;animation:axBar 1.2s ease-in-out infinite}',
      '.eq i:nth-child(2){background:#22d3ee;animation-delay:.18s}',
      '.eq i:nth-child(3){animation-delay:.36s}',
      '.eq i:nth-child(4){background:#22d3ee;animation-delay:.54s}',
      '.err{background:#2d0c16;border:1px solid #fb7185;color:#fecdd3;padding:10px 14px;border-radius:8px;font-size:13px;margin-bottom:14px}',
      '.btn{display:inline-block;padding:12px 22px;background:#00ff88;color:#04110b;font-weight:700;font-size:14px;text-decoration:none;border:0;border-radius:10px;cursor:pointer;min-height:44px}',
      '.btn-sec{display:inline-block;padding:9px 14px;background:#161e29;color:#e4e4e7;border:1px solid #2b384b;font-size:13px;font-weight:600;text-decoration:none;border-radius:9px}',
      '.inp{width:100%;max-width:340px;padding:12px 14px;background:#05070a;border:0;color:#f8fafc;border-radius:8px;font-size:15px;outline:none}',
      '.media-box{background:#030406;border:1px solid #1e293b;border-radius:10px;padding:8px;margin:14px 0;text-align:center}',
      '.media-box img{max-width:100%;max-height:76vh;height:auto;border-radius:6px;display:inline-block}',
      '.media-box video{width:100%;max-height:76vh;border-radius:6px;background:#000}',
      '.nav{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap}',
      '.ftr{padding:12px 18px;border-top:1px solid #1e293b;font-size:12px;color:#94a3b8;text-align:center}',
      '.ftr a{color:#00ff88;text-decoration:none}',
      '@keyframes axSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}',
      '@keyframes axSpinRev{from{transform:rotate(360deg)}to{transform:rotate(0deg)}}',
      '@keyframes axLaser{0%{transform:translateY(-40px);opacity:0}15%{opacity:1}85%{opacity:1}100%{transform:translateY(340px);opacity:0}}',
      '@keyframes axSweep{0%{transform:translateX(-100%)}100%{transform:translateX(230%)}}',
      '@keyframes axBar{0%,100%{transform:scaleY(.3);opacity:.5}50%{transform:scaleY(1);opacity:1}}',
      '@media(prefers-reduced-motion:reduce){*{animation:none!important}}',
      '</style>',
      '</head>',
      '<body>',
      bodyHtml,
      '</body>',
      '</html>',
    ].join('');
  }

  function renderUniversalUnlockedHtml(
    link: StoredLink,
    reqPathToken: string,
    itemQuery: unknown,
    sessionTag: string
  ): string {
    const payload = buildUnlockedRecipientPayload(link, sessionTag);
    const items = payload.items;
    const rawIdx = typeof itemQuery === 'string' ? parseInt(itemQuery, 10) : 0;
    const idx = Number.isFinite(rawIdx) && rawIdx >= 0 && rawIdx < items.length ? rawIdx : 0;
    const active = items[idx];

    if (active) {
      link.mediaLoadedCount += 1;
      appendLog({
        ownerId: link.ownerId,
        linkId: link.id,
        tokenRef: link.tokenRef,
        mediaId: active.id,
        mediaLabel: active.fileName,
        eventType: 'MEDIA_VIEWED',
        approxVideoProgress: 0,
        approxDurationSec: 0,
        sessionTag,
        note: 'Media loaded via Universal Cross-Browser Viewer (Opera Mini / Lite mode).',
      });
      saveVault();
    }

    const basePath = `/v/${encodeURIComponent(reqPathToken)}`;
    const prevIdx = items.length > 1 ? (idx - 1 + items.length) % items.length : 0;
    const nextIdx = items.length > 1 ? (idx + 1) % items.length : 0;

    const mediaMarkup = !active
      ? '<div class="card"><p>No media items remain in this sharing link.</p></div>'
      : active.mediaType === 'image'
        ? `<div class="media-box"><img src="${escapeHtmlAttr(active.streamUrl)}" alt="${escapeHtmlAttr(active.fileName)}" /></div>`
        : `<div class="media-box"><video controls playsinline preload="metadata"><source src="${escapeHtmlAttr(active.streamUrl)}" type="${escapeHtmlAttr(active.mimeType)}" />Your browser does not support inline video playback.</video></div>`;

    const navMarkup =
      items.length > 1
        ? `<div class="nav">
            <a class="btn-sec" href="${basePath}?lite=1&item=${prevIdx}">&larr; Previous</a>
            <span style="font-family:monospace;font-size:13px;color:#cbd5e1">${idx + 1} / ${items.length} &middot; ${escapeHtmlAttr(active?.fileName || '')}</span>
            <a class="btn-sec" href="${basePath}?lite=1&item=${nextIdx}">Next &rarr;</a>
          </div>`
        : active
          ? `<div style="text-align:center;font-size:13px;color:#cbd5e1;margin-top:8px">${escapeHtmlAttr(active.fileName)}</div>`
          : '';

    const shell = `<div class="wrap">
      <div class="hdr">
        <div><span class="brand">ANONYMOUS X</span> &nbsp;<span class="badge">${escapeHtmlAttr(link.tokenRef)}</span></div>
        <div class="meta">${escapeHtmlAttr(formatRemainingShort(link.expiresAt))}</div>
      </div>
      <div class="main">
        ${mediaMarkup}
        ${navMarkup}
      </div>
      <div class="ftr">
        Universal Cross-Browser View (Opera Mini, Safari &amp; Chrome Compatible) &middot;
        <a href="${basePath}?full=1">Open Interactive View</a>
      </div>
    </div>`;

    return renderUniversalPageShell(
      `ANONYMOUS X · ${link.tokenRef}`,
      shell,
      `Secure temporary media (${items.length} item${items.length === 1 ? '' : 's'}). ${formatRemainingShort(link.expiresAt)}.`
    );
  }

  app.get(['/v/:token', '/share/:token'], checkPublicRateLimit, (req, res, next) => {
    const crawler = isSocialCrawler(req);
    const lite = isLiteOrProxyBrowser(req);
    if (!crawler && !lite) {
      next();
      return;
    }

    runExpirationSweep();
    const rawToken = String(req.params.token || '');
    const link = findLinkByTokenOrCode(rawToken);
    const check = validateRecipientLinkStatus(link);

    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');

    if (crawler && !lite) {
      if (!check.ok || !link) {
        res.status(check.statusCode).send(
          renderUniversalPageShell(
            'ANONYMOUS X | Link Unavailable',
            '<div class="wrap"><div class="main"><div class="card"><h2>Link Unavailable</h2><p>This temporary media link has expired or been revoked.</p></div></div></div>',
            'This temporary media sharing link is unavailable or expired.'
          )
        );
        return;
      }
      res.send(
        renderUniversalPageShell(
          `ANONYMOUS X · Secure Media (${link.tokenRef})`,
          `<div class="wrap"><div class="main"><div class="card"><h2>ANONYMOUS X | TEMP MEDIA</h2><p>Tap to open ${link.mediaIds.length} private media item(s). ${escapeHtmlAttr(formatRemainingShort(link.expiresAt))}.</p></div></div></div>`,
          `Tap to view ${link.mediaIds.length} secure temporary item(s) · ${formatRemainingShort(link.expiresAt)}`
        )
      );
      return;
    }

    if (!check.ok || !link) {
      const errText = String(check.payload?.error || 'This temporary sharing link is unavailable.');
      res.status(check.statusCode).send(
        renderUniversalPageShell(
          'ANONYMOUS X | Link Unavailable',
          `<div class="wrap"><div class="hdr"><span class="brand">ANONYMOUS X</span></div><div class="main"><div class="card"><h2 style="color:#fb7185;margin-top:0">Link Unavailable</h2><p>${escapeHtmlAttr(errText)}</p></div></div></div>`,
          errText
        )
      );
      return;
    }

    if (link.passwordProtected) {
      const unlockAction = `/v/${encodeURIComponent(rawToken)}/unlock`;
      const html = `<div style="min-height:86vh;display:flex;align-items:center;justify-content:center">
        <div class="vault-card" style="width:100%">
          <div class="vault-scan"></div>
          <div class="crest">
            <div class="crest-ring"></div>
            <div class="crest-ring2"></div>
            <div class="crest-core">AX</div>
          </div>
          <h1 class="team-title">Anonymous X</h1>
          <form method="POST" action="${unlockAction}">
            <div class="eq"><i></i><i></i><i></i><i></i></div>
            <div class="pw-box">
              <div class="pw-trace"></div>
              <input class="inp" type="password" name="password" placeholder="Password" aria-label="Password" required />
            </div>
            <button class="btn" type="submit">Unlock</button>
          </form>
        </div>
      </div>`;
      res.send(renderUniversalPageShell('Anonymous X', html));
      return;
    }

    const nowIso = new Date().toISOString();
    const sessionTag = `lite_${crypto.randomBytes(6).toString('hex')}`;
    link.totalOpens += 1;
    if (!link.firstOpenedAt) link.firstOpenedAt = nowIso;
    link.lastOpenedAt = nowIso;
    link.status = 'ACTIVE';
    link.updatedAt = nowIso;

    appendLog({
      ownerId: link.ownerId,
      linkId: link.id,
      tokenRef: link.tokenRef,
      mediaId: '',
      mediaLabel: '',
      eventType: 'LINK_OPENED',
      approxVideoProgress: 0,
      approxDurationSec: 0,
      sessionTag,
      note: 'Recipient opened temporary link via Universal / Opera Mini HTML5 mode.',
    });
    saveVault();

    res.send(renderUniversalUnlockedHtml(link, rawToken, req.query.item, sessionTag));
  });

  app.post(['/v/:token/unlock', '/share/:token/unlock'], checkPublicRateLimit, (req, res) => {
    runExpirationSweep();
    const rawToken = String(req.params.token || '');
    const link = findLinkByTokenOrCode(rawToken);
    const check = validateRecipientLinkStatus(link);
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');

    if (!check.ok || !link) {
      const errText = String(check.payload?.error || 'This temporary sharing link is unavailable.');
      res.status(check.statusCode).send(
        renderUniversalPageShell(
          'ANONYMOUS X | Link Unavailable',
          `<div class="wrap"><div class="main"><div class="card"><h2 style="color:#fb7185">Link Unavailable</h2><p>${escapeHtmlAttr(errText)}</p></div></div></div>`
        )
      );
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rateKey = `${getClientKey(req)}:${link.id}`;
    const now = Date.now();
    const tracker = passwordFailTracker.get(rateKey);

    const renderLockedWithErr = (errMsg: string, statusCode: number) => {
      const unlockAction = `/v/${encodeURIComponent(rawToken)}/unlock`;
      const html = `<div style="min-height:86vh;display:flex;align-items:center;justify-content:center">
        <div class="vault-card" style="width:100%">
          <div class="vault-scan"></div>
          <div class="crest">
            <div class="crest-ring"></div>
            <div class="crest-ring2"></div>
            <div class="crest-core">AX</div>
          </div>
          <h1 class="team-title">Anonymous X</h1>
          <div class="err">${escapeHtmlAttr(errMsg)}</div>
          <form method="POST" action="${unlockAction}">
            <div class="eq"><i></i><i></i><i></i><i></i></div>
            <div class="pw-box">
              <div class="pw-trace"></div>
              <input class="inp" type="password" name="password" placeholder="Password" aria-label="Password" required />
            </div>
            <button class="btn" type="submit">Unlock</button>
          </form>
        </div>
      </div>`;
      res.status(statusCode).send(renderUniversalPageShell('Anonymous X', html));
    };

    if (tracker && now < tracker.lockedUntil) {
      const retryAfterSec = Math.ceil((tracker.lockedUntil - now) / 1000);
      renderLockedWithErr(`Too many incorrect attempts. Try again in ${retryAfterSec}s.`, 429);
      return;
    }

    if (link.passwordProtected && (!link.passwordHash || !verifyLinkPassword(password, link.passwordHash))) {
      const current =
        tracker && now < tracker.resetAt
          ? tracker
          : { count: 0, resetAt: now + 15 * 60_000, lockedUntil: 0 };
      current.count += 1;
      if (current.count >= 5) {
        current.lockedUntil = now + 15 * 60_000;
      }
      passwordFailTracker.set(rateKey, current);
      appendLog({
        ownerId: link.ownerId,
        linkId: link.id,
        tokenRef: link.tokenRef,
        mediaId: '',
        mediaLabel: '',
        eventType: 'AUTH_FAILED',
        approxVideoProgress: 0,
        approxDurationSec: 0,
        sessionTag: 'locked',
        note: `Incorrect password attempt in Universal mode (${current.count}/5).`,
      });
      saveVault();
      renderLockedWithErr(
        current.lockedUntil > now
          ? 'Too many incorrect attempts. Temporarily locked for 15 minutes.'
          : `Incorrect password. ${Math.max(0, 5 - current.count)} attempt(s) remaining.`,
        current.lockedUntil > now ? 429 : 401
      );
      return;
    }

    passwordFailTracker.delete(rateKey);
    const nowIso = new Date().toISOString();
    const sessionTag = `lite_${crypto.randomBytes(6).toString('hex')}`;
    link.totalOpens += 1;
    if (!link.firstOpenedAt) link.firstOpenedAt = nowIso;
    link.lastOpenedAt = nowIso;
    link.status = 'ACTIVE';
    link.updatedAt = nowIso;

    appendLog({
      ownerId: link.ownerId,
      linkId: link.id,
      tokenRef: link.tokenRef,
      mediaId: '',
      mediaLabel: '',
      eventType: 'LINK_OPENED',
      approxVideoProgress: 0,
      approxDurationSec: 0,
      sessionTag,
      note: 'Recipient unlocked temporary link via Universal / Opera Mini HTML5 mode.',
    });
    saveVault();

    res.send(renderUniversalUnlockedHtml(link, rawToken, req.query.item, sessionTag));
  });

  // Ensure unmatched API routes return JSON rather than SPA index.html
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ANONYMOUS X | TEMP MEDIA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
