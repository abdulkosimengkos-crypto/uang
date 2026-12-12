const TIMEZONE_COUNTRY_MAP: Record<string, { countryId: string; countryEn: string; zoneCode: string }> = {
  'Asia/Jakarta': { countryId: 'Indonesia', countryEn: 'Indonesia', zoneCode: 'WIB' },
  'Asia/Pontianak': { countryId: 'Indonesia', countryEn: 'Indonesia', zoneCode: 'WIB' },
  'Asia/Makassar': { countryId: 'Indonesia', countryEn: 'Indonesia', zoneCode: 'WITA' },
  'Asia/Jayapura': { countryId: 'Indonesia', countryEn: 'Indonesia', zoneCode: 'WIT' },
  'Asia/Singapore': { countryId: 'Singapura', countryEn: 'Singapore', zoneCode: 'SGT' },
  'Asia/Kuala_Lumpur': { countryId: 'Malaysia', countryEn: 'Malaysia', zoneCode: 'MYT' },
  'Asia/Tokyo': { countryId: 'Jepang', countryEn: 'Japan', zoneCode: 'JST' },
  'Asia/Seoul': { countryId: 'Korea Selatan', countryEn: 'South Korea', zoneCode: 'KST' },
  'Asia/Riyadh': { countryId: 'Arab Saudi', countryEn: 'Saudi Arabia', zoneCode: 'AST' },
  'Asia/Dubai': { countryId: 'Uni Emirat Arab', countryEn: 'UAE', zoneCode: 'GST' },
  'Europe/London': { countryId: 'Inggris', countryEn: 'United Kingdom', zoneCode: 'GMT/BST' },
  'Europe/Berlin': { countryId: 'Jerman', countryEn: 'Germany', zoneCode: 'CET' },
  'America/New_York': { countryId: 'Amerika Serikat', countryEn: 'United States', zoneCode: 'ET' },
  'America/Chicago': { countryId: 'Amerika Serikat', countryEn: 'United States', zoneCode: 'CT' },
  'America/Denver': { countryId: 'Amerika Serikat', countryEn: 'United States', zoneCode: 'MT' },
  'America/Los_Angeles': { countryId: 'Amerika Serikat', countryEn: 'United States', zoneCode: 'PT' },
  'Australia/Sydney': { countryId: 'Australia', countryEn: 'Australia', zoneCode: 'AEST' },
};

export interface DetectedRegionInfo {
  timeZone: string;
  countryLabel: string;
  zoneLabel: string;
}

export function detectRegionFromGoogleAndLocale(email?: string | null): DetectedRegionInfo {
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
  const mapped = TIMEZONE_COUNTRY_MAP[browserTz];

  if (mapped) {
    return {
      timeZone: browserTz,
      countryLabel:
        mapped.countryId === mapped.countryEn
          ? mapped.countryId
          : `${mapped.countryId} / ${mapped.countryEn}`,
      zoneLabel: mapped.zoneCode,
    };
  }

  // Fallback: check email domain suffix (.id, .sg, .my, etc.) or browser language region
  const lowerEmail = (email || '').toLowerCase();
  if (lowerEmail.endsWith('.id')) {
    return {
      timeZone: 'Asia/Jakarta',
      countryLabel: 'Indonesia',
      zoneLabel: 'WIB',
    };
  }

  const parts = browserTz.split('/');
  const city = (parts[parts.length - 1] || browserTz).replace(/_/g, ' ');
  const lang = typeof navigator !== 'undefined' ? navigator.language : 'id-ID';
  const regionCode = lang.includes('-') ? lang.split('-')[1]?.toUpperCase() : '';

  let regionName = city;
  if (regionCode) {
    try {
      const displayNames = new Intl.DisplayNames(['id'], { type: 'region' });
      regionName = displayNames.of(regionCode) || city;
    } catch {
      regionName = city;
    }
  }

  return {
    timeZone: browserTz,
    countryLabel: `${regionName} (${city})`,
    zoneLabel: browserTz,
  };
}

export function formatLiveClockParts(date: Date, timeZone: string): {
  hours: string;
  minutes: string;
  seconds: string;
  fullTime: string;
  fullDate: string;
} {
  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const getPart = (type: string) =>
    timeParts.find((p) => p.type === type)?.value ?? '00';

  const hours = getPart('hour');
  const minutes = getPart('minute');
  const seconds = getPart('second');

  const fullDate = new Intl.DateTimeFormat('id-ID', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

  return {
    hours,
    minutes,
    seconds,
    fullTime: `${hours}:${minutes}:${seconds}`,
    fullDate,
  };
}
