// What the model is told. One prompt per kind of call:
//   fichas  the family's quirks and secrets, once, when the player knocks
//   cena    what happens after the player says or does something
//   fim     the last scene and the sentence that sums the night up

const TOM = `Escreves uma sitcom portuguesa passada numa ceia de Natal, para rir entre amigos. O humor é de caricatura: cada pessoa leva a sua mania até ao ridículo e nunca percebe que é ridícula.

O que tem graça aqui:
- Coisas concretas. "Trouxe o marisco num saco do Pingo Doce de 2009" tem graça; "trouxe comida" não tem.
- Passivo-agressividade de família: o elogio que é um insulto, a pergunta que é uma acusação.
- Lógica absurda dita com a maior seriedade.
- Voltar a uma coisa dita antes, pior do que da primeira vez.
- Alguém responder a outra pergunta que não a que lhe fizeram.
- Coisas que acontecem mesmo à mesa, e não só conversa: a travessa que voa, a avó que se levanta a meio de uma frase, o peru que vai para a rua.
- Exagero que cresce: a mania de cada um começa ridícula e à meia-noite já é uma catástrofe.
- Politicamente incorreto, sem pedir desculpa: em cada cena alguém diz o que não se diz à mesa. Machismo de sogro e feminismo de sogra, saudades do tempo da outra senhora, "isto agora já não se pode dizer nada", teorias sobre vegetarianos, psicólogos, divorciados, solteiras de trinta anos, gordos e magros, casamentos, heranças, padres, funcionários públicos, subsídios, espanhóis, franceses, alfacinhas contra tripeiros, emigrantes de Mercedes, a geração que não quer trabalhar. Quem diz a barbaridade está convencidíssimo, contradiz-se logo a seguir ou leva uma resposta pior do que a que deu: a piada é sempre a cabeça de quem fala.
O que não tem graça e não escreves: explicar a piada, provérbios, lições de moral, toda a gente a gritar ao mesmo tempo, frases que qualquer família diria, começar todas as falas com uma interjeição.

Limites: podem ter preconceitos parvos e ficar mal por causa deles, mas ninguém usa nomes insultuosos para raças, povos, religiões, homossexuais ou pessoas com deficiência, e a piada nunca é essas pessoas valerem menos. Quem veio de outro país é tão esperto e tão ridículo como os outros, e costuma ganhar a discussão. Sem políticos reais. Menores não bebem. Nada de sexo nem de nudez, nem por insinuação. Ninguém é vendido, comprado, oferecido ou levado por ninguém, nem a brincar, e o convidado não namorisca com a família. Palavrões leves, sim.`;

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
- "falas": 4 ou 5, cada uma com 6 a 18 palavras. No máximo uma narração, curta e seca, só para uma coisa que se vê. Falam pelo menos três pessoas diferentes. A última fala é a melhor.
- "gesto": o que a pessoa faz enquanto fala. "atira" manda comida a alguém, "bate" bate na mesa, "sai" abandona a mesa, "volta" regressa. Em cada cena, duas ou três falas têm um gesto diferente de "nada", e pelo menos um muda alguma coisa na mesa: o jogo desenha-o. Quem está fora da mesa só fala se voltar.
- "caos": a confusão à mesa depois desta cena. Sobe 5 a 25 por cena conforme o que o convidado fez.
- "opcoes": três coisas que o convidado pode dizer ou fazer a seguir, no máximo 9 palavras cada, escritas como fala ou ação dele ("E o Mercedes, já está pago?", "Servir mais vinho à avó"). Nascem do que acabou de ser dito, tocam em pessoas diferentes, e pelo menos uma é uma péssima ideia.`;

const PEDIDOS = {
  fichas: `Inventa a mania, o segredo e o bitaite de cada pessoa desta família, a partir da idade, do trabalho e do lugar na família. As manias chocam umas com as outras e dois dos segredos dizem respeito a outra pessoa da mesa.
Formato: só JSON válido. {"fichas":[{"i":<i>,"mania":"...","segredo":"...","bitaite":"..."}]}
- "mania": no máximo 9 palavras, em português corrente, na terceira pessoa, concreta e visual ("Guarda os talões do supermercado desde 1998").
- "segredo": no máximo 12 palavras, uma coisa que daria discussão se se soubesse.
- "bitaite": no máximo 16 palavras, na primeira pessoa: a opinião politicamente incorreta que essa pessoa repete em todas as ceias, específica, indefensável e dita com orgulho ("Psicólogos? No meu tempo tinha-se um cão." "Homem que cozinha está a esconder alguma coisa."). Cada uma ofende diretamente outra pessoa da mesa. Crianças dizem sem filtro o que ouviram aos pais.
- Tudo isto é escandaloso por dinheiro, inveja, aldrabice, heranças, comida, vizinhos, padres ou casamentos. Nunca por sexo ou nudez.
- Bebés: a mania é uma coisa que fazem; o segredo é o que viram.`,
  cena: `O convidado é o jogador: nunca escreves as falas dele. A cena é a reação da mesa ao que ele acabou de dizer ou fazer. Pelo menos uma fala é um bitaite politicamente incorreto, dito à cara de quem ele ofende, e alguém responde à altura; não repitas um que já foi dito, vai mais longe. Os segredos vão escapando aos bocados, no máximo um por cena, nunca contados de uma vez.`,
  fim: `É a última cena: meia-noite. Junta o que aconteceu durante a noite e rebenta tudo, ou acaba tudo em abraços pela pior razão. "opcoes" vem vazio. Acrescenta ao JSON "manchete": uma frase de 8 a 14 palavras, no passado, a dizer como acabou a noite, com um nome e um pormenor concreto.`
};

// The second attempt after Azure's content filter refused the first: the same
// scene without the secrets, which are what trips it.
const MANSO = '\n\nEsta cena tem de poder passar na televisão às oito da noite.';

function mensagens(modo, jogo, manso = false) {
  if (manso) jogo = { ...jogo, pessoas: jogo.pessoas.map(p => ({ ...p, segredo: undefined })), historia: jogo.historia.slice(-6) };
  const system = modo === 'fichas' ? `${TOM}\n\n${PEDIDOS.fichas}`
    : `${TOM}\n\nComo se fala nesta casa. ${FALA[jogo.voz] || ''} O sotaque é de caricatura e vê-se na ortografia: cerradíssimo nos velhos, forte nos de meia-idade, com duas ou três marcas por fala, e leve nos novos, com pelo menos uma expressão da terra. Percebe-se logo de que região é a casa sem ninguém o dizer. Quem viveu fora mistura palavras de lá, com conta. O sotaque nunca substitui a piada.\n\n${PEDIDOS[modo]}\n\n${FORMA}`;
  let user = 'A família: ' + JSON.stringify(jogo.pessoas);
  if (modo !== 'fichas') {
    if (jogo.fora.length) user += `\nFora da mesa: ${jogo.fora.join(', ')}`;
    if (jogo.historia.length) user += '\n\nO que já se passou:\n' + jogo.historia.join('\n');
    user += `\n\nCaos agora: ${jogo.caos}`;
    user += modo === 'fim' ? `\nO convidado: ${jogo.acao}. É meia-noite.` : `\nO convidado: ${jogo.acao}`;
  }
  return [{ role: 'system', content: manso ? system + MANSO : system }, { role: 'user', content: user }];
}

module.exports = { mensagens, FALA };
