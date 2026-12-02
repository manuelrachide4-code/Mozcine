/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Check,
  Plus,
  Film,
  Tv,
  SkipForward,
  Star,
  RotateCw,
  Monitor,
  Share2,
  Play,
  Volume2,
  Subtitles
} from 'lucide-react';
import {
  buildPlayerEmbedUrl,
  formatEpisodeCode,
  calculateCompletionPercent,
  calculateMediaRatingSummary,
  getSubtitleLabel,
  isSampleFallbackStreamUrl,
  mapSubtitleToPlayerCode,
  SUBTITLE_OPTIONS,
  type EpisodeInfo,
  type MediaItem,
  type MediaReview,
  type PlayerServerId,
  type SeasonInfo,
  type SubtitleLangId,
  type TmdbImageSize
} from '../utils/catalogLogic';
import { fetchLiveTmdbSeasonEpisodes } from '../services/tmdbApi';
import { buildIframeSandboxPolicy } from '../utils/dnsBlocker';
import type { CineflixUserProfile } from '../services/firebase';
import { ReviewsSection } from './ReviewsSection';

interface CinemaPlayerModalProps {
  item: MediaItem;
  imageQuality: TmdbImageSize;
  isInWatchlist: boolean;
  initialSeason?: number;
  initialEpisode?: number;
  initialServer?: PlayerServerId;
  reviews: MediaReview[];
  currentUser: CineflixUserProfile | null;
  onClose: () => void;
  onToggleWatchlist: (id: string) => void;
  onSubmitReview: (params: {
    stars: number;
    comment: string;
    guestName?: string;
  }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onOpenAuthModal?: () => void;
  onSaveProgress?: (
    itemId: string,
    progressPercent: number,
    season: number,
    episode: number,
    server: PlayerServerId
  ) => void;
}

const VIDRIFT_ORIGIN = 'https://embed.vidrift.net';

const STORAGE_SUB_PREF_KEY = 'cineflix_subtitle_pref_v1';

export const CinemaPlayerModal: React.FC<CinemaPlayerModalProps> = ({
  item,
  isInWatchlist,
  initialSeason = 1,
  initialEpisode = 1,
  initialServer = 'vidrift',
  reviews,
  currentUser,
  onClose,
  onToggleWatchlist,
  onSubmitReview,
  onDeleteReview,
  onOpenAuthModal,
  onSaveProgress
}) => {
  const [selectedSeason, setSelectedSeason] = useState<number>(initialSeason);
  const [selectedEpisode, setSelectedEpisode] = useState<number>(initialEpisode);
  const hasCustomDirectStream =
    Boolean(item.streamUrl) && !isSampleFallbackStreamUrl(item.streamUrl);

  const [streamSource, setStreamSource] = useState<'vidrift' | 'native'>(() =>
    initialServer === 'native' && hasCustomDirectStream ? 'native' : 'vidrift'
  );
  const [subtitleLang, setSubtitleLang] = useState<SubtitleLangId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SUB_PREF_KEY);
      return saved ? mapSubtitleToPlayerCode(saved) : 'pt';
    } catch {
      return 'pt';
    }
  });
  const [cinemaMode, setCinemaMode] = useState<boolean>(false);
  const [autoNext, setAutoNext] = useState<boolean>(true);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [liveEpisodesMap, setLiveEpisodesMap] = useState<
    Record<number, EpisodeInfo[]>
  >({});

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const nativeVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setStreamSource(
      initialServer === 'native' && hasCustomDirectStream ? 'native' : 'vidrift'
    );
  }, [item, initialServer, hasCustomDirectStream]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SUB_PREF_KEY, subtitleLang);
    } catch {}
  }, [subtitleLang]);

  const ratingSummary = useMemo(() => {
    const itemReviews = reviews.filter(
      (r) => r.mediaId === item.id || r.tmdbId === item.tmdbId
    );
    return calculateMediaRatingSummary(itemReviews);
  }, [reviews, item.id, item.tmdbId]);

  const displayedAverage =
    ratingSummary.totalReviews > 0
      ? ratingSummary.averageStars
      : Math.min(5, Math.max(1, Math.round((item.rating / 2) * 10) / 10));

  // Fetch TV episodes if TV show (covers Doramas, Animes & Series)
  useEffect(() => {
    if (item.mediaType !== 'tv') return;
    let cancelled = false;
    fetchLiveTmdbSeasonEpisodes(item.tmdbId, selectedSeason, item.backdropPath)
      .then((eps) => {
        if (!cancelled && eps.length > 0) {
          setLiveEpisodesMap((prev) => ({ ...prev, [selectedSeason]: eps }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [item.mediaType, item.tmdbId, item.backdropPath, selectedSeason]);

  // Ensure TV/Dorama/Anime titles ALWAYS expose Season & Episode controls even before live details hydrate
  const effectiveSeasons: SeasonInfo[] = useMemo(() => {
    if (item.mediaType !== 'tv') return [];
    if (item.seasons && item.seasons.length > 0) {
      return item.seasons;
    }
    return [
      {
        seasonNumber: 1,
        name: 'Temporada 1',
        episodeCount: 8,
        year: item.releaseYear,
        episodes: Array.from({ length: 8 }, (_, idx) => ({
          episodeNumber: idx + 1,
          title: `Episódio ${idx + 1}`,
          durationMinutes: 50,
          synopsis: item.synopsis,
          airDate: String(item.releaseYear),
          stillPath: item.backdropPath || item.posterPath || ''
        }))
      }
    ];
  }, [item]);

  const baseSeasonObj =
    effectiveSeasons.find((s) => s.seasonNumber === selectedSeason) ||
    effectiveSeasons[0];

  const currentSeasonObj = baseSeasonObj
    ? {
        ...baseSeasonObj,
        episodes: liveEpisodesMap[selectedSeason] || baseSeasonObj.episodes
      }
    : undefined;

  const activeEpisodeObj = currentSeasonObj?.episodes.find(
    (ep) => ep.episodeNumber === selectedEpisode
  );

  // Compute next episode for VidRift Up Next protocol & Auto-Next
  const getNextEpisodeCoords = (): { season: number; episode: number } | null => {
    if (item.mediaType !== 'tv' || !currentSeasonObj) return null;
    const currentIndex = currentSeasonObj.episodes.findIndex(
      (ep) => ep.episodeNumber === selectedEpisode
    );
    if (
      currentIndex >= 0 &&
      currentIndex + 1 < currentSeasonObj.episodes.length
    ) {
      return {
        season: selectedSeason,
        episode: currentSeasonObj.episodes[currentIndex + 1].episodeNumber
      };
    }
    const nextSeasonObj = effectiveSeasons.find(
      (s) => s.seasonNumber === selectedSeason + 1
    );
    if (nextSeasonObj && nextSeasonObj.episodes.length > 0) {
      return {
        season: nextSeasonObj.seasonNumber,
        episode: nextSeasonObj.episodes[0].episodeNumber
      };
    }
    return null;
  };

  // Listen to official VidRift postMessage events
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== VIDRIFT_ORIGIN) return;
      if (!event.data || typeof event.data !== 'object') return;

      const { type, ...data } = event.data;

      switch (type) {
        case 'vidrift:exit':
          onClose();
          break;

        case 'vidrift:progress':
          if (
            onSaveProgress &&
            typeof data.currentTime === 'number' &&
            typeof data.duration === 'number' &&
            data.duration > 0
          ) {
            const pct = calculateCompletionPercent(
              data.currentTime,
              data.duration
            );
            onSaveProgress(
              item.id,
              pct,
              typeof data.season === 'number' ? data.season : selectedSeason,
              typeof data.episode === 'number' ? data.episode : selectedEpisode,
              'vidrift'
            );
          }
          break;

        case 'vidrift:episode':
          if (typeof data.season === 'number') setSelectedSeason(data.season);
          if (typeof data.episode === 'number') setSelectedEpisode(data.episode);
          break;

        case 'vidrift:nextup-play': {
          if (!autoNext) break;
          const next = getNextEpisodeCoords();
          if (next) {
            setSelectedSeason(next.season);
            setSelectedEpisode(next.episode);
          }
          break;
        }

        default:
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  });

  const handleIframeLoad = () => {
    if (!iframeRef.current?.contentWindow) return;
    if (item.mediaType === 'tv') {
      const next = getNextEpisodeCoords();
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'vidrift:nextup-info',
          next
        },
        VIDRIFT_ORIGIN
      );
    }
    iframeRef.current.contentWindow.postMessage(
      {
        type: 'vidrift:language',
        subtitle: subtitleLang
      },
      VIDRIFT_ORIGIN
    );
  };

  const handleShareTitle = async () => {
    const shareText = `Assistindo ${item.title}${
      item.mediaType === 'tv'
        ? ` (${formatEpisodeCode(selectedSeason, selectedEpisode)})`
        : ''
    } em 4K no CINEFLIX PRO!`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          `${shareText} — ${window.location.origin}`
        );
      }
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2400);
    }
  };

  const vidriftEmbedUrl = buildPlayerEmbedUrl({
    server: 'vidrift',
    mediaType: item.mediaType,
    tmdbId: item.tmdbId,
    title: item.title,
    season: selectedSeason,
    episode: selectedEpisode,
    subtitleLang,
    nativeStreamUrl: hasCustomDirectStream ? item.streamUrl : ''
  });

  const nativeMp4Url = hasCustomDirectStream ? item.streamUrl : '';
  const nextCoords = getNextEpisodeCoords();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Assistir ${item.title}`}
      className={`fixed inset-0 z-50 overflow-y-auto backdrop-blur-xl flex items-start justify-center p-0 sm:p-4 md:p-6 transition-colors duration-300 ${
        cinemaMode ? 'bg-black' : 'bg-black/95'
      }`}
    >
      <div className="relative w-full max-w-[1220px] min-h-screen sm:min-h-0 bg-[#070709] sm:border border-white/[0.08] sm:rounded-2xl overflow-hidden shadow-[0_30px_90px_rgba(0,0,0,0.95)] my-0 sm:my-4">
        {/* Top Streaming Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.07] bg-black/95">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#E50914]/15 border border-[#E50914]/30 flex items-center justify-center text-[#E50914] shrink-0">
                {item.mediaType === 'tv' ? (
                  <Tv className="w-3.5 h-3.5" />
                ) : (
                  <Film className="w-3.5 h-3.5" />
                )}
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h2 className="text-xs sm:text-base font-bold text-white truncate max-w-[180px] xs:max-w-[230px] sm:max-w-md">
                    {item.title}
                  </h2>
                  {item.mediaType === 'tv' && (
                    <span className="px-2 py-0.5 text-[10px] sm:text-[11px] font-bold bg-[#E50914] text-white rounded tabular-nums">
                      {formatEpisodeCode(selectedSeason, selectedEpisode)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 tabular-nums">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>{displayedAverage.toFixed(1)} / 5</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar player"
              className="sm:hidden w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300 hover:text-white hover:bg-[#E50914] border border-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Season/Episode Selectors + Download + Watchlist + Close */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {item.mediaType === 'tv' && effectiveSeasons.length > 0 && (
              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <select
                  aria-label="Selecionar Temporada"
                  value={selectedSeason}
                  onChange={(e) => {
                    const nextSeason = Number(e.target.value);
                    const firstEp =
                      effectiveSeasons.find((s) => s.seasonNumber === nextSeason)
                        ?.episodes[0]?.episodeNumber || 1;
                    setSelectedSeason(nextSeason);
                    setSelectedEpisode(firstEp);
                  }}
                  className="flex-1 sm:flex-initial min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/10 rounded-lg focus:outline-none focus:border-[#E50914] cursor-pointer"
                >
                  {effectiveSeasons.map((season) => (
                    <option
                      key={season.seasonNumber}
                      value={season.seasonNumber}
                      className="bg-zinc-950 text-white"
                    >
                      Temporada {season.seasonNumber}
                    </option>
                  ))}
                </select>

                {currentSeasonObj && currentSeasonObj.episodes.length > 0 && (
                  <select
                    aria-label="Selecionar Episódio"
                    value={selectedEpisode}
                    onChange={(e) => setSelectedEpisode(Number(e.target.value))}
                    className="flex-1 sm:flex-initial min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/10 rounded-lg focus:outline-none focus:border-[#E50914] cursor-pointer sm:max-w-[175px] truncate"
                  >
                    {currentSeasonObj.episodes.map((ep) => (
                      <option
                        key={ep.episodeNumber}
                        value={ep.episodeNumber}
                        className="bg-zinc-950 text-white"
                      >
                        Ep {ep.episodeNumber} — {ep.title}
                      </option>
                    ))}
                  </select>
                )}

                {nextCoords && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSeason(nextCoords.season);
                      setSelectedEpisode(nextCoords.episode);
                    }}
                    title="Próximo Episódio"
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 text-xs font-semibold text-white bg-white/[0.06] hover:bg-[#E50914] border border-white/10 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <span className="hidden md:inline">Próximo</span>
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => onToggleWatchlist(item.id)}
              className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-zinc-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {isInWatchlist ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Na Lista</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Minha Lista</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar player"
              className="hidden sm:inline-flex w-8 h-8 items-center justify-center rounded-lg bg-white/[0.05] text-zinc-400 hover:text-white hover:bg-[#E50914] border border-white/10 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Streaming Control Strip: Source + Dublagem + Legendas + Cinema Focus */}
        <div className="px-3 sm:px-5 py-2.5 bg-[#0b0b0f] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setStreamSource('vidrift')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                streamSource === 'vidrift'
                  ? 'bg-[#E50914] border-[#E50914] text-white'
                  : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              Stream 4K
            </button>

            {hasCustomDirectStream && (
              <button
                type="button"
                onClick={() => setStreamSource('native')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                  streamSource === 'native'
                    ? 'bg-emerald-500 border-emerald-500 text-black'
                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                }`}
              >
                Player Direto HD
              </button>
            )}

            {/* Transparent Audio Info + Real Subtitle Language Selector */}
            <span className="inline-flex items-center gap-1.5 bg-white/[0.04] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-300">
              <Volume2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>Áudio Original</span>
            </span>

            <div className="inline-flex items-center gap-1.5 bg-white/[0.04] border border-white/10 rounded-lg px-2 py-1">
              <Subtitles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <select
                aria-label="Escolher Legenda"
                value={subtitleLang}
                onChange={(e) => setSubtitleLang(e.target.value as SubtitleLangId)}
                className="bg-transparent text-[11px] font-semibold text-white focus:outline-none cursor-pointer"
              >
                {SUBTITLE_OPTIONS.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-zinc-950 text-white"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {item.mediaType === 'tv' && (
              <button
                type="button"
                onClick={() => setAutoNext((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                  autoNext
                    ? 'bg-white/10 border-white/25 text-white'
                    : 'bg-transparent border-white/10 text-zinc-400 hover:text-white'
                }`}
              >
                Auto-Próximo: {autoNext ? 'ON' : 'OFF'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setCinemaMode((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 transition-all cursor-pointer ${
                cinemaMode
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              <Monitor className="w-3 h-3" />
              <span>Modo Cinema</span>
            </button>

            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title="Recarregar stream"
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white inline-flex items-center gap-1 transition-all cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span>Recarregar</span>
            </button>

            <button
              type="button"
              onClick={handleShareTitle}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white inline-flex items-center gap-1 transition-all cursor-pointer"
            >
              <Share2 className="w-3 h-3" />
              <span>{copiedShare ? 'Link copiado!' : 'Compartilhar'}</span>
            </button>
          </div>
        </div>

        {/* Full-Width 16:9 Cinema Stage */}
        <div className="relative aspect-video w-full bg-black overflow-hidden">
          {streamSource === 'native' ? (
            <video
              ref={nativeVideoRef}
              key={`${nativeMp4Url}-${reloadKey}-${selectedSeason}-${selectedEpisode}`}
              src={nativeMp4Url}
              controls
              autoPlay
              playsInline
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (onSaveProgress && v.duration > 0) {
                  const pct = calculateCompletionPercent(v.currentTime, v.duration);
                  if (pct > 0 && pct % 10 === 0) {
                    onSaveProgress(
                      item.id,
                      pct,
                      selectedSeason,
                      selectedEpisode,
                      'native'
                    );
                  }
                }
              }}
              onEnded={() => {
                if (autoNext && nextCoords) {
                  setSelectedSeason(nextCoords.season);
                  setSelectedEpisode(nextCoords.episode);
                }
              }}
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <iframe
              ref={iframeRef}
              key={`${vidriftEmbedUrl}-${reloadKey}`}
              src={vidriftEmbedUrl}
              sandbox={buildIframeSandboxPolicy(true)}
              onLoad={handleIframeLoad}
              title={item.title}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                border: 0
              }}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            />
          )}
        </div>

        {/* Rich Horizontal Episode Strip for TV Shows, Doramas & Animes */}
        {item.mediaType === 'tv' &&
          currentSeasonObj &&
          currentSeasonObj.episodes.length > 0 && (
            <div className="px-3 sm:px-5 py-3.5 bg-[#09090c] border-t border-white/[0.06] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">
                  Episódios · {currentSeasonObj.name} ({currentSeasonObj.episodes.length})
                </span>
                {activeEpisodeObj && (
                  <span className="text-[11px] text-zinc-400 truncate max-w-[60%]">
                    Reproduzindo: {activeEpisodeObj.title} ({activeEpisodeObj.durationMinutes} min)
                  </span>
                )}
              </div>

              <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {currentSeasonObj.episodes.map((ep) => {
                  const active = ep.episodeNumber === selectedEpisode;
                  return (
                    <button
                      key={ep.episodeNumber}
                      type="button"
                      onClick={() => setSelectedEpisode(ep.episodeNumber)}
                      className={`min-w-[175px] max-w-[210px] p-2.5 rounded-xl text-left transition-all cursor-pointer shrink-0 border flex flex-col justify-between gap-1.5 ${
                        active
                          ? 'bg-[#E50914]/20 border-[#E50914] text-white shadow-[0_0_16px_rgba(229,9,20,0.3)]'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                        <span className={active ? 'text-[#E50914]' : 'text-zinc-400'}>
                          EPISÓDIO {ep.episodeNumber}
                        </span>
                        <span className="text-zinc-400 tabular-nums">
                          {ep.durationMinutes}m
                        </span>
                      </div>
                      <p className="text-xs font-bold line-clamp-1 flex items-center gap-1.5">
                        {active && <Play className="w-3 h-3 fill-[#E50914] text-[#E50914] shrink-0" />}
                        <span className="truncate">{ep.title}</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        {/* Concise Streaming Metadata Strip (Always hidden in Cinema Mode focus) */}
        {!cinemaMode && (
          <div className="px-3 sm:px-5 py-3.5 bg-[#08080b] border-t border-white/[0.06] space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-zinc-300">
              {item.streamingPlatform && (
                <>
                  <span className="font-bold text-rose-400">
                    Plataforma: {item.streamingPlatform}
                  </span>
                  <span className="text-zinc-600">·</span>
                </>
              )}
              <span className="text-white font-semibold">
                Áudio Original (Multi-Áudio no menu do player)
              </span>
              <span className="text-zinc-600">·</span>
              <span className="text-amber-300 font-semibold">
                {getSubtitleLabel(subtitleLang)}
              </span>
              <span className="text-zinc-600">·</span>
              <span>Direção: {item.director}</span>
              {item.cast.length > 0 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span className="text-zinc-400 truncate max-w-full">
                    Elenco: {item.cast.slice(0, 3).map((c) => c.name).join(', ')}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
              {item.synopsis}
            </p>
            <p className="text-[11px] text-zinc-500">
              Os streams exibem áudio original (e faixas extras quando disponíveis no ícone de legendas/áudio dentro do player) com legenda em português selecionada acima.
            </p>
          </div>
        )}

        {/* Integrated 1-5 Star Ratings & Recent Comments System */}
        <ReviewsSection
          item={item}
          reviews={reviews}
          currentUser={currentUser}
          onSubmitReview={onSubmitReview}
          onDeleteReview={onDeleteReview}
          onOpenAuthModal={onOpenAuthModal}
        />
      </div>
    </div>
  );
};
