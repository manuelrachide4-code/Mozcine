import type {
  ArtworkTheme,
  CastMember,
  EpisodeInfo,
  MediaItem,
  MediaType,
  NavTab,
  SeasonInfo,
  YearFilterId
} from '../utils/catalogLogic';

const DEFAULT_TMDB_READ_TOKEN =
  'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI4ZWYxMDE3Y2NiMjQwZWQzM2Q3Y2RlNTMwMTY1MGY1NCIsIm5iZiI6MTczMjQ2MTY2NS4zNjYwMDAyLCJzdWIiOiI2NzQzNDQ2MWFhYjcyMmJmYTdjOTFiMDgiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.ueSY1SHVzh09usA5L7G8NZp7CiHnkud74RpRFaTsQ8g';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

export const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Ação',
  12: 'Aventura',
  16: 'Animação',
  35: 'Comédia',
  80: 'Crime',
  99: 'Documentário',
  18: 'Drama',
  10751: 'Família',
  14: 'Fantasia',
  36: 'História',
  27: 'Terror',
  10402: 'Música',
  9648: 'Mistério',
  10749: 'Romance',
  878: 'Ficção Científica',
  10770: 'Cinema TV',
  53: 'Suspense',
  10752: 'Guerra',
  37: 'Faroeste',
  10759: 'Ação',
  10762: 'Família',
  10765: 'Ficção Científica',
  10768: 'Drama'
};

const ARTWORK_THEMES: ArtworkTheme[] = [
  { primaryHex: '#180e05', secondaryHex: '#3b2009', accentHex: '#f59e0b', motif: 'dune' },
  { primaryHex: '#0a140e', secondaryHex: '#162b1e', accentHex: '#10b981', motif: 'noir' },
  { primaryHex: '#180609', secondaryHex: '#380b14', accentHex: '#e11d48', motif: 'throne' },
  { primaryHex: '#060c1a', secondaryHex: '#112240', accentHex: '#38bdf8', motif: 'cosmos' },
  { primaryHex: '#0d111c', secondaryHex: '#1e1b4b', accentHex: '#06b6d4', motif: 'cyber' },
  { primaryHex: '#140c0a', secondaryHex: '#2c1711', accentHex: '#eab308', motif: 'samurai' }
];

const SAMPLE_STREAMS = [
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  'https://media.w3.org/2010/05/sintel/trailer.mp4'
];

export interface RawTmdbMedia {
  id: number;
  media_type?: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  tagline?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  origin_country?: string[];
  runtime?: number;
  number_of_seasons?: number;
  imdb_id?: string;
  external_ids?: { imdb_id?: string | null };
  credits?: {
    cast?: { name: string; character?: string }[];
    crew?: { name: string; job?: string }[];
  };
  created_by?: { name: string }[];
  seasons?: {
    season_number: number;
    name: string;
    episode_count: number;
    air_date?: string | null;
  }[];
}

export interface RawTmdbSeasonResponse {
  season_number: number;
  name: string;
  air_date?: string | null;
  episodes?: {
    episode_number: number;
    name: string;
    runtime?: number | null;
    overview?: string;
    air_date?: string | null;
    still_path?: string | null;
  }[];
}

/**
 * Pure mapper converting a raw TMDB API v3 movie or TV object into a normalized MediaItem.
 */
export function mapTmdbResultToMediaItem(
  raw: RawTmdbMedia,
  forcedType?: MediaType,
  isTrending = false
): MediaItem {
  const mediaType: MediaType =
    forcedType || (raw.media_type === 'tv' || Boolean(raw.name && !raw.title) ? 'tv' : 'movie');

  const title = (raw.title || raw.name || `Título TMDB #${raw.id}`).trim();
  const originalTitle = (raw.original_title || raw.original_name || title).trim();

  const dateStr = raw.release_date || raw.first_air_date || '';
  const parsedYear = Number(dateStr.slice(0, 4));
  const releaseYear = Number.isFinite(parsedYear) && parsedYear > 1900 ? parsedYear : 2025;

  const rating =
    typeof raw.vote_average === 'number' && raw.vote_average > 0
      ? Number(raw.vote_average.toFixed(1))
      : 8.2;

  const voteCount =
    typeof raw.vote_count === 'number' && raw.vote_count > 0
      ? raw.vote_count >= 1000
        ? `${(raw.vote_count / 1000).toFixed(1)}K`
        : String(raw.vote_count)
      : 'TMDB';

  const mappedGenres: string[] = [];
  if (Array.isArray(raw.genres) && raw.genres.length > 0) {
    for (const g of raw.genres) {
      const mapped = TMDB_GENRE_MAP[g.id] || g.name;
      if (mapped && !mappedGenres.includes(mapped)) {
        mappedGenres.push(mapped);
      }
    }
  } else if (Array.isArray(raw.genre_ids)) {
    for (const id of raw.genre_ids) {
      const mapped = TMDB_GENRE_MAP[id];
      if (mapped && !mappedGenres.includes(mapped)) {
        mappedGenres.push(mapped);
      }
    }
  }
  const isAnimation =
    (Array.isArray(raw.genres) && raw.genres.some((g) => g.id === 16)) ||
    (Array.isArray(raw.genre_ids) && raw.genre_ids.includes(16));

  const originCountry = (
    Array.isArray(raw.origin_country) && raw.origin_country.length > 0
      ? raw.origin_country[0]
      : ''
  ).toUpperCase();

  const isDorama =
    !isAnimation &&
    mediaType === 'tv' &&
    ['KR', 'CN', 'TW', 'TH'].includes(originCountry);

  if (isAnimation && !mappedGenres.includes('Animes')) {
    mappedGenres.unshift('Animes');
  }

  if (isDorama && !mappedGenres.includes('Doramas')) {
    mappedGenres.unshift('Doramas');
  }

  if (mappedGenres.length === 0) {
    mappedGenres.push(mediaType === 'tv' ? 'Drama' : 'Ação');
  }

  let durationLabel = mediaType === 'tv' ? 'Série Original' : 'Longa-Metragem';
  if (mediaType === 'movie' && typeof raw.runtime === 'number' && raw.runtime > 0) {
    const h = Math.floor(raw.runtime / 60);
    const m = raw.runtime % 60;
    durationLabel = h > 0 ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
  } else if (mediaType === 'tv' && typeof raw.number_of_seasons === 'number' && raw.number_of_seasons > 0) {
    durationLabel = `${raw.number_of_seasons} ${
      raw.number_of_seasons === 1 ? 'Temporada' : 'Temporadas'
    }`;
  }

  const directorFromCrew = raw.credits?.crew?.find(
    (c) => c.job === 'Director' || c.job === 'Executive Producer'
  )?.name;
  const creatorName = raw.created_by?.[0]?.name;
  const director = directorFromCrew || creatorName || 'Produção Oficial TMDB';

  const cast: CastMember[] =
    raw.credits?.cast && raw.credits.cast.length > 0
      ? raw.credits.cast.slice(0, 5).map((c) => ({
          name: c.name,
          character: c.character || 'Elenco Principal'
        }))
      : [{ name: 'Elenco Oficial TMDB', character: `ID #${raw.id}` }];

  const imdbId = raw.imdb_id || raw.external_ids?.imdb_id || `tmdb-${raw.id}`;
  const theme = ARTWORK_THEMES[Math.abs(raw.id) % ARTWORK_THEMES.length];
  const streamUrl = SAMPLE_STREAMS[Math.abs(raw.id) % SAMPLE_STREAMS.length];

  let seasons: SeasonInfo[] | undefined;
  if (mediaType === 'tv') {
    const validSeasons = (raw.seasons || []).filter((s) => s.season_number > 0);
    if (validSeasons.length > 0) {
      seasons = validSeasons.map((s) => ({
        seasonNumber: s.season_number,
        name: s.name || `Temporada ${s.season_number}`,
        episodeCount: Math.max(1, s.episode_count || 1),
        year: s.air_date ? Number(s.air_date.slice(0, 4)) || releaseYear : releaseYear,
        episodes: Array.from(
          { length: Math.min(24, Math.max(1, s.episode_count || 6)) },
          (_, idx) => ({
            episodeNumber: idx + 1,
            title: `Episódio ${idx + 1}`,
            durationMinutes: 50,
            synopsis:
              raw.overview ||
              `Episódio ${idx + 1} da Temporada ${s.season_number} de ${title}.`,
            airDate: String(releaseYear),
            stillPath: raw.backdrop_path || raw.poster_path || ''
          })
        )
      }));
    } else {
      seasons = [
        {
          seasonNumber: 1,
          name: 'Temporada 1',
          episodeCount: 8,
          year: releaseYear,
          episodes: Array.from({ length: 8 }, (_, idx) => ({
            episodeNumber: idx + 1,
            title: `Episódio ${idx + 1}`,
            durationMinutes: 50,
            synopsis:
              raw.overview || `Episódio ${idx + 1} da Temporada 1 de ${title}.`,
            airDate: String(releaseYear),
            stillPath: raw.backdrop_path || raw.poster_path || ''
          }))
        }
      ];
    }
  }

  const currentYear = new Date().getFullYear();
  const todayIso = new Date().toISOString().slice(0, 10);
  const isUpcoming =
    releaseYear > currentYear || (Boolean(dateStr) && dateStr > todayIso);

  return {
    id: `${mediaType}-${raw.id}`,
    tmdbId: raw.id,
    imdbId,
    mediaType,
    isAnime: isAnimation,
    isDorama,
    isUpcoming,
    releaseDate: dateStr || undefined,
    originCountry: originCountry || undefined,
    title,
    originalTitle,
    tagline: raw.tagline || `Catálogo Oficial The Movie Database · #${raw.id}`,
    synopsis:
      raw.overview && raw.overview.trim().length > 0
        ? raw.overview.trim()
        : `Assista ${title} (${originalTitle}) em alta definição com imagens oficiais TMDB e múltiplos servidores de player.`,
    releaseYear,
    rating,
    voteCount,
    ageRating: '14',
    durationLabel,
    genres: mappedGenres.slice(0, 3),
    audioLabel: 'Áudio Original · Legendas PT',
    qualityLabel: isUpcoming ? `Em Breve ${releaseYear} · TMDB` : '4K HDR · TMDB Live',
    director,
    cast,
    posterPath: raw.poster_path || '',
    backdropPath: raw.backdrop_path || raw.poster_path || '',
    isTrending,
    streamUrl,
    artworkTheme: theme,
    seasons
  };
}

/**
 * Pure mapper converting a TMDB season details payload into EpisodeInfo[].
 */
export function mapTmdbSeasonEpisodes(
  seasonData: RawTmdbSeasonResponse,
  fallbackStillPath = ''
): EpisodeInfo[] {
  if (!Array.isArray(seasonData.episodes) || seasonData.episodes.length === 0) {
    return [];
  }
  return seasonData.episodes.map((ep) => ({
    episodeNumber: ep.episode_number,
    title: ep.name || `Episódio ${ep.episode_number}`,
    durationMinutes: typeof ep.runtime === 'number' && ep.runtime > 0 ? ep.runtime : 48,
    synopsis:
      ep.overview && ep.overview.trim().length > 0
        ? ep.overview.trim()
        : `Episódio ${ep.episode_number} sincronizado via TMDB API.`,
    airDate: ep.air_date || '',
    stillPath: ep.still_path || fallbackStillPath
  }));
}

async function tmdbFetch<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${TMDB_BASE_URL}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${DEFAULT_TMDB_READ_TOKEN}`,
      Accept: 'application/json'
    }
  });
  if (!response.ok) {
    throw new Error(`TMDB HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

async function safeTmdbFetch(endpoint: string): Promise<{ results: RawTmdbMedia[]; total_pages?: number; total_results?: number }> {
  try {
    return await tmdbFetch<{ results: RawTmdbMedia[]; total_pages?: number; total_results?: number }>(endpoint);
  } catch {
    return { results: [] };
  }
}

const TMDB_HOME_CACHE_KEY = 'cineflix_tmdb_home_cache_v2';
const TMDB_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

interface CachedTmdbCatalog {
  savedAt: number;
  items: MediaItem[];
}

export function getCachedTmdbHomeCatalog(): {
  items: MediaItem[];
  isFresh: boolean;
} | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(TMDB_HOME_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedTmdbCatalog;
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return null;
    }
    const isFresh = Date.now() - (Number(parsed.savedAt) || 0) < TMDB_CACHE_TTL_MS;
    return { items: parsed.items, isFresh };
  } catch {
    return null;
  }
}

function saveCachedTmdbHomeCatalog(items: MediaItem[]): void {
  try {
    if (typeof localStorage === 'undefined' || items.length === 0) return;
    // Cap cached snapshot to 260 top items so localStorage write stays under 15ms
    const payload: CachedTmdbCatalog = {
      savedAt: Date.now(),
      items: items.slice(0, 260)
    };
    localStorage.setItem(TMDB_HOME_CACHE_KEY, JSON.stringify(payload));
  } catch {}
}

type TmdbRowCategory =
  | 'suggestions'
  | 'family'
  | 'new'
  | 'topPicks'
  | 'anime'
  | 'dorama'
  | 'streaming'
  | 'upcoming';

function mergeRawTmdbLists(
  batches: Array<{
    list: RawTmdbMedia[];
    rowCategory: TmdbRowCategory;
    forcedType?: MediaType;
    isTrending?: boolean;
    forceAnime?: boolean;
    forceUpcoming?: boolean;
    forceDoramaCountry?: 'KR' | 'CN';
    forcedPlatform?: string;
  }>
): MediaItem[] {
  const seenKeys = new Map<string, MediaItem>();
  const combined: MediaItem[] = [];

  for (const batch of batches) {
    const {
      list,
      rowCategory,
      forcedType,
      isTrending = false,
      forceAnime = false,
      forceUpcoming = false,
      forceDoramaCountry,
      forcedPlatform
    } = batch;

    list.forEach((raw, idx) => {
      if (raw.media_type === 'person') return;
      if (!raw.poster_path && !raw.backdrop_path) return;
      if (rowCategory === 'dorama' && (!raw.overview || raw.overview.trim().length < 15)) {
        return;
      }
      const item = mapTmdbResultToMediaItem(raw, forcedType, isTrending);
      item.rowCategory = rowCategory;
      if (forceUpcoming) {
        item.isUpcoming = true;
      }
      if (forceAnime) {
        item.isAnime = true;
        item.streamingPlatform = item.streamingPlatform || 'Crunchyroll';
        if (!item.genres.includes('Animes')) {
          item.genres = ['Animes', ...item.genres.slice(0, 2)];
        }
      }
      if (forceDoramaCountry) {
        item.isDorama = true;
        item.originCountry = item.originCountry || forceDoramaCountry;
        item.streamingPlatform =
          item.streamingPlatform || (forceDoramaCountry === 'CN' ? 'Viki' : 'Netflix');
        if (!item.genres.includes('Doramas')) {
          item.genres = ['Doramas', ...item.genres.slice(0, 2)];
        }
      }
      if (forcedPlatform) {
        item.streamingPlatform = forcedPlatform;
      }
      if (rowCategory === 'new' && idx < 6) {
        item.isTop10 = true;
      }
      if (item.isUpcoming || rowCategory === 'upcoming') {
        item.badgeBottom = `Em Breve ${item.releaseYear}`;
      } else if (rowCategory === 'dorama' && idx < 6) {
        item.badgeBottom =
          item.originCountry === 'CN' ? 'C-Drama em Alta' : 'K-Drama em Alta';
      } else if (rowCategory === 'streaming' && forcedPlatform && idx < 6) {
        item.badgeBottom = forcedPlatform;
      } else if (rowCategory === 'anime' && idx < 4) {
        item.badgeBottom = item.mediaType === 'tv' ? 'Anime em Alta' : 'Filme de Anime';
      } else if (item.mediaType === 'tv' && idx % 3 === 0) {
        item.badgeBottom = 'Nova temporada';
      } else if (rowCategory === 'new' && idx < 8) {
        item.badgeBottom = 'Lançamento';
      }

      const key = `${item.mediaType}-${item.tmdbId}`;
      const existing = seenKeys.get(key);
      if (!existing) {
        seenKeys.set(key, item);
        combined.push(item);
      } else {
        if (isTrending && !existing.isTrending) {
          existing.isTrending = true;
        }
        if (item.isUpcoming && !existing.isUpcoming) {
          existing.isUpcoming = true;
          existing.badgeBottom = `Em Breve ${item.releaseYear}`;
        }
        if (forcedPlatform && !existing.streamingPlatform) {
          existing.streamingPlatform = forcedPlatform;
        }
      }
    });
  }

  return combined;
}

/**
 * Phase 1 fast initial load (8 key TMDB endpoints) so the home screen renders cleanly without saturating mobile connections.
 */
export async function fetchLiveTmdbHomeCatalog(): Promise<MediaItem[]> {
  const [
    trendingRes,
    moviePopularP1,
    movieNowPlayingP1,
    tvPopularP1,
    animeTvP1,
    kdramaP1,
    netflixMoviesP1,
    netflixTvP1
  ] = await Promise.all([
    safeTmdbFetch('/trending/all/week?language=pt-BR'),
    safeTmdbFetch('/movie/popular?language=pt-BR&page=1'),
    safeTmdbFetch('/movie/now_playing?language=pt-BR&page=1'),
    safeTmdbFetch('/tv/popular?language=pt-BR&page=1'),
    safeTmdbFetch('/discover/tv?with_genres=16&with_origin_country=JP&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/tv?with_origin_country=KR&with_genres=18&without_genres=16,10764,10767,10763,10762,99&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/movie?with_watch_providers=8&watch_region=BR&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/tv?with_watch_providers=8&watch_region=BR&without_genres=10764,10767,10763&language=pt-BR&sort_by=popularity.desc&page=1')
  ]);

  const items = mergeRawTmdbLists([
    { list: trendingRes.results || [], rowCategory: 'suggestions', isTrending: true },
    { list: kdramaP1.results || [], rowCategory: 'dorama', forcedType: 'tv', isTrending: true, forceDoramaCountry: 'KR' },
    { list: netflixTvP1.results || [], rowCategory: 'streaming', forcedType: 'tv', isTrending: true, forcedPlatform: 'Netflix' },
    { list: netflixMoviesP1.results || [], rowCategory: 'streaming', forcedType: 'movie', isTrending: true, forcedPlatform: 'Netflix' },
    { list: movieNowPlayingP1.results || [], rowCategory: 'new', forcedType: 'movie', isTrending: true },
    { list: moviePopularP1.results || [], rowCategory: 'topPicks', forcedType: 'movie', isTrending: true },
    { list: tvPopularP1.results || [], rowCategory: 'family', forcedType: 'tv' },
    { list: animeTvP1.results || [], rowCategory: 'anime', forcedType: 'tv', isTrending: true, forceAnime: true, forcedPlatform: 'Crunchyroll' }
  ]);

  saveCachedTmdbHomeCatalog(items);
  return items;
}

/**
 * Phase 2 deferred catalog enrichment (runs in background after first paint).
 */
export async function fetchLiveTmdbExtendedCatalog(): Promise<MediaItem[]> {
  const currentYear = new Date().getFullYear();
  const nextYear = currentYear + 1;
  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    moviePopularP2,
    movieTopRatedP1,
    movieUpcomingP1,
    nextYearMoviesP1,
    upcomingAnimeTvP1,
    upcomingAnimeMoviesP1,
    primeMoviesP1,
    maxMoviesP1,
    disneyMoviesP1,
    animeMovieP1,
    cdramaP1,
    primeTvP1,
    maxTvP1
  ] = await Promise.all([
    safeTmdbFetch('/movie/popular?language=pt-BR&page=2'),
    safeTmdbFetch('/movie/top_rated?language=pt-BR&page=1'),
    safeTmdbFetch('/movie/upcoming?language=pt-BR&region=BR&page=1'),
    safeTmdbFetch(`/discover/movie?language=pt-BR&primary_release_date.gte=${todayIso}&primary_release_date.lte=${nextYear}-12-31&sort_by=popularity.desc&include_adult=false&page=1`),
    safeTmdbFetch(`/discover/tv?with_genres=16&with_origin_country=JP&first_air_date.gte=${currentYear}-01-01&language=pt-BR&sort_by=popularity.desc&page=1`),
    safeTmdbFetch(`/discover/movie?with_genres=16&with_origin_country=JP&primary_release_date.gte=${currentYear}-01-01&language=pt-BR&sort_by=popularity.desc&page=1`),
    safeTmdbFetch('/discover/movie?with_watch_providers=119&watch_region=BR&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/movie?with_watch_providers=1899&watch_region=BR&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/movie?with_watch_providers=337&watch_region=BR&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/movie?with_genres=16&with_origin_country=JP&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/tv?with_origin_country=CN&with_genres=18&without_genres=16,10764,10767,10763,10762,99&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/tv?with_watch_providers=119&watch_region=BR&without_genres=10764,10767,10763&language=pt-BR&sort_by=popularity.desc&page=1'),
    safeTmdbFetch('/discover/tv?with_watch_providers=1899&watch_region=BR&without_genres=10764,10767,10763&language=pt-BR&sort_by=popularity.desc&page=1')
  ]);

  return mergeRawTmdbLists([
    { list: nextYearMoviesP1.results || [], rowCategory: 'upcoming', forcedType: 'movie', forceUpcoming: true },
    { list: movieUpcomingP1.results || [], rowCategory: 'upcoming', forcedType: 'movie', forceUpcoming: true },
    { list: upcomingAnimeTvP1.results || [], rowCategory: 'upcoming', forcedType: 'tv', forceAnime: true, forceUpcoming: true, forcedPlatform: 'Crunchyroll' },
    { list: upcomingAnimeMoviesP1.results || [], rowCategory: 'upcoming', forcedType: 'movie', forceAnime: true, forceUpcoming: true, forcedPlatform: 'Crunchyroll' },
    { list: cdramaP1.results || [], rowCategory: 'dorama', forcedType: 'tv', forceDoramaCountry: 'CN' },
    { list: primeTvP1.results || [], rowCategory: 'streaming', forcedType: 'tv', isTrending: true, forcedPlatform: 'Prime Video' },
    { list: primeMoviesP1.results || [], rowCategory: 'streaming', forcedType: 'movie', isTrending: true, forcedPlatform: 'Prime Video' },
    { list: disneyMoviesP1.results || [], rowCategory: 'streaming', forcedType: 'movie', isTrending: true, forcedPlatform: 'Disney+' },
    { list: maxTvP1.results || [], rowCategory: 'streaming', forcedType: 'tv', isTrending: true, forcedPlatform: 'Max' },
    { list: maxMoviesP1.results || [], rowCategory: 'streaming', forcedType: 'movie', isTrending: true, forcedPlatform: 'Max' },
    { list: moviePopularP2.results || [], rowCategory: 'topPicks', forcedType: 'movie' },
    { list: movieTopRatedP1.results || [], rowCategory: 'topPicks', forcedType: 'movie' },
    { list: animeMovieP1.results || [], rowCategory: 'anime', forcedType: 'movie', forceAnime: true, forcedPlatform: 'Crunchyroll' }
  ]);
}

/**
 * Fetches live TMDB movies, series & animes matching a specific year range (including Next Year & Classic eras).
 */
export async function fetchLiveTmdbByYearFilter(
  yearFilter: YearFilterId,
  focusTab: NavTab = 'all'
): Promise<MediaItem[]> {
  const currentYear = new Date().getFullYear();
  const nextYear = currentYear + 1;

  let movieDateQuery = '';
  let tvDateQuery = '';
  let isUpcomingFilter = false;

  switch (yearFilter) {
    case 'next_year':
      movieDateQuery = `primary_release_date.gte=${nextYear}-01-01&primary_release_date.lte=${nextYear + 1}-12-31`;
      tvDateQuery = `first_air_date.gte=${nextYear}-01-01&first_air_date.lte=${nextYear + 1}-12-31`;
      isUpcomingFilter = true;
      break;
    case 'current_year':
      movieDateQuery = `primary_release_year=${currentYear}`;
      tvDateQuery = `first_air_date_year=${currentYear}`;
      break;
    case 'prev_year':
      movieDateQuery = `primary_release_year=${currentYear - 1}`;
      tvDateQuery = `first_air_date_year=${currentYear - 1}`;
      break;
    case 'two_years_ago':
      movieDateQuery = `primary_release_year=${currentYear - 2}`;
      tvDateQuery = `first_air_date_year=${currentYear - 2}`;
      break;
    case 'decade_2020s':
      movieDateQuery = `primary_release_date.gte=2020-01-01&primary_release_date.lte=${currentYear - 3}-12-31`;
      tvDateQuery = `first_air_date.gte=2020-01-01&first_air_date.lte=${currentYear - 3}-12-31`;
      break;
    case 'decade_2010s':
      movieDateQuery = `primary_release_date.gte=2010-01-01&primary_release_date.lte=2019-12-31`;
      tvDateQuery = `first_air_date.gte=2010-01-01&first_air_date.lte=2019-12-31`;
      break;
    case 'classic':
      movieDateQuery = `primary_release_date.lte=2009-12-31`;
      tvDateQuery = `first_air_date.lte=2009-12-31`;
      break;
    default:
      if (focusTab === 'upcoming') {
        const todayIso = new Date().toISOString().slice(0, 10);
        movieDateQuery = `primary_release_date.gte=${todayIso}&primary_release_date.lte=${nextYear}-12-31`;
        tvDateQuery = `first_air_date.gte=${currentYear}-01-01&first_air_date.lte=${nextYear}-12-31`;
        isUpcomingFilter = true;
      } else {
        return [];
      }
  }

  const [moviesRes, tvRes, animeTvRes, animeMovieRes] = await Promise.all([
    safeTmdbFetch(`/discover/movie?language=pt-BR&sort_by=popularity.desc&include_adult=false&${movieDateQuery}&page=1`),
    safeTmdbFetch(`/discover/tv?language=pt-BR&sort_by=popularity.desc&without_genres=10764,10767,10763&${tvDateQuery}&page=1`),
    safeTmdbFetch(`/discover/tv?with_genres=16&with_origin_country=JP&language=pt-BR&sort_by=popularity.desc&${tvDateQuery}&page=1`),
    safeTmdbFetch(`/discover/movie?with_genres=16&with_origin_country=JP&language=pt-BR&sort_by=popularity.desc&${movieDateQuery}&page=1`)
  ]);

  return mergeRawTmdbLists([
    {
      list: moviesRes.results || [],
      rowCategory: isUpcomingFilter ? 'upcoming' : 'new',
      forcedType: 'movie',
      forceUpcoming: isUpcomingFilter
    },
    {
      list: tvRes.results || [],
      rowCategory: isUpcomingFilter ? 'upcoming' : 'family',
      forcedType: 'tv',
      forceUpcoming: isUpcomingFilter
    },
    {
      list: animeTvRes.results || [],
      rowCategory: isUpcomingFilter ? 'upcoming' : 'anime',
      forcedType: 'tv',
      forceAnime: true,
      forceUpcoming: isUpcomingFilter,
      forcedPlatform: 'Crunchyroll'
    },
    {
      list: animeMovieRes.results || [],
      rowCategory: isUpcomingFilter ? 'upcoming' : 'anime',
      forcedType: 'movie',
      forceAnime: true,
      forceUpcoming: isUpcomingFilter,
      forcedPlatform: 'Crunchyroll'
    }
  ]);
}

/**
 * Fetches an additional page of popular and top-rated TMDB movies on demand so users can browse the full TMDB movie library.
 */
export async function fetchLiveTmdbMoreMovies(page: number): Promise<{
  items: MediaItem[];
  hasMore: boolean;
}> {
  const safePage = Math.max(1, Math.floor(page));
  const [popularRes, topRatedRes, discoverRes] = await Promise.all([
    safeTmdbFetch(`/movie/popular?language=pt-BR&page=${safePage}`),
    safeTmdbFetch(`/movie/top_rated?language=pt-BR&page=${safePage}`),
    safeTmdbFetch(`/discover/movie?language=pt-BR&sort_by=vote_count.desc&include_adult=false&page=${safePage}`)
  ]);

  const seen = new Set<number>();
  const items: MediaItem[] = [];

  for (const raw of [
    ...(popularRes.results || []),
    ...(discoverRes.results || []),
    ...(topRatedRes.results || [])
  ]) {
    if (!raw || typeof raw.id !== 'number' || seen.has(raw.id)) continue;
    if (!raw.poster_path && !raw.backdrop_path) continue;
    seen.add(raw.id);
    const mapped = mapTmdbResultToMediaItem(raw, 'movie', false);
    mapped.rowCategory = 'topPicks';
    items.push(mapped);
  }

  const maxPages = Math.max(
    popularRes.total_pages || 1,
    discoverRes.total_pages || 1
  );

  return {
    items,
    hasMore: safePage < Math.min(500, maxPages)
  };
}


/**
 * Searches TMDB live for movies and TV series matching the query in pt-BR.
 */
export async function searchLiveTmdbCatalog(query: string): Promise<MediaItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const encoded = encodeURIComponent(trimmed);
  const res = await tmdbFetch<{ results: RawTmdbMedia[] }>(
    `/search/multi?query=${encoded}&language=pt-BR&include_adult=false&page=1`
  );

  return (res.results || [])
    .filter(
      (r) =>
        (r.media_type === 'movie' || r.media_type === 'tv') &&
        (r.poster_path || r.backdrop_path)
    )
    .slice(0, 16)
    .map((r) => mapTmdbResultToMediaItem(r, r.media_type as MediaType, false));
}

/**
 * Fetches full details (credits, external_ids, seasons) for a specific Movie or TV series by TMDB ID.
 */
export async function fetchLiveTmdbItemDetails(
  mediaType: MediaType,
  tmdbId: number
): Promise<MediaItem> {
  const raw = await tmdbFetch<RawTmdbMedia>(
    `/${mediaType}/${tmdbId}?language=pt-BR&append_to_response=credits,external_ids`
  );
  return mapTmdbResultToMediaItem(raw, mediaType, true);
}

/**
 * Fetches live episode metadata for a specific TV series season from TMDB.
 */
export async function fetchLiveTmdbSeasonEpisodes(
  tmdbId: number,
  seasonNumber: number,
  fallbackStillPath = ''
): Promise<EpisodeInfo[]> {
  const seasonData = await tmdbFetch<RawTmdbSeasonResponse>(
    `/tv/${tmdbId}/season/${seasonNumber}?language=pt-BR`
  );
  return mapTmdbSeasonEpisodes(seasonData, fallbackStillPath);
}
