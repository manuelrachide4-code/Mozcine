/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DnsProviderProfile {
  id: 'adguard' | 'controld' | 'mullvad' | 'cloudflare';
  name: string;
  tagline: string;
  recommended?: boolean;
  privateDnsHostname: string;
  dohUrl: string;
  dohResolveUrl?: string;
  ipv4Primary: string;
  ipv4Secondary: string;
  blocksAds: boolean;
  blocksTrackers: boolean;
  blocksMalware: boolean;
}

export const DNS_PROVIDERS: DnsProviderProfile[] = [
  {
    id: 'adguard',
    name: 'AdGuard DNS',
    tagline: 'Bloqueio completo de anúncios, pop-ups e rastreadores em todo o aparelho.',
    recommended: true,
    privateDnsHostname: 'dns.adguard-dns.com',
    dohUrl: 'https://dns.adguard-dns.com/dns-query',
    dohResolveUrl: 'https://dns.adguard-dns.com/resolve',
    ipv4Primary: '94.140.14.14',
    ipv4Secondary: '94.140.15.15',
    blocksAds: true,
    blocksTrackers: true,
    blocksMalware: true
  },
  {
    id: 'controld',
    name: 'Control D (Anti-Ads)',
    tagline: 'DNS ultrarrápido otimizado contra redes de anúncios e redirecionamentos de streaming.',
    privateDnsHostname: 'p2.freedns.controld.com',
    dohUrl: 'https://freedns.controld.com/p2',
    dohResolveUrl: 'https://freedns.controld.com/p2',
    ipv4Primary: '76.76.2.2',
    ipv4Secondary: '76.76.10.2',
    blocksAds: true,
    blocksTrackers: true,
    blocksMalware: true
  },
  {
    id: 'mullvad',
    name: 'Mullvad AdBlock',
    tagline: 'Privacidade rigorosa sem logs, bloqueando anúncios invasivos e telemetria.',
    privateDnsHostname: 'adblock.dns.mullvad.net',
    dohUrl: 'https://adblock.dns.mullvad.net/dns-query',
    ipv4Primary: '194.242.2.3',
    ipv4Secondary: '194.242.2.3',
    blocksAds: true,
    blocksTrackers: true,
    blocksMalware: false
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Security',
    tagline: 'Latência mínima para streaming 4K com proteção contra phishing e malware.',
    privateDnsHostname: 'security.cloudflare-dns.com',
    dohUrl: 'https://security.cloudflare-dns.com/dns-query',
    dohResolveUrl: 'https://cloudflare-dns.com/dns-query',
    ipv4Primary: '1.1.1.2',
    ipv4Secondary: '1.0.0.2',
    blocksAds: false,
    blocksTrackers: false,
    blocksMalware: true
  }
];

export const KNOWN_AD_TRACKER_DOMAINS: string[] = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'popads.net',
  'popcash.net',
  'adsterra.com',
  'exoclick.com',
  'propellerads.com',
  'admaven.com',
  'hilltopads.net',
  'juicyads.com',
  'trafficjunky.com',
  'onclickalgo.com',
  'mgid.com',
  'taboola.com',
  'outbrain.com',
  'acscdn.com',
  'monetag.com'
];

export const SAMPLE_TEST_AD_DOMAINS: string[] = [
  'doubleclick.net',
  'popads.net',
  'adsterra.com',
  'exoclick.com'
];

export interface DnsProtectionSettings {
  shieldEnabled: boolean;
  hideHomeBanners: boolean;
  selectedProviderId: DnsProviderProfile['id'];
}

export const DEFAULT_DNS_PROTECTION_SETTINGS: DnsProtectionSettings = {
  shieldEnabled: true,
  hideHomeBanners: false,
  selectedProviderId: 'adguard'
};

export function getDnsProviderById(
  id: DnsProviderProfile['id']
): DnsProviderProfile {
  return (
    DNS_PROVIDERS.find((provider) => provider.id === id) || DNS_PROVIDERS[0]
  );
}

/**
 * Checks whether a hostname or URL belongs to a known ad / popunder / tracker domain.
 */
export function isAdOrTrackerDomain(urlOrHost: string): boolean {
  const raw = (urlOrHost || '').trim().toLowerCase();
  if (!raw) return false;

  let hostname = raw;
  try {
    if (raw.includes('://')) {
      hostname = new URL(raw).hostname.toLowerCase();
    } else {
      hostname = raw.split('/')[0].split(':')[0].toLowerCase();
    }
  } catch {
    hostname = raw.split('/')[0].split(':')[0].toLowerCase();
  }

  return KNOWN_AD_TRACKER_DOMAINS.some(
    (adDomain) => hostname === adDomain || hostname.endsWith(`.${adDomain}`)
  );
}

/**
 * Strict iframe sandbox attribute when DNS/Popup Shield is ON.
 * Intentionally omits `allow-popups`, `allow-popups-to-escape-sandbox`,
 * `allow-top-navigation`, and `allow-top-navigation-by-user-activation`
 * so embedded video players cannot spawn ad tabs or hijack the page.
 */
export function buildIframeSandboxPolicy(
  shieldEnabled: boolean
): string | undefined {
  if (!shieldEnabled) {
    return undefined;
  }
  return 'allow-scripts allow-same-origin allow-forms allow-presentation';
}

/**
 * Builds an Apple iOS / iPadOS / macOS `.mobileconfig` XML profile
 * for system-wide encrypted DNS-over-HTTPS Ad-Blocking.
 */
export function buildIosDnsMobileConfig(provider: DnsProviderProfile): string {
  const escapedName = provider.name.replace(/[<>&'"]/g, '');
  const escapedDoh = provider.dohUrl.replace(/[<>&'"]/g, '');
  const escapedHost = provider.privateDnsHostname.replace(/[<>&'"]/g, '');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>DNSSettings</key>
      <dict>
        <key>DNSProtocol</key>
        <string>HTTPS</string>
        <key>ServerURL</key>
        <string>${escapedDoh}</string>
        <key>ServerAddresses</key>
        <array>
          <string>${provider.ipv4Primary}</string>
          <string>${provider.ipv4Secondary}</string>
        </array>
      </dict>
      <key>PayloadDescription</key>
      <string>Bloqueio de anúncios e pop-ups via ${escapedName} (${escapedHost})</string>
      <key>PayloadDisplayName</key>
      <string>CINEFLIX PRO · ${escapedName}</string>
      <key>PayloadIdentifier</key>
      <string>com.cineflixpro.dns.${provider.id}</string>
      <key>PayloadType</key>
      <string>com.apple.dnsSettings.managed</string>
      <key>PayloadUUID</key>
      <string>9A4C2B10-5E8F-4A21-9D14-C1E0F0000001</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Perfil DNS Anti-Anúncios configurado para CINEFLIX PRO (${escapedName}).</string>
  <key>PayloadDisplayName</key>
  <string>CINEFLIX PRO Anti-Anúncios (${escapedName})</string>
  <key>PayloadIdentifier</key>
  <string>com.cineflixpro.profile.${provider.id}</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>9A4C2B10-5E8F-4A21-9D14-C1E0F0000002</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

/**
 * Evaluates a standard DNS JSON response (RFC 8484 / AdGuard JSON) to determine
 * whether the queried domain was blocked (`0.0.0.0`, `::`, or NXDOMAIN status 3).
 */
export function isDnsJsonAnswerBlocked(payload: {
  Status?: number;
  Answer?: Array<{ data?: string }>;
}): boolean {
  if (!payload) return false;
  if (payload.Status === 3) {
    return true;
  }
  const answers = Array.isArray(payload.Answer) ? payload.Answer : [];
  if (answers.length === 0 && payload.Status === 0) {
    return true;
  }
  return answers.some((ans) => {
    const data = (ans.data || '').trim();
    return data === '0.0.0.0' || data === '::' || data === '127.0.0.1';
  });
}
