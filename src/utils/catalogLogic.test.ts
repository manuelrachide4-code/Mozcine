import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTmdbImageUrl,
  buildPlayerEmbedUrl,
  filterMediaCatalog,
  formatEpisodeCode,
  calculateCompletionPercent,
  formatFileSize,
  estimateDownloadOptions,
  getDefaultDownloadWeight,
  calculateMediaRatingSummary,
  sortReviewsByNewest,
  isAnimeMediaItem,
  isDoramaMediaItem,
  getRealMp4DownloadUrl,
  buildServerMp4DownloadUrl,
  isDeadSampleMp4Url,
  isSampleFallbackStreamUrl,
  buildCleanDownloadFilename,
  getAudioDubLabel,
  getSubtitleLabel,
  mapSubtitleToPlayerCode,
  getYearFilterOptions,
  matchesYearFilter,
  type MediaItem,
  type MediaReview
} from './catalogLogic';
import {
  mapTmdbResultToMediaItem,
  mapTmdbSeasonEpisodes
} from '../services/tmdbApi';

const sampleItems: MediaItem[] = [
  {
    id: 'dune-part-two',
    tmdbId: 693134,
    imdbId: 'tt15239678',
    mediaType: 'movie',
    title: 'Duna: Parte Dois',
    originalTitle: 'Dune: Part Two',
    tagline: 'Vida longa aos guerreiros.',
    synopsis: 'Paul Atreides se une a Chani e aos Fremen.',
    releaseYear: 2024,
    rating: 8.8,
    voteCount: '6.4K',
    ageRating: '14',
    durationLabel: '2h 46min',
    genres: ['Ficção Científica', 'Aventura', 'Drama'],
    audioLabel: 'Dublado · Legendado',
    qualityLabel: '4K IMAX',
    director: 'Denis Villeneuve',
    cast: [{ name: 'Timothée Chalamet', character: 'Paul Atreides' }],
    posterPath: '/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
    backdropPath: '/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg',
    isTrending: true,
    streamUrl: 'https://example.com/dune2.mp4',
    artworkTheme: {
      primaryHex: '#1c1208',
      secondaryHex: '#45270d',
      accentHex: '#f59e0b',
      motif: 'dune'
    }
  },
  {
    id: 'severance-tv',
    tmdbId: 95396,
    imdbId: 'tt11280740',
    mediaType: 'tv',
    title: 'Ruptura',
    originalTitle: 'Severance',
    tagline: 'Equilíbrio entre vida e trabalho.',
    synopsis: 'Mark lidera uma equipe na Lumon Industries.',
    releaseYear: 2025,
    rating: 9.1,
    voteCount: '4.1K',
    ageRating: '16',
    durationLabel: '2 Temporadas',
    genres: ['Mistério', 'Ficção Científica', 'Suspense'],
    audioLabel: 'Dublado · Legendado',
    qualityLabel: '4K Dolby Vision',
    director: 'Ben Stiller',
    cast: [{ name: 'Adam Scott', character: 'Mark Scout' }],
    posterPath: '/p1L13540S2M1X9Y8Z7.jpg',
    backdropPath: '/84XPpjGvxNyExjSuLQe0SzioErt.jpg',
    isTrending: false,
    streamUrl: 'https://example.com/severance.mp4',
    artworkTheme: {
      primaryHex: '#071318',
      secondaryHex: '#0f2937',
      accentHex: '#38bdf8',
      motif: 'cyber'
    }
  },
  {
    id: 'tv-127532',
    tmdbId: 127532,
    imdbId: 'tt21209876',
    mediaType: 'tv',
    title: 'Solo Leveling',
    originalTitle: 'Ore dake Level Up na Ken',
    tagline: 'Erga-se das sombras.',
    synopsis: 'Sung Jinwoo se torna o único caçador capaz de subir de nível.',
    releaseYear: 2025,
    rating: 8.9,
    voteCount: '5.1K',
    ageRating: '16',
    durationLabel: '2 Temporadas',
    genres: ['Animes', 'Ação', 'Fantasia'],
    audioLabel: 'Dublado PT-BR · Japonês',
    qualityLabel: '4K Anime Master',
    director: 'Shunsuke Nakashige',
    cast: [{ name: 'Taito Ban', character: 'Sung Jinwoo' }],
    posterPath: '/geCRueV3ElhRTr0xtJuEWJt6dJ1.jpg',
    backdropPath: '/4Mt7WHox67uJ1yErwTBFcV8KWgG.jpg',
    isTrending: true,
    isAnime: true,
    rowCategory: 'anime',
    streamUrl: 'https://example.com/sololeveling.mp4',
    artworkTheme: {
      primaryHex: '#070b19',
      secondaryHex: '#151d3b',
      accentHex: '#38bdf8',
      motif: 'cyber'
    }
  },
  {
    id: 'tv-215720',
    tmdbId: 215720,
    imdbId: 'tt27668559',
    mediaType: 'tv',
    title: 'Rainha das Lágrimas',
    originalTitle: 'Nunmului Yeowang',
    tagline: 'Uma história de amor inesquecível em Seul.',
    synopsis: 'A herdeira de um império coreano e seu marido enfrentam uma grande reviravolta.',
    releaseYear: 2024,
    rating: 8.9,
    voteCount: '3.9K',
    ageRating: '14',
    durationLabel: '1 Temporada',
    genres: ['Doramas', 'Romance', 'Drama'],
    audioLabel: 'Dublado PT-BR · Coreano',
    qualityLabel: '4K Dolby Vision',
    director: 'Jang Young-woo',
    cast: [{ name: 'Kim Soo-hyun', character: 'Baek Hyun-woo' }],
    posterPath: '',
    backdropPath: '',
    isTrending: true,
    isDorama: true,
    originCountry: 'KR',
    streamingPlatform: 'Netflix',
    rowCategory: 'dorama',
    streamUrl: 'https://example.com/queenoftears.mp4',
    artworkTheme: {
      primaryHex: '#1c0c18',
      secondaryHex: '#461538',
      accentHex: '#fb7185',
      motif: 'throne'
    }
  }
];

test('buildTmdbImageUrl constructs valid TMDB image CDN URLs including w342 thumbnails', () => {
  assert.equal(
    buildTmdbImageUrl('/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg', 'w342'),
    'https://image.tmdb.org/t/p/w342/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg'
  );
  assert.equal(
    buildTmdbImageUrl('/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg', 'w500'),
    'https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg'
  );
  assert.equal(
    buildTmdbImageUrl('xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg', 'original'),
    'https://image.tmdb.org/t/p/original/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg'
  );
  assert.equal(buildTmdbImageUrl(''), '');
});

test('buildPlayerEmbedUrl generates clean ad-free VidRift movie and series endpoints with hide=server', () => {
  assert.equal(
    buildPlayerEmbedUrl({
      mediaType: 'movie',
      tmdbId: 693134,
      title: 'Duna: Parte Dois'
    }),
    'https://embed.vidrift.net/embed/movie/693134?title=Duna%3A%20Parte%20Dois&brand=CINEFLIX%20PRO&brandColor=e50914&hide=server&showTitle=1&exit=1'
  );

  assert.equal(
    buildPlayerEmbedUrl({
      mediaType: 'tv',
      tmdbId: 95396,
      season: 2,
      episode: 4
    }),
    'https://embed.vidrift.net/embed/tv/95396/2/4?brand=CINEFLIX%20PRO&brandColor=e50914&hide=server&showTitle=1&exit=1'
  );

  assert.equal(
    buildPlayerEmbedUrl({
      mediaType: 'movie',
      tmdbId: 558449,
      nativeStreamUrl: 'https://example.com/custom.mp4'
    }),
    'https://example.com/custom.mp4'
  );

  assert.equal(
    buildPlayerEmbedUrl({
      mediaType: 'movie',
      tmdbId: 693134,
      subtitleLang: 'pt-BR'
    }),
    'https://embed.vidrift.net/embed/movie/693134?brand=CINEFLIX%20PRO&brandColor=e50914&hide=server&showTitle=1&exit=1&sub=pt'
  );

  assert.equal(
    buildPlayerEmbedUrl({
      mediaType: 'tv',
      tmdbId: 95396,
      season: 1,
      episode: 2,
      subtitleLang: 'off'
    }),
    'https://embed.vidrift.net/embed/tv/95396/1/2?brand=CINEFLIX%20PRO&brandColor=e50914&hide=server&showTitle=1&exit=1&sub=off'
  );

  assert.equal(mapSubtitleToPlayerCode('pt-BR'), 'pt');
  assert.equal(mapSubtitleToPlayerCode('pt-PT'), 'pt');
  assert.equal(mapSubtitleToPlayerCode('en-US'), 'en');
  assert.equal(mapSubtitleToPlayerCode('off'), 'off');
  assert.equal(getAudioDubLabel('original'), 'Áudio Original (Multi-Áudio no Player)');
  assert.equal(getSubtitleLabel('pt-BR'), 'Legenda: Português');
  assert.equal(getSubtitleLabel('pt'), 'Legenda: Português');
  assert.equal(getSubtitleLabel('off'), 'Sem Legendas');

  assert.equal(
    isSampleFallbackStreamUrl(
      'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
    ),
    true
  );
  assert.equal(
    isSampleFallbackStreamUrl(
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4'
    ),
    true
  );
  assert.equal(
    isSampleFallbackStreamUrl('https://cdn.example.com/movies/duna2-1080p.mp4'),
    false
  );
});

test('filterMediaCatalog filters by tab (movie, tv, anime, mylist), genre, and search query', () => {
  const onlyMovies = filterMediaCatalog(sampleItems, {
    tab: 'movie',
    genre: 'Todos',
    query: '',
    watchlistIds: []
  });
  assert.equal(onlyMovies.length, 1);
  assert.equal(onlyMovies[0].id, 'dune-part-two');

  const onlyAnimes = filterMediaCatalog(sampleItems, {
    tab: 'anime',
    genre: 'Todos',
    query: '',
    watchlistIds: []
  });
  assert.equal(onlyAnimes.length, 1);
  assert.equal(onlyAnimes[0].title, 'Solo Leveling');
  assert.equal(isAnimeMediaItem(onlyAnimes[0]), true);
  assert.equal(isDoramaMediaItem(onlyAnimes[0]), false);

  const onlyDoramas = filterMediaCatalog(sampleItems, {
    tab: 'dorama',
    genre: 'Todos',
    query: '',
    watchlistIds: []
  });
  assert.equal(onlyDoramas.length, 1);
  assert.equal(onlyDoramas[0].title, 'Rainha das Lágrimas');
  assert.equal(isDoramaMediaItem(onlyDoramas[0]), true);

  const byDoramaGenre = filterMediaCatalog(sampleItems, {
    tab: 'all',
    genre: 'Doramas',
    query: '',
    watchlistIds: []
  });
  assert.equal(byDoramaGenre.length, 1);
  assert.equal(byDoramaGenre[0].id, 'tv-215720');

  const byTmdbId = filterMediaCatalog(sampleItems, {
    tab: 'all',
    genre: 'Todos',
    query: '95396',
    watchlistIds: []
  });
  assert.equal(byTmdbId.length, 1);
  assert.equal(byTmdbId[0].title, 'Ruptura');

  const myList = filterMediaCatalog(sampleItems, {
    tab: 'mylist',
    genre: 'Todos',
    query: '',
    watchlistIds: ['severance-tv']
  });
  assert.equal(myList.length, 1);
  assert.equal(myList[0].id, 'severance-tv');

  const streamingOnly = filterMediaCatalog(sampleItems, {
    tab: 'streaming',
    genre: 'Todos',
    query: '',
    watchlistIds: []
  });
  assert.equal(streamingOnly.length, 1);
  assert.equal(streamingOnly[0].streamingPlatform, 'Netflix');

  const byNetflix = filterMediaCatalog(sampleItems, {
    tab: 'all',
    genre: 'Todos',
    query: '',
    watchlistIds: [],
    streamingPlatform: 'Netflix'
  });
  assert.equal(byNetflix.length, 1);
  assert.equal(byNetflix[0].id, 'tv-215720');
});

test('formatEpisodeCode and calculateCompletionPercent return formatted values', () => {
  assert.equal(formatEpisodeCode(1, 5), 'T01 · E05');
  assert.equal(formatEpisodeCode(2, 10), 'T02 · E10');
  assert.equal(calculateCompletionPercent(45, 90), 50);
  assert.equal(calculateCompletionPercent(0, 0), 0);
});

test('estimateDownloadOptions and formatFileSize calculate realistic MB/GB download weights', () => {
  assert.equal(formatFileSize(750), '750 MB');
  assert.equal(formatFileSize(2048), '2 GB');

  const movieOptions = estimateDownloadOptions(sampleItems[0]);
  assert.equal(movieOptions.length, 3);
  assert.equal(movieOptions[0].qualityId, '720p');
  assert.equal(movieOptions[1].qualityId, '1080p');
  assert.equal(movieOptions[2].qualityId, '4k');
  assert.ok(movieOptions[2].sizeMB > movieOptions[1].sizeMB);
  assert.ok(movieOptions[1].sizeMB > movieOptions[0].sizeMB);

  const tvOptions = estimateDownloadOptions(sampleItems[1], 10);
  assert.ok(tvOptions[1].seasonPackSizeFormatted?.includes('GB'));
  assert.ok(getDefaultDownloadWeight(sampleItems[0]).includes('GB'));
});

test('MP4 real download URL & clean filename helpers avoid dead streams', () => {
  const mp4Url = getRealMp4DownloadUrl(sampleItems[0]);
  assert.equal(isDeadSampleMp4Url(mp4Url), false);
  assert.ok(mp4Url.startsWith('https://'));
  assert.ok(mp4Url.endsWith('.mp4'));

  const upgradedUrl = getRealMp4DownloadUrl({
    ...sampleItems[0],
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4'
  });
  assert.equal(isDeadSampleMp4Url(upgradedUrl), false);
  assert.ok(upgradedUrl.endsWith('.mp4'));

  const serverDownloadUrl = buildServerMp4DownloadUrl(
    sampleItems[0],
    'CINEFLIX_PRO_Duna_Parte_Dois_1080P.mp4'
  );
  assert.ok(serverDownloadUrl.startsWith('/api/media/download?'));
  assert.ok(serverDownloadUrl.includes('filename=CINEFLIX_PRO_Duna_Parte_Dois_1080P.mp4'));

  assert.equal(
    buildCleanDownloadFilename({
      item: sampleItems[0],
      qualityId: '1080p'
    }),
    'CINEFLIX_PRO_Duna_Parte_Dois_1080P.mp4'
  );
  assert.equal(
    buildCleanDownloadFilename({
      item: sampleItems[1],
      qualityId: '720p',
      season: 2,
      episode: 4
    }),
    'CINEFLIX_PRO_Ruptura_T02E04_720P.mp4'
  );
});

test('calculateMediaRatingSummary and sortReviewsByNewest compute 1-5 star averages and sort comments', () => {
  const sampleReviews: MediaReview[] = [
    {
      id: 'rev-1',
      mediaId: 'dune-part-two',
      tmdbId: 693134,
      mediaType: 'movie',
      mediaTitle: 'Duna: Parte Dois',
      userId: 'u1',
      userName: 'Carlos',
      userAvatarId: 'crimson',
      stars: 5,
      comment: 'Excelente filme em 4K!',
      createdAt: '2026-11-08T01:00:00.000Z'
    },
    {
      id: 'rev-2',
      mediaId: 'dune-part-two',
      tmdbId: 693134,
      mediaType: 'movie',
      mediaTitle: 'Duna: Parte Dois',
      userId: 'u2',
      userName: 'Ana',
      userAvatarId: 'gold',
      stars: 4,
      comment: 'Fotografia impecável.',
      createdAt: '2026-11-08T05:00:00.000Z'
    }
  ];

  const summary = calculateMediaRatingSummary(sampleReviews);
  assert.equal(summary.totalReviews, 2);
  assert.equal(summary.averageStars, 4.5);
  assert.equal(summary.starDistribution[5], 1);
  assert.equal(summary.starDistribution[4], 1);
  assert.equal(summary.starDistribution[3], 0);

  const sorted = sortReviewsByNewest(sampleReviews);
  assert.equal(sorted[0].id, 'rev-2');
  assert.equal(sorted[1].id, 'rev-1');
});

test('mapTmdbResultToMediaItem and mapTmdbSeasonEpisodes normalize live TMDB payloads', () => {
  const mapped = mapTmdbResultToMediaItem(
    {
      id: 558449,
      media_type: 'movie',
      title: 'Gladiador II',
      original_title: 'Gladiator II',
      overview: 'Anos após testemunhar a morte de Maximus.',
      release_date: '2024-11-13',
      vote_average: 7.42,
      vote_count: 2400,
      runtime: 148,
      poster_path: '/2cxhvwyEwRlysAmRH4iodkvo0z5.jpg',
      backdrop_path: '/euYIwmwkmz95mnXvufEmbL6ovhZ.jpg',
      genre_ids: [28, 12, 18]
    },
    'movie',
    true
  );

  assert.equal(mapped.tmdbId, 558449);
  assert.equal(mapped.title, 'Gladiador II');
  assert.equal(mapped.releaseYear, 2024);
  assert.equal(mapped.durationLabel, '2h 28min');
  assert.deepEqual(mapped.genres, ['Ação', 'Aventura', 'Drama']);

  const episodes = mapTmdbSeasonEpisodes({
    season_number: 1,
    name: 'Temporada 1',
    episodes: [
      {
        episode_number: 1,
        name: 'Piloto Oficial',
        runtime: 59,
        overview: 'Episódio de estreia.',
        air_date: '2025-01-10',
        still_path: '/still1.jpg'
      }
    ]
  });
  assert.equal(episodes.length, 1);
  assert.equal(episodes[0].title, 'Piloto Oficial');
  assert.equal(episodes[0].durationMinutes, 59);
});

test('getYearFilterOptions, matchesYearFilter and filterMediaCatalog support upcoming & multi-year filters', () => {
  const options = getYearFilterOptions(2026);
  assert.equal(options[0].id, 'all');
  assert.equal(options[1].id, 'next_year');
  assert.equal(options[1].label, 'Ano Que Vem (2027+)');
  assert.equal(options.some((o) => o.id === 'decade_2010s'), true);

  const upcomingAnime: MediaItem = {
    ...sampleItems[2],
    id: 'anime-2027',
    tmdbId: 999001,
    title: 'Solo Leveling: Próxima Saga',
    releaseYear: 2027,
    isUpcoming: true,
    rowCategory: 'upcoming'
  };

  const classicMovie: MediaItem = {
    ...sampleItems[0],
    id: 'classic-2004',
    tmdbId: 999002,
    title: 'Clássico 2004',
    releaseYear: 2004,
    isUpcoming: false
  };

  const extendedCatalog = [...sampleItems, upcomingAnime, classicMovie];

  assert.equal(matchesYearFilter(upcomingAnime, 'next_year', 2026), true);
  assert.equal(matchesYearFilter(classicMovie, 'next_year', 2026), false);
  assert.equal(matchesYearFilter(classicMovie, 'classic', 2026), true);

  const upcomingResults = filterMediaCatalog(extendedCatalog, {
    tab: 'upcoming',
    genre: 'Todos',
    query: '',
    watchlistIds: [],
    referenceYear: 2026
  });
  assert.equal(upcomingResults.some((i) => i.id === 'anime-2027'), true);
  assert.equal(upcomingResults.some((i) => i.id === 'classic-2004'), false);

  const nextYearResults = filterMediaCatalog(extendedCatalog, {
    tab: 'all',
    genre: 'Todos',
    query: '',
    watchlistIds: [],
    yearFilter: 'next_year',
    referenceYear: 2026
  });
  assert.deepEqual(
    nextYearResults.map((i) => i.id),
    ['anime-2027']
  );

  const classicResults = filterMediaCatalog(extendedCatalog, {
    tab: 'all',
    genre: 'Todos',
    query: '',
    watchlistIds: [],
    yearFilter: 'classic',
    referenceYear: 2026
  });
  assert.deepEqual(
    classicResults.map((i) => i.id),
    ['classic-2004']
  );
});

