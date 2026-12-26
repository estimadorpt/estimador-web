// Consoada: the player is the guest at a generated family's Christmas dinner.
// The page owns the scene and the state; every line, secret and choice comes
// from the model (api/consoada). While the player reads, the page already asks
// for what follows each of the three choices, so the answer is usually there.
import { buildFamily, describe, pick, REGIONS } from './familia.js';
import { Cena, CORES, retrato, still } from './arte.js';
import { som } from './som.js';

const $ = id => document.getElementById(id);
const CENAS = 6; // scenes before midnight
const cena = new Cena($('cena'));
let casas = null, j = null, ecra = 'porta', frame = 0, noite = 0;

// ---------------------------------------------------------------- the model
const ler = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

async function pedir(modo, extra = {}) {
  const r = await fetch('/api/consoada', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      pass: ler('consoada:pass'), modo, voz: j.v, assunto: j.assunto, caos: j.caos, historia: j.historia,
      fora: j.ppl.filter(p => j.estado[p.i].fora).map(p => p.name),
      pessoas: j.ppl.map(p => ({ nome: p.name, papel: p.role, retrato: describe(p), mirandes: p.mwl, mania: p.mania, segredo: p.segredo, bitaite: p.bitaite, copos: j.estado[p.i].copos })),
      ...extra
    })
  });
  if (!r.ok) throw Object.assign(new Error('modelo'), { status: r.status });
  return r.json();
}
// One more try for a scene that failed on the way, never for a refusal.
const insistir = f => f().catch(e => { if ([401, 429, 503].includes(e.status)) throw e; return f(); });

function adiantar(opcoes) {
  j.prontas = new Map(opcoes.map(o => { const c = insistir(() => pedir('cena', { acao: o })); c.catch(() => {}); return [o, c]; }));
}

// ---------------------------------------------------------------- the box
let escrita = null; // the line being typed
const caixa = $('caixa');

function mostrar(vista) { for (const v of ['vporta', 'vfala', 'vescolha', 'vpessoa', 'vfim']) $(v).hidden = v !== vista; caixa.dataset.vista = vista; }

// Types a line and resolves when the player moves on.
function dizer({ quem = null, texto, trad, cara = 'normal', nome, sub }) {
  mostrar('vfala');
  const p = quem == null ? null : j.ppl[quem];
  $('retrato').hidden = !p; $('nome').hidden = !p && !nome;
  $('nome').textContent = p ? p.name : nome || '';
  $('nome').style.color = p ? p.color : '';
  $('sub').textContent = sub || '';
  $('texto').className = p ? '' : 'narra';
  $('texto').textContent = ''; $('trad').textContent = ''; $('segue').hidden = true;
  $('dito').textContent = (p ? p.name + ': ' : '') + texto + (trad ? ` (${trad})` : '');
  return new Promise(ok => {
    escrita = { p, cara, texto, trad, n: still ? texto.length : 0, ok, feito: false };
    if (j) j.fala = quem;
    if (still) acabarLinha();
  });
}
function acabarLinha() {
  const e = escrita; if (!e || e.feito) return;
  e.feito = true; $('texto').textContent = e.texto; $('trad').textContent = e.trad || ''; $('segue').hidden = false;
  if (j) j.fala = null;
}
function avancar() {
  const e = escrita; if (!e) return;
  if (!e.feito) return acabarLinha();
  escrita = null; e.ok();
}
setInterval(() => {
  const e = escrita; if (!e || e.feito) return;
  e.n++; $('texto').textContent = e.texto.slice(0, e.n);
  if (e.p && e.n % 3 === 1 && /\p{L}/u.test(e.texto[e.n - 1] || '')) som.voz(e.p, e.cara);
  if (e.n >= e.texto.length) acabarLinha();
}, 24);

// Waiting for the model: the table chews.
async function esperar(promessa) {
  let pronto = false; promessa.then(() => { pronto = true; }, () => { pronto = true; });
  await new Promise(r => setTimeout(r, 60));
  if (!pronto) {
    mostrar('vfala'); $('retrato').hidden = true; $('nome').hidden = true; $('sub').textContent = ''; $('trad').textContent = ''; $('segue').hidden = true; $('texto').className = 'mastiga'; $('texto').textContent = '';
    $('dito').textContent = 'A mesa pensa.';
    const id = setInterval(() => { if (Math.random() < .2) som.garfo(); $('texto').textContent = '.'.repeat(1 + (frame >> 1) % 3); }, 160);
    try { return await promessa; } finally { clearInterval(id); }
  }
  return promessa;
}

// ---------------------------------------------------------------- the night
function sentar(ppl) {
  // Oldest at the head; the rest in an order that keeps neighbours varied.
  [...ppl].sort((a, b) => b.age - a.age).forEach((p, k) => { p.ordem = k; p.color = CORES[k % CORES.length]; });
}

async function comecar() {
  const minha = ++noite;
  const casa = pick(casas);
  j = { ...buildFamily(casa), caos: 5, historia: [], nodoas: [], cena: 0, fala: null, foco: null, prontas: new Map() };
  sentar(j.ppl);
  j.estado = j.ppl.map(() => ({ aqui: false, fora: false, copos: 0, cara: 'normal', gesto: 'nada', dorme: false, nodoa: null }));
  medir();
  let fichas;
  try { fichas = await esperar(insistir(() => pedir('fichas'))); } catch (e) { return falhou(e); }
  if (minha !== noite) return;
  for (const f of fichas.fichas) Object.assign(j.ppl[f.i], { mania: f.mania, segredo: f.segredo, bitaite: f.bitaite });
  j.assunto = fichas.assunto;
  const chegada = insistir(() => pedir('cena', { acao: `Acaba de entrar e senta-se à mesa. É a primeira vez que vem a esta casa (${REGIONS[j.v]}).` })); chegada.catch(() => {});
  ecra = 'sala'; document.body.dataset.ecra = 'sala'; som.porta(); medir(); pintarNomes();
  for (const p of [...j.ppl].sort((a, b) => a.ordem - b.ordem)) {
    j.estado[p.i].aqui = true; som.pop(p.ordem);
    await dizer({ quem: p.i, texto: p.mania || describe(p), sub: `${p.role.replace(/^[ao] /, '')}, ${describe(p)}` });
    if (minha !== noite) return;
  }
  if (j.assunto) await dizer({ texto: j.assunto });
  if (minha !== noite) return;
  await jogar(chegada, minha);
}

async function jogar(promessa, minha) {
  let ultima = 'Acaba de se sentar à mesa', r;
  for (;;) {
    try { r = await esperar(promessa); } catch (e) { return falhou(e, () => jogar(insistir(() => pedir('cena', { acao: ultima })), minha)); }
    if (minha !== noite) return;
    j.cena++;
    // The state the next requests need is known before the lines are played.
    j.historia.push(`[Convidado] ${ultima}`, ...r.falas.map(f => `${f.quem == null ? '(narração)' : j.ppl[f.quem].name + ':'} ${f.texto}`));
    const caos = Math.max(j.caos, r.caos), fim = j.cena >= CENAS || caos >= 100;
    const antes = j.caos; j.caos = caos;
    const seguinte = fim ? insistir(() => pedir('fim', { acao: ultima })) : null;
    if (fim) seguinte.catch(() => {}); else adiantar(r.opcoes);
    await representar(r.falas, antes, caos, minha);
    if (minha !== noite) return;
    if (fim) {
      try { r = await esperar(seguinte); } catch (e) { return falhou(e, () => acabar(minha, ultima)); }
      return final(r, minha);
    }
    ultima = await escolher(r.opcoes);
    if (minha !== noite) return;
    promessa = j.prontas.get(ultima) || insistir(() => pedir('cena', { acao: ultima }));
  }
}
async function acabar(minha, acao) {
  try { return final(await esperar(insistir(() => pedir('fim', { acao }))), minha); } catch (e) { return falhou(e, () => acabar(minha, acao)); }
}

async function representar(falas, de, ate, minha) {
  for (const [k, f] of falas.entries()) {
    j.mostrado = Math.round(de + (ate - de) * (k + 1) / falas.length); $('barra').style.setProperty('--v', j.mostrado + '%'); $('confusao').setAttribute('aria-valuenow', j.mostrado);
    const e = f.quem == null ? null : j.estado[f.quem];
    if (e) {
      if (f.gesto === 'volta') { e.fora = false; som.porta(); }
      e.dorme = f.gesto === 'dorme'; e.gesto = f.gesto; e.cara = f.cara;
      if (f.gesto === 'atira') { const alvos = j.ppl.filter(p => p.i !== f.quem && !j.estado[p.i].fora); cena.atirar(j, f.quem, alvos.length ? pick(alvos).i : null); som.splat(); }
      if (f.gesto === 'bate' || f.gesto === 'grita') { cena.abalo = 7; som.pum(); }
      if (f.gesto === 'brinda') som.tchim();
    }
    await dizer(f);
    if (minha !== noite) return;
    if (e) { e.gesto = 'nada'; if (f.gesto === 'sai') { e.fora = true; som.porta(); cena.abalo = 5; pintarNomes(); } if (f.gesto === 'volta') pintarNomes(); }
  }
}

// ---------------------------------------------------------------- your turn
let responder = null;
function escolher(opcoes) {
  mostrar('vescolha'); document.body.dataset.vez = 'tu';
  $('opcoes').replaceChildren(...opcoes.map(o => { const b = document.createElement('button'); b.textContent = o; b.onclick = () => feito(o); return b; }));
  pintarNomes();
  return new Promise(ok => { responder = ok; });
}
function feito(acao) {
  if (!responder) return; const ok = responder; responder = null; j.foco = null; delete document.body.dataset.vez; som.clique(); ok(acao);
}
const voltar = Object.assign(document.createElement('button'), { id: 'volta', type: 'button', textContent: 'Voltar', onclick: () => { j.foco = null; mostrar('vescolha'); } });
function tocar(p) {
  if (!responder) return;
  j.foco = p.i; som.voz(p, 'normal'); mostrar('vpessoa');
  retrato($('retrato2'), p, j.estado[p.i].cara, false, frame, j.estado[p.i]);
  $('pnome').textContent = p.name; $('pnome').style.color = p.color; $('pmania').textContent = [p.mania, p.bitaite && `«${p.bitaite}»`].filter(Boolean).join('. ');
  const art = p.sex === 'M' ? 'a' : 'o', menor = p.age < 18;
  const acoes = menor
    ? [['Dar doces às escondidas', `Dá doces às escondidas a ${p.name}`], ['Perguntar o que viu', `Pergunta a ${p.name} o que é que anda a ver cá em casa`]]
    : [['Encher o copo', `Enche o copo de ${p.name}, até acima`], ['Perguntar pela vida', `Pergunta a ${p.name} como vai a vida`], ['Meter veneno', `Diz a ${p.name} que alguém da mesa andou a falar mal ${art === 'a' ? 'dela' : 'dele'}`]];
  $('acoes').replaceChildren(...acoes.map(([t, a], k) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { if (!menor && k === 0) { j.estado[p.i].copos++; som.tchim(); } feito(a); }; return b; }), voltar);
}
$('livre').addEventListener('submit', ev => { ev.preventDefault(); const t = $('digo').value.trim(); if (!t) return; $('digo').value = ''; $('digo').blur(); feito(`Diz: "${t}"`); });

function pintarNomes() {
  if (!j || ecra !== 'sala') { $('gente').replaceChildren(); return; }
  $('gente').replaceChildren(...j.ppl.filter(p => !j.estado[p.i].fora).map(p => {
    const [x, y] = cena.lugar(p.ordem, j.ppl.length), b = document.createElement('button');
    b.style.left = x * cena.z + 'px'; b.style.top = (y - 30) * cena.z + 'px'; b.style.width = 24 * cena.z + 'px'; b.style.height = 30 * cena.z + 'px';
    b.setAttribute('aria-label', `Falar com ${p.name}`); const s = document.createElement('span'); s.textContent = p.name.replace(/ da .*/, ''); b.append(s); b.onclick = ev => { ev.stopPropagation(); tocar(p); }; return b;
  }));
}

// ---------------------------------------------------------------- the end
async function final(r, minha) {
  await representar(r.falas, j.caos, Math.max(j.caos, r.caos), minha);
  if (minha !== noite) return;
  $('manchete').textContent = r.manchete; $('segredos').replaceChildren(...j.ppl.filter(p => p.segredo).map(p => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = p.name; b.style.color = p.color; li.append(b, ' ' + p.segredo); return li; }));
  mostrar('vfim'); som.musica();
}
function falhou(e, outra) {
  if (e.status === 401) { guardar('consoada:pass', ''); return porta('Não é essa.'); }
  mostrar('vporta'); $('aviso').textContent = e.status === 429 ? 'Já jantaste demasiado hoje.' : 'O modelo engasgou-se.'; $('bater').textContent = outra && e.status !== 429 ? 'Tentar outra vez' : 'Bater à porta'; $('senha').hidden = true;
  tentar = outra && e.status !== 429 ? outra : null;
}

// ---------------------------------------------------------------- the door
let tentar = null;
function porta(aviso = '') {
  noite++; escrita = null; responder = null; ecra = 'porta'; document.body.dataset.ecra = 'porta'; delete document.body.dataset.vez; tentar = null;
  vozDaPorta = casas ? pick(casas).v : 'mirandes';
  $('senha').hidden = !!ler('consoada:pass'); $('aviso').textContent = aviso; $('bater').textContent = 'Bater à porta'; $('gente').replaceChildren(); mostrar('vporta'); medir();
}
let vozDaPorta = 'mirandes';
$('vporta').addEventListener('submit', ev => {
  ev.preventDefault(); som.ligar();
  if (tentar) { const f = tentar; tentar = null; return f(); }
  if (!$('senha').hidden) { const s = $('pass').value.trim(); if (!s) return $('pass').focus(); guardar('consoada:pass', s); }
  if (!casas) return;
  som.bater(); comecar();
});
$('outra').addEventListener('click', () => porta());
$('mudo').addEventListener('click', () => { $('mudo').setAttribute('aria-pressed', som.calar()); });

$('vfala').addEventListener('click', avancar);
$('cena').addEventListener('click', () => { if (escrita) avancar(); });
addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && escrita && !/^(BUTTON|INPUT)$/.test(ev.target.tagName)) { ev.preventDefault(); avancar(); } });

// ---------------------------------------------------------------- drawing
function medir() { cena.medir(innerWidth, innerHeight, ecra === 'sala' ? caixa.offsetHeight + 12 : $('vporta').offsetHeight + 40, j?.ppl.length); pintarNomes(); }
addEventListener('resize', medir);
setInterval(() => {
  frame++;
  if (ecra === 'sala') cena.sala(j); else cena.casa(vozDaPorta);
  if (escrita?.p) retrato($('retrato'), escrita.p, escrita.cara, !escrita.feito, frame, j.estado[escrita.p.i]);
}, 110);

document.fonts?.ready.then(medir);
fetch('familias.json').then(r => r.json()).then(d => { casas = d.h; porta(); });
