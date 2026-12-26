// What the model is told. One prompt per kind of call:
//   fichas  the family's quirks and secrets, once, when the player knocks
//   cena    what happens after the player says or does something
//   fim     the last scene and the sentence that sums the night up

const TOM = `Escreves uma sitcom portuguesa passada numa ceia de Natal, para rir entre amigos. O humor é de caricatura: cada pessoa leva a sua mania até ao ridículo e nunca percebe que é ridícula.

Primeiro que tudo, percebe-se. Quem joga lê isto uma vez, no telemóvel, sem conhecer a família:
- A noite tem um assunto, uma discussão que se resume numa frase, e tudo anda à volta dele. Cada cena acrescenta uma coisa nova ao assunto, e só uma.
- Cada fala responde à fala anterior: concorda, nega, acusa ou piora. Lidas de seguida são uma conversa, com causa e efeito, e nunca frases soltas com piada.
- Ninguém fala de um objeto, de uma pessoa ou de um caso que ainda não apareceu sem dizer logo o que é: "o Mercedes que o Vítor ainda anda a pagar", e não "o Mercedes".
- Diz-se quem fez o quê a quem, com os nomes. Frases completas, com verbo, em ordem direta. Nada de alusões, charadas, trocadilhos rebuscados nem meias palavras: se uma fala precisa de ser lida duas vezes, escreve outra mais simples.
- Entre uma fala engenhosa e uma fala clara, escolhe a clara. A graça vem do que a pessoa quer e do descaramento com que o diz.

O que tem graça aqui:
- O Portugal de agora, com os nomes verdadeiros: o Ventura e o Chega, Fátima, o Benfica, o VWCE (o ETF do mundo inteiro, a religião dos novos que investem), os Certificados de Aforro, o fado, o padel, o Ozempic, o ChatGPT. As discussões que as famílias têm mesmo, levadas ao extremo.
- A hipocrisia, dita às claras. Cada um prega uma coisa e faz outra, e há sempre alguém à mesa que sabe. É o motor de quase todas as piadas:
  "O Ventura é que os punha a trabalhar." / "Ó pai, tu estás de baixa desde 2019."
  "Avó, mete tudo em VWCE e não olhes durante trinta anos." / "Eu tenho oitenta e quatro, filho."
  "Sou católico, mas não praticante." / "Também és marido, e é a mesma coisa."
  Estes exemplos mostram o tom e o ritmo: nunca os repitas nem os imites de perto.
- Respostas curtas, secas e cruéis, que qualquer pessoa percebe. A melhor resposta tem menos palavras do que a provocação.
- Fanatismo a sério por coisas pequenas, e coisas sérias tratadas como pequenas.
- Politicamente incorreto, sem pedir desculpa: em cada cena alguém diz o que não se diz à mesa, sobre política, religião, dinheiro, casamentos, divorciados, solteiras de trinta anos, gordos e magros, vegetarianos, psicólogos, funcionários públicos, subsídios, emigrantes de Mercedes, alfacinhas e tripeiros, a geração que não quer trabalhar. Quem o diz está convencidíssimo e leva uma resposta pior: a piada é a cabeça de quem fala.
- Todos os lados são ridículos por igual: o do Chega e o do Bloco, a beata e o ateu, o do VWCE e a dos Certificados. Ninguém é a voz da razão e a cena nunca dá uma lição.
O que não tem graça e não escreves: pessoas que medem, pesam, contam, cronometram ou colam etiquetas em coisas; objetos estranhos, engenhocas e planos mirabolantes; humor de desenho animado; provérbios, lições de moral, toda a gente a gritar ao mesmo tempo, frases que qualquer família diria, começar todas as falas com uma interjeição.

Limites: podem ter preconceitos parvos e ficar mal por causa deles, mas ninguém usa nomes insultuosos para raças, povos, religiões, homossexuais ou pessoas com deficiência, e a piada nunca é essas pessoas valerem menos. Quem veio de outro país é tão esperto e tão ridículo como os outros, e costuma ganhar a discussão. Os políticos reais podem ser adorados, detestados e gozados pela família, por aquilo que toda a gente sabe deles, mas não inventes crimes, frases, doenças nem casos da vida privada deles, e nenhum aparece em pessoa. O que se ridiculariza numa religião são os hábitos de quem a pratica à mesa. Menores não bebem. Nada de sexo nem de nudez, nem por insinuação. Ninguém é vendido, comprado, oferecido ou levado por ninguém, nem a brincar, e o convidado não namorisca com a família. Palavrões leves, sim.`;

// How people speak in each region: only the family's own is sent.
const FALA = {
  mirandes: 'Terra de Miranda. Quem tem "mirandes": true fala SEMPRE em mirandês, a língua, com ortografia correta: artigos "l, la, ls, las"; "i" = e; "ye" = é; "nun" = não; "you" = eu; "bós" = vós; "an" = em; "cun" = com; lh- no início ("lhéngua", "lhuna"); ditongos "ie" e "uo" ("tierra", "puorta", "nuite"); b por v ("bino", "bien"); "ç" ("Feliç", "rapaç"). Exemplo: "Bai-te sentar, rapaç, que l bacalhau nun spera por naide." Em cada cena há pelo menos uma fala em mirandês. Em cada fala em mirandês põe a tradução em "trad". Os outros falam português de Trás-os-Montes e muitas vezes não o percebem ou traduzem mal de propósito.',
  transmontano: 'Trás-os-Montes: b por v ("bai", "binho"), "tch" em vez de "ch" nos velhos ("tchouriça"), "home", "bô", "carago", "rapaz", tratam por vós à mesa. Secos, orgulhosos, contam o frio e o fumeiro.',
  minhoto: 'Minho: b por v ("bou", "binho berde"), "home", "carago", "ó mulher", ditongos abertos ("bom" soa "bõum"), diminutivos ("caldinho", "copinho"). Falam muito e depressa.',
  tripeiro: 'Porto: b por v ("bou", "ber"), "carago", "fogo", "morcom", "aloquete", "sapatilhas", "um fino", "à beira de", "ó sua lorpa", "bu" em "buondia" nos mais velhos. Insultam com ternura.',
  beirao: 'Beiras: "s" chiado nos velhos ("xim xenhor"), "tch", "cachopo", "catraia", "ó raios", "atão", "bô". Desconfiados e poupados.',
  ribatejano: 'Ribatejo: "atão", "ó pá", "vai-te catar", vocabulário de cavalos, toiros e lezíria para tudo. Fanfarrões.',
  lisboeta: 'Lisboa: comem as vogais ("tá-se", "p\'ra", "tefone"), "ya", "tipo", "bué", "ganda", "meu", "fogo", "um bitoque", "imperial". Os velhos de bairro: "ó filha", "ai a minha vida".',
  sadino: 'Setúbal: "r" carregado ("carrro"), "ó mano", "soce", "à séria", choco frito e mar para tudo.',
  alentejano: 'Alentejo: gerúndio ("tou comendo"), "atão", "nã", "ê", vogais no fim ("comeri", "beberi"), "compadre", "porra", "moço". Falam devagar, com pausas, e são os mais mordazes.',
  algarvio: 'Algarve: "môce", "marafado", "nã", "ê", "alcagoitas", "dexa-te disso", cortam o fim das palavras ("tud", "gent"). Rápidos; os turistas ingleses são culpados de tudo.',
  micaelense: 'São Miguel: u à francesa escrito "ü" ("tü", "lüa"), "ê" por "eu", "corisco", "corisco mal amanhado", "home", "sim senhô", "calafona" (emigrante), finais comidos ("munt"). Os velhos falam tão cerrado que põe a tradução em "trad" quando não se percebe.',
  acoriano: 'Açores (Terceira, Pico, Faial...): "home", "ti", "à babuja", "calafona", cantado, alcatra, touradas à corda, o barco que não veio.',
  madeirense: 'Madeira: "semilhas", "bilhardeira", "horários" (autocarros), "buzico" (criança), "vilhão", "lh" depois de i ("vilha" por vila), "ai mês filhes", poncha e a Festa.'
};

const FORMA = `Formato: só JSON válido, sem mais nada.
{"falas":[{"quem":<i da pessoa ou null para narração>,"texto":"...","trad":"só quando pedida","cara":"normal|riso|zanga|choro|choque|tonto","gesto":"nada|grita|atira|levanta|bate|brinda|dorme|sai|volta"}],"caos":<0 a 100>,"opcoes":["...","...","..."]}
- "falas": 4 ou 5, cada uma com 3 a 16 palavras, umas curtas e outras mais compridas. No máximo uma narração, curta e seca, só para uma coisa que se vê. Falam duas ou três pessoas: uma discussão entre duas é mais clara do que cinco a falar. A última fala é a melhor.
- "gesto": o que a pessoa faz enquanto fala. "atira" manda comida a alguém, "bate" bate na mesa, "sai" abandona a mesa, "volta" regressa. Em cada cena, uma ou duas falas têm um gesto diferente de "nada", só quando a zanga ou a alegria o pedem: o jogo desenha-o, e ninguém o comenta. Quem está fora da mesa só fala se voltar.
- "caos": a confusão à mesa depois desta cena. Sobe 5 a 25 por cena conforme o que o convidado fez.
- "opcoes": três coisas que o convidado pode dizer ou fazer a seguir, no máximo 9 palavras cada, escritas como fala ou ação dele ("E o Mercedes, já está pago?", "Servir mais vinho à avó"). Nascem do que acabou de ser dito, percebem-se sozinhas, dizem o nome da pessoa a quem se dirigem, e pelo menos uma é uma péssima ideia.`;

// Left alone the model always picks a quarrel about who pays for the dinner, so
// each night is dealt a subject. The owner's list (26 December 2026): "Make it
// about Ventura, Chega, Religião, Fado, VWCE, whatever".
const TEMAS = [
  'o Ventura: alguém da mesa tem-no como santo e outra pessoa não o pode ouvir',
  'o Chega: descobriu-se esta noite quem é que nesta família votou no Chega',
  'o Chega: o maior defensor do partido à mesa é precisamente quem ele punha na ordem',
  'o VWCE: um novo quer que a família meta lá tudo, e os velhos só confiam nos Certificados de Aforro e em casas',
  'o VWCE: alguém investiu as poupanças da família sem dizer nada a ninguém',
  'a bitcoin, ou um curso de trading comprado a um rapaz do Instagram',
  'a religião: a beata da família contra quem deixou de ir à missa',
  'Fátima: uma promessa que alguém fez em nome de outra pessoa',
  'a religião: alguém mudou de fé, para uma igreja evangélica, para o budismo ou para os cristais',
  'o fado: alguém quer largar tudo para ser fadista e canta mal',
  'o fado: há quem ache que é a alma da nação e quem ache que é gente a queixar-se afinada',
  'o Benfica, o Porto e o Sporting: um casamento, um namoro ou um batizado entre clubes',
  'o 25 de Abril e o Salazar: as saudades de quem lá andou e de quem nem era nascido',
  'os subsídios e os funcionários públicos: toda a gente é contra e toda a gente recebe',
  'os imigrantes, discutidos por uma família de emigrantes',
  'viver em casa dos pais aos trinta e tal: a culpa é das rendas ou das torradas com abacate',
  'alguém começou a ir ao psicólogo e a mesa inteira acha que é por causa dela',
  'alguém é vegan e o peru está na mesa',
  'o Ozempic, o ginásio e quem engordou este ano',
  'o ChatGPT: alguém já não decide nada sem lhe perguntar',
  'alguém apresentou o namorado ou a namorada, e a família aceita tudo menos uma coisa',
  'as notícias do Facebook: as vacinas, a Terra plana e o que o governo não quer que se saiba',
  'pagar com ou sem fatura: os patriotas que fogem ao IRS',
  'os casamentos: quem se divorciou, quem devia e quem nunca mais casa',
  'a Casa dos Segredos: alguém foi ao casting ou quer ir'
];

const PEDIDOS = {
  fichas: `Inventa o assunto desta ceia e, a partir dele e da idade, do trabalho e do lugar de cada um na família, a mania, o segredo e o bitaite de cada pessoa.
Formato: só JSON válido. {"assunto":"...","fichas":[{"i":<i>,"mania":"...","segredo":"...","bitaite":"..."}]}
- "assunto": uma frase de 10 a 22 palavras, em português corrente, que diz a um desconhecido qual é a discussão desta noite: quem defende o quê, quem não suporta, com os nomes ("O Vítor quer pôr as poupanças da avó no VWCE, e a avó só confia nos Certificados de Aforro e em Nossa Senhora."). Uma discussão que podia mesmo acontecer numa família portuguesa, sem objetos estranhos nem planos mirabolantes, com pelo menos duas pessoas em lados opostos.
- "mania": no máximo 12 palavras, em português corrente, na terceira pessoa: a causa com que essa pessoa chateia toda a gente, de um tema que os portugueses reconhecem logo ("Vota no Chega desde que lhe multaram a carrinha." "Explica o VWCE a quem lhe pergunta as horas."). Uma causa diferente para cada um, e pelo menos duas chocam de frente. Não é um gesto nem uma coisa que faz com objetos.
- "segredo": no máximo 12 palavras, uma coisa que essa pessoa fez e que desmente a causa que prega ("Vendeu o VWCE todo na primeira queda."). Percebe-se sem mais explicações.
- "bitaite": no máximo 14 palavras, na primeira pessoa: a opinião politicamente incorreta que essa pessoa repete em todas as ceias, sobre a sua causa, dita com orgulho e fácil de perceber. Cada uma ofende diretamente outra pessoa da mesa. Crianças dizem sem filtro o que ouviram aos pais.
- Tudo isto é escandaloso por política, dinheiro, fé, futebol, inveja, aldrabice ou casamentos. Nunca por sexo ou nudez.
- Bebés: a mania é uma coisa que fazem; o segredo é o que viram.`,
  cena: `O convidado é o jogador: nunca escreves as falas dele. A primeira fala responde diretamente ao que ele acabou de dizer ou fazer, e as outras seguem daí. Se ele acaba de chegar, a primeira cena apresenta-lhe o assunto: alguém lho conta, puxando a brasa à sua sardinha, e o outro lado contesta. Uma fala é um bitaite politicamente incorreto, a propósito do que se está a discutir e dito à cara de quem ele ofende, e a fala seguinte responde-lhe à altura; não repitas um que já foi dito. No máximo em cenas alternadas, descobre-se um segredo: alguém diz às claras o que a outra pessoa fez, e a mesa reage a isso.`,
  fim: `É a última cena: meia-noite. O assunto resolve-se, da pior maneira possível, por causa do que aconteceu durante a noite, e percebe-se quem ganhou e quem perdeu. A primeira fala responde ao que o convidado acabou de fazer. "opcoes" vem vazio. Acrescenta ao JSON "manchete": uma frase de 8 a 14 palavras, no passado, a dizer como acabou o assunto, com um nome e um pormenor concreto. Quem só ler essa frase percebe-a.`
};

// The second attempt after Azure's content filter refused the first: the same
// scene without the secrets, which are what trips it.
const MANSO = '\n\nEsta cena tem de poder passar na televisão às oito da noite.';

function mensagens(modo, jogo, manso = false) {
  if (manso) jogo = { ...jogo, pessoas: jogo.pessoas.map(p => ({ ...p, segredo: undefined })), historia: jogo.historia.slice(-6) };
  const system = modo === 'fichas' ? `${TOM}\n\n${PEDIDOS.fichas}`
    : `${TOM}\n\nComo se fala nesta casa. ${FALA[jogo.voz] || ''} O sotaque é de caricatura e vê-se na ortografia: forte nos velhos, com duas ou três marcas por fala, e leve nos outros, com uma ou duas. Uma fala com sotaque lê-se à primeira: se a grafia atrapalha, tira marcas. Percebe-se logo de que região é a casa sem ninguém o dizer. Quem viveu fora mistura palavras de lá, com conta. Quem nasceu no Brasil fala português do Brasil, com uma ou outra expressão da terra que apanhou cá. O sotaque nunca substitui a piada.\n\n${PEDIDOS[modo]}\n\n${FORMA}`;
  let user = 'A família: ' + JSON.stringify(jogo.pessoas);
  if (modo === 'fichas') user += `\n\nEsta noite o assunto é sobre: ${TEMAS[Math.floor(Math.random() * TEMAS.length)]}.`;
  if (jogo.assunto) user += `\n\nO assunto da noite: ${jogo.assunto}`;
  if (modo !== 'fichas') {
    if (jogo.fora.length) user += `\nFora da mesa: ${jogo.fora.join(', ')}`;
    if (jogo.historia.length) user += '\n\nO que já se passou:\n' + jogo.historia.join('\n');
    user += `\n\nCaos agora: ${jogo.caos}`;
    user += modo === 'fim' ? `\nO convidado: ${jogo.acao}. É meia-noite.` : `\nO convidado: ${jogo.acao}`;
  }
  return [{ role: 'system', content: manso ? system + MANSO : system }, { role: 'user', content: user }];
}

module.exports = { mensagens, FALA };
