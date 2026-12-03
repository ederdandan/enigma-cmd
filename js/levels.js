/* CMD-ZERO — geração dos enigmas.
 * 120 fases (30 por nível), 33 tipos de enigma, nenhum tipo repetido entre níveis.
 * As palavras, os números e a ordem dos tipos dependem de uma semente por jogador,
 * então dois jogadores recebem respostas diferentes.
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
  // hints: [onde olhar, como fazer, valor da parte difícil] — a dica 3 NÃO entrega a resposta montada.
  const TYPES = {
    // ================= FÁCIL =================
    envSum({ i, t, s, w }) {
      const a = 12 + ((i * 5 + t * 9 + s) % 80), b = 15 + ((i * 9 + t * 7 + s * 3) % 70);
      return {
        name: "Variáveis e Prefixo", format: "PALAVRA-NUMERO",
        desc: "Leia nota.txt e veja as variáveis de ambiente. Some VALOR_1 + VALOR_2 e junte com o prefixo.",
        files: { "nota.txt": `PREFIXO=${w}\nSome os valores do ambiente (VALOR_1 + VALOR_2).\nResposta: PREFIXO-SOMA` },
        env: { VALOR_1: String(a), VALOR_2: String(b) },
        hints: ["Duas fontes: o arquivo nota.txt e as variáveis de ambiente.", `Leia nota.txt (${READ}) e veja as variáveis (${ENV}).`, `VALOR_1 + VALOR_2 = ${a + b}.`],
        ans: `${w}-${a + b}`
      };
    },
    hiddenProd({ i, t, s }) {
      const A = i + 1 + (s % 5), B = 3 + (s % 4); // B fixo no nível: A x B nunca repete
      return {
        name: "Arquivo Oculto", format: "CHAVE-NUMERO",
        desc: "Existe um arquivo oculto aqui. Liste incluindo ocultos, leia-o e faça a conta.",
        files: { "leiame.txt": "Nada aqui... ou sera que tem algo escondido?", ".segredo.txt": `Fator A = ${A}\nFator B = ${B}\nResposta: CHAVE-(A x B)` },
        env: { STATUS: "ATIVO" },
        hints: ["Nem todo arquivo aparece numa listagem comum.", `Liste com ${LIST_HIDDEN} e leia .segredo.txt.`, `${A} x ${B} = ${A * B}.`],
        ans: `CHAVE-${A * B}`
      };
    },
    grepLog({ i, s, w, rng }) {
      const n = i * 10 + s;
      const lines = noiseLines(rng, 9);
      lines.splice(3 + (i % 5), 0, `[12:00] DADO palavra=${w} numero=${n}`);
      return {
        name: "Busca em Log", format: "PALAVRA_NUMERO (com _)",
        desc: "Dentro de registro.log existe uma linha com DADO. Encontre-a e monte PALAVRA_NUMERO.",
        files: { "registro.log": lines.join("\n") },
        env: { ARQUIVO: "registro.log" },
        hints: ["O log é grande; procure só a linha que contém DADO.", `Use: ${SEARCH} DADO registro.log`, `Palavra ${w}, número ${n}.`],
        ans: `${w}_${n}`
      };
    },
    rev({ w }) {
      return {
        name: "Texto Invertido", format: "REV-PALAVRA",
        desc: "Leia inverso.txt. A palavra está de trás para frente: desvire-a.",
        files: { "inverso.txt": `Texto ao contrario: ${revStr(w)}` },
        env: { ORDEM: "REVERSA" },
        hints: ["Leia inverso.txt com atenção à ordem das letras.", `Use o comando rev: rev ${revStr(w)}`, `A palavra é ${w}.`],
        ans: `REV-${w}`
      };
    },
    seqAdd({ i, t, s }) {
      const step = 4 + t * 2 + (i % 3), n1 = 20 + i + s;
      return {
        name: "Sequência Numérica", format: "SEQ-NUMERO",
        desc: "Leia serie.txt e descubra o próximo número da sequência.",
        files: { "serie.txt": `Sequencia: ${n1}, ${n1 + step}, ${n1 + 2 * step}, ?` },
        env: { TIPO: "PROGRESSAO" },
        hints: ["Compare cada número com o anterior.", "A diferença entre vizinhos é sempre a mesma.", `Cada passo soma ${step}.`],
        ans: `SEQ-${n1 + 3 * step}`
      };
    },
    twoParts({ w, w2 }) {
      return {
        name: "Duas Partes", format: "PALAVRA1-PALAVRA2",
        desc: "Leia parte1.txt. A segunda metade está num arquivo oculto. Una as duas com hífen.",
        files: { "parte1.txt": `Metade 1: ${w}`, ".parte2.txt": `Metade 2: ${w2}` },
        env: { UNIAO: "HIFEN" },
        hints: ["A segunda metade não aparece numa listagem comum.", `Liste com ${LIST_HIDDEN} e leia .parte2.txt.`, `As metades são ${w} e ${w2}.`],
        ans: `${w}-${w2}`
      };
    },
    rot13({ w }) {
      return {
        name: "Código ROT13", format: "DEC-PALAVRA",
        desc: "Leia cifra.txt e decodifique o texto com o comando rot13.",
        files: { "cifra.txt": `Codificado: ${rot13Str(w)}` },
        env: { METODO: "ROT13" },
        hints: ["ROT13 troca cada letra pela que está 13 posições depois.", `Rode: rot13 ${rot13Str(w)}`, `O texto é ${w}.`],
        ans: `DEC-${w}`
      };
    },
    pastas({ w }) {
      return {
        name: "Pastas", format: "PASTA-PALAVRA",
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
    envDiff({ i, s, w }) {
      const a = 50 + i * 3 + s, b = 20 + ((i * 7) % 30), c = 5 + (i % 11), v = a + b - c;
      return {
        name: "Conta no Ambiente", format: "CONTA-PALAVRA-NUMERO",
        desc: "As variáveis guardam três valores e a palavra-base. Leia formula.txt e calcule.",
        files: { "formula.txt": "NUMERO = A + B - C\nResposta: CONTA-BASE-NUMERO" },
        env: { A: String(a), B: String(b), C: String(c), BASE: w },
        hints: ["A fórmula está em formula.txt; os valores estão no ambiente.", `Use ${ENV}. O comando calc ajuda: calc ${a}+${b}-${c}`, `${a} + ${b} - ${c} = ${v}.`],
        ans: `CONTA-${w}-${v}`
      };
    },
    grepCount({ i, t, s, rng }) {
      const errs = 3 + Math.floor(i / 3) + t + (s % 3), total = errs + 8 + (i % 5);
      const lines = shuffle([
        ...Array.from({ length: errs }, (_, k) => `ERRO falha no modulo ${k + 1}`),
        ...Array.from({ length: total - errs }, () => `OK ${pick(NOISE, rng)}`)
      ], rng).map((l, k) => `${String(k + 1).padStart(2, "0")} ${l}`);
      return {
        name: "Contagem de Erros", format: "ERROS-NUMERO",
        desc: "Conte quantas linhas de eventos.log contêm ERRO.",
        files: { "eventos.log": lines.join("\n") },
        env: { ALVO: "ERRO" },
        hints: ["Não leia tudo: filtre só as linhas com ERRO.", "grep -c ERRO eventos.log (ou find /c ERRO eventos.log) já conta.", `São ${errs} linhas.`],
        ans: `ERROS-${errs}`
      };
    },
    acrostic({ w }) {
      return {
        name: "Acróstico", format: "ACR-PALAVRA",
        desc: "Leia poema.txt. A primeira letra de cada linha, de cima para baixo, forma uma palavra.",
        files: { "poema.txt": w.split("").map((c) => ACROSTIC_LINES[c]).join("\n") },
        env: { LEITURA: "PRIMEIRAS_LETRAS" },
        hints: ["O texto do poema não importa, só o começo das linhas.", "Junte a primeira letra de cada linha, de cima para baixo.", `As letras formam ${w}.`],
        ans: `ACR-${w}`
      };
    },
    binary({ i, t, s }) {
      const n = 40 + i * 7 + t * 13 + s;
      return {
        name: "Número Binário", format: "BIN-NUMERO",
        desc: "binario.txt traz um número em base 2. Converta para decimal.",
        files: { "binario.txt": `Valor: ${n.toString(2)}` },
        env: { BASE: "2" },
        hints: ["Só zeros e uns: é base 2.", `Use: calc 0b${n.toString(2)}`, `O valor decimal é ${n}.`],
        ans: `BIN-${n}`
      };
    },
    rot13Hidden({ w }) {
      return {
        name: "Cifra Escondida", format: "R13-PALAVRA",
        desc: "A cifra ROT13 está num arquivo oculto. Encontre, leia e decodifique.",
        files: { "aviso.txt": "A mensagem foi escondida. Procure arquivos ocultos.", ".msg.txt": `ROT13: ${rot13Str(w)}` },
        env: { METODO: "ROT13" },
        hints: ["A mensagem está num arquivo que começa com ponto.", `Liste com ${LIST_HIDDEN}, leia .msg.txt e use rot13.`, `O texto é ${w}.`],
        ans: `R13-${w}`
      };
    },
    seqSquare({ i, s }) {
      const b = 3 + i + (s % 7), sq = [b, b + 1, b + 2, b + 3].map((x) => x * x);
      return {
        name: "Quadrados", format: "QUAD-NUMERO",
        desc: "Leia quadrados.txt e descubra o próximo número.",
        files: { "quadrados.txt": `Sequencia: ${sq.join(", ")}, ?` },
        env: { TIPO: "QUADRADOS" },
        hints: ["Cada número é algo vezes ele mesmo.", `São ${b}², ${b + 1}², ${b + 2}², ${b + 3}²...`, `O próximo é ${b + 4}² = ${(b + 4) * (b + 4)}.`],
        ans: `QUAD-${(b + 4) * (b + 4)}`
      };
    },
    twoPartsRev({ w, w2 }) {
      return {
        name: "Metades Trocadas", format: "TROCA-PALAVRA1-PALAVRA2",
        desc: "parte1.txt está normal. A metade oculta foi gravada de trás para frente. Desvire e una tudo com hífen.",
        files: { "parte1.txt": `Metade 1: ${w}\nResposta: TROCA-METADE1-METADE2`, ".parte2.txt": `Metade 2 (invertida): ${revStr(w2)}` },
        env: { UNIAO: "HIFEN" },
        hints: ["Uma metade está oculta e invertida.", `Liste com ${LIST_HIDDEN}; depois rev ${revStr(w2)}.`, `As metades são ${w} e ${w2}.`],
        ans: `TROCA-${w}-${w2}`
      };
    },
    morse({ w }) {
      const code = morseEncode(w);
      return {
        name: "Código Morse", format: "MORSE-PALAVRA",
        desc: "Um rádio captou sinais em radio.txt. Traduza os pontos e traços.",
        files: { "radio.txt": `Sinal: ${code}` },
        env: { FREQUENCIA: "7.040MHz" },
        hints: ["Pontos e traços: é código Morse.", `Use: morse ${code}`, `A palavra é ${w}.`],
        ans: `MORSE-${w}`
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
        name: "Horário Suspeito", format: "HORA-PALAVRA",
        desc: "Alguém acessou o sistema no horário suspeito indicado no ambiente. Descubra quem foi em acesso.log.",
        files: { "acesso.log": lines.join("\n") },
        env: { HORA_SUSPEITA: target },
        hints: ["O horário está nas variáveis de ambiente.", `Veja o horário com ${ENV} e busque: ${SEARCH} ${target} acesso.log`, `O usuário é ${w}.`],
        ans: `HORA-${w}`
      };
    },

    // ================= DIFÍCIL =================
    caesar({ i, t, s, w }) {
      const k = 3 + ((i + t + s) % 9);
      return {
        name: "Cifra de César", format: "CES-PALAVRA",
        desc: "cesar.txt foi cifrado deslocando cada letra. O deslocamento está no ambiente. Desfaça.",
        files: { "cesar.txt": `Cifrado: ${caesarStr(w, k)}` },
        env: { DESLOCAMENTO: String(k) },
        hints: ["Cada letra andou o mesmo número de casas no alfabeto.", `Volte ${k} casas: caesar -${k} ${caesarStr(w, k)}`, `O texto é ${w}.`],
        ans: `CES-${w}`
      };
    },
    base64({ w }) {
      return {
        name: "Base64", format: "B64-PALAVRA",
        desc: "dados.b64 está codificado em Base64. Decodifique.",
        files: { "dados.b64": b64Str(w) },
        env: { CODIFICACAO: "BASE64" },
        hints: ["Base64 usa letras, números, + e /; às vezes termina com =.", "Rode: base64 -d dados.b64", `O texto é ${w}.`],
        ans: `B64-${w}`
      };
    },
    seqMul({ i, t, s }) {
      const a = 2 + Math.floor(i / 8) + (s % 3), r = 2 + ((i + t) % 3);
      return {
        name: "Sequência Geométrica", format: "GEO-NUMERO",
        desc: "Leia geo.txt. Cada número é o anterior multiplicado por um fator fixo.",
        files: { "geo.txt": `Sequencia: ${a}, ${a * r}, ${a * r * r}, ?` },
        env: { TIPO: "MULTIPLICACAO" },
        hints: ["Não é soma: é multiplicação.", "Divida um número pelo anterior para achar o fator.", `O fator é ${r}; o próximo é ${a * r * r * r}.`],
        ans: `GEO-${a * r * r * r}`
      };
    },
    hexWord({ w }) {
      return {
        name: "Bytes Hexadecimais", format: "HEX-PALAVRA",
        desc: "hex.txt traz bytes em hexadecimal (ASCII). Converta para texto.",
        files: { "hex.txt": hexStr(w) },
        env: { FORMATO: "ASCII_HEX" },
        hints: ["Cada par de símbolos (00-FF) é uma letra.", "Rode: unhex hex.txt", `O texto é ${w}.`],
        ans: `HEX-${w}`
      };
    },
    chain({ i, t, s, w }) {
      const fname = `.cofre${String(i).padStart(2, "0")}.txt`, num = 100 + i * 7 + t * 3 + s;
      return {
        name: "Trilha de Pistas", format: "TRILHA-PALAVRA-NUMERO",
        desc: "Siga as pistas: o ambiente aponta um arquivo oculto, que leva à palavra cifrada.",
        files: { "inicio.txt": "Comece pelas variaveis de ambiente.", [fname]: `Palavra (ROT13): ${rot13Str(w)}\nNumero: valor da variavel CODIGO\nResposta: TRILHA-PALAVRA-NUMERO` },
        env: { ALVO: fname, CODIGO: String(num) },
        hints: ["Comece pelas variáveis de ambiente.", `Leia ${fname} e use rot13 na palavra.`, `Palavra ${w}, número ${num}.`],
        ans: `TRILHA-${w}-${num}`
      };
    },
    acrosticRev({ w }) {
      return {
        name: "Acróstico Reverso", format: "INV-PALAVRA",
        desc: "Leia poema.txt. As primeiras letras formam a palavra, mas lidas de BAIXO para CIMA.",
        files: { "poema.txt": w.split("").reverse().map((c) => ACROSTIC_LINES[c]).join("\n") },
        env: { LEITURA: "DE_BAIXO_PARA_CIMA" },
        hints: ["Só o começo de cada linha importa.", "Pegue a primeira letra de cada linha começando pela última.", `A palavra é ${w}.`],
        ans: `INV-${w}`
      };
    },
    binSum({ i, t, s }) {
      const a = 20 + i * 3 + t + s, b = 35 + ((i * 11) % 40);
      return {
        name: "Soma Binária", format: "SOMA-NUMERO (decimal)",
        desc: "bits.txt traz dois números binários. Some-os e responda em decimal.",
        files: { "bits.txt": `X = ${a.toString(2)}\nY = ${b.toString(2)}` },
        env: { BASE: "2" },
        hints: ["Converta os dois para decimal antes de somar.", `Use: calc 0b${a.toString(2)} + 0b${b.toString(2)}`, `${a} + ${b} = ${a + b}.`],
        ans: `SOMA-${a + b}`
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
        name: "Permissões", format: "EXEC-PALAVRA",
        desc: "Há quatro scripts, mas só um pode ser executado. Descubra qual pelas permissões e leia-o.",
        files,
        env: { USUARIO: "root" },
        hints: ["Listagem detalhada mostra permissões (r = ler, w = escrever, x = executar).", "Use ls -l (Linux/macOS) ou dir /q (Windows) e procure o x em rwx.", `O script executável contém ${w}.`],
        ans: `EXEC-${w}`
      };
    },

    // ================= MAGO =================
    b64rot({ w }) {
      const enc = b64Str(rot13Str(w));
      return {
        name: "Dupla Camada", format: "DUPLA-PALAVRA",
        desc: "cofre.dat foi codificado duas vezes: os métodos estão no ambiente, na ordem em que foram aplicados.",
        files: { "cofre.dat": enc },
        env: { CAMADA_1: "ROT13", CAMADA_2: "BASE64" },
        hints: ["Desfaça da última camada para a primeira.", "base64 -d cofre.dat e depois rot13 no resultado.", `Resultado final: ${w}.`],
        ans: `DUPLA-${w}`
      };
    },
    fib({ i, s }) {
      const x = 2 + Math.floor(i / 8) + (s % 4), y = x + 3 + (i % 6);
      const q = [x, y, x + y, x + 2 * y, 2 * x + 3 * y];
      return {
        name: "Sequência Somada", format: "FIB-NUMERO",
        desc: "Leia fib.txt e descubra a regra que gera cada número a partir dos anteriores.",
        files: { "fib.txt": `Sequencia: ${q.join(", ")}, ?` },
        env: { TIPO: "RECORRENCIA" },
        hints: ["Olhe para os dois números anteriores ao mesmo tempo.", "Cada número é a soma dos dois anteriores.", `${q[3]} + ${q[4]} = ${q[3] + q[4]}.`],
        ans: `FIB-${q[3] + q[4]}`
      };
    },
    caesarHidden({ i, t, s, w }) {
      const k = 4 + ((i * 2 + t + s) % 17);
      return {
        name: "César Oculto", format: "MSG-PALAVRA",
        desc: "msg.txt está cifrada com César. O deslocamento NÃO está no ambiente: procure em arquivos ocultos.",
        files: { "msg.txt": `Cifrado: ${caesarStr(w, k)}`, ".chave.txt": `Deslocamento usado: ${k}` },
        env: { DICA: "PROCURE_OCULTOS" },
        hints: ["O deslocamento está num arquivo oculto.", `Leia .chave.txt e desfaça com caesar -N <texto>.`, `Deslocamento ${k}; texto ${w}.`],
        ans: `MSG-${w}`
      };
    },
    hexNum({ i, t, s, w, rng }) {
      const v = 30 + ((i * 13 + t * 5 + s) % 220);
      const lines = noiseLines(rng, 14);
      lines.splice(4 + (i % 8), 0, `[13:37] CHK ref=${revStr(w)} valor=0x${v.toString(16).toUpperCase()}`);
      return {
        name: "Checkpoint", format: "CHK-PALAVRA-NUMERO (decimal)",
        desc: "Há uma linha CHK em sistema.log. A referência está invertida e o valor em hexadecimal.",
        files: { "sistema.log": lines.join("\n") },
        env: { MARCA: "CHK" },
        hints: ["Filtre o log pela marca CHK.", "Use rev na referência e calc no valor 0x...", `Palavra ${w}, valor ${v}.`],
        ans: `CHK-${w}-${v}`
      };
    },
    chain3({ i, w, w2 }) {
      const f1 = `.pista${String(i).padStart(2, "0")}.txt`, f2 = `.final${String(i).padStart(2, "0")}.txt`;
      return {
        name: "Labirinto de Arquivos", format: "LAB-PALAVRA1-PALAVRA2",
        desc: "Uma variável aponta a primeira pista. Cada pista indica o próximo arquivo. Junte as duas palavras.",
        files: {
          "entrada.txt": "O caminho comeca no ambiente.\nResposta: LAB-PALAVRA1-PALAVRA2",
          [f1]: `Palavra 1 (hex): ${hexStr(w)}\nProximo arquivo: ${f2}`,
          [f2]: `Palavra 2 (base64): ${b64Str(w2)}`
        },
        env: { INICIO: f1 },
        hints: ["A variável INICIO diz onde começar.", "Decodifique a palavra 1 com unhex e a palavra 2 com base64 -d.", `Palavras ${w} e ${w2}.`],
        ans: `LAB-${w}-${w2}`
      };
    },
    revRot({ w }) {
      const enc = rot13Str(revStr(w));
      return {
        name: "Nexo Duplo", format: "NEXO-PALAVRA",
        desc: "nexo.txt foi invertido e depois cifrado com ROT13. Desfaça as duas etapas.",
        files: { "nexo.txt": enc },
        env: { ETAPAS: "REV_DEPOIS_ROT13" },
        hints: ["Desfaça na ordem contrária: primeiro o ROT13.", `rot13 ${enc}, depois rev no resultado.`, `A palavra é ${w}.`],
        ans: `NEXO-${w}`
      };
    },
    xor({ i, s, w }) {
      const k = 5 + ((i + s) % 40);
      const nums = xorList(w, k);
      return {
        name: "Chave XOR", format: "XOR-PALAVRA",
        desc: "bytes.txt guarda letras embaralhadas com XOR. A chave numérica está no ambiente.",
        files: { "bytes.txt": nums },
        env: { CHAVE_XOR: String(k) },
        hints: ["XOR com a mesma chave desfaz o embaralhamento.", `Use: xor ${k} <numeros>  (ou xor ${k} bytes.txt)`, `A palavra é ${w}.`],
        ans: `XOR-${w}`
      };
    },
    deepdir({ w }) {
      return {
        name: "Raiz Oculta", format: "RAIZ-PALAVRA",
        desc: "Um sinal foi enterrado em pastas ocultas, uma dentro da outra. Desça até o fim e traduza.",
        files: {
          "mapa.txt": "O caminho esta escondido. Pastas tambem podem ser ocultas.",
          ".sistema/leiame.txt": "Mais fundo.",
          ".sistema/.nucleo/.cofre/sinal.txt": `Morse: ${morseEncode(w)}`
        },
        env: { PROFUNDIDADE: "3" },
        hints: ["Pastas que começam com ponto só aparecem com ls -a / dir /a.", "cd .sistema, ls -a, cd .nucleo, ls -a, cd .cofre e leia sinal.txt; depois use morse.", `A palavra é ${w}.`],
        ans: `RAIZ-${w}`
      };
    }
  };

  const TIER_POOLS = {
    facil: ["envSum", "hiddenProd", "grepLog", "rev", "seqAdd", "twoParts", "rot13", "pastas"],
    medio: ["envDiff", "grepCount", "acrostic", "binary", "rot13Hidden", "seqSquare", "twoPartsRev", "morse", "timestamp"],
    dificil: ["caesar", "base64", "seqMul", "hexWord", "chain", "acrosticRev", "binSum", "permissoes"],
    mago: ["b64rot", "fib", "caesarHidden", "hexNum", "chain3", "revRot", "xor", "deepdir"]
  };

  function buildLevels(seed) {
    const sd = (seed >>> 0) || 1;
    const s = sd % 50;
    const levels = {};
    TIERS.forEach((tier, t) => {
      const rng = seededRng(sd * 7 + t * 104729);
      const perm = shuffle(WORDS.map((_, k) => k), rng);
      // Fácil começa sempre por envSum: a fase 1 é o tutorial.
      const pool = tier === "facil"
        ? ["envSum", ...shuffle(TIER_POOLS.facil.slice(1), rng)]
        : shuffle(TIER_POOLS[tier].slice(), rng);
      levels[tier] = [];
      for (let i = 1; i <= 30; i++) {
        const w = WORDS[perm[i - 1]];
        const w2 = WORDS[perm[30 + i - 1]];
        const kind = pool[(i - 1) % pool.length];
        const p = TYPES[kind]({ i, t, s, w, w2, rng: seededRng(sd * 31 + 1000 * (t + 1) + i) });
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
          answer: p.ans,
          hints: p.hints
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
