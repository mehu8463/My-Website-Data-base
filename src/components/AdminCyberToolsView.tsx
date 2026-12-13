import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Binary,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCheck,
  ImageOff,
  KeyRound,
  Link2,
  Lock,
  Network,
  QrCode,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { copyTextReliable, getStoredCustomDomain } from '../lib/shareUrl';
import { QrCodeCard } from './QrCodeCard';

type CyberToolTab =
  | 'qr'
  | 'exif'
  | 'password'
  | 'encrypt'
  | 'hash'
  | 'url'
  | 'jwt'
  | 'totp'
  | 'subnet'
  | 'secrets'
  | 'encode';

const TOOL_TABS: {
  id: CyberToolTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'qr', label: 'QR & Branded Link', icon: QrCode },
  { id: 'exif', label: 'EXIF Privacy Stripper', icon: ImageOff },
  { id: 'password', label: 'Password & Entropy', icon: KeyRound },
  { id: 'encrypt', label: 'AES-256 Encrypt', icon: Lock },
  { id: 'hash', label: 'Hash & Checksum', icon: FileCheck },
  { id: 'url', label: 'URL Inspector', icon: Link2 },
  { id: 'jwt', label: 'JWT Inspector', icon: Shield },
  { id: 'totp', label: '2FA / TOTP Gen', icon: Clock },
  { id: 'subnet', label: 'CIDR / Subnet Calc', icon: Network },
  { id: 'secrets', label: 'API Keys & UUIDs', icon: Sparkles },
  { id: 'encode', label: 'Encoder / Decoder', icon: Binary },
];

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function decodeBase64UrlUtf8(seg: string): string {
  const normalized = seg.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const bytes = base64ToBytes(padded);
  return new TextDecoder().decode(bytes);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function formatCrackEstimate(entropyBits: number): string {
  if (entropyBits < 28) return 'Under 1 second';
  if (entropyBits < 40) return 'Minutes to hours';
  if (entropyBits < 56) return 'Weeks to months';
  if (entropyBits < 72) return 'Centuries (online / offline)';
  if (entropyBits < 96) return 'Millions of years';
  return 'Practically unbreakable';
}

function analyzePassword(pwd: string) {
  let pool = 0;
  const hasLower = /[a-z]/.test(pwd);
  const hasUpper = /[A-Z]/.test(pwd);
  const hasDigit = /[0-9]/.test(pwd);
  const hasSymbol = /[^A-Za-z0-9]/.test(pwd);

  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasDigit) pool += 10;
  if (hasSymbol) pool += 32;

  const entropyBits = pwd.length > 0 && pool > 0 ? Math.round(pwd.length * Math.log2(pool)) : 0;
  let grade: 'Weak' | 'Moderate' | 'Strong' | 'Hardened' = 'Weak';
  if (entropyBits >= 80) grade = 'Hardened';
  else if (entropyBits >= 60) grade = 'Strong';
  else if (entropyBits >= 40) grade = 'Moderate';

  return {
    entropyBits,
    pool,
    grade,
    estimate: formatCrackEstimate(entropyBits),
    hasLower,
    hasUpper,
    hasDigit,
    hasSymbol,
  };
}

function generateCryptoPassword(opts: {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
}): string {
  let charset = '';
  const groups: string[] = [];
  if (opts.lower) {
    const g = 'abcdefghijklmnopqrstuvwxyz';
    charset += g;
    groups.push(g);
  }
  if (opts.upper) {
    const g = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    charset += g;
    groups.push(g);
  }
  if (opts.digits) {
    const g = '0123456789';
    charset += g;
    groups.push(g);
  }
  if (opts.symbols) {
    const g = '!@#$%^&*()-_=+[]{}|;:,.<>?';
    charset += g;
    groups.push(g);
  }
  if (!charset) {
    charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    groups.push(charset);
  }

  const chars: string[] = [];
  const rand = new Uint32Array(opts.length);
  window.crypto.getRandomValues(rand);

  for (let i = 0; i < opts.length; i += 1) {
    if (i < groups.length) {
      const g = groups[i];
      chars.push(g[rand[i] % g.length]);
    } else {
      chars.push(charset[rand[i] % charset.length]);
    }
  }

  const shuffleRand = new Uint32Array(chars.length);
  window.crypto.getRandomValues(shuffleRand);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffleRand[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, usage: KeyUsage[]) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 150000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  );
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(len = 32): string {
  const rand = new Uint8Array(len);
  window.crypto.getRandomValues(rand);
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += BASE32_ALPHABET[rand[i] % 32];
  }
  return out;
}

function decodeBase32(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

async function computeTotpCode(secretBase32: string, stepSec = 30): Promise<string | null> {
  const keyBytes = decodeBase32(secretBase32);
  if (keyBytes.length === 0) return null;
  const counter = Math.floor(Date.now() / 1000 / stepSec);
  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);

  const cryptoKey = await window.crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await window.crypto.subtle.sign('HMAC', cryptoKey, counterBuf));
  const offset = sig[sig.length - 1] & 0x0f;
  const binCode =
    ((sig[offset] & 0x7f) << 24) |
    ((sig[offset + 1] & 0xff) << 16) |
    ((sig[offset + 2] & 0xff) << 8) |
    (sig[offset + 3] & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

function intToIpv4(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

function calculateIpv4Cidr(raw: string) {
  const trimmed = raw.trim();
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
  if (octets.some((o) => o < 0 || o > 255)) return null;
  const prefix = match[5] !== undefined ? Number(match[5]) : 24;
  if (prefix < 0 || prefix > 32) return null;

  const ipInt = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;
  const totalAddresses = Math.pow(2, 32 - prefix);
  const usableHosts = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, totalAddresses - 2);
  const firstHostInt = prefix >= 31 ? networkInt : (networkInt + 1) >>> 0;
  const lastHostInt = prefix >= 31 ? broadcastInt : (broadcastInt - 1) >>> 0;

  let scope = 'Public Routable IPv4';
  if (octets[0] === 10) scope = 'Private RFC 1918 (10.0.0.0/8)';
  else if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) scope = 'Private RFC 1918 (172.16.0.0/12)';
  else if (octets[0] === 192 && octets[1] === 168) scope = 'Private RFC 1918 (192.168.0.0/16)';
  else if (octets[0] === 127) scope = 'Loopback (127.0.0.0/8)';
  else if (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127) scope = 'Carrier-Grade NAT (RFC 6598)';

  return {
    cidr: `${intToIpv4(networkInt)}/${prefix}`,
    network: intToIpv4(networkInt),
    broadcast: intToIpv4(broadcastInt),
    netmask: intToIpv4(maskInt),
    wildcard: intToIpv4(wildcardInt),
    firstHost: intToIpv4(firstHostInt),
    lastHost: intToIpv4(lastHostInt),
    usableHosts,
    totalAddresses,
    scope,
  };
}

const TRACKING_PARAM_PREFIXES = ['utm_', 'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'igshid', 'si', 'ref_src'];

export const AdminCyberToolsView: React.FC = () => {
  const [activeTool, setActiveTool] = useState<CyberToolTab>('qr');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 1. QR & Branded Link state
  const [qrInputUrl, setQrInputUrl] = useState(() => {
    const custom = getStoredCustomDomain();
    if (custom) return `${custom}/v/`;
    if (typeof window !== 'undefined') return `${window.location.origin}/v/`;
    return 'https://anonymousx.app/v/';
  });
  const [qrLiteSuffix, setQrLiteSuffix] = useState(false);

  // 2. EXIF / Metadata Privacy Stripper state
  const [exifFormat, setExifFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [exifBusy, setExifBusy] = useState(false);
  const [exifError, setExifError] = useState<string | null>(null);
  const [exifResult, setExifResult] = useState<{
    fileName: string;
    originalBytes: number;
    cleanBytes: number;
    width: number;
    height: number;
    cleanUrl: string;
    outExt: string;
  } | null>(null);

  // 3. Password & Entropy state
  const [pwdLength, setPwdLength] = useState(20);
  const [useLower, setUseLower] = useState(true);
  const [useUpper, setUseUpper] = useState(true);
  const [useDigits, setUseDigits] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [passwordInput, setPasswordInput] = useState(() =>
    generateCryptoPassword({ length: 20, lower: true, upper: true, digits: true, symbols: true })
  );

  // 4. AES-256-GCM state
  const [aesMode, setAesMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [aesText, setAesText] = useState('');
  const [aesPassphrase, setAesPassphrase] = useState('');
  const [aesResult, setAesResult] = useState('');
  const [aesError, setAesError] = useState<string | null>(null);
  const [aesBusy, setAesBusy] = useState(false);

  // 5. Hash & Checksum state
  const [hashInput, setHashInput] = useState('');
  const [hashFileName, setHashFileName] = useState<string | null>(null);
  const [hashOutputs, setHashOutputs] = useState<Record<string, string>>({});
  const [hashBusy, setHashBusy] = useState(false);

  // 6. URL Safety Inspector state
  const [urlInput, setUrlInput] = useState('');

  // 7. JWT Inspector state
  const [jwtInput, setJwtInput] = useState('');

  // 8. 2FA / TOTP state
  const [totpSecret, setTotpSecret] = useState(() => generateBase32Secret(20));
  const [totpLabel, setTotpLabel] = useState('ANONYMOUS-X:Admin');
  const [totpCode, setTotpCode] = useState('------');
  const [totpRemaining, setTotpRemaining] = useState(30);

  // 9. CIDR Subnet state
  const [cidrInput, setCidrInput] = useState('192.168.10.25/24');

  // 10. Batch Secrets / UUIDs / API Keys state
  const [secretType, setSecretType] = useState<'uuid' | 'api' | 'hex256' | 'b64url'>('api');
  const [secretCount, setSecretCount] = useState(5);
  const [generatedSecrets, setGeneratedSecrets] = useState<string[]>([]);

  // 11. Encoder / Decoder state
  const [codecFormat, setCodecFormat] = useState<'base64' | 'hex' | 'uri'>('base64');
  const [codecRaw, setCodecRaw] = useState('');
  const [codecOut, setCodecOut] = useState('');
  const [codecError, setCodecError] = useState<string | null>(null);

  const pwdAnalysis = useMemo(() => analyzePassword(passwordInput), [passwordInput]);
  const cidrResult = useMemo(() => calculateIpv4Cidr(cidrInput), [cidrInput]);

  useEffect(() => {
    if (activeTool !== 'totp') return;
    let mounted = true;
    const tick = async () => {
      const secInStep = Math.floor(Date.now() / 1000) % 30;
      const rem = 30 - secInStep;
      const code = await computeTotpCode(totpSecret).catch(() => null);
      if (mounted) {
        setTotpRemaining(rem);
        setTotpCode(code || 'INVALID');
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [activeTool, totpSecret]);

  useEffect(() => {
    return () => {
      if (exifResult?.cleanUrl) URL.revokeObjectURL(exifResult.cleanUrl);
    };
  }, [exifResult]);

  const handleCopy = async (id: string, value: string) => {
    if (!value) return;
    const ok = await copyTextReliable(value);
    if (ok) {
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  const handleStripExifFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExifError(null);
    setExifBusy(true);
    try {
      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not decode image file.'));
        img.src = imgUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(imgUrl);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, exifFormat, exifFormat === 'image/png' ? undefined : 0.92)
      );
      if (!blob) throw new Error('Failed to encode sanitized image.');

      if (exifResult?.cleanUrl) URL.revokeObjectURL(exifResult.cleanUrl);
      const cleanUrl = URL.createObjectURL(blob);
      const outExt =
        exifFormat === 'image/png' ? '.png' : exifFormat === 'image/webp' ? '.webp' : '.jpg';

      setExifResult({
        fileName: file.name.replace(/\.[^.]+$/, '') + `-clean${outExt}`,
        originalBytes: file.size,
        cleanBytes: blob.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
        cleanUrl,
        outExt,
      });
    } catch (err) {
      setExifError(err instanceof Error ? err.message : 'Failed to strip metadata.');
    } finally {
      setExifBusy(false);
    }
  };

  const regenerateSecrets = (type = secretType, count = secretCount) => {
    const list: string[] = [];
    for (let i = 0; i < count; i += 1) {
      if (type === 'uuid') {
        list.push(window.crypto.randomUUID());
      } else if (type === 'hex256') {
        const b = new Uint8Array(32);
        window.crypto.getRandomValues(b);
        list.push(bytesToHex(b));
      } else if (type === 'b64url') {
        const b = new Uint8Array(32);
        window.crypto.getRandomValues(b);
        list.push(bytesToBase64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
      } else {
        const b = new Uint8Array(24);
        window.crypto.getRandomValues(b);
        const token = bytesToBase64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        list.push(`ax_live_${token}`);
      }
    }
    setGeneratedSecrets(list);
  };

  useEffect(() => {
    if (generatedSecrets.length === 0) {
      regenerateSecrets();
    }
  }, []);

  const jwtParsed = useMemo(() => {
    const raw = jwtInput.trim();
    if (!raw) return null;
    const parts = raw.split('.');
    if (parts.length < 2 || parts.length > 3) {
      return { valid: false as const, error: 'JWT must have 3 dot-separated segments (header.payload.signature).' };
    }
    try {
      const header = JSON.parse(decodeBase64UrlUtf8(parts[0])) as Record<string, unknown>;
      const payload = JSON.parse(decodeBase64UrlUtf8(parts[1])) as Record<string, unknown>;
      const warnings: string[] = [];
      if (String(header.alg || '').toLowerCase() === 'none') {
        warnings.push('Insecure algorithm "none" detected — unsigned token!');
      }
      const nowSec = Math.floor(Date.now() / 1000);
      let expStatus = 'No exp claim';
      if (typeof payload.exp === 'number') {
        const expDate = new Date(payload.exp * 1000).toLocaleString();
        if (payload.exp < nowSec) {
          expStatus = `Expired (${expDate})`;
          warnings.push(`Token expired on ${expDate}.`);
        } else {
          expStatus = `Valid until ${expDate}`;
        }
      }
      return {
        valid: true as const,
        header: JSON.stringify(header, null, 2),
        payload: JSON.stringify(payload, null, 2),
        hasSignature: Boolean(parts[2] && parts[2].length > 0),
        alg: String(header.alg || 'Unknown'),
        expStatus,
        warnings,
      };
    } catch {
      return { valid: false as const, error: 'Failed to decode Base64URL JSON in JWT header or payload.' };
    }
  }, [jwtInput]);

  const qrFinalValue = useMemo(() => {
    const base = qrInputUrl.trim();
    if (!base) return '';
    if (!qrLiteSuffix) return base;
    return base.includes('?') ? `${base}&lite=1` : `${base}?lite=1`;
  }, [qrInputUrl, qrLiteSuffix]);

  const regeneratePassword = (nextLen = pwdLength) => {
    setPasswordInput(
      generateCryptoPassword({
        length: nextLen,
        lower: useLower,
        upper: useUpper,
        digits: useDigits,
        symbols: useSymbols,
      })
    );
  };

  const handleRunAes = async () => {
    setAesError(null);
    setAesResult('');
    if (!aesText.trim()) {
      setAesError('Enter text or ciphertext to process.');
      return;
    }
    if (aesPassphrase.length < 4) {
      setAesError('Enter a passphrase of at least 4 characters.');
      return;
    }

    setAesBusy(true);
    try {
      if (aesMode === 'encrypt') {
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveAesKey(aesPassphrase, salt, ['encrypt']);
        const encoded = new TextEncoder().encode(aesText);
        const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
        const packed = `AX-ENC-V1:${bytesToBase64(salt)}:${bytesToBase64(iv)}:${bytesToBase64(
          new Uint8Array(cipherBuf)
        )}`;
        setAesResult(packed);
      } else {
        const parts = aesText.trim().split(':');
        if (parts.length !== 4 || parts[0] !== 'AX-ENC-V1') {
          throw new Error('Invalid format. Expected an AX-ENC-V1 encrypted payload.');
        }
        const salt = base64ToBytes(parts[1]);
        const iv = base64ToBytes(parts[2]);
        const cipherBytes = base64ToBytes(parts[3]);
        const key = await deriveAesKey(aesPassphrase, salt, ['decrypt']);
        const plainBuf = await window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv as BufferSource },
          key,
          cipherBytes as BufferSource
        );
        setAesResult(new TextDecoder().decode(plainBuf));
      }
    } catch (err) {
      setAesError(
        err instanceof Error && err.message.includes('AX-ENC-V1')
          ? err.message
          : 'Decryption failed — verify your passphrase and encrypted payload.'
      );
    } finally {
      setAesBusy(false);
    }
  };

  const computeDigestsFromBuffer = async (buffer: ArrayBuffer) => {
    setHashBusy(true);
    try {
      const algos = ['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1'] as const;
      const results = await Promise.all(
        algos.map(async (alg) => {
          const digest = await window.crypto.subtle.digest(alg, buffer);
          return [alg, bytesToHex(new Uint8Array(digest))] as const;
        })
      );
      setHashOutputs(Object.fromEntries(results));
    } finally {
      setHashBusy(false);
    }
  };

  const handleHashText = async () => {
    setHashFileName(null);
    const bytes = new TextEncoder().encode(hashInput);
    await computeDigestsFromBuffer(bytes.buffer as ArrayBuffer);
  };

  const handleHashFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHashFileName(`${file.name} (${file.size.toLocaleString()} bytes)`);
    const buf = await file.arrayBuffer();
    await computeDigestsFromBuffer(buf);
  };

  const urlInspection = useMemo(() => {
    const raw = urlInput.trim();
    if (!raw) return null;

    let normalized = raw;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(normalized)) {
      normalized = `https://${normalized}`;
    }

    try {
      const parsed = new URL(normalized);
      const findings: { level: 'ok' | 'warn' | 'risk'; text: string }[] = [];

      if (parsed.protocol === 'https:') {
        findings.push({ level: 'ok', text: 'Uses HTTPS transport encryption.' });
      } else {
        findings.push({
          level: 'risk',
          text: `Uses unencrypted or unusual scheme (${parsed.protocol}) instead of HTTPS.`,
        });
      }

      if (parsed.username || parsed.password) {
        findings.push({
          level: 'risk',
          text: 'Contains embedded @ credentials in URL — classic phishing deception pattern.',
        });
      }

      if (parsed.hostname.includes('xn--')) {
        findings.push({
          level: 'risk',
          text: 'Contains Punycode (xn--) domain label — inspect carefully for lookalike characters.',
        });
      }

      if (/^(\d{1,3}\.){3}\d{1,3}$/.test(parsed.hostname) || parsed.hostname.includes(':')) {
        findings.push({
          level: 'warn',
          text: 'Points directly to a numeric IP address rather than a named domain.',
        });
      }

      const subdomainCount = parsed.hostname.split('.').length;
      if (subdomainCount >= 4) {
        findings.push({
          level: 'warn',
          text: `Deep subdomain nesting (${subdomainCount} labels) — verify the root domain.`,
        });
      }

      const strippedParams: string[] = [];
      const cleanUrl = new URL(parsed.toString());
      Array.from(cleanUrl.searchParams.keys()).forEach((k) => {
        const lower = k.toLowerCase();
        if (TRACKING_PARAM_PREFIXES.some((p) => lower === p || lower.startsWith(p))) {
          strippedParams.push(k);
          cleanUrl.searchParams.delete(k);
        }
      });

      if (strippedParams.length > 0) {
        findings.push({
          level: 'warn',
          text: `Detected ${strippedParams.length} tracking parameter(s): ${strippedParams.join(', ')}`,
        });
      } else {
        findings.push({ level: 'ok', text: 'No common ad/social tracking query parameters found.' });
      }

      return {
        valid: true as const,
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? '443' : '80'),
        pathname: parsed.pathname,
        cleanedUrl: cleanUrl.toString(),
        findings,
      };
    } catch {
      return { valid: false as const };
    }
  }, [urlInput]);

  const handleEncode = () => {
    setCodecError(null);
    try {
      if (codecFormat === 'base64') {
        const bytes = new TextEncoder().encode(codecRaw);
        setCodecOut(bytesToBase64(bytes));
      } else if (codecFormat === 'hex') {
        const bytes = new TextEncoder().encode(codecRaw);
        setCodecOut(bytesToHex(bytes));
      } else {
        setCodecOut(encodeURIComponent(codecRaw));
      }
    } catch {
      setCodecError('Unable to encode input text.');
    }
  };

  const handleDecode = () => {
    setCodecError(null);
    try {
      if (codecFormat === 'base64') {
        const bytes = base64ToBytes(codecRaw.trim());
        setCodecOut(new TextDecoder().decode(bytes));
      } else if (codecFormat === 'hex') {
        const clean = codecRaw.replace(/\s+/g, '');
        if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
          throw new Error('Invalid hexadecimal string.');
        }
        const bytes = new Uint8Array(clean.length / 2);
        for (let i = 0; i < clean.length; i += 2) {
          bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
        }
        setCodecOut(new TextDecoder().decode(bytes));
      } else {
        setCodecOut(decodeURIComponent(codecRaw));
      }
    } catch (err) {
      setCodecError(err instanceof Error ? err.message : 'Invalid encoded input.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-display font-bold text-zinc-50 flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-[#00ff88] shrink-0" />
          <span>Admin Cyber &amp; Utility Toolkit</span>
        </h1>
        <p className="text-sm text-zinc-400 mt-0.5">
          11 client-side security, privacy, QR link, and developer tools running 100% locally in your browser.
        </p>
      </div>

      {/* Segmented Tool Selector */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-black/50 border border-white/10">
        {TOOL_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTool === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTool(tab.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#00ff88] text-black font-bold'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. QR & BRANDED LINK BUILDER */}
      {activeTool === 'qr' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-display font-bold text-zinc-100">
              QR Code &amp; Universal Link Studio
            </h2>
            <p className="text-xs text-zinc-400">
              Generate high-contrast PNG QR codes for any custom domain link, WhatsApp contact, or temporary share URL so iPhone Safari, Chrome, and Opera Mini users open immediately.
            </p>
          </div>

          <div className="space-y-3">
            <input
              type="text"
              value={qrInputUrl}
              onChange={(e) => setQrInputUrl(e.target.value)}
              placeholder="Paste any custom domain URL or temporary share link..."
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setQrLiteSuffix((v) => !v)}
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                  qrLiteSuffix
                    ? 'bg-[#22d3ee]/15 border-[#22d3ee] text-[#22d3ee]'
                    : 'bg-white/5 border-white/10 text-zinc-300'
                }`}
              >
                {qrLiteSuffix ? 'Opera Mini Lite Mode (?lite=1) ON' : 'Append ?lite=1 for Opera Mini'}
              </button>
              <button
                type="button"
                onClick={() => handleCopy('qrurl', qrFinalValue)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs inline-flex items-center gap-1.5"
              >
                {copiedKey === 'qrurl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'qrurl' ? 'Copied Link' : 'Copy Final URL'}</span>
              </button>
            </div>
          </div>

          {qrFinalValue && (
            <QrCodeCard
              value={qrFinalValue}
              label="Scannable QR Code (PNG Download Ready)"
              size={180}
              downloadName="anonymous-x-custom-qr.png"
            />
          )}
        </div>
      )}

      {/* 2. IMAGE EXIF & METADATA PRIVACY STRIPPER */}
      {activeTool === 'exif' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-display font-bold text-zinc-100">
                EXIF &amp; GPS Metadata Privacy Stripper
              </h2>
              <p className="text-xs text-zinc-400">
                Scrub hidden camera model, GPS coordinates, timestamps, and device serial EXIF data locally before uploading photos to share links.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/60 border border-white/10 w-fit">
              {(
                [
                  { id: 'image/jpeg', label: 'JPG' },
                  { id: 'image/png', label: 'PNG' },
                  { id: 'image/webp', label: 'WEBP' },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setExifFormat(fmt.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                    exifFormat === fmt.id ? 'bg-[#00ff88] text-black' : 'text-zinc-300'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="w-full min-h-[110px] rounded-2xl border-2 border-dashed border-white/15 hover:border-[#00ff88]/50 bg-black/40 flex flex-col items-center justify-center p-6 cursor-pointer text-center gap-2 transition-colors">
            <ImageOff className="w-6 h-6 text-[#00ff88]" />
            <span className="text-sm font-semibold text-zinc-100">
              {exifBusy ? 'Stripping metadata...' : 'Select a photo to strip GPS & EXIF metadata'}
            </span>
            <span className="text-xs text-zinc-400">
              Processed strictly in memory via HTML5 Canvas — never uploaded anywhere
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleStripExifFile}
              className="sr-only"
            />
          </label>

          {exifError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300">
              {exifError}
            </div>
          )}

          {exifResult && (
            <div className="rounded-xl bg-black/60 border border-[#00ff88]/30 p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-zinc-500">Dimensions</p>
                  <p className="font-mono-tabular text-zinc-100 font-semibold mt-0.5">
                    {exifResult.width} × {exifResult.height}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Original Size</p>
                  <p className="font-mono-tabular text-zinc-300 mt-0.5">
                    {(exifResult.originalBytes / 1024).toFixed(1)} KB
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Cleaned Size</p>
                  <p className="font-mono-tabular text-[#00ff88] font-semibold mt-0.5">
                    {(exifResult.cleanBytes / 1024).toFixed(1)} KB
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Privacy Status</p>
                  <p className="text-[#00ff88] font-semibold mt-0.5">All EXIF Purged</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={exifResult.cleanUrl}
                  alt="Sanitized preview"
                  className="w-24 h-24 rounded-xl object-cover border border-white/10 bg-black"
                />
                <div className="space-y-2 flex-1">
                  <p className="text-xs font-mono-tabular text-zinc-200 truncate">
                    {exifResult.fileName}
                  </p>
                  <a
                    href={exifResult.cleanUrl}
                    download={exifResult.fileName}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Sanitized Image</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. PASSWORD & ENTROPY */}
      {activeTool === 'password' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-display font-bold text-zinc-100">
                CSPRNG Password Generator &amp; Entropy Analyzer
              </h2>
              <p className="text-xs text-zinc-400">
                Uses hardware-backed cryptographic randomness to generate high-entropy credentials.
              </p>
            </div>
            <button
              type="button"
              onClick={() => regeneratePassword(pwdLength)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 ui-3d-btn-emerald whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Generate Strong Password</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Generate or type any password to measure entropy..."
              className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleCopy('pwd', passwordInput)}
              className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedKey === 'pwd' ? <Check className="w-4 h-4 text-[#00ff88]" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'pwd' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>Length</span>
                <span className="font-mono-tabular font-bold text-[#00ff88]">{pwdLength} characters</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={pwdLength}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setPwdLength(next);
                  regeneratePassword(next);
                }}
                className="w-full accent-[#00ff88]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: 'a-z', state: useLower, toggle: () => setUseLower((v) => !v) },
                { label: 'A-Z', state: useUpper, toggle: () => setUseUpper((v) => !v) },
                { label: '0-9', state: useDigits, toggle: () => setUseDigits((v) => !v) },
                { label: '!@#$', state: useSymbols, toggle: () => setUseSymbols((v) => !v) },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={opt.toggle}
                  className={`min-h-[40px] px-3.5 rounded-xl border font-mono-tabular text-xs font-semibold transition-colors ${
                    opt.state
                      ? 'bg-[#00ff88]/15 border-[#00ff88]/40 text-[#00ff88]'
                      : 'bg-black/40 border-white/10 text-zinc-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/10">
            <div>
              <p className="text-xs text-zinc-400">Entropy Strength</p>
              <p className="text-lg font-mono-tabular font-bold text-[#00ff88] mt-0.5">
                {pwdAnalysis.entropyBits} bits
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">Security Rating</p>
              <p
                className={`text-lg font-display font-bold mt-0.5 ${
                  pwdAnalysis.grade === 'Weak'
                    ? 'text-rose-400'
                    : pwdAnalysis.grade === 'Moderate'
                    ? 'text-amber-400'
                    : 'text-[#00ff88]'
                }`}
              >
                {pwdAnalysis.grade}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">Character Pool</p>
              <p className="text-lg font-mono-tabular font-semibold text-zinc-200 mt-0.5">
                {pwdAnalysis.pool} chars
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">Brute-Force Estimate</p>
              <p className="text-sm font-semibold text-zinc-200 mt-1">{pwdAnalysis.estimate}</p>
            </div>
          </div>
        </div>
      )}

      {/* 4. AES-256-GCM TEXT ENCRYPTOR */}
      {activeTool === 'encrypt' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-display font-bold text-zinc-100">
                AES-256-GCM Client-Side Note Encryptor
              </h2>
              <p className="text-xs text-zinc-400">
                Uses PBKDF2-SHA256 (150,000 iterations) + AES-256-GCM directly in your browser.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/60 border border-white/10 w-fit">
              <button
                type="button"
                onClick={() => {
                  setAesMode('encrypt');
                  setAesError(null);
                  setAesResult('');
                }}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                  aesMode === 'encrypt' ? 'bg-[#00ff88] text-black' : 'text-zinc-300'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Encrypt</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAesMode('decrypt');
                  setAesError(null);
                  setAesResult('');
                }}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                  aesMode === 'decrypt' ? 'bg-[#00ff88] text-black' : 'text-zinc-300'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Decrypt</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <textarea
              rows={4}
              value={aesText}
              onChange={(e) => setAesText(e.target.value)}
              placeholder={
                aesMode === 'encrypt'
                  ? 'Enter confidential text to encrypt into an AX-ENC-V1 payload...'
                  : 'Paste an AX-ENC-V1:... encrypted payload to decrypt...'
              }
              className="w-full p-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
            />

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="password"
                value={aesPassphrase}
                onChange={(e) => setAesPassphrase(e.target.value)}
                placeholder="Passphrase (minimum 4 characters)"
                className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
              />
              <button
                type="button"
                disabled={aesBusy}
                onClick={handleRunAes}
                className="min-h-[46px] px-5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] disabled:opacity-60 text-black font-bold text-xs sm:text-sm ui-3d-btn-emerald whitespace-nowrap shrink-0"
              >
                {aesBusy
                  ? 'Processing...'
                  : aesMode === 'encrypt'
                  ? 'Encrypt Text'
                  : 'Decrypt Payload'}
              </button>
            </div>
          </div>

          {aesError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
              {aesError}
            </div>
          )}

          {aesResult && (
            <div className="rounded-xl bg-black/70 border border-[#00ff88]/30 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#00ff88]">
                  {aesMode === 'encrypt' ? 'Encrypted Output' : 'Decrypted Message'}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('aes', aesResult)}
                  className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                >
                  {copiedKey === 'aes' ? <Check className="w-3.5 h-3.5 text-[#00ff88]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'aes' ? 'Copied' : 'Copy Output'}</span>
                </button>
              </div>
              <pre className="font-mono-tabular text-xs text-zinc-200 whitespace-pre-wrap break-all">
                {aesResult}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* 5. HASH & FILE CHECKSUM */}
      {activeTool === 'hash' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-display font-bold text-zinc-100">
              Cryptographic Hash &amp; File Integrity Checksum
            </h2>
            <p className="text-xs text-zinc-400">
              Verify file integrity or compute SHA-256, SHA-384, SHA-512, and SHA-1 digests locally without uploading anything.
            </p>
          </div>

          <div className="space-y-3">
            <textarea
              rows={3}
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              placeholder="Paste text to hash..."
              className="w-full p-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={hashBusy}
                onClick={handleHashText}
                className="min-h-[44px] px-5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs whitespace-nowrap"
              >
                {hashBusy ? 'Hashing...' : 'Compute Text Hashes'}
              </button>

              <label className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-2 cursor-pointer">
                <FileCheck className="w-4 h-4 text-[#22d3ee]" />
                <span>Select Local File for Checksum</span>
                <input type="file" onChange={handleHashFile} className="sr-only" />
              </label>

              {hashFileName && (
                <span className="text-xs font-mono-tabular text-[#22d3ee] truncate">
                  File: {hashFileName}
                </span>
              )}
            </div>
          </div>

          {Object.keys(hashOutputs).length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              {Object.entries(hashOutputs).map(([alg, hex]) => (
                <div
                  key={alg}
                  className="rounded-xl bg-black/60 border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#00ff88]">{alg}</p>
                    <p className="font-mono-tabular text-xs text-zinc-200 break-all mt-0.5">{hex}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(alg, hex)}
                    className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5 self-start sm:self-center shrink-0"
                  >
                    {copiedKey === alg ? <Check className="w-3.5 h-3.5 text-[#00ff88]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === alg ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. PHISHING & URL SAFETY INSPECTOR */}
      {activeTool === 'url' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-display font-bold text-zinc-100">
              Phishing Link &amp; URL Hygiene Inspector
            </h2>
            <p className="text-xs text-zinc-400">
              Inspect any unfamiliar link locally for homograph domains, embedded credentials, unencrypted schemes, and tracking parameters without visiting it.
            </p>
          </div>

          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste a URL to inspect safely (e.g. https://example.com/login?utm_source=test)"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
          />

          {urlInspection && !urlInspection.valid && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs text-rose-300">
              Unable to parse as a valid web URL. Check the format and try again.
            </div>
          )}

          {urlInspection && urlInspection.valid && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-black/55 border border-white/10 p-4 text-xs">
                <div>
                  <p className="text-zinc-500">Scheme</p>
                  <p className="font-mono-tabular text-zinc-100 font-semibold mt-0.5">
                    {urlInspection.protocol}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Host Domain</p>
                  <p className="font-mono-tabular text-[#22d3ee] font-semibold mt-0.5 truncate">
                    {urlInspection.hostname}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Port</p>
                  <p className="font-mono-tabular text-zinc-200 mt-0.5">{urlInspection.port}</p>
                </div>
                <div>
                  <p className="text-zinc-500">Path</p>
                  <p className="font-mono-tabular text-zinc-200 mt-0.5 truncate">
                    {urlInspection.pathname}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {urlInspection.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-4 py-3 border text-xs flex items-center gap-2.5 ${
                      f.level === 'risk'
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                        : f.level === 'warn'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                        : 'bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]'
                    }`}
                  >
                    {f.level === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : f.level === 'warn' ? (
                      <Shield className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{f.text}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-black/65 border border-white/10 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-300">
                    Sanitized URL (Tracking Parameters Removed)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('cleanurl', urlInspection.cleanedUrl)}
                    className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                  >
                    {copiedKey === 'cleanurl' ? (
                      <Check className="w-3.5 h-3.5 text-[#00ff88]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'cleanurl' ? 'Copied' : 'Copy Clean URL'}</span>
                  </button>
                </div>
                <p className="font-mono-tabular text-xs text-zinc-200 break-all">
                  {urlInspection.cleanedUrl}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. JWT INSPECTOR */}
      {activeTool === 'jwt' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-display font-bold text-zinc-100">
              JWT Token Decoder &amp; Claims Inspector
            </h2>
            <p className="text-xs text-zinc-400">
              Decode JSON Web Token headers and claims locally without sending sensitive bearer tokens over the network.
            </p>
          </div>

          <textarea
            rows={3}
            value={jwtInput}
            onChange={(e) => setJwtInput(e.target.value)}
            placeholder="Paste JWT token (eyJhbGciOi...)"
            className="w-full p-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
          />

          {jwtParsed && !jwtParsed.valid && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-300">
              {jwtParsed.error}
            </div>
          )}

          {jwtParsed && jwtParsed.valid && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-black/50 border border-white/10">
                  <p className="text-zinc-500">Algorithm</p>
                  <p className="font-mono-tabular text-[#22d3ee] font-bold mt-0.5">{jwtParsed.alg}</p>
                </div>
                <div className="p-3 rounded-xl bg-black/50 border border-white/10">
                  <p className="text-zinc-500">Expiration Status</p>
                  <p className="font-mono-tabular text-zinc-100 mt-0.5">{jwtParsed.expStatus}</p>
                </div>
                <div className="p-3 rounded-xl bg-black/50 border border-white/10">
                  <p className="text-zinc-500">Signature Segment</p>
                  <p className="text-zinc-200 mt-0.5">{jwtParsed.hasSignature ? 'Present' : 'Empty / Unsigned'}</p>
                </div>
              </div>

              {jwtParsed.warnings.map((w, i) => (
                <div key={i} className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-black/65 border border-white/10 p-4 space-y-2">
                  <span className="text-xs font-bold text-[#22d3ee]">Decoded Header</span>
                  <pre className="font-mono-tabular text-xs text-zinc-200 whitespace-pre-wrap break-all">
                    {jwtParsed.header}
                  </pre>
                </div>
                <div className="rounded-xl bg-black/65 border border-white/10 p-4 space-y-2">
                  <span className="text-xs font-bold text-[#00ff88]">Decoded Payload</span>
                  <pre className="font-mono-tabular text-xs text-zinc-200 whitespace-pre-wrap break-all">
                    {jwtParsed.payload}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 8. 2FA / TOTP GENERATOR */}
      {activeTool === 'totp' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-display font-bold text-zinc-100">
                2FA / RFC-6238 TOTP Code Generator
              </h2>
              <p className="text-xs text-zinc-400">
                Compute live 6-digit HMAC-SHA1 time-based verification codes directly in your browser.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTotpSecret(generateBase32Secret(20))}
              className="min-h-[40px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#00ff88]" />
              <span>New Secret</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">Base32 Secret Key</label>
              <input
                type="text"
                value={totpSecret}
                onChange={(e) => setTotpSecret(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">Account Label</label>
              <input
                type="text"
                value={totpLabel}
                onChange={(e) => setTotpLabel(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-black/60 border border-white/15 text-xs text-zinc-100"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-black/60 border border-[#00ff88]/30 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-xs text-zinc-400">Live 6-Digit Verification Code</p>
              <p className="text-4xl font-mono-tabular font-bold tracking-[0.2em] text-[#00ff88] mt-1">
                {totpCode}
              </p>
              <p className="text-xs font-mono-tabular text-amber-300 mt-1">
                Refreshes in {totpRemaining}s
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopy('totp', totpCode)}
                className="min-h-[42px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs inline-flex items-center gap-1.5"
              >
                {copiedKey === 'totp' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedKey === 'totp' ? 'Code Copied' : 'Copy Code'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'otpuri',
                    `otpauth://totp/${encodeURIComponent(totpLabel)}?secret=${totpSecret.replace(/[^A-Z2-7]/gi, '').toUpperCase()}&issuer=ANONYMOUS_X`
                  )
                }
                className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-100 font-semibold text-xs"
              >
                {copiedKey === 'otpuri' ? 'URI Copied' : 'Copy otpauth://'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. CIDR / SUBNET CALCULATOR */}
      {activeTool === 'subnet' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-display font-bold text-zinc-100">
              IPv4 CIDR &amp; Subnet Mask Calculator
            </h2>
            <p className="text-xs text-zinc-400">
              Compute network range, broadcast address, wildcard mask, and usable host capacity for any IPv4 CIDR.
            </p>
          </div>

          <input
            type="text"
            value={cidrInput}
            onChange={(e) => setCidrInput(e.target.value)}
            placeholder="e.g. 192.168.10.0/24 or 10.0.4.12/20"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-sm text-zinc-100 focus:border-[#00ff88] focus:outline-none"
          />

          {!cidrResult ? (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-300">
              Enter a valid IPv4 CIDR block such as 192.168.1.0/24 or 10.20.0.0/16.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {[
                { label: 'Canonical CIDR', value: cidrResult.cidr },
                { label: 'Network Address', value: cidrResult.network },
                { label: 'Broadcast Address', value: cidrResult.broadcast },
                { label: 'Subnet Mask', value: cidrResult.netmask },
                { label: 'Wildcard Mask', value: cidrResult.wildcard },
                { label: 'Usable Range', value: `${cidrResult.firstHost} - ${cidrResult.lastHost}` },
                { label: 'Usable Hosts', value: cidrResult.usableHosts.toLocaleString() },
                { label: 'IP Classification', value: cidrResult.scope },
              ].map((row) => (
                <div key={row.label} className="p-3.5 rounded-xl bg-black/50 border border-white/10">
                  <p className="text-zinc-500">{row.label}</p>
                  <p className="font-mono-tabular text-zinc-100 font-semibold mt-1 break-all">
                    {row.value}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 10. BATCH API KEYS, UUIDs & SIGNING SECRETS */}
      {activeTool === 'secrets' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-display font-bold text-zinc-100">
                CSPRNG API Keys, UUID v4 &amp; Signing Secrets
              </h2>
              <p className="text-xs text-zinc-400">
                Generate hardware-random credentials for webhooks, server signing secrets, and unique IDs.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={secretCount}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setSecretCount(n);
                  regenerateSecrets(secretType, n);
                }}
                className="min-h-[40px] px-3 rounded-xl bg-black/60 border border-white/15 text-xs text-zinc-100"
              >
                {[1, 3, 5, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} items
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => regenerateSecrets(secretType, secretCount)}
                className="min-h-[40px] px-4 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate Batch</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-black/60 border border-white/10 w-fit">
            {(
              [
                { id: 'api', label: 'AX API Key' },
                { id: 'uuid', label: 'UUID v4' },
                { id: 'hex256', label: '256-bit Hex' },
                { id: 'b64url', label: 'Base64URL Secret' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSecretType(t.id);
                  regenerateSecrets(t.id, secretCount);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                  secretType === t.id ? 'bg-[#00ff88] text-black' : 'text-zinc-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {generatedSecrets.map((val, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-black/60 border border-white/10 px-4 py-2.5 flex items-center justify-between gap-3"
              >
                <code className="font-mono-tabular text-xs text-zinc-200 break-all">{val}</code>
                <button
                  type="button"
                  onClick={() => handleCopy(`sec-${idx}`, val)}
                  className="min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-zinc-100 shrink-0"
                >
                  {copiedKey === `sec-${idx}` ? 'Copied' : 'Copy'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 11. ENCODER / DECODER */}
      {activeTool === 'encode' && (
        <div className="cyber-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-display font-bold text-zinc-100">
                Base64 / Hexadecimal / URL Codec
              </h2>
              <p className="text-xs text-zinc-400">
                Inspect or convert encoded payloads safely with UTF-8 preservation.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/60 border border-white/10 w-fit">
              {(['base64', 'hex', 'uri'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setCodecFormat(fmt);
                    setCodecError(null);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold uppercase ${
                    codecFormat === fmt ? 'bg-[#00ff88] text-black' : 'text-zinc-300'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={4}
            value={codecRaw}
            onChange={(e) => setCodecRaw(e.target.value)}
            placeholder="Enter plain or encoded text..."
            className="w-full p-3.5 rounded-xl bg-black/60 border border-white/15 font-mono-tabular text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#00ff88] focus:outline-none"
          />

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleEncode}
              className="min-h-[44px] px-5 rounded-xl bg-[#00ff88] hover:bg-[#00e077] text-black font-bold text-xs"
            >
              Encode ({codecFormat.toUpperCase()})
            </button>
            <button
              type="button"
              onClick={handleDecode}
              className="min-h-[44px] px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-100 font-semibold text-xs"
            >
              Decode ({codecFormat.toUpperCase()})
            </button>
          </div>

          {codecError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
              {codecError}
            </div>
          )}

          {codecOut && (
            <div className="rounded-xl bg-black/70 border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#22d3ee]">Result</span>
                <button
                  type="button"
                  onClick={() => handleCopy('codec', codecOut)}
                  className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-100 inline-flex items-center gap-1.5"
                >
                  {copiedKey === 'codec' ? (
                    <Check className="w-3.5 h-3.5 text-[#00ff88]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'codec' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="font-mono-tabular text-xs text-zinc-200 whitespace-pre-wrap break-all">
                {codecOut}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
