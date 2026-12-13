export type LocalEngineKey =
  | 'sha256'
  | 'sha384'
  | 'sha512'
  | 'sha1'
  | 'hmac_sha256'
  | 'password_gen'
  | 'passphrase_gen'
  | 'password_entropy'
  | 'uuid_v4_batch'
  | 'api_key_gen'
  | 'hex_token_gen'
  | 'jwt_decode'
  | 'url_clean_audit'
  | 'ip_ipv4_validate'
  | 'cidr_calc'
  | 'port_lookup'
  | 'csp_builder'
  | 'cors_header_gen'
  | 'robots_txt_gen'
  | 'json_format'
  | 'json_minify'
  | 'json_validate'
  | 'json_to_csv'
  | 'csv_to_json'
  | 'json_keys_extract'
  | 'base64_encode'
  | 'base64_decode'
  | 'base64url_encode'
  | 'base64url_decode'
  | 'hex_encode'
  | 'hex_decode'
  | 'binary_encode'
  | 'binary_decode'
  | 'url_encode'
  | 'url_decode'
  | 'html_escape'
  | 'html_unescape'
  | 'morse_encode'
  | 'morse_decode'
  | 'rot13'
  | 'slugify'
  | 'camel_case'
  | 'snake_case'
  | 'kebab_case'
  | 'title_case'
  | 'upper_case'
  | 'lower_case'
  | 'reverse_text'
  | 'word_stats'
  | 'dedupe_lines'
  | 'sort_lines_asc'
  | 'sort_lines_desc'
  | 'strip_empty_lines'
  | 'number_lines'
  | 'extract_emails'
  | 'extract_urls'
  | 'extract_ips'
  | 'extract_hashtags'
  | 'regex_test'
  | 'cron_explain'
  | 'unix_timestamp'
  | 'iso_date_convert'
  | 'color_hex_rgb_hsl'
  | 'css_gradient_gen'
  | 'css_box_shadow_3d'
  | 'contrast_ratio_calc'
  | 'px_to_rem'
  | 'bmi_calc'
  | 'percentage_calc'
  | 'compound_interest'
  | 'profit_margin'
  | 'discount_calc'
  | 'loan_emi'
  | 'bytes_converter'
  | 'temperature_convert'
  | 'speed_convert'
  | 'prime_factor'
  | 'random_number_list'
  | 'lorem_ipsum'
  | 'markdown_to_plain'
  | 'sql_format_basic'
  | 'xml_pretty'
  | 'yaml_json_basic'
  | 'utm_builder'
  | 'qr_payload_wifi'
  | 'vcard_gen'
  | 'http_status_lookup'
  | 'mime_type_lookup'
  | 'chmod_calc'
  | 'aspect_ratio_calc'
  | 'reading_time_calc'
  | 'hash_identifier'
  | 'nmap_cmd_builder'
  | 'xss_sqli_pattern_scan'
  | 'mac_formatter'
  | 'social_char_counter'
  | 'social_bio_formatter';

const PORT_DB: Record<number, string> = {
  20: 'FTP Data Transfer',
  21: 'FTP Control',
  22: 'SSH (Secure Shell)',
  23: 'Telnet (Unencrypted - Legacy)',
  25: 'SMTP (Mail Transfer)',
  53: 'DNS (Domain Name System)',
  67: 'DHCP Server',
  80: 'HTTP (Unencrypted Web)',
  110: 'POP3 (Mail)',
  123: 'NTP (Network Time)',
  143: 'IMAP (Mail)',
  443: 'HTTPS / TLS Encrypted Web',
  445: 'SMB / Windows File Share',
  465: 'SMTPS (Secure SMTP)',
  587: 'SMTP Submission (STARTTLS)',
  993: 'IMAPS (Secure IMAP)',
  995: 'POP3S (Secure POP3)',
  1433: 'Microsoft SQL Server',
  1521: 'Oracle Database',
  3000: 'Node.js / Dev Web Server',
  3306: 'MySQL / MariaDB',
  3389: 'RDP (Remote Desktop)',
  5432: 'PostgreSQL',
  6379: 'Redis In-Memory Store',
  8080: 'HTTP Alternate / Proxy',
  8443: 'HTTPS Alternate',
  27017: 'MongoDB',
};

const HTTP_STATUS_DB: Record<number, string> = {
  200: '200 OK — Request succeeded normally.',
  201: '201 Created — Resource created cleanly.',
  204: '204 No Content — Succeeded with empty body.',
  301: '301 Moved Permanently — Permanent URL redirect.',
  302: '302 Found — Temporary redirect.',
  304: '304 Not Modified — Cached client copy is still fresh.',
  400: '400 Bad Request — Invalid client payload or parameters.',
  401: '401 Unauthorized — Missing or invalid authentication.',
  403: '403 Forbidden — Authenticated but lacks permission.',
  404: '404 Not Found — Endpoint or resource does not exist.',
  405: '405 Method Not Allowed — HTTP verb unsupported on route.',
  409: '409 Conflict — Resource state conflict or duplicate.',
  410: '410 Gone — Resource expired or permanently revoked.',
  413: '413 Payload Too Large — Request body exceeds server limit.',
  415: '415 Unsupported Media Type — Invalid Content-Type.',
  422: '422 Unprocessable Entity — Semantic validation failure.',
  429: '429 Too Many Requests — Rate limit triggered.',
  500: '500 Internal Server Error — Unhandled backend exception.',
  502: '502 Bad Gateway — Invalid upstream response.',
  503: '503 Service Unavailable — Temporarily overloaded or unconfigured.',
  504: '504 Gateway Timeout — Upstream server timed out.',
};

const MIME_DB: Record<string, string> = {
  json: 'application/json',
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'application/javascript',
  ts: 'application/typescript',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  csv: 'text/csv',
  txt: 'text/plain; charset=utf-8',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  zip: 'application/zip',
  xml: 'application/xml',
  yaml: 'application/yaml',
};

const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--',
  '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  ' ': '/',
};
const MORSE_REV: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE_MAP).map(([k, v]) => [v, k])
);

const WORD_LIST = [
  'cipher', 'obsidian', 'emerald', 'photon', 'matrix', 'beacon', 'vortex', 'sentinel',
  'quantum', 'bastion', 'vertex', 'cobalt', 'prism', 'lattice', 'vector', 'shield',
  'tunnel', 'horizon', 'kinetic', 'protocol', 'aurora', 'pulse', 'monolith', 'anchor',
];

async function webDigest(alg: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512', text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const buf = await window.crypto.subtle.digest(alg, bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomInt(max: number): number {
  const arr = new Uint32Array(1);
  window.crypto.getRandomValues(arr);
  return arr[0] % max;
}

function randomHex(byteLen: number): string {
  const arr = new Uint8Array(byteLen);
  window.crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

function fromUtf8Base64(b64: string): string {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function parseCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i += 1;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function relLuminance(r: number, g: number, b: number): number {
  const conv = (v: number) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}

export async function runLocalTool(
  engineKey: LocalEngineKey,
  rawInput: string,
  extraContext = ''
): Promise<string> {
  const input = rawInput.trim();

  switch (engineKey) {
    case 'sha256':
      return `SHA-256 Digest:\n${await webDigest('SHA-256', rawInput)}`;
    case 'sha384':
      return `SHA-384 Digest:\n${await webDigest('SHA-384', rawInput)}`;
    case 'sha512':
      return `SHA-512 Digest:\n${await webDigest('SHA-512', rawInput)}`;
    case 'sha1':
      return `SHA-1 Legacy Checksum (compatibility only):\n${await webDigest('SHA-1', rawInput)}`;
    case 'hmac_sha256': {
      const secret = extraContext.trim() || 'secret-key';
      const keyBytes = new TextEncoder().encode(secret);
      const cryptoKey = await window.crypto.subtle.importKey(
        'raw',
        keyBytes,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = await window.crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(rawInput));
      const hex = Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `HMAC-SHA256 (key: "${secret}"):\n${hex}`;
    }
    case 'password_gen': {
      const len = Math.min(64, Math.max(8, parseInt(input, 10) || 20));
      const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*-_=+';
      const lines: string[] = [];
      for (let batch = 0; batch < 5; batch += 1) {
        let pwd = '';
        for (let i = 0; i < len; i += 1) pwd += chars[randomInt(chars.length)];
        lines.push(`${batch + 1}. ${pwd}`);
      }
      return `Generated 5 CSPRNG Passwords (${len} chars):\n${lines.join('\n')}`;
    }
    case 'passphrase_gen': {
      const wordsCount = Math.min(10, Math.max(3, parseInt(input, 10) || 5));
      const out: string[] = [];
      for (let b = 0; b < 4; b += 1) {
        const picked: string[] = [];
        for (let w = 0; w < wordsCount; w += 1) {
          picked.push(WORD_LIST[randomInt(WORD_LIST.length)]);
        }
        out.push(`${b + 1}. ${picked.join('-')}-${randomInt(90) + 10}`);
      }
      return `Diceware-Style Passphrases (${wordsCount} words):\n${out.join('\n')}`;
    }
    case 'password_entropy': {
      let pool = 0;
      if (/[a-z]/.test(rawInput)) pool += 26;
      if (/[A-Z]/.test(rawInput)) pool += 26;
      if (/[0-9]/.test(rawInput)) pool += 10;
      if (/[^A-Za-z0-9]/.test(rawInput)) pool += 32;
      const bits = rawInput.length && pool ? Math.round(rawInput.length * Math.log2(pool)) : 0;
      const rating = bits >= 80 ? 'Hardened' : bits >= 60 ? 'Strong' : bits >= 40 ? 'Moderate' : 'Weak';
      return [
        `Length: ${rawInput.length} characters`,
        `Character Pool Size: ${pool}`,
        `Estimated Entropy: ${bits} bits`,
        `Strength Rating: ${rating}`,
        `Checks: lowercase=${/[a-z]/.test(rawInput)}, uppercase=${/[A-Z]/.test(rawInput)}, digits=${/[0-9]/.test(rawInput)}, symbols=${/[^A-Za-z0-9]/.test(rawInput)}`,
      ].join('\n');
    }
    case 'uuid_v4_batch': {
      const count = Math.min(25, Math.max(1, parseInt(input, 10) || 8));
      const list = Array.from({ length: count }, () => window.crypto.randomUUID());
      return `Generated ${count} RFC-4122 UUID v4 identifiers:\n${list.join('\n')}`;
    }
    case 'api_key_gen': {
      const prefix = (input.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'ax_live').toLowerCase();
      return [
        `${prefix}_${randomHex(24)}`,
        `${prefix}_${randomHex(24)}`,
        `${prefix}_${randomHex(24)}`,
      ].join('\n');
    }
    case 'hex_token_gen': {
      const bytes = Math.min(64, Math.max(8, parseInt(input, 10) || 32));
      return `Cryptographic ${bytes * 8}-bit Hex Secret (${bytes} bytes):\n${randomHex(bytes)}`;
    }
    case 'jwt_decode': {
      const parts = input.split('.');
      if (parts.length < 2) {
        throw new Error('Invalid JWT format. Expected header.payload.signature');
      }
      const decodePart = (seg: string) => {
        const b64 = seg.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(seg.length / 4) * 4, '=');
        return JSON.parse(fromUtf8Base64(b64));
      };
      const header = decodePart(parts[0]);
      const payload = decodePart(parts[1]);
      return `HEADER:\n${JSON.stringify(header, null, 2)}\n\nPAYLOAD (Claims):\n${JSON.stringify(payload, null, 2)}\n\nSIGNATURE PRESENT: ${Boolean(parts[2])}`;
    }
    case 'url_clean_audit': {
      const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(input) ? input : `https://${input}`;
      const parsed = new URL(candidate);
      const clean = new URL(parsed.toString());
      const removed: string[] = [];
      Array.from(clean.searchParams.keys()).forEach((k) => {
        const lk = k.toLowerCase();
        if (lk.startsWith('utm_') || lk === 'fbclid' || lk === 'gclid' || lk === 'igshid' || lk === 'ref') {
          removed.push(k);
          clean.searchParams.delete(k);
        }
      });
      const warnings: string[] = [];
      if (parsed.protocol !== 'https:') warnings.push(`Unencrypted scheme: ${parsed.protocol}`);
      if (parsed.username || parsed.password) warnings.push('Embedded credentials (@) detected in URL');
      if (parsed.hostname.includes('xn--')) warnings.push('Punycode homograph domain detected (xn--)');
      if (/^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname)) warnings.push('Raw IPv4 host instead of domain name');
      return [
        `Host: ${parsed.hostname}`,
        `Protocol: ${parsed.protocol}`,
        `Warnings: ${warnings.length ? warnings.join(' | ') : 'None detected'}`,
        `Removed Tracking Params (${removed.length}): ${removed.length ? removed.join(', ') : 'None'}`,
        `Sanitized URL:\n${clean.toString()}`,
      ].join('\n');
    }
    case 'ip_ipv4_validate': {
      const parts = input.split('.');
      const valid =
        parts.length === 4 &&
        parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
      if (!valid) return `Invalid IPv4 address: "${input}"`;
      const nums = parts.map(Number);
      const isPrivate =
        nums[0] === 10 ||
        (nums[0] === 172 && nums[1] >= 16 && nums[1] <= 31) ||
        (nums[0] === 192 && nums[1] === 168);
      const isLoopback = nums[0] === 127;
      const cls = nums[0] < 128 ? 'Class A' : nums[0] < 192 ? 'Class B' : nums[0] < 224 ? 'Class C' : 'Multicast/Reserved';
      return [
        `Valid IPv4: ${input}`,
        `Scope: ${isLoopback ? 'Loopback (Localhost)' : isPrivate ? 'Private RFC-1918 LAN' : 'Public Routable IP'}`,
        `Legacy Class: ${cls}`,
        `Binary: ${nums.map((n) => n.toString(2).padStart(8, '0')).join('.')}`,
      ].join('\n');
    }
    case 'cidr_calc': {
      const [ipStr, prefixStr] = input.split('/');
      const prefix = Number(prefixStr);
      const octets = (ipStr || '').split('.').map(Number);
      if (
        octets.length !== 4 ||
        octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255) ||
        !Number.isInteger(prefix) ||
        prefix < 0 ||
        prefix > 32
      ) {
        throw new Error('Expected valid IPv4 CIDR notation like 192.168.1.0/24');
      }
      const ipInt = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
      const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
      const netInt = (ipInt & maskInt) >>> 0;
      const bcastInt = (netInt | (~maskInt >>> 0)) >>> 0;
      const toIp = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.');
      const total = 2 ** (32 - prefix);
      const usable = prefix >= 31 ? total : Math.max(0, total - 2);
      return [
        `CIDR Block: ${ipStr}/${prefix}`,
        `Subnet Mask: ${toIp(maskInt)}`,
        `Network Address: ${toIp(netInt)}`,
        `Broadcast Address: ${toIp(bcastInt)}`,
        `Total Addresses: ${total.toLocaleString()} | Usable Hosts: ${usable.toLocaleString()}`,
      ].join('\n');
    }
    case 'port_lookup': {
      const port = parseInt(input, 10);
      if (!Number.isFinite(port) || port < 1 || port > 65535) {
        throw new Error('Enter a valid TCP/UDP port number between 1 and 65535.');
      }
      const svc = PORT_DB[port] || 'Registered / Dynamic Custom Port';
      const range = port <= 1023 ? 'Well-Known System Port' : port <= 49151 ? 'Registered User Port' : 'Dynamic / Ephemeral Port';
      return `Port ${port}: ${svc}\nClassification: ${range}`;
    }
    case 'csp_builder': {
      const domains = input
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ');
      const src = domains ? `'self' ${domains}` : `'self'`;
      return [
        `Content-Security-Policy:`,
        `default-src 'self'; script-src ${src}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; connect-src ${src}; frame-ancestors 'none'; base-uri 'self'; object-src 'none';`,
      ].join('\n');
    }
    case 'cors_header_gen': {
      const origin = input || 'https://app.example.com';
      return [
        `Access-Control-Allow-Origin: ${origin}`,
        `Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS`,
        `Access-Control-Allow-Headers: Content-Type, Authorization`,
        `Access-Control-Allow-Credentials: true`,
        `Access-Control-Max-Age: 86400`,
      ].join('\n');
    }
    case 'robots_txt_gen': {
      const disallowPaths = (input || '/admin\n/api\n/private')
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean);
      return [
        'User-agent: *',
        ...disallowPaths.map((p) => `Disallow: ${p.startsWith('/') ? p : `/${p}`}`),
        '',
        'Sitemap: https://example.com/sitemap.xml',
      ].join('\n');
    }
    case 'json_format': {
      const parsed = JSON.parse(rawInput);
      return JSON.stringify(parsed, null, 2);
    }
    case 'json_minify': {
      const parsed = JSON.parse(rawInput);
      return JSON.stringify(parsed);
    }
    case 'json_validate': {
      const parsed = JSON.parse(rawInput);
      const kind = Array.isArray(parsed) ? `Array (${parsed.length} items)` : typeof parsed;
      return `Valid JSON! Root type: ${kind}`;
    }
    case 'json_to_csv': {
      const parsed = JSON.parse(rawInput);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Provide a non-empty JSON array of objects.');
      }
      const headers = Array.from(
        new Set(parsed.flatMap((row) => (row && typeof row === 'object' ? Object.keys(row) : [])))
      );
      const escape = (v: unknown) => {
        const s = v === undefined || v === null ? '' : String(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const rows = [
        headers.join(','),
        ...parsed.map((row) => headers.map((h) => escape((row as Record<string, unknown>)[h])).join(',')),
      ];
      return rows.join('\n');
    }
    case 'csv_to_json': {
      const lines = rawInput.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('CSV needs at least a header row and one data row.');
      const headers = parseCsvRow(lines[0]);
      const data = lines.slice(1).map((line) => {
        const cols = parseCsvRow(line);
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = cols[idx] ?? '';
        });
        return obj;
      });
      return JSON.stringify(data, null, 2);
    }
    case 'json_keys_extract': {
      const parsed = JSON.parse(rawInput);
      const keys = new Set<string>();
      const walk = (val: unknown, prefix = '') => {
        if (Array.isArray(val)) {
          val.forEach((item) => walk(item, `${prefix}[]`));
        } else if (val && typeof val === 'object') {
          Object.entries(val).forEach(([k, v]) => {
            const next = prefix ? `${prefix}.${k}` : k;
            keys.add(next);
            walk(v, next);
          });
        }
      };
      walk(parsed);
      return `Extracted ${keys.size} key paths:\n${Array.from(keys).join('\n')}`;
    }
    case 'base64_encode':
      return toUtf8Base64(rawInput);
    case 'base64_decode':
      return fromUtf8Base64(rawInput);
    case 'base64url_encode':
      return toUtf8Base64(rawInput).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    case 'base64url_decode': {
      const b64 = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
      return fromUtf8Base64(b64);
    }
    case 'hex_encode':
      return Array.from(new TextEncoder().encode(rawInput))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
    case 'hex_decode': {
      const clean = input.replace(/[^0-9a-fA-F]/g, '');
      if (clean.length % 2 !== 0) throw new Error('Hex string must have an even number of hex digits.');
      const bytes = new Uint8Array(clean.length / 2);
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
      }
      return new TextDecoder().decode(bytes);
    }
    case 'binary_encode':
      return Array.from(new TextEncoder().encode(rawInput))
        .map((b) => b.toString(2).padStart(8, '0'))
        .join(' ');
    case 'binary_decode': {
      const groups = input.split(/\s+/).filter(Boolean);
      const bytes = new Uint8Array(
        groups.map((g) => {
          if (!/^[01]{1,8}$/.test(g)) throw new Error(`Invalid binary byte: "${g}"`);
          return parseInt(g, 2);
        })
      );
      return new TextDecoder().decode(bytes);
    }
    case 'url_encode':
      return encodeURIComponent(rawInput);
    case 'url_decode':
      return decodeURIComponent(rawInput);
    case 'html_escape':
      return rawInput
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    case 'html_unescape':
      return rawInput
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
    case 'morse_encode':
      return rawInput
        .toUpperCase()
        .split('')
        .map((ch) => MORSE_MAP[ch] || '')
        .filter(Boolean)
        .join(' ');
    case 'morse_decode':
      return input
        .split(/\s+/)
        .map((code) => MORSE_REV[code] ?? '?')
        .join('')
        .replace(/\//g, ' ');
    case 'rot13':
      return rawInput.replace(/[a-zA-Z]/g, (c) => {
        const base = c <= 'Z' ? 65 : 97;
        return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
      });
    case 'slugify':
      return input
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/[\s_-]+/g, '-');
    case 'camel_case': {
      const words = input.replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
      return words
        .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
        .join('');
    }
    case 'snake_case':
      return input.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase();
    case 'kebab_case':
      return input.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
    case 'title_case':
      return rawInput.replace(/\b([a-zA-Z])(\w*)/g, (_, a, b) => a.toUpperCase() + b.toLowerCase());
    case 'upper_case':
      return rawInput.toUpperCase();
    case 'lower_case':
      return rawInput.toLowerCase();
    case 'reverse_text':
      return Array.from(rawInput).reverse().join('');
    case 'word_stats': {
      const words = input ? input.split(/\s+/).length : 0;
      const chars = rawInput.length;
      const charsNoSpaces = rawInput.replace(/\s/g, '').length;
      const lines = rawInput.split(/\r?\n/).length;
      const sentences = (input.match(/[.!?।]+/g) || []).length || (input ? 1 : 0);
      const readMin = Math.max(1, Math.ceil(words / 200));
      return [
        `Words: ${words}`,
        `Characters (with spaces): ${chars}`,
        `Characters (no spaces): ${charsNoSpaces}`,
        `Lines: ${lines}`,
        `Sentences: ${sentences}`,
        `Estimated Reading Time (~200 WPM): ${readMin} min`,
      ].join('\n');
    }
    case 'dedupe_lines': {
      const seen = new Set<string>();
      const res: string[] = [];
      rawInput.split(/\r?\n/).forEach((line) => {
        if (!seen.has(line)) {
          seen.add(line);
          res.push(line);
        }
      });
      return res.join('\n');
    }
    case 'sort_lines_asc':
      return rawInput.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join('\n');
    case 'sort_lines_desc':
      return rawInput.split(/\r?\n/).sort((a, b) => b.localeCompare(a)).join('\n');
    case 'strip_empty_lines':
      return rawInput.split(/\r?\n/).filter((l) => l.trim().length > 0).join('\n');
    case 'number_lines':
      return rawInput.split(/\r?\n/).map((l, i) => `${String(i + 1).padStart(2, '0')}. ${l}`).join('\n');
    case 'extract_emails': {
      const matches = Array.from(new Set(rawInput.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []));
      return matches.length ? matches.join('\n') : 'No email addresses found.';
    }
    case 'extract_urls': {
      const matches = Array.from(new Set(rawInput.match(/https?:\/\/[^\s"'<>]+/g) || []));
      return matches.length ? matches.join('\n') : 'No HTTP/HTTPS URLs found.';
    }
    case 'extract_ips': {
      const matches = Array.from(new Set(rawInput.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || []));
      return matches.length ? matches.join('\n') : 'No IPv4 addresses found.';
    }
    case 'extract_hashtags': {
      const matches = Array.from(new Set(rawInput.match(/#[\w\u0980-\u09FF]+/g) || []));
      return matches.length ? matches.join('\n') : 'No hashtags found.';
    }
    case 'regex_test': {
      const pattern = extraContext.trim() || '\\b\\w{4,}\\b';
      const regex = new RegExp(pattern, 'g');
      const matches = Array.from(rawInput.matchAll(regex)).map((m) => m[0]);
      return `Pattern: /${pattern}/g\nMatches (${matches.length}):\n${matches.slice(0, 100).join('\n') || '(No matches)'}`;
    }
    case 'cron_explain': {
      const parts = input.split(/\s+/);
      if (parts.length !== 5) {
        throw new Error('Provide a standard 5-field cron expression (e.g., "*/15 9-17 * * 1-5").');
      }
      return [
        `Minute: ${parts[0]}`,
        `Hour: ${parts[1]}`,
        `Day of Month: ${parts[2]}`,
        `Month: ${parts[3]}`,
        `Day of Week: ${parts[4]}`,
        `Summary: Runs at minute "${parts[0]}", hour "${parts[1]}", DOM "${parts[2]}", month "${parts[3]}", DOW "${parts[4]}".`,
      ].join('\n');
    }
    case 'unix_timestamp': {
      const num = Number(input);
      if (Number.isFinite(num) && input !== '') {
        const ms = input.length <= 10 ? num * 1000 : num;
        const d = new Date(ms);
        return `Unix (${input}) ->\nUTC: ${d.toUTCString()}\nISO: ${d.toISOString()}\nLocal: ${d.toString()}`;
      }
      const now = Date.now();
      return `Current Unix Seconds: ${Math.floor(now / 1000)}\nCurrent Unix Millis: ${now}\nISO 8601: ${new Date(now).toISOString()}`;
    }
    case 'iso_date_convert': {
      const d = input ? new Date(input) : new Date();
      if (Number.isNaN(d.getTime())) throw new Error('Invalid date string.');
      return `ISO 8601: ${d.toISOString()}\nUTC: ${d.toUTCString()}\nUnix Seconds: ${Math.floor(d.getTime() / 1000)}`;
    }
    case 'color_hex_rgb_hsl': {
      const rgb = hexToRgb(input || '#00ff88');
      if (!rgb) throw new Error('Enter a valid HEX color like #00ff88 or #22d3ee');
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      return [
        `HEX: #${input.replace(/^#/, '').toUpperCase()}`,
        `RGB: rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
        `HSL: hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
        `CSS Variable: --accent-color: #${input.replace(/^#/, '').toLowerCase()};`,
      ].join('\n');
    }
    case 'css_gradient_gen': {
      const cols = input.split(/[\s,]+/).filter(Boolean);
      const c1 = cols[0] || '#00ff88';
      const c2 = cols[1] || '#22d3ee';
      const deg = cols[2] || '135deg';
      return `background: linear-gradient(${deg}, ${c1} 0%, ${c2} 100%);`;
    }
    case 'css_box_shadow_3d': {
      const accent = input || 'rgba(0, 255, 136, 0.28)';
      return [
        `box-shadow:`,
        `  inset 0 1px 0 rgba(255, 255, 255, 0.14),`,
        `  0 6px 0 rgba(4, 7, 10, 0.95),`,
        `  0 24px 48px -12px ${accent};`,
      ].join('\n');
    }
    case 'contrast_ratio_calc': {
      const [c1, c2] = input.split(/[\s,]+/).filter(Boolean);
      const rgb1 = hexToRgb(c1 || '#00ff88');
      const rgb2 = hexToRgb(c2 || '#07090b');
      if (!rgb1 || !rgb2) throw new Error('Provide two HEX colors separated by space or comma, e.g. "#00ff88 #07090b"');
      const l1 = relLuminance(rgb1.r, rgb1.g, rgb1.b);
      const l2 = relLuminance(rgb2.r, rgb2.g, rgb2.b);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      return [
        `WCAG Contrast Ratio: ${ratio.toFixed(2)}:1`,
        `AA Normal Text (>= 4.5): ${ratio >= 4.5 ? 'PASS' : 'FAIL'}`,
        `AA Large Text (>= 3.0): ${ratio >= 3.0 ? 'PASS' : 'FAIL'}`,
        `AAA Normal Text (>= 7.0): ${ratio >= 7.0 ? 'PASS' : 'FAIL'}`,
      ].join('\n');
    }
    case 'px_to_rem': {
      const px = parseFloat(input);
      if (!Number.isFinite(px)) throw new Error('Enter a valid pixel value.');
      const base = parseFloat(extraContext) || 16;
      return `${px}px = ${(px / base).toFixed(4).replace(/\.?0+$/, '')}rem (root=${base}px)`;
    }
    case 'bmi_calc': {
      const [wStr, hStr] = input.split(/[\s,]+/).filter(Boolean);
      const weightKg = parseFloat(wStr);
      const heightCm = parseFloat(hStr);
      if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || heightCm <= 0) {
        throw new Error('Enter weight(kg) and height(cm), e.g. "70 175"');
      }
      const bmi = weightKg / (heightCm / 100) ** 2;
      const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal Weight' : bmi < 30 ? 'Overweight' : 'Obese';
      return `BMI: ${bmi.toFixed(1)} (${cat})`;
    }
    case 'percentage_calc': {
      const [pctStr, totalStr] = input.split(/[\s,]+/).filter(Boolean);
      const pct = parseFloat(pctStr);
      const total = parseFloat(totalStr);
      if (!Number.isFinite(pct) || !Number.isFinite(total)) {
        throw new Error('Enter percentage and base value, e.g. "15 2400"');
      }
      return `${pct}% of ${total} = ${((pct / 100) * total).toFixed(2)}\nTotal + ${pct}% = ${(total * (1 + pct / 100)).toFixed(2)}\nTotal - ${pct}% = ${(total * (1 - pct / 100)).toFixed(2)}`;
    }
    case 'compound_interest': {
      const [p, r, t] = input.split(/[\s,]+/).map(Number);
      if (![p, r, t].every(Number.isFinite)) {
        throw new Error('Enter Principal, Annual Rate %, and Years, e.g. "10000 8 5"');
      }
      const total = p * (1 + r / 100) ** t;
      return `Principal: ${p.toFixed(2)}\nFinal Value (${t} yrs @ ${r}%): ${total.toFixed(2)}\nTotal Interest Earned: ${(total - p).toFixed(2)}`;
    }
    case 'profit_margin': {
      const [cost, price] = input.split(/[\s,]+/).map(Number);
      if (!Number.isFinite(cost) || !Number.isFinite(price) || price <= 0) {
        throw new Error('Enter Cost and Selling Price, e.g. "450 750"');
      }
      const profit = price - cost;
      const margin = (profit / price) * 100;
      const markup = cost > 0 ? (profit / cost) * 100 : 0;
      return `Profit: ${profit.toFixed(2)}\nGross Margin: ${margin.toFixed(2)}%\nMarkup: ${markup.toFixed(2)}%`;
    }
    case 'discount_calc': {
      const [price, disc] = input.split(/[\s,]+/).map(Number);
      if (!Number.isFinite(price) || !Number.isFinite(disc)) {
        throw new Error('Enter Original Price and Discount %, e.g. "1200 25"');
      }
      const saved = (price * disc) / 100;
      return `Final Price: ${(price - saved).toFixed(2)}\nYou Save: ${saved.toFixed(2)} (${disc}%)`;
    }
    case 'loan_emi': {
      const [p, annualR, months] = input.split(/[\s,]+/).map(Number);
      if (![p, annualR, months].every(Number.isFinite) || months <= 0) {
        throw new Error('Enter Loan Amount, Annual Interest %, and Months, e.g. "500000 9 36"');
      }
      const r = annualR / 12 / 100;
      const emi = r === 0 ? p / months : (p * r * (1 + r) ** months) / ((1 + r) ** months - 1);
      const total = emi * months;
      return `Monthly EMI: ${emi.toFixed(2)}\nTotal Repayment: ${total.toFixed(2)}\nTotal Interest: ${(total - p).toFixed(2)}`;
    }
    case 'bytes_converter': {
      const mb = parseFloat(input);
      if (!Number.isFinite(mb)) throw new Error('Enter size in Megabytes (MB), e.g. "2048"');
      const bytes = mb * 1024 * 1024;
      return [
        `${mb} MB equals:`,
        `- ${bytes.toLocaleString()} Bytes`,
        `- ${(mb * 1024).toLocaleString()} KB`,
        `- ${(mb / 1024).toFixed(4)} GB`,
        `- ${(mb / (1024 * 1024)).toFixed(6)} TB`,
      ].join('\n');
    }
    case 'temperature_convert': {
      const val = parseFloat(input);
      if (!Number.isFinite(val)) throw new Error('Enter a numeric Celsius value, e.g. "37"');
      return `${val}°C = ${((val * 9) / 5 + 32).toFixed(2)}°F = ${(val + 273.15).toFixed(2)} K`;
    }
    case 'speed_convert': {
      const kmh = parseFloat(input);
      if (!Number.isFinite(kmh)) throw new Error('Enter speed in km/h, e.g. "100"');
      return `${kmh} km/h = ${(kmh * 0.621371).toFixed(2)} mph = ${(kmh / 3.6).toFixed(2)} m/s = ${(kmh * 0.539957).toFixed(2)} knots`;
    }
    case 'prime_factor': {
      let n = Math.floor(Math.abs(parseInt(input, 10)));
      if (!Number.isFinite(n) || n < 2 || n > 1e12) throw new Error('Enter an integer between 2 and 1,000,000,000,000.');
      const orig = n;
      const factors: number[] = [];
      for (let d = 2; d * d <= n; d += 1) {
        while (n % d === 0) {
          factors.push(d);
          n /= d;
        }
      }
      if (n > 1) factors.push(n);
      return `Number: ${orig}\nPrime Factors: ${factors.join(' × ')}\nIs Prime: ${factors.length === 1 ? 'YES' : 'NO'}`;
    }
    case 'random_number_list': {
      const [minStr, maxStr, countStr] = input.split(/[\s,]+/).filter(Boolean);
      const min = parseInt(minStr, 10) || 1;
      const max = parseInt(maxStr, 10) || 100;
      const count = Math.min(50, Math.max(1, parseInt(countStr, 10) || 10));
      const span = Math.max(1, max - min + 1);
      const nums = Array.from({ length: count }, () => min + randomInt(span));
      return `Random Integers [${min}..${max}]:\n${nums.join(', ')}`;
    }
    case 'lorem_ipsum': {
      const paras = Math.min(8, Math.max(1, parseInt(input, 10) || 2));
      const block =
        'Cryptographic privacy guarantees resilient zero-trust architecture across temporary vault nodes, ensuring deterministic telemetry isolation and verifiable runtime security.';
      return Array.from({ length: paras }, () => `${block} ${block}`).join('\n\n');
    }
    case 'markdown_to_plain':
      return rawInput
        .replace(/```[\s\S]*?```/g, '')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim();
    case 'sql_format_basic':
      return rawInput
        .replace(/\s+/g, ' ')
        .replace(/\b(SELECT|FROM|WHERE|INNER JOIN|LEFT JOIN|RIGHT JOIN|ORDER BY|GROUP BY|HAVING|LIMIT|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM)\b/gi, '\n$1')
        .trim();
    case 'xml_pretty': {
      const formatted = rawInput.replace(/>\s*</g, '>\n<').trim();
      let pad = 0;
      return formatted
        .split('\n')
        .map((line) => {
          if (/^<\//.test(line)) pad = Math.max(0, pad - 1);
          const out = `${'  '.repeat(pad)}${line}`;
          if (/^<[^/?!][^>]*[^/]>$/.test(line) && !/<\/[^>]+>$/.test(line)) pad += 1;
          return out;
        })
        .join('\n');
    }
    case 'yaml_json_basic': {
      const lines = rawInput.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
      const obj: Record<string, string> = {};
      lines.forEach((line) => {
        const idx = line.indexOf(':');
        if (idx > 0) {
          obj[line.slice(0, idx).trim()] = line.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
        }
      });
      return JSON.stringify(obj, null, 2);
    }
    case 'utm_builder': {
      const [base, src, med, camp] = input.split(/[\s,|]+/).filter(Boolean);
      const u = new URL(base?.startsWith('http') ? base : `https://${base || 'example.com'}`);
      u.searchParams.set('utm_source', src || 'social');
      u.searchParams.set('utm_medium', med || 'cpc');
      u.searchParams.set('utm_campaign', camp || 'launch');
      return u.toString();
    }
    case 'qr_payload_wifi': {
      const [ssid, pass, enc] = input.split(/[\s,|]+/).filter(Boolean);
      return `WIFI:T:${enc || 'WPA'};S:${ssid || 'MyNetwork'};P:${pass || ''};;`;
    }
    case 'vcard_gen': {
      const [name, phone, email] = input.split(/[,|\n]+/).map((s) => s.trim());
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${name || 'Alex Cyber'}`,
        phone ? `TEL;TYPE=CELL:${phone}` : '',
        email ? `EMAIL:${email}` : '',
        'END:VCARD',
      ]
        .filter(Boolean)
        .join('\n');
    }
    case 'http_status_lookup': {
      const code = parseInt(input, 10);
      return HTTP_STATUS_DB[code] || `HTTP ${input}: Standard or custom status code.`;
    }
    case 'mime_type_lookup': {
      const ext = input.replace(/^\./, '').toLowerCase();
      return `.${ext} -> ${MIME_DB[ext] || 'application/octet-stream'}`;
    }
    case 'chmod_calc': {
      const sym = input.trim();
      if (/^[0-7]{3}$/.test(sym)) {
        const labels = sym.split('').map((d) => {
          const n = Number(d);
          return `${n & 4 ? 'r' : '-'}${n & 2 ? 'w' : '-'}${n & 1 ? 'x' : '-'}`;
        });
        return `Numeric: ${sym}\nSymbolic: ${labels.join('')}\nCommand: chmod ${sym} <file>`;
      }
      throw new Error('Enter a 3-digit octal permission like 755 or 644.');
    }
    case 'aspect_ratio_calc': {
      const [w, h] = input.split(/[\sx×:,]+/i).map(Number);
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
        throw new Error('Enter width and height, e.g. "1920 1080"');
      }
      const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
      const g = gcd(Math.round(w), Math.round(h));
      return `Resolution: ${w}×${h}\nExact Ratio: ${Math.round(w) / g}:${Math.round(h) / g}\nDecimal Ratio: ${(w / h).toFixed(3)}`;
    }
    case 'reading_time_calc': {
      const words = input ? input.split(/\s+/).length : 0;
      return `Word Count: ${words}\nSlow Reader (150 WPM): ${Math.ceil(words / 150)} min\nAverage Reader (200 WPM): ${Math.ceil(words / 200)} min\nFast Reader (280 WPM): ${Math.ceil(words / 280)} min`;
    }
    case 'hash_identifier': {
      const clean = input.trim();
      const hints: string[] = [];
      if (/^\$2[aby]\$\d{2}\$/.test(clean)) hints.push('bcrypt ($2a$/$2b$/$2y$ salted adaptive hash)');
      else if (/^\$argon2(id|i|d)\$/.test(clean)) hints.push('Argon2 modern password hash');
      else if (/^[a-fA-F0-9]{32}$/.test(clean)) hints.push('MD5 (128-bit) or NTLM');
      else if (/^[a-fA-F0-9]{40}$/.test(clean)) hints.push('SHA-1 (160-bit) or RIPEMD-160');
      else if (/^[a-fA-F0-9]{64}$/.test(clean)) hints.push('SHA-256 (256-bit) or SHA3-256');
      else if (/^[a-fA-F0-9]{96}$/.test(clean)) hints.push('SHA-384 (384-bit)');
      else if (/^[a-fA-F0-9]{128}$/.test(clean)) hints.push('SHA-512 (512-bit) or Whirlpool');
      else hints.push('Custom / Base64-encoded / Unknown hash format');
      return `Length: ${clean.length} chars\nHex Only: ${/^[a-fA-F0-9]+$/.test(clean) ? 'Yes' : 'No'}\nLikely Hash Type(s):\n- ${hints.join('\n- ')}`;
    }
    case 'nmap_cmd_builder': {
      const target = input.replace(/[^a-zA-Z0-9._:/-]/g, '') || '192.168.1.1';
      return [
        '# Authorized Network Auditing Reference (Use ONLY on your own systems or written-scope targets):',
        `# 1. Fast Service & Version Detection (Top 100 ports):`,
        `nmap -sV -F --reason ${target}`,
        '',
        `# 2. Safe Default Script + OS Banner Audit:`,
        `nmap -sC -sV -Pn ${target}`,
        '',
        `# 3. Specific Web TLS & HTTP Header Audit:`,
        `nmap -p 80,443 --script ssl-enum-ciphers,http-headers ${target}`,
      ].join('\n');
    }
    case 'xss_sqli_pattern_scan': {
      const findings: string[] = [];
      if (/(\bunion\b.*\bselect\b|\bor\s+1\s*=\s*1\b|--\s*$|;\s*drop\s+table)/i.test(rawInput)) {
        findings.push('SQL Injection signature detected (use parameterized prepared statements).');
      }
      if (/(<script\b|onerror\s*=|onload\s*=|javascript:)/i.test(rawInput)) {
        findings.push('XSS script/event handler signature detected (escape output & apply strict CSP).');
      }
      if (/(\.\.\/|\.\.\\|%2e%2e)/i.test(rawInput)) {
        findings.push('Path traversal sequence detected (canonicalize and clamp path inside root dir).');
      }
      if (/(\$\{.*\}|\{\{.*\}\})/.test(rawInput)) {
        findings.push('Template injection expression syntax detected (avoid compiling untrusted user strings).');
      }
      return findings.length
        ? `Defensive Audit Flags (${findings.length}):\n- ${findings.join('\n- ')}`
        : 'No common SQLi, XSS, or Path Traversal payload markers detected in input.';
    }
    case 'mac_formatter': {
      const clean = input.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
      if (clean.length !== 12) throw new Error('Provide a 12-hex-digit MAC address (e.g. 00:1A:2B:3C:4D:5E).');
      const pairs = clean.match(/.{2}/g) || [];
      return [
        `Colon format: ${pairs.join(':')}`,
        `Hyphen format: ${pairs.join('-')}`,
        `Cisco dot format: ${clean.slice(0, 4)}.${clean.slice(4, 8)}.${clean.slice(8, 12)}`,
        `OUI Vendor Prefix: ${pairs.slice(0, 3).join(':')}`,
      ].join('\n');
    }
    case 'social_char_counter': {
      const len = rawInput.length;
      const lines = rawInput.split(/\r?\n/).length;
      const tags = (rawInput.match(/#[\w\u0980-\u09FF]+/g) || []).length;
      return [
        `Characters: ${len} | Lines: ${lines} | Hashtags: ${tags}`,
        `- X / Twitter (280 limit): ${len <= 280 ? `OK (${280 - len} left)` : `Over by ${len - 280}`}`,
        `- Instagram Caption (2200 limit): ${len <= 2200 ? `OK (${2200 - len} left)` : `Over by ${len - 2200}`}`,
        `- YouTube Title (100 limit): ${len <= 100 ? `OK (${100 - len} left)` : `Over by ${len - 100}`}`,
        `- LinkedIn Post (3000 limit): ${len <= 3000 ? `OK (${3000 - len} left)` : `Over by ${len - 3000}`}`,
      ].join('\n');
    }
    case 'social_bio_formatter': {
      const parts = rawInput.split(/[,|\n]+/).map((s) => s.trim()).filter(Boolean);
      const role = parts[0] || 'Cyber & AI Creator';
      const value = parts[1] || 'Sharing free tools & security tips';
      const link = parts[2] || 'link.anonymousx.io';
      return [
        `Option 1 (Clean Stacked):\n${role}\n${value}\n-> ${link}`,
        '',
        `Option 2 (Compact 1-Line):\n${role} · ${value} | ${link}`,
        '',
        `Option 3 (Bangla-Friendly):\n${role} | প্রতিদিন নতুন এআই ও সাইবার টিপস\n${link}`,
      ].join('\n');
    }
    default:
      throw new Error('Local utility key not found.');
  }
}
