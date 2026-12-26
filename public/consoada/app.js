/* Consoada ao calhas: a hidden toy for friends. A household is drawn from the
 * synthetic population (familias.json, a sample of v1.2.0's private homes of
 * three to nine people), each person gets a name, a role at the table and a
 * caricature from their real columns, and a dinner script is played line by
 * line. The script comes from the engine below; with the group's passphrase
 * the site's function (/api/consoada) asks a language model for a wilder one.
 *
 * Person rows in familias.json:
 * [sex, age, marital, uniao_de_facto, educ, employment, occupation, industry,
 *  sitprof, transport, religion, nationality, birth_country, abroad_country,
 *  parent_a, parent_b, spouse]   (indexes point inside the same home)
 */
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---------------------------------------------------------------- random
let seed = Date.now() % 2147483647;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const chance = p => rnd() < p;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------- regions
const REGIONS = {
  mirandes: 'Terra de Miranda (mirandês)', transmontano: 'Trás-os-Montes', minhoto: 'Minho',
  tripeiro: 'Porto', beirao: 'Beiras', ribatejano: 'Ribatejo', lisboeta: 'Lisboa',
  sadino: 'Setúbal', alentejano: 'Alentejo', algarvio: 'Algarve', micaelense: 'São Miguel',
  acoriano: 'Outras ilhas dos Açores', madeirense: 'Madeira'
};

const VOICES = {
  tripeiro: { inter: ['Carago,', 'Ó filho,', 'Atão,', 'Fogo,'], tail: [', carago!', ', home!', ', tás a ber?'],
    dish: 'bacalhau com todos', sweet: 'rabanadas e aletria', drink: 'vinho verde', toast: 'À nossa, carago!',
    team: 'o Porto', fx: ['vb'], pride: [
      'Quem é que pediu uma imperial? Aqui é um fino, carago!',
      'Lisboa é muito bonita para visitar. Viver é cá em cima.',
      'Amanhã é francesinha. Isso do peru é coisa de Lisboa.',
      'No Porto não se fala alto. Fala-se com sentimento!'] },
  minhoto: { inter: ['Ó home,', 'Carago,', 'Ai Jesus,'], tail: [', home!', ', carago!'],
    dish: 'bacalhau com todos e polvo', sweet: 'mexidos e rabanadas', drink: 'verde tinto na malga', toast: 'Saúde, e que o verde não falte!',
    team: 'o Braga', fx: ['vb'], pride: [
      'O verde tinto bebe-se na malga, não nesses copos de pé alto.',
      'Os mexidos da avó têm mais vinho do que mel, e é por isso que são bons.',
      'Aqui chove nove meses por ano e nos outros três está a ameaçar.'] },
  transmontano: { inter: ['Carago,', 'Ó rapaz,', 'Arre,'], tail: [', carago!', ', ó rapaz.'],
    dish: 'polvo e bacalhau', sweet: 'rabanadas e sonhos', drink: 'tinto da adega', toast: 'À nossa, e que o frio não nos leve!',
    team: 'o Benfica', fx: ['vb', 'tch'], pride: [
      'Para lá do Marão mandam os que cá estão!',
      'Aqui são nove meses de inverno e três de inferno.',
      'Este presunto é da casa. O do supermercado é plástico.',
      'Lá fora estão quatro graus negativos e a lareira é a única que trabalha nesta casa.'] },
  mirandes: { inter: ['Ai,', 'Ó rapaz,', 'Arre,'], tail: [', carago!'],
    dish: 'bacalhau, polvo e chouriças da matança', sweet: 'rabanadas', drink: 'vinho da terra', toast: 'Saúde, i Feliç Natal!',
    team: 'o Benfica', fx: ['vb', 'tch'], pride: [
      'O mirandês é língua oficial desde 1999, só para saberem.',
      'Depois da ceia vamos à fogueira do galo no largo. O tio leva a garrafa.',
      'A posta mirandesa ganha a qualquer peru. Isso é ciência.',
      'Os pauliteiros vêm cá dançar amanhã, se o tio não partir mais nenhum pau.'] },
  beirao: { inter: ['Ai credo,', 'Ó raios,', 'Valha-me Deus,'], tail: [', ó cachopo.', ', credo!'],
    dish: 'bacalhau com couves', sweet: 'filhós e arroz-doce', drink: 'tinto do Dão', toast: 'Saúde, que é o que importa!',
    team: 'o Benfica', fx: ['tch'], pride: [
      'O queijo da Serra quer-se a escorrer, à colher.',
      'Na aldeia já só ficamos nós, a dona Glória e os gatos.',
      'Lá em cima na Serra já nevou e na televisão ninguém fala disso.'] },
  ribatejano: { inter: ['Atão,', 'Eh lá,', 'Ó home,'], tail: [', ó home!'],
    dish: 'bacalhau com grão', sweet: 'fatias douradas e bolo-rei', drink: 'tinto do Cartaxo', toast: 'Saúde, e que venha a Feira da Golegã!',
    team: 'o Benfica', fx: [], pride: [
      'No Ribatejo a gente não anda, vai a cavalo.',
      'O Tejo entrou outra vez na lezíria. O arroz agradece, a estrada não.',
      'Um campino nunca chega atrasado. Chega quando o toiro deixa.'] },
  lisboeta: { inter: ['Epá,', 'Tipo,', 'Ya,', 'Meu,'], tail: [', tás a ver?', ', bué!', ', mano.'],
    dish: 'bacalhau, e amanhã peru', sweet: 'bolo-rei da pastelaria do bairro', drink: 'tinto alentejano', toast: 'Saúde, malta!',
    team: 'o Benfica', fx: [], pride: [
      'Demorei quarenta minutos na Segunda Circular para fazer três quilómetros.',
      'O Norte é bonito, mas chove e falam muito alto.',
      'O nosso bairro já tem mais tuk-tuks do que vizinhos.'] },
  sadino: { inter: ['Ó mano,', 'Atão,', 'Epá,'], tail: [', mano!'],
    dish: 'bacalhau, e amanhã choco frito', sweet: 'bolo-rei e azevias', drink: 'moscatel de Setúbal', toast: 'Saúde, e um moscatel para o caminho!',
    team: 'o Vitória', fx: [], pride: [
      'Quem não comeu choco frito em Setúbal não comeu choco frito.',
      'Os golfinhos do Sado são mais bem tratados do que nós.',
      'Troia é nossa. Os lisboetas só lá vão estacionar.'] },
  alentejano: { inter: ['Atão,', 'Ai mãe,', 'Ó home,', 'Ê,'], tail: [', ó home.', ', ó gente.'],
    dish: 'bacalhau e carne de porco', sweet: 'azevias e filhós', drink: 'tinto da talha', toast: 'Saúde, e devagarinho que se vai ao longe!',
    team: 'o Benfica', fx: ['ger', 'ri'], pride: [
      'Pressa é coisa de quem não sabe viver.',
      'Na planície vê-se o Pai Natal a chegar com três dias de antecedência.',
      'A gente aqui sesteia até em dezembro.',
      'Isto de jantar às oito é para lisboetas. Aqui come-se quando se tem fome e a fome vem devagar.'] },
  algarvio: { inter: ['Ê moce,', 'Atão,', 'Chiça,'], tail: [', moce!', ', ê moce.'],
    dish: 'bacalhau e polvo', sweet: 'estrelas de figo e Dom Rodrigo', drink: 'medronho', toast: 'Saúde, moce, e um medronho para aquecer!',
    team: 'o Farense', fx: ['ao'], pride: [
      'Em agosto isto é dos ingleses. Em dezembro é nosso outra vez.',
      'A casa está alugada aos turistas até março, eu durmo na garagem.',
      'Ninguém conhece o Algarve no inverno. Ainda bem.'] },
  micaelense: { inter: ['Ai home,', 'Ah filho,', 'Ah bom,'], tail: [', home!', ', querida.'],
    dish: 'bacalhau e galinha', sweet: 'massa sovada e arroz-doce', drink: 'licor de maracujá', toast: 'Saúde, e que o Senhor Santo Cristo nos proteja!',
    team: 'o Santa Clara', fx: ['u'], pride: [
      'No continente ninguém nos percebe. Ainda bem, que é para não ouvirem o que a gente diz deles.',
      'O ananás de São Miguel é o melhor do mundo. O resto é lata.',
      'Desta janela vê-se a lagoa. Quando não há nevoeiro, que é nunca.'] },
  acoriano: { inter: ['Ai home,', 'Ah filho,', 'Credo,'], tail: [', home!'],
    dish: 'alcatra e bacalhau', sweet: 'massa sovada', drink: 'vinho de cheiro', toast: 'Saúde, e que o barco chegue!',
    team: 'o Benfica', fx: [], pride: [
      'O barco das compras não veio por causa do mar, por isso o bolo-rei é de setembro.',
      'A gente aqui não tem pressa. O mar é que manda.',
      'Na Terceira até o Natal leva tourada à corda, se o padre deixar.'] },
  madeirense: { inter: ['Ah home,', 'Ai Jesus,', 'Ah ganda,'], tail: [', home!'],
    dish: "carne vinha d'alhos com semilhas", sweet: 'bolo de mel e broas', drink: 'poncha', toast: 'Saúde, e venha mais poncha!',
    team: 'o Marítimo', fx: [], pride: [
      'Aqui a Festa começa no dia 16, com as missas do parto. No continente só acordam no dia 24.',
      'O bolo de mel parte-se à mão. Com faca dá azar.',
      'O fogo de artifício do fim do ano está no Guinness. O vosso está no YouTube.',
      'Já sabem a bilhardice da vizinha? Não? Atão eu conto.'] }
};

// Mirandese lines for the elders of Terra de Miranda. Written from the
// language's published rules (lh-, ie/uo, an, i, l/la/ls, b for v, ye, nun);
// a caricature, with the Portuguese beneath.
const MWL = {
  greet: [['Buonas nuites, mius queridos! Feliç Natal i Buonas Fiestas!', 'Boa noite, meus queridos! Feliz Natal e Boas Festas!']],
  food: [['Comei, comei, que la lhuna yá bai alta!', 'Comei, comei, que a lua já vai alta!'],
         ['Este anho l bacalhau stá mais caro que la baca!', 'Este ano o bacalhau está mais caro que a vaca!']],
  lang: [['You falo como bós i bós nun falais como you!', 'Eu falo como vós e vós não falais como eu!'],
         ['Esta ye la nuossa lhéngua, i quien nun gusta, que baia a la fuonte!', 'Esta é a nossa língua, e quem não gosta que vá à fonte!']],
  old: [['Ne l miu tiempo nun habie Pai Natal: habie l Menino i chegaba!', 'No meu tempo não havia Pai Natal: havia o Menino e chegava!']],
  clothes: [['L zgusto que me dás, rapaç, cun essas calças rotas!', 'O desgosto que me dás, rapaz, com essas calças rotas!']],
  tired: [['Nun me çcansais, que you yá nun tengo eidade para estas cousas.', 'Não me canseis, que eu já não tenho idade para estas coisas.']],
  phone: [['L telemóble? You nun sei que ye isso, i bibo bien sin el.', 'O telemóvel? Eu não sei o que é isso, e vivo bem sem ele.']],
  love: [['Quando ye que te casas? You quiero ber netos antes de ir pa la tierra!', 'Quando é que te casas? Quero ver netos antes de ir para a terra!']],
  land: [['Ai, la mie tierra! Nun hai tierra cumo esta.', 'Ai, a minha terra! Não há terra como esta.']],
  rain: [['Nun chobe hai trés meses i la huorta stá seca.', 'Não chove há três meses e a horta está seca.']],
  toast: [['Saúde i Feliç Natal! I que l anho nuobo seia melhor que este.', 'Saúde e Feliz Natal! E que o ano novo seja melhor que este.']],
  bed: [['Bai-te a deitar, que manhana hai missa!', 'Vai-te deitar, que amanhã há missa!']]
};

// Born or lived abroad: an overlay on top of the region's voice.
const ABROAD = {
  FR: { em: 'em França', inter: ['Oh là là,', 'Bon,'], tail: [', ça va?', ', avec le bacalhau.'], land: 'França', joke: 'Là-bas en France, le Noël c\'est autre chose. Foie gras, champagne, et le patron nous dá o dia 26!' },
  CH: { em: 'na Suíça', inter: ['Bon,', 'Alors,'], tail: [', ça va?'], land: 'Suíça', joke: 'Na Suíça o comboio chega à hora. Aqui o bacalhau chega à hora e já é muito.' },
  LU: { em: 'no Luxemburgo', inter: ['Alors,', 'Bon,'], tail: [', ça va?'], land: 'Luxemburgo', joke: 'No Luxemburgo metade da obra é portuguesa e a outra metade é do meu cunhado.' },
  DE: { em: 'na Alemanha', inter: ['Also,', 'Ja,'], tail: [', ja?'], land: 'Alemanha', joke: 'Na Alemanha o Natal tem mercado, vinho quente e regras. Aqui só tem vinho.' },
  BENL: { em: 'na Bélgica', inter: ['Allez,'], tail: [', hein?'], land: 'Bélgica', joke: 'Em Bruxelas trago chocolate, aqui levo chouriço. É o comércio internacional.' },
  GB: { em: 'em Inglaterra', inter: ['Lovely,', 'Oh dear,'], tail: [', innit?'], land: 'Inglaterra', joke: 'Em Inglaterra comemos peru com molho de pão. Sim, molho de pão. Não se riam.' },
  BR: { em: 'no Brasil', inter: ['Nossa,', 'Gente,'], tail: [', cara.', ', gente!'], land: 'Brasil', joke: 'No Brasil o Natal é a trinta e cinco graus, com piscina e farofa. Aqui eu tô congelando, gente!', br: true },
  VE: { em: 'na Venezuela', inter: ['Chévere,', 'Ay,'], tail: [', pana.'], land: 'Venezuela', joke: 'Na Venezuela fazíamos hallacas na noite de Natal. Aqui tentei fazer com bacalhau e a avó benzeu-se.' },
  USCA: { em: 'na América', inter: ['Oh my God,', 'Honey,'], tail: [', honey.', ', no problem.'], land: 'América', joke: 'Na América o Natal começa em outubro, com as luzes. Aqui o tio ainda não pôs a lâmpada da cozinha.' },
  AO: { em: 'em Angola', inter: ['Ya,', 'Epá,'], tail: [', kota.', ', bué.'], land: 'Angola', joke: 'Em Luanda o Natal é na praia, kota. Aqui é de cachecol à lareira.' },
  MZ: { em: 'em Moçambique', inter: ['Epá,'], tail: [', mano.'], land: 'Moçambique', joke: 'Em Maputo havia camarão no Natal. Aqui há bacalhau. É o mesmo mar, mais frio.' },
  CV: { em: 'em Cabo Verde', inter: ['Nha gente,'], tail: [', nhô.'], land: 'Cabo Verde', joke: 'Em Cabo Verde há cachupa no Natal e morabeza o ano todo. Aqui há bacalhau e reclamações.' },
  GW: { em: 'na Guiné-Bissau', inter: ['Epá,'], tail: [', irmão.'], land: 'Guiné-Bissau', joke: 'Em Bissau o Natal é na rua com a família toda. Aqui é na sala com a família toda e mais frio.' },
  ST: { em: 'em São Tomé', inter: ['Leve-leve,'], tail: [', leve-leve.'], land: 'São Tomé', joke: 'Em São Tomé dizemos leve-leve. Esta família devia aprender.' },
  EAST: { em: 'na Ucrânia', inter: ['Muito obrigado,'], tail: [', muito obrigado.'], land: 'Ucrânia', joke: 'Na minha terra o Natal é a 7 de janeiro. Por isso para mim isto é só um ensaio geral.' },
  SASIA: { em: 'no Nepal', inter: ['Namaste,'], tail: [', boss.'], land: 'Nepal', joke: 'Trabalho na estufa doze horas e mesmo assim sou o único que lava a loiça aqui.' },
  CHINA: { em: 'na China', inter: ['Ai,'], tail: ['.'], land: 'China', joke: 'Na loja vendi trezentas luzes de Natal hoje. Esta casa comprou quatro e só funciona uma.' },
  ES: { em: 'em Espanha', inter: ['Hombre,', 'Venga,'], tail: [', hombre.'], land: 'Espanha', joke: 'Em Espanha jantamos às onze da noite. Vocês já vão na sobremesa e eu ainda estou a lanchar.' }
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
  const swaps = [['diretor-geral', 'diretora-geral'], ['diretor', 'diretora'], ['engenheiro', 'engenheira'], ['médico', 'médica'], ['enfermeiro', 'enfermeira'],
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
const COLORS = ['#b3122a', '#1f5f3f', '#1d4f91', '#c77700', '#6a2c70', '#2f7f86', '#8a5a1f', '#5e5e5e', '#a83d75'];

function buildFamily(h) {
  const n = h.p.length;
  const ppl = h.p.map((r, i) => ({
    i, sex: r[0], age: r[1], marital: r[2], udf: r[3] === 1, educ: r[4], emp: r[5], occ: r[6], ind: r[7], sitprof: r[8],
    transport: r[9], relig: r[10], nat: r[11], born: r[12], abroad: r[13], pa: r[14], pb: r[15], sp: r[16], color: COLORS[i % COLORS.length]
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
    else if (g === 1) role = blood.has(p.i) ? (maxGen >= 2 || p.age > 25 ? (F(p) ? 'a filha' : 'o filho') : (F(p) ? 'a filha' : 'o filho')) : (F(p) ? 'a nora' : 'o genro');
    else if (g === 2) role = F(p) ? 'a neta' : 'o neto';
    else if (g === 3) role = F(p) ? 'a bisneta' : 'o bisneto';
    else if (Math.abs(p.age - anchor.age) < 14) role = F(p) ? 'a irmã' : 'o irmão';
    else if (p.age >= 18) role = p.age > anchor.age - 25 ? (F(p) ? 'a prima' : 'o primo') : (F(p) ? 'a prima que ninguém sabe de onde vem' : 'o primo que ninguém sabe de onde vem');
    else role = F(p) ? 'a sobrinha' : 'o sobrinho';
    if (g === 1 && maxGen === 1 && p.age < 18 && blood.has(p.i)) role = F(p) ? 'a filha' : 'o filho';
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
    if (p.age >= 70 && RURAL.has(h.v) && chance(0.7)) name = (p.sex === 'M' ? 'Ti ' : 'Ti ') + name.split(' ')[0];
    p.name = name;
    p.job = fem(jobOf(p.occ), p.sex);
    p.over = ABROAD[p.born] || ABROAD[p.abroad] || null;
    p.mwl = h.v === 'mirandes' && p.age >= 55 && !p.over;
    p.strength = p.over ? 0.3 : p.age >= 60 ? 1 : p.age >= 35 ? 0.6 : 0.25;
    p.kind = kind(p);
  }
  return { h, ppl, anchor, voice: VOICES[h.v] };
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

const placeName = s => s.replace(/(?!^)\b(Da|Das|Do|Dos|De|E)\b/g, w => w.toLowerCase());
const describe = p => {
  const bits = [p.age + ' anos'];
  if (p.kind === 'worker' && p.job) bits.push(p.sitprof === '1' || p.sitprof === '2' ? (p.sex === 'M' ? 'patroa, ' : 'patrão, ') + p.job : p.job);
  else bits.push({ baby: 'bebé', kid: 'na primária', teen: 'adolescente', student: p.sex === 'M' ? 'estudante' : 'estudante', unemployed: p.sex === 'M' ? 'desempregada' : 'desempregado',
    retired: p.sex === 'M' ? 'reformada' : 'reformado', home: p.sex === 'M' ? 'doméstica' : 'doméstico', worker: 'trabalha', other: 'sem ocupação declarada' }[p.kind]);
  if (p.born) bits.push('nasceu ' + (ABROAD[p.born]?.em || 'noutro país'));
  else if (p.abroad && ABROAD[p.abroad]) bits.push('viveu ' + ABROAD[p.abroad].em);
  if (p.marital === '4') bits.push(p.sex === 'M' ? 'divorciada' : 'divorciado');
  if (p.udf) bits.push('em união de facto');
  return bits.join(', ');
};

// ---------------------------------------------------------------- speech
const VB_SKIP = /^(vou|vai|vais|vá)$/i;
function accent(text, p, fam) {
  const v = fam.voice, s = p.strength;
  let t = text;
  for (const fx of v.fx) {
    if (fx === 'vb') t = t.replace(/[\wÀ-ÿ]+/g, w => (/v/i.test(w) && !VB_SKIP.test(w) && rnd() < s * 0.8) ? w.replace(/v/g, 'b').replace(/V/g, 'B') : w);
    if (fx === 'tch') t = t.replace(/\bch/gi, m => rnd() < s * 0.5 ? (m[0] === 'C' ? 'Tch' : 'tch') : m);
    if (fx === 'ger') t = t.replace(/\b(estou|estás|está|estamos|estão|ando|anda|andas|andam) a ([a-zà-ÿ]+?)(ar|er|ir)\b/gi,
      (m, a, r, e) => rnd() < s ? `${a.replace(/^est/i, 't')} ${r}${{ ar: 'ando', er: 'endo', ir: 'indo' }[e.toLowerCase()]}` : m);
    if (fx === 'ri') t = t.replace(/\b([a-zà-ÿ]+?(ar|er|ir))([.!?])/gi, (m, w, e, q) => rnd() < s * 0.5 ? `${w}i${q}` : m);
    if (fx === 'ao') t = t.replace(/ão\b/g, m => rnd() < s * 0.7 ? 'ã' : m);
    if (fx === 'u') t = t.replace(/\b(tu|tudo|nunca|muito|mulher|futebol|fruta|açúcar|juízo|um|uma)\b/gi, w => rnd() < s * 0.7 ? w.replace(/u/, 'ü').replace(/U/, 'Ü') : w);
  }
  if (p.over?.br) t = t.replace(/\btu\b/gi, 'você').replace(/\b(estou|está|estás) a ([a-zà-ÿ]+?)(ar|er|ir)\b/gi, (m, a, r, e) => `${a === 'estou' ? 'tô' : 'tá'} ${r}${{ ar: 'ando', er: 'endo', ir: 'indo' }[e]}`);
  const inter = p.over ? (chance(0.5) ? p.over.inter : v.inter) : v.inter;
  const tail = p.over ? (chance(0.5) ? p.over.tail : v.tail) : v.tail;
  if (p.age >= 13 && rnd() < 0.15 + 0.3 * s) t = pick(inter) + ' ' + t[0].toLowerCase() + t.slice(1);
  if (p.age >= 13 && rnd() < 0.1 + 0.25 * s && /[.!]$/.test(t)) t = t.slice(0, -1) + pick(tail);
  return t;
}

function line(p, text, fam, tag) {
  if (p.mwl && tag && MWL[tag] && rnd() < 0.8) { const [m, g] = pick(MWL[tag]); return { who: p.i, text: m, gloss: g }; }
  return { who: p.i, text: accent(text, p, fam) };
}
const stage = text => ({ stage: true, text });

// ---------------------------------------------------------------- beats
// Each beat takes the family and returns lines, or null when it does not fit.
const A = (p, f, m) => p.sex === 'M' ? f : m; // sex 'M' is mulher: the feminine form first
// What b calls a at the table.
const call = (a, b) => {
  if (a.gen === 0 && b.gen === 1 && b.role.match(/filh/)) return A(a, 'Mãe', 'Pai');
  if (a.gen === 0 && b.gen >= 2) return A(a, 'Avó', 'Avô');
  if (a.gen === 0 && b.gen === 1) return A(a, 'Sogra', 'Sogro');
  return A(a, 'Tia', 'Tio');
};
const first = p => p.name.replace(/^Ti /, '');
const oldest = ppl => [...ppl].sort((a, b) => b.age - a.age)[0];
const adults = ppl => ppl.filter(p => p.age >= 18);
const elders = ppl => ppl.filter(p => p.age >= 60);
const other = (ppl, ...not) => { const r = ppl.filter(p => !not.includes(p) && p.age >= 13); return r.length ? pick(r) : null; };

const OPEN = fam => {
  const { ppl, voice } = fam;
  const host = [...ppl].filter(p => p.age >= 30).sort((a, b) => (b.sex === 'M') - (a.sex === 'M') || b.age - a.age)[0] || oldest(ppl);
  const out = [stage(`Noite de 24 de dezembro em ${placeName(fam.h.f)}. Na mesa: ${voice.dish}. Na cozinha: ${voice.sweet}. Na garrafa: ${voice.drink}.`)];
  out.push(line(host, `Para a mesa, que o ${voice.dish.split(',')[0].split(' e ')[0]} arrefece! Quem não vier agora come frio.`, fam, 'greet'));
  const late = ppl.filter(p => p.age >= 16 && p !== host && p.transport).sort(() => rnd() - 0.5)[0];
  if (late) {
    const how = { '02': 'Desculpem, não havia lugar para estacionar. Deixei o carro em cima do passeio da vizinha.',
      '03': 'Desculpem, quem conduzia era o outro e ele parou em todas as rotundas.', '04': 'O autocarro das sete passou às oito menos vinte. Como sempre.',
      '07': 'O comboio parou meia hora no meio do nada. Disseram que era uma vaca.', '06': 'O metro parou em todas as estações e mais uma.',
      '09': 'Vim de bicicleta. Doze quilómetros. Estou ótimo. Não me olhem assim.', '01': 'Vim a pé, que é saudável. E porque o carro está na oficina.',
      '08': 'Vim de mota. Sim, com este frio. Não sinto as orelhas.', '10': 'O barco atrasou por causa do mar. O mar não quer saber do Natal.' }[late.transport];
    if (how) out.push(line(late, how, fam));
  }
  return out;
};

const BEATS = [
  // the food war
  fam => {
    const e = fam.ppl.filter(p => p.age >= 55 && (p.sex === 'M' || p.kind === 'home' || p.kind === 'retired'));
    const y = fam.ppl.filter(p => p.age >= 13 && p.age < 40);
    if (!e.length || !y.length) return null;
    const a = pick(e), b = pick(y);
    const out = [line(a, `Come mais, ${first(b)}, estás ${A(b, 'tão magrinha', 'tão magrinho')}. Lá fora não te dão de comer?`, fam, 'food')];
    if (b.kind === 'student' && chance(0.6)) {
      out.push(line(b, `${call(a, b)}, eu sou ${A(b, 'vegetariana', 'vegetariano')} desde 2019. Já te disse três vezes este ano.`, fam));
      out.push(line(a, `Então come só o bacalhau, que peixe não é carne.`, fam));
    } else {
      out.push(line(b, `Já vou no terceiro prato. Se como mais, rebento.`, fam));
      out.push(line(a, `Rebentas nada. No meu tempo comia-se o dobro e ninguém rebentava.`, fam, 'old'));
    }
    return out;
  },
  // what do you do for a living
  fam => {
    const y = fam.ppl.filter(p => ['unemployed', 'student', 'other'].includes(p.kind) && p.age >= 19 && p.age < 45);
    const e = elders(fam.ppl);
    if (!y.length || !e.length) return null;
    const b = pick(y), a = pick(e);
    if (b.kind === 'student') return [
      line(a, `Então, ${first(b)}, esse curso acaba quando?`, fam),
      line(b, `Estou no último ano.`, fam),
      line(other(fam.ppl, a, b) || a, `Estava no último ano o Natal passado também.`, fam),
      line(b, `É um último ano longo. Tem Erasmus pelo meio.`, fam)];
    return [
      line(a, `E trabalho, ${first(b)}? Já arranjaste?`, fam),
      line(b, `Estou a desenvolver um projeto pessoal. Uma startup, tipo.`, fam),
      line(a, `Uma quê?`, fam),
      line(b, `É uma app que liga avós a netos que querem... pronto, esquece.`, fam)];
  },
  // the professional at the table
  fam => {
    const w = fam.ppl.filter(p => p.kind === 'worker' && p.occ);
    if (!w.length) return null;
    const p = pick(w), o = other(fam.ppl, p) || oldest(fam.ppl);
    const c = p.occ, c2 = c.slice(0, 2), c1 = c[0];
    const say = {
      '221': [`Tio, com esse colesterol, essa terceira posta de bacalhau é um suicídio lento.`, `Eu cá prefiro o suicídio rápido. Passa o azeite.`],
      '222': [`Lavaram as mãos? Eu vejo cada coisa no hospital que vocês nem imaginam.`, `Ai, à mesa não, por amor de Deus.`],
      '251': [`A inteligência artificial vai substituir-nos a todos. Menos a avó, que não sabe ligar o computador.`, `Graças a Deus.`],
      '252': [`Alguém me explica porque é que o router está atrás da televisão, dentro de um armário, embrulhado num naperon?`, `Para não apanhar pó.`],
      '212': [`Sabiam que esta família foi gerada por um modelo estatístico?`, `Cala-te e come.`],
      '214': [`Esta mesa está mal dimensionada. Treze pessoas, um metro e oitenta. Isto não dá.`, `Dá sempre. Encolhe a barriga.`],
      '216': [`Quem é que escolheu este papel de parede? Diz-me só para eu saber com quem não falar.`, `Fui eu, em 1987, e está ótimo.`],
      '231': [`Na verdade, a tradição do bacalhau é do século XVI. Há um artigo meu sobre isso.`, `Ninguém leu o teu artigo.`],
      '233': [`Os meus alunos não sabem o que é a Consoada. Um disse-me que era uma série da Netflix.`, `Os teus alunos é que deviam vir cá jantar.`],
      '234': [`Pronto, meninos, vamos todos fazer silêncio e pensar no nosso comportamento.`, `Não estás no infantário.`],
      '241': [`O bacalhau subiu onze por cento. Fiz as contas. Esta ceia custou mais do que o meu IRS.`, `Então não comas.`],
      '261': [`Isto da herança da casa da aldeia, já que estamos todos aqui...`, `Hoje não! É Natal!`],
      '264': [`Isto dava uma reportagem. "Família portuguesa discute bacalhau, ninguém sai ileso."`, `Se escreves isso, não voltas cá.`],
      '265': [`Eu este ano fiz uma instalação sobre o vazio do consumismo natalício.`, `E vendeste?`],
      '512': [`O bacalhau está bom. Mas eu tinha demolhado mais um dia.`, `Então para o ano fazes tu.`],
      '513': [`Ninguém se levanta. Eu sirvo. Estou habituado... habituada. Pronto.`, `Já que estás de pé, traz o vinho.`],
      '514': [`Tia, quem é que te cortou o cabelo? Diz-me só o nome.`, `Foi a vizinha, com a tesoura da costura.`],
      '541': [`Fiquem tranquilos, eu fico de olho na porta. Ninguém entra sem eu ver.`, `É o Pai Natal, filho. Deixa-o entrar.`],
      '832': [`Hoje fiz a A1 três vezes. Ninguém sabe conduzir neste país. Ninguém!`, `Começando por ti.`],
      '833': [`Doze horas de camião, para chegar e ter de ouvir o tio falar de política.`, `Ouvias, que eu estou a falar!`],
      '723': [`Esse carro do primo que está lá fora faz um barulho que eu não gosto nada.`, `É o carro novo!`],
      '71': [`Essa parede tem humidade. Eu digo-vos. Isso é das caleiras.`, `É Natal. Esquece a caleira.`],
      '61': [`Não chove há três meses. Isto vai tudo ao ar. A azeitona este ano foi uma vergonha.`, `Está sempre tudo ao ar e há sempre azeite.`],
      '63': [`As galinhas este ano puseram menos. Até as galinhas estão em crise.`, `As galinhas estão é velhas.`],
      '622': [`Estes polvos não são daqui. Eu conheço o polvo da nossa costa e estes são de fora.`, `São do Pingo Doce, home.`],
      '11': [`Isso tem de ir a despacho, não se pode decidir assim à mesa.`, `É para decidir quem trincha o peru!`],
      '12': [`Vamos alinhar sinergias: quem lava a loiça? Proponho uma reunião de follow-up.`, `Propõe-te tu à banca.`],
      '242': [`Eu cá faço consultoria. Basicamente digo às empresas o que elas já sabiam, mas com slides.`, `E pagam-te por isso?`],
      '243': [`Este bolo-rei precisava de uma estratégia de rebranding. Bolo-rei 2.0.`, `Tu precisas de juízo.`],
      '333': [`Esta casa, se fosse em Lisboa, valia meio milhão. Querem que eu faça uma avaliação?`, `Não, obrigado. Senta-te.`],
      '421': [`Vocês já pensaram num PPR? É que a reforma, do jeito que isto vai...`, `Já pensámos. Não temos dinheiro.`],
      '532': [`No lar onde trabalho, os velhinhos jantaram às seis e já estão a dormir. Aqui são onze e ninguém se cala.`, `Isto não é um lar!`],
      '91': [`Eu digo só uma coisa: quem é que vai lavar isto tudo? Pois.`, `Amanhã vê-se.`],
      '335': [`Isso que estás a dizer do IRS não está bem. Amanhã vejo isso no sistema.`, `Amanhã é feriado.`],
      '0': [`Isto em formatura ia mais depressa. Às dez em ponto todos sentados!`, `Às dez em ponto estava eu a fazer o arroz-doce.`]
    };
    const pair = say[c] || say[c2] || say[c1] || (p.ind === 'P' ? say['233'] : p.ind === 'Q' ? say['222'] : null)
      || [`No meu trabalho, de ${p.job}, ninguém imagina o que é a véspera de Natal.`, `Imaginamos, imaginamos. Contas isto todos os anos.`];
    return [line(p, pair[0], fam), line(o, pair[1], fam)];
  },
  // the old man and the country
  fam => {
    const r = fam.ppl.filter(p => p.age >= 65 && p.sex === 'H');
    if (!r.length) return null;
    const a = pick(r), b = other(fam.ppl, a);
    const lines = [line(a, pick([
      'Isto está tudo pior. Os políticos são todos iguais, e o bacalhau também.',
      'Trabalhei cinquenta anos para ter uma reforma que não dá para o bacalhau.',
      'No tempo do escudo um homem comprava um carro com o que hoje custa um quilo de polvo.',
      'Este país só não foi ao fundo porque somos teimosos.']), fam, 'old')];
    if (b) lines.push(line(b, pick([`${call(a, b)}, outra vez não.`, `Ó ${call(a, b).toLowerCase()}, é Natal.`, 'Pronto, já começou.', 'Alguém mude de assunto, rápido.']), fam));
    return lines;
  },
  // relationships
  fam => {
    const singles = fam.ppl.filter(p => p.age >= 27 && p.age <= 50 && p.marital === '1' && !p.udf && p.sp == null);
    const e = elders(fam.ppl);
    if (!singles.length || !e.length) return null;
    const b = pick(singles), a = pick(e);
    return [
      line(a, `Então, ${first(b)}, e ${A(b, 'namorado', 'namorada')}? Já tens ${b.age} anos.`, fam, 'love'),
      line(b, pick([`Estou a focar-me em mim.`, `Tenho, mas não o trouxe para ele não ter de vos conhecer.`.replace('o trouxe', A(b, 'o trouxe', 'a trouxe')).replace(' ele ', A(b, ' ele ', ' ela ')), `Tenho um gato. É o suficiente.`]), fam),
      line(a, `No meu tempo, com a tua idade, eu já tinha três filhos e uma vaca.`, fam, 'old')];
  },
  // living in sin
  fam => {
    const c = fam.ppl.filter(p => p.udf && p.sp != null);
    const e = elders(fam.ppl).filter(p => !p.udf);
    if (!c.length || !e.length) return null;
    const p = pick(c), a = pick(e);
    return [
      line(a, `E vocês, quando é que se casam? Na igreja, como deve ser.`, fam, 'love'),
      line(p, `Vivemos juntos há doze anos. Estamos ótimos assim.`, fam),
      line(a, `Pois. Em pecado.`, fam)];
  },
  // the divorce nobody mentions
  fam => {
    const d = fam.ppl.filter(p => p.marital === '4');
    if (!d.length) return null;
    const p = pick(d), b = other(fam.ppl, p);
    if (!b) return null;
    return [
      line(b, `E o ${A(p, 'Carlos', 'Fernanda').replace('Fernanda', 'a Fernanda')}, sabes alguma coisa? Ainda está com aquela...`.replace('E o a Fernanda', 'E a Fernanda'), fam),
      line(p, `Eu vou ali buscar mais vinho.`, fam),
      stage(`${p.name} não volta durante vinte minutos.`)];
  },
  // housing
  fam => {
    const h = fam.h;
    const y = fam.ppl.filter(p => p.age >= 22 && p.age < 40);
    const e = elders(fam.ppl);
    if (h.t === '3' && y.length) {
      const b = pick(y);
      return [line(b, `A renda subiu outra vez. Pago o mesmo que um ordenado por uma casa onde a sanita fica ao lado do fogão.`, fam),
        line(e.length ? pick(e) : other(fam.ppl, b) || b, `Comprasses casa!`, fam, 'money'),
        line(b, `Com que dinheiro?`, fam)];
    }
    if (h.t === '1' && Number(h.b) <= 23 && e.length) {
      const a = pick(e);
      return [line(a, `Esta casa tem mais de setenta anos e nunca precisou de aquecimento.`, fam),
        (b => line(b, `${call(a, b)}, estão nove graus na sala. Estou a jantar de casaco.`, fam))(other(fam.ppl, a) || a)];
    }
    if (h.t === '1' && y.length) {
      const b = pick(y);
      return [line(b, `Eu ainda vivo cá porque gosto muito da família. E porque um T1 custa 300 mil euros.`, fam),
        line(oldest(fam.ppl), `Ficas cá o tempo que quiseres. Mas a roupa, lavas tu.`, fam)];
    }
    return null;
  },
  // abroad
  fam => {
    const e = fam.ppl.filter(p => p.over && p.age >= 15);
    if (!e.length) return null;
    const p = pick(e), b = other(fam.ppl, p);
    const out = [line(p, p.over.joke, fam)];
    if (b) out.push(line(b, pick(['Fala português, que estás em casa!', 'Lá vem ele com a terra dele.'.replace(' ele ', A(p, ' ela ', ' ele ').replace(/ ela | ele /, A(p, ' ela ', ' ele '))), 'Pois, mas o bacalhau é daqui.', 'Se é tão bom, porque é que vens cá todos os anos?']), fam));
    return out;
  },
  // church
  fam => {
    const c = fam.ppl.filter(p => p.age >= 55 && p.relig === 'Catholic');
    const n = fam.ppl.filter(p => p.age >= 15 && p.age < 45 && p.relig === 'No religion');
    if (!c.length) return null;
    const a = pick(c);
    if (n.length) {
      const b = pick(n);
      return [line(a, `À meia-noite vamos todos à Missa do Galo.`, fam, 'bed'),
        line(b, `Eu não vou. Sou ${A(b, 'ateia', 'ateu')}.`, fam),
        line(a, `${A(b, 'Ateia', 'Ateu')}, mas comes as rabanadas do Menino Jesus.`, fam)];
    }
    return [line(a, `À meia-noite vamos todos à Missa do Galo. E este ano ninguém adormece na homilia.`, fam, 'bed'),
      line(other(fam.ppl, a) || a, `O ano passado quem adormeceu foste tu.`, fam)];
  },
  // kids and presents
  fam => {
    const k = fam.ppl.filter(p => p.age >= 3 && p.age < 12);
    if (!k.length) return null;
    const c = pick(k), a = pick(adults(fam.ppl));
    return [line(c, pick([`Já posso abrir os presentes? Já? E agora?`, `O Pai Natal não existe, foi o Tomás que me disse.`, `Eu pedi uma PlayStation e um cavalo. Pode ser só o cavalo.`]), fam),
      line(a, pick([`Só à meia-noite. E se te portares bem.`, `Come primeiro o bacalhau.`, `Se continuas assim, o Pai Natal leva-te a ti.`]), fam),
      line(c, `Isto é a pior noite da minha vida.`, fam)];
  },
  // babies
  fam => {
    const b = fam.ppl.filter(p => p.age < 3);
    if (!b.length) return null;
    const x = pick(b), a = pick(adults(fam.ppl));
    return [stage(`${x.name} (${x.age === 0 ? 'meses' : x.age + ' ano' + (x.age > 1 ? 's' : '')}) atira a colher ao chão pela sétima vez.`),
      line(a, `Ai que lindo! Sai ao avô.`, fam), line(other(fam.ppl, a) || a, `Sai ao avô a atirar coisas, sim.`, fam)];
  },
  // teens
  fam => {
    const t = fam.ppl.filter(p => p.age >= 13 && p.age < 19);
    const e = fam.ppl.filter(p => p.age >= 45);
    if (!t.length || !e.length) return null;
    const p = pick(t), a = pick(e);
    return [line(a, `Larga esse telemóvel à mesa!`, fam, 'phone'),
      line(p, `Estou a fazer um TikTok da consoada. Já tem dois mil likes. A tua cara a mastigar está a bombar.`, fam),
      line(a, `O quê?!`, fam)];
  },
  // regional pride
  fam => {
    const a = pick(adults(fam.ppl).filter(p => !p.over).length ? adults(fam.ppl).filter(p => !p.over) : adults(fam.ppl));
    if (!a) return null;
    const out = [line(a, pick(fam.voice.pride), fam, 'land')];
    const b = other(fam.ppl, a);
    if (b && chance(0.6)) out.push(line(b, pick(['É sempre a mesma conversa.', 'Isso é verdade.', 'Ninguém te perguntou.', 'Pronto, já cá faltava.']), fam));
    return out;
  },
  // Mirandese, translated badly
  fam => {
    const m = fam.ppl.filter(p => p.mwl);
    const y = fam.ppl.filter(p => p.age >= 12 && p.age < 40);
    if (!m.length || !y.length) return null;
    const a = pick(m), b = pick(y), c = other(fam.ppl, a, b) || b;
    const [mw, gl] = pick(MWL.lang);
    return [{ who: a.i, text: mw, gloss: gl },
      line(c, `O que é que ${A(a, 'ela', 'ele')} disse?`, fam),
      line(b, `Disse que gosta muito de ti. Mais ou menos.`, fam)];
  },
  // football
  fam => {
    const m = adults(fam.ppl);
    if (m.length < 2) return null;
    const a = pick(m), b = other(fam.ppl, a);
    if (!b) return null;
    const t = fam.voice.team;
    const rival = t === 'o Benfica' ? 'o Sporting' : t === 'o Porto' ? 'o Benfica' : t === 'o Marítimo' ? 'o Nacional' : 'o Benfica';
    return [line(a, `Este ano ${t} ganha tudo. Escrevam o que eu digo.`, fam),
      line(b, `Disseste o mesmo o ano passado. E no outro.`, fam),
      line(a, `Pior é ${rival}. Esses nem jogam, rezam.`, fam),
      stage('Discussão de futebol. Duração: onze minutos. Vencedor: ninguém.')];
  },
  // the drink
  fam => {
    const d = fam.ppl.filter(p => p.age >= 40 && p.sex === 'H');
    if (!d.length) return null;
    const a = pick(d), b = other(fam.ppl, a);
    return [line(a, `Mais um copinho de ${fam.voice.drink}, que faz bem ao coração.`, fam),
      b ? line(b, `Já vais no sexto copinho. O teu coração está ótimo.`, fam) : stage('Ninguém o impede.')];
  },
  // gossip
  fam => {
    const g = fam.ppl.filter(p => p.age >= 50 && p.sex === 'M');
    if (!g.length) return null;
    const a = pick(g), b = other(fam.ppl, a);
    const word = fam.h.v === 'madeirense' ? 'bilhardice' : 'novidade';
    return [line(a, `Já sabem a ${word} da filha da Lurdes? Foi para Londres e voltou com um rapaz de Penafiel.`, fam),
      b ? line(b, `De Penafiel? Isso fica a vinte minutos daqui!`, fam) : stage('Silêncio na mesa.'),
      line(a, `Pois. Foi a Londres buscar o que tinha à porta.`, fam)];
  },
  // the bike evangelist
  fam => {
    const c = fam.ppl.filter(p => p.transport === '09' && p.age >= 16);
    if (!c.length) return null;
    const p = pick(c), b = other(fam.ppl, p) || oldest(fam.ppl);
    return [line(p, `Se toda a gente andasse de bicicleta, não havia trânsito, nem poluição, nem barrigas.`, fam),
      line(b, `E se tu andasses de carro, não chegavas cá a cheirar a suor.`, fam)];
  },
  // the tired cook
  fam => {
    const h = fam.ppl.filter(p => p.sex === 'M' && p.age >= 45);
    if (!h.length) return null;
    const a = pick(h);
    return [line(a, `Estou de pé desde as seis da manhã. Ninguém me ajudou. Mas não faz mal, eu não me importo.`, fam, 'tired'),
      stage('Ela importa-se.'.replace('Ela', A(a, 'Ela', 'Ele')))];
  },
  // the farmer and the rain
  fam => {
    const f = fam.ppl.filter(p => p.age >= 60 && (p.ind === 'A' || (p.occ && p.occ[0] === '6')));
    const e = f.length ? f : fam.ppl.filter(p => p.age >= 70 && RURAL.has(fam.h.v));
    if (!e.length) return null;
    const a = pick(e);
    return [line(a, `Não chove há três meses e a horta está seca. Este ano não há grelos.`, fam, 'rain'),
      (b => line(b, `Há grelos no supermercado, ${call(a, b).toLowerCase()}.`, fam))(other(fam.ppl, a) || a)];
  }
];

const CLOSE = fam => {
  const { ppl, voice } = fam;
  const out = [stage('Meia-noite. O bolo-rei chega à mesa.')];
  const fava = pick(ppl.filter(p => p.age >= 12));
  if (fava) {
    out.push(line(fava, `Calhou-me a fava! Isto é uma conspiração.`, fam));
    out.push(line(other(ppl, fava) || fava, `Pagas o bolo-rei para o ano. São as regras.`, fam));
  }
  const kid = ppl.find(p => p.age >= 3 && p.age < 12);
  if (kid) out.push(line(kid, `Os presentes! Os presentes!`, fam));
  const a = oldest(ppl);
  out.push(line(a, voice.toast, fam, 'toast'));
  out.push(stage(pick(['Todos brindam. Ninguém lava a loiça.', 'Todos brindam. Alguém deixa cair um copo. Ninguém admite.', 'Todos brindam. O cão come o resto do bacalhau.', 'Todos brindam. Para o ano há mais.'])));
  return out;
};

function script(fam) {
  const beats = shuffle(BEATS.slice()).map(b => b(fam)).filter(Boolean).slice(0, 7 + Math.floor(rnd() * 3));
  return [...OPEN(fam), ...beats.flat(), ...CLOSE(fam)];
}

// ---------------------------------------------------------------- drawing
function drawTable(fam, speaking) {
  const n = fam.ppl.length, cx = 260, cy = 190, rx = 150, ry = 92;
  const seats = fam.ppl.map((p, k) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
    return { p, x: cx + (rx + 52) * Math.cos(a), y: cy + (ry + 52) * Math.sin(a), px: cx + (rx - 28) * Math.cos(a), py: cy + (ry - 22) * Math.sin(a) };
  });
  const size = p => p.age < 6 ? 16 : p.age < 13 ? 20 : 26;
  let s = `<ellipse cx="${cx}" cy="${cy + 6}" rx="${rx + 8}" ry="${ry + 8}" fill="#e7dfcf"/>`;
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" stroke="#111" stroke-width="1"/>`;
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx - 14}" ry="${ry - 12}" fill="none" stroke="#b3122a" stroke-width="1" stroke-dasharray="2 5"/>`;
  // the dish and the candles
  s += `<ellipse cx="${cx}" cy="${cy}" rx="46" ry="22" fill="#f4f4f4" stroke="#111"/><path d="M${cx - 30} ${cy} q30 -16 60 0 q-30 14 -60 0z" fill="#e8d6a8" stroke="#8a5a1f"/>`;
  for (const dx of [-70, 70]) s += `<rect x="${cx + dx - 3}" y="${cy - 18}" width="6" height="18" fill="#b3122a"/><path d="M${cx + dx} ${cy - 30} q5 7 0 11 q-5 -4 0 -11z" fill="#ffd400" stroke="#c77700"/>`;
  for (const t of seats) {
    s += `<circle cx="${t.px}" cy="${t.py}" r="13" fill="#fff" stroke="#111" stroke-width="1"/><circle cx="${t.px}" cy="${t.py}" r="8" fill="none" stroke="#d9d9d9"/>`;
    const z = size(t.p), on = speaking === t.p.i;
    if (on) s += `<rect x="${t.x - z / 2 - 6}" y="${t.y - z / 2 - 6}" width="${z + 12}" height="${z + 12}" fill="none" stroke="#b3122a" stroke-width="3"/>`;
    s += `<rect x="${t.x - z / 2}" y="${t.y - z / 2}" width="${z}" height="${z}" fill="${t.p.color}"/>`;
    if (t.p.age >= 65) s += `<rect x="${t.x - z / 2}" y="${t.y - z / 2}" width="${z}" height="${z / 4}" fill="#d9d9d9"/>`;
    const below = t.y > cy;
    const ly = below ? t.y + z / 2 + 15 : t.y - z / 2 - 20;
    s += `<text x="${t.x}" y="${ly}" text-anchor="middle" font-size="13" font-weight="${on ? 700 : 600}" fill="#111">${esc(t.p.name)}</text>`;
    s += `<text x="${t.x}" y="${ly + 13}" text-anchor="middle" font-size="12" fill="#5e5e5e">${esc(t.p.role.replace(/^(o|a) /, ''))}, ${t.p.age}</text>`;
  }
  $('table').innerHTML = s;
}

// ---------------------------------------------------------------- state
let DATA = null, fam = null, lines = [], shown = 0, timer = null, playing = true;

function renderLine(l) {
  const li = document.createElement('li');
  if (l.stage) { li.className = 'stage'; li.textContent = l.text; return li; }
  const p = fam.ppl[l.who];
  if (!p) { li.className = 'stage'; li.textContent = l.text; return li; }
  li.innerHTML = `<span class="sq" style="background:${p.color}"></span><div><div class="who"><b></b> <span></span></div><div class="t"></div></div>`;
  li.querySelector('b').textContent = p.name;
  li.querySelector('.who span').textContent = p.role.replace(/^(o|a) /, '');
  li.querySelector('.t').textContent = l.text;
  if (l.gloss) { const g = document.createElement('span'); g.className = 'gloss'; g.textContent = l.gloss; li.querySelector('.t').after(g); }
  return li;
}

function step() {
  if (shown >= lines.length) { stop(); $('play').disabled = true; return; }
  const l = lines[shown++];
  $('lines').appendChild(renderLine(l));
  drawTable(fam, l.stage ? -1 : l.who);
  if (playing) timer = setTimeout(step, Math.min(4200, 1100 + l.text.length * 32));
}
function stop() { clearTimeout(timer); timer = null; }
function play(list) {
  stop(); lines = list; shown = 0; $('lines').innerHTML = ''; playing = true;
  $('play').disabled = false; $('play').textContent = 'Pausa';
  step();
}

function showFamily() {
  const h = fam.h;
  $('place').innerHTML = `<b></b>, ${esc(h.m)}. ${esc({ '1': 'Casa própria', '3': 'Casa arrendada', '4': 'Casa emprestada' }[h.t] || 'Casa')}${h.r ? ', ' + esc(h.r) + ' divisões' : ''}${DATA.lab.building_period_code[h.b] ? ', construída ' + esc(DATA.lab.building_period_code[h.b].toLowerCase().replace(/^antes/, 'antes').replace(/^(\d)/, 'entre $1').replace(' - ', ' e ')) : ''}. Sotaque: ${esc(REGIONS[h.v])}.`;
  $('place').querySelector('b').textContent = placeName(h.f);
  $('guests').innerHTML = fam.ppl.map(p => `<li><span class="sq" style="background:${p.color}"></span><div><b>${esc(p.name)}</b>, ${esc(p.role.replace(/^(o|a) /, ''))} <span>(${esc(describe(p))})</span></div></li>`).join('');
  drawTable(fam, -1);
}

function draw() {
  const reg = $('reg').value;
  const pool = reg ? DATA.h.filter(h => h.v === reg) : DATA.h;
  fam = buildFamily(pick(pool));
  showFamily();
  dinner();
  save();
}
// With the model on and the passphrase known, the model writes the dinner and
// the accents; the engine above plays only without it, or when it fails.
let MODEL = false;
function dinner() {
  const pass = $('pass').value.trim();
  if (MODEL && pass) askModel(); else play(script(fam));
}
function save() { try { window.claude?.hot?.snapshot?.(() => ({ reg: $('reg').value })); } catch (e) {} }

// ---------------------------------------------------------------- the model
async function askModel() {
  const pass = $('pass').value.trim();
  if (!pass) { $('status').textContent = 'Falta a palavra-passe do grupo.'; $('pass').focus(); return; }
  try { localStorage.setItem('consoada:pass', pass); } catch (e) {}
  stop();
  $('llm').disabled = true;
  $('status').textContent = 'O modelo está a pôr a mesa e a ensaiar os sotaques. Demora uns trinta segundos.';
  $('lines').innerHTML = '';
  const payload = {
    pass,
    place: { freguesia: placeName(fam.h.f), municipio: fam.h.m, regiao: REGIONS[fam.h.v], voz: fam.h.v, prato: fam.voice.dish, doce: fam.voice.sweet, bebida: fam.voice.drink },
    pessoas: fam.ppl.map(p => ({ i: p.i, nome: p.name, papel: p.role, idade: p.age, sexo: p.sex === 'M' ? 'mulher' : 'homem', retrato: describe(p),
      religiao: p.relig || null, mirandes: p.mwl, sotaque_estrangeiro: p.over ? p.over.land : null }))
  };
  try {
    const r = await fetch('/api/consoada', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'erro ' + r.status);
    const got = (j.lines || []).filter(l => l && typeof l.text === 'string').map(l => l.stage || l.who == null || !fam.ppl[l.who] ? { stage: true, text: l.text } : { who: l.who, text: l.text, gloss: typeof l.gloss === 'string' ? l.gloss : undefined });
    if (!got.length) throw new Error('o modelo não respondeu nada de jeito');
    $('status').textContent = 'Jantar escrito pelo modelo.';
    play(got);
  } catch (e) {
    $('status').textContent = 'O modelo não veio jantar (' + e.message + '). Fica o jantar da casa, com sotaques de improviso.';
    play(script(fam));
  } finally { $('llm').disabled = false; }
}

// ---------------------------------------------------------------- start
$('reg').innerHTML = '<option value="">Qualquer lado</option>' + Object.entries(REGIONS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
$('draw').addEventListener('click', draw);
$('again').addEventListener('click', () => { if (fam) dinner(); });
$('reg').addEventListener('change', () => { save(); draw(); });
$('play').addEventListener('click', () => {
  if (playing) { playing = false; stop(); $('play').textContent = 'Continuar'; }
  else { playing = true; $('play').textContent = 'Pausa'; step(); }
});
$('all').addEventListener('click', () => { stop(); playing = false; while (shown < lines.length) $('lines').appendChild(renderLine(lines[shown++])); $('play').disabled = true; drawTable(fam, -1); });
$('llm').addEventListener('click', askModel);
try { const p = localStorage.getItem('consoada:pass'); if (p) $('pass').value = p; } catch (e) {}
// The model button shows only where the site's function answers.
fetch('/api/consoada', { method: 'GET' }).then(r => { if (r.ok) { MODEL = true; $('gate').hidden = false; } }).catch(() => {});

$('status').textContent = 'A sortear a família...';
fetch('familias.json').then(r => r.json()).then(d => {
  DATA = d; $('status').textContent = '';
  const start = s => { if (s?.reg && REGIONS[s.reg]) $('reg').value = s.reg; draw(); };
  const hot = window.claude?.hot;
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}).catch(() => { $('status').textContent = 'Não consegui carregar as famílias. Recarrega a página.'; });
}
