import 'dotenv/config';
import http from 'http';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const API_FOOTBALL_BASE = 'https://v3.football.api-sports.io';

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const apiCache = new Map<string, CacheEntry>();

function getApiFootballKey(): string {
  return (process.env.API_FOOTBALL_KEY || '').trim();
}

function getCached(key: string): unknown | null {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: unknown, ttlMs: number): void {
  if (apiCache.size > 150) {
    const oldestKey = apiCache.keys().next().value;
    if (oldestKey) apiCache.delete(oldestKey);
  }
  apiCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs
  });
}

async function fetchFromApiFootball(
  endpointPath: string,
  ttlMs: number
): Promise<{
  configured: boolean;
  ok: boolean;
  status: number;
  cached: boolean;
  response: unknown;
  error?: string;
}> {
  const apiKey = getApiFootballKey();
  if (!apiKey) {
    return {
      configured: false,
      ok: true,
      status: 200,
      cached: false,
      response: [],
      error:
        'Chave API_FOOTBALL_KEY não configurada nos Segredos do projeto.'
    };
  }

  const cached = getCached(endpointPath);
  if (cached !== null) {
    return {
      configured: true,
      ok: true,
      status: 200,
      cached: true,
      response: cached
    };
  }

  const targetUrl = `${API_FOOTBALL_BASE}${endpointPath}`;
  const upstream = await fetch(targetUrl, {
    method: 'GET',
    headers: {
      'x-apisports-key': apiKey,
      Accept: 'application/json'
    }
  });

  if (!upstream.ok) {
    return {
      configured: true,
      ok: false,
      status: upstream.status,
      cached: false,
      response: [],
      error: `API-Football retornou HTTP ${upstream.status}`
    };
  }

  const payload = (await upstream.json()) as {
    errors?: Record<string, string> | unknown[];
    response?: unknown;
  };

  const errorsObj = payload.errors;
  const hasErrors =
    errorsObj &&
    ((Array.isArray(errorsObj) && errorsObj.length > 0) ||
      (!Array.isArray(errorsObj) && Object.keys(errorsObj).length > 0));

  if (hasErrors) {
    const firstMsg = Array.isArray(errorsObj)
      ? String(errorsObj[0])
      : String(Object.values(errorsObj as Record<string, string>)[0] || 'Erro na API-Football');
    return {
      configured: true,
      ok: false,
      status: 502,
      cached: false,
      response: [],
      error: firstMsg
    };
  }

  const responseData = payload.response ?? [];
  setCached(endpointPath, responseData, ttlMs);

  return {
    configured: true,
    ok: true,
    status: 200,
    cached: false,
    response: responseData
  };
}

const CURATED_MP4_SOURCES: readonly string[] = [
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  'https://media.w3.org/2010/05/sintel/trailer.mp4'
];

function sanitizeMp4Filename(raw?: string): string {
  const cleaned = (raw || 'CINEFLIX_PRO_Video.mp4')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const safe = cleaned || 'CINEFLIX_PRO_Video.mp4';
  return safe.toLowerCase().endsWith('.mp4') ? safe : `${safe}.mp4`;
}

async function startServer(): Promise<void> {
  const app = express();

  app.get('/api/media/download', async (req: Request, res: Response) => {
    try {
      const tmdbId = Math.abs(Number(req.query.tmdbId) || 0);
      const mode = String(req.query.mode || 'download').toLowerCase();
      const safeFilename = sanitizeMp4Filename(String(req.query.filename || ''));

      const primaryUrl =
        CURATED_MP4_SOURCES[tmdbId % CURATED_MP4_SOURCES.length] ||
        CURATED_MP4_SOURCES[0];

      let upstream = await fetch(primaryUrl);
      if (!upstream.ok || !upstream.body) {
        upstream = await fetch(CURATED_MP4_SOURCES[0]);
      }

      if (!upstream.ok || !upstream.body) {
        res.status(502).json({ error: 'Fonte de vídeo temporariamente indisponível.' });
        return;
      }

      const contentLength = upstream.headers.get('content-length');
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'inline' ? 'inline' : 'attachment'}; filename="${safeFilename}"`
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      const reader = upstream.body.getReader();
      req.on('close', () => {
        reader.cancel().catch(() => {});
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Falha ao processar o download do vídeo.' });
      } else {
        res.end();
      }
    }
  });

  app.get('/api/football/status', (_req: Request, res: Response) => {
    const configured = Boolean(getApiFootballKey());
    res.json({
      configured,
      source: 'https://v3.football.api-sports.io/'
    });
  });

  app.get('/api/football/fixtures', async (req: Request, res: Response) => {
    try {
      const modeRaw = String(req.query.mode || 'live').toLowerCase();
      const mode = modeRaw === 'today' || modeRaw === 'date' ? modeRaw : 'live';
      const dateRaw = String(req.query.date || '').trim();
      const leagueRaw = String(req.query.league || '').trim();

      const params = new URLSearchParams();
      let ttlMs = 60_000;

      if (mode === 'live') {
        params.set('live', 'all');
        ttlMs = 60_000;
      } else {
        const todayIso = new Date().toISOString().slice(0, 10);
        const safeDate =
          mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(dateRaw)
            ? dateRaw
            : todayIso;
        params.set('date', safeDate);
        ttlMs = 300_000;
      }

      if (/^\d{1,6}$/.test(leagueRaw) && mode !== 'live') {
        params.set('league', leagueRaw);
      }

      const result = await fetchFromApiFootball(
        `/fixtures?${params.toString()}`,
        ttlMs
      );

      res.status(result.ok ? 200 : result.status).json({
        configured: result.configured,
        cached: result.cached,
        fixtures: result.response,
        error: result.error || null
      });
    } catch {
      res.status(502).json({
        configured: Boolean(getApiFootballKey()),
        cached: false,
        fixtures: [],
        error: 'Não foi possível comunicar com v3.football.api-sports.io.'
      });
    }
  });

  app.get('/api/football/standings', async (req: Request, res: Response) => {
    try {
      const leagueRaw = String(req.query.league || '39').trim();
      const seasonRaw = String(req.query.season || '2024').trim();

      if (!/^\d{1,6}$/.test(leagueRaw)) {
        res.status(400).json({ error: 'ID de liga inválido.' });
        return;
      }
      if (!/^\d{4}$/.test(seasonRaw)) {
        res.status(400).json({ error: 'Temporada inválida.' });
        return;
      }

      const result = await fetchFromApiFootball(
        `/standings?league=${leagueRaw}&season=${seasonRaw}`,
        900_000
      );

      res.status(result.ok ? 200 : result.status).json({
        configured: result.configured,
        cached: result.cached,
        standings: result.response,
        error: result.error || null
      });
    } catch {
      res.status(502).json({
        configured: Boolean(getApiFootballKey()),
        cached: false,
        standings: [],
        error: 'Erro ao carregar classificação na API-Football.'
      });
    }
  });

  app.get(
    '/api/football/fixture-details',
    async (req: Request, res: Response) => {
      try {
        const idRaw = String(req.query.id || '').trim();
        if (!/^\d{1,10}$/.test(idRaw)) {
          res.status(400).json({ error: 'ID da partida inválido.' });
          return;
        }

        const result = await fetchFromApiFootball(
          `/fixtures?id=${idRaw}`,
          60_000
        );

        res.status(result.ok ? 200 : result.status).json({
          configured: result.configured,
          cached: result.cached,
          details: result.response,
          error: result.error || null
        });
      } catch {
        res.status(502).json({
          configured: Boolean(getApiFootballKey()),
          cached: false,
          details: [],
          error: 'Erro ao buscar detalhes da partida.'
        });
      }
    }
  );

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer }
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CINEFLIX PRO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
