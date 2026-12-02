/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const WATCHMODE_API_KEY = 'YGiJtbBtCNwyMFOp8FArOlJbf3vAKLZbtFZSzNwo';
const WATCHMODE_BASE_URL = 'https://api.watchmode.com/v1';

export interface WatchmodeSearchItem {
  resultType: string;
  id: number;
  name: string;
  type: string;
  year?: number | null;
  imdb_id?: string | null;
  tmdb_id?: number | null;
  tmdb_type?: string | null;
}

export interface WatchmodeTitleDetails {
  id: number;
  title: string;
  original_title?: string;
  plot_overview?: string;
  type: string;
  runtime_minutes?: number | null;
  year?: number | null;
  release_date?: string;
  imdb_id?: string | null;
  tmdb_id?: number | null;
  tmdb_type?: string | null;
  genres?: number[];
  genre_names?: string[];
  user_rating?: number | null;
  critic_score?: number | null;
  us_rating?: string | null;
  poster?: string;
  posterLarge?: string;
  backdrop?: string;
  trailer?: string | null;
  trailer_thumbnail?: string | null;
  review_summary?: string | null;
  will_you_like_this?: string | null;
}

export interface WatchmodeSource {
  source_id: number;
  name: string;
  type: 'sub' | 'free' | 'buy' | 'rent' | string;
  region: string;
  format: '4K' | 'HD' | 'SD' | string;
  price?: number | null;
  web_url: string;
  seasons?: number;
  episodes?: number;
}

export interface WatchmodeTitleData {
  watchmodeId: number;
  details: WatchmodeTitleDetails | null;
  sources: WatchmodeSource[];
  youtubeTrailerId: string | null;
}

// In-memory cache to prevent exceeding the quota (2,500 calls)
const cacheByTmdb = new Map<string, WatchmodeTitleData>();

export function extractYoutubeId(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      return parsed.searchParams.get('v');
    }
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.replace('/', '');
    }
  } catch {
    const match = url.match(/(?:youtu\.be\/|watch\?v=)([\w-]{10,12})/);
    return match ? match[1] : null;
  }
  return null;
}

/**
 * Searches Watchmode by TMDB ID and returns the full Watchmode metadata + streaming sources.
 */
export async function fetchWatchmodeDataForTmdb(
  tmdbId: number,
  mediaType: 'movie' | 'tv',
  fallbackTitle?: string
): Promise<WatchmodeTitleData | null> {
  const cacheKey = `${mediaType}_${tmdbId}`;
  if (cacheByTmdb.has(cacheKey)) {
    return cacheByTmdb.get(cacheKey)!;
  }

  try {
    const searchField = mediaType === 'movie' ? 'tmdb_movie_id' : 'tmdb_tv_id';
    const searchRes = await fetch(
      `${WATCHMODE_BASE_URL}/search/?apiKey=${WATCHMODE_API_KEY}&search_field=${searchField}&search_value=${tmdbId}`
    );

    let watchmodeId: number | null = null;

    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (searchData.title_results && searchData.title_results.length > 0) {
        watchmodeId = searchData.title_results[0].id;
      }
    }

    // Fallback: search by title name if ID wasn't found
    if (!watchmodeId && fallbackTitle) {
      const nameRes = await fetch(
        `${WATCHMODE_BASE_URL}/search/?apiKey=${WATCHMODE_API_KEY}&search_field=name&search_value=${encodeURIComponent(
          fallbackTitle
        )}`
      );
      if (nameRes.ok) {
        const nameData = await nameRes.json();
        if (nameData.title_results && nameData.title_results.length > 0) {
          watchmodeId = nameData.title_results[0].id;
        }
      }
    }

    if (!watchmodeId) {
      return null;
    }

    // Fetch details & sources in parallel
    const [detailsRes, sourcesRes] = await Promise.allSettled([
      fetch(`${WATCHMODE_BASE_URL}/title/${watchmodeId}/details/?apiKey=${WATCHMODE_API_KEY}`),
      fetch(`${WATCHMODE_BASE_URL}/title/${watchmodeId}/sources/?apiKey=${WATCHMODE_API_KEY}`)
    ]);

    let details: WatchmodeTitleDetails | null = null;
    if (detailsRes.status === 'fulfilled' && detailsRes.value.ok) {
      details = await detailsRes.value.json();
    }

    let sources: WatchmodeSource[] = [];
    if (sourcesRes.status === 'fulfilled' && sourcesRes.value.ok) {
      const sourcesData = await sourcesRes.value.json();
      if (Array.isArray(sourcesData)) {
        sources = sourcesData;
      }
    }

    const youtubeTrailerId = extractYoutubeId(details?.trailer);

    const result: WatchmodeTitleData = {
      watchmodeId,
      details,
      sources,
      youtubeTrailerId
    };

    cacheByTmdb.set(cacheKey, result);
    return result;
  } catch (err) {
    console.warn(`[Watchmode API] Error fetching for TMDB ID ${tmdbId}:`, err);
    return null;
  }
}
