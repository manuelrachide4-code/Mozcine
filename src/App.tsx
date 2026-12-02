import React, {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import {
  Play,
  Plus,
  Check,
  Search,
  Home,
  ChevronRight,
  ChevronLeft,
  X,
  Star,
  Film,
  Tv,
  User as UserIcon,
  Flame,
  CalendarClock,
  MessageCircle,
  ShieldAlert,
  MessageSquare,
  Sparkles,
  LayoutGrid,
  Heart,
  ArrowUpDown,
  Radio,
  Trophy,
  Crown,
  ThumbsUp,
  Mic,
  MicOff
} from 'lucide-react';
import {
  INITIAL_TMDB_CATALOG,
  GENRE_CATEGORIES
} from './data/tmdbCatalog';
import {
  calculateMediaRatingSummary,
  filterMediaCatalog,
  getAvatarGradient,
  getYearFilterOptions,
  isAnimeMediaItem,
  isDoramaMediaItem,
  STREAMING_PLATFORMS,
  type MediaItem,
  type MediaReview,
  type NavTab,
  type PlayerServerId,
  type StreamingPlatformId,
  type TmdbImageSize,
  type YearFilterId
} from './utils/catalogLogic';
import {
  fetchLiveTmdbByYearFilter,
  fetchLiveTmdbExtendedCatalog,
  fetchLiveTmdbHomeCatalog,
  fetchLiveTmdbItemDetails,
  fetchLiveTmdbMoreMovies,
  getCachedTmdbHomeCatalog,
  searchLiveTmdbCatalog
} from './services/tmdbApi';
import {
  checkGoogleRedirectResult,
  deleteMediaReview,
  fetchOrCreateFirestoreProfile,
  getSavedPlanRequests,
  getSavedPlatformSettings,
  getSavedReviews,
  getSavedUserSession,
  isAdminEmail,
  logoutAccount,
  OFFICIAL_SUPPORT_PHONE,
  submitMediaReview,
  subscribeToAllReviews,
  subscribeToAuthChanges,
  subscribeToPlanRequests,
  subscribeToPlatformSettings,
  syncProfileToFirestore,
  type CineflixUserProfile,
  type PlatformSettings,
  type SubscriptionPlanRequest
} from './services/firebase';
import { TopBar } from './components/TopBar';
import { TmdbArtwork } from './components/TmdbArtwork';
import { OfflineStatusBanner } from './components/PWAInstallButton';
import {
  AdminModal,
  BannedUserScreen,
  formatSupportWhatsAppUrl,
  MaintenanceScreen,
  PlatformAdsBanner
} from './components/AdminModal';
import {
  SUPPORT_WHATSAPP_DISPLAY,
  type SubscriptionPlanId
} from './utils/plansLogic';
import { isAdOrTrackerDomain } from './utils/dnsBlocker';
import {
  cleanVoiceSearchTranscript,
  formatSpeechErrorMessage,
  getSpeechRecognitionConstructor,
  type SpeechRecognitionInstance
} from './utils/speechSearch';

const FootballHub = lazy(() =>
  import('./components/FootballHub').then((m) => ({ default: m.FootballHub }))
);
const CinemaPlayerModal = lazy(() =>
  import('./components/CinemaPlayerModal').then((m) => ({
    default: m.CinemaPlayerModal
  }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const ReviewsModal = lazy(() =>
  import('./components/ReviewsSection').then((m) => ({
    default: m.ReviewsModal
  }))
);
const PlansSection = lazy(() =>
  import('./components/PlansSection').then((m) => ({
    default: m.PlansSection
  }))
);
const PlanCheckoutModal = lazy(() =>
  import('./components/PlansSection').then((m) => ({
    default: m.PlanCheckoutModal
  }))
);

interface WatchHistoryEntry {
  itemId: string;
  progressPercent: number;
  season: number;
  episode: number;
  server: PlayerServerId;
  updatedAt: number;
}

const STORAGE_WATCHLIST_KEY = 'lumiere_watchlist_v2';
const STORAGE_HISTORY_KEY = 'lumiere_watch_history_v2';

interface PosterCardProps {
  item: MediaItem;
  imageQuality: TmdbImageSize;
  progressPercent?: number;
  starAverage?: number;
  reviewCount?: number;
  onPlay: (item: MediaItem) => void;
  onOpenReviews: (item: MediaItem) => void;
}

const PosterCard: React.FC<PosterCardProps> = memo(
  ({
    item,
    imageQuality,
    progressPercent,
    starAverage,
    reviewCount = 0,
    onPlay,
    onOpenReviews
  }) => {
    const displayFiveStar =
      typeof starAverage === 'number' && starAverage > 0
        ? starAverage
        : Math.min(5, Math.max(1, Math.round((item.rating / 2) * 10) / 10));

    return (
      <div className="poster-card-optimize group relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#10121C] border border-white/[0.08] hover:border-[#FF2E4D]/70 hover:shadow-[0_14px_34px_rgba(229,9,20,0.3)] transition-transform duration-200 hover:scale-[1.025] shrink-0">
        {/* Main Clickable Poster Area */}
        <button
          type="button"
          onClick={() => onPlay(item)}
          aria-label={`Assistir ${item.title}`}
          className="w-full h-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E50914] block"
        >
          <TmdbArtwork
            path={item.posterPath}
            alt={item.title}
            size={imageQuality}
            aspect="poster"
            theme={item.artworkTheme}
            title={item.title}
            subtitle={`${item.releaseYear}`}
            className="w-full h-full transition-transform duration-300 group-hover:scale-105"
          />

          {/* Top-Left Minimal Format Tag (only on select items or upcoming) */}
          {item.badgeBottom && (item.posterPath || item.isUpcoming) && (
            <div className="absolute top-2 left-2 z-20 pointer-events-none">
              <span
                className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded shadow-md whitespace-nowrap uppercase tracking-wider border ${
                  item.isUpcoming
                    ? 'bg-amber-400 text-black border-amber-200'
                    : 'bg-[#07080D]/90 text-zinc-100 border-white/15'
                }`}
              >
                {item.badgeBottom}
              </span>
            </div>
          )}

          {/* Top-Right TOP 10 Ribbon or Clean Star Rating */}
          {item.isTop10 ? (
            <div
              aria-hidden="true"
              className="absolute top-0 right-2 z-20 bg-gradient-to-b from-[#E50914] to-[#FF2E4D] text-white font-extrabold text-[9px] leading-[1.05] px-1.5 py-1 rounded-b-md shadow-lg flex flex-col items-center justify-center uppercase tracking-tighter"
            >
              <span className="text-[8px] opacity-90">TOP</span>
              <span className="text-[11px] font-black">10</span>
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="absolute top-2 right-2 z-20 flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#07080D]/90 border border-white/10 text-amber-300 text-[10px] font-bold"
            >
              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
              <span className="tabular-nums">{displayFiveStar.toFixed(1)}</span>
              {reviewCount > 0 && (
                <span className="text-[9px] text-zinc-400 tabular-nums">
                  ({reviewCount})
                </span>
              )}
            </div>
          )}

          {/* Center Play Button on Hover */}
          <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#07080D]/95 via-[#07080D]/30 to-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#E50914] to-[#FF2E4D] text-white flex items-center justify-center shadow-[0_0_25px_rgba(229,9,20,0.75)] group-hover:scale-110 transition-transform duration-200">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </span>
          </div>

          {/* Watch Progress Bar if in Continue Watching */}
          {typeof progressPercent === 'number' && progressPercent > 0 && (
            <div className="absolute inset-x-0 bottom-0 z-30 h-1 bg-zinc-800">
              <div
                className="h-full bg-gradient-to-r from-[#E50914] to-red-400"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
        </button>

        {/* Clean Bottom Metadata + Subtle Hover Reviews Trigger */}
        <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black via-black/90 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 z-30 flex items-end justify-between gap-2">
          <div className="min-w-0 flex-1 pointer-events-none">
            <p className="text-[11px] sm:text-xs font-bold text-white truncate drop-shadow">
              {item.title}
            </p>
            <div className="flex items-center gap-1.5 text-[10px] text-zinc-300 mt-0.5 tabular-nums">
              <span className="text-amber-400 font-bold inline-flex items-center gap-0.5">
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                {displayFiveStar.toFixed(1)}
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300 font-medium">{item.releaseYear}</span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-400 truncate">
                {item.mediaType === 'tv' ? 'Série' : 'Filme'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenReviews(item);
              }}
              title={`Avaliações e Comentários de ${item.title}`}
              aria-label={`Avaliações e Comentários de ${item.title}`}
              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-amber-400 text-zinc-200 hover:text-black border border-white/15 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);

interface PosterCarouselRowProps {
  title: string;
  showThumbsUp?: boolean;
  items: MediaItem[];
  imageQuality: TmdbImageSize;
  progressMap?: Record<string, number>;
  reviewStatsMap: Record<string, { avg: number; count: number }>;
  viewAllLabel?: string;
  onViewAll?: () => void;
  onPlay: (item: MediaItem) => void;
  onOpenReviews: (item: MediaItem) => void;
}

const PosterCarouselRow: React.FC<PosterCarouselRowProps> = memo(
  ({
    title,
    showThumbsUp = false,
    items,
    imageQuality,
    progressMap,
    reviewStatsMap,
    viewAllLabel = 'Ver Todos',
    onViewAll,
    onPlay,
    onOpenReviews
  }) => {
    const rowRef = useRef<HTMLDivElement | null>(null);

    if (items.length === 0) return null;

    const scrollRow = (dir: 'left' | 'right') => {
      if (!rowRef.current) return;
      const offset = dir === 'left' ? -640 : 640;
      rowRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    };

    return (
      <section aria-label={title} className="space-y-3 sm:space-y-3.5 relative group/row">
        <div className="flex items-center justify-between px-3 sm:px-6 lg:px-8 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-1 h-5 bg-gradient-to-b from-[#E50914] to-[#FF2E4D] rounded-full shadow-[0_0_10px_#E50914] shrink-0" />
            <h2 className="text-sm sm:text-lg md:text-xl font-bold text-white tracking-tight flex items-center gap-2 truncate">
              {showThumbsUp && (
                <ThumbsUp className="w-4 h-4 sm:w-5 sm:h-5 text-[#E50914] fill-[#E50914] shrink-0" />
              )}
              <span className="truncate">{title}</span>
            </h2>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-[#E50914] text-zinc-300 hover:text-white border border-white/[0.08] hover:border-red-500/40 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{viewAllLabel}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollRow('left')}
                aria-label={`Rolar ${title} para a esquerda`}
                className="w-8 h-8 rounded-full bg-white/[0.04] hover:bg-[#E50914] text-zinc-300 hover:text-white flex items-center justify-center border border-white/[0.08] transition-all duration-200 cursor-pointer shadow-md"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRow('right')}
                aria-label={`Rolar ${title} para a direita`}
                className="w-8 h-8 rounded-full bg-white/[0.04] hover:bg-[#E50914] text-zinc-300 hover:text-white flex items-center justify-center border border-white/[0.08] transition-all duration-200 cursor-pointer shadow-md"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={rowRef}
          className="grid grid-flow-col auto-cols-[44%] sm:auto-cols-[30%] md:auto-cols-[23%] lg:auto-cols-[18.2%] xl:auto-cols-[15.2%] gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory px-3 sm:px-6 lg:px-8 pb-1"
        >
          {items.map((item) => {
            const stat =
              reviewStatsMap[item.id] ||
              reviewStatsMap[`tmdb-${item.tmdbId}`];
            return (
              <PosterCard
                key={item.id}
                item={item}
                imageQuality={imageQuality}
                progressPercent={progressMap?.[item.id]}
                starAverage={stat?.avg}
                reviewCount={stat?.count}
                onPlay={onPlay}
                onOpenReviews={onOpenReviews}
              />
            );
          })}
        </div>
      </section>
    );
  }
);

export default function App() {
  const [liveTmdbItems, setLiveTmdbItems] = useState<MediaItem[]>(
    () => getCachedTmdbHomeCatalog()?.items || []
  );
  const [liveSearchItems, setLiveSearchItems] = useState<MediaItem[]>([]);
  const [isSearchingTmdb, setIsSearchingTmdb] = useState<boolean>(false);
  const [tmdbMoviePage, setTmdbMoviePage] = useState<number>(5);
  const [isLoadingMoreMovies, setIsLoadingMoreMovies] = useState<boolean>(false);
  const [hasMoreTmdbMovies, setHasMoreTmdbMovies] = useState<boolean>(true);
  const [showSearchBar, setShowSearchBar] = useState<boolean>(false);
  const [isListeningVoice, setIsListeningVoice] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [spotlightIndex, setSpotlightIndex] = useState<number>(0);
  const [visibleGridCount, setVisibleGridCount] = useState<number>(24);

  const [currentUser, setCurrentUser] = useState<CineflixUserProfile | null>(
    () => getSavedUserSession()
  );
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    () => getSavedPlatformSettings()
  );
  const [reviews, setReviews] = useState<MediaReview[]>(() =>
    getSavedReviews()
  );
  const [planRequests, setPlanRequests] = useState<SubscriptionPlanRequest[]>(
    () => getSavedPlanRequests()
  );
  const [checkoutPlanId, setCheckoutPlanId] =
    useState<SubscriptionPlanId | null>(null);

  const [authModalMode, setAuthModalMode] = useState<
    'login' | 'register' | 'profile' | null
  >(null);
  const [activeReviewModalItem, setActiveReviewModalItem] =
    useState<MediaItem | null>(null);
  const [selectedYearFilter, setSelectedYearFilter] =
    useState<YearFilterId>('all');
  const [isLoadingYearCatalog, setIsLoadingYearCatalog] =
    useState<boolean>(false);

  // Silently block third-party ad popups while preserving Google / Firebase Auth & WhatsApp windows
  useEffect(() => {
    const originalOpen = window.open;
    const guardedOpen: typeof window.open = (url, target, features) => {
      const urlStr = typeof url === 'string' ? url : url ? String(url) : '';
      if (urlStr && isAdOrTrackerDomain(urlStr)) {
        return null;
      }

      const isBlankPopup = urlStr === '' || urlStr === 'about:blank';
      let isTrustedExternal = false;
      if (!isBlankPopup) {
        try {
          const parsed = new URL(urlStr, window.location.origin);
          const host = parsed.hostname.toLowerCase();
          isTrustedExternal =
            parsed.origin === window.location.origin ||
            host === 'wa.me' ||
            host === 'accounts.google.com' ||
            host === 'apis.google.com' ||
            host.endsWith('.google.com') ||
            host.endsWith('.firebaseapp.com') ||
            host.endsWith('.web.app');
        } catch {
          isTrustedExternal =
            urlStr.startsWith('/') ||
            urlStr.startsWith('blob:') ||
            urlStr.startsWith('https://wa.me/');
        }
      }

      if (!isBlankPopup && !isTrustedExternal) {
        return null;
      }
      return originalOpen.call(window, url, target, features);
    };

    window.open = guardedOpen;
    return () => {
      window.open = originalOpen;
    };
  }, []);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const speechRecognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const catalog = useMemo(() => {
    const initialByKey = new Map<string, MediaItem>();
    for (const item of INITIAL_TMDB_CATALOG) {
      initialByKey.set(`${item.mediaType}-${item.tmdbId}`, item);
    }

    const mapByKey = new Map<string, MediaItem>();
    const mergeWithCurated = (liveItem: MediaItem): MediaItem => {
      const key = `${liveItem.mediaType}-${liveItem.tmdbId}`;
      const curated = initialByKey.get(key);
      if (!curated) return liveItem;
      return {
        ...curated,
        ...liveItem,
        posterPath: liveItem.posterPath || curated.posterPath,
        backdropPath: liveItem.backdropPath || curated.backdropPath,
        isDorama: Boolean(curated.isDorama || liveItem.isDorama),
        isAnime: Boolean(curated.isAnime || liveItem.isAnime),
        originCountry: liveItem.originCountry || curated.originCountry,
        streamingPlatform: liveItem.streamingPlatform || curated.streamingPlatform,
        streamUrl: curated.streamUrl || liveItem.streamUrl,
        genres: Array.from(new Set([...(curated.genres || []), ...(liveItem.genres || [])]))
      };
    };

    for (const item of liveSearchItems) {
      const key = `${item.mediaType}-${item.tmdbId}`;
      if (!mapByKey.has(key)) {
        mapByKey.set(key, mergeWithCurated(item));
      }
    }
    for (const item of liveTmdbItems) {
      const key = `${item.mediaType}-${item.tmdbId}`;
      if (!mapByKey.has(key)) {
        mapByKey.set(key, mergeWithCurated(item));
      }
    }
    for (const item of INITIAL_TMDB_CATALOG) {
      const key = `${item.mediaType}-${item.tmdbId}`;
      if (!mapByKey.has(key)) {
        mapByKey.set(key, item);
      }
    }
    return Array.from(mapByKey.values());
  }, [liveTmdbItems, liveSearchItems]);

  const [activeTab, setActiveTab] = useState<NavTab>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('Todos');
  const [selectedStreamingPlatform, setSelectedStreamingPlatform] =
    useState<StreamingPlatformId>('Todos');
  const [sortBy, setSortBy] = useState<'rating' | 'year' | 'title'>('rating');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [imageQuality] = useState<TmdbImageSize>('w342');

  const [watchlistIds, setWatchlistIds] = useState<string[]>(() => {
    const savedUser = getSavedUserSession();
    if (savedUser && savedUser.watchlistIds.length > 0) {
      return savedUser.watchlistIds;
    }
    try {
      const saved = localStorage.getItem(STORAGE_WATCHLIST_KEY);
      return saved ? JSON.parse(saved) : ['tv-195670', 'tv-100757', 'tv-100088'];
    } catch {
      return ['tv-195670', 'tv-100757', 'tv-100088'];
    }
  });

  const [watchHistory, setWatchHistory] = useState<WatchHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HISTORY_KEY);
      return saved
        ? JSON.parse(saved)
        : [
            {
              itemId: 'tv-100088',
              progressPercent: 64,
              season: 1,
              episode: 2,
              server: 'vidrift',
              updatedAt: Date.now() - 3600000
            }
          ];
    } catch {
      return [];
    }
  });

  // Subscribe to global Platform Settings (Maintenance Mode, Ads, Banned Users, Support Phone)
  useEffect(() => {
    const unsubscribe = subscribeToPlatformSettings((nextSettings) => {
      setPlatformSettings(nextSettings);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to all community 1-5 star reviews & comments
  useEffect(() => {
    const unsubscribe = subscribeToAllReviews((nextReviews) => {
      setReviews(nextReviews);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to VIP subscription requests (user's own or all for Admin)
  useEffect(() => {
    const unsubscribe = subscribeToPlanRequests(currentUser, (nextRequests) => {
      setPlanRequests(nextRequests);
    });
    return () => unsubscribe();
  }, [currentUser?.uid, currentUser?.email]);

  // Listen to Firebase Auth state changes, handle Google Redirect completions, and sync profile
  useEffect(() => {
    checkGoogleRedirectResult(watchlistIds)
      .then((redirectProfile) => {
        if (redirectProfile) {
          setCurrentUser(redirectProfile);
          if (
            redirectProfile.watchlistIds &&
            redirectProfile.watchlistIds.length > 0
          ) {
            setWatchlistIds(redirectProfile.watchlistIds);
          }
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeToAuthChanges((firebaseUser) => {
      if (firebaseUser) {
        fetchOrCreateFirestoreProfile(firebaseUser)
          .then((profile) => {
            setCurrentUser(profile);
            if (profile.watchlistIds && profile.watchlistIds.length > 0) {
              setWatchlistIds(profile.watchlistIds);
            }
          })
          .catch(() => {});
      }
    });
    return () => unsubscribe();
  }, []);

  // Load Live TMDB Catalog in 2 fast phases (cached first -> Phase 1 -> deferred Phase 2)
  useEffect(() => {
    let cancelled = false;
    let phase2Timer: number | undefined;

    const mergeIntoLiveItems = (incoming: MediaItem[]) => {
      if (cancelled || incoming.length === 0) return;
      setLiveTmdbItems((prev) => {
        if (prev.length === 0) return incoming;
        const seen = new Set(prev.map((p) => `${p.mediaType}-${p.tmdbId}`));
        const additions = incoming.filter(
          (i) => !seen.has(`${i.mediaType}-${i.tmdbId}`)
        );
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    };

    fetchLiveTmdbHomeCatalog()
      .then((items) => {
        if (!cancelled && items.length > 0) {
          setLiveTmdbItems(items);
        }
      })
      .catch(() => {});

    phase2Timer = window.setTimeout(() => {
      if (cancelled) return;
      fetchLiveTmdbExtendedCatalog()
        .then(mergeIntoLiveItems)
        .catch(() => {});
    }, 1200);

    return () => {
      cancelled = true;
      if (phase2Timer) window.clearTimeout(phase2Timer);
    };
  }, []);

  // Live TMDB Multi-Search when typing in the search bar
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setLiveSearchItems([]);
      setIsSearchingTmdb(false);
      return;
    }

    let cancelled = false;
    setIsSearchingTmdb(true);
    const timer = window.setTimeout(() => {
      searchLiveTmdbCatalog(trimmed)
        .then((results) => {
          if (!cancelled) {
            setLiveSearchItems(results);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) {
            setIsSearchingTmdb(false);
          }
        });
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  // Fetch live TMDB titles (movies, series, animes) when user selects a specific year range or Em Breve tab
  useEffect(() => {
    if (selectedYearFilter === 'all' && activeTab !== 'upcoming') {
      setIsLoadingYearCatalog(false);
      return;
    }

    let cancelled = false;
    setIsLoadingYearCatalog(true);

    fetchLiveTmdbByYearFilter(selectedYearFilter, activeTab)
      .then((incoming) => {
        if (cancelled || incoming.length === 0) return;
        setLiveTmdbItems((prev) => {
          const seen = new Set(prev.map((p) => `${p.mediaType}-${p.tmdbId}`));
          const additions = incoming.filter(
            (i) => !seen.has(`${i.mediaType}-${i.tmdbId}`)
          );
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setIsLoadingYearCatalog(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedYearFilter, activeTab]);

  const [activePlayerState, setActivePlayerState] = useState<{
    item: MediaItem;
    season: number;
    episode: number;
    server: PlayerServerId;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WATCHLIST_KEY, JSON.stringify(watchlistIds));
    } catch {}
  }, [watchlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(watchHistory));
    } catch {}
  }, [watchHistory]);

  // Map review averages & counts by mediaId and tmdbId for instant lookup on cards
  const reviewStatsMap = useMemo(() => {
    const grouped = new Map<string, MediaReview[]>();
    for (const r of reviews) {
      const listById = grouped.get(r.mediaId) || [];
      listById.push(r);
      grouped.set(r.mediaId, listById);

      const tmdbKey = `tmdb-${r.tmdbId}`;
      const listByTmdb = grouped.get(tmdbKey) || [];
      listByTmdb.push(r);
      grouped.set(tmdbKey, listByTmdb);
    }

    const stats: Record<string, { avg: number; count: number }> = {};
    grouped.forEach((list, key) => {
      const summary = calculateMediaRatingSummary(list);
      stats[key] = {
        avg: summary.averageStars,
        count: summary.totalReviews
      };
    });
    return stats;
  }, [reviews]);

  const yearFilterOptions = useMemo(() => getYearFilterOptions(), []);

  const filteredItems = useMemo(() => {
    return filterMediaCatalog(catalog, {
      tab: activeTab,
      genre: selectedGenre,
      query: searchQuery,
      watchlistIds,
      streamingPlatform: selectedStreamingPlatform,
      yearFilter: selectedYearFilter,
      sortBy
    });
  }, [
    catalog,
    activeTab,
    selectedGenre,
    searchQuery,
    watchlistIds,
    selectedStreamingPlatform,
    selectedYearFilter,
    sortBy
  ]);

  // Top 5 Spotlight Items for the Home Hero Banner
  const spotlightCandidates = useMemo(() => {
    const rich = filteredItems.filter(
      (item) =>
        Boolean(item.backdropPath) &&
        !item.synopsis.startsWith('Assista ')
    );
    const withBackdrop = filteredItems.filter((item) => Boolean(item.backdropPath));
    const pool =
      rich.length > 0
        ? rich
        : withBackdrop.length > 0
        ? withBackdrop
        : filteredItems;
    return pool.slice(0, 5);
  }, [filteredItems]);

  const activeSpotlightItem =
    spotlightCandidates[spotlightIndex % Math.max(1, spotlightCandidates.length)] ||
    catalog[0];

  const activeSpotlightReviewStat = useMemo(() => {
    if (!activeSpotlightItem) return { avg: 4.8, count: 0 };
    const stat =
      reviewStatsMap[activeSpotlightItem.id] ||
      reviewStatsMap[`tmdb-${activeSpotlightItem.tmdbId}`];
    if (stat && stat.count > 0) return stat;
    return {
      avg: Math.min(
        5,
        Math.max(1, Math.round((activeSpotlightItem.rating / 2) * 10) / 10)
      ),
      count: 0
    };
  }, [activeSpotlightItem, reviewStatsMap]);

  // Auto-advance spotlight every 9 seconds when modals are closed
  useEffect(() => {
    if (
      activePlayerState ||
      authModalMode ||
      activeTab === 'admin' ||
      activeReviewModalItem ||
      spotlightCandidates.length <= 1
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightCandidates.length);
    }, 9000);
    return () => window.clearInterval(interval);
  }, [
    activePlayerState,
    authModalMode,
    activeTab,
    activeReviewModalItem,
    spotlightCandidates.length
  ]);

  // Continue Watching Row items & progress map
  const { continueWatchingItems, progressMap } = useMemo(() => {
    const map: Record<string, number> = {};
    const items: MediaItem[] = [];
    for (const entry of watchHistory) {
      map[entry.itemId] = entry.progressPercent;
      const found = catalog.find((c) => c.id === entry.itemId);
      if (found && !items.some((i) => i.id === found.id)) {
        items.push(found);
      }
    }
    return { continueWatchingItems: items, progressMap: map };
  }, [watchHistory, catalog]);

  const [animeSubFilter, setAnimeSubFilter] = useState<'all' | 'tv' | 'movie'>('all');
  const [doramaSubFilter, setDoramaSubFilter] = useState<'all' | 'KR' | 'CN' | 'romance'>('all');

  const categoryTotals = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const doramas = catalog.filter((i) => isDoramaMediaItem(i)).length;
    const streaming = catalog.filter(
      (i) => Boolean(i.streamingPlatform) || i.rowCategory === 'streaming'
    ).length;
    const animes = catalog.filter((i) => isAnimeMediaItem(i)).length;
    const upcoming = catalog.filter(
      (i) =>
        i.isUpcoming ||
        i.rowCategory === 'upcoming' ||
        i.releaseYear >= currentYear + 1
    ).length;
    const movies = catalog.filter((i) => i.mediaType === 'movie').length;
    const series = catalog.filter((i) => i.mediaType === 'tv').length;
    return {
      doramas,
      streaming,
      animes,
      upcoming,
      movies,
      series,
      all: catalog.length
    };
  }, [catalog]);

  useEffect(() => {
    setVisibleGridCount(24);
  }, [
    activeTab,
    selectedGenre,
    selectedStreamingPlatform,
    selectedYearFilter,
    sortBy,
    animeSubFilter,
    doramaSubFilter,
    searchQuery
  ]);

  const displayedCatalogGridItems = useMemo(() => {
    if (activeTab === 'anime' && animeSubFilter !== 'all') {
      return filteredItems.filter((item) => item.mediaType === animeSubFilter);
    }
    if (activeTab === 'dorama' && doramaSubFilter !== 'all') {
      if (doramaSubFilter === 'KR') {
        return filteredItems.filter((item) => item.originCountry === 'KR');
      }
      if (doramaSubFilter === 'CN') {
        return filteredItems.filter((item) =>
          item.originCountry === 'CN' ||
          item.originCountry === 'TW' ||
          item.originCountry === 'TH'
        );
      }
      if (doramaSubFilter === 'romance') {
        return filteredItems.filter((item) =>
          item.genres.some((g) => g.toLowerCase() === 'romance' || g.toLowerCase() === 'drama')
        );
      }
    }
    return filteredItems;
  }, [filteredItems, activeTab, animeSubFilter, doramaSubFilter]);

  // Categorized Rows with zero cross-row duplicates
  const {
    upcomingRow,
    doramasRow,
    streamingRow,
    animesRow,
    suggestionsRow,
    familySeriesRow,
    newReleasesRow,
    topPicksRow
  } = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const upcoming = catalog
      .filter(
        (i) =>
          i.isUpcoming ||
          i.rowCategory === 'upcoming' ||
          i.releaseYear >= currentYear + 1
      )
      .sort(
        (a, b) =>
          Number(Boolean(b.isUpcoming)) - Number(Boolean(a.isUpcoming)) ||
          b.releaseYear - a.releaseYear ||
          b.rating - a.rating
      )
      .slice(0, 16);

    const doramas = catalog
      .filter((i) => isDoramaMediaItem(i))
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 16);

    const streamingHits = catalog
      .filter(
        (i) =>
          (Boolean(i.streamingPlatform) || i.rowCategory === 'streaming') &&
          !isDoramaMediaItem(i) &&
          !isAnimeMediaItem(i)
      )
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 16);

    const animes = catalog
      .filter((i) => isAnimeMediaItem(i))
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 16);

    const usedIds = new Set<string>();
    const takeUnique = (candidates: MediaItem[], count = 12): MediaItem[] => {
      const picked: MediaItem[] = [];
      for (const item of candidates) {
        if (!usedIds.has(item.id)) {
          usedIds.add(item.id);
          picked.push(item);
          if (picked.length >= count) break;
        }
      }
      if (picked.length < 4) {
        for (const item of filteredItems) {
          if (!picked.some((p) => p.id === item.id)) {
            picked.push(item);
            if (picked.length >= count) break;
          }
        }
      }
      return picked;
    };

    const suggestions = takeUnique(
      filteredItems.filter(
        (i) => i.rowCategory === 'suggestions' && !isDoramaMediaItem(i) && !isAnimeMediaItem(i)
      ),
      12
    );
    const family = takeUnique(
      filteredItems.filter(
        (i) =>
          (i.rowCategory === 'family' || i.mediaType === 'tv') &&
          !isAnimeMediaItem(i) &&
          !isDoramaMediaItem(i)
      ),
      12
    );
    const newRel = takeUnique(
      filteredItems.filter(
        (i) =>
          (i.rowCategory === 'new' ||
            i.mediaType === 'movie' ||
            i.isTop10 ||
            i.badgeBottom) &&
          !isDoramaMediaItem(i)
      ),
      16
    );
    const topPicks = takeUnique(
      filteredItems.filter(
        (i) => i.rowCategory === 'topPicks' || i.rating >= 7.5
      ),
      16
    );

    return {
      upcomingRow: upcoming,
      doramasRow: doramas,
      streamingRow: streamingHits,
      animesRow: animes,
      suggestionsRow: suggestions,
      familySeriesRow: family,
      newReleasesRow: newRel,
      topPicksRow: topPicks
    };
  }, [filteredItems, catalog]);

  const handleToggleWatchlist = useCallback(
    (id: string) => {
      setWatchlistIds((prev) => {
        const next = prev.includes(id)
          ? prev.filter((item) => item !== id)
          : [...prev, id];
        if (currentUser) {
          syncProfileToFirestore({
            ...currentUser,
            watchlistIds: next,
            updatedAt: new Date().toISOString()
          });
        }
        return next;
      });
    },
    [currentUser]
  );

  const handleSaveProgress = useCallback(
    (
      itemId: string,
      progressPercent: number,
      season: number,
      episode: number,
      server: PlayerServerId
    ) => {
      setWatchHistory((prev) => {
        const filtered = prev.filter((entry) => entry.itemId !== itemId);
        return [
          {
            itemId,
            progressPercent,
            season,
            episode,
            server,
            updatedAt: Date.now()
          },
          ...filtered
        ].slice(0, 8);
      });
    },
    []
  );

  const handleOpenPlayer = useCallback(
    (
      item: MediaItem,
      season = 1,
      episode = 1,
      server: PlayerServerId = 'vidrift'
    ) => {
      setActivePlayerState({ item, season, episode, server });
      fetchLiveTmdbItemDetails(item.mediaType, item.tmdbId)
        .then((detailed) => {
          const enriched: MediaItem = {
            ...detailed,
            id: item.id,
            isDorama: Boolean(item.isDorama || detailed.isDorama),
            isAnime: Boolean(item.isAnime || detailed.isAnime),
            isUpcoming: Boolean(item.isUpcoming || detailed.isUpcoming),
            originCountry: item.originCountry || detailed.originCountry,
            streamingPlatform: item.streamingPlatform || detailed.streamingPlatform,
            badgeBottom: item.badgeBottom || detailed.badgeBottom,
            isTop10: item.isTop10 || detailed.isTop10,
            streamUrl: item.streamUrl || detailed.streamUrl,
            artworkTheme: item.artworkTheme
          };
          setActivePlayerState((prev) =>
            prev && prev.item.tmdbId === item.tmdbId
              ? { ...prev, item: enriched }
              : prev
          );
        })
        .catch(() => {});
    },
    []
  );

  const handleSubmitReviewForItem = useCallback(
    async (
      targetItem: MediaItem,
      params: { stars: number; comment: string; guestName?: string }
    ) => {
      const updated = await submitMediaReview({
        mediaId: targetItem.id,
        tmdbId: targetItem.tmdbId,
        mediaType: targetItem.mediaType,
        mediaTitle: targetItem.title,
        user: currentUser,
        guestName: params.guestName,
        stars: params.stars,
        comment: params.comment,
        currentReviews: reviews
      });
      setReviews(updated);
    },
    [currentUser, reviews]
  );

  const handleDeleteReviewById = useCallback(
    async (reviewId: string) => {
      const updated = await deleteMediaReview(reviewId, reviews);
      setReviews(updated);
    },
    [reviews]
  );

  const handleToggleSearch = useCallback(() => {
    setShowSearchBar((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => searchInputRef.current?.focus(), 50);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      try {
        speechRecognitionRef.current?.abort();
      } catch {}
    };
  }, []);

  const handleStartVoiceSearch = useCallback(() => {
    setShowSearchBar(true);
    setVoiceError(null);

    if (isListeningVoice && speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
      setIsListeningVoice(false);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setVoiceError(formatSpeechErrorMessage('unsupported'));
      window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListeningVoice(true);
        setVoiceError(null);
      };

      recognition.onresult = (event) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (res && res[0]?.transcript) {
            combined += ` ${res[0].transcript}`;
          }
          if (res?.isFinal) {
            hasFinal = true;
          }
        }
        const cleaned = cleanVoiceSearchTranscript(combined);
        if (cleaned) {
          setSearchQuery(cleaned);
        }
        if (hasFinal) {
          window.setTimeout(() => searchInputRef.current?.focus(), 40);
        }
      };

      recognition.onerror = (event) => {
        setIsListeningVoice(false);
        if (event?.error && event.error !== 'aborted') {
          setVoiceError(formatSpeechErrorMessage(event.error));
        }
      };

      recognition.onend = () => {
        setIsListeningVoice(false);
        speechRecognitionRef.current = null;
      };

      speechRecognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListeningVoice(false);
      setVoiceError(formatSpeechErrorMessage('unsupported'));
    }
  }, [isListeningVoice]);

  const handleQuickPlay = useCallback(
    (item: MediaItem) => handleOpenPlayer(item, 1, 1, 'vidrift'),
    [handleOpenPlayer]
  );

  const handleLoadMoreTmdbMovies = useCallback(async () => {
    if (isLoadingMoreMovies || !hasMoreTmdbMovies) return;
    setIsLoadingMoreMovies(true);
    try {
      const { items, hasMore } = await fetchLiveTmdbMoreMovies(tmdbMoviePage);
      if (items.length > 0) {
        setLiveTmdbItems((prev) => {
          const existingKeys = new Set(
            prev.map((p) => `${p.mediaType}-${p.tmdbId}`)
          );
          const fresh = items.filter(
            (i) => !existingKeys.has(`${i.mediaType}-${i.tmdbId}`)
          );
          return [...prev, ...fresh];
        });
      }
      setHasMoreTmdbMovies(hasMore);
      setTmdbMoviePage((p) => p + 1);
    } catch {
      // ignore transient network errors
    } finally {
      setIsLoadingMoreMovies(false);
    }
  }, [isLoadingMoreMovies, hasMoreTmdbMovies, tmdbMoviePage]);

  const handleQuickOpenReviews = useCallback((item: MediaItem) => {
    setActiveReviewModalItem(item);
  }, []);

  const handleOpenAdminTab = useCallback(() => {
    setSearchQuery('');
    setActiveTab('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isMasterAdmin = isAdminEmail(currentUser?.email, platformSettings);
  const currentEmailLower = (currentUser?.email || '').trim().toLowerCase();

  const isCurrentUserBanned =
    !isMasterAdmin &&
    Boolean(
      currentUser &&
        (currentUser.isBanned ||
          (currentEmailLower &&
            platformSettings.bannedEmails.includes(currentEmailLower)))
    );

  // 1. BANNED USER SCREEN: Shown immediately if user is banned
  if (isCurrentUserBanned && currentUser) {
    const banReason =
      platformSettings.banReasons?.[currentEmailLower] ||
      currentUser.banReason ||
      'Sua conta foi banida pela administração por violação dos Termos de Uso.';
    return (
      <BannedUserScreen
        user={currentUser}
        reason={banReason}
        supportPhone={platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE}
        onLogout={async () => {
          await logoutAccount();
          setCurrentUser(null);
        }}
      />
    );
  }

  // 2. MAINTENANCE MODE SCREEN: Shown to normal users when maintenanceMode is active
  if (platformSettings.maintenanceMode && !isMasterAdmin) {
    return (
      <>
        <MaintenanceScreen
          message={platformSettings.maintenanceMessage}
          supportPhone={platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE}
          currentUser={currentUser}
          onOpenAdminLogin={() => setAuthModalMode('login')}
          onLogout={async () => {
            await logoutAccount();
            setCurrentUser(null);
          }}
        />
        {authModalMode && (
          <Suspense fallback={null}>
            <AuthModal
              initialMode={authModalMode}
              currentUser={currentUser}
              watchlistIds={watchlistIds}
              featuredBackdropPath={activeSpotlightItem?.backdropPath}
              onClose={() => setAuthModalMode(null)}
              onAuthSuccess={(profile) => {
                setCurrentUser(profile);
                if (profile.watchlistIds && profile.watchlistIds.length > 0) {
                  setWatchlistIds(profile.watchlistIds);
                }
              }}
              onLogout={() => setCurrentUser(null)}
              onOpenWatchlist={() => setActiveTab('mylist')}
            />
          </Suspense>
        )}
      </>
    );
  }

  const supportWhatsAppUrl = formatSupportWhatsAppUrl(
    platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE
  );

  return (
    <div
      id="top"
      className="min-h-screen bg-[#07080D] text-white flex flex-col pb-24 xl:pb-12"
    >
      <OfflineStatusBanner />

      {/* Top Navigation Bar with ADM button + PWA Install + Support +258846658577 */}
      <TopBar
        activeTab={activeTab}
        watchlistCount={watchlistIds.length}
        supportPhone={platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE}
        maintenanceActive={platformSettings.maintenanceMode}
        platformSettings={platformSettings}
        currentUser={currentUser}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setSpotlightIndex(0);
        }}
        onOpenAuthModal={(mode) => setAuthModalMode(mode)}
        onOpenAdminModal={handleOpenAdminTab}
        onToggleSearch={handleToggleSearch}
        onStartVoiceSearch={handleStartVoiceSearch}
      />

      {/* Expandable Search Bar with Web Speech API Voice Microphone */}
      {(showSearchBar || searchQuery || isListeningVoice || voiceError) && (
        <div className="bg-zinc-950/95 border-b border-white/10 px-3 sm:px-6 lg:px-8 py-3">
          <div className="max-w-[1440px] mx-auto space-y-2">
            <div className="flex items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <label htmlFor="catalog-search" className="sr-only">
                  Buscar filmes, séries e animes por texto ou voz
                </label>
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  id="catalog-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isListeningVoice
                      ? 'Ouvindo sua voz em português... Diga o nome do filme ou série'
                      : 'Buscar filmes, séries, animes, atores ou toque no microfone para falar...'
                  }
                  className={`w-full pl-10 ${
                    searchQuery ? 'pr-24' : 'pr-14'
                  } py-2.5 text-xs sm:text-sm bg-zinc-900 border rounded-xl text-white placeholder:text-zinc-500 focus:outline-none transition-colors ${
                    isListeningVoice
                      ? 'border-[#FF2E4D] ring-2 ring-[#E50914]/35'
                      : 'border-zinc-800 focus:border-[#E50914]'
                  }`}
                />

                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpar busca"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleStartVoiceSearch}
                    title={
                      isListeningVoice
                        ? 'Parar reconhecimento de fala'
                        : 'Pesquisar filmes usando o microfone'
                    }
                    aria-label={
                      isListeningVoice
                        ? 'Parar pesquisa por voz'
                        : 'Pesquisar por voz'
                    }
                    aria-pressed={isListeningVoice}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                      isListeningVoice
                        ? 'bg-[#E50914] text-white shadow-[0_0_16px_rgba(229,9,20,0.7)] animate-pulse'
                        : 'bg-white/[0.06] hover:bg-[#E50914]/25 text-zinc-200 hover:text-white border border-white/10'
                    }`}
                  >
                    {isListeningVoice ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4 text-[#FF2E4D]" />
                    )}
                  </button>
                </div>
              </div>

              {isListeningVoice && (
                <span className="text-xs font-bold text-[#FF2E4D] whitespace-nowrap inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#FF2E4D] animate-ping" />
                  Ouvindo...
                </span>
              )}

              {isSearchingTmdb && !isListeningVoice && (
                <span className="text-xs text-zinc-400 whitespace-nowrap">
                  Buscando...
                </span>
              )}
            </div>

            {voiceError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200"
              >
                <span>{voiceError}</span>
                <button
                  type="button"
                  onClick={() => setVoiceError(null)}
                  aria-label="Fechar aviso de microfone"
                  className="text-amber-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="flex-1 w-full space-y-8 sm:space-y-10">
        {/* Plans VIP Tab, Futebol Ao Vivo Hub, Search Results, or Minha Lista */}
        {activeTab === 'plans' && searchQuery.trim().length === 0 ? (
          <div className="pt-4 sm:pt-6">
            <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 pb-2">
              <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Assinatura Oficial CINEFLIX PRO
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className="text-xs font-bold text-[#FF2E4D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voltar ao Início
              </button>
            </div>
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-4 py-12 text-center text-xs text-zinc-400">
                  Carregando Planos VIP...
                </div>
              }
            >
              <PlansSection
                currentUser={currentUser}
                supportPhone={platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE}
                onSelectPlan={(planId) => setCheckoutPlanId(planId)}
              />
            </Suspense>
          </div>
        ) : activeTab === 'football' && searchQuery.trim().length === 0 ? (
          <Suspense
            fallback={
              <div className="max-w-[1440px] mx-auto px-4 py-12 text-center text-xs text-zinc-400">
                Carregando Central de Futebol Ao Vivo...
              </div>
            }
          >
            <FootballHub onBackToCatalog={() => setActiveTab('all')} />
          </Suspense>
        ) : activeTab === 'admin' && isMasterAdmin && searchQuery.trim().length === 0 ? (
          <AdminModal
            currentUser={currentUser}
            settings={platformSettings}
            planRequests={planRequests}
            onClose={() => setActiveTab('all')}
            onUpdateSettings={(next) => setPlatformSettings(next)}
            onUpdatePlanRequests={(next) => setPlanRequests(next)}
            onAdminAuthRefresh={(profile) => setCurrentUser(profile)}
          />
        ) : searchQuery.trim().length > 0 || activeTab === 'mylist' ? (
          <section className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-lg sm:text-2xl font-black text-white truncate">
                {activeTab === 'mylist'
                  ? `Minha Lista (${filteredItems.length})`
                  : `Resultados para “${searchQuery}” (${filteredItems.length})`}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveTab('all');
                }}
                className="text-xs font-bold text-[#E50914] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voltar ao Início
              </button>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-8 sm:p-12 rounded-2xl bg-zinc-950 border border-white/10 text-center space-y-4 max-w-lg mx-auto my-8">
                <p className="text-sm text-zinc-300">
                  {activeTab === 'mylist'
                    ? 'Sua lista ainda está vazia. Adicione seus filmes, séries e animes favoritos clicando em "+ Minha Lista".'
                    : 'Nenhum título encontrado para esta busca.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('all');
                  }}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-[#E50914] rounded-xl cursor-pointer"
                >
                  Explorar Catálogo Principal
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
                  {filteredItems.slice(0, visibleGridCount).map((item) => {
                    const stat =
                      reviewStatsMap[item.id] ||
                      reviewStatsMap[`tmdb-${item.tmdbId}`];
                    return (
                      <PosterCard
                        key={item.id}
                        item={item}
                        imageQuality={imageQuality}
                        starAverage={stat?.avg}
                        reviewCount={stat?.count}
                        onPlay={handleQuickPlay}
                        onOpenReviews={handleQuickOpenReviews}
                      />
                    );
                  })}
                </div>
                {filteredItems.length > visibleGridCount && (
                  <div className="flex justify-center pt-4">
                    <button
                      type="button"
                      onClick={() => setVisibleGridCount((c) => c + 24)}
                      className="min-h-[44px] px-6 py-2.5 rounded-xl bg-white/[0.06] hover:bg-[#E50914] border border-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                    >
                      Mostrar mais resultados ({filteredItems.length - visibleGridCount} restantes)
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <>
            {/* CINEMATIC HERO SPOTLIGHT AT THE TOP OF HOME */}
            {activeSpotlightItem && (
              <section
                aria-label="Destaque Principal"
                className="relative w-full min-h-[400px] sm:min-h-[480px] lg:min-h-[550px] xl:min-h-[580px] flex items-end overflow-hidden border-b border-white/[0.06]"
              >
                {/* Full-Bleed Backdrop Image */}
                <div className="absolute inset-0">
                  <TmdbArtwork
                    path={
                      activeSpotlightItem.backdropPath ||
                      activeSpotlightItem.posterPath
                    }
                    alt={activeSpotlightItem.title}
                    size="original"
                    aspect="backdrop"
                    priority={true}
                    theme={activeSpotlightItem.artworkTheme}
                    className="w-full h-full object-cover scale-105 transition-all duration-700"
                  />
                  {/* Multi-layered YouCine Obsidian Vignette Overlays */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#07080D] via-[#07080D]/80 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07080D] via-[#07080D]/45 to-[#07080D]/20" />
                </div>

                {/* Hero Content Container */}
                <div className="relative z-10 max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-8 sm:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-end">
                  <div className="lg:col-span-7 space-y-3 sm:space-y-4">
                    {/* Inline Cinematic Metadata Line */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-semibold tracking-wide text-zinc-300">
                      <span className="text-[#FF2E4D] font-black uppercase tracking-widest flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        Destaque YouCine 4K
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-amber-400 font-bold flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {activeSpotlightReviewStat.avg.toFixed(1)} / 5
                        {activeSpotlightReviewStat.count > 0 &&
                          ` (${activeSpotlightReviewStat.count})`}
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span>{activeSpotlightItem.releaseYear}</span>
                      <span className="text-zinc-600">•</span>
                      <span>{activeSpotlightItem.durationLabel}</span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-white font-bold">
                        {activeSpotlightItem.qualityLabel}
                      </span>
                    </div>

                    {/* Hero Display Title */}
                    <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.05] text-balance drop-shadow-[0_4px_28px_rgba(0,0,0,0.92)]">
                      {activeSpotlightItem.title}
                    </h1>

                    {/* Synopsis */}
                    <p className="text-xs sm:text-sm md:text-base text-zinc-200/95 line-clamp-2 sm:line-clamp-3 max-w-2xl leading-relaxed drop-shadow">
                      {activeSpotlightItem.synopsis}
                    </p>

                    {/* Primary & Secondary Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1 sm:pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenPlayer(activeSpotlightItem, 1, 1, 'vidrift')
                        }
                        className="min-h-[44px] sm:min-h-[48px] px-5 sm:px-7 py-2.5 sm:py-3 rounded-xl bg-gradient-to-r from-[#E50914] to-[#FF2E4D] hover:from-[#ff1f2c] hover:to-[#ff4762] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_0_32px_rgba(229,9,20,0.5)] hover:scale-[1.02] transition-all cursor-pointer border border-red-500/30"
                      >
                        <Play className="w-4 h-4 fill-current shrink-0" />
                        <span>Assistir Agora</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleToggleWatchlist(activeSpotlightItem.id)
                        }
                        className="min-h-[44px] sm:min-h-[48px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        {watchlistIds.includes(activeSpotlightItem.id) ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>Na Minha Lista</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4 shrink-0" />
                            <span>Minha Lista</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setCheckoutPlanId('mensal')}
                        className="min-h-[44px] sm:min-h-[48px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 backdrop-blur-md border border-amber-400/40 text-amber-300 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Crown className="w-4 h-4 shrink-0" />
                        <span>Planos VIP • 100 MT</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveReviewModalItem(activeSpotlightItem)
                        }
                        className="min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-[#10121C]/80 hover:bg-[#10121C] backdrop-blur-md border border-white/15 text-zinc-200 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          {activeSpotlightReviewStat.avg.toFixed(1)} ★
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Interactive Spotlight Switcher Cards */}
                  {spotlightCandidates.length > 1 && (
                    <div className="lg:col-span-5 flex items-center justify-start lg:justify-end gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar pt-1">
                      {spotlightCandidates.map((candidate, idx) => {
                        const isSelected =
                          candidate.id === activeSpotlightItem.id;
                        return (
                          <button
                            key={candidate.id}
                            type="button"
                            onClick={() => setSpotlightIndex(idx)}
                            aria-label={`Destacar ${candidate.title}`}
                            className={`relative w-14 sm:w-18 md:w-20 aspect-[2/3] rounded-xl overflow-hidden transition-all duration-300 shrink-0 cursor-pointer ${
                              isSelected
                                ? 'ring-2 ring-[#E50914] scale-105 shadow-[0_0_20px_rgba(229,9,20,0.6)]'
                                : 'opacity-55 hover:opacity-90 border border-white/15'
                            }`}
                          >
                            <TmdbArtwork
                              path={candidate.posterPath}
                              alt={candidate.title}
                              size="w342"
                              aspect="poster"
                              theme={candidate.artworkTheme}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Admin-Managed Sponsored Announcements / Ads Banner */}
            <PlatformAdsBanner ads={platformSettings.ads} />

            {/* Sleek YouCine Channel & Streaming Platform Dock */}
            <section
              aria-label="Dock de Canais e Plataformas YouCine"
              className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8"
            >
              <div className="rounded-2xl bg-[#10121C] border border-white/[0.08] p-3 sm:p-4 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('all');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'all' &&
                      selectedGenre === 'Todos' &&
                      selectedStreamingPlatform === 'Todos'
                        ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-white shadow-[0_0_16px_rgba(229,9,20,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span className="tabular-nums">Tudo ({categoryTotals.all})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('movie');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'movie'
                        ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-white shadow-[0_0_16px_rgba(229,9,20,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07]'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5 text-amber-400" />
                    <span className="tabular-nums">Filmes ({categoryTotals.movies})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('tv');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'tv'
                        ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-white shadow-[0_0_16px_rgba(229,9,20,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07]'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="tabular-nums">Séries ({categoryTotals.series})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('dorama');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'dorama' || selectedGenre === 'Doramas'
                        ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-white shadow-[0_0_16px_rgba(229,9,20,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07]'
                    }`}
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-400" />
                    <span className="tabular-nums">Doramas ({categoryTotals.doramas})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('anime');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'anime' || selectedGenre === 'Animes'
                        ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-white shadow-[0_0_16px_rgba(229,9,20,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="tabular-nums">Animes ({categoryTotals.animes})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('upcoming');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'upcoming'
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-black font-black shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                        : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-400/35'
                    }`}
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      Em Breve · {new Date().getFullYear() + 1}+ ({categoryTotals.upcoming})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('streaming');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'streaming'
                        ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-white shadow-[0_0_16px_rgba(229,9,20,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07]'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5 text-violet-400" />
                    <span className="tabular-nums">Streaming ({categoryTotals.streaming})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('trending');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeTab === 'trending'
                        ? 'bg-gradient-to-r from-[#E50914] to-[#FF2E4D] text-white shadow-[0_0_16px_rgba(229,9,20,0.4)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.07]'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-[#FF2E4D]" />
                    <span>Bombando</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('football');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Futebol Ao Vivo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('plans')}
                    className="px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/40"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Planos VIP (100 MT)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleStartVoiceSearch}
                    aria-label="Pesquisar filmes por voz no microfone"
                    className="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all cursor-pointer bg-[#E50914]/15 hover:bg-[#E50914]/25 text-white border border-[#E50914]/40"
                  >
                    <Mic className="w-3.5 h-3.5 text-[#FF2E4D]" />
                    <span>Busca por Voz</span>
                  </button>
                </div>

                {/* Streaming Platforms Strip */}
                <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06] overflow-x-auto no-scrollbar">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 shrink-0 pr-1">
                    Plataformas:
                  </span>
                  {STREAMING_PLATFORMS.map((platform) => {
                    const active = selectedStreamingPlatform === platform;
                    return (
                      <button
                        key={platform}
                        type="button"
                        onClick={() => {
                          setSelectedStreamingPlatform(platform);
                          if (platform !== 'Todos' && activeTab === 'plans') {
                            setActiveTab('all');
                          }
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-black font-bold'
                            : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-300'
                        }`}
                      >
                        {platform}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Organized Genre Filter Strip & Sort Control */}
            <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {GENRE_CATEGORIES.map((genre) => {
                  const active = selectedGenre === genre;
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => setSelectedGenre(genre)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#E50914] text-white border-[#E50914] shadow-[0_0_12px_rgba(229,9,20,0.35)]'
                          : 'bg-zinc-950 text-zinc-300 border-white/10 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {genre}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-end sm:self-auto">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="catalog-year-select"
                    className="text-[11px] font-semibold text-zinc-400 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
                    Ano:
                  </label>
                  <select
                    id="catalog-year-select"
                    aria-label="Filtrar por Ano"
                    value={selectedYearFilter}
                    onChange={(e) =>
                      setSelectedYearFilter(e.target.value as YearFilterId)
                    }
                    className="bg-zinc-950 border border-white/10 hover:border-amber-400/50 text-xs font-semibold text-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-400 cursor-pointer"
                  >
                    {yearFilterOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="catalog-sort-select"
                    className="text-[11px] font-semibold text-zinc-400 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400" />
                    Ordenar:
                  </label>
                  <select
                    id="catalog-sort-select"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'rating' | 'year' | 'title')
                    }
                    className="bg-zinc-950 border border-white/10 hover:border-white/25 text-xs font-semibold text-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#E50914] cursor-pointer"
                  >
                    <option value="rating">Mais Populares</option>
                    <option value="year">Mais Recentes</option>
                    <option value="title">Ordem A–Z</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Home Carousels (Shown when on Início 'all' tab, 'Todos' genre, 'Todos' platform & 'all' years) */}
            {activeTab === 'all' &&
              selectedGenre === 'Todos' &&
              selectedStreamingPlatform === 'Todos' &&
              selectedYearFilter === 'all' && (
              <div className="max-w-[1440px] w-full mx-auto space-y-7 sm:space-y-9">
                {/* Continue Watching Row (if available) */}
                {continueWatchingItems.length > 0 && (
                  <PosterCarouselRow
                    title="Continuar assistindo"
                    items={continueWatchingItems}
                    imageQuality={imageQuality}
                    progressMap={progressMap}
                    reviewStatsMap={reviewStatsMap}
                    onPlay={(item) => {
                      const saved = watchHistory.find((h) => h.itemId === item.id);
                      handleOpenPlayer(
                        item,
                        saved?.season || 1,
                        saved?.episode || 1,
                        'vidrift'
                      );
                    }}
                    onOpenReviews={handleQuickOpenReviews}
                  />
                )}

                {/* Upcoming TMDB Releases & Next-Year Animes Row */}
                {upcomingRow.length > 0 && (
                  <PosterCarouselRow
                    title={`Em Breve no TMDB · Lançamentos ${new Date().getFullYear()} & ${new Date().getFullYear() + 1}`}
                    items={upcomingRow}
                    imageQuality={imageQuality}
                    reviewStatsMap={reviewStatsMap}
                    viewAllLabel={`Ver Em Breve (${categoryTotals.upcoming})`}
                    onViewAll={() => setActiveTab('upcoming')}
                    onPlay={handleQuickPlay}
                    onOpenReviews={handleQuickOpenReviews}
                  />
                )}

                {/* Dedicated Doramas Row on Home */}
                <PosterCarouselRow
                  title="Doramas em Destaque (K-Dramas & C-Dramas)"
                  items={doramasRow}
                  imageQuality={imageQuality}
                  reviewStatsMap={reviewStatsMap}
                  viewAllLabel={`Ver Doramas (${categoryTotals.doramas})`}
                  onViewAll={() => setActiveTab('dorama')}
                  onPlay={handleQuickPlay}
                  onOpenReviews={handleQuickOpenReviews}
                />

                {/* Dedicated Streaming Platforms Row on Home */}
                <PosterCarouselRow
                  title="Originais & Sucessos de Streaming (Netflix, Max, Prime, Disney+)"
                  items={streamingRow}
                  imageQuality={imageQuality}
                  reviewStatsMap={reviewStatsMap}
                  viewAllLabel={`Ver Streaming (${categoryTotals.streaming})`}
                  onViewAll={() => setActiveTab('streaming')}
                  onPlay={handleQuickPlay}
                  onOpenReviews={handleQuickOpenReviews}
                />

                {/* Dedicated Animes Row on Home */}
                <PosterCarouselRow
                  title="Animes em Destaque & Lançamentos"
                  items={animesRow}
                  imageQuality={imageQuality}
                  reviewStatsMap={reviewStatsMap}
                  viewAllLabel={`Ver Todos (${categoryTotals.animes})`}
                  onViewAll={() => setActiveTab('anime')}
                  onPlay={handleQuickPlay}
                  onOpenReviews={handleQuickOpenReviews}
                />

                {/* Row 1: "👍 Sugestões que você vai adorar" */}
                <PosterCarouselRow
                  title="Sugestões que você vai adorar"
                  showThumbsUp={true}
                  items={suggestionsRow}
                  imageQuality={imageQuality}
                  reviewStatsMap={reviewStatsMap}
                  viewAllLabel="Ver Em Alta"
                  onViewAll={() => setActiveTab('trending')}
                  onPlay={handleQuickPlay}
                  onOpenReviews={handleQuickOpenReviews}
                />

                {/* Row 2: "Séries favoritas da família" */}
                <PosterCarouselRow
                  title="Séries favoritas da família"
                  items={familySeriesRow}
                  imageQuality={imageQuality}
                  reviewStatsMap={reviewStatsMap}
                  viewAllLabel={`Ver Séries (${categoryTotals.series})`}
                  onViewAll={() => setActiveTab('tv')}
                  onPlay={handleQuickPlay}
                  onOpenReviews={handleQuickOpenReviews}
                />

                {/* Row 3: "Filmes & Novidades no CINEFLIX PRO" */}
                <PosterCarouselRow
                  title="Filmes & Lançamentos TMDB"
                  items={newReleasesRow}
                  imageQuality={imageQuality}
                  reviewStatsMap={reviewStatsMap}
                  viewAllLabel={`Ver Todos os Filmes (${categoryTotals.movies})`}
                  onViewAll={() => setActiveTab('movie')}
                  onPlay={handleQuickPlay}
                  onOpenReviews={handleQuickOpenReviews}
                />

                {/* Row 4: "Principais escolhas do dia para você" */}
                <PosterCarouselRow
                  title="Principais escolhas do dia para você"
                  items={topPicksRow}
                  imageQuality={imageQuality}
                  reviewStatsMap={reviewStatsMap}
                  viewAllLabel="Ver Todos"
                  onViewAll={() => setActiveTab('trending')}
                  onPlay={handleQuickPlay}
                  onOpenReviews={handleQuickOpenReviews}
                />
              </div>
            )}

            {/* Full Multi-Column "Ver Todos" Catalog Grid */}
            <section
              aria-label="Catálogo Completo"
              className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-2 space-y-4 sm:space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-6 bg-[#E50914] rounded-full shadow-[0_0_10px_#E50914] shrink-0" />
                  <div>
                    <h2 className="text-base sm:text-2xl font-black text-white flex items-center gap-2 tabular-nums">
                      {activeTab === 'dorama' && (
                        <>
                          <Heart className="w-5 h-5 text-rose-400 shrink-0" />
                          <span>
                            Todos os Doramas ({displayedCatalogGridItems.length})
                          </span>
                        </>
                      )}
                      {activeTab === 'streaming' && (
                        <>
                          <Radio className="w-5 h-5 text-violet-400 shrink-0" />
                          <span>
                            Plataformas de Streaming ({displayedCatalogGridItems.length})
                          </span>
                        </>
                      )}
                      {activeTab === 'anime' && (
                        <>
                          <Sparkles className="w-5 h-5 text-cyan-400 shrink-0" />
                          <span>
                            Todos os Animes ({displayedCatalogGridItems.length})
                          </span>
                        </>
                      )}
                      {activeTab === 'upcoming' && (
                        <>
                          <CalendarClock className="w-5 h-5 text-amber-400 shrink-0" />
                          <span>
                            Em Breve no TMDB · Próximos Lançamentos ({displayedCatalogGridItems.length})
                          </span>
                        </>
                      )}
                      {activeTab === 'movie' && (
                        <>
                          <Film className="w-5 h-5 text-amber-400 shrink-0" />
                          <span>
                            Todos os Filmes ({displayedCatalogGridItems.length})
                          </span>
                        </>
                      )}
                      {activeTab === 'tv' && (
                        <>
                          <Tv className="w-5 h-5 text-emerald-400 shrink-0" />
                          <span>
                            Todas as Séries ({displayedCatalogGridItems.length})
                          </span>
                        </>
                      )}
                      {activeTab === 'trending' && (
                        <>
                          <Flame className="w-5 h-5 text-[#E50914] shrink-0" />
                          <span>
                            Bombando Agora ({displayedCatalogGridItems.length})
                          </span>
                        </>
                      )}
                      {activeTab === 'all' && (
                        <>
                          <LayoutGrid className="w-5 h-5 text-[#E50914] shrink-0" />
                          <span>
                            {selectedYearFilter !== 'all'
                              ? `${
                                  yearFilterOptions.find(
                                    (o) => o.id === selectedYearFilter
                                  )?.label || 'Por Ano'
                                } (${displayedCatalogGridItems.length})`
                              : selectedStreamingPlatform !== 'Todos'
                              ? `Streaming ${selectedStreamingPlatform} (${displayedCatalogGridItems.length})`
                              : selectedGenre === 'Todos'
                              ? `Catálogo Organizado: Doramas, Streaming, Animes, Filmes e Séries (${displayedCatalogGridItems.length})`
                              : `${selectedGenre} (${displayedCatalogGridItems.length})`}
                          </span>
                        </>
                      )}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">
                      {isLoadingYearCatalog
                        ? 'Buscando novos lançamentos, próximos filmes e animes por ano no TMDB...'
                        : 'Toque em qualquer título para assistir em 4K, trocar episódios ou conferir avaliações da comunidade.'}
                    </p>
                  </div>
                </div>

                {/* Sub-filters for Streaming / Doramas / Animes Tabs & Reset */}
                <div className="flex flex-wrap items-center gap-2">
                  {(activeTab === 'streaming' || selectedStreamingPlatform !== 'Todos') && (
                    <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/10 overflow-x-auto no-scrollbar max-w-full">
                      {STREAMING_PLATFORMS.map((platform) => (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => setSelectedStreamingPlatform(platform)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                            selectedStreamingPlatform === platform
                              ? 'bg-violet-500 text-white'
                              : 'text-zinc-300 hover:text-white'
                          }`}
                        >
                          {platform}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeTab === 'dorama' && (
                    <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/10 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setDoramaSubFilter('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          doramaSubFilter === 'all'
                            ? 'bg-rose-500 text-white'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setDoramaSubFilter('KR')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          doramaSubFilter === 'KR'
                            ? 'bg-rose-500 text-white'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        K-Drama (Coreia)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDoramaSubFilter('CN')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          doramaSubFilter === 'CN'
                            ? 'bg-rose-500 text-white'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        C-Drama / Ásia
                      </button>
                      <button
                        type="button"
                        onClick={() => setDoramaSubFilter('romance')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          doramaSubFilter === 'romance'
                            ? 'bg-rose-500 text-white'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Romance & Drama
                      </button>
                    </div>
                  )}

                  {activeTab === 'anime' && (
                    <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/10 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setAnimeSubFilter('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          animeSubFilter === 'all'
                            ? 'bg-cyan-500 text-black'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnimeSubFilter('tv')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          animeSubFilter === 'tv'
                            ? 'bg-cyan-500 text-black'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Séries de Anime
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnimeSubFilter('movie')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          animeSubFilter === 'movie'
                            ? 'bg-cyan-500 text-black'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Filmes de Anime
                      </button>
                    </div>
                  )}

                  {(activeTab !== 'all' ||
                    selectedGenre !== 'Todos' ||
                    selectedStreamingPlatform !== 'Todos' ||
                    selectedYearFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('all');
                        setSelectedGenre('Todos');
                        setSelectedStreamingPlatform('Todos');
                        setSelectedYearFilter('all');
                        setAnimeSubFilter('all');
                        setDoramaSubFilter('all');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white whitespace-nowrap transition-all cursor-pointer"
                    >
                      Voltar ao Início
                    </button>
                  )}
                </div>
              </div>

              {displayedCatalogGridItems.length === 0 ? (
                <div className="p-8 sm:p-10 rounded-2xl bg-zinc-950 border border-white/10 text-center space-y-3">
                  <p className="text-sm text-zinc-300">
                    {isLoadingYearCatalog
                      ? 'Carregando lançamentos e títulos do TMDB para este período...'
                      : 'Nenhum título encontrado com os filtros selecionados.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('all');
                      setSelectedGenre('Todos');
                      setSelectedStreamingPlatform('Todos');
                      setSelectedYearFilter('all');
                      setAnimeSubFilter('all');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#E50914] text-white text-xs font-bold cursor-pointer"
                  >
                    Mostrar Todos os Títulos
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
                    {displayedCatalogGridItems.slice(0, visibleGridCount).map((item) => {
                      const stat =
                        reviewStatsMap[item.id] ||
                        reviewStatsMap[`tmdb-${item.tmdbId}`];
                      return (
                        <PosterCard
                          key={item.id}
                          item={item}
                          imageQuality={imageQuality}
                          progressPercent={progressMap?.[item.id]}
                          starAverage={stat?.avg}
                          reviewCount={stat?.count}
                          onPlay={handleQuickPlay}
                          onOpenReviews={handleQuickOpenReviews}
                        />
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-4 sm:pt-6">
                    {displayedCatalogGridItems.length > visibleGridCount && (
                      <button
                        type="button"
                        onClick={() => setVisibleGridCount((c) => c + 24)}
                        className="min-h-[44px] px-6 py-3 rounded-xl bg-gradient-to-r from-[#E50914] to-[#FF2E4D] hover:from-[#ff1f2c] hover:to-[#ff4762] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 shadow-[0_0_20px_rgba(229,9,20,0.35)] transition-all cursor-pointer"
                      >
                        <LayoutGrid className="w-4 h-4" />
                        <span>
                          Ver mais títulos ({displayedCatalogGridItems.length - visibleGridCount} restantes)
                        </span>
                      </button>
                    )}

                    {(activeTab === 'movie' || activeTab === 'all') &&
                      hasMoreTmdbMovies && (
                        <button
                          type="button"
                          onClick={handleLoadMoreTmdbMovies}
                          disabled={isLoadingMoreMovies}
                          className="min-h-[44px] px-6 py-3 rounded-xl bg-white/[0.05] hover:bg-[#E50914] disabled:opacity-50 border border-white/15 hover:border-[#E50914] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-all shadow-lg cursor-pointer"
                        >
                          <Film className="w-4 h-4 text-amber-400" />
                          <span>
                            {isLoadingMoreMovies
                              ? 'Carregando mais filmes do TMDB...'
                              : 'Carregar Mais Filmes do TMDB'}
                          </span>
                        </button>
                      )}
                  </div>
                </>
              )}
            </section>

            {/* YouCine VIP Plans Showcase Section on Home */}
            {activeTab === 'all' &&
              selectedGenre === 'Todos' &&
              selectedStreamingPlatform === 'Todos' &&
              selectedYearFilter === 'all' && (
                <Suspense fallback={null}>
                  <PlansSection
                    currentUser={currentUser}
                    supportPhone={
                      platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE
                    }
                    compact={true}
                    onSelectPlan={(planId) => setCheckoutPlanId(planId)}
                  />
                </Suspense>
              )}

            {/* Official Support Footer Strip */}
            <footer className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6">
              <div className="p-4 sm:p-6 rounded-2xl bg-[#10121C] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-center sm:text-left">
                  <p className="text-xs sm:text-sm font-black text-white">
                    CINEFLIX PRO 4K — Experiência Estilo YouCine & Suporte Oficial
                  </p>
                  <p className="text-[11px] sm:text-xs text-zinc-400 mt-0.5">
                    Planos VIP (100 MT 7 Dias / 319 MT Mensal), dúvidas ou suporte técnico pelo WhatsApp {SUPPORT_WHATSAPP_DISPLAY}.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 w-full sm:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setCheckoutPlanId('mensal')}
                    className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 font-black text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Crown className="w-4 h-4" />
                    <span>Ver Planos VIP</span>
                  </button>

                  <a
                    href={supportWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="justify-center px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs inline-flex items-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      Suporte: {platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE}
                    </span>
                  </a>
                </div>
              </div>
            </footer>
          </>
        )}
      </main>

      {/* Bottom Navigation Bar (Visible on Mobile & Tablet < xl, hidden on Desktop PC where TopBar has all links) */}
      <nav
        aria-label="Navegação Inferior"
        className="xl:hidden fixed bottom-0 inset-x-0 z-40 bg-[#07080D]/95 backdrop-blur-xl border-t border-white/[0.08] shadow-[0_-8px_30px_rgba(0,0,0,0.85)] pb-safe"
      >
        <div
          className={`max-w-xl mx-auto grid ${
            isMasterAdmin ? 'grid-cols-6' : 'grid-cols-5'
          } items-center py-1.5 px-1.5`}
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('all');
              setSearchQuery('');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'text-white font-bold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Home className="w-5 h-5" />
            <span>Início</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('movie');
              setSearchQuery('');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
              activeTab === 'movie'
                ? 'text-white font-bold'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Film className="w-5 h-5" />
            <span>Filmes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('upcoming');
              setSearchQuery('');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
              activeTab === 'upcoming'
                ? 'text-amber-400 font-bold'
                : 'text-zinc-400 hover:text-amber-300'
            }`}
          >
            <CalendarClock className="w-5 h-5" />
            <span>Em Breve</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('plans');
              setSearchQuery('');
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors cursor-pointer ${
              activeTab === 'plans'
                ? 'text-amber-400'
                : 'text-amber-300/85 hover:text-amber-300'
            }`}
          >
            <Crown className="w-5 h-5" />
            <span>Planos</span>
          </button>

          {/* Exclusive ADM Tab in Bottom Nav ONLY for neliocriar@gmail.com */}
          {isMasterAdmin && (
            <button
              type="button"
              onClick={handleOpenAdminTab}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-black transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'text-amber-300'
                  : 'text-amber-400 hover:text-amber-300'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
              <span>ADM</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setAuthModalMode(currentUser ? 'profile' : 'login')
            }
            className="min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            {currentUser ? (
              <span
                className={`w-5 h-5 rounded-md bg-gradient-to-br ${getAvatarGradient(
                  currentUser.avatarId
                )} flex items-center justify-center text-[10px] font-black text-white uppercase`}
              >
                {currentUser.displayName.charAt(0)}
              </span>
            ) : (
              <UserIcon className="w-5 h-5" />
            )}
            <span className="truncate max-w-[64px]">
              {currentUser ? currentUser.displayName.split(' ')[0] : 'Conta'}
            </span>
          </button>
        </div>
      </nav>

      {/* Clean Ad-Free Cinema Player Modal with 1-5 Star Reviews & Comments */}
      {activePlayerState && (
        <Suspense fallback={null}>
          <CinemaPlayerModal
            item={activePlayerState.item}
            imageQuality={imageQuality}
            isInWatchlist={watchlistIds.includes(activePlayerState.item.id)}
            initialSeason={activePlayerState.season}
            initialEpisode={activePlayerState.episode}
            initialServer={activePlayerState.server}
            reviews={reviews}
            currentUser={currentUser}
            onClose={() => {
              setActivePlayerState(null);
            }}
            onToggleWatchlist={handleToggleWatchlist}
            onSubmitReview={(params) =>
              handleSubmitReviewForItem(activePlayerState.item, params)
            }
            onDeleteReview={handleDeleteReviewById}
            onOpenAuthModal={() => setAuthModalMode('login')}
            onSaveProgress={handleSaveProgress}
          />
        </Suspense>
      )}

      {/* Standalone Reviews & Comments Modal */}
      {activeReviewModalItem && (
        <Suspense fallback={null}>
          <ReviewsModal
            item={activeReviewModalItem}
            reviews={reviews}
            currentUser={currentUser}
            onClose={() => setActiveReviewModalItem(null)}
            onPlayItem={(it) => handleOpenPlayer(it, 1, 1, 'vidrift')}
            onSubmitReview={(params) =>
              handleSubmitReviewForItem(activeReviewModalItem, params)
            }
            onDeleteReview={handleDeleteReviewById}
            onOpenAuthModal={() => setAuthModalMode('login')}
          />
        </Suspense>
      )}

      {/* VIP Plan Checkout Modal (100 MT 7 dias / 319 MT Mensal) */}
      {checkoutPlanId && (
        <Suspense fallback={null}>
          <PlanCheckoutModal
            initialPlanId={checkoutPlanId}
            currentUser={currentUser}
            supportPhone={platformSettings.supportPhone || OFFICIAL_SUPPORT_PHONE}
            currentRequests={planRequests}
            onClose={() => setCheckoutPlanId(null)}
            onRequestCreated={(next) => setPlanRequests(next)}
          />
        </Suspense>
      )}

      {/* Login, Registro & User Profile Modal */}
      {authModalMode && (
        <Suspense fallback={null}>
          <AuthModal
            initialMode={authModalMode}
            currentUser={currentUser}
            watchlistIds={watchlistIds}
            featuredBackdropPath={activeSpotlightItem?.backdropPath}
            onClose={() => setAuthModalMode(null)}
            onAuthSuccess={(profile) => {
              setCurrentUser(profile);
              if (profile.watchlistIds && profile.watchlistIds.length > 0) {
                setWatchlistIds(profile.watchlistIds);
              }
            }}
            onLogout={() => setCurrentUser(null)}
            onOpenWatchlist={() => setActiveTab('mylist')}
          />
        </Suspense>
      )}
    </div>
  );
}
