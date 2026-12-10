/**
 * API-Football de mentira para o ponta a ponta (nunca a real): responde com o cenário que o teste grava
 * em POST /cenario, um por liga. O back-end aponta para cá com API_FOOTBALL_URL=http://localhost:8091.
 *
 * Cenário: { liga, temporada, jogos: [{ id, rodada, dataHora, situacao, mandante: {id, nome},
 * visitante: {id, nome}, gols: [m, v], lineups: [...] }] }, com "lineups" no formato da API.
 */
import { createServer } from 'node:http';

const PORTA = Number(process.env.API_FOOTBALL_LOCAL_PORTA ?? 8091);
const cenarios = new Map();

function jogoDaApi(c, j, comDetalhes) {
  const inicio = new Date(j.dataHora);
  return {
    fixture: {
      id: j.id,
      date: inicio.toISOString(),
      timestamp: Math.floor(inicio.getTime() / 1000),
      status: { short: j.situacao, elapsed: j.situacao === 'FT' ? 90 : null },
    },
    league: {
      id: c.liga,
      name: c.nome,
      season: c.temporada,
      round: `Regular Season - ${j.rodada}`,
    },
    teams: {
      home: { id: j.mandante.id, name: j.mandante.nome },
      away: { id: j.visitante.id, name: j.visitante.nome },
    },
    goals: { home: j.gols?.[0] ?? null, away: j.gols?.[1] ?? null },
    score: {},
    ...(comDetalhes ? { events: j.eventos ?? [], lineups: j.lineups ?? [] } : {}),
  };
}

function responder(url) {
  const p = url.searchParams;
  if (url.pathname === '/fixtures' && p.has('league')) {
    const c = cenarios.get(p.get('league'));
    return c ? c.jogos.map((j) => jogoDaApi(c, j, false)) : [];
  }
  if (url.pathname === '/fixtures' && (p.has('ids') || p.has('id'))) {
    const ids = new Set((p.get('ids') ?? p.get('id')).split('-'));
    return [...cenarios.values()].flatMap((c) =>
      c.jogos.filter((j) => ids.has(String(j.id))).map((j) => jogoDaApi(c, j, true)),
    );
  }
  return [];
}

createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORTA}`);
  const enviar = (status, corpo) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(corpo));
  };
  if (req.method === 'POST' && url.pathname === '/cenario') {
    let corpo = '';
    req.on('data', (d) => (corpo += d));
    req.on('end', () => {
      const c = JSON.parse(corpo);
      cenarios.set(String(c.liga), c);
      enviar(200, { ok: true });
    });
    return;
  }
  if (url.pathname === '/saude') return enviar(200, { ok: true });
  const response = responder(url);
  enviar(200, { errors: [], results: response.length, response });
}).listen(PORTA, '127.0.0.1');
