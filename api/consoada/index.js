// The hidden Christmas dinner game (/consoada): writes a dinner script for one
// household with an Azure OpenAI deployment. Only friends who know the group's
// passphrase can call it. The model is the site's generic Azure resource
// (estimador-ai); its endpoint, key and deployment, and the game's passphrase,
// live in the Static Web App's application settings, never in this public
// repository:
//   ESTIMADOR_AI_ENDPOINT    https://<resource>.cognitiveservices.azure.com/
//   ESTIMADOR_AI_KEY         the resource's key
//   ESTIMADOR_AI_DEPLOYMENT  the model deployment's name
//   CONSOADA_PASSPHRASE      what the friends type
// GET answers 200 when the four are set (the page then shows its model button)
// and 503 otherwise. Each instance also caps its own use, best effort and in
// memory (a cold start or a second instance starts afresh): 100 scenes (20
// dinners) and 10 wrong passphrases an hour per address, 1,500 scenes a day.
// The model writes about nine tokens a second and managed functions stop at
// 45 seconds, so each call writes one short scene and the page asks for the
// five scenes of a dinner at once.

const HOURLY_PER_IP = 100; // calls: a dinner is five scenes written side by side
const WRONG_PER_IP = 10;
const DAILY_TOTAL = 1500;
const seen = new Map();
const wrong = new Map();
let day = '', today = 0;

const SYSTEM = `És o argumentista de uma comédia de Natal portuguesa, para um grupo de amigos (não é para publicar). Escreves a consoada de 24 de dezembro de uma família que te é dada: nomes, idades, papéis, empregos e terra são fixos, não inventes outras pessoas à mesa (podes falar de ausentes).

Tom: caricatura exagerada, absurda e com carinho, como um sketch dos Gato Fedorento ou de "Conversa da Treta". Cada pessoa é um estereótipo levado ao extremo a partir do retrato dado (o emprego, a idade, se é reformado, estudante, emigrante, religioso, divorciado...). Discussões, indiretas, segredos de família, futebol, política sem nomes de políticos reais, comida, presentes. Asneiras leves são permitidas. Nada de insultos racistas, homofóbicos ou ao aspeto físico de grupos de pessoas, nem violência a sério.

Fala: escreve como as pessoas falam naquela terra, com sotaque escrito e expressões regionais verdadeiras, mais forte nos velhos e mais leve nos novos:
- Porto, Minho, Trás-os-Montes: trocam o v pelo b ("bamos", "binho"), "carago", "home", "fino", "ó filho", "atão"; em Trás-os-Montes e Beiras o "ch" sai "tch".
- Terra de Miranda: quem tem "mirandes": true fala mirandês a sério (lh no início das palavras, ditongos ie e uo, "ye" para é, "nun", "you", "bós", "l"/"la" como artigos, "an" para em, "i" para e; "Feliç Natal", "Buonas Fiestas", "You falo como bós i bós nun falais como you"). Para cada fala em mirandês dá a tradução em "gloss". Os mais novos falam português e traduzem mal de propósito.
- Beiras: "cachopo", "ai credo", "ó raios". Ribatejo: "atão", cavalos, toiros, lezíria.
- Lisboa: "bué", "tipo", "ya", "meu", "tás a ver?". Setúbal: "ó mano", choco frito.
- Alentejo: gerúndio ("tou fazendo"), "atão", "ó home", "ai mãe", muita calma, piadas da preguiça contadas por eles próprios.
- Algarve: "ê moce", "chiça", "atão", turistas ingleses.
- São Miguel (Açores): o sotaque micaelense cerrado escrito ("tü", "nã", "ah home", "querida"), o continente que não os percebe. Outras ilhas: o barco, o mar, alcatra.
- Madeira: "ah home", "semilhas", "bilhardice", poncha, a Festa, o continente.
- Quem tem "sotaque_estrangeiro" (nasceu ou viveu fora): mistura a língua de lá (o emigrante de França com "avec" e "ça va", o brasileiro com "você" e gerúndio, o da Venezuela com "chévere", o da América com "honey"...).

Forma: escreves UMA cena da ceia, a que te for pedida, com 5 a 7 falas curtas (no máximo 20 palavras cada), a piada a crescer até à última. A ceia já está a decorrer: não apresentes as pessoas nem repitas cumprimentos, salvo na cena da chegada. Bebés e crianças pequenas fazem barulho em didascálias. Português de Portugal.

Responde só com JSON: {"lines":[{"who":<i da pessoa, ou null para uma didascália>,"text":"...","gloss":"tradução, só para mirandês"}]}`;

function json(context, status, body) {
  context.res = { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(body) };
}

function recent(map, ip, now) {
  for (const [k, v] of map) if (!v.some(t => now - t < 3600e3)) map.delete(k);
  return (map.get(ip) || []).filter(t => now - t < 3600e3);
}

function allowed(ip) {
  const now = Date.now();
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) { day = d; today = 0; }
  if (today >= DAILY_TOTAL) return 'o jantar de hoje já esgotou, volta amanhã';
  const list = recent(seen, ip, now);
  if (list.length >= HOURLY_PER_IP) return 'já jantaste muito esta hora, descansa um bocado';
  list.push(now); seen.set(ip, list); today++;
  return null;
}

// Static Web Apps appends the caller's address to x-forwarded-for, so the
// last entry is the one a client cannot set.
function address(req) {
  const h = req.headers || {};
  const fwd = String(h['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  const raw = String(h['x-client-ip'] || fwd[fwd.length - 1] || 'x');
  return /^\d+\.\d+\.\d+\.\d+:\d+$/.test(raw) ? raw.replace(/:\d+$/, '') : raw;
}

function same(a, b) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the function is CommonJS
  const crypto = require('crypto');
  const h = s => crypto.createHash('sha256').update(s.trim().toLowerCase()).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}

function clean(s, n) { return typeof s === 'string' ? s.slice(0, n) : ''; }

module.exports = async function (context, req) {
  const { ESTIMADOR_AI_ENDPOINT: endpoint, ESTIMADOR_AI_KEY: key, ESTIMADOR_AI_DEPLOYMENT: deployment, CONSOADA_PASSPHRASE: pass } = process.env;
  if (!endpoint || !key || !deployment || !pass) return json(context, 503, { error: 'o modelo não está configurado' });
  if (req.method === 'GET') return json(context, 200, { ok: true });

  const body = req.body || {};
  const ip = address(req);
  const now = Date.now();
  const misses = recent(wrong, ip, now);
  if (misses.length >= WRONG_PER_IP) return json(context, 429, { error: 'demasiadas tentativas, espera uma hora' });
  if (typeof body.pass !== 'string' || !same(body.pass, pass)) {
    misses.push(now); wrong.set(ip, misses);
    return json(context, 401, { error: 'palavra-passe errada' });
  }
  const people = Array.isArray(body.pessoas) ? body.pessoas.slice(0, 10) : [];
  if (people.length < 2) return json(context, 400, { error: 'família vazia' });
  const no = allowed(ip);
  if (no) return json(context, 429, { error: no });

  const scene = clean(body.cena, 400) || 'A ceia inteira, do princípio ao fim, em 7 falas.';
  const family = {
    terra: {
      freguesia: clean(body.place?.freguesia, 80), municipio: clean(body.place?.municipio, 80), regiao: clean(body.place?.regiao, 60),
      prato: clean(body.place?.prato, 80), doce: clean(body.place?.doce, 80), bebida: clean(body.place?.bebida, 60)
    },
    pessoas: people.map((p, k) => ({
      i: Number.isInteger(p.i) ? p.i : k, nome: clean(p.nome, 40), papel: clean(p.papel, 60), idade: Number(p.idade) || 0,
      sexo: clean(p.sexo, 10), retrato: clean(p.retrato, 200), religiao: clean(p.religiao, 20) || null,
      mirandes: p.mirandes === true, sotaque_estrangeiro: clean(p.sotaque_estrangeiro, 30) || null
    }))
  };

  const base = endpoint.replace(/\/+$/, '');
  // Managed functions stop at 45 seconds: ask for little thinking, and drop
  // the parameter if this deployment does not take it.
  const call = extra => fetch(`${base}/openai/v1/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-key': key },
    body: JSON.stringify({
      model: deployment,
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: 'A família desta noite:\n' + JSON.stringify(family) + '\n\nA cena a escrever: ' + scene }],
      response_format: { type: 'json_object' },
      max_completion_tokens: 600,
      ...extra
    }),
    signal: AbortSignal.timeout(42e3)
  });
  try {
    let r = await call({ reasoning_effort: 'low' });
    if (r.status === 400 && /reasoning/i.test(await r.clone().text())) r = await call({});
    if (!r.ok) {
      context.log.warn(`consoada: model answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
      return json(context, 502, { error: 'o modelo respondeu ' + r.status });
    }
    const j = await r.json();
    const text = j.choices?.[0]?.message?.content || '';
    let parsed;
    try { parsed = JSON.parse(text); } catch {
      try { parsed = JSON.parse(text.slice(Math.max(0, text.indexOf('{')), text.lastIndexOf('}') + 1)); } catch {
        context.log.warn('consoada: the model did not answer JSON');
        return json(context, 502, { error: 'o modelo baralhou-se' });
      }
    }
    const ids = new Set(family.pessoas.map(p => p.i));
    const lines = (parsed.lines || []).slice(0, 12).filter(l => l && typeof l.text === 'string').map(l => ({
      who: ids.has(l.who) ? l.who : null, text: l.text.slice(0, 600), gloss: typeof l.gloss === 'string' && l.gloss ? l.gloss.slice(0, 600) : undefined
    }));
    return json(context, 200, { lines });
  } catch (e) {
    context.log.warn('consoada: ' + e.message);
    return json(context, 502, { error: 'o modelo não respondeu a tempo' });
  }
};
