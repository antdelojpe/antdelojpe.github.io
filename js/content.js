/* Conteúdo das trilhas. Para adicionar uma lição, inclua um tópico em `topics`
   com `ready: true` e a lista `steps`. Campos de cada passo:
   kind, title, body (HTML simples), key (ideia-chave), svg (diagrama),
   cmd: { lines: [{ c: comando, o: saída de exemplo (opcional) }] }  */

const TRACKS = [
  { id: "devops", n: 1, title: "DevOps", desc: "Contêineres, Kubernetes, Terraform, CI/CD e GitOps", ready: true },
  { id: "sre", n: 2, title: "Site Reliability Engineer", desc: "SLOs, observabilidade, incidentes e resiliência" },
  { id: "software", n: 3, title: "Software Engineering", desc: "Design de software, APIs, testes e sistemas distribuídos" },
  { id: "platform", n: 4, title: "Platform Engineering", desc: "Plataformas internas, catálogo e Golden Paths" },
  { id: "aiops", n: 5, title: "AIOps", desc: "IA aplicada à operação, alertas e triagem" },
  { id: "ai", n: 6, title: "AI Engineer", desc: "LLMs, RAG, agentes, avaliação e segurança" }
];

/* Diagramas (SVG) */
const SVG_TREE = `
<svg viewBox="0 0 560 250" role="img" aria-label="Árvore de diretórios do Linux a partir da raiz">
  <rect class="bx" x="240" y="8" width="80" height="34" rx="8"/><text class="a" x="280" y="30" text-anchor="middle">/</text>
  <path class="ln" d="M280 42V70M60 70H500M60 70V92M170 70V92M280 70V92M390 70V92M500 70V92"/>
  <g text-anchor="middle">
    <rect class="bx" x="14" y="92" width="92" height="34" rx="8"/><text x="60" y="114">/etc</text>
    <rect class="bx" x="124" y="92" width="92" height="34" rx="8"/><text x="170" y="114">/var</text>
    <rect class="bx" x="234" y="92" width="92" height="34" rx="8"/><text x="280" y="114">/home</text>
    <rect class="bx" x="344" y="92" width="92" height="34" rx="8"/><text x="390" y="114">/usr</text>
    <rect class="bx" x="454" y="92" width="92" height="34" rx="8"/><text x="500" y="114">/tmp</text>
    <text class="m" x="60" y="150">configurações</text>
    <text class="m" x="170" y="150">logs e dados</text>
    <text class="m" x="280" y="150">seus arquivos</text>
    <text class="m" x="390" y="150">programas</text>
    <text class="m" x="500" y="150">temporários</text>
  </g>
  <path class="ln" d="M170 126V176M280 126V176"/>
  <g text-anchor="middle">
    <rect class="bx" x="124" y="176" width="92" height="30" rx="8"/><text class="g" x="170" y="196">/var/log</text>
    <rect class="bx" x="234" y="176" width="92" height="30" rx="8"/><text class="g" x="280" y="196">/home/ana</text>
  </g>
  <text class="m" x="14" y="238">Tudo parte da raiz "/". Não existe C:, D: ou outras unidades.</text>
</svg>`;

const SVG_PERMS = `
<svg viewBox="0 0 560 190" role="img" aria-label="Como ler as permissões -rwxr-xr-x">
  <text x="280" y="38" text-anchor="middle" style="font-size:26px;letter-spacing:6px">-rwx r-x r--</text>
  <g text-anchor="middle">
    <path class="ln" d="M139 50V74M233 50V74M336 50V74M418 50V74"/>
    <rect class="bx" x="100" y="74" width="78" height="30" rx="6"/><text class="w" x="139" y="94">tipo</text>
    <rect class="bx" x="194" y="74" width="78" height="30" rx="6"/><text class="a" x="233" y="94">dono</text>
    <rect class="bx" x="297" y="74" width="78" height="30" rx="6"/><text class="a" x="336" y="94">grupo</text>
    <rect class="bx" x="379" y="74" width="78" height="30" rx="6"/><text class="a" x="418" y="94">outros</text>
    <text class="m" x="139" y="126">- arquivo</text>
    <text class="m" x="139" y="144">d pasta</text>
    <text class="g" x="233" y="126">rwx</text><text class="m" x="233" y="144">tudo</text>
    <text class="g" x="336" y="126">r-x</text><text class="m" x="336" y="144">ler e rodar</text>
    <text class="g" x="418" y="126">r--</text><text class="m" x="418" y="144">só ler</text>
  </g>
  <text class="m" x="280" y="176" text-anchor="middle">r = ler (4) · w = escrever (2) · x = executar (1)</text>
</svg>`;

const SVG_PIPE = `
<svg viewBox="0 0 560 120" role="img" aria-label="Pipe encadeando comandos">
  <g text-anchor="middle">
    <rect class="bx" x="10" y="30" width="130" height="44" rx="8"/><text x="75" y="57">cat app.log</text>
    <rect class="bx" x="215" y="30" width="130" height="44" rx="8"/><text x="280" y="57">grep ERROR</text>
    <rect class="bx" x="420" y="30" width="130" height="44" rx="8"/><text x="485" y="57">wc -l</text>
    <path class="ln" d="M140 52H215M345 52H420"/>
    <text class="a" x="177" y="44">|</text><text class="a" x="382" y="44">|</text>
    <text class="m" x="75" y="98">lê o arquivo</text>
    <text class="m" x="280" y="98">filtra as linhas</text>
    <text class="m" x="485" y="98">conta quantas</text>
  </g>
</svg>`;

const DEVOPS_LINUX = [
  {
    kind: "CONCEITO", title: "O shell é a sua conversa com o sistema",
    body: `<p>O <b>Linux</b> é o sistema operacional que roda a maior parte dos servidores, contêineres e nós de Kubernetes. O <b>shell</b> é o programa que recebe o que você digita e pede ao sistema para executar.</p>
           <p>O shell mais comum é o <code>bash</code>. Você digita um comando, aperta Enter e vê o resultado. Sem janelas e sem mouse.</p>`,
    key: "Em produção quase tudo é feito por terminal: é mais rápido, repetível e pode virar script.",
    cmd: { lines: [{ c: "echo $SHELL", o: "/bin/bash" }, { c: "whoami", o: "ana" }] }
  },
  {
    kind: "CONCEITO", title: "Onde estou e o que tem aqui",
    body: `<p>Todo terminal está sempre dentro de uma pasta, o <b>diretório atual</b>. Três comandos resolvem a navegação básica: <code>pwd</code> mostra onde você está, <code>ls</code> lista o conteúdo e <code>cd</code> muda de pasta.</p>
           <p>Atalhos úteis: <code>~</code> é a sua pasta pessoal, <code>.</code> é a pasta atual e <code>..</code> é a pasta de cima.</p>`,
    key: "Use Tab para completar nomes e as setas para repetir comandos. Isso economiza muito tempo.",
    cmd: { lines: [
      { c: "pwd", o: "/home/ana" },
      { c: "ls -la", o: "drwxr-xr-x  3 ana ana 4096 projetos\n-rw-r--r--  1 ana ana  220 .bashrc" },
      { c: "cd projetos && pwd", o: "/home/ana/projetos" }
    ] }
  },
  {
    kind: "CONCEITO", title: "Tudo parte da raiz",
    body: `<p>O Linux organiza tudo em uma única árvore que começa em <code>/</code>, a raiz. Cada pasta principal tem uma função, e saber onde as coisas ficam ajuda a investigar problemas.</p>`,
    svg: SVG_TREE,
    key: "Configuração em /etc, logs em /var/log, seus arquivos em /home. Quando algo quebra, comece olhando por aí.",
    cmd: { lines: [{ c: "ls /", o: "bin  etc  home  tmp  usr  var ..." }] }
  },
  {
    kind: "PRÁTICA", title: "Ler arquivos sem abrir um editor",
    body: `<p>No dia a dia você lê muito arquivo de configuração e de log. <code>cat</code> mostra o arquivo inteiro, <code>head</code> e <code>tail</code> mostram o começo e o fim, e <code>less</code> permite rolar a tela.</p>
           <p>O mais usado em incidentes é <code>tail -f</code>, que acompanha um log em tempo real, conforme novas linhas chegam.</p>`,
    key: "Para logs, o fim do arquivo é o que importa: o evento mais recente está lá.",
    cmd: { lines: [
      { c: "head -n 5 /etc/os-release" },
      { c: "tail -n 20 /var/log/syslog" },
      { c: "tail -f /var/log/syslog", o: "(acompanha em tempo real; Ctrl+C para sair)" }
    ] }
  },
  {
    kind: "CONCEITO", title: "Permissões: quem pode fazer o quê",
    body: `<p>Cada arquivo tem um dono, um grupo e três conjuntos de permissões: do <b>dono</b>, do <b>grupo</b> e de <b>outros</b>. Cada conjunto combina leitura (<code>r</code>), escrita (<code>w</code>) e execução (<code>x</code>).</p>
           <p>Com <code>chmod</code> você altera as permissões e com <code>chown</code> troca o dono. Um erro comum é <code>Permission denied</code>: falta permissão ou você não é o dono.</p>`,
    svg: SVG_PERMS,
    key: "Evite chmod 777. Dê só a permissão necessária (princípio do menor privilégio).",
    cmd: { lines: [
      { c: "ls -l deploy.sh", o: "-rw-r--r-- 1 ana ana 120 deploy.sh" },
      { c: "chmod u+x deploy.sh" },
      { c: "ls -l deploy.sh", o: "-rwxr--r-- 1 ana ana 120 deploy.sh" }
    ] }
  },
  {
    kind: "CONCEITO", title: "Pipes: comandos pequenos, resultado grande",
    body: `<p>Cada comando faz uma coisa só. O pipe <code>|</code> conecta a saída de um à entrada do próximo, e assim você combina peças simples em soluções poderosas.</p>
           <p>Também dá para redirecionar a saída para um arquivo: <code>&gt;</code> sobrescreve e <code>&gt;&gt;</code> acrescenta.</p>`,
    svg: SVG_PIPE,
    key: "Pense em linha de montagem: filtrar, contar, ordenar. Quase toda análise de log começa assim.",
    cmd: { lines: [
      { c: "grep ERROR app.log | wc -l", o: "42" },
      { c: "grep ERROR app.log > erros.txt" },
      { c: "ps aux | grep nginx" }
    ] }
  },
  {
    kind: "PRÁTICA", title: "Processos: o que está rodando",
    body: `<p>Cada programa em execução é um <b>processo</b> com um número, o <b>PID</b>. <code>ps</code> lista os processos, <code>top</code> mostra o uso de CPU e memória ao vivo e <code>kill</code> encerra um processo pelo PID.</p>
           <p>Um serviço (como o nginx) normalmente é gerenciado pelo <code>systemctl</code>.</p>`,
    key: "Comece com kill PID (pedido educado, sinal TERM). Só use kill -9 se o processo não responder.",
    cmd: { lines: [
      { c: "ps aux | head -n 3" },
      { c: "top", o: "(q para sair)" },
      { c: "kill 1234" },
      { c: "systemctl status nginx" }
    ] }
  },
  {
    kind: "CONCEITO", title: "Variáveis de ambiente e o PATH",
    body: `<p>Variáveis de ambiente guardam configurações que os programas leem, como o usuário, a língua ou o endereço de um serviço. Você cria uma com <code>export</code> e lê com <code>$NOME</code>.</p>
           <p>A variável <code>PATH</code> é a lista de pastas onde o shell procura os comandos. Se aparecer <code>command not found</code>, o programa pode não estar no PATH.</p>`,
    key: "Aplicações em contêineres e pipelines recebem a configuração por variáveis. Nunca coloque segredos no código.",
    cmd: { lines: [
      { c: "export AMBIENTE=dev" },
      { c: "echo $AMBIENTE", o: "dev" },
      { c: "echo $PATH", o: "/usr/local/bin:/usr/bin:/bin" },
      { c: "which git", o: "/usr/bin/git" }
    ] }
  },
  {
    kind: "PRÁTICA", title: "Seu primeiro script",
    body: `<p>Um script é um arquivo com comandos que rodam em sequência. É a primeira forma de automação: o que você faz duas vezes à mão deve virar script.</p>
           <p>No terminal abaixo já existe um <code>deploy.sh</code> na sua pasta. Leia com <code>cat</code>, dê a permissão de execução e rode com <code>./deploy.sh</code>.</p>
           <p>A linha <code>set -euo pipefail</code> faz o script parar no primeiro erro, em vez de seguir adiante em silêncio.</p>`,
    key: "Automatizar é o coração do DevOps: o próximo passo é rodar esse script em um pipeline de CI/CD.",
    cmd: { lines: [
      { c: "cat deploy.sh", o: "#!/usr/bin/env bash\nset -euo pipefail\necho \"Iniciando deploy do app...\"\n..." },
      { c: "chmod +x deploy.sh" },
      { c: "./deploy.sh", o: "Iniciando deploy do app...\nBuild ok\nDeploy concluído com sucesso" }
    ] }
  }
];

const TOPICS = {
  devops: [
    { id: "linux-shell", title: "Linux e shell", ready: true, terminal: true, steps: DEVOPS_LINUX },
    { id: "redes", title: "Redes (TCP/IP, DNS, HTTP, TLS)" },
    { id: "git", title: "Git e fluxo de branches" },
    { id: "automacao", title: "Automação com Python e Bash" },
    { id: "docker", title: "Contêineres (Docker)" },
    { id: "kubernetes", title: "Kubernetes" },
    { id: "terraform", title: "Infraestrutura como código (Terraform)" },
    { id: "cicd", title: "CI/CD (GitHub Actions)" },
    { id: "gitops", title: "GitOps (Argo CD)" },
    { id: "nuvem", title: "Nuvem (GCP, AWS, Azure)" },
    { id: "seguranca", title: "Segredos e segurança na entrega" }
  ]
};

/* Desafios com verificação automática, por passo (índice 0 = passo 1).
   check(sh) recebe o shell simulado: sh.cwd, sh.env, sh.last, sh.history,
   sh.procs, sh.read(caminho), sh.stat(caminho). Roda após cada comando. */
const CHALLENGES = {
  "devops/linux-shell": [
    { prompt: "Descubra qual é o seu usuário no sistema.",
      hint: "O comando é whoami.",
      check: (sh) => /^\s*whoami\s*$/.test(sh.last.cmd) && sh.last.code === 0 },
    { prompt: "Entre na pasta projetos e confirme onde você está com pwd.",
      hint: "cd projetos e depois pwd. Pode juntar com &&.",
      check: (sh) => sh.cwd === "/home/ana/projetos" && /\bpwd\b/.test(sh.last.cmd) },
    { prompt: "Liste o conteúdo de /var/log.",
      hint: "ls /var/log",
      check: (sh) => /^\s*ls\b/.test(sh.last.cmd) && sh.last.code === 0 &&
        (/\/var\/log\/?\s*$/.test(sh.last.cmd) || (sh.cwd === "/var/log" && /^\s*ls(\s+-\w+)?\s*$/.test(sh.last.cmd))) },
    { prompt: "Mostre apenas as 3 últimas linhas do arquivo app.log (na sua pasta).",
      hint: "tail -n 3 app.log",
      check: (sh) => {
        const t = sh.read("/home/ana/app.log"); if (!t) return false;
        const l = t.replace(/\n$/, "").split("\n").slice(-3).join("\n");
        return sh.last.out.trim() === l;
      } },
    { prompt: "O deploy.sh não é executável. Dê permissão de execução ao dono e confira com ls -l.",
      hint: "chmod u+x deploy.sh (ou chmod +x deploy.sh) e depois ls -l deploy.sh",
      check: (sh) => { const n = sh.stat("/home/ana/deploy.sh"); return !!n && n.m[2] === "x" && /\bls\b/.test(sh.last.cmd); } },
    { prompt: "Quantas linhas do app.log contêm ERROR? Responda com um comando.",
      hint: "grep ERROR app.log | wc -l (ou grep -c ERROR app.log)",
      check: (sh) => /grep/.test(sh.last.cmd) && sh.last.out.trim() === "4" },
    { prompt: "O processo python3 app.py travou (98% de CPU). Encontre o PID e encerre-o.",
      hint: "ps aux | grep app.py  para achar o PID, depois  kill PID",
      check: (sh) => !sh.procs.some((p) => p.pid === 1234) },
    { prompt: "Crie a variável AMBIENTE com o valor prod e mostre o valor com echo.",
      hint: "export AMBIENTE=prod  e depois  echo $AMBIENTE",
      check: (sh) => sh.env.AMBIENTE === "prod" && /echo/.test(sh.last.cmd) && sh.last.out.trim() === "prod" },
    { prompt: "Rode o deploy.sh. Se der Permission denied, corrija a permissão antes.",
      hint: "chmod +x deploy.sh  e depois  ./deploy.sh",
      check: (sh) => /^\s*\.\/deploy\.sh\s*$/.test(sh.last.cmd) && sh.last.code === 0 }
  ]
};
