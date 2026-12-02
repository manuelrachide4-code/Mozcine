import {
  normalizeApiFootballDetails,
  normalizeApiFootballFixtures,
  normalizeApiFootballStandings,
  type FootballFixture,
  type FootballFixtureDetails,
  type FootballStandingRow
} from '../utils/footballLogic';

export interface FootballFixturesResult {
  configured: boolean;
  cached: boolean;
  fixtures: FootballFixture[];
  error: string | null;
}

export interface FootballStandingsResult {
  configured: boolean;
  cached: boolean;
  standings: FootballStandingRow[];
  error: string | null;
}

export interface FootballDetailsResult {
  configured: boolean;
  cached: boolean;
  details: FootballFixtureDetails | null;
  error: string | null;
}

export async function fetchFootballFixtures(params: {
  mode: 'live' | 'today' | 'date';
  date?: string;
  leagueId?: number | null;
}): Promise<FootballFixturesResult> {
  const qs = new URLSearchParams({ mode: params.mode });
  if (params.mode === 'date' && params.date) {
    qs.set('date', params.date);
  }
  if (params.leagueId && params.mode !== 'live') {
    qs.set('league', String(params.leagueId));
  }

  const res = await fetch(`/api/football/fixtures?${qs.toString()}`);
  const data = (await res.json()) as {
    configured?: boolean;
    cached?: boolean;
    fixtures?: unknown;
    error?: string | null;
  };

  return {
    configured: Boolean(data.configured),
    cached: Boolean(data.cached),
    fixtures: normalizeApiFootballFixtures(data.fixtures),
    error: data.error || null
  };
}

export async function fetchFootballStandings(
  leagueId: number,
  season: number
): Promise<FootballStandingsResult> {
  const qs = new URLSearchParams({
    league: String(leagueId),
    season: String(season)
  });

  const res = await fetch(`/api/football/standings?${qs.toString()}`);
  const data = (await res.json()) as {
    configured?: boolean;
    cached?: boolean;
    standings?: unknown;
    error?: string | null;
  };

  return {
    configured: Boolean(data.configured),
    cached: Boolean(data.cached),
    standings: normalizeApiFootballStandings(data.standings),
    error: data.error || null
  };
}

export async function fetchFootballFixtureDetails(
  fixtureId: number
): Promise<FootballDetailsResult> {
  const qs = new URLSearchParams({ id: String(fixtureId) });
  const res = await fetch(`/api/football/fixture-details?${qs.toString()}`);
  const data = (await res.json()) as {
    configured?: boolean;
    cached?: boolean;
    details?: unknown;
    error?: string | null;
  };

  return {
    configured: Boolean(data.configured),
    cached: Boolean(data.cached),
    details: normalizeApiFootballDetails(data.details),
    error: data.error || null
  };
}
