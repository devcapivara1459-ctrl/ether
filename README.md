# Éther Companion · Capivara Tech

Assistente de mesa independente para partidas físicas de Éther TCG. O MVP da Fase 1 funciona em um dispositivo compartilhado.

## Instalação

Use Node.js 22 ou mais recente e npm.

```sh
npm ci
npm run dev
```

Abra http://localhost:3000. A configuração inicial usa 20 PV, limite de 40 PV e rotação de 180° para o segundo jogador. Em **Meus decks**, cadastre o nome, arquétipo opcional e a lista de cartas com categorias e quantidades. Na nova partida, selecione um deck para preencher o nome e o contador inicial do baralho, ou informe o nome manualmente. Os cadastros ficam neste navegador. Em **Decks pré-construídos**, é possível criar uma cópia editável dos oito decks de Eras Místicas do [site oficial](https://ethertcg.com.br/Decks). Os modelos incluem nomes, categorias e quantidades. Para adicionar uma arte, abra **Adicionar arte** na carta e use uma URL HTTPS autorizada ou um arquivo JPG, PNG ou WebP de até 180 KB. Arquivos são guardados no navegador e podem ser visualizados offline. Em **Configurações**, é possível desativar a rotação e cadastrar outros tipos de Pilhas.

## Verificação e PWA

```sh
npm run lint
npm test
npm run build
npm start
```

Abra http://127.0.0.1:4173 e aguarde a indicação **Pronto para jogar offline** antes de desconectar. Instale pelo menu do navegador ou em **Configurações** quando o navegador oferecer essa opção. Use HTTPS fora de localhost. O build exporta o Next.js para `out/` e gera um service worker versionado com os arquivos dessa compilação.

A partida em andamento, sua linha do tempo, o histórico de partidas encerradas e as preferências ficam no armazenamento local do navegador. Em **Encerrar partida**, selecione o vencedor ou encerre sem vencedor e use **Salvar no histórico**. Antes de arquivar, o encerramento ainda pode ser desfeito.

## Publicação no GitHub Pages

O workflow em `.github/workflows/pages.yml` testa e publica o build estático a cada atualização de `main`. Em **Settings → Pages**, a fonte de publicação é **GitHub Actions**. O caminho do site é aplicado a todos os recursos, ao manifesto e ao service worker durante o build.

## Deploy na Vercel

Importe o repositório na Vercel com preset **Next.js**. O `vercel.json` define `npm run build`, a saída estática `out` e o cabeçalho de atualização do service worker. A Fase 1 não exige variáveis de ambiente. Após o deploy, abra o endereço HTTPS e verifique a prontidão offline.

## Regras e pendências

- [Site oficial](https://ethertcg.com.br/) e [manual oficial](https://ethertcg.com.br/LearnToPlay).
- [Marionetes](https://ethertcg.com.br/arquetipo-marionetes) descreve geração de 1 Fio na entrada de Servan e no início do turno, incluindo a entrada durante a preparação. Ao marcar Servan em campo ou iniciar o turno de seu jogador, o aplicativo oferece a geração com confirmação. A legalidade da entrada e os alvos são verificados na mesa física. O Especial descarta 1 Fio. Assumir controle descarta 3 Fios e o atalho registra uma ativação por turno.
- O [Éther Compendium](https://ethercompendium.com.br/) não pôde ser consultado nesta implementação. Os modificadores de Marionete Executora e Conselheiro do Rei e as condições de Boneco de Seda, Boneco de Umbra, Lucy e Necromantes ficam como registros manuais. As descrições dos efeitos podem ser registradas e removidas pelos jogadores.
- Campo com espaços de criatura, catálogo, coleção e validação das regras de montagem pertencem à Fase 2. Neon, Drizzle, autenticação, salas, QR Code, sincronização e estatísticas pertencem à Fase 3.
