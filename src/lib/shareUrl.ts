const CUSTOM_DOMAIN_STORAGE_KEY = 'ax_custom_share_domain';

export interface ShareUrlSet {
  currentUrl: string;
  publicUrl: string;
  universalUrl: string;
  shortPath: string;
  customDomain: string | null;
  hasCustomDomain: boolean;
  isDevOrigin: boolean;
}

export function normalizeCustomDomain(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      if (parsed.hostname !== 'localhost') return null;
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getStoredCustomDomain(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return normalizeCustomDomain(window.localStorage.getItem(CUSTOM_DOMAIN_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function setStoredCustomDomain(raw?: string | null): string | null {
  const normalized = normalizeCustomDomain(raw);
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        window.localStorage.setItem(CUSTOM_DOMAIN_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(CUSTOM_DOMAIN_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota/privacy restrictions
    }
  }
  return normalized;
}

export function getShareUrls(
  token: string,
  shortCode?: string,
  explicitDomain?: string | null
): ShareUrlSet {
  const slug = encodeURIComponent((shortCode || token).trim());
  const shortPath = `/v/${slug}`;
  const customDomain = normalizeCustomDomain(explicitDomain) ?? getStoredCustomDomain();

  if (typeof window === 'undefined') {
    const base = customDomain || '';
    const publicUrl = `${base}${shortPath}`;
    return {
      currentUrl: shortPath,
      publicUrl,
      universalUrl: `${publicUrl}?lite=1`,
      shortPath,
      customDomain,
      hasCustomDomain: Boolean(customDomain),
      isDevOrigin: false,
    };
  }

  const { origin, hostname, protocol } = window.location;
  const currentUrl = `${origin}${shortPath}`;
  const isDevOrigin = hostname.startsWith('ais-dev-');
  const fallbackPublicBase = isDevOrigin
    ? `${protocol}//${hostname.replace(/^ais-dev-/, 'ais-pre-')}`
    : origin;

  const publicBase = customDomain || fallbackPublicBase;
  const publicUrl = `${publicBase}${shortPath}`;

  return {
    currentUrl,
    publicUrl,
    universalUrl: `${publicUrl}?lite=1`,
    shortPath,
    customDomain,
    hasCustomDomain: Boolean(customDomain),
    isDevOrigin,
  };
}

export function getSimulationUrls(simId: string, explicitDomain?: string | null): ShareUrlSet {
  const encoded = encodeURIComponent(simId);
  const shortPath = `/simulation/${encoded}`;
  const customDomain = normalizeCustomDomain(explicitDomain) ?? getStoredCustomDomain();

  if (typeof window === 'undefined') {
    const base = customDomain || '';
    const publicUrl = `${base}${shortPath}`;
    return {
      currentUrl: shortPath,
      publicUrl,
      universalUrl: publicUrl,
      shortPath,
      customDomain,
      hasCustomDomain: Boolean(customDomain),
      isDevOrigin: false,
    };
  }

  const { origin, hostname, protocol } = window.location;
  const currentUrl = `${origin}${shortPath}`;
  const isDevOrigin = hostname.startsWith('ais-dev-');
  const fallbackPublicBase = isDevOrigin
    ? `${protocol}//${hostname.replace(/^ais-dev-/, 'ais-pre-')}`
    : origin;

  const publicBase = customDomain || fallbackPublicBase;
  const publicUrl = `${publicBase}${shortPath}`;

  return {
    currentUrl,
    publicUrl,
    universalUrl: publicUrl,
    shortPath,
    customDomain,
    hasCustomDomain: Boolean(customDomain),
    isDevOrigin,
  };
}

export async function copyTextReliable(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to textarea selection copy (required in iOS/macOS Safari async callbacks)
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);

    const selection = document.getSelection();
    const prevRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);

    if (prevRange && selection) {
      selection.removeAllRanges();
      selection.addRange(prevRange);
    }
    return ok;
  } catch {
    return false;
  }
}

export async function shareUrlNative(opts: {
  title: string;
  text: string;
  url: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: opts.title,
        text: opts.text,
        url: opts.url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'failed';
      }
      // Fall back to copying if Web Share API rejects in iframe/desktop
    }
  }
  const ok = await copyTextReliable(opts.url);
  return ok ? 'copied' : 'failed';
}
