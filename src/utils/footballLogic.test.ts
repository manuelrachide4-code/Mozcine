import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterFootballFixtures,
  formatMatchStatusLabel,
  groupFixturesByLeague,
  isLiveMatchStatus,
  normalizeApiFootballDetails,
  normalizeApiFootballFixtures,
  normalizeApiFootballStandings
} from './footballLogic';

const sampleApiFixturesPayload = [
  {
    fixture: {
      id: 1205412,
      referee: 'Michael Oliver',
      timestamp: 1732800000,
      date: '2026-11-28T15:00:00+00:00',
      venue: { name: 'Emirates Stadium', city: 'London' },
      status: { long: 'Second Half', short: '2H', elapsed: 67 }
    },
    league: {
      id: 39,
      name: 'Premier League',
      country: 'England',
      logo: 'https://media.api-sports.io/football/leagues/39.png',
      flag: 'https://media.api-sports.io/flags/gb.svg',
      season: 2026,
      round: 'Regular Season - 13'
    },
    teams: {
      home: { id: 42, name: 'Arsenal', logo: 'https://media.api-sports.io/football/teams/42.png', winner: true },
      away: { id: 40, name: 'Liverpool', logo: 'https://media.api-sports.io/football/teams/40.png', winner: false }
    },
    goals: { home: 2, away: 1 },
    score: { halftime: { home: 1, away: 1 } }
  },
  {
    fixture: {
      id: 1205413,
      referee: 'Artur Soares Dias',
      timestamp: 1732820000,
      date: '2026-11-28T20:30:00+00:00',
      venue: { name: 'Estádio da Luz', city: 'Lisboa' },
      status: { long: 'Not Started', short: 'NS', elapsed: null }
    },
    league: {
      id: 94,
      name: 'Primeira Liga',
      country: 'Portugal',
      logo: 'https://media.api-sports.io/football/leagues/94.png',
      flag: 'https://media.api-sports.io/flags/pt.svg',
      season: 2026,
      round: 'Regular Season - 12'
    },
    teams: {
      home: { id: 211, name: 'Benfica', logo: 'https://media.api-sports.io/football/teams/211.png', winner: null },
      away: { id: 228, name: 'Sporting CP', logo: 'https://media.api-sports.io/football/teams/228.png', winner: null }
    },
    goals: { home: null, away: null },
    score: { halftime: { home: null, away: null } }
  }
];

test('normalizeApiFootballFixtures and status formatters parse live and upcoming matches', () => {
  const fixtures = normalizeApiFootballFixtures(sampleApiFixturesPayload);
  assert.equal(fixtures.length, 2);

  assert.equal(fixtures[0].home.name, 'Arsenal');
  assert.equal(fixtures[0].away.name, 'Liverpool');
  assert.equal(fixtures[0].goalsHome, 2);
  assert.equal(fixtures[0].goalsAway, 1);
  assert.equal(isLiveMatchStatus(fixtures[0].statusShort), true);
  assert.equal(
    formatMatchStatusLabel(fixtures[0].statusShort, fixtures[0].elapsed, fixtures[0].dateIso),
    "AO VIVO · 67'"
  );

  assert.equal(isLiveMatchStatus(fixtures[1].statusShort), false);
  assert.equal(formatMatchStatusLabel('HT', 45, fixtures[1].dateIso), 'INTERVALO');
  assert.equal(formatMatchStatusLabel('FT', 90, fixtures[1].dateIso), 'ENCERRADO');
});

test('filterFootballFixtures and groupFixturesByLeague prioritize live matches and filter by team/league', () => {
  const fixtures = normalizeApiFootballFixtures(sampleApiFixturesPayload);

  const liveOnly = filterFootballFixtures(fixtures, { onlyLive: true });
  assert.equal(liveOnly.length, 1);
  assert.equal(liveOnly[0].id, 1205412);

  const byTeam = filterFootballFixtures(fixtures, { search: 'benfica' });
  assert.equal(byTeam.length, 1);
  assert.equal(byTeam[0].league.id, 94);

  const byLeague = filterFootballFixtures(fixtures, { leagueId: 39 });
  assert.equal(byLeague.length, 1);
  assert.equal(byLeague[0].home.name, 'Arsenal');

  const grouped = groupFixturesByLeague(fixtures);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].league.id, 39);
  assert.equal(grouped[0].hasLive, true);
  assert.equal(grouped[1].league.id, 94);
  assert.equal(grouped[1].hasLive, false);
});

test('normalizeApiFootballDetails and normalizeApiFootballStandings map match events, stats, lineups, and table rows', () => {
  const detailsPayload = [
    {
      ...sampleApiFixturesPayload[0],
      events: [
        {
          time: { elapsed: 14, extra: null },
          team: { id: 42, name: 'Arsenal' },
          player: { name: 'Bukayo Saka' },
          assist: { name: 'Martin Odegaard' },
          type: 'Goal',
          detail: 'Normal Goal'
        }
      ],
      statistics: [
        {
          team: { id: 42, name: 'Arsenal' },
          statistics: [
            { type: 'Ball Possession', value: '58%' },
            { type: 'Shots on Goal', value: 6 }
          ]
        },
        {
          team: { id: 40, name: 'Liverpool' },
          statistics: [
            { type: 'Ball Possession', value: '42%' },
            { type: 'Shots on Goal', value: 4 }
          ]
        }
      ],
      lineups: [
        {
          team: { id: 42, name: 'Arsenal', logo: '' },
          formation: '4-3-3',
          coach: { name: 'Mikel Arteta' },
          startXI: [{ player: { number: 7, name: 'Bukayo Saka', pos: 'F' } }],
          substitutes: []
        }
      ]
    }
  ];

  const details = normalizeApiFootballDetails(detailsPayload);
  assert.ok(details);
  assert.equal(details.events.length, 1);
  assert.equal(details.events[0].playerName, 'Bukayo Saka');
  assert.equal(details.statistics[0].label, 'Posse de Bola');
  assert.equal(details.statistics[0].homePercent, 58);
  assert.equal(details.statistics[0].awayPercent, 42);
  assert.equal(details.lineups[0].formation, '4-3-3');

  const standingsPayload = [
    {
      league: {
        id: 39,
        standings: [
          [
            {
              rank: 1,
              team: { id: 40, name: 'Liverpool', logo: '' },
              points: 31,
              goalsDiff: 18,
              form: 'WWDWW',
              description: 'Promotion - Champions League (Group Stage)',
              all: { played: 12, win: 10, draw: 1, loss: 1, goals: { for: 26, against: 8 } }
            }
          ]
        ]
      }
    }
  ];

  const standings = normalizeApiFootballStandings(standingsPayload);
  assert.equal(standings.length, 1);
  assert.equal(standings[0].teamName, 'Liverpool');
  assert.equal(standings[0].points, 31);
  assert.equal(standings[0].goalsDiff, 18);
});
