import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Answer = { status: number; body: string };
type Handler = (context: { res?: Answer; log: { warn: () => void } }, req: object) => Promise<void>;
const handler = createRequire(import.meta.url)('../../api/consoada/index.js') as Handler;

const PEOPLE = [{ nome: 'Alzira', papel: 'a avó' }, { nome: 'Vítor', papel: 'o filho' }];
const SCENE = { falas: [{ quem: 0, texto: 'Come.', cara: 'zanga', gesto: 'bate' }, { quem: 7, texto: 'Quem?', cara: 'x', gesto: 'voa' }], caos: 300, opcoes: ['a', 'b', 'c', 'd'] };

async function post(ip: string, body: object | null) {
  const context: Parameters<Handler>[0] = { log: { warn: () => {} } };
  await handler(context, { method: 'POST', headers: { 'x-forwarded-for': `9.9.9.9, ${ip}` }, body });
  return { status: context.res!.status, body: JSON.parse(context.res!.body) };
}
const ask = (over = {}) => ({ pass: 'sesame', modo: 'cena', voz: 'mirandes', acao: 'Senta-se', pessoas: PEOPLE, ...over });
const model = (content: string) => vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content } }] })));

beforeEach(() => {
  for (const [k, v] of Object.entries({ ESTIMADOR_AI_ENDPOINT: 'https://ai.test/', ESTIMADOR_AI_KEY: 'k', ESTIMADOR_AI_DEPLOYMENT: 'm', CONSOADA_PASSPHRASE: 'Sesame' })) vi.stubEnv(k, v);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('the Consoada function', () => {
  it('answers 503 until its settings are there', async () => {
    vi.stubEnv('ESTIMADOR_AI_KEY', '');
    expect((await post('1.0.0.1', ask())).status).toBe(503);
  });

  it('calls no model without the passphrase, and stops a guesser, whatever port they come from', async () => {
    const fetch = model('{}'); vi.stubGlobal('fetch', fetch);
    for (let k = 0; k < 10; k++) expect((await post(`[2001:db8::1]:${5000 + k}`, ask({ pass: 'no' }))).status).toBe(401);
    expect((await post('[2001:db8::1]:6000', ask())).status).toBe(429);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends the region of the house and returns only what the page can draw', async () => {
    const fetch = model('```json\n' + JSON.stringify(SCENE) + '\n```'); vi.stubGlobal('fetch', fetch);
    const { status, body } = await post('1.0.0.2', ask({ pessoas: [...PEOPLE, null] }));
    expect(status).toBe(200);
    expect(body.falas[0]).toMatchObject({ quem: 0, cara: 'zanga', gesto: 'bate' });
    expect(body.falas[1]).toMatchObject({ quem: null, cara: 'normal', gesto: 'nada' });
    expect(body.caos).toBe(100);
    expect(body.opcoes).toHaveLength(3);
    const sent = JSON.parse((fetch.mock.calls as unknown as [string, { body: string }][])[0][1].body);
    expect(sent.messages[0].content).toContain('mirandês');
    expect(sent.messages[0].content).not.toContain('Alentejo');
  });

  it('asks again without the secrets when the content filter refuses', async () => {
    const ok = model(JSON.stringify(SCENE));
    const fetch = vi.fn().mockImplementationOnce(async () => new Response('{}', { status: 400 })).mockImplementation(ok);
    vi.stubGlobal('fetch', fetch);
    expect((await post('1.0.0.4', ask({ pessoas: PEOPLE.map(p => ({ ...p, segredo: 'Roubou o presunto' })) }))).status).toBe(200);
    const sent = fetch.mock.calls.map(c => (c[1] as { body: string }).body);
    expect(sent).toHaveLength(2);
    expect(sent[0]).toContain('presunto');
    expect(sent[1]).not.toContain('presunto');
  });

  it('starts a night only with a quarrel, and tells every scene what it is', async () => {
    const fichas = [{ i: 0, mania: 'Conta os pratos', segredo: 's', bitaite: 'b' }];
    vi.stubGlobal('fetch', model(JSON.stringify({ fichas })));
    expect((await post('1.0.0.5', ask({ modo: 'fichas' }))).status).toBe(502);
    vi.stubGlobal('fetch', model(JSON.stringify({ assunto: 'O Vítor vendeu o presépio.', fichas })));
    expect((await post('1.0.0.5', ask({ modo: 'fichas' }))).body.assunto).toBe('O Vítor vendeu o presépio.');
    const fetch = model(JSON.stringify(SCENE)); vi.stubGlobal('fetch', fetch);
    await post('1.0.0.5', ask({ assunto: 'O Vítor vendeu o presépio.' }));
    expect((fetch.mock.calls as unknown as [string, { body: string }][])[0][1].body).toContain('O Vítor vendeu o presépio.');
  });

  it('refuses an incomplete request and reports a model that answers badly', async () => {
    vi.stubGlobal('fetch', model('não'));
    expect((await post('1.0.0.3', null)).status).toBe(401);
    expect((await post('1.0.0.3', ask({ pessoas: [] }))).status).toBe(400);
    expect((await post('1.0.0.3', ask())).status).toBe(502);
  });
});

describe('the Consoada homes', () => {
  it('name a region of speech and nothing narrower', () => {
    const { h } = JSON.parse(readFileSync('public/consoada/familias.json', 'utf8')) as { h: { v: string; p: unknown[][] }[] };
    expect(h).toHaveLength(2160);
    for (const home of h) { expect(Object.keys(home).sort()).toEqual(['p', 'v']); for (const p of home.p) expect(p).toHaveLength(16); }
  });
});
