import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  ChevronRight,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Shield,
  Trophy,
  Users,
  X,
  ArrowLeft,
  KeyRound
} from 'lucide-react';
import {
  fetchFootballFixtureDetails,
  fetchFootballFixtures,
  fetchFootballStandings
} from '../services/footballApi';
import {
  filterFootballFixtures,
  formatMatchStatusLabel,
  groupFixturesByLeague,
  isLiveMatchStatus,
  POPULAR_FOOTBALL_LEAGUES,
  type FootballFixture,
  type FootballFixtureDetails,
  type FootballStandingRow
} from '../utils/footballLogic';

type FootballViewMode = 'live' | 'today' | 'date' | 'standings';

interface FootballHubProps {
  onBackToCatalog: () => void;
}

const TeamCrest: React.FC<{ logo: string; name: string; size?: 'sm' | 'md' | 'lg' }> = ({
  logo,
  name,
  size = 'md'
}) => {
  const [imgError, setImgError] = useState(false);
  const dimClass =
    size === 'lg'
      ? 'w-12 h-12 sm:w-14 sm:h-14'
      : size === 'sm'
      ? 'w-5 h-5'
      : 'w-7 h-7 sm:w-8 sm:h-8';

  if (!logo || imgError) {
    return (
      <span
        className={`${dimClass} rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center text-[10px] font-black text-zinc-300 shrink-0 uppercase`}
      >
        {name.slice(0, 2)}
      </span>
    );
  }

  return (
    <img
      src={logo}
      alt={name}
      loading="lazy"
      onError={() => setImgError(true)}
      className={`${dimClass} object-contain shrink-0 drop-shadow`}
    />
  );
};

export const FootballHub: React.FC<FootballHubProps> = ({ onBackToCatalog }) => {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [mode, setMode] = useState<FootballViewMode>('live');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [selectedLeagueId, setSelectedLeagueId] = useState<number | null>(null);
  const [standingsLeagueId, setStandingsLeagueId] = useState<number>(39);
  const [standingsSeason, setStandingsSeason] = useState<number>(2024);
  const [teamQuery, setTeamQuery] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isConfigured, setIsConfigured] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fixtures, setFixtures] = useState<FootballFixture[]>([]);
  const [standings, setStandings] = useState<FootballStandingRow[]>([]);

  const [selectedFixture, setSelectedFixture] = useState<FootballFixture | null>(null);
  const [detailsTab, setDetailsTab] = useState<'events' | 'stats' | 'lineups'>('events');
  const [fixtureDetails, setFixtureDetails] = useState<FootballFixtureDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      if (mode === 'standings') {
        const res = await fetchFootballStandings(standingsLeagueId, standingsSeason);
        setIsConfigured(res.configured);
        setStandings(res.standings);
        if (res.configured && res.error) {
          setErrorMsg(res.error);
        }
      } else {
        const res = await fetchFootballFixtures({
          mode,
          date: selectedDate,
          leagueId: mode === 'live' ? null : selectedLeagueId
        });
        setIsConfigured(res.configured);
        setFixtures(res.fixtures);
        if (res.configured && res.error) {
          setErrorMsg(res.error);
        }
      }
    } catch {
      setErrorMsg('Falha de conexão ao consultar os jogos em tempo real.');
    } finally {
      setIsLoading(false);
    }
  }, [mode, selectedDate, selectedLeagueId, standingsLeagueId, standingsSeason]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenFixtureDetails = async (fixture: FootballFixture) => {
    setSelectedFixture(fixture);
    setDetailsTab('events');
    setFixtureDetails(null);
    setIsLoadingDetails(true);
    try {
      const res = await fetchFootballFixtureDetails(fixture.id);
      if (res.details) {
        setFixtureDetails(res.details);
      }
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const filteredFixtures = useMemo(
    () =>
      filterFootballFixtures(fixtures, {
        search: teamQuery,
        leagueId: selectedLeagueId,
        onlyLive: mode === 'live'
      }),
    [fixtures, teamQuery, selectedLeagueId, mode]
  );

  const leagueGroups = useMemo(
    () => groupFixturesByLeague(filteredFixtures),
    [filteredFixtures]
  );

  const liveCount = useMemo(
    () => fixtures.filter((f) => isLiveMatchStatus(f.statusShort)).length,
    [fixtures]
  );

  return (
    <section
      aria-label="Central de Futebol Ao Vivo API-Football"
      className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6"
    >
      {/* Top Hero Header */}
      <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#081a12] via-[#09090d] to-[#11080b] border border-emerald-500/25 p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={onBackToCatalog}
                className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar ao Catálogo</span>
              </button>
              <span className="text-zinc-600">·</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400 uppercase tracking-widest font-black">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                API-Football v3 Oficial
              </span>
              {liveCount > 0 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span className="text-white font-bold tabular-nums">
                    {liveCount} {liveCount === 1 ? 'jogo ao vivo' : 'jogos ao vivo'}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
              <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-400 shrink-0" />
              <span>Futebol em Tempo Real & Tabelas</span>
            </h1>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
              Placares ao vivo, jogos do dia, eventos minuto a minuto, estatísticas e classificações das principais ligas via <span className="text-zinc-200 font-semibold">v3.football.api-sports.io</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black font-black text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-[0_0_20px_rgba(16,185,129,0.25)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Atualizar Placares</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mode Switcher + Search + Date/Season Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#0a0a0e] border border-white/[0.08] rounded-2xl p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('live')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
              mode === 'live'
                ? 'bg-emerald-500 text-black border-emerald-400'
                : 'bg-white/[0.04] text-zinc-300 hover:text-white border-white/10'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Ao Vivo</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('today')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
              mode === 'today'
                ? 'bg-[#E50914] text-white border-[#E50914]'
                : 'bg-white/[0.04] text-zinc-300 hover:text-white border-white/10'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Jogos de Hoje</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('date')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
              mode === 'date'
                ? 'bg-[#E50914] text-white border-[#E50914]'
                : 'bg-white/[0.04] text-zinc-300 hover:text-white border-white/10'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Por Data</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('standings')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
              mode === 'standings'
                ? 'bg-amber-400 text-black border-amber-300'
                : 'bg-white/[0.04] text-zinc-300 hover:text-white border-white/10'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Classificação</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'date' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 bg-white/[0.04] border border-white/10 rounded-xl px-2.5 py-1.5">
              <span className="sr-only">Escolher data dos jogos</span>
              <input
                type="date"
                aria-label="Escolher data dos jogos"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
              />
            </label>
          )}

          {mode === 'standings' ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Selecionar Liga da Classificação"
                value={standingsLeagueId}
                onChange={(e) => setStandingsLeagueId(Number(e.target.value))}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                {POPULAR_FOOTBALL_LEAGUES.map((lg) => (
                  <option key={lg.id} value={lg.id} className="bg-zinc-950 text-white">
                    {lg.name} ({lg.country})
                  </option>
                ))}
              </select>

              <select
                aria-label="Selecionar Temporada"
                value={standingsSeason}
                onChange={(e) => setStandingsSeason(Number(e.target.value))}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                {[2026, 2025, 2024, 2023].map((yr) => (
                  <option key={yr} value={yr} className="bg-zinc-950 text-white">
                    Temporada {yr}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Filtrar clube, liga ou país"
                value={teamQuery}
                onChange={(e) => setTeamQuery(e.target.value)}
                placeholder="Buscar time ou liga (ex: Arsenal, Benfica)..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
              />
            </div>
          )}
        </div>
      </div>

      {/* Quick League Filter Bar (for Matches Views) */}
      {mode !== 'standings' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedLeagueId(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
              selectedLeagueId === null
                ? 'bg-white text-black border-white'
                : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:text-white'
            }`}
          >
            Todas as Ligas
          </button>
          {POPULAR_FOOTBALL_LEAGUES.map((lg) => (
            <button
              key={lg.id}
              type="button"
              onClick={() =>
                setSelectedLeagueId((prev) => (prev === lg.id ? null : lg.id))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                selectedLeagueId === lg.id
                  ? 'bg-emerald-500 text-black border-emerald-400'
                  : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:text-white'
              }`}
            >
              {lg.shortLabel}
            </button>
          ))}
        </div>
      )}

      {/* Honest Server Setup Notice if API_FOOTBALL_KEY is not configured in Secrets */}
      {!isConfigured && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-5 sm:p-6 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 flex-1">
              <h2 className="text-sm sm:text-base font-black text-amber-200">
                Conecte sua chave da API-Football nos Segredos do Projeto
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                O proxy seguro do servidor (<code className="text-amber-300">/api/football/*</code>) já está pronto para buscar jogos ao vivo, escalações e tabelas em <code className="text-amber-300">https://v3.football.api-sports.io/</code>. Para ativar os dados reais sem expor a chave no navegador, adicione a variável <strong className="text-white">API_FOOTBALL_KEY</strong> em <strong className="text-white">Settings → Secrets</strong> com a sua chave da API-Sports e clique em Atualizar.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Verificar Conexão Novamente</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upstream Error Banner */}
      {isConfigured && errorMsg && (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 text-xs sm:text-sm text-red-200 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-white font-bold text-xs cursor-pointer shrink-0"
          >
            Tentar Novamente
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 rounded-2xl bg-white/[0.03] border border-white/[0.06] animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Standings View */}
      {!isLoading && isConfigured && mode === 'standings' && (
        <div className="rounded-2xl bg-[#09090d] border border-white/[0.08] overflow-hidden">
          {standings.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm text-zinc-400">
              Nenhuma tabela encontrada para esta liga/temporada no plano atual. Experimente selecionar a temporada 2024 ou outra liga.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.02] text-[10px] uppercase tracking-wider text-zinc-400">
                    <th className="py-3 px-3 w-10 text-center">#</th>
                    <th className="py-3 px-3">Clube</th>
                    <th className="py-3 px-2.5 text-center font-black text-white">PTS</th>
                    <th className="py-3 px-2.5 text-center">J</th>
                    <th className="py-3 px-2.5 text-center">V</th>
                    <th className="py-3 px-2.5 text-center">E</th>
                    <th className="py-3 px-2.5 text-center">D</th>
                    <th className="py-3 px-2.5 text-center hidden sm:table-cell">GP:GC</th>
                    <th className="py-3 px-2.5 text-center">SG</th>
                    <th className="py-3 px-3 hidden md:table-cell">Forma</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {standings.map((row) => (
                    <tr
                      key={row.teamId}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 px-3 text-center font-bold tabular-nums text-zinc-300">
                        {row.rank}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TeamCrest logo={row.teamLogo} name={row.teamName} size="sm" />
                          <span className="font-semibold text-white truncate">
                            {row.teamName}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-black text-emerald-400 tabular-nums">
                        {row.points}
                      </td>
                      <td className="py-2.5 px-2.5 text-center text-zinc-300 tabular-nums">
                        {row.played}
                      </td>
                      <td className="py-2.5 px-2.5 text-center text-zinc-300 tabular-nums">
                        {row.win}
                      </td>
                      <td className="py-2.5 px-2.5 text-center text-zinc-400 tabular-nums">
                        {row.draw}
                      </td>
                      <td className="py-2.5 px-2.5 text-center text-zinc-400 tabular-nums">
                        {row.loss}
                      </td>
                      <td className="py-2.5 px-2.5 text-center text-zinc-400 tabular-nums hidden sm:table-cell">
                        {row.goalsFor}:{row.goalsAgainst}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-semibold text-zinc-200 tabular-nums">
                        {row.goalsDiff > 0 ? `+${row.goalsDiff}` : row.goalsDiff}
                      </td>
                      <td className="py-2.5 px-3 hidden md:table-cell">
                        <div className="flex items-center gap-1">
                          {row.form.split('').map((ch, idx) => (
                            <span
                              key={idx}
                              className={`w-4 h-4 rounded text-[9px] font-black inline-flex items-center justify-center ${
                                ch === 'W'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : ch === 'D'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {ch === 'W' ? 'V' : ch === 'D' ? 'E' : 'D'}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Matches Grouped by League */}
      {!isLoading && isConfigured && mode !== 'standings' && (
        <>
          {leagueGroups.length === 0 ? (
            <div className="rounded-2xl bg-[#09090d] border border-white/[0.08] p-8 sm:p-10 text-center space-y-3">
              <p className="text-sm text-zinc-300 font-semibold">
                {mode === 'live'
                  ? 'Nenhum jogo ao vivo encontrado neste filtro no momento.'
                  : 'Nenhum jogo encontrado para este filtro.'}
              </p>
              {mode === 'live' && (
                <button
                  type="button"
                  onClick={() => setMode('today')}
                  className="px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#ff1a26] text-white text-xs font-bold cursor-pointer"
                >
                  Ver Todos os Jogos de Hoje
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {leagueGroups.map((group) => (
                <div
                  key={group.league.id}
                  className="rounded-2xl bg-[#09090d] border border-white/[0.08] overflow-hidden"
                >
                  <div className="px-4 py-3 bg-white/[0.02] border-b border-white/[0.06] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {group.league.logo && (
                        <img
                          src={group.league.logo}
                          alt={group.league.name}
                          className="w-5 h-5 object-contain shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <h2 className="text-xs sm:text-sm font-black text-white truncate">
                          {group.league.name}
                        </h2>
                        <p className="text-[10px] text-zinc-400 truncate">
                          {group.league.country} · {group.league.round}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-zinc-400 tabular-nums shrink-0">
                      {group.fixtures.length}{' '}
                      {group.fixtures.length === 1 ? 'jogo' : 'jogos'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-white/[0.05]">
                    {group.fixtures.map((fx) => {
                      const live = isLiveMatchStatus(fx.statusShort);
                      const statusLabel = formatMatchStatusLabel(
                        fx.statusShort,
                        fx.elapsed,
                        fx.dateIso
                      );

                      return (
                        <button
                          key={fx.id}
                          type="button"
                          onClick={() => void handleOpenFixtureDetails(fx)}
                          className="bg-[#09090d] hover:bg-white/[0.03] p-4 text-left transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                            <span
                              className={`inline-flex items-center gap-1.5 ${
                                live ? 'text-emerald-400' : 'text-zinc-400'
                              }`}
                            >
                              {live && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              )}
                              <span>{statusLabel}</span>
                            </span>

                            <span className="text-zinc-500 inline-flex items-center gap-1 truncate max-w-[55%]">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{fx.venueName}</span>
                            </span>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <TeamCrest logo={fx.home.logo} name={fx.home.name} size="sm" />
                                <span
                                  className={`text-xs sm:text-sm truncate ${
                                    fx.home.winner
                                      ? 'font-black text-white'
                                      : 'font-semibold text-zinc-200'
                                  }`}
                                >
                                  {fx.home.name}
                                </span>
                              </div>
                              <span className="text-sm sm:text-base font-black text-white tabular-nums shrink-0">
                                {fx.goalsHome !== null ? fx.goalsHome : '-'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <TeamCrest logo={fx.away.logo} name={fx.away.name} size="sm" />
                                <span
                                  className={`text-xs sm:text-sm truncate ${
                                    fx.away.winner
                                      ? 'font-black text-white'
                                      : 'font-semibold text-zinc-200'
                                  }`}
                                >
                                  {fx.away.name}
                                </span>
                              </div>
                              <span className="text-sm sm:text-base font-black text-white tabular-nums shrink-0">
                                {fx.goalsAway !== null ? fx.goalsAway : '-'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1 border-t border-white/[0.04]">
                            <span>
                              {fx.halftimeHome !== null && fx.halftimeAway !== null
                                ? `Intervalo: ${fx.halftimeHome}-${fx.halftimeAway}`
                                : fx.statusLong}
                            </span>
                            <span className="text-zinc-300 font-semibold inline-flex items-center gap-0.5">
                              Detalhes
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Match Details Modal (Events, Statistics, Lineups) */}
      {selectedFixture && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes de ${selectedFixture.home.name} vs ${selectedFixture.away.name}`}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-lg flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div className="w-full max-w-2xl bg-[#09090d] border border-white/15 rounded-2xl overflow-hidden shadow-2xl my-auto">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-white/[0.08] bg-gradient-to-b from-white/[0.03] to-transparent">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="text-[11px] font-bold text-zinc-400 truncate">
                  {selectedFixture.league.name} · {selectedFixture.league.round}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedFixture(null)}
                  aria-label="Fechar detalhes da partida"
                  className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-[#E50914] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 items-center gap-3 text-center">
                <div className="flex flex-col items-center gap-2">
                  <TeamCrest
                    logo={selectedFixture.home.logo}
                    name={selectedFixture.home.name}
                    size="lg"
                  />
                  <span className="text-xs sm:text-sm font-black text-white line-clamp-2">
                    {selectedFixture.home.name}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-2xl sm:text-4xl font-black text-white tabular-nums">
                    {selectedFixture.goalsHome !== null ? selectedFixture.goalsHome : '-'}
                    <span className="mx-2 text-zinc-600">:</span>
                    {selectedFixture.goalsAway !== null ? selectedFixture.goalsAway : '-'}
                  </div>
                  <div
                    className={`text-[11px] font-black uppercase tracking-wider ${
                      isLiveMatchStatus(selectedFixture.statusShort)
                        ? 'text-emerald-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    {formatMatchStatusLabel(
                      selectedFixture.statusShort,
                      selectedFixture.elapsed,
                      selectedFixture.dateIso
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <TeamCrest
                    logo={selectedFixture.away.logo}
                    name={selectedFixture.away.name}
                    size="lg"
                  />
                  <span className="text-xs sm:text-sm font-black text-white line-clamp-2">
                    {selectedFixture.away.name}
                  </span>
                </div>
              </div>
            </div>

            {/* Detail Sub-Tabs */}
            <div className="flex items-center border-b border-white/[0.08] px-4 gap-2 bg-black/40">
              <button
                type="button"
                onClick={() => setDetailsTab('events')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  detailsTab === 'events'
                    ? 'border-[#E50914] text-white'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                Lances & Gols
              </button>
              <button
                type="button"
                onClick={() => setDetailsTab('stats')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  detailsTab === 'stats'
                    ? 'border-[#E50914] text-white'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                Estatísticas
              </button>
              <button
                type="button"
                onClick={() => setDetailsTab('lineups')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  detailsTab === 'lineups'
                    ? 'border-[#E50914] text-white'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                Escalações
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 sm:p-5 max-h-[52vh] overflow-y-auto space-y-3">
              {isLoadingDetails ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Carregando dados oficiais da partida...
                </div>
              ) : !fixtureDetails ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Dados detalhados ainda indisponíveis para esta partida.
                </div>
              ) : detailsTab === 'events' ? (
                fixtureDetails.events.length === 0 ? (
                  <p className="text-xs text-zinc-400 text-center py-6">
                    Nenhum lance registrado ainda.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {fixtureDetails.events.map((ev, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded bg-white/[0.08] font-black text-emerald-400 tabular-nums shrink-0">
                            {ev.elapsed}
                            {ev.extra ? `+${ev.extra}` : ''}&apos;
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">
                              {ev.playerName}
                            </p>
                            <p className="text-[11px] text-zinc-400 truncate">
                              {ev.type} · {ev.detail}
                              {ev.assistName ? ` (Assist: ${ev.assistName})` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-zinc-400 shrink-0">
                          {ev.teamName}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : detailsTab === 'stats' ? (
                fixtureDetails.statistics.length === 0 ? (
                  <p className="text-xs text-zinc-400 text-center py-6">
                    Estatísticas indisponíveis para esta partida.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {fixtureDetails.statistics.map((st) => (
                      <div key={st.label} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between font-bold">
                          <span className="text-white tabular-nums">{st.homeValue}</span>
                          <span className="text-zinc-400 text-[11px]">{st.label}</span>
                          <span className="text-white tabular-nums">{st.awayValue}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${st.homePercent}%` }}
                          />
                          <div
                            className="h-full bg-rose-500"
                            style={{ width: `${st.awayPercent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : fixtureDetails.lineups.length === 0 ? (
                <p className="text-xs text-zinc-400 text-center py-6">
                  Escalações oficiais ainda não divulgadas.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {fixtureDetails.lineups.map((lu) => (
                    <div
                      key={lu.teamId}
                      className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span className="text-xs font-black text-white truncate">
                            {lu.teamName}
                          </span>
                        </div>
                        <span className="text-[11px] font-black text-amber-300">
                          {lu.formation}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        <span>Técnico: {lu.coachName}</span>
                      </p>
                      <div className="space-y-1">
                        {lu.startXI.map((pl, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-[11px] text-zinc-200"
                          >
                            <span className="truncate">
                              <strong className="text-zinc-400 mr-1.5 tabular-nums">
                                {pl.number ?? '-'}
                              </strong>
                              {pl.name}
                            </span>
                            <span className="text-[10px] text-zinc-500 shrink-0">
                              {pl.pos}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
