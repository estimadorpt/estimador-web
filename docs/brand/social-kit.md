# Kit de redes e de marca

Os ficheiros estão em `public/branding/`, salvo indicação em contrário (este texto vivia nessa pasta e saiu dela para não ser publicado com o site).

Tudo aqui é gerado por `npm run brand` a partir de `src/lib/brand/geometry.json` (`scripts/generate-social-kit.mjs`). O guia da identidade, com as regras e os ficheiros do símbolo, está em `/marca`.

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
| `linkedin-post-light.png` | 1200 × 1200 | Modelo quadrado para anúncios |
| `post-1600x900-light.png` | 1600 × 900 | Modelo 16:9 |
| `story-1080x1920-light.png` | 1080 × 1920 | Stories |

## Logótipos (compatibilidade)

`logo-horizontal`, `logo-icon-large` e `logo-stacked` mantêm os nomes históricos. Os ficheiros `logo-stacked` contêm a assinatura horizontal centrada num quadrado, não um logótipo empilhado: a marca não se recompõe. Os ficheiros de referência estão em `public/brand/`.

## Voz

Frase: **Dados e modelos sobre Portugal.** Descrição: *Estimativa de legislativas a cada sondagem, previsões da Liga Portugal e população sintética das 3 092 freguesias.* (Ambas vivem em `src/lib/brand/descriptor.json`.) Escreve-se em frases, em caixa baixa; o resultado como título, nunca uma pergunta; a incerteza desenha-se e data-se, não se declara; trata-se o leitor por tu; sem emoji nem pontos de exclamação; cada publicação com data e fonte; uma ação por peça.

## Publicação automática

O agendador corre no Mac do dono: `pt.estimador.social-reword` (launchd, ao minuto 40 de cada hora) corre `scripts/social-reword-mac.sh`, que faz `npx tsx scripts/social.mts --tick` e depois as reescritas (abaixo). A API do X é paga e o dono escolheu não pagar (24 de dezembro de 2026: "I don't want to pay"), sabendo que as regras do X permitem suspender uma conta que publique por um script no site; por isso o X recebe as publicações por uma janela do Chrome no Mac, aberta só nos segundos que cada publicação demora (o X responde com um erro a um Chrome sem janela; escolha do dono de 26 de dezembro de 2026), num perfil só seu, onde o dono entra uma vez na conta @estimadorpt (`scripts/lib/social-x-browser.mjs`, `SOCIAL_X_BROWSER=1`). Com o Mac desligado nada sai: as issues esperam e as que passam da validade fecham-se. `.github/workflows/social.yml` só mostra, depois de cada deploy ou à mão, o que o agendador faria, com as imagens nos artefactos. As regras estão em `src/lib/social/` (funções puras, testadas em `social.test.ts`); o script lê os ficheiros publicados, confere que o site ao vivo serve os mesmos e escreve nas issues.

**Quando se publica:**

- **O fim de uma jornada da Liga Portugal**, depois do último jogo (ou quando só faltam jogos adiados): o que mudou nas hipóteses de título. Primeira imagem: todos os resultados, cada um com a hipótese que lhe dávamos, e os três candidatos com a mudança desde a jornada anterior. Segunda imagem: o que mais mexeu (título, despromoção ou tabela prevista). Nunca a meio da jornada: o ficheiro `mdNN` muda depois de cada jogo. Deixa de valer quatro dias depois, ou quando começa a jornada seguinte.
- **O início da jornada seguinte**, na manhã do primeiro jogo: todos os jogos com as três hipóteses e o que decide o maior deles.
- **Um jogo entre dois candidatos ao título**, no próprio dia, a partir das 09:00: os dois com 2% ou mais de hipóteses. O que está em jogo para cada um e as hipóteses 1X2, com o link da página do jogo. Só um por jornada, e nenhum no dia em que a jornada começa (a publicação da jornada já abre com ele). Deixa de valer 90 minutos antes do início.
- **Legislativas, quando a estimativa recebe uma sondagem nova**: a sondagem como foi publicada (empresa, meio, datas, entrevistas, os três maiores) e o que mudou na estimativa. Primeira imagem: os deputados de todos os partidos, com a margem, a mudança desde a última estimativa e desde 2025. Segunda imagem, à vez: os votos, os votos desde a eleição, o mapa dos concelhos, os cem resultados possíveis. Uma sondagem conta como nova até 14 dias depois do fim do trabalho de campo e até ser nomeada numa publicação; publicada uma estimativa, todas as sondagens que ela contém deixam de ser novas. Se o feed corrigir uma sondagem, o rascunho é substituído.

**As imagens** (dono, 26 de dezembro de 2026: "It should have an image that's self contained and shareable"; "people want to see changes from last model runs") percebem-se sem o texto da publicação: título, dados, data, assinatura. São 1080 × 1350, uma ou duas por publicação (o X mostra duas ao alto lado a lado, inteiras, e corta três). O que dizem está em `src/lib/social/images.ts`; o desenho em `scripts/lib/images/posts.mts`. As imagens dos links partilhados são outra família do mesmo desenho (`scripts/lib/images/previews.mts`, `npm run og`; ver "Images that travel" no `CLAUDE.md`).

**Primeiro, a publicação de abertura.** As contas estiveram caladas de abril a dezembro de 2026, por isso nada sai antes de uma publicação que as reabre (dono, 24 de dezembro de 2026: "we haven't posted in ages, we can't just start posting updates"). O texto é o que o dono aprovou, palavra a palavra, em `OPENING` (`src/lib/social/opening.ts`), e nunca é reescrito. Com `OPENING` a `null`, nada se escreve nem publica; com um texto, só ele é escrito, como qualquer outra publicação (uma issue, a hora, o veto); depois de sair, o resto começa. Fechar essa issue deixa tudo à espera: um texto novo leva um `id` novo.

**Como:** só entre as 09:00 e as 22:00 de Lisboa (uma publicação marcada para antes das 22:00 ainda sai até às 23:00, porque o script corre de hora a hora), com três horas entre publicações e duas por dia no máximo; cada rascunho espera pelo menos duas horas (tempo para o parar) e é escrito no máximo 18 horas antes da sua hora. Cada publicação é uma issue com a etiqueta `social`, atribuída ao dono, com a hora a que sai, o texto para o Bluesky, para o X e para o LinkedIn (este copia-se à mão) e as imagens nos artefactos da execução. Se os números mudarem antes da hora, a issue é reescrita; se deixar de fazer sentido, é fechada com a etiqueta `dropped`. Publicada, leva a etiqueta `posted` e os links. Nada se escreve nem publica enquanto a issue "estimador.pt has stopped updating" estiver aberta.

**Modos** (variável de repositório `SOCIAL_MODE`): `veto`, o modo por omissão (escolha do dono, 23 de dezembro de 2026), publica à hora marcada a menos que o dono feche a issue ou lhe ponha `hold`; `approve` só publica com a etiqueta `approved` do dono (`SOCIAL_APPROVER`, por omissão `bernardocaldas`); `auto` é como `veto` sem atribuir as issues; `off` não faz nada. Antes de publicar, o script volta a ler a issue (uma etiqueta ou um fecho da última hora pode não ter tido execução própria) e escreve "Posting to X..." antes de cada rede: uma execução que morra a meio deixa a issue em `hold` em vez de publicar duas vezes. Se uma rede falhar, a issue recebe `hold` e um comentário, em qualquer modo; tirar `hold` tenta de novo, saltando as redes já publicadas.

Os factos vêm de modelos fixos preenchidos com os números e os títulos que as páginas imprimem (os mesmos carregadores do site); a redação desses modelos é do Gemini Neon. Para que publicações seguidas do mesmo tipo não soem iguais, o Gemini Neon reescreve cada rascunho no Mac do dono (ver "Reescritas", abaixo). Para ver o que sairia agora: `npx tsx scripts/social.mts --out pasta` (sem `--tick` não escreve nada; `--at 2026-12-24T09:00:00Z` muda o relógio; `--rewrite`, num computador com o `agy`, pede também a reescrita).

Redes: o X pelo browser do Mac (`SOCIAL_X_BROWSER=1`, que o `social-reword-mac.sh` põe), ou pela API com `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN` e `X_ACCESS_SECRET`; o Bluesky com `BLUESKY_HANDLE` e `BLUESKY_APP_PASSWORD`, no ambiente do Mac. Uma rede sem configuração é saltada; sem nenhuma, não se escreve nem publica nada (só se fecham as issues do primeiro fluxo).

Entrar no X (uma vez, no Mac): `npx tsx scripts/social-x-login.mts` abre um Chrome normal, sem script (numa janela com script a página de entrada do X não responde), no perfil do agendador (`~/Library/Application Support/estimador-social/x-profile`); entra-se como @estimadorpt e sai-se desse Chrome com Cmd+Q; o script confirma a conta e deixa uma marca no perfil (`signed-in-estimadorpt`); sem ela, o Mac não escreve nem publica nada. `--check` diz em que conta o perfil está e deixa a marca se for @estimadorpt; `--try ecra.png` escreve a publicação de abertura no X sem a publicar e guarda uma imagem. Se o perfil estiver noutra conta, ou em nenhuma, o agendador não publica: a issue fica em `hold` com o erro.

### Reescritas

O GitHub Actions não tem acesso ao Gemini, por isso as reescritas correm no Mac do dono: `pt.estimador.social-reword` (launchd, ao minuto 40 de cada hora) corre `scripts/social-reword-mac.sh`, que põe a sua worktree `~/code/estimador-web-social` em `origin/main`, instala as dependências quando o `package-lock.json` muda e corre `npx tsx scripts/social.mts --reword` com o token do `gh`. Para cada issue aberta sem reescrita, cujos números ainda são os dos dados, o Gemini Neon (`agy`, modelo em `SOCIAL_LLM_MODEL`, por omissão `gemini-4-neon-xhigh`, em modo só de leitura) reescreve o texto, com o texto do modelo fixo como voz e as últimas seis publicações do mesmo tipo para não as repetir (`src/lib/social/rewrite.ts`, `scripts/lib/social-rewrite.mts`). A reescrita só fica se cada número, palavra de número e nome que tiver estiver no texto do modelo fixo, se cumprir as regras da voz e couber nas duas redes, e se uma segunda chamada confirmar que nenhum número mudou de clube, partido ou sondagem. A issue passa a mostrar a reescrita e o texto do modelo fixo; ao publicar, o agendador volta a fazer as verificações e, se falharem, sai o modelo fixo. Sem reescrita a 15 minutos da hora, sai o modelo fixo.

Os títulos das imagens também são do Gemini Neon, para não se repetirem (dono, 26 de dezembro de 2026: "They will get repetitive, that's the issue"). Recebe, em palavras, o que cada imagem mostra e os títulos das últimas oito publicações, e propõe quatro por imagem (`src/lib/social/headlines.ts`). Fica o primeiro que só tenha números e nomes da imagem, que não tenha a construção nem a abertura de um título recente (os nomes e os números não contam como diferença), que caiba no desenho e que uma segunda chamada confirme como verdadeiro. Se nenhum passar, fica o título das regras (`images.ts`). Os títulos escolhidos ficam na issue e são verificados outra vez ao publicar. A publicação de abertura não muda.

Instalar (uma vez):

```bash
git -C ~/code/estimador-web fetch origin main
git -C ~/code/estimador-web worktree add --detach ~/code/estimador-web-social FETCH_HEAD
cd ~/code/estimador-web-social
sed -e "s|__HOME__|$HOME|g" -e "s|__PATH__|$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin|g" ops/launchd/pt.estimador.social-reword.plist > ~/Library/LaunchAgents/pt.estimador.social-reword.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/pt.estimador.social-reword.plist
```

Registos: `~/Library/Logs/estimador-social-reword.log` e `.err.log`.

O job corre, de hora a hora, o código que estiver em `origin/main` (e as dependências do `package-lock.json`) com o token do `gh` do dono, que pode tudo o que a conta pode. Quem faz merge em `main` faz correr código no Mac do dono.

## Perfis: texto

Nome: **estimador.pt**. Bio (X, Bluesky): a `bio.pt` de `descriptor.json`. Sobre (LinkedIn): o `descriptor`, em português e em inglês. Link: https://estimador.pt/pt/. O nome do dono não entra na bio.
