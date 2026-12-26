// Plays whole dinners of the hidden Consoada game in the terminal, through the
// function's own code and the real model, to judge the writing and the speed.
//   node scripts/try-consoada.mjs [voice ...]     e.g. mirandes tripeiro
// Needs ESTIMADOR_AI_ENDPOINT, ESTIMADOR_AI_KEY and ESTIMADOR_AI_DEPLOYMENT.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { buildFamily, describe, pick } from '../public/consoada/familia.js';

process.env.CONSOADA_PASSPHRASE = 'local';
const handler = createRequire(import.meta.url)('../api/consoada/index.js');
const homes = JSON.parse(readFileSync(new URL('../public/consoada/familias.json', import.meta.url), 'utf8')).h;
const voices = process.argv.slice(2);

for (const voz of voices.length ? voices : ['tripeiro']) {
  const fam = buildFamily(pick(homes.filter(h => h.v === voz)));
  const pessoas = fam.ppl.map(p => ({ nome: p.name, papel: p.role, retrato: describe(p), mirandes: p.mwl }));
  const historia = []; let assunto = '', caos = 5, acao = 'Acaba de entrar e senta-se à mesa. É a primeira vez que vem a esta casa.';
  const ask = async modo => {
    const ctx = { log: { warn: console.log } }, t = Date.now();
    await handler(ctx, { method: 'POST', headers: { 'x-forwarded-for': '127.0.0.1' }, body: { pass: 'local', modo, voz, assunto, caos, historia, acao, pessoas, fora: [] } });
    console.log(`   (${modo}: ${ctx.res.status}, ${((Date.now() - t) / 1000).toFixed(1)} s)`);
    if (ctx.res.status !== 200) throw new Error(ctx.res.body);
    return JSON.parse(ctx.res.body);
  };
  console.log(`\n================ ${voz}`);
  try {
    const inicio = await ask('fichas'); assunto = inicio.assunto; console.log(`ASSUNTO: ${assunto}`);
    for (const f of inicio.fichas) { Object.assign(pessoas[f.i], { mania: f.mania, segredo: f.segredo, bitaite: f.bitaite }); console.log(`${pessoas[f.i].nome}, ${pessoas[f.i].papel}, ${pessoas[f.i].retrato}\n     ${f.mania} / ${f.segredo} / «${f.bitaite}»`); }
    for (let n = 0; n < 4; n++) {
      const modo = n === 3 ? 'fim' : 'cena', r = await ask(modo);
      console.log(`\n>> ${acao}`); historia.push('[Convidado] ' + acao);
      for (const l of r.falas) { const who = l.quem == null ? '*' : pessoas[l.quem].nome + ':'; historia.push(`${who} ${l.texto}`); console.log(`${who} ${l.texto}${l.trad ? ` [${l.trad}]` : ''}  <${l.cara}, ${l.gesto}>`); }
      caos = Math.max(caos, r.caos); console.log(`   caos ${caos}  ${r.manchete || r.opcoes.join(' | ')}`); acao = r.opcoes.length ? pick(r.opcoes) : '';
    }
  } catch (e) { console.log('stopped:', e.message); }
}
