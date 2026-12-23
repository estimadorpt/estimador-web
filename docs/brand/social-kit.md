# Kit de redes e de marca

Os ficheiros estão em `public/branding/`, salvo indicação em contrário (este texto vivia nessa pasta e saiu dela para não ser publicado com o site).

Tudo aqui é gerado por `npm run brand` a partir de `src/lib/brand/geometry.json` e do mesmo renderizador dos cartões Open Graph (`scripts/generate-social-kit.mjs`), para que a linha do tempo mostre uma só publicação. O guia da identidade, com as regras e os ficheiros do símbolo, está em `/marca`.

## Perfis

| Ficheiro | Tamanho | Onde |
| --- | --- | --- |
| `profile-picture-1024.png` | 1024 × 1024 | Imagem de perfil em todas as redes: símbolo a tinta sobre amarelo |
| `profile-header-1500x600.png` | 1500 × 600 | Cabeçalho do X e do Bluesky: cem quadrados, um fora da fila. O X mostra-o inteiro (2,5:1); a 3:1, como no Bluesky, perdem-se 50 px em cima e em baixo e o desenho fica inteiro |
| `linkedin-cover-2256x420.png` | 2256 × 420 | Capa do LinkedIn: o mesmo desenho, à direita do logótipo da página |

São os ficheiros que estão nos perfis de X (@estimadorpt) e LinkedIn desde 23 de dezembro de 2026, escolhidos pelo dono. Não levam palavras. Há uma só versão de cada um: as variantes branca e preta saíram de propósito, com o desenho antigo. O amarelo como fundo existe só aqui: no site continua a marcar apenas a margem do modelo. O X estica e desfoca as margens de um cabeçalho 3:1, por isso envia-se o de 1500 × 600.

## Publicações

| Ficheiro | Tamanho | Onde |
| --- | --- | --- |
| `linkedin-post-light.png`, `linkedin-post-dark.png` | 1200 × 1200 | Modelo quadrado para anúncios |
| `post-1600x900-light.png` | 1600 × 900 | Modelo 16:9 |
| `story-1080x1920-light.png`, `story-1080x1920-dark.png` | 1080 × 1920 | Stories |
| `public/data/football/liga-*/social/mdNN.png` | 1200 × 675 | Cartão de jornada, por `node scripts/generate-social-images.mjs` |

## Logótipos (compatibilidade)

`logo-horizontal`, `logo-icon-large` e `logo-stacked` mantêm os nomes históricos. Os ficheiros `logo-stacked` contêm a assinatura horizontal centrada num quadrado, não um logótipo empilhado: a marca não se recompõe. Os ficheiros de referência estão em `public/brand/`.

## Voz

Frase: **Dados e modelos sobre Portugal.** Descrição: *Estimativa de legislativas a cada sondagem, previsões da Liga Portugal e população sintética das 3 092 freguesias.* (Ambas vivem em `src/lib/brand/descriptor.json`.) Escreve-se em frases, em caixa baixa; o resultado como título, nunca uma pergunta; a incerteza desenha-se e data-se, não se declara; trata-se o leitor por tu; sem emoji nem pontos de exclamação; cada publicação com data e fonte; uma ação por peça.

## Publicação automática

`.github/workflows/social.yml` corre `npx tsx scripts/social.mts --tick` de hora a hora (ao minuto 17), depois de cada deploy de `main` e quando o dono põe ou tira uma etiqueta numa issue `social`. As regras estão em `src/lib/social/` (funções puras, testadas em `social.test.ts`); o script lê os ficheiros publicados, confere que o site ao vivo serve os mesmos e escreve nas issues.

**Quando se publica:**

- **Liga Portugal, uma vez por jornada**, depois do último jogo (ou quando só faltam jogos adiados): o resultado da página ("O Porto é campeão em quase 7 de cada 10 simulações") e quem mais mudou de hipóteses de título, com o cartão da jornada. Nunca a meio da jornada: o ficheiro `mdNN` muda depois de cada jogo. Deixa de valer quatro dias depois, ou quando começa a jornada seguinte.
- **Um jogo entre dois clubes da mesma corrida**, no dia do jogo, a partir das 09:00: os dois com 2% ou mais de hipóteses de título, ou com 10% ou mais de despromoção. O que está em jogo para cada um e as hipóteses 1X2, com o link da página do jogo. Deixa de valer 90 minutos antes do início.
- **Legislativas, quando a estimativa recebe uma sondagem nova**: o título da página, a sondagem como foi publicada (empresa, meio, datas, entrevistas, os três maiores) e os deputados, com o cartão da estimativa (`scripts/lib/nowcast-social-card.mjs`). Uma sondagem conta como nova até 14 dias depois do fim do trabalho de campo e até ser nomeada numa publicação; publicada uma estimativa, todas as sondagens que ela contém deixam de ser novas. Se o feed corrigir uma sondagem, o rascunho é substituído.

**Como:** só entre as 09:00 e as 22:00 de Lisboa (uma publicação marcada para antes das 22:00 ainda sai até às 23:00, porque o script corre de hora a hora), com três horas entre publicações e duas por dia no máximo; cada rascunho espera pelo menos duas horas (tempo para o parar) e é escrito no máximo 18 horas antes da sua hora. Cada publicação é uma issue com a etiqueta `social`, atribuída ao dono, com a hora a que sai, o texto para o Bluesky, para o X e para o LinkedIn (este copia-se à mão) e o cartão nos artefactos da execução. Se os números mudarem antes da hora, a issue é reescrita; se deixar de fazer sentido, é fechada com a etiqueta `dropped`. Publicada, leva a etiqueta `posted` e os links. Nada se escreve nem publica enquanto a issue "estimador.pt has stopped updating" estiver aberta.

**Modos** (variável de repositório `SOCIAL_MODE`): `approve`, o modo por omissão, só publica com a etiqueta `approved` do dono (`SOCIAL_APPROVER`, por omissão `bernardocaldas`); `veto` publica à hora marcada a menos que o dono feche a issue ou lhe ponha `hold`; `auto` é como `veto` sem atribuir as issues; `off` não faz nada. Antes de publicar, o script volta a ler a issue (uma etiqueta ou um fecho da última hora pode não ter tido execução própria) e escreve "Posting to X..." antes de cada rede: uma execução que morra a meio deixa a issue em `hold` em vez de publicar duas vezes. Se uma rede falhar, a issue recebe `hold` e um comentário, em qualquer modo; tirar `hold` tenta de novo, saltando as redes já publicadas.

O texto vem de modelos fixos preenchidos com os números e os títulos que as páginas imprimem (os mesmos carregadores do site), nunca de um modelo de linguagem. Para ver o que sairia agora: `npx tsx scripts/social.mts --out pasta` (sem `--tick` não escreve nada; `--at 2026-12-24T09:00:00Z` muda o relógio).

Segredos (GitHub, estimador-web): `BLUESKY_HANDLE`, `BLUESKY_APP_PASSWORD`, `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`. Uma rede sem os seus segredos é saltada; sem nenhuma, não se escreve nem publica nada (só se fecham as issues do primeiro fluxo).

## Perfis: texto

Nome: **estimador.pt**. Bio (X, Bluesky): a `bio.pt` de `descriptor.json`. Sobre (LinkedIn): o `descriptor`, em português e em inglês. Link: https://estimador.pt/pt/. O nome do dono não entra na bio.
