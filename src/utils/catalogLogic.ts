export type MediaType = 'movie' | 'tv';

export type PlayerServerId = 'vidrift' | 'watchmode' | 'native';

export type TmdbImageSize = 'w342' | 'w500' | 'w780' | 'w1280' | 'original';

export type NavTab =
  | 'all'
  | 'dorama'
  | 'streaming'
  | 'movie'
  | 'tv'
  | 'anime'
  | 'upcoming'
  | 'football'
  | 'plans'
  | 'trending'
  | 'mylist'
  | 'admin';

export type StreamingPlatformId =
  | 'Todos'
  | 'Netflix'
  | 'Prime Video'
  | 'Disney+'
  | 'Max'
  | 'Crunchyroll'
  | 'Viki';

export const STREAMING_PLATFORMS: readonly StreamingPlatformId[] = [
  'Todos',
  'Netflix',
  'Prime Video',
  'Disney+',
  'Max',
  'Crunchyroll',
  'Viki'
];

export type DownloadQualityId = '720p' | '1080p' | '4k';

export interface MediaReview {
  id: string;
  mediaId: string;
  tmdbId: number;
  mediaType: MediaType;
  mediaTitle: string;
  userId: string;
  userName: string;
  userEmail?: string;
  userAvatarId: 'crimson' | 'gold' | 'emerald' | 'sapphire';
  stars: number; // 1 to 5
  comment: string;
  createdAt: string;
}

export interface MediaRatingSummary {
  averageStars: number;
  totalReviews: number;
  starDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

/**
 * Sorts an array of MediaReview items from newest to oldest.
 */
export function sortReviewsByNewest(reviews: MediaReview[]): MediaReview[] {
  return [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Calculates the 1-to-5 star average rating, total review count, and star distribution for a title.
 */
export function calculateMediaRatingSummary(
  reviews: MediaReview[]
): MediaRatingSummary {
  const starDistribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0
  };

  if (!reviews || reviews.length === 0) {
    return {
      averageStars: 0,
      totalReviews: 0,
      starDistribution
    };
  }

  let sum = 0;
  let validCount = 0;

  for (const r of reviews) {
    const clamped = Math.min(5, Math.max(1, Math.round(Number(r.stars) || 5))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    starDistribution[clamped] += 1;
    sum += clamped;
    validCount += 1;
  }

  const averageStars =
    validCount > 0 ? Math.round((sum / validCount) * 10) / 10 : 0;

  return {
    averageStars,
    totalReviews: validCount,
    starDistribution
  };
}

export interface DownloadOption {
  qualityId: DownloadQualityId;
  label: string;
  resolution: string;
  codecLabel: string;
  audioLabel: string;
  sizeMB: number;
  sizeFormatted: string;
  seasonPackSizeFormatted?: string;
}

export interface EpisodeInfo {
  episodeNumber: number;
  title: string;
  durationMinutes: number;
  synopsis: string;
  airDate: string;
  stillPath: string;
}

export interface SeasonInfo {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  year: number;
  episodes: EpisodeInfo[];
}

export interface CastMember {
  name: string;
  character: string;
}

export interface ArtworkTheme {
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  motif: 'dune' | 'noir' | 'cosmos' | 'throne' | 'vault' | 'cyber' | 'ocean' | 'samurai';
}

export interface MediaItem {
  id: string;
  tmdbId: number;
  imdbId: string;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  tagline: string;
  synopsis: string;
  releaseYear: number;
  rating: number;
  voteCount: string;
  ageRating: string;
  durationLabel: string;
  genres: string[];
  audioLabel: string;
  qualityLabel: string;
  director: string;
  cast: CastMember[];
  posterPath: string;
  backdropPath: string;
  isTrending?: boolean;
  isTop10?: boolean;
  isAnime?: boolean;
  isDorama?: boolean;
  isUpcoming?: boolean;
  releaseDate?: string;
  originCountry?: string;
  streamingPlatform?: Exclude<StreamingPlatformId, 'Todos'> | string;
  badgeBottom?: string;
  rowCategory?: 'suggestions' | 'family' | 'new' | 'topPicks' | 'anime' | 'dorama' | 'streaming' | 'upcoming';
  isFeaturedBento?: boolean;
  bentoSpan?: 'wide' | 'standard';
  streamUrl: string;
  artworkTheme: ArtworkTheme;
  seasons?: SeasonInfo[];
}

/**
 * Working, CORS-enabled (Access-Control-Allow-Origin: *) MP4 video streams
 * so fetch() + ReadableStream can download real playable .mp4 video files without 403/CORS failures.
 */
export const REAL_CORS_MP4_STREAMS: readonly string[] = [
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
];

const DEAD_GCS_BUCKET_PREFIX =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/';

export function isDeadSampleMp4Url(url?: string | null): boolean {
  return Boolean(url && url.trim().startsWith(DEAD_GCS_BUCKET_PREFIX));
}

export function isSampleFallbackStreamUrl(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (isDeadSampleMp4Url(trimmed)) return true;
  if (REAL_CORS_MP4_STREAMS.includes(trimmed)) return true;
  if (
    trimmed.startsWith('https://interactive-examples.mdn.mozilla.net/media/cc0-videos/') ||
    trimmed.startsWith('https://media.w3.org/2010/05/sintel/trailer.mp4')
  ) {
    return true;
  }
  return false;
}

/**
 * Returns a real, direct .mp4 video URL for genuine browser file downloads.
 */
export function getRealMp4DownloadUrl(
  item: Pick<MediaItem, 'id' | 'tmdbId' | 'streamUrl'>
): string {
  const candidate = (item.streamUrl || '').trim();
  if (
    candidate.startsWith('https://') &&
    candidate.endsWith('.mp4') &&
    !isDeadSampleMp4Url(candidate) &&
    !candidate.startsWith('https://example.com')
  ) {
    return candidate;
  }
  const index = Math.abs(Number(item.tmdbId) || 0) % REAL_CORS_MP4_STREAMS.length;
  return REAL_CORS_MP4_STREAMS[index];
}

/**
 * Returns the primary download URL for browser fetching: uses our same-origin /api/media/download
 * streaming proxy (zero CORS / iframe restrictions).
 */
export function buildServerMp4DownloadUrl(
  item: Pick<MediaItem, 'id' | 'tmdbId' | 'streamUrl'>,
  fileName: string,
  mode: 'download' | 'inline' = 'download'
): string {
  const safeTmdb = Math.abs(Number(item.tmdbId) || 0);
  const params = new URLSearchParams({
    tmdbId: String(safeTmdb),
    filename: fileName,
    mode
  });
  return `/api/media/download?${params.toString()}`;
}

/**
 * Builds a clean, sanitized .mp4 filename for saving directly to the user's device.
 */
export function buildCleanDownloadFilename(params: {
  item: Pick<MediaItem, 'id' | 'title' | 'mediaType'>;
  qualityId: DownloadQualityId;
  season?: number;
  episode?: number;
  isFullSeason?: boolean;
}): string {
  const { item, qualityId, season = 1, episode = 1, isFullSeason = false } = params;
  const cleanTitle = (item.title || 'Filme')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const epSuffix =
    item.mediaType === 'tv'
      ? isFullSeason
        ? `_Temporada_${season}_Completa`
        : `_T${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`
      : '';

  return `CINEFLIX_PRO_${cleanTitle}${epSuffix}_${qualityId.toUpperCase()}.mp4`;
}

/**
 * Determines whether a MediaItem belongs to the Anime / Animation catalog.
 */
export function isAnimeMediaItem(
  item: Pick<MediaItem, 'isAnime' | 'rowCategory' | 'genres'>
): boolean {
  if (item.isAnime || item.rowCategory === 'anime') {
    return true;
  }
  return item.genres.some((g) => {
    const lower = g.toLowerCase();
    return lower === 'anime' || lower === 'animes' || lower === 'animação';
  });
}

const DORAMA_ORIGIN_COUNTRIES = new Set(['KR', 'CN', 'TW', 'TH']);

/**
 * Determines whether a MediaItem belongs to the Doramas (K-Drama / C-Drama / Asian Drama) catalog.
 */
export function isDoramaMediaItem(
  item: Pick<MediaItem, 'isDorama' | 'isAnime' | 'originCountry' | 'rowCategory' | 'genres'>
): boolean {
  if (item.isDorama || item.rowCategory === 'dorama') {
    return true;
  }
  if (
    item.originCountry &&
    DORAMA_ORIGIN_COUNTRIES.has(item.originCountry.trim().toUpperCase()) &&
    !isAnimeMediaItem(item)
  ) {
    return true;
  }
  return item.genres.some((g) => {
    const lower = g.toLowerCase();
    return (
      lower === 'dorama' ||
      lower === 'doramas' ||
      lower === 'k-drama' ||
      lower === 'c-drama' ||
      lower === 'j-drama'
    );
  });
}

export interface PlayerServerConfig {
  id: PlayerServerId;
  name: string;
  providerLabel: string;
  languageLabel: string;
  resolutionLabel: string;
  description: string;
}

export const VIDRIFT_ENGINE_CONFIG: PlayerServerConfig = {
  id: 'vidrift',
  name: 'CINEFLIX PRO 4K',
  providerLabel: 'CINEFLIX PRO Ultra HD',
  languageLabel: 'Áudio Original · Legendas PT',
  resolutionLabel: '4K HDR Sem Anúncios',
  description: 'Reprodução limpa em alta definição sem anúncios.'
};

export const PLAYER_SERVERS: PlayerServerConfig[] = [VIDRIFT_ENGINE_CONFIG];

/**
 * Formats a size in megabytes into a human-readable MB or GB label (e.g. "860 MB", "2.15 GB").
 */
export function formatFileSize(sizeMB: number): string {
  const safeMB = Math.max(50, Math.round(Number(sizeMB) || 500));
  if (safeMB >= 1024) {
    const gb = (safeMB / 1024).toFixed(2).replace(/\.00$/, '');
    return `${gb} GB`;
  }
  return `${safeMB} MB`;
}

/**
 * Parses duration in minutes from a durationLabel (e.g. "2h 46m" -> 166, "52m" -> 52).
 */
export function parseDurationMinutes(
  durationLabel: string,
  mediaType: MediaType
): number {
  const raw = (durationLabel || '').toLowerCase();
  const hoursMatch = raw.match(/(\d+)\s*h/);
  const minsMatch = raw.match(/(\d+)\s*m/);

  if (hoursMatch || minsMatch) {
    const hours = hoursMatch ? parseInt(hoursMatch[1], 10) : 0;
    const mins = minsMatch ? parseInt(minsMatch[1], 10) : 0;
    const total = hours * 60 + mins;
    if (total >= 15 && total <= 300) {
      return total;
    }
  }

  return mediaType === 'tv' ? 48 : 124;
}

/**
 * Calculates deterministic download file sizes ("quanto vai pesar") for 720p, 1080p, and 4K.
 */
export function estimateDownloadOptions(
  item: Pick<MediaItem, 'id' | 'mediaType' | 'tmdbId' | 'durationLabel'>,
  episodeCount = 8
): DownloadOption[] {
  const baseMinutes = parseDurationMinutes(item.durationLabel, item.mediaType);
  const varianceFactor = 0.94 + ((item.tmdbId % 13) * 0.01);
  const effectiveMinutes = Math.round(baseMinutes * varianceFactor);

  const size720 = Math.round(effectiveMinutes * 7.2);
  const size1080 = Math.round(effectiveMinutes * 16.8);
  const size4k = Math.round(effectiveMinutes * 42.5);

  const safeEpCount = Math.max(1, episodeCount);

  return [
    {
      qualityId: '720p',
      label: 'HD Econômico',
      resolution: '720p HD',
      codecLabel: 'H.265 HEVC · Rápido',
      audioLabel: 'Dublado PT-BR + Legendas',
      sizeMB: size720,
      sizeFormatted: formatFileSize(size720),
      seasonPackSizeFormatted:
        item.mediaType === 'tv'
          ? formatFileSize(size720 * safeEpCount)
          : undefined
    },
    {
      qualityId: '1080p',
      label: 'Full HD Recomendado',
      resolution: '1080p Full HD',
      codecLabel: 'AVC High Bitrate · 60fps',
      audioLabel: 'Dual Áudio 5.1 (PT-BR + Original)',
      sizeMB: size1080,
      sizeFormatted: formatFileSize(size1080),
      seasonPackSizeFormatted:
        item.mediaType === 'tv'
          ? formatFileSize(size1080 * safeEpCount)
          : undefined
    },
    {
      qualityId: '4k',
      label: 'Cinema Master 4K',
      resolution: '2160p 4K Ultra HDR',
      codecLabel: 'HDR10+ · Dolby Atmos',
      audioLabel: 'Dual Áudio Atmos (PT-BR + Original)',
      sizeMB: size4k,
      sizeFormatted: formatFileSize(size4k),
      seasonPackSizeFormatted:
        item.mediaType === 'tv'
          ? formatFileSize(size4k * safeEpCount)
          : undefined
    }
  ];
}

/**
 * Returns the default (1080p Full HD) formatted file weight for quick badge display on cards.
 */
export function getDefaultDownloadWeight(
  item: Pick<MediaItem, 'id' | 'mediaType' | 'tmdbId' | 'durationLabel'>
): string {
  const options = estimateDownloadOptions(item);
  const fullHd = options.find((o) => o.qualityId === '1080p') || options[0];
  return fullHd.sizeFormatted;
}

/**
 * Builds an official TMDB image URL from a poster or backdrop path.
 */
export function buildTmdbImageUrl(path: string, size: TmdbImageSize = 'w780'): string {
  const trimmed = (path || '').trim();
  if (!trimmed) {
    return '';
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `https://image.tmdb.org/t/p/${size}${normalizedPath}`;
}

export type AudioDubLangId = 'original';

export type SubtitleLangId = 'pt' | 'en' | 'es' | 'fr' | 'off';

export const AUDIO_DUB_OPTIONS: readonly {
  id: AudioDubLangId;
  label: string;
  shortLabel: string;
}[] = [
  {
    id: 'original',
    label: 'Áudio Original (Multi-Áudio no Player)',
    shortLabel: 'Original'
  }
];

export const SUBTITLE_OPTIONS: readonly {
  id: SubtitleLangId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'pt', label: 'Legenda: Português', shortLabel: 'Legenda PT' },
  { id: 'en', label: 'Legenda: Inglês', shortLabel: 'Legenda EN' },
  { id: 'es', label: 'Legenda: Espanhol', shortLabel: 'Legenda ES' },
  { id: 'fr', label: 'Legenda: Francês', shortLabel: 'Legenda FR' },
  { id: 'off', label: 'Sem Legendas', shortLabel: 'Sem Legenda' }
];

/**
 * Normalizes UI or legacy subtitle codes (e.g. "pt-BR", "pt-PT") into VidRift's 2-letter ISO code ("pt").
 */
export function mapSubtitleToPlayerCode(lang?: string | null): SubtitleLangId {
  const clean = (lang || '').trim().toLowerCase();
  if (clean === 'off' || clean === 'none') return 'off';
  if (clean === 'en' || clean.startsWith('en-')) return 'en';
  if (clean === 'es' || clean.startsWith('es-')) return 'es';
  if (clean === 'fr' || clean.startsWith('fr-')) return 'fr';
  return 'pt';
}

export function getAudioDubLabel(id: AudioDubLangId = 'original'): string {
  return (
    AUDIO_DUB_OPTIONS.find((o) => o.id === id)?.label ||
    'Áudio Original (Multi-Áudio no Player)'
  );
}

export function getSubtitleLabel(id: string): string {
  const normalized = mapSubtitleToPlayerCode(id);
  return SUBTITLE_OPTIONS.find((o) => o.id === normalized)?.label || 'Legenda: Português';
}

export interface BuildPlayerUrlParams {
  server?: PlayerServerId;
  mediaType: MediaType;
  tmdbId: number;
  title?: string;
  imdbId?: string;
  season?: number;
  episode?: number;
  nativeStreamUrl?: string;
  subtitleLang?: string;
}

/**
 * Builds the clean, ad-free VidRift embed URL (`https://embed.vidrift.net/embed/...`)
 * with `hide=server` and normalized subtitle preference (`sub=pt`, `sub=en`, etc.).
 */
export function buildPlayerEmbedUrl(params: BuildPlayerUrlParams): string {
  const {
    mediaType,
    tmdbId,
    title = '',
    season = 1,
    episode = 1,
    nativeStreamUrl = '',
    subtitleLang
  } = params;

  if (nativeStreamUrl) {
    return nativeStreamUrl;
  }

  const safeTmdbId = Math.max(1, Math.floor(Number(tmdbId) || 1));
  const safeSeason = Math.max(1, Math.floor(Number(season) || 1));
  const safeEpisode = Math.max(1, Math.floor(Number(episode) || 1));

  const queryParts: string[] = [];

  if (title.trim()) {
    queryParts.push(`title=${encodeURIComponent(title.trim())}`);
  }

  queryParts.push('brand=CINEFLIX%20PRO');
  queryParts.push('brandColor=e50914');
  queryParts.push('hide=server');
  queryParts.push('showTitle=1');
  queryParts.push('exit=1');

  if (subtitleLang) {
    const normalizedSub = mapSubtitleToPlayerCode(subtitleLang);
    queryParts.push(`sub=${encodeURIComponent(normalizedSub)}`);
  }

  const queryString = `?${queryParts.join('&')}`;

  if (mediaType === 'tv') {
    return `https://embed.vidrift.net/embed/tv/${safeTmdbId}/${safeSeason}/${safeEpisode}${queryString}`;
  }

  return `https://embed.vidrift.net/embed/movie/${safeTmdbId}${queryString}`;
}

export type YearFilterId =
  | 'all'
  | 'next_year'
  | 'current_year'
  | 'prev_year'
  | 'two_years_ago'
  | 'decade_2020s'
  | 'decade_2010s'
  | 'classic';

export interface YearFilterOption {
  id: YearFilterId;
  label: string;
}

export function getYearFilterOptions(
  referenceYear = new Date().getFullYear()
): YearFilterOption[] {
  const nextYear = referenceYear + 1;
  return [
    { id: 'all', label: 'Todos os Anos' },
    { id: 'next_year', label: `Ano Que Vem (${nextYear}+)` },
    { id: 'current_year', label: `${referenceYear} (Atual)` },
    { id: 'prev_year', label: String(referenceYear - 1) },
    { id: 'two_years_ago', label: String(referenceYear - 2) },
    { id: 'decade_2020s', label: `Anos 2020–${referenceYear - 3}` },
    { id: 'decade_2010s', label: 'Anos 2010–2019' },
    { id: 'classic', label: 'Clássicos (Antes de 2010)' }
  ];
}

export function matchesYearFilter(
  item: Pick<MediaItem, 'releaseYear' | 'isUpcoming'>,
  yearFilter: YearFilterId,
  referenceYear = new Date().getFullYear()
): boolean {
  if (!yearFilter || yearFilter === 'all') return true;
  const y = Number(item.releaseYear) || 0;
  const nextYear = referenceYear + 1;
  switch (yearFilter) {
    case 'next_year':
      return y >= nextYear || Boolean(item.isUpcoming && y >= referenceYear);
    case 'current_year':
      return y === referenceYear;
    case 'prev_year':
      return y === referenceYear - 1;
    case 'two_years_ago':
      return y === referenceYear - 2;
    case 'decade_2020s':
      return y >= 2020 && y <= referenceYear - 3;
    case 'decade_2010s':
      return y >= 2010 && y <= 2019;
    case 'classic':
      return y > 0 && y < 2010;
    default:
      return true;
  }
}

export interface FilterCatalogOptions {
  tab: NavTab;
  genre: string;
  query: string;
  watchlistIds: string[];
  streamingPlatform?: StreamingPlatformId;
  yearFilter?: YearFilterId;
  referenceYear?: number;
  sortBy?: 'rating' | 'year' | 'title';
}

/**
 * Filters and sorts the media catalog deterministically.
 */
export function filterMediaCatalog(
  items: MediaItem[],
  options: FilterCatalogOptions
): MediaItem[] {
  const {
    tab,
    genre,
    query,
    watchlistIds,
    streamingPlatform = 'Todos',
    yearFilter = 'all',
    referenceYear = new Date().getFullYear(),
    sortBy = 'rating'
  } = options;
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (tab === 'dorama' && !isDoramaMediaItem(item)) return false;
    if (tab === 'streaming' && !item.streamingPlatform && item.rowCategory !== 'streaming') {
      return false;
    }
    if (tab === 'anime' && !isAnimeMediaItem(item)) return false;
    if (
      tab === 'upcoming' &&
      !item.isUpcoming &&
      item.rowCategory !== 'upcoming' &&
      item.releaseYear < referenceYear
    ) {
      return false;
    }
    if (tab === 'movie' && item.mediaType !== 'movie') return false;
    if (tab === 'tv' && item.mediaType !== 'tv') return false;
    if (tab === 'trending' && !item.isTrending) return false;
    if (tab === 'mylist' && !watchlistIds.includes(item.id)) return false;

    if (yearFilter !== 'all' && !matchesYearFilter(item, yearFilter, referenceYear)) {
      return false;
    }

    if (streamingPlatform && streamingPlatform !== 'Todos') {
      const itemPlat = (item.streamingPlatform || '').trim().toLowerCase();
      if (itemPlat !== streamingPlatform.toLowerCase()) {
        return false;
      }
    }

    if (genre && genre !== 'Todos') {
      const gLower = genre.toLowerCase();
      if (gLower === 'doramas' || gLower === 'dorama') {
        if (!isDoramaMediaItem(item)) return false;
      } else if (gLower === 'animes' || gLower === 'animação') {
        if (!isAnimeMediaItem(item)) return false;
      } else {
        const hasGenre = item.genres.some(
          (g) => g.toLowerCase() === gLower
        );
        if (!hasGenre) return false;
      }
    }

    if (normalizedQuery) {
      const matchTitle = item.title.toLowerCase().includes(normalizedQuery);
      const matchOriginal = item.originalTitle.toLowerCase().includes(normalizedQuery);
      const matchDirector = item.director.toLowerCase().includes(normalizedQuery);
      const matchGenre = item.genres.some((g) =>
        g.toLowerCase().includes(normalizedQuery)
      );
      const matchCast = item.cast.some((c) =>
        c.name.toLowerCase().includes(normalizedQuery)
      );
      const matchTmdbId = String(item.tmdbId) === normalizedQuery;
      const matchImdbId = item.imdbId.toLowerCase() === normalizedQuery;

      if (
        !matchTitle &&
        !matchOriginal &&
        !matchDirector &&
        !matchGenre &&
        !matchCast &&
        !matchTmdbId &&
        !matchImdbId
      ) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'year' || tab === 'upcoming' || yearFilter === 'next_year') {
      return (
        Number(Boolean(b.isUpcoming)) - Number(Boolean(a.isUpcoming)) ||
        b.releaseYear - a.releaseYear ||
        b.rating - a.rating
      );
    }
    if (sortBy === 'title') {
      return a.title.localeCompare(b.title, 'pt-BR');
    }
    return b.rating - a.rating;
  });
}

/**
 * Formats season and episode numbers into a clean editorial code (e.g. T01 · E03).
 */
export function formatEpisodeCode(season: number, episode: number): string {
  const s = String(Math.max(1, Math.floor(season))).padStart(2, '0');
  const e = String(Math.max(1, Math.floor(episode))).padStart(2, '0');
  return `T${s} · E${e}`;
}

/**
 * Calculates clamped playback progress percentage (0 to 100).
 */
export function calculateCompletionPercent(currentTime: number, duration: number): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  const ratio = (currentTime / duration) * 100;
  return Math.min(100, Math.max(0, Math.round(ratio)));
}

const AVATAR_GRADIENTS: Record<string, string> = {
  crimson: 'from-[#E50914] via-[#B20710] to-[#4a0004]',
  gold: 'from-amber-400 via-amber-600 to-yellow-900',
  emerald: 'from-emerald-400 via-teal-600 to-emerald-950',
  sapphire: 'from-blue-500 via-indigo-600 to-slate-950'
};

export function getAvatarGradient(avatarId?: string): string {
  return AVATAR_GRADIENTS[avatarId || 'crimson'] || AVATAR_GRADIENTS.crimson;
}
