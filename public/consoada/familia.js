// The household at the table: names, family roles and jobs for one home of the
// synthetic population. The names are invented here; the population has none.
//
// A person is a row of familias.json: sex ('M' is mulher, 'H' homem), age,
// marital status, união de facto, education, employment, occupation, industry,
// work status, transport, nationality, birth country, country lived in, then
// the positions of both parents and the spouse in the same home.

export const pick = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;

export const REGIONS = {
  mirandes: 'Terra de Miranda', transmontano: 'Trás-os-Montes', minhoto: 'Minho', tripeiro: 'Porto', beirao: 'Beiras',
  ribatejano: 'Ribatejo', lisboeta: 'Lisboa', sadino: 'Setúbal', alentejano: 'Alentejo', algarvio: 'Algarve',
  micaelense: 'São Miguel', acoriano: 'Açores', madeirense: 'Madeira'
};

// Born or lived abroad.
const ABROAD = {
  FR: { em: 'em França', land: 'França' },
  CH: { em: 'na Suíça', land: 'Suíça' },
  LU: { em: 'no Luxemburgo', land: 'Luxemburgo' },
  DE: { em: 'na Alemanha', land: 'Alemanha' },
  BENL: { em: 'na Bélgica', land: 'Bélgica' },
  GB: { em: 'em Inglaterra', land: 'Inglaterra' },
  BR: { em: 'no Brasil', land: 'Brasil' },
  VE: { em: 'na Venezuela', land: 'Venezuela' },
  USCA: { em: 'na América', land: 'América' },
  AO: { em: 'em Angola', land: 'Angola' },
  MZ: { em: 'em Moçambique', land: 'Moçambique' },
  CV: { em: 'em Cabo Verde', land: 'Cabo Verde' },
  GW: { em: 'na Guiné-Bissau', land: 'Guiné-Bissau' },
  ST: { em: 'em São Tomé', land: 'São Tomé' },
  EAST: { em: 'na Ucrânia', land: 'Ucrânia' },
  SASIA: { em: 'no Nepal', land: 'Nepal' },
  CHINA: { em: 'na China', land: 'China' },
  ES: { em: 'em Espanha', land: 'Espanha' }
};

// ---------------------------------------------------------------- names
const NAMES = {
  M: { old: ['Maria da Conceição', 'Albertina', 'Gracinda', 'Deolinda', 'Ermelinda', 'Rosa', 'Lurdes', 'Amélia', 'Celeste', 'Aurora', 'Arminda', 'Glória', 'Otília', 'Laurinda'],
       mid: ['Paula', 'Sandra', 'Sónia', 'Carla', 'Fernanda', 'Isabel', 'Ana Paula', 'Cristina', 'Helena', 'Lúcia', 'Teresa', 'Manuela', 'Fátima'],
       young: ['Joana', 'Catarina', 'Inês', 'Rita', 'Sara', 'Andreia', 'Vanessa', 'Patrícia', 'Tânia', 'Marta', 'Daniela'],
       kid: ['Beatriz', 'Matilde', 'Leonor', 'Carolina', 'Mariana', 'Lara', 'Alice', 'Francisca', 'Maria', 'Benedita'] },
  H: { old: ['Manuel', 'Joaquim', 'António', 'Américo', 'Armindo', 'Albino', 'Custódio', 'Aníbal', 'Agostinho', 'Abílio', 'Belmiro', 'Adelino', 'Silvino'],
       mid: ['José Carlos', 'Paulo', 'Rui', 'Luís', 'Jorge', 'Carlos', 'Nuno', 'Vítor', 'Sérgio', 'Mário', 'Fernando'],
       young: ['Tiago', 'Hugo', 'Bruno', 'Diogo', 'Ricardo', 'Pedro', 'Fábio', 'Gonçalo', 'André', 'Rúben', 'Marco'],
       kid: ['Rodrigo', 'Martim', 'Santiago', 'Duarte', 'Tomás', 'Francisco', 'Afonso', 'Lourenço', 'Gabriel', 'Salvador'] }
};
const FOREIGN_NAMES = {
  BR: { M: ['Thaís', 'Jéssica', 'Débora', 'Thayná'], H: ['Thiago', 'Wellington', 'Kauã', 'Cleiton'] },
  EAST: { M: ['Oksana', 'Iryna', 'Olena'], H: ['Oleksandr', 'Vasyl', 'Andrii'] },
  SASIA: { M: ['Priya', 'Sunita'], H: ['Ramesh', 'Bikash', 'Arjun'] },
  CV: { M: ['Djamila', 'Nelma'], H: ['Edmilson', 'Adilson'] }, GW: { M: ['Fatumata'], H: ['Braima', 'Mamadu'] },
  AO: { M: ['Nelma', 'Edna'], H: ['Nelson', 'Edson'] }, MZ: { M: ['Neusa'], H: ['Elton'] }, ST: { M: ['Ilda'], H: ['Osvaldo'] },
  VE: { M: ['Yuleisy', 'Génesis'], H: ['Yorman', 'Jhonny'] }, CHINA: { M: ['Mei', 'Li Na'], H: ['Wei', 'Jun'] },
  GB: { M: ['Margaret', 'Sue'], H: ['Nigel', 'Clive'] }, USCA: { M: ['Ashley', 'Kimberly'], H: ['Brian', 'Tony'] },
  FR: { M: ['Jessica', 'Mélanie', 'Cindy'], H: ['Kevin', 'Mickaël', 'Jérémy'] }, CH: { M: ['Sabrina'], H: ['Steve'] },
  LU: { M: ['Cindy'], H: ['Kevin'] }, DE: { M: ['Jennifer'], H: ['Patrick'] }, ES: { M: ['Lucía'], H: ['Javier'] }
};
const RURAL = new Set(['mirandes', 'transmontano', 'beirao', 'alentejano', 'minhoto']);

// Short words for each occupation (ISCO-08 minor groups, as INE codes them).
const JOB = {
  '01': 'oficial do Exército', '02': 'sargento', '03': 'militar', '11': 'dirigente público', '112': 'diretor-geral',
  '121': 'diretor de serviços', '122': 'diretor de marketing', '13': 'diretor de produção', '133': 'diretor de informática',
  '14': 'gerente', '141': 'gerente de restaurante', '142': 'dono da loja', '211': 'químico', '212': 'estatístico',
  '213': 'biólogo', '214': 'engenheiro', '215': 'engenheiro eletrotécnico', '216': 'arquiteto', '221': 'médico', '222': 'enfermeiro',
  '223': 'terapeuta alternativo', '224': 'paramédico', '225': 'veterinário', '226': 'fisioterapeuta', '231': 'professor universitário',
  '232': 'professor', '233': 'professor do secundário', '234': 'educador de infância', '235': 'formador', '241': 'contabilista',
  '242': 'consultor', '243': 'gestor de marketing', '251': 'programador', '252': 'informático', '261': 'advogado',
  '262': 'bibliotecário', '263': 'sociólogo', '264': 'jornalista', '265': 'artista', '31': 'técnico', '312': 'encarregado de obra',
  '32': 'técnico de saúde', '321': 'técnico de farmácia', '322': 'auxiliar de enfermagem', '33': 'técnico administrativo',
  '332': 'vendedor', '333': 'agente imobiliário', '334': 'secretário', '335': 'funcionário das Finanças', '342': 'personal trainer',
  '343': 'técnico de cultura', '35': 'técnico de informática', '41': 'administrativo', '42': 'rececionista', '421': 'caixa de banco',
  '43': 'administrativo', '432': 'fiel de armazém', '44': 'administrativo', '511': 'guia turístico', '512': 'cozinheiro',
  '513': 'empregado de mesa', '514': 'cabeleireiro', '515': 'governante', '516': 'trabalhador de serviços', '521': 'feirante',
  '522': 'empregado de loja', '523': 'operador de caixa', '524': 'vendedor', '531': 'auxiliar de educação', '532': 'auxiliar de lar',
  '541': 'segurança', '61': 'agricultor', '612': 'criador de gado', '621': 'sapador florestal', '622': 'pescador', '63': 'agricultor',
  '71': 'trolha', '712': 'canalizador', '713': 'pintor', '72': 'serralheiro', '723': 'mecânico', '73': 'artesão', '74': 'eletricista',
  '75': 'operário', '751': 'talhante', '752': 'carpinteiro', '753': 'costureiro', '8': 'operador de máquinas', '821': 'operário de montagem',
  '831': 'maquinista', '832': 'motorista', '833': 'camionista', '834': 'operador de máquinas pesadas', '835': 'marinheiro',
  '91': 'trabalhador de limpezas', '92': 'trabalhador agrícola', '93': 'servente', '94': 'ajudante de cozinha', '95': 'vendedor de rua',
  '96': 'trabalhador'
};
const jobOf = c => c ? (JOB[c] || JOB[c.slice(0, 2)] || JOB[c.slice(0, 1)] || 'trabalhador') : null;
const fem = (w, sex) => {
  if (sex !== 'M' || !w) return w;
  const swaps = [['diretor-geral', 'diretora-geral'], ['administrativo', 'administrativa'], ['diretor', 'diretora'], ['engenheiro', 'engenheira'], ['médico', 'médica'], ['enfermeiro', 'enfermeira'],
    ['professor', 'professora'], ['educador', 'educadora'], ['formador', 'formadora'], ['programador', 'programadora'], ['informático', 'informática'],
    ['advogado', 'advogada'], ['bibliotecário', 'bibliotecária'], ['sociólogo', 'socióloga'], ['técnico', 'técnica'], ['encarregado', 'encarregada'],
    ['auxiliar', 'auxiliar'], ['vendedor', 'vendedora'], ['secretário', 'secretária'], ['funcionário', 'funcionária'], ['empregado', 'empregada'],
    ['cozinheiro', 'cozinheira'], ['cabeleireiro', 'cabeleireira'], ['agricultor', 'agricultora'], ['criador', 'criadora'], ['pescador', 'pescadora'],
    ['pintor', 'pintora'], ['mecânico', 'mecânica'], ['operário', 'operária'], ['carpinteiro', 'carpinteira'], ['costureiro', 'costureira'],
    ['motorista', 'motorista'], ['trabalhador', 'trabalhadora'], ['químico', 'química'], ['biólogo', 'bióloga'], ['arquiteto', 'arquiteta'],
    ['contabilista', 'contabilista'], ['consultor', 'consultora'], ['gestor', 'gestora'], ['dono', 'dona'], ['operador', 'operadora'],
    ['servente', 'servente'], ['ajudante', 'ajudante'], ['fiel', 'fiel'], ['estatístico', 'estatística'], ['veterinário', 'veterinária'],
    ['dirigente', 'dirigente'], ['oficial', 'oficial'], ['governante', 'governanta'], ['talhante', 'talhante'], ['eletricista', 'eletricista'],
    ['serralheiro', 'serralheira'], ['trolha', 'trolha'], ['canalizador', 'canalizadora'], ['marinheiro', 'marinheira'], ['maquinista', 'maquinista']];
  for (const [a, b] of swaps) if (w.startsWith(a)) { w = b + w.slice(a.length); break; }
  return w.replace(/ administrativo$/, ' administrativa').replace(/ eletrotécnico$/, ' eletrotécnica').replace(/ público$/, ' pública').replace(/ alternativo$/, ' alternativa').replace(/ universitário$/, ' universitária').replace(/ turístico$/, ' turística').replace(/ florestal$/, ' florestal');
};

// ---------------------------------------------------------------- people
const COLORS = ['#e63946', '#2a9d8f', '#4f86c6', '#f4a261', '#9b5de5', '#06d6a0', '#f15bb5', '#c9a227', '#8ecae6'];

export function buildFamily(h) {
  const ppl = h.p.map((r, i) => ({
    i, sex: r[0], age: r[1], marital: r[2], udf: r[3] === 1, educ: r[4], emp: r[5], occ: r[6], ind: r[7], sitprof: r[8],
    transport: r[9], nat: r[10], born: r[11], abroad: r[12], pa: r[13], pb: r[14], sp: r[15], color: COLORS[i % COLORS.length]
  }));
  const kidsOf = i => ppl.filter(p => p.pa === i || p.pb === i);
  // The anchor is the oldest person with a child in the home, else the oldest.
  const byAge = [...ppl].sort((a, b) => b.age - a.age);
  const anchor = byAge.find(p => kidsOf(p.i).length) || byAge[0];
  const gen = new Map([[anchor.i, 0]]);
  if (anchor.sp != null) gen.set(anchor.sp, 0);
  for (let round = 0; round < 4; round++) for (const p of ppl) {
    for (const par of [p.pa, p.pb]) if (par != null && gen.has(par) && !gen.has(p.i)) gen.set(p.i, gen.get(par) + 1);
    if (!gen.has(p.i) && p.sp != null && gen.has(p.sp)) gen.set(p.i, gen.get(p.sp));
    if (gen.has(p.i)) for (const k of kidsOf(p.i)) if (!gen.has(k.i)) gen.set(k.i, gen.get(p.i) + 1);
    if (!gen.has(p.i) && (p.pa != null || p.pb != null)) {
      const par = ppl[p.pa ?? p.pb];
      if (gen.has(par.i)) gen.set(p.i, gen.get(par.i) + 1);
    }
  }
  const maxGen = Math.max(...gen.values());
  const blood = new Set([anchor.i]);
  for (const p of ppl) if ([p.pa, p.pb].some(x => x != null && blood.has(x))) blood.add(p.i);
  const F = p => p.sex === 'M';
  for (const p of ppl) {
    const g = gen.get(p.i);
    let role;
    if (g === 0) role = maxGen >= 2 ? (F(p) ? 'a avó' : 'o avô') : maxGen === 1 ? (F(p) ? 'a mãe' : 'o pai') : (F(p) ? 'a dona da casa' : 'o dono da casa');
    else if (g === 1) role = blood.has(p.i) ? (F(p) ? 'a filha' : 'o filho') : (F(p) ? 'a nora' : 'o genro');
    else if (g === 2) role = F(p) ? 'a neta' : 'o neto';
    else if (g === 3) role = F(p) ? 'a bisneta' : 'o bisneto';
    else if (Math.abs(p.age - anchor.age) < 14) role = F(p) ? 'a irmã' : 'o irmão';
    else if (p.age >= 18) role = p.age > anchor.age - 25 ? (F(p) ? 'a prima' : 'o primo') : (F(p) ? 'a prima que ninguém sabe de onde vem' : 'o primo que ninguém sabe de onde vem');
    else role = F(p) ? 'a sobrinha' : 'o sobrinho';
    p.role = role;
    p.gen = g;
  }
  // names
  const used = new Set();
  for (const p of ppl) {
    const origin = p.born || null;
    const yob = 2021 - p.age;
    let pool;
    if (origin && FOREIGN_NAMES[origin] && (p.nat === 'Foreign' || chance(0.6))) pool = FOREIGN_NAMES[origin][p.sex];
    else pool = NAMES[p.sex][yob < 1956 ? 'old' : yob < 1981 ? 'mid' : yob < 2003 ? 'young' : 'kid'];
    let name = pick(pool), tries = 0;
    while (used.has(name) && tries++ < 12) name = pick(pool);
    used.add(name);
    if (p.age >= 70 && RURAL.has(h.v) && chance(0.7)) name = 'Ti ' + name.split(' ')[0];
    p.name = name;
    p.job = fem(jobOf(p.occ), p.sex);
    p.over = ABROAD[p.born] || ABROAD[p.abroad] || null;
    p.mwl = h.v === 'mirandes' && p.age >= 55 && !p.over;
    p.kind = kind(p);
  }
  // Terra de Miranda always has somebody who speaks the language: the eldest, when nobody is old.
  if (h.v === 'mirandes' && !ppl.some(p => p.mwl)) (byAge.find(p => !p.over) || byAge[0]).mwl = true;
  return { v: h.v, ppl };
}

function kind(p) {
  if (p.age < 6) return 'baby';
  if (p.age < 13) return 'kid';
  if (p.age < 18) return 'teen';
  if (p.emp === '21') return 'student';
  if (p.emp === '12') return 'unemployed';
  if (p.emp === '23') return 'retired';
  if (p.emp === '22') return 'home';
  if (p.emp === '11') return 'worker';
  return 'other';
}

export const describe = p => {
  const bits = [p.age + ' anos'];
  if (p.kind === 'worker' && p.job) bits.push(p.sitprof === '1' || p.sitprof === '2' ? (p.sex === 'M' ? 'patroa, ' : 'patrão, ') + p.job : p.job);
  else bits.push({ baby: p.age < 3 ? 'bebé' : 'no infantário', kid: 'na primária', teen: 'adolescente', student: 'estudante', unemployed: p.sex === 'M' ? 'desempregada' : 'desempregado',
    retired: p.sex === 'M' ? 'reformada' : 'reformado', home: p.sex === 'M' ? 'doméstica' : 'doméstico', worker: 'trabalha', other: 'não trabalha' }[p.kind]);
  if (p.born) bits.push('nasceu ' + (ABROAD[p.born]?.em || 'noutro país'));
  else if (p.abroad && ABROAD[p.abroad]) bits.push('viveu ' + ABROAD[p.abroad].em);
  if (p.marital === '4') bits.push(p.sex === 'M' ? 'divorciada' : 'divorciado');
  if (p.udf) bits.push('em união de facto');
  return bits.join(', ');
};
