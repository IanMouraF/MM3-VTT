# Nexo • Mesa de M&M 3e

Mesa de Mutantes & Malfeitores 3e para a campanha de Jovan. Funciona online com Vercel e Supabase ou offline com Node.js e SQLite. Cada modo mantém sessões independentes.

## Publicar na Vercel

1. Crie um projeto em [Supabase](https://supabase.com/dashboard) com a Data API habilitada e o esquema public exposto. No **SQL Editor**, abra uma consulta, cole [supabase/schema.sql](supabase/schema.sql) inteiro e clique em **Run**. Pode executar novamente sem apagar mesas.
2. No painel do projeto, obtenha a Project URL em **Connect** e as chaves em **Settings → API Keys**. Use o formato novo das chaves.
3. Na [Vercel](https://vercel.com/new), importe **IanMouraF/MM3-VTT**, branch **main**, diretório raiz do repositório e preset **Other**. Deixe os comandos automáticos. O arquivo vercel.json seleciona a pasta public e a função fica em api/mesa.js.
4. Em **Environment Variables**, adicione as três variáveis abaixo para Production. Marque a chave secreta como sensível. Clique em **Deploy**. Se alterar variáveis posteriormente, faça um novo deploy.

| Variável | Valor |
| --- | --- |
| SUPABASE_URL | https://SEU-PROJETO.supabase.co |
| SUPABASE_SECRET_KEY | Chave sb_secret_… usada exclusivamente pela função |
| SUPABASE_PUBLISHABLE_KEY | Chave sb_publishable_… para o navegador receber avisos via Realtime |

Nunca coloque a chave secreta no Git, no navegador ou nos arquivos públicos. A tabela tem RLS habilitada e acesso direto revogado para anon e authenticated. O servidor valida o link e devolve a visão correspondente. O canal público de Realtime transmite somente a versão. Se o canal ficar indisponível, o navegador consulta a API periodicamente. Ao editar simultaneamente, a segunda gravação recebe um aviso de conflito.

### Testar com o grupo

Abra o endereço de produção **uma vez como mestre**. Guarde o link em **Opções da mesa → Copiar link privado do mestre**. Use **Convidar → Link** ao lado de cada personagem. Envie a cada jogador seu próprio link completo, incluindo o trecho após #. O endereço sem convite cria uma mesa independente no primeiro acesso de cada navegador.

Teste o link de jogador em uma janela anônima. Mova o token, confira a outra janela, recarregue e confirme a posição. Revogue o convite e verifique que novas ações são recusadas. Se o banco falhar, confira as variáveis, a execução do SQL e a Data API. Se o Realtime não conectar, confira a chave pública e a permissão de canais públicos do projeto.

Qualquer visitante pode criar mesas e consumir a cota do projeto. Quem receber um link pode usar as permissões dele. Não publique links de mestre. O código inclui o personagem de exemplo Jovan. Mesas salvas no PC não são enviadas para o Supabase.

## Executar no PC

1. Use o Node.js 22.13 ou mais recente. O projeto usa apenas bibliotecas incluídas nele.
2. No Windows, dê dois cliques em `Iniciar.cmd`. O navegador padrão abre em [http://127.0.0.1:4784/](http://127.0.0.1:4784/) quando a mesa estiver pronta. Se já estiver rodando, o atalho reabre a mesa.
3. Mantenha a janela do servidor aberta enquanto joga. Ao terminar, pressione Ctrl+C nessa janela.

Se preferir o terminal, rode `npm start` nesta pasta e abra o endereço acima. Para testar, use `npm test`.

### Acesso local e cópias de segurança

No modo offline, o servidor aceita conexões somente em `127.0.0.1`. Os links de mestre e de personagem funcionam apenas neste computador. A sincronização entre abas acontece a cada 1,5 segundo.

Use o mesmo perfil de navegador para continuar uma sessão. A primeira visita em um perfil novo cria uma mesa separada. Para abrir a mesma mesa em outro navegador deste PC, use **Opções da mesa → Copiar link privado do mestre**. Guarde esse link em local seguro, pois ele permite controlar toda a mesa. Para fazer backup, encerre o servidor e copie o arquivo `data/nexo.sqlite` junto com o link do mestre.

## Na mesa

- Em Convidar, copie o link de um personagem e abra-o em outra aba para usar a visão de jogador.
- Clique duas vezes num token ou use F para abrir a ficha. Os valores são totais editáveis. As abas permitem adicionar poderes, alterar retratos, rolar perícias e administrar condições. Em Fichas é possível adicionar atores, remover, recuperar e limpar condições.
- V seleciona. Arraste um token para mover e o fundo para navegar. H move a câmera, R mede, T marca alvos e P sinaliza. A grade mede 1,5 m. No modo desenho, arraste para traçar uma linha ou cobrir uma região com névoa. A névoa retira tokens da visão dos convidados, mas o histórico pode mencionar atores já encontrados.
- De 1 a 6, escolha um poder. Marque alvos e confirme em Usar. Esc cancela. A barra de reticências oferece todos os efeitos e permite encerrar um sustentado no fim da rodada. Ctrl+Z desfaz uma alteração. A reversão recupera o estado anterior da mesa, incluindo o diário e o histórico daquele instante.
- A iniciativa inicial é ilustrativa. Use o dado do painel Combate para sortear a ordem, ou edite um número. Próximo turno processa os testes de fim do turno atual. Abra Ver cálculos no registro para auditar os dados. Use /r 1d20+4 ou /r 2d6 no chat.

## Decisões de campanha

A ficha é uma cópia manual dos campos visíveis de Jovan Jovovich no Roll20, sem vínculo contínuo. Foram usados os totais mostrados e os blocos detalhados de poderes. Custos individuais e arranjos não são somados automaticamente. Os retratos e os outros três personagens são exemplos originais.

Za Warudo 6 é seletivo, com Percepção e centro no usuário. A variante 7 tem alcance à distância conforme o bloco de Aflição, com Esquiva CD 17 e Vontade CD 17 ou 13. Para jogar a variante centrada no usuário, mude o alcance na ficha para Perto. A imunidade temporal de Jovan evita sua própria explosão. Os dois primeiros graus mantêm progressão sem condição. Sutil restringe o registro e a animação ao mestre e ao usuário. Os efeitos aplicados aparecem nas fichas ao produzirem uma condição.

Geada é um exemplo com Dano 4 e Penetrante 2. Barragem usa crítico 17 e Multiataque de alvo único. O crítico usa o aumento de CD. Quebra Defesa tem Enfraquecer Resistência ligado. O mestre arbitra usos de pontos heroicos, cobertura, linha de visão, imunidades gerais, condições especiais, exceções de alcance, duração e restrições narrativas. As três cenas usam os mesmos personagens e a mesma ordem de combate.

Trata-se de um protótipo para grupo de confiança. A mesa não importa módulos de terceiros nem fichas adicionais do Roll20 automaticamente. O histórico mantém até 65 eventos. A exportação JSON é uma cópia legível sem credenciais. Não inclua segredos pessoais nas fichas.
