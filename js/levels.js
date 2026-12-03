/* CMD-ZERO — geração dos enigmas.
 * 120 fases (30 por nível), 38 tipos de enigma, nenhum tipo repetido entre níveis.
 *
 * Curva de dificuldade:
 *  - cada nível tem seus próprios tipos, em ordem do mais fácil para o mais difícil;
 *  - a fase i usa o tipo pool[(i-1) % n], então cada "volta" pelo pool sobe de dificuldade;
 *  - as fases finais de cada nível ganham camadas extras (arquivos numa pasta, numa pasta
 *    oculta, ou numa pasta oculta dentro de outra);
 *  - cada fase tem "steps" (mínimo de comandos); tests/validate-levels.js exige que a média
 *    suba de um nível para o outro.
 * Rede (ping, nslookup, nmap, nc, curl, ssh) é toda simulada: nada sai do navegador.
 * As palavras e os números dependem de uma semente por jogador.
 * Roda no navegador (window.CZLevels) e no Node (tests/validate-levels.js).
 */
(function (root) {
  "use strict";

  const TIERS = ["facil", "medio", "dificil", "mago"];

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
  const otherWords = (exclude, n, rng) => shuffle(WORDS.filter((x) => !exclude.includes(x)), rng).slice(0, n);
  const lower = (w) => w.toLowerCase();
  const randIp = (rng, t) => `10.${t}.${1 + Math.floor(rng() * 200)}.${2 + Math.floor(rng() * 250)}`;

  const NOISE = [
    "rotina normal", "verificacao concluida", "backup agendado", "usuario conectado",
    "cache limpo", "porta 8080 aberta", "sincronizacao ok", "temperatura estavel",
    "sessao encerrada", "pacote recebido", "memoria livre 62%", "disco verificado"
  ];

  function noiseLines(rng, n) {
    const out = [];
    for (let k = 0; k < n; k++) {
      out.push(`[${String(8 + k).padStart(2, "0")}:${String(Math.floor(rng() * 60)).padStart(2, "0")}] INFO ${pick(NOISE, rng)}`);
    }
    return out;
  }

  const LIST_HIDDEN = "dir /a (Windows) ou ls -a (Linux/macOS)";
  const READ = "type (Windows) ou cat (Linux/macOS)";
  const ENV = "set (Windows) ou env (Linux/macOS)";
  const SEARCH = "findstr (Windows) ou grep (Linux/macOS)";

  // Cada tipo recebe ctx = { i, t, s, w, w2, rng } e devolve o enigma.
  // hints: [onde olhar, como fazer, valor da parte difícil]. A dica 3 nunca entrega a resposta montada.
  // Nos níveis Difícil e Mago a dica 2 explica o método, sem o comando pronto.
  // steps: mínimo de comandos para resolver (usado na curva de dificuldade).
  // noHarden: o tipo já usa pastas; não recebe camada extra de pasta.
  const TYPES = {
    // ================= FÁCIL (do mais fácil ao mais difícil) =================
    envSum({ i, t, s, w }) {
      const a = 12 + ((i * 5 + t * 9 + s) % 80), b = 15 + ((i * 9 + t * 7 + s * 3) % 70);
      return {
        name: "Variáveis e Prefixo", format: "PALAVRA-NUMERO", steps: 3,
        desc: "Leia nota.txt e veja as variáveis de ambiente. Some VALOR_1 + VALOR_2 e junte com o prefixo.",
        files: { "nota.txt": `PREFIXO=${w}\nSome os valores do ambiente (VALOR_1 + VALOR_2).\nResposta: PREFIXO-SOMA` },
        env: { VALOR_1: String(a), VALOR_2: String(b) },
        hints: ["Duas fontes: o arquivo nota.txt e as variáveis de ambiente.", `Leia nota.txt (${READ}) e veja as variáveis (${ENV}).`, `VALOR_1 + VALOR_2 = ${a + b}.`],
        ans: `${w}-${a + b}`
      };
    },
    rev({ w }) {
      return {
        name: "Texto Invertido", format: "REV-PALAVRA", steps: 2,
        desc: "Leia inverso.txt. A palavra está de trás para frente: desvire-a.",
        files: { "inverso.txt": `Texto ao contrario: ${revStr(w)}` },
        env: { ORDEM: "REVERSA" },
        hints: ["Leia inverso.txt com atenção à ordem das letras.", `Use o comando rev: rev ${revStr(w)}`, `A palavra é ${w}.`],
        ans: `REV-${w}`
      };
    },
    rot13({ w }) {
      return {
        name: "Código ROT13", format: "DEC-PALAVRA", steps: 2,
        desc: "Leia cifra.txt e decodifique o texto com o comando rot13.",
        files: { "cifra.txt": `Codificado: ${rot13Str(w)}` },
        env: { METODO: "ROT13" },
        hints: ["ROT13 troca cada letra pela que está 13 posições depois.", `Rode: rot13 ${rot13Str(w)}`, `O texto é ${w}.`],
        ans: `DEC-${w}`
      };
    },
    seqAdd({ i, t, s }) {
      const step = 4 + t * 2 + (i % 3), n1 = 20 + i + s;
      return {
        name: "Sequência Numérica", format: "SEQ-NUMERO", steps: 1,
        desc: "Leia serie.txt e descubra o próximo número da sequência.",
        files: { "serie.txt": `Sequencia: ${n1}, ${n1 + step}, ${n1 + 2 * step}, ?` },
        env: { TIPO: "PROGRESSAO" },
        hints: ["Compare cada número com o anterior.", "A diferença entre vizinhos é sempre a mesma.", `Cada passo soma ${step}.`],
        ans: `SEQ-${n1 + 3 * step}`
      };
    },
    grepLog({ i, s, w, rng }) {
      const n = i * 10 + s;
      const lines = noiseLines(rng, 9);
      lines.splice(3 + (i % 5), 0, `[12:00] DADO palavra=${w} numero=${n}`);
      return {
        name: "Busca em Log", format: "PALAVRA_NUMERO (com _)", steps: 1,
        desc: "Dentro de registro.log existe uma linha com DADO. Encontre-a e monte PALAVRA_NUMERO.",
        files: { "registro.log": lines.join("\n") },
        env: { ARQUIVO: "registro.log" },
        hints: ["O log é grande; procure só a linha que contém DADO.", `Use: ${SEARCH} DADO registro.log`, `Palavra ${w}, número ${n}.`],
        ans: `${w}_${n}`
      };
    },
    hiddenProd({ i, s }) {
      const A = i + 1 + (s % 5), B = 3 + (s % 4); // B fixo no nível: A x B nunca repete
      return {
        name: "Arquivo Oculto", format: "CHAVE-NUMERO", steps: 2,
        desc: "Existe um arquivo oculto aqui. Liste incluindo ocultos, leia-o e faça a conta.",
        files: { "leiame.txt": "Nada aqui... ou sera que tem algo escondido?", ".segredo.txt": `Fator A = ${A}\nFator B = ${B}\nResposta: CHAVE-(A x B)` },
        env: { STATUS: "ATIVO" },
        hints: ["Nem todo arquivo aparece numa listagem comum.", `Liste com ${LIST_HIDDEN} e leia .segredo.txt.`, `${A} x ${B} = ${A * B}.`],
        ans: `CHAVE-${A * B}`
      };
    },
    twoParts({ w, w2 }) {
      return {
        name: "Duas Partes", format: "PALAVRA1-PALAVRA2", steps: 3,
        desc: "Leia parte1.txt. A segunda metade está num arquivo oculto. Una as duas com hífen.",
        files: { "parte1.txt": `Metade 1: ${w}`, ".parte2.txt": `Metade 2: ${w2}` },
        env: { UNIAO: "HIFEN" },
        hints: ["A segunda metade não aparece numa listagem comum.", `Liste com ${LIST_HIDDEN} e leia .parte2.txt.`, `As metades são ${w} e ${w2}.`],
        ans: `${w}-${w2}`
      };
    },
    netPing({ t, w, rng }) {
      const names = shuffle([w, ...otherWords([w], 2, rng)], rng).map(lower);
      const hosts = names.map((n) => ({ ip: randIp(rng, t), names: [`${n}.lan`], up: n === lower(w), ttl: 64 }));
      return {
        name: "Sinal de Vida", format: "VIVO-NOME", steps: 4,
        desc: "Três servidores estão em servidores.txt, mas só um está ligado. Use ping para descobrir qual.",
        files: { "servidores.txt": names.map((n) => `${n}.lan`).join("\n") + "\nResposta: VIVO-<NOME DO SERVIDOR LIGADO, sem .lan>" },
        env: { REDE: "10.0.0.0/8" },
        net: { hosts },
        hints: ["Um servidor ligado responde ao ping; um desligado não responde.", "Rode ping <nome> para cada servidor da lista.", `O servidor ligado é ${names.find((n) => n === lower(w))}.lan.`],
        ans: `VIVO-${w}`
      };
    },
    pastas({ w }) {
      return {
        name: "Pastas", format: "PASTA-PALAVRA", steps: 4, noHarden: true,
        desc: "A senha está guardada dentro de pastas. Entre nelas com cd e leia o arquivo final.",
        files: {
          "inicio.txt": "Os documentos estao na pasta cofre/.",
          "cofre/indice.txt": "Continue descendo: pasta fundo/.",
          "cofre/fundo/senha.txt": `Palavra: ${w}`
        },
        env: { RAIZ: "/" },
        hints: ["Itens terminados em / são pastas. Entre com cd <pasta>; volte com cd ..", "cd cofre, depois cd fundo e leia senha.txt.", `A palavra é ${w}.`],
        ans: `PASTA-${w}`
      };
    },

    // ================= MÉDIO =================
    acrostic({ w }) {
      const lines = w.split("").map((c) => ACROSTIC_LINES[c]);
      const half = Math.ceil(lines.length / 2);
      return {
        name: "Acróstico", format: "ACR-PALAVRA", steps: 3,
        desc: "O poema foi dividido em dois arquivos (um deles oculto). A primeira letra de cada linha, na ordem, forma uma palavra.",
        files: { "poema1.txt": lines.slice(0, half).join("\n"), ".poema2.txt": lines.slice(half).join("\n") },
        env: { LEITURA: "PRIMEIRAS_LETRAS" },
        hints: ["O texto do poema não importa, só o começo das linhas.", `Leia poema1.txt e o oculto .poema2.txt (${LIST_HIDDEN}); junte as primeiras letras.`, `As letras formam ${w}.`],
        ans: `ACR-${w}`
      };
    },
    seqSquare({ i, s }) {
      const b = 3 + i + (s % 7), sq = [b, b + 1, b + 2, b + 3].map((x) => x * x);
      return {
        name: "Quadrados", format: "QUAD-NUMERO", steps: 2,
        desc: "Os números da sequência estão nas variáveis de ambiente N1 a N4. Descubra o próximo.",
        files: { "leiame.txt": "Os numeros estao no ambiente (N1, N2, N3, N4)." },
        env: { N1: String(sq[0]), N2: String(sq[1]), N3: String(sq[2]), N4: String(sq[3]) },
        hints: ["Cada número é algo vezes ele mesmo.", `São ${b}², ${b + 1}², ${b + 2}², ${b + 3}²...`, `O próximo é ${b + 4}² = ${(b + 4) * (b + 4)}.`],
        ans: `QUAD-${(b + 4) * (b + 4)}`
      };
    },
    morse({ w }) {
      const code = morseEncode(w);
      return {
        name: "Código Morse", format: "MORSE-PALAVRA", steps: 2,
        desc: "Um rádio captou sinais em radio.txt. Traduza os pontos e traços.",
        files: { "radio.txt": `Sinal: ${code}` },
        env: { FREQUENCIA: "7.040MHz" },
        hints: ["Pontos e traços: é código Morse.", "Use o comando morse com o código (ou com o nome do arquivo).", `A palavra é ${w}.`],
        ans: `MORSE-${w}`
      };
    },
    binary({ i, t, s }) {
      const n = 40 + i * 7 + t * 13 + s;
      return {
        name: "Número Binário", format: "BIN-NUMERO", steps: 2,
        desc: "binario.txt traz um número em base 2. Converta para decimal.",
        files: { "binario.txt": `Valor: ${n.toString(2)}` },
        env: { BASE: "2" },
        hints: ["Só zeros e uns: é base 2.", `Use: calc 0b${n.toString(2)}`, `O valor decimal é ${n}.`],
        ans: `BIN-${n}`
      };
    },
    grepCount({ i, t, s, rng }) {
      const errs = 3 + Math.floor(i / 3) + t + (s % 3), total = errs + 8 + (i % 5);
      const lines = shuffle([
        ...Array.from({ length: errs }, (_, k) => `ERRO falha no modulo ${k + 1}`),
        ...Array.from({ length: total - errs }, () => `OK ${pick(NOISE, rng)}`)
      ], rng).map((l, k) => `${String(k + 1).padStart(2, "0")} ${l}`);
      return {
        name: "Contagem de Erros", format: "ERROS-NUMERO", steps: 2,
        desc: "Conte quantas linhas de eventos.log contêm ERRO.",
        files: { "eventos.log": lines.join("\n") },
        env: { ALVO: "ERRO" },
        hints: ["Não leia tudo: filtre só as linhas com ERRO e conte.", "grep ERRO eventos.log | wc -l  (ou grep -c, ou find /c no Windows)", `São ${errs} linhas.`],
        ans: `ERROS-${errs}`
      };
    },
    envDiff({ i, s, w }) {
      const a = 50 + i * 3 + s, b = 20 + ((i * 7) % 30), c = 5 + (i % 11), v = a + b - c;
      return {
        name: "Conta no Ambiente", format: "CONTA-PALAVRA-NUMERO", steps: 3,
        desc: "As variáveis guardam três valores e a palavra-base. Leia formula.txt e calcule.",
        files: { "formula.txt": "NUMERO = A + B - C\nResposta: CONTA-BASE-NUMERO" },
        env: { A: String(a), B: String(b), C: String(c), BASE: w },
        hints: ["A fórmula está em formula.txt; os valores estão no ambiente.", `Use ${ENV}. O comando calc ajuda: calc ${a}+${b}-${c}`, `${a} + ${b} - ${c} = ${v}.`],
        ans: `CONTA-${w}-${v}`
      };
    },
    rot13Hidden({ w }) {
      return {
        name: "Cifra Escondida", format: "R13-PALAVRA", steps: 3,
        desc: "A cifra ROT13 está num arquivo oculto. Encontre, leia e decodifique.",
        files: { "aviso.txt": "A mensagem foi escondida. Procure arquivos ocultos.", ".msg.txt": `ROT13: ${rot13Str(w)}` },
        env: { METODO: "ROT13" },
        hints: ["A mensagem está num arquivo que começa com ponto.", `Liste com ${LIST_HIDDEN}, leia .msg.txt e use rot13.`, `O texto é ${w}.`],
        ans: `R13-${w}`
      };
    },
    twoPartsRev({ w, w2 }) {
      return {
        name: "Metades Trocadas", format: "TROCA-PALAVRA1-PALAVRA2", steps: 3,
        desc: "parte1.txt está normal. A metade oculta foi gravada de trás para frente. Desvire e una tudo com hífen.",
        files: { "parte1.txt": `Metade 1: ${w}\nResposta: TROCA-METADE1-METADE2`, ".parte2.txt": `Metade 2 (invertida): ${revStr(w2)}` },
        env: { UNIAO: "HIFEN" },
        hints: ["Uma metade está oculta e invertida.", `Liste com ${LIST_HIDDEN}; depois rev ${revStr(w2)}.`, `As metades são ${w} e ${w2}.`],
        ans: `TROCA-${w}-${w2}`
      };
    },
    timestamp({ i, w, rng }) {
      const users = otherWords([w], 9, rng);
      const times = new Set();
      while (times.size < 10) times.add(`${String(8 + Math.floor(rng() * 12)).padStart(2, "0")}:${String(Math.floor(rng() * 60)).padStart(2, "0")}`);
      const sorted = [...times].sort();
      const target = sorted[2 + (i % 6)];
      const acts = ["login", "leitura", "copia", "logout", "upload", "download"];
      let u = 0;
      const lines = sorted.map((h) => `${h} usuario=${h === target ? w : users[u++]} acao=${pick(acts, rng)}`);
      return {
        name: "Horário Suspeito", format: "HORA-PALAVRA", steps: 2,
        desc: "Alguém acessou o sistema no horário suspeito indicado no ambiente. Descubra quem foi em acesso.log.",
        files: { "acesso.log": lines.join("\n") },
        env: { HORA_SUSPEITA: target },
        hints: ["O horário está nas variáveis de ambiente.", `Veja o horário com ${ENV} e busque: ${SEARCH} ${target} acesso.log`, `O usuário é ${w}.`],
        ans: `HORA-${w}`
      };
    },
    netDns({ i, t, w, rng }) {
      const alias = `cofre${String(i).padStart(2, "0")}.intranet`, real = `${lower(w)}.intranet`;
      const ttl = 40 + Math.floor(rng() * 80);
      const decoys = otherWords([w], 2, rng).map((d) => ({ ip: randIp(rng, t), names: [`${lower(d)}.intranet`], ttl: 64 }));
      return {
        name: "Endereço do Servidor", format: "DNS-NOME-TTL", steps: 2,
        desc: `${alias} é só um apelido. Descubra o nome verdadeiro do servidor (DNS) e o TTL que ele responde no ping.`,
        files: { "chamado.txt": `Servidor: ${alias}\nResposta: DNS-<NOME VERDADEIRO, sem .intranet>-<TTL do ping>` },
        env: { SERVIDOR: alias },
        net: { hosts: [{ ip: randIp(rng, t), names: [real], cname: alias, ttl }, ...decoys] },
        hints: ["Apelidos de servidor são resolvidos pelo DNS (nome canônico).", "nslookup <apelido> mostra o nome verdadeiro; ping <nome> mostra o ttl.", `Nome ${lower(w)}, TTL ${ttl}.`],
        ans: `DNS-${w}-${ttl}`
      };
    },

    // ================= DIFÍCIL =================
    base64({ w }) {
      return {
        name: "Base64", format: "B64-PALAVRA", steps: 3,
        desc: "Os dados foram codificados em Base64 e guardados num arquivo oculto. Encontre e decodifique.",
        files: { "leiame.txt": "Arquivo de dados escondido neste diretorio.", ".dados.b64": b64Str(w) },
        env: { CODIFICACAO: "BASE64" },
        hints: ["Base64 usa letras, números, + e /; às vezes termina com =.", "Ache o arquivo oculto e use a ferramenta de Base64 com a opção de decodificar.", `O texto é ${w}.`],
        ans: `B64-${w}`
      };
    },
    hexWord({ w }) {
      return {
        name: "Bytes Hexadecimais", format: "HEX-PALAVRA", steps: 2,
        desc: "hex.txt traz bytes em hexadecimal (ASCII). Converta para texto.",
        files: { "hex.txt": hexStr(w) },
        env: { FORMATO: "ASCII_HEX" },
        hints: ["Cada par de símbolos (00-FF) é uma letra na tabela ASCII.", "Existe um comando que converte bytes hex em texto; ele aceita o arquivo.", `O texto é ${w}.`],
        ans: `HEX-${w}`
      };
    },
    seqMulHex({ i, t, s }) {
      const a = 2 + Math.floor(i / 10) + (s % 3), r = 2 + ((i + t) % 3);
      const q = [a, a * r, a * r * r].map((n) => "0x" + n.toString(16).toUpperCase());
      return {
        name: "Sequência em Hex", format: "GEO-NUMERO (decimal)", steps: 2,
        desc: "geo.txt traz uma sequência geométrica escrita em hexadecimal. Responda o próximo número em decimal.",
        files: { "geo.txt": `Sequencia: ${q.join(", ")}, ?` },
        env: { BASE: "16" },
        hints: ["Converta para decimal antes de procurar o padrão.", "Cada número é o anterior vezes um fator fixo; calc entende 0x.", `O fator é ${r}; o próximo é ${a * r * r * r}.`],
        ans: `GEO-${a * r * r * r}`
      };
    },
    binSum({ i, t, s }) {
      const a = 20 + i * 3 + t + s, b = 35 + ((i * 11) % 40);
      return {
        name: "Soma Binária", format: "SOMA-NUMERO (decimal)", steps: 2,
        desc: "bits.txt traz dois números binários. Some-os e responda em decimal.",
        files: { "bits.txt": `X = ${a.toString(2)}\nY = ${b.toString(2)}` },
        env: { BASE: "2" },
        hints: ["Converta os dois para decimal antes de somar.", "calc aceita números com prefixo 0b.", `${a} + ${b} = ${a + b}.`],
        ans: `SOMA-${a + b}`
      };
    },
    caesar({ i, t, s, w }) {
      const k = 3 + ((i + t + s) % 9);
      return {
        name: "Cifra de César", format: "CES-PALAVRA", steps: 3,
        desc: "cesar.txt foi cifrado deslocando cada letra. O deslocamento está no ambiente. Desfaça.",
        files: { "cesar.txt": `Cifrado: ${caesarStr(w, k)}` },
        env: { DESLOCAMENTO: String(k) },
        hints: ["Cada letra andou o mesmo número de casas no alfabeto.", "Pegue o deslocamento no ambiente e use caesar com o valor negativo.", `O texto é ${w}.`],
        ans: `CES-${w}`
      };
    },
    permissoes({ w, rng }) {
      const names = shuffle(["backup.sh", "limpar.sh", "relatorio.sh", "sync.sh"], rng);
      const decoys = otherWords([w], 3, rng);
      const exe = Math.floor(rng() * 4);
      const files = { "leiame.txt": "Apenas um destes scripts tem permissao de execucao. Ele guarda a senha." };
      let d = 0;
      names.forEach((n, k) => {
        files[n] = { content: `#!/bin/sh\necho ${k === exe ? w : decoys[d++]}`, mode: k === exe ? "-rwxr-xr-x" : "-rw-r--r--" };
      });
      return {
        name: "Permissões", format: "EXEC-PALAVRA", steps: 2,
        desc: "Há quatro scripts, mas só um pode ser executado. Descubra qual pelas permissões e leia-o.",
        files,
        env: { USUARIO: "root" },
        hints: ["Listagem detalhada mostra permissões (r = ler, w = escrever, x = executar).", "Liste em formato longo (ls -l ou dir /q) e procure o x.", `O script executável contém ${w}.`],
        ans: `EXEC-${w}`
      };
    },
    netPort({ t, w, rng }) {
      const host = `srv-${lower(pick(WORDS, rng))}.corp`;
      const port = 1024 + Math.floor(rng() * 60000);
      return {
        name: "Porta Secreta", format: "PORTA-NUMERO-PALAVRA", steps: 3,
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
        hints: ["Uma varredura de portas mostra quais serviços estão abertos.", "nmap <servidor> lista as portas; nc (ou telnet) <servidor> <porta> conecta.", `Porta ${port}; palavra ${w}.`],
        ans: `PORTA-${port}-${w}`
      };
    },
    chain({ i, t, s, w }) {
      const fname = `.cofre${String(i).padStart(2, "0")}.txt`, num = 100 + i * 7 + t * 3 + s;
      return {
        name: "Trilha de Pistas", format: "TRILHA-PALAVRA-NUMERO", steps: 3,
        desc: "Siga as pistas: o ambiente aponta um arquivo oculto, que leva à palavra cifrada.",
        files: { "inicio.txt": "Comece pelas variaveis de ambiente.", [fname]: `Palavra (ROT13): ${rot13Str(w)}\nNumero: valor da variavel CODIGO\nResposta: TRILHA-PALAVRA-NUMERO` },
        env: { ALVO: fname, CODIGO: String(num) },
        hints: ["Comece pelas variáveis de ambiente.", "Uma variável aponta um arquivo oculto; a palavra dele está em ROT13.", `Palavra ${w}, número ${num}.`],
        ans: `TRILHA-${w}-${num}`
      };
    },
    netCurl({ i, t, w, rng }) {
      const host = "intranet.corp";
      const path = `/painel-${100 + i + Math.floor(rng() * 800)}`;
      return {
        name: "Intranet", format: "WEB-PALAVRA", steps: 4,
        desc: `O site interno http://${host} esconde um painel antigo. Ache o endereço do painel e decodifique o token dele.`,
        files: { "chamado.txt": `Site: http://${host}/\nO painel antigo nao aparece no menu.` },
        env: { SITE: `http://${host}/` },
        net: {
          hosts: [{
            ip: randIp(rng, t), names: [host], ttl: 64,
            ports: { 80: { svc: "http", banner: "HTTP/1.1 200 OK" } },
            http: {
              "/": `<html><h1>Intranet CMD-ZERO</h1>\n<a href="/rh">RH</a> | <a href="/ti">TI</a>\n<!-- TODO: remover o painel antigo em ${path} --></html>`,
              "/rh": "<html>Ferias: consulte seu gestor.</html>",
              "/ti": "<html>Chamados: ramal 4040.</html>",
              [path]: `<html>Painel antigo. token=${b64Str(w)}</html>`
            }
          }]
        },
        hints: ["Páginas guardam comentários no código (<!-- ... -->).", "Baixe a página com curl, siga o endereço do comentário e decodifique o token (Base64).", `O token decodificado é ${w}.`],
        ans: `WEB-${w}`
      };
    },
    logTop({ t, rng }) {
      const ips = Array.from({ length: 5 }, () => randIp(rng, t));
      const counts = [9 + Math.floor(rng() * 4), 6, 5, 4, 3];
      const users = ["root", "admin", "operador", "backup", "suporte"];
      const lines = [];
      ips.forEach((ip, k) => { for (let c = 0; c < counts[k]; c++) lines.push(`FALHA login ${pick(users, rng)} de ${ip}`); });
      for (let c = 0; c < 12; c++) lines.push(`OK login ${pick(users, rng)} de ${randIp(rng, t)}`);
      const stamped = shuffle(lines, rng).map((l, k) => `2026-11-30 03:${String(10 + Math.floor(k / 2)).padStart(2, "0")}:${String((k * 7) % 60).padStart(2, "0")} ${l}`);
      return {
        name: "Força Bruta", format: "ATAQUE-IP (com - no lugar dos pontos)", steps: 4,
        desc: "auth.log registra tentativas de login. Descubra o IP que mais falhou (o atacante).",
        files: { "auth.log": stamped.join("\n") },
        env: { DICA: "PIPES" },
        hints: ["Filtre as falhas, isole o IP de cada linha e conte quantas vezes cada um aparece.", "Encadeie com |: grep, cut (o IP é o campo 7, separado por espaço), sort e uniq -c.", `O atacante é ${ips[0]} (${counts[0]} falhas).`],
        ans: `ATAQUE-${ips[0].replace(/\./g, "-")}`
      };
    },

    // ================= MAGO =================
    xor({ i, s, w }) {
      const k = 5 + ((i + s) % 40);
      return {
        name: "Chave XOR", format: "XOR-PALAVRA", steps: 3,
        desc: "bytes.txt guarda letras embaralhadas com XOR. A chave numérica está no ambiente.",
        files: { "bytes.txt": xorList(w, k) },
        env: { CHAVE_XOR: String(k) },
        hints: ["XOR com a mesma chave desfaz o embaralhamento.", "Pegue a chave no ambiente e use xor nos números do arquivo.", `A palavra é ${w}.`],
        ans: `XOR-${w}`
      };
    },
    fibBin({ i, s }) {
      const x = 2 + Math.floor(i / 9) + (s % 4), y = x + 3 + (i % 6);
      const q = [x, y, x + y, x + 2 * y, 2 * x + 3 * y];
      return {
        name: "Recorrência Binária", format: "FIB-NUMERO (decimal)", steps: 3,
        desc: "fib.txt traz uma sequência em binário. Descubra a regra e responda o próximo número em decimal.",
        files: { "fib.txt": `Sequencia: ${q.map((n) => n.toString(2)).join(", ")}, ?` },
        env: { BASE: "2" },
        hints: ["Converta tudo para decimal primeiro.", "Cada número depende dos dois anteriores.", `Em decimal: ${q.join(", ")}; o próximo é ${q[3] + q[4]}.`],
        ans: `FIB-${q[3] + q[4]}`
      };
    },
    triple({ w }) {
      const enc = b64Str(rot13Str(revStr(w)));
      return {
        name: "Tripla Camada", format: "TRIPLA-PALAVRA", steps: 4,
        desc: "nexo.dat passou por três transformações, listadas no ambiente na ordem em que foram aplicadas. Desfaça todas.",
        files: { "nexo.dat": enc },
        env: { ETAPA_1: "REV", ETAPA_2: "ROT13", ETAPA_3: "BASE64" },
        hints: ["Desfaça da última transformação para a primeira.", "Dá para encadear as três ferramentas com | numa linha só.", `A palavra é ${w}.`],
        ans: `TRIPLA-${w}`
      };
    },
    caesarHidden({ i, t, s, w }) {
      const k = 4 + ((i * 2 + t + s) % 17);
      return {
        name: "César Oculto", format: "MSG-PALAVRA", steps: 3,
        desc: "msg.txt está cifrada com César. O deslocamento NÃO está no ambiente: procure em arquivos ocultos.",
        files: { "msg.txt": `Cifrado: ${caesarStr(w, k)}`, ".chave.txt": `Deslocamento usado: ${k}` },
        env: { DICA: "PROCURE_OCULTOS" },
        hints: ["O deslocamento está num arquivo oculto.", "Leia o arquivo oculto e desfaça o César com o valor negativo.", `Deslocamento ${k}; texto ${w}.`],
        ans: `MSG-${w}`
      };
    },
    hexNum({ i, t, s, w, rng }) {
      const v = 30 + ((i * 13 + t * 5 + s) % 220);
      const lines = noiseLines(rng, 14);
      lines.splice(4 + (i % 8), 0, `[13:37] CHK ref=${revStr(w)} valor=0x${v.toString(16).toUpperCase()}`);
      return {
        name: "Checkpoint", format: "CHK-PALAVRA-NUMERO (decimal)", steps: 4,
        desc: "Há uma linha CHK em sistema.log. A referência está invertida e o valor em hexadecimal.",
        files: { "sistema.log": lines.join("\n") },
        env: { MARCA: "CHK" },
        hints: ["Filtre o log pela marca CHK.", "Desvire a referência e converta o valor hexadecimal.", `Palavra ${w}, valor ${v}.`],
        ans: `CHK-${w}-${v}`
      };
    },
    chain3({ i, w, w2 }) {
      const f1 = `.pista${String(i).padStart(2, "0")}.txt`, f2 = `.final${String(i).padStart(2, "0")}.txt`;
      return {
        name: "Labirinto de Arquivos", format: "LAB-PALAVRA1-PALAVRA2", steps: 5,
        desc: "Uma variável aponta a primeira pista. Cada pista indica o próximo arquivo. Junte as duas palavras.",
        files: {
          "entrada.txt": "O caminho comeca no ambiente.\nResposta: LAB-PALAVRA1-PALAVRA2",
          [f1]: `Palavra 1 (hex): ${hexStr(w)}\nProximo arquivo: ${f2}`,
          [f2]: `Palavra 2 (base64): ${b64Str(w2)}`
        },
        env: { INICIO: f1 },
        hints: ["A variável INICIO diz onde começar.", "Cada palavra está num formato diferente; use a ferramenta certa para cada uma.", `Palavras ${w} e ${w2}.`],
        ans: `LAB-${w}-${w2}`
      };
    },
    netSsh({ t, w, w2, rng }) {
      const host = `${lower(w2)}.dmz`;
      const user = pick(["operador", "backup", "auditor", "suporte"], rng);
      const pass = `${lower(w2).slice(0, 5)}${100 + Math.floor(rng() * 900)}`;
      return {
        name: "Acesso Remoto", format: "SSH-PALAVRA", steps: 7,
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
        hints: ["Primeiro descubra usuário e senha; a senha está codificada.", "ssh usuario@servidor pede a senha; lá dentro procure arquivos ocultos. exit volta.", `Usuário ${user}, senha ${pass}; a flag é ${w}.`],
        ans: `SSH-${w}`
      };
    },
    deepdir({ w }) {
      return {
        name: "Raiz Oculta", format: "RAIZ-PALAVRA", steps: 7, noHarden: true,
        desc: "Um sinal foi enterrado em pastas ocultas, uma dentro da outra. Desça até o fim e traduza.",
        files: {
          "mapa.txt": "O caminho esta escondido. Pastas tambem podem ser ocultas.",
          ".sistema/leiame.txt": "Mais fundo.",
          ".sistema/.nucleo/.cofre/sinal.txt": `Morse: ${morseEncode(w)}`
        },
        env: { PROFUNDIDADE: "3" },
        hints: ["Pastas que começam com ponto só aparecem com ls -a / dir /a.", "Desça uma pasta oculta por vez, listando os ocultos em cada nível; o sinal final está em Morse.", `A palavra é ${w}.`],
        ans: `RAIZ-${w}`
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
        name: "Pivô de Rede", format: "PIVO-PALAVRA", steps: 7,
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
        hints: ["Do seu computador o cofre não responde; só do servidor de salto.", "Entre no salto por ssh, leia as notas, use curl de lá e desfaça o XOR com a chave da página.", `A palavra é ${w}.`],
        ans: `PIVO-${w}`
      };
    }
  };

  // Ordem = curva de dificuldade dentro do nível (do mais fácil ao mais difícil).
  const TIER_POOLS = {
    facil: ["envSum", "rev", "rot13", "seqAdd", "grepLog", "hiddenProd", "twoParts", "netPing", "pastas"],
    medio: ["acrostic", "seqSquare", "morse", "binary", "grepCount", "envDiff", "rot13Hidden", "twoPartsRev", "timestamp", "netDns"],
    dificil: ["base64", "hexWord", "seqMulHex", "binSum", "caesar", "permissoes", "netPort", "chain", "netCurl", "logTop"],
    mago: ["xor", "fibBin", "triple", "caesarHidden", "hexNum", "chain3", "netSsh", "deepdir", "netPivot"]
  };

  // Camada extra por fase: 0 nada, 1 pasta, 2 pasta oculta, 3 pasta oculta dentro de pasta oculta.
  function hardenLevelFor(tier, i) {
    if (tier === "facil") return i >= 21 ? 1 : 0;
    if (tier === "medio") return i >= 21 ? 2 : i >= 11 ? 1 : 0;
    if (tier === "dificil") return i >= 18 ? 2 : i >= 8 ? 1 : 0;
    return i >= 21 ? 3 : i >= 11 ? 2 : 1; // mago
  }
  const HARDEN_STEPS = [0, 1, 2, 4];
  const DIRS = ["arquivos", "backup", "dados", "logs", "antigo", "tmp", "privado", "relatorios"];

  function harden(p, h, rng) {
    if (!h || p.noHarden) return { prefix: "", h: 0 };
    const d1 = pick(DIRS, rng);
    const d2 = pick(DIRS.filter((d) => d !== d1), rng);
    const prefix = h === 1 ? `${d1}/` : h === 2 ? `.${d1}/` : `.${d1}/.${d2}/`;
    p.files = Object.fromEntries(Object.entries(p.files).map(([k, v]) => [prefix + k, v]));
    p.desc += h === 1
      ? ` Os arquivos estão na pasta ${d1}/.`
      : h === 2 ? " Os arquivos foram escondidos numa pasta oculta." : " Os arquivos estão numa pasta oculta, dentro de outra pasta oculta.";
    return { prefix, h };
  }

  function buildLevels(seed) {
    const sd = (seed >>> 0) || 1;
    const s = sd % 50;
    const levels = {};
    TIERS.forEach((tier, t) => {
      const rng = seededRng(sd * 7 + t * 104729);
      const perm = shuffle(WORDS.map((_, k) => k), rng);
      const pool = TIER_POOLS[tier];
      levels[tier] = [];
      for (let i = 1; i <= 30; i++) {
        const w = WORDS[perm[i - 1]];
        const w2 = WORDS[perm[30 + i - 1]];
        const kind = pool[(i - 1) % pool.length];
        const lrng = seededRng(sd * 31 + 1000 * (t + 1) + i);
        const p = TYPES[kind]({ i, t, s, w, w2, rng: lrng });
        const hd = harden(p, hardenLevelFor(tier, i), lrng);
        levels[tier].push({
          id: `${tier}_${i}`,
          tier,
          index: i,
          kind,
          title: `Enigma #${String(i).padStart(2, "0")} — ${p.name}`,
          desc: p.desc,
          format: p.format,
          files: p.files,
          envVars: p.env,
          net: p.net || null,
          answer: p.ans,
          hints: p.hints,
          harden: hd.h,
          hiddenPath: hd.prefix,
          steps: p.steps + HARDEN_STEPS[hd.h]
        });
      }
    });
    return levels;
  }

  root.CZLevels = {
    TIERS, WORDS, TYPES, TIER_POOLS, buildLevels,
    caesarStr, rot13Str, revStr, hexStr, b64Str, morseEncode, morseDecode, xorList
  };
})(typeof window !== "undefined" ? window : globalThis);
