// The hidden Christmas dinner game (/consoada): asks an Azure OpenAI
// deployment what the family says next. Only friends who know the group's
// passphrase can call it. The model is the site's generic Azure resource
// (estimador-ai); its endpoint, key and deployment, and the game's passphrase,
// live in the Static Web App's application settings, never in this public
// repository:
//   ESTIMADOR_AI_ENDPOINT    https://<resource>.openai.azure.com/
//   ESTIMADOR_AI_KEY         the resource's key
//   ESTIMADOR_AI_DEPLOYMENT  the model deployment's name
//   ESTIMADOR_AI_EFFORT      optional: how long the model may think ("low")
//   CONSOADA_PASSPHRASE      what the friends type
// Each instance also caps its own use, best effort and in memory (a cold start
// or a second instance starts afresh). Managed functions stop at 45 seconds.
/* eslint-disable @typescript-eslint/no-require-imports -- the function is CommonJS */
const crypto = require('crypto');
const { mensagens } = require('./guiao');

const HOURLY_PER_IP = 400; // a dinner is about 30 calls: each choice is written ahead
const WRONG_PER_IP = 10;
const DAILY_TOTAL = 4000;
const BUDGET_MS = 42e3;
const CARAS = ['normal', 'riso', 'zanga', 'choro', 'choque', 'tonto'];
const GESTOS = ['nada', 'grita', 'atira', 'levanta', 'bate', 'brinda', 'dorme', 'sai', 'volta'];
const seen = new Map();
const wrong = new Map();
let day = '', today = 0;

function json(context, status, body) {
  context.res = { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(body) };
}

function recent(map, ip, now) {
  for (const [k, v] of map) if (!v.some(t => now - t < 3600e3)) map.delete(k);
  return (map.get(ip) || []).filter(t => now - t < 3600e3);
}

function allowed(ip, now) {
  const d = new Date(now).toISOString().slice(0, 10);
  if (d !== day) { day = d; today = 0; }
  const list = recent(seen, ip, now);
  if (today >= DAILY_TOTAL || list.length >= HOURLY_PER_IP) return false;
  list.push(now); seen.set(ip, list); today++;
  return true;
}

// Static Web Apps appends the caller's address to x-forwarded-for, so the last
// entry is the one a client cannot set. The port changes per connection.
function address(req) {
  const fwd = String((req.headers || {})['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  return (fwd[fwd.length - 1] || 'x').replace(/^\[(.*)\](:\d+)?$/, '$1').replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1');
}

function same(a, b) {
  const h = s => crypto.createHash('sha256').update(s.trim().toLowerCase()).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}

const clean = (s, n) => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '';
const list = v => Array.isArray(v) ? v : [];
const percent = v => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

// What the page sent, cut to size.
function readGame(body) {
  const pessoas = list(body.pessoas).slice(0, 9).filter(p => p && typeof p === 'object').map((p, i) => {
    const out = { i, nome: clean(p.nome, 40), papel: clean(p.papel, 60), retrato: clean(p.retrato, 160) };
    if (p.mirandes === true) out.mirandes = true;
    if (p.mania) out.mania = clean(p.mania, 120);
    if (p.segredo) out.segredo = clean(p.segredo, 160);
    if (p.bitaite) out.bitaite = clean(p.bitaite, 160);
    if (p.copos) out.copos_de_vinho = Math.min(9, Number(p.copos) || 0);
    return out;
  });
  return {
    pessoas, voz: clean(body.voz, 20), assunto: clean(body.assunto, 240), acao: clean(body.acao, 200), caos: percent(body.caos),
    historia: list(body.historia).slice(-26).map(s => clean(s, 260)).filter(Boolean),
    fora: list(body.fora).slice(0, 9).map(s => clean(s, 40)).filter(Boolean)
  };
}

// What the model answered, checked: the page draws only what is on these lists.
function readAnswer(modo, answer, n) {
  const id = v => Number.isInteger(v) && v >= 0 && v < n;
  if (modo === 'fichas') {
    const fichas = list(answer.fichas).filter(f => f && id(f.i)).map(f => ({ i: f.i, mania: clean(f.mania, 120), segredo: clean(f.segredo, 160), bitaite: clean(f.bitaite, 160) }));
    const assunto = clean(answer.assunto, 240);
    return fichas.length && assunto ? { fichas, assunto } : null;
  }
  const falas = list(answer.falas).slice(0, 8).filter(f => f && clean(f.texto, 1)).map(f => ({
    quem: id(f.quem) ? f.quem : null, texto: clean(f.texto, 260), trad: clean(f.trad, 260) || undefined,
    cara: CARAS.includes(f.cara) ? f.cara : 'normal', gesto: GESTOS.includes(f.gesto) ? f.gesto : 'nada'
  }));
  if (!falas.length) return null;
  const out = { falas, caos: percent(answer.caos), opcoes: list(answer.opcoes).map(o => clean(o, 90)).filter(Boolean).slice(0, 3) };
  if (modo === 'fim') out.manchete = clean(answer.manchete, 180);
  else if (!out.opcoes.length) return null;
  return out;
}

module.exports = async function (context, req) {
  const { ESTIMADOR_AI_ENDPOINT: endpoint, ESTIMADOR_AI_KEY: key, ESTIMADOR_AI_DEPLOYMENT: deployment, ESTIMADOR_AI_EFFORT: effort, CONSOADA_PASSPHRASE: pass } = process.env;
  if (!endpoint || !key || !deployment || !pass) return json(context, 503, { erro: 'sem modelo' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const ip = address(req);
  const now = Date.now();
  const misses = recent(wrong, ip, now);
  if (misses.length >= WRONG_PER_IP) return json(context, 429, { erro: 'demasiadas tentativas' });
  if (typeof body.pass !== 'string' || !same(body.pass, pass)) {
    misses.push(now); wrong.set(ip, misses);
    return json(context, 401, { erro: 'palavra errada' });
  }
  const modo = ['fichas', 'cena', 'fim'].includes(body.modo) ? body.modo : null;
  const game = readGame(body);
  if (!modo || game.pessoas.length < 2 || (modo !== 'fichas' && !game.acao)) return json(context, 400, { erro: 'pedido incompleto' });
  if (!allowed(ip, now)) return json(context, 429, { erro: 'já chega por hoje' });

  const signal = AbortSignal.timeout(BUDGET_MS);
  try {
    const ask = manso => fetch(`${endpoint.replace(/\/+$/, '')}/openai/v1/chat/completions`, {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'api-key': key },
      body: JSON.stringify({
        model: deployment, messages: mensagens(modo, game, manso), response_format: { type: 'json_object' },
        max_completion_tokens: 1500, reasoning_effort: effort || 'low'
      })
    });
    let r = await ask(false);
    if (r.status === 400) { // Azure's content filter: once more, tamer
      context.log.warn('consoada: refused, asking again: ' + (await r.text()).slice(0, 120));
      r = await ask(true);
    }
    if (!r.ok) {
      context.log.warn(`consoada: model answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
      return json(context, 502, { erro: 'o modelo falhou' });
    }
    const text = (await r.json()).choices?.[0]?.message?.content || '';
    const answer = readAnswer(modo, JSON.parse(text.slice(Math.max(0, text.indexOf('{')), text.lastIndexOf('}') + 1)), game.pessoas.length);
    if (!answer) throw new Error('answer without lines');
    return json(context, 200, answer);
  } catch (e) {
    context.log.warn('consoada: ' + e.message);
    return json(context, 502, { erro: 'o modelo falhou' });
  }
};
