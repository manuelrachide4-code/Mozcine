export interface FootballLeaguePreset {
  id: number;
  name: string;
  country: string;
  shortLabel: string;
  priority: number;
}

export const POPULAR_FOOTBALL_LEAGUES: readonly FootballLeaguePreset[] = [
  { id: 2, name: 'UEFA Champions League', country: 'Europa', shortLabel: 'Champions', priority: 100 },
  { id: 39, name: 'Premier League', country: 'Inglaterra', shortLabel: 'Premier League', priority: 95 },
  { id: 140, name: 'La Liga', country: 'Espanha', shortLabel: 'La Liga', priority: 90 },
  { id: 94, name: 'Liga Portugal Betclic', country: 'Portugal', shortLabel: 'Liga Portugal', priority: 88 },
  { id: 71, name: 'Brasileirão Série A', country: 'Brasil', shortLabel: 'Brasileirão', priority: 85 },
  { id: 135, name: 'Serie A', country: 'Itália', shortLabel: 'Serie A', priority: 80 },
  { id: 78, name: 'Bundesliga', country: 'Alemanha', shortLabel: 'Bundesliga', priority: 75 },
  { id: 61, name: 'Ligue 1', country: 'França', shortLabel: 'Ligue 1', priority: 70 },
  { id: 3, name: 'UEFA Europa League', country: 'Europa', shortLabel: 'Europa League', priority: 68 }
];

export interface FootballTeam {
  id: number;
  name: string;
  logo: string;
  winner: boolean | null;
}

export interface FootballLeagueInfo {
  id: number;
  name: string;
  country: string;
  logo: string;
  flag: string | null;
  season: number;
  round: string;
}

export interface FootballFixture {
  id: number;
  dateIso: string;
  timestamp: number;
  statusShort: string;
  statusLong: string;
  elapsed: number | null;
  venueName: string;
  venueCity: string;
  referee: string | null;
  league: FootballLeagueInfo;
  home: FootballTeam;
  away: FootballTeam;
  goalsHome: number | null;
  goalsAway: number | null;
  halftimeHome: number | null;
  halftimeAway: number | null;
}

export interface FootballMatchEvent {
  elapsed: number;
  extra: number | null;
  teamId: number;
  teamName: string;
  playerName: string;
  assistName: string | null;
  type: string;
  detail: string;
}

export interface FootballStatRow {
  label: string;
  homeValue: string;
  awayValue: string;
  homePercent: number;
  awayPercent: number;
}

export interface FootballLineupTeam {
  teamId: number;
  teamName: string;
  teamLogo: string;
  formation: string;
  coachName: string;
  startXI: { number: number | null; name: string; pos: string }[];
  substitutes: { number: number | null; name: string; pos: string }[];
}

export interface FootballFixtureDetails {
  fixture: FootballFixture;
  events: FootballMatchEvent[];
  statistics: FootballStatRow[];
  lineups: FootballLineupTeam[];
}

export interface FootballStandingRow {
  rank: number;
  teamId: number;
  teamName: string;
  teamLogo: string;
  points: number;
  played: number;
  win: number;
  draw: number;
  loss: number;
  goalsFor: number;
  goalsAgainst: number;
  goalsDiff: number;
  form: string;
  description: string | null;
}

export interface FootballLeagueGroup {
  league: FootballLeagueInfo;
  fixtures: FootballFixture[];
  hasLive: boolean;
  priority: number;
}

const LIVE_STATUS_CODES = new Set([
  '1H',
  'HT',
  '2H',
  'ET',
  'BT',
  'P',
  'SUSP',
  'INT',
  'LIVE'
]);

const FINISHED_STATUS_CODES = new Set(['FT', 'AET', 'PEN']);

export function isLiveMatchStatus(statusShort: string): boolean {
  return LIVE_STATUS_CODES.has((statusShort || '').trim().toUpperCase());
}

export function isFinishedMatchStatus(statusShort: string): boolean {
  return FINISHED_STATUS_CODES.has((statusShort || '').trim().toUpperCase());
}

export function formatMatchKickoffTime(dateIso: string): string {
  const parsed = new Date(dateIso);
  if (Number.isNaN(parsed.getTime())) return '--:--';
  return parsed.toLocaleTimeString('pt-PT', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatMatchStatusLabel(
  statusShort: string,
  elapsed: number | null,
  dateIso: string
): string {
  const code = (statusShort || '').trim().toUpperCase();
  if (code === 'HT') return 'INTERVALO';
  if (code === 'BT') return 'PAUSA PROL.';
  if (code === 'P') return 'PÊNALTIS';
  if (code === 'SUSP') return 'SUSPENSO';
  if (code === 'INT') return 'INTERROMPIDO';
  if (isLiveMatchStatus(code)) {
    return elapsed !== null && Number.isFinite(elapsed)
      ? `AO VIVO · ${elapsed}'`
      : 'AO VIVO';
  }
  if (code === 'FT') return 'ENCERRADO';
  if (code === 'AET') return 'APÓS PROL.';
  if (code === 'PEN') return 'PÊNALTIS (FIM)';
  if (code === 'PST') return 'ADIADO';
  if (code === 'CANC') return 'CANCELADO';
  if (code === 'ABD') return 'ABANDONADO';
  return formatMatchKickoffTime(dateIso);
}

export function getLeaguePriority(leagueId: number): number {
  const preset = POPULAR_FOOTBALL_LEAGUES.find((l) => l.id === leagueId);
  return preset ? preset.priority : 10;
}

export function filterFootballFixtures(
  fixtures: FootballFixture[],
  options: {
    search?: string;
    leagueId?: number | null;
    onlyLive?: boolean;
  }
): FootballFixture[] {
  const query = (options.search || '').trim().toLowerCase();
  const targetLeague = options.leagueId ?? null;
  const onlyLive = Boolean(options.onlyLive);

  return fixtures.filter((f) => {
    if (onlyLive && !isLiveMatchStatus(f.statusShort)) return false;
    if (targetLeague !== null && f.league.id !== targetLeague) return false;
    if (query) {
      const hay = [
        f.home.name,
        f.away.name,
        f.league.name,
        f.league.country,
        f.venueCity
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

export function groupFixturesByLeague(
  fixtures: FootballFixture[]
): FootballLeagueGroup[] {
  const groupsMap = new Map<number, FootballLeagueGroup>();

  for (const fx of fixtures) {
    const existing = groupsMap.get(fx.league.id);
    const live = isLiveMatchStatus(fx.statusShort);
    if (existing) {
      existing.fixtures.push(fx);
      if (live) existing.hasLive = true;
    } else {
      groupsMap.set(fx.league.id, {
        league: fx.league,
        fixtures: [fx],
        hasLive: live,
        priority: getLeaguePriority(fx.league.id)
      });
    }
  }

  return Array.from(groupsMap.values())
    .map((group) => ({
      ...group,
      fixtures: [...group.fixtures].sort((a, b) => {
        const aLive = isLiveMatchStatus(a.statusShort) ? 1 : 0;
        const bLive = isLiveMatchStatus(b.statusShort) ? 1 : 0;
        if (bLive !== aLive) return bLive - aLive;
        return a.timestamp - b.timestamp;
      })
    }))
    .sort((a, b) => {
      if (a.hasLive !== b.hasLive) return a.hasLive ? -1 : 1;
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.league.name.localeCompare(b.league.name, 'pt');
    });
}

function safeNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function safeString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

export function normalizeApiFootballFixtures(rawList: unknown): FootballFixture[] {
  if (!Array.isArray(rawList)) return [];

  const result: FootballFixture[] = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const fixtureObj = (item.fixture || {}) as Record<string, unknown>;
    const statusObj = (fixtureObj.status || {}) as Record<string, unknown>;
    const venueObj = (fixtureObj.venue || {}) as Record<string, unknown>;
    const leagueObj = (item.league || {}) as Record<string, unknown>;
    const teamsObj = (item.teams || {}) as Record<string, unknown>;
    const homeObj = (teamsObj.home || {}) as Record<string, unknown>;
    const awayObj = (teamsObj.away || {}) as Record<string, unknown>;
    const goalsObj = (item.goals || {}) as Record<string, unknown>;
    const scoreObj = (item.score || {}) as Record<string, unknown>;
    const halftimeObj = (scoreObj.halftime || {}) as Record<string, unknown>;

    const id = safeNumber(fixtureObj.id);
    if (!id) continue;

    result.push({
      id,
      dateIso: safeString(fixtureObj.date),
      timestamp: safeNumber(fixtureObj.timestamp) || 0,
      statusShort: safeString(statusObj.short, 'NS'),
      statusLong: safeString(statusObj.long, 'Agendado'),
      elapsed: safeNumber(statusObj.elapsed),
      venueName: safeString(venueObj.name, 'Estádio Oficial'),
      venueCity: safeString(venueObj.city),
      referee: typeof fixtureObj.referee === 'string' ? fixtureObj.referee : null,
      league: {
        id: safeNumber(leagueObj.id) || 0,
        name: safeString(leagueObj.name, 'Competição'),
        country: safeString(leagueObj.country, 'Internacional'),
        logo: safeString(leagueObj.logo),
        flag: typeof leagueObj.flag === 'string' ? leagueObj.flag : null,
        season: safeNumber(leagueObj.season) || new Date().getFullYear(),
        round: safeString(leagueObj.round)
      },
      home: {
        id: safeNumber(homeObj.id) || 0,
        name: safeString(homeObj.name, 'Casa'),
        logo: safeString(homeObj.logo),
        winner: typeof homeObj.winner === 'boolean' ? homeObj.winner : null
      },
      away: {
        id: safeNumber(awayObj.id) || 0,
        name: safeString(awayObj.name, 'Visitante'),
        logo: safeString(awayObj.logo),
        winner: typeof awayObj.winner === 'boolean' ? awayObj.winner : null
      },
      goalsHome: safeNumber(goalsObj.home),
      goalsAway: safeNumber(goalsObj.away),
      halftimeHome: safeNumber(halftimeObj.home),
      halftimeAway: safeNumber(halftimeObj.away)
    });
  }

  return result;
}

const STAT_LABEL_TRANSLATIONS: Record<string, string> = {
  'Ball Possession': 'Posse de Bola',
  'Total Shots': 'Total de Finalizações',
  'Shots on Goal': 'Chutes no Gol',
  'Shots off Goal': 'Chutes para Fora',
  'Corner Kicks': 'Escanteios',
  Fouls: 'Faltas',
  'Yellow Cards': 'Cartões Amarelos',
  'Red Cards': 'Cartões Vermelhos',
  Offsides: 'Impedimentos',
  'Goalkeeper Saves': 'Defesas do Goleiro',
  'Total passes': 'Passes Totais',
  'Passes %': 'Precisão de Passes'
};

function parseStatNumeric(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const n = parseFloat(val.replace('%', '').trim());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function normalizeApiFootballDetails(
  rawList: unknown
): FootballFixtureDetails | null {
  const fixtures = normalizeApiFootballFixtures(rawList);
  if (fixtures.length === 0 || !Array.isArray(rawList) || !rawList[0]) {
    return null;
  }

  const root = rawList[0] as Record<string, unknown>;
  const fixture = fixtures[0];

  const eventsRaw = Array.isArray(root.events) ? root.events : [];
  const events: FootballMatchEvent[] = eventsRaw
    .map((ev): FootballMatchEvent | null => {
      if (!ev || typeof ev !== 'object') return null;
      const e = ev as Record<string, unknown>;
      const timeObj = (e.time || {}) as Record<string, unknown>;
      const teamObj = (e.team || {}) as Record<string, unknown>;
      const playerObj = (e.player || {}) as Record<string, unknown>;
      const assistObj = (e.assist || {}) as Record<string, unknown>;
      return {
        elapsed: safeNumber(timeObj.elapsed) || 0,
        extra: safeNumber(timeObj.extra),
        teamId: safeNumber(teamObj.id) || 0,
        teamName: safeString(teamObj.name),
        playerName: safeString(playerObj.name, 'Jogador'),
        assistName: typeof assistObj.name === 'string' ? assistObj.name : null,
        type: safeString(e.type),
        detail: safeString(e.detail)
      };
    })
    .filter((v): v is FootballMatchEvent => v !== null);

  const statsRaw = Array.isArray(root.statistics) ? root.statistics : [];
  const statistics: FootballStatRow[] = [];
  if (statsRaw.length >= 2) {
    const homeStatsObj = statsRaw[0] as Record<string, unknown>;
    const awayStatsObj = statsRaw[1] as Record<string, unknown>;
    const homeArr = Array.isArray(homeStatsObj.statistics)
      ? (homeStatsObj.statistics as Record<string, unknown>[])
      : [];
    const awayArr = Array.isArray(awayStatsObj.statistics)
      ? (awayStatsObj.statistics as Record<string, unknown>[])
      : [];

    for (const hStat of homeArr) {
      const statType = safeString(hStat.type);
      if (!statType) continue;
      const aStat = awayArr.find((a) => safeString(a.type) === statType);
      const hValRaw = hStat.value ?? 0;
      const aValRaw = aStat?.value ?? 0;
      const hNum = parseStatNumeric(hValRaw);
      const aNum = parseStatNumeric(aValRaw);
      const total = hNum + aNum;
      const homePercent = total > 0 ? Math.round((hNum / total) * 100) : 50;
      const awayPercent = total > 0 ? 100 - homePercent : 50;

      statistics.push({
        label: STAT_LABEL_TRANSLATIONS[statType] || statType,
        homeValue: String(hValRaw ?? '0'),
        awayValue: String(aValRaw ?? '0'),
        homePercent,
        awayPercent
      });
    }
  }

  const lineupsRaw = Array.isArray(root.lineups) ? root.lineups : [];
  const lineups: FootballLineupTeam[] = lineupsRaw.map((lu) => {
    const l = (lu || {}) as Record<string, unknown>;
    const teamObj = (l.team || {}) as Record<string, unknown>;
    const coachObj = (l.coach || {}) as Record<string, unknown>;
    const mapPlayers = (arr: unknown) =>
      Array.isArray(arr)
        ? arr.map((p) => {
            const pObj = ((p as Record<string, unknown>)?.player || {}) as Record<
              string,
              unknown
            >;
            return {
              number: safeNumber(pObj.number),
              name: safeString(pObj.name, 'Jogador'),
              pos: safeString(pObj.pos)
            };
          })
        : [];
    return {
      teamId: safeNumber(teamObj.id) || 0,
      teamName: safeString(teamObj.name, 'Equipa'),
      teamLogo: safeString(teamObj.logo),
      formation: safeString(l.formation, '—'),
      coachName: safeString(coachObj.name, 'Técnico'),
      startXI: mapPlayers(l.startXI),
      substitutes: mapPlayers(l.substitutes)
    };
  });

  return { fixture, events, statistics, lineups };
}

export function normalizeApiFootballStandings(
  rawList: unknown
): FootballStandingRow[] {
  if (!Array.isArray(rawList) || !rawList[0]) return [];
  const root = rawList[0] as Record<string, unknown>;
  const leagueObj = (root.league || {}) as Record<string, unknown>;
  const standingsNested = Array.isArray(leagueObj.standings)
    ? (leagueObj.standings as unknown[])
    : [];
  const tableRows = Array.isArray(standingsNested[0])
    ? (standingsNested[0] as Record<string, unknown>[])
    : [];

  return tableRows.map((row) => {
    const teamObj = (row.team || {}) as Record<string, unknown>;
    const allObj = (row.all || {}) as Record<string, unknown>;
    const goalsObj = (allObj.goals || {}) as Record<string, unknown>;
    return {
      rank: safeNumber(row.rank) || 0,
      teamId: safeNumber(teamObj.id) || 0,
      teamName: safeString(teamObj.name, 'Clube'),
      teamLogo: safeString(teamObj.logo),
      points: safeNumber(row.points) || 0,
      played: safeNumber(allObj.played) || 0,
      win: safeNumber(allObj.win) || 0,
      draw: safeNumber(allObj.draw) || 0,
      loss: safeNumber(allObj.loss) || 0,
      goalsFor: safeNumber(goalsObj.for) || 0,
      goalsAgainst: safeNumber(goalsObj.against) || 0,
      goalsDiff: safeNumber(row.goalsDiff) || 0,
      form: safeString(row.form),
      description: typeof row.description === 'string' ? row.description : null
    };
  });
}
