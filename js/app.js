/* CMD-ZERO — interface, terminal e progresso. Depende de levels.js, story.js e audio.js. */
(function () {
  "use strict";

  const LV = window.CZLevels;
  const STORY = window.CZStory;
  const SFX = window.CZAudio;

  const STORAGE_KEY = "cmd_zero_multios_sim_v2";
  const LEVELS_VERSION = 6; // muda quando os enigmas mudam: zera progresso, mantém perfil
  const TIERS = LV.TIERS;
  const PER = LV.PER_TIER; // fases por nível
  const TIER_LABELS = { facil: "Fácil", medio: "Médio", dificil: "Difícil", mago: "Mago" };
  const AVATARS = ["[_]", "{#}", "</>", "[*]", "(o)", ">>"];
  const THEMES = ["phosphor", "dos07", "amber", "blue1f", "lightf0", "light71"];
  const THEME_NAMES = {
    phosphor: "Fósforo", dos07: "CMD Clássico", amber: "Âmbar", blue1f: "Azul", lightf0: "Claro Papel", light71: "Claro DOS"
  };
  const HINT_COSTS = [10, 20, 35];
  const REWARD = { base: 15, noHints: 10, noErrors: 5 };
  const START_COINS = 60;
  const MAX_CONSOLE_LINES = 400;
  const DEV_MODE = /[?&]dev(=1)?(&|$)/.test(location.search);
  const COARSE = window.matchMedia && matchMedia("(pointer: coarse)").matches;

  const INSTALLABLE_PKGS = {
    tree: "Mostra todas as pastas e arquivos em árvore (tree).",
    xxd: "Mostra um arquivo em hexadecimal (xxd <arquivo>).",
    nano: "Abre um arquivo para leitura (nano <arquivo>).",
    vim: "Abre um arquivo para leitura (vim <arquivo>)."
  };

  const HELP_STEPS = [
    {
      t: "Como Jogar — 1/4: O Objetivo",
      b: "Cada fase é um enigma escondido nos arquivos de um terminal. Leia a missão no topo, investigue e descubra a RESPOSTA. O formato aparece em amarelo (ex: PALAVRA-123). Não precisa saber programar: os botões acima da barra executam os comandos por você."
    },
    {
      t: "Como Jogar — 2/4: Comandos Básicos",
      b: "Listar: dir (Windows) ou ls. Ver ocultos: dir /a ou ls -a. Ler: type ou cat + arquivo. Variáveis: set ou env. Buscar: findstr ou grep. Pastas: cd <pasta> e cd .. para voltar. Digite help a qualquer momento. Tab completa nomes; as setas repetem comandos."
    },
    {
      t: "Como Jogar — 3/4: Ferramentas",
      b: "Cada fase ensina um comando novo. Digite help: o topo mostra o manual do que é novo NESTA FASE (como usar, sem entregar a resposta). man <comando> mostra o manual de um comando. Pipes encadeiam ferramentas: cat dados.b64 | base64 -d. Dica de celular: toque numa palavra do terminal para colocá-la na barra."
    },
    {
      t: "Como Jogar — 4/4: Estrelas e Moedas",
      b: "Acertou? +15 moedas, +10 se não usou dicas e +5 se não errou. Sem dicas e com no máximo 1 erro = 3 estrelas. Dicas custam 10, 20 e 35 moedas. Seu progresso fica no navegador: use Menu > Exportar para guardar uma cópia."
    }
  ];

  const ACHIEVEMENTS = [
    { id: "primeiro", name: "Primeiro Acesso", desc: "Resolva sua primeira fase." },
    { id: "tutorial", name: "Aprendiz", desc: "Conclua o tutorial." },
    { id: "semdica5", name: "Mente Afiada", desc: "5 fases seguidas sem dicas." },
    { id: "perfeito10", name: "Precisão", desc: "10 fases com 3 estrelas." },
    { id: "explorador", name: "Explorador", desc: "Ache um arquivo perdido em pastas.", kinds: ["treeFind", "findName"] },
    { id: "radio", name: "Radioamador", desc: "Traduza código Morse.", kinds: ["morse"] },
    { id: "imperador", name: "Imperador", desc: "Quebre uma cifra de César sem a chave.", kinds: ["caesarBrute"] },
    { id: "decodificador", name: "Decodificador", desc: "Desfaça várias camadas de codificação.", kinds: ["triple", "chain3"] },
    { id: "rede", name: "Administrador de Rede", desc: "Resolva um enigma de rede (ping, DNS, rota).", kinds: ["netPing", "netDns", "ttlOs", "traceroute"] },
    { id: "sysadmin", name: "Sysadmin", desc: "Encerre um processo descontrolado.", kinds: ["psKill", "psParent"] },
    { id: "hacker", name: "Acesso Remoto", desc: "Entre num servidor por SSH.", kinds: ["netSsh", "netPivot"] },
    { id: "analista", name: "Caçador de Logs", desc: "Encontre o atacante com pipes.", kinds: ["logTop"] },
    { id: "rico", name: "Cofre Cheio", desc: "Junte 300 moedas." },
    { id: "t_facil", name: "Estagiário", desc: "Conclua o nível Fácil." },
    { id: "t_medio", name: "Analista", desc: "Conclua o nível Médio." },
    { id: "t_dificil", name: "Criptógrafo", desc: "Conclua o nível Difícil." },
    { id: "t_mago", name: "Mago do Terminal", desc: "Conclua o nível Mago." },
    { id: "arquimago", name: "Arquimago", desc: "Conclua o Mago sem nenhuma dica." },
    { id: "lenda", name: "Lenda", desc: "Conclua todas as fases." }
  ];

  // ===================== Estado =====================
  function newSeed() {
    if (window.crypto && crypto.getRandomValues) return (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483646) + 1;
    return Math.floor(Math.random() * 2147483646) + 1;
  }

  function defaultState() {
    return {
      levelsVersion: LEVELS_VERSION,
      seed: newSeed(),
      name: "Operador",
      avatar: "[_]",
      photoData: "",
      osMode: "all",
      theme: "phosphor",
      fontScale: 1,
      sound: true,
      classic: false, // terminal clássico: digita direto no terminal e responde como se fosse comando
      coins: START_COINS,
      tier: "facil",
      currentByTier: { facil: 1, medio: 1, dificil: 1, mago: 1 },
      solved: {}, // id -> { stars, hints, wrong, at }
      unlockedHints: {},
      installedPkgs: [],
      history: [],
      achievements: {},
      storySeen: {},
      tutorialDone: false,
      stats: { noHintStreak: 0, bestNoHint: 0 }
    };
  }

  function sanitizeState(raw) {
    const d = defaultState();
    const s = Object.assign(d, raw || {});
    if (s.levelsVersion !== LEVELS_VERSION) {
      // Enigmas mudaram: mantém perfil e preferências, zera progresso.
      const keep = { name: s.name, avatar: s.avatar, photoData: s.photoData, osMode: s.osMode, theme: s.theme, installedPkgs: s.installedPkgs, classic: s.classic };
      Object.assign(s, defaultState(), keep);
    }
    if (!TIERS.includes(s.tier)) s.tier = "facil";
    if (!THEMES.includes(s.theme)) s.theme = "phosphor";
    if (!["all", "win", "linux", "mac", "other"].includes(s.osMode)) s.osMode = "all";
    s.currentByTier = Object.assign({ facil: 1, medio: 1, dificil: 1, mago: 1 }, s.currentByTier);
    TIERS.forEach((t) => { s.currentByTier[t] = Math.min(PER, Math.max(1, parseInt(s.currentByTier[t], 10) || 1)); });
    s.installedPkgs = Array.isArray(s.installedPkgs) ? [...new Set(s.installedPkgs.filter((p) => INSTALLABLE_PKGS[p]))] : [];
    s.history = Array.isArray(s.history) ? s.history.slice(-80) : [];
    s.fontScale = Math.min(1.4, Math.max(0.8, Number(s.fontScale) || 1));
    s.classic = !!s.classic;
    s.stats = Object.assign({ noHintStreak: 0, bestNoHint: 0 }, s.stats);
    s.seed = (s.seed >>> 0) || newSeed();
    s.levelsVersion = LEVELS_VERSION;
    return s;
  }

  let state = (function () {
    try {
      return sanitizeState(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
    } catch (e) {
      return defaultState();
    }
  })();

  let LEVELS = LV.buildLevels(state.seed);

  // Salvamento com atraso: vários comandos seguidos geram uma única escrita no localStorage.
  let saveTimer = null;
  let saveWarned = false;
  function saveState() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 300);
  }
  function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      if (!saveWarned) {
        saveWarned = true;
        showToast("Não foi possível salvar o progresso. Use Menu > Exportar.");
      }
    }
  }
  window.addEventListener("pagehide", flushSave);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flushSave(); });

  // Estado da fase atual (não salvo)
  const run = {
    cwd: "", localCwd: "", wrong: 0, levelId: "", histIndex: state.history.length, acItems: [], acActive: 0, lastInput: "cmd",
    session: null, // sessão ssh: { host, user }
    pending: null, // aguardando senha do ssh: { host, user, tries }
    fs: new Map(), // cópia dos arquivos de cada máquina nesta fase (tar -x, chmod e kill alteram a cópia)
    procs: new Map() // cópia da lista de processos de cada máquina
  };

  const $ = (id) => document.getElementById(id);
  const getLevel = () => LEVELS[state.tier][state.currentByTier[state.tier] - 1];
  const isWinStyle = () => state.osMode === "win";
  const solvedIn = (tier) => LEVELS[tier].filter((l) => state.solved[l.id]);
  const starStr = (n) => "★".repeat(n) + "☆".repeat(3 - n);

  function enterLevel() {
    const lvl = getLevel();
    if (run.levelId !== lvl.id) {
      run.levelId = lvl.id;
      run.cwd = "";
      run.localCwd = "";
      run.wrong = 0;
      run.session = null;
      run.pending = null;
      run.fs = new Map();
      run.procs = new Map();
      setPasswordMode(false);
    }
  }

  // ===================== Sistema de arquivos (local ou da sessão ssh) =====================
  // Uma entrada é texto, ou { content, mode, size, link, tar, zip }.
  // tar/zip são pacotes compactados: lidos direto, mostram bytes ilegíveis.
  const GZ_BYTES = "\u001f\u008b\u0008\u0000¤æµÿØÆð©þ¼×®¶Þ§¿";
  function entryContent(v) {
    if (!v || typeof v !== "object") return v;
    if (v.tar) return GZ_BYTES + GZ_BYTES.split("").reverse().join("");
    if (v.zip) return "PK\u0003\u0004" + GZ_BYTES;
    return v.content ?? "";
  }
  const isObj = (v) => v && typeof v === "object";
  const cloneFiles = (src) => Object.fromEntries(Object.entries(src || {}).map(([k, v]) => [k, isObj(v) ? { ...v } : v]));
  // Cada máquina (local ou servidor ssh) ganha uma cópia própria dos arquivos ao entrar na fase.
  function curFiles(lvl) {
    const owner = run.session ? run.session.host : lvl;
    if (!run.fs.has(owner)) run.fs.set(owner, cloneFiles(run.session ? run.session.host.ssh.files : lvl.files));
    return run.fs.get(owner);
  }
  function curProcs(lvl) {
    const owner = run.session ? run.session.host : lvl;
    const src = run.session ? run.session.host.ssh.procs : lvl.procs;
    if (!run.procs.has(owner)) run.procs.set(owner, (src || defaultProcs()).map((p) => ({ ...p })));
    return run.procs.get(owner);
  }
  const defaultProcs = () => [
    { pid: 1, ppid: 0, user: "root", cpu: 0.0, cmd: "/sbin/init" },
    { pid: 412, ppid: 1, user: "root", cpu: 0.1, cmd: "/usr/sbin/sshd" },
    { pid: 980, ppid: 1, user: "op", cpu: 0.0, cmd: "bash" }
  ];
  const curEnv = (lvl) => (run.session ? run.session.host.ssh.env : lvl.envVars);
  const fileKeys = (lvl) => Object.keys(curFiles(lvl));

  function resolvePath(rel) {
    // /home/<usuario>/ e ~/ apontam para a pasta inicial da fase
    const p = String(rel || "").replace(/\\/g, "/").replace(/^[a-z]:/i, "").replace(/^\/home\/[^/]+(\/|$)/, "~/");
    const absolute = p.startsWith("/") || p.startsWith("~");
    const segs = absolute ? [] : run.cwd.split("/").filter(Boolean);
    p.replace(/^~\/?/, "").split("/").forEach((x) => {
      if (!x || x === ".") return;
      if (x === "..") segs.pop();
      else segs.push(x);
    });
    return segs.join("/");
  }

  function findFile(lvl, rel) {
    const r = resolvePath(rel).toLowerCase();
    if (!r) return null;
    return fileKeys(lvl).find((k) => k.toLowerCase() === r) || null;
  }

  // Devolve o caminho da pasta com a grafia original, ou null se não existir.
  function findDir(lvl, rel) {
    const r = resolvePath(rel);
    if (!r) return "";
    const low = r.toLowerCase() + "/";
    const k = fileKeys(lvl).find((x) => x.toLowerCase().startsWith(low));
    return k ? k.slice(0, r.length) : null;
  }

  function dirEntries(lvl, dir) {
    const prefix = dir ? dir.toLowerCase() + "/" : "";
    const seen = new Map();
    fileKeys(lvl).forEach((k) => {
      if (!k.toLowerCase().startsWith(prefix)) return;
      const rest = k.slice(prefix.length);
      const name = rest.split("/")[0];
      const isDir = rest.includes("/");
      if (!seen.has(name)) seen.set(name, { name, dir: isDir, key: isDir ? null : k });
    });
    return [...seen.values()].sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
  }

  const visibleEntries = (lvl, dir, showHidden) => dirEntries(lvl, dir).filter((e) => showHidden || !e.name.startsWith("."));

  // Lê um arquivo; links são seguidos até o destino.
  function readFile(lvl, rel, depth) {
    const k = findFile(lvl, rel);
    if (!k) return null;
    const v = curFiles(lvl)[k];
    if (isObj(v) && v.link) return (depth || 0) > 5 ? null : readFile(lvl, "/" + v.link, (depth || 0) + 1);
    return entryContent(v);
  }
  const entryOf = (lvl, rel) => { const k = findFile(lvl, rel); return k ? curFiles(lvl)[k] : null; };
  const entrySize = (v) => (isObj(v) && v.size) || String(entryContent(v) || "").length;

  // Coringas: * e ? casam nomes da pasta indicada (ordem alfabética, como no shell).
  function expandGlob(lvl, arg) {
    const a = cleanArg(arg);
    if (!/[*?]/.test(a)) return [a];
    const slash = a.lastIndexOf("/");
    const dirPart = slash >= 0 ? a.slice(0, slash) : "";
    const pat = a.slice(slash + 1);
    const re = new RegExp("^" + pat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");
    const dir = findDir(lvl, dirPart || ".");
    if (dir === null) return [a];
    const hits = dirEntries(lvl, dir).filter((e) => re.test(e.name) && (pat.startsWith(".") || !e.name.startsWith(".")))
      .map((e) => (dirPart ? `${dirPart}/` : "") + e.name)
      .sort();
    return hits.length ? hits : [a];
  }
  const expandAll = (lvl, list) => list.flatMap((x) => expandGlob(lvl, x));

  // Entrada de um pipe (cmd1 | cmd2): o texto que o comando anterior produziu
  let io = null; // { stdin, capture, buf, failed }

  // Texto direto, conteúdo de arquivo, ou o que veio pelo pipe.
  // Remove rótulos como "Cifrado: " de arquivos de uma linha.
  function textOrFile(lvl, txt) {
    const t = String(txt || "").trim();
    if (!t && io && io.stdin !== null) return io.stdin;
    const c = readFile(lvl, t);
    if (c === null) return t;
    const m = c.match(/^[^:\n]{1,30}:\s*([^\n]+)$/);
    return m ? m[1] : c;
  }

  // ===================== Saída do terminal =====================
  function showToast(msg) {
    const el = $("stickerToast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 1900);
  }

  function appendLine(text, cls) {
    const scr = $("consoleScreen");
    const d = document.createElement("div");
    d.className = cls || "line-out";
    d.textContent = text;
    // Terminal clássico: o prompt mora no fim do terminal; a saída entra antes dele
    const form = cmdFormEl();
    if (form.parentElement === scr) scr.insertBefore(d, form);
    else scr.appendChild(d);
    while (scr.childElementCount > MAX_CONSOLE_LINES && scr.firstElementChild !== form) scr.firstElementChild.remove();
    // Rolagem agrupada: um layout por frame, não um por linha
    if (!appendLine._raf) {
      appendLine._raf = requestAnimationFrame(() => {
        appendLine._raf = 0;
        scr.scrollTop = scr.scrollHeight;
      });
    }
  }

  // O formulário de comando sai da página quando o terminal clássico limpa a tela: guardamos a referência.
  let CMD_FORM = null;
  const cmdFormEl = () => CMD_FORM || (CMD_FORM = $("cmdForm"));

  function clearScreen() {
    const form = cmdFormEl();
    const hadFocus = document.activeElement === $("cmdInput");
    $("consoleScreen").replaceChildren();
    applyClassic();
    if (hadFocus && state.classic) form.querySelector("input").focus({ preventScroll: true });
  }

  // Terminal clássico: move a linha de comando para dentro do terminal (e de volta)
  function applyClassic() {
    const on = !!state.classic;
    document.body.classList.toggle("classic", on);
    const form = cmdFormEl();
    const scr = $("consoleScreen");
    if (on && form.parentElement !== scr) scr.appendChild(form);
    else if (!on && form.parentElement === scr) $("hashForm").before(form);
    if (on) {
      $("acBox").classList.remove("open");
      scr.scrollTop = scr.scrollHeight;
    }
  }

  // Terminal clássico: "PALAVRA-123" (palavras com - ou _, e não é comando) é uma tentativa de resposta
  const looksLikeAnswer = (line) => /^[A-Za-z0-9]+([-_][A-Za-z0-9.]+)+$/.test(line) && !getAllowedCommands().includes(line.toLowerCase());

  function getPromptLabel() {
    const cwd = run.cwd;
    if (run.session) {
      const h = run.session.host.names[0].split(".")[0];
      return `${run.session.user}@${h}:~${cwd ? "/" + cwd : ""}$`;
    }
    const n = String(getLevel().index).padStart(2, "0");
    switch (state.osMode) {
      case "win": return `C:\\${state.tier.toUpperCase()}\\N${n}${cwd ? "\\" + cwd.replace(/\//g, "\\") : ""}>`;
      case "linux": return `op@linux:~/n${n}${cwd ? "/" + cwd : ""}$`;
      case "mac": return `op@mac ${cwd ? cwd.split("/").pop() : "n" + n} %`;
      case "other": return `root@bsd:/n${n}${cwd ? "/" + cwd : ""}#`;
      default: return `[${state.tier.toUpperCase()}:N${n}${cwd ? " /" + cwd : ""}] $`;
    }
  }

  const NET_CMDS = ["ping", "nslookup", "host", "dig", "arp", "nmap", "nc", "telnet", "curl", "wget", "ssh", "exit", "logout", "hostname", "traceroute", "tracert", "netstat", "ss"];
  // Ferramentas simuladas que valem em qualquer modo (o jogo ensina as duas famílias)
  const SYS_CMDS = ["head", "tail", "wc", "uniq", "cut", "tr", "sed", "awk", "diff", "fc", "readlink", "tar", "unzip", "ps", "tasklist", "kill", "taskkill", "chmod", "file", "strings", "md5sum", "certutil", "du", "which", "where", "crontab", "date"];

  function getAllowedCommands() {
    const base = ["help", "man", "clear", "cls", "cd", "echo", "rot13", "rev", "caesar", "base64", "b64", "unhex", "morse", "xor", "calc", "sort", "pkg", "apt", "brew", "winget", "install", "os", "fullscreen", "imersivo", ...NET_CMDS, ...SYS_CMDS];
    const win = ["dir", "type", "set", "findstr", "find", "ipconfig"];
    const unix = ["ls", "cat", "env", "grep", "find", "pwd", "ifconfig", "ip"];
    const extra = { all: ["open", "uname", "id", "whoami"], win: ["whoami"], linux: ["whoami"], mac: ["open", "whoami"], other: ["uname", "id", "whoami"] };
    let list = [...base];
    // Dentro de uma sessão ssh o servidor é Linux: comandos Unix sempre valem
    if (state.osMode === "all" || run.session) list.push(...win, ...unix);
    else if (state.osMode === "win") list.push(...win);
    else list.push(...unix);
    list.push(...extra[state.osMode], ...state.installedPkgs);
    return [...new Set(list)];
  }

  // ===================== Interface =====================
  let nodeSelectSig = "";
  let chipsSig = "";

  function renderUI() {
    enterLevel();
    const lvl = getLevel();
    document.documentElement.setAttribute("data-theme", state.theme);
    applyClassic();
    document.documentElement.style.setProperty("--fs", String(state.fontScale));
    SFX.setEnabled(state.sound);

    $("opName").textContent = `${state.avatar} ${state.name}`;
    const opPhoto = $("opPhoto");
    if (state.photoData) {
      opPhoto.src = state.photoData;
      opPhoto.style.display = "inline-block";
    } else {
      opPhoto.style.display = "none";
    }

    const done = solvedIn(state.tier);
    const stars = done.reduce((a, l) => a + state.solved[l.id].stars, 0);
    $("progressFill").style.width = `${(done.length / PER) * 100}%`;
    $("progressText").textContent = `${done.length}/${PER}`;
    $("starText").textContent = `★${stars}`;
    $("coinCount").textContent = String(state.coins);
    $("promptPrefix").textContent = getPromptLabel();
    $("tierSelect").value = state.tier;
    [...$("tierSelect").options].forEach((o) => {
      o.textContent = `${TIER_LABELS[o.value]} ${solvedIn(o.value).length}/${PER}`;
    });

    // A lista de fases só é refeita quando algo muda (evita recriar as <option> a cada comando)
    const sig = state.tier + "|" + lvl.index + "|" + done.map((l) => l.id + state.solved[l.id].stars).join(",");
    if (sig !== nodeSelectSig) {
      nodeSelectSig = sig;
      const nodeSel = $("nodeSelect");
      const maxUnlocked = Math.min(PER, Math.max(1, state.currentByTier[state.tier], ...done.map((l) => l.index + 1)));
      const frag = document.createDocumentFragment();
      for (let n = 1; n <= PER; n++) {
        const opt = document.createElement("option");
        const rec = state.solved[`${state.tier}_${n}`];
        opt.value = String(n);
        opt.disabled = n > maxUnlocked;
        opt.textContent = `Fase ${String(n).padStart(2, "0")} ${rec ? starStr(rec.stars) : n > maxUnlocked ? "🔒" : ""}`;
        if (n === lvl.index) opt.selected = true;
        frag.appendChild(opt);
      }
      nodeSel.replaceChildren(frag);
    }

    const hCount = (state.unlockedHints[lvl.id] || []).length;
    $("btnHints").textContent = hCount ? `Dicas ${hCount}/3` : "Dicas";
    const rec = state.solved[lvl.id];
    $("missionTitle").textContent = `${TIER_LABELS[state.tier]} — ${lvl.title}${rec ? "  " + starStr(rec.stars) : ""}`;
    $("missionDesc").textContent = lvl.desc;
    $("missionFormat").textContent = `Formato da resposta: ${lvl.format}`;
    renderQuickChips();
    renderCoach();
  }

  function cmdNames() {
    return isWinStyle() && !run.session
      ? { ls: "dir", la: "dir /a", env: "set", read: "type", clear: "cls" }
      : { ls: "ls", la: "ls -a", env: "env", read: "cat", clear: "clear" };
  }

  function renderQuickChips() {
    const lvl = getLevel();
    const c = cmdNames();
    const fileChips = visibleEntries(lvl, run.cwd, false).filter((e) => !e.dir).map((e) => `${c.read} ${e.name}`);
    const dirChips = visibleEntries(lvl, run.cwd, false).filter((e) => e.dir).map((e) => `cd ${e.name}`);
    if (run.cwd) dirChips.unshift("cd ..");
    const pkgChips = state.installedPkgs.includes("tree") ? ["tree"] : [];
    const netChips = run.session ? ["exit"] : [];
    const chips = [c.ls, c.la, c.env, ...dirChips, ...fileChips, ...pkgChips, ...netChips, "help", c.clear];
    const pulse = tutorialActive() ? TUTORIAL[state.tutorialStep || 0].chip() : "";
    const sig = chips.join("|") + "#" + pulse;
    if (sig === chipsSig) return;
    chipsSig = sig;

    const frag = document.createDocumentFragment();
    const tab = document.createElement("button");
    tab.className = "chip";
    tab.type = "button";
    tab.dataset.insert = "TAB";
    tab.textContent = "TAB";
    tab.title = "Completar o que você digitou";
    frag.appendChild(tab);
    chips.forEach((cmd) => {
      const b = document.createElement("button");
      b.className = "chip" + (cmd === pulse ? " pulse" : "");
      b.type = "button";
      b.dataset.cmd = cmd;
      b.textContent = cmd;
      frag.appendChild(b);
    });
    $("quickCmds").replaceChildren(frag);
    const p = $("quickCmds").querySelector(".pulse");
    if (p) p.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function renderBoot() {
    enterLevel();
    // Toda (re)entrada na fase começa com a máquina limpa: arquivos extraídos, processos e ssh voltam ao início.
    run.fs = new Map();
    run.procs = new Map();
    run.session = null;
    run.pending = null;
    run.cwd = "";
    setPasswordMode(false);
    $("promptPrefix").textContent = getPromptLabel();
    const lvl = getLevel();
    clearScreen();
    const st = STORY[state.tier];
    if (lvl.index === 1 && !state.storySeen[state.tier]) {
      state.storySeen[state.tier] = true;
      saveState();
      appendLine(`${st.chapter}\n${st.intro}`, "line-story");
    }
    appendLine(`${st.chapter} | Fase ${String(lvl.index).padStart(2, "0")}/${PER}`, "line-dim");
    const rec = state.solved[lvl.id];
    if (rec) appendLine(`Fase já resolvida (${starStr(rec.stars)}). Pode jogar de novo, mas sem moedas.`, "line-dim");
    if (!tutorialActive()) {
      const c = cmdNames();
      appendLine(`Comece com '${c.ls}' para listar e '${c.read} <arquivo>' para ler. Toque numa palavra do terminal para usá-la.`, "line-dim");
      const novo = phaseManual(lvl).map((t) => t.split(":")[0]);
      if (novo.length) appendLine(`Novo nesta fase: ${novo.join(", ")}. Digite help para ver como usar.`, "line-warn");
      if (state.classic) appendLine(`Para responder, digite a resposta aqui mesmo, como um comando (formato: ${lvl.format}).`, "line-dim");
    }
    focusCmd();
  }

  // Cursor na barra de comandos ao começar/reiniciar uma fase.
  // Em tela de toque não foca: o teclado virtual cobriria o texto da fase.
  function focusCmd() {
    if (COARSE || document.querySelector(".modal-backdrop.open")) return;
    const inp = $("cmdInput");
    if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 0);
  }

  // ===================== Tutorial (fase 1 do Fácil) =====================
  const TUTORIAL = [
    {
      text: () => `Isto é um terminal. Toque no botão piscando '${cmdNames().ls}' (ou digite e aperte Enter) para listar os arquivos.`,
      chip: () => cmdNames().ls,
      match: (c) => /^(ls|dir)(\s|$)/i.test(c)
    },
    {
      text: () => `Apareceu nota.txt. Toque em '${cmdNames().read} nota.txt' para ler o arquivo.`,
      chip: () => `${cmdNames().read} nota.txt`,
      match: (c) => /^(cat|type|nano|vim)\s+\S*nota\.txt/i.test(c)
    },
    {
      text: () => `A nota fala de valores do ambiente. Toque em '${cmdNames().env}' para ver as variáveis.`,
      chip: () => cmdNames().env,
      match: (c) => /^(env|set|printenv)(\s|$)/i.test(c)
    },
    {
      text: () => (state.classic
        ? "Some VALOR_1 + VALOR_2 (ex: digite calc 10+20). Depois digite PREFIXO-SOMA aqui no terminal e aperte Enter."
        : "Some VALOR_1 + VALOR_2 (ex: digite calc 10+20). Depois escreva PREFIXO-SOMA na barra de resposta e toque em Enviar."),
      chip: () => "",
      match: () => false
    }
  ];

  const tutorialActive = () => !state.tutorialDone && state.tier === "facil" && getLevel().index === 1;

  function renderCoach() {
    const box = $("coach");
    if (!tutorialActive()) {
      box.hidden = true;
      return;
    }
    const step = Math.min(state.tutorialStep || 0, TUTORIAL.length - 1);
    box.hidden = false;
    $("coachStep").textContent = `Tutorial ${step + 1}/${TUTORIAL.length}:`;
    $("coachText").textContent = TUTORIAL[step].text();
  }

  function tutorialOnCommand(cmd) {
    if (!tutorialActive()) return;
    const step = state.tutorialStep || 0;
    if (TUTORIAL[step] && TUTORIAL[step].match(cmd)) {
      state.tutorialStep = step + 1;
      saveState();
      renderQuickChips();
      renderCoach();
    }
  }

  function finishTutorial() {
    if (state.tutorialDone) return;
    state.tutorialDone = true;
    state.tutorialStep = 0;
    saveState();
    renderCoach();
  }

  // ===================== Comandos =====================
  function cleanArg(a) {
    return String(a || "").replace(/^["']|["']$/g, "").replace(/^\.[\\/](?=.)/, "");
  }

  // Saída de um comando: vai para a tela, ou para o próximo comando do pipe.
  function out(text, cls) {
    const c = cls || "line-out";
    if (io && io.capture) {
      if (c === "line-out" || c === "line-ok") io.buf.push(String(text));
      else if (c === "line-err" || c === "line-warn") {
        appendLine(text, c);
        if (c === "line-err") io.failed = true;
      } // linhas informativas (line-dim) não entram no pipe
      return;
    }
    appendLine(text, c);
  }

  function fileNotFound(lvl, name) {
    const names = visibleEntries(lvl, run.cwd, false).map((e) => e.name + (e.dir ? "/" : ""));
    out(`'${name}' não encontrado aqui. Visíveis: ${names.join(", ") || "(nenhum)"}. Tem ocultos? Tente ${isWinStyle() ? "dir /a" : "ls -a"}.`, "line-err");
  }

  const CMD_EQUIV = {
    ls: "dir", cat: "type", env: "set", grep: "findstr", pwd: "cd", ifconfig: "ipconfig", ip: "ipconfig",
    dir: "ls", type: "cat", set: "env", findstr: "grep", find: "grep -c", ipconfig: "ifconfig"
  };

  function safeCalc(expr) {
    const e = String(expr || "").replace(/[x×]/g, (m, o, s) => (/0$/.test(s.slice(0, o)) ? m : "*")).replace(/,/g, ".").trim();
    if (!e || !/^[0-9a-fA-FxXbBoO+\-*/%^&|().\s]+$/.test(e)) return null;
    try {
      const v = Function(`"use strict"; return (${e});`)();
      return typeof v === "number" && isFinite(v) ? v : null;
    } catch (err) {
      return null;
    }
  }

  function getHelpText() {
    const w = isWinStyle() && !run.session;
    const both = state.osMode === "all" || !!run.session;
    const pick = (win, unix) => (both ? `${win} / ${unix}` : w ? win : unix);
    const lvl = getLevel();
    const fase = phaseManual(lvl);
    return [
      ...(fase.length ? [`NESTA FASE (${lvl.title})`, ...fase.map((t) => "  " + t), ""] : []),
      "ARQUIVOS",
      `  ${pick("dir", "ls")}              lista arquivos e pastas`,
      `  ${pick("dir /a", "ls -a")}        inclui OCULTOS (começam com ponto)`,
      `  ${pick("dir /q", "ls -l")}        mostra permissões`,
      `  ${pick("type", "cat")} <arquivo>  mostra o conteúdo`,
      `  ${pick("set", "env")}             variáveis de ambiente`,
      `  cd <pasta> | cd ..${w ? "" : " | pwd"}`,
      "TEXTO E LOGS",
      `  ${pick("findstr", "grep")} <termo> [arquivo]   busca linhas${w ? " (/v inverte, /n numera)" : " (-v inverte, -n numera, -c conta)"}`,
      w || both ? "  find /c <termo> <arquivo>   conta linhas" : "",
      "  head|tail -n N, wc -l, sort [-n -r], uniq [-c -u], cut -d' ' -f N",
      "  tr 'ABC' 'XYZ', sed 's/a/b/g', awk '{print $2}', diff a b (fc no Windows)",
      "  grep -i (ignora maiúsculas), grep -E 'regex', echo $VAR",
      "  PIPE: cmd1 | cmd2   ex: grep FALHA auth.log | wc -l",
      `  CORINGA: ${pick("type", "cat")} parte*.txt`,
      "ARQUIVOS ESPECIAIS",
      `  find . -name "*.x" | dir /s /b *.x   busca em subpastas`,
      "  file <arq>, strings <arq>, md5sum <arq>, du -s *, readlink <link>",
      "  tar -tf / -xf <arq.tar.gz>, unzip -P <senha> <arq.zip>, chmod +x <arq>, ./<script>",
      "SISTEMA",
      "  ps aux | ps -ef | tasklist   processos;  kill <PID> | taskkill /PID <PID>",
      "  which <cmd> | where <cmd>, crontab -l, date -d @N",
      "DECODIFICAR",
      "  rot13, rev, caesar <N> (caesar -a testa todos), base64 -d, unhex, morse, xor <chave>",
      "  calc <conta>   (aceita 0b101, 0o17, 0x1F e ^ para XOR)",
      "  (aceitam texto, arquivo ou pipe)",
      "REDE (simulada, offline)",
      `  ${pick("ipconfig", "ifconfig")}   seu endereço | arp -a   vizinhos (IP e MAC)`,
      "  ping <host> | nslookup [-type=TXT] <nome ou IP> | traceroute/tracert <host>",
      "  nmap <host> | nc <host> <porta> | netstat -an   conexões",
      "  curl [-I] http://<host>/<caminho>   página (ou só cabeçalhos)",
      "  ssh usuario@host   acesso remoto (exit volta)",
      "  man <comando>   manual de um comando",
      "OUTROS",
      "  pkg install <tree|xxd|nano|vim> | os <all|win|linux|mac|other>",
      `  fullscreen | imersivo | ${w ? "cls" : "clear"}`,
      "\nRolar o terminal: roda do mouse, arrastar o dedo, PageUp/PageDown ou Shift+setas."
    ].filter(Boolean).join("\n");
  }

  function listCommand(lvl, flags, plain) {
    const showAll = flags.some((f) => f === "/a" || f.startsWith("/a:") || (f.startsWith("-") && f.includes("a")));
    const long = flags.some((f) => f === "/q" || (f.startsWith("-") && !f.startsWith("--") && f.includes("l")));
    // dir /s /b <padrão>: busca em todas as subpastas (ocultas só com /a)
    if (flags.includes("/s")) {
      const pat = cleanArg(plain[0] || "*");
      const re = new RegExp("^" + pat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");
      const base = run.cwd ? run.cwd.toLowerCase() + "/" : "";
      const hits = fileKeys(lvl).filter((k) => k.toLowerCase().startsWith(base)).map((k) => k.slice(base.length))
        .filter((rel) => re.test(rel.split("/").pop()) && (showAll || !rel.split("/").some((x) => x.startsWith("."))));
      if (!hits.length) { out("Arquivo não encontrado", "line-warn"); return; }
      out(hits.sort().map((h) => ".\\" + h.replace(/\//g, "\\")).join("\n"));
      return;
    }
    let dir = run.cwd;
    if (plain.length > 1 || /[*?]/.test(plain[0] || "")) {
      const names = expandAll(lvl, plain).filter((n) => findFile(lvl, n));
      if (names.length) { out(names.map((n) => (long ? longRow(lvl, n.split("/").pop(), curFiles(lvl)[findFile(lvl, n)], false) : n)).join("\n")); return; }
    }
    if (plain[0]) {
      const target = cleanArg(plain[0]);
      const fk = findFile(lvl, target);
      if (fk) {
        out(long ? longRow(lvl, fk.split("/").pop(), curFiles(lvl)[fk], false) : fk.split("/").pop());
        return;
      }
      dir = findDir(lvl, target);
      if (dir === null) {
        fileNotFound(lvl, target);
        return;
      }
    }
    const items = visibleEntries(lvl, dir, showAll);
    if (!items.length) {
      out("(vazio)", "line-dim");
      return;
    }
    if (long) {
      out(items.map((e) => longRow(lvl, e.name, e.dir ? null : curFiles(lvl)[e.key], e.dir)).join("\n"));
      return;
    }
    out(items.map((e) => e.name + (e.dir ? "/" : "")).join(io && io.capture ? "\n" : "   "));
  }

  // Uma linha de ls -l: permissões, tamanho, nome (e destino, se for link)
  function longRow(lvl, name, v, isDir) {
    if (isDir) return `drwxr-xr-x  ${"0".padStart(7)}  ${name}/`;
    if (isObj(v) && v.link) return `lrwxrwxrwx  ${String(v.link.length).padStart(7)}  ${name} -> ${v.link}`;
    const mode = (isObj(v) && v.mode) || "-rw-r--r--";
    return `${mode}  ${String(entrySize(v)).padStart(7)}  ${name}`;
  }

  function treeText(lvl) {
    const lines = ["."];
    const walk = (dir, pad) => {
      const items = dirEntries(lvl, dir);
      items.forEach((e, k) => {
        const lastItem = k === items.length - 1;
        lines.push(pad + (lastItem ? "└── " : "├── ") + e.name + (e.dir ? "/" : ""));
        if (e.dir) walk(dir ? `${dir}/${e.name}` : e.name, pad + (lastItem ? "    " : "│   "));
      });
    };
    walk("", "");
    return lines.join("\n");
  }

  // ---------- Rede simulada ----------
  const netHosts = (lvl) => (lvl.net && lvl.net.hosts) || [];
  const originIp = () => (run.session ? run.session.host.ip : "local");
  const localIp = (lvl) => {
    const l = lvl || getLevel();
    return (l.net && l.net.local && l.net.local.ip) || `10.${TIERS.indexOf(l.tier)}.0.${10 + l.index}`;
  };

  function resolveHost(lvl, name) {
    const n = String(name || "").toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/:].*$/, "").replace(/^.*@/, "");
    if (!n) return null;
    return netHosts(lvl).find((h) => h.ip === n || h.names.some((x) => x.toLowerCase() === n) || (h.cname && h.cname.toLowerCase() === n)) || null;
  }
  const isReachable = (h) => (run.session && run.session.host === h) || (h.from || "local") === originIp();
  const isUp = (h) => h.up !== false && isReachable(h);
  const hostLabel = (h) => h.names[0];

  function cmdPing(lvl, target, flags, plain) {
    if (!target) { out("Uso: ping <host>", "line-err"); return; }
    const h = resolveHost(lvl, target);
    const n = Math.min(10, Math.max(1, parseInt(plain[1] || (flags.find((f) => /^-[cn]\d*$/.test(f)) || "").replace(/\D/g, ""), 10) || 4));
    if (!h) { out(`ping: ${target}: Nome ou serviço desconhecido`, "line-err"); return; }
    const win = isWinStyle() && !run.session;
    const lines = [win ? `Disparando ${hostLabel(h)} [${h.ip}] com 32 bytes de dados:` : `PING ${hostLabel(h)} (${h.ip}) 56(84) bytes of data.`];
    if (!isUp(h)) {
      for (let k = 0; k < n; k++) lines.push(win ? "Esgotado o tempo limite do pedido." : `Request timeout for icmp_seq ${k + 1}`);
      lines.push(win ? `Pacotes: Enviados = ${n}, Recebidos = 0, Perdidos = ${n} (100% de perda)` : `--- ${hostLabel(h)} ping statistics ---\n${n} packets transmitted, 0 received, 100% packet loss`);
      out(lines.join("\n"), "line-warn");
      return;
    }
    const ttl = h.ttl || 64;
    for (let k = 0; k < n; k++) {
      const ms = (8 + ((h.ip.length * 7 + k * 3) % 30) + k * 0.4).toFixed(1);
      lines.push(win ? `Resposta de ${h.ip}: bytes=32 tempo=${Math.round(ms)}ms TTL=${ttl}` : `64 bytes from ${hostLabel(h)} (${h.ip}): icmp_seq=${k + 1} ttl=${ttl} time=${ms} ms`);
    }
    lines.push(win ? `Pacotes: Enviados = ${n}, Recebidos = ${n}, Perdidos = 0 (0% de perda)` : `--- ${hostLabel(h)} ping statistics ---\n${n} packets transmitted, ${n} received, 0% packet loss`);
    out(lines.join("\n"));
  }

  // nslookup [-type=TXT] <nome|IP> | dig [TXT] <nome> | host [-t TXT] <nome>
  function cmdLookup(lvl, cmd, args) {
    let type = "A";
    const rest = [];
    for (let k = 0; k < args.length; k++) {
      const a = args[k];
      const m = a.match(/^-(?:type|q|query|querytype)=(\w+)$/i);
      if (m) type = m[1].toUpperCase();
      else if (a === "-t" && args[k + 1]) type = args[++k].toUpperCase();
      else if (/^(TXT|A|CNAME|MX)$/i.test(a) && cmd !== "nslookup") type = a.toUpperCase();
      else if (!a.startsWith("-")) rest.push(a);
    }
    const target = rest[0];
    if (!target) { out("Uso: nslookup [-type=TXT] <nome ou IP>   |   dig TXT <nome>", "line-err"); return; }
    const h = resolveHost(lvl, target);
    const lines = ["Servidor:  dns.cmdzero.local", "Address:   10.0.0.53", ""];
    if (!h) {
      lines.push(`** dns.cmdzero.local não encontrou ${target}: NXDOMAIN`);
      out(lines.join("\n"), "line-warn");
      return;
    }
    if (type === "TXT") {
      const txt = h.txt || [];
      if (!txt.length) lines.push(`*** Nenhum registro TXT para ${target}`);
      else txt.forEach((t) => lines.push(`${hostLabel(h)}\ttext = "${t}"`));
      out(lines.join("\n"));
      return;
    }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(target)) {
      // DNS reverso: IP -> nome
      lines.push(`${target.split(".").reverse().join(".")}.in-addr.arpa\tnome = ${hostLabel(h)}.`);
      out(lines.join("\n"));
      return;
    }
    if (h.cname && h.cname.toLowerCase() === target.toLowerCase()) lines.push(`${h.cname}\tnome canônico = ${h.names[0]}.`);
    lines.push(`Nome:      ${h.names[0]}`, `Endereço:  ${h.ip}`);
    out(lines.join("\n"));
  }

  // traceroute/tracert: cada salto até o destino; null = salto que não respondeu
  function cmdTrace(lvl, target, win) {
    if (!target) { out(`Uso: ${win ? "tracert" : "traceroute"} <host>`, "line-err"); return; }
    const h = resolveHost(lvl, target);
    if (!h) { out(`${win ? "tracert" : "traceroute"}: ${target}: nome desconhecido`, "line-err"); return; }
    const gw = localIp(lvl).split(".").slice(0, 3).concat("1").join(".");
    const hops = h.route || [{ name: "gateway.lan", ip: gw }, ...(isUp(h) ? [{ name: hostLabel(h), ip: h.ip }] : [null, null, null])];
    const lines = [win ? `Rastreando a rota para ${hostLabel(h)} [${h.ip}] com no máximo 30 saltos:` : `traceroute to ${hostLabel(h)} (${h.ip}), 30 hops max`];
    hops.forEach((hp, k) => {
      const n = String(k + 1).padStart(2);
      const ms = (x) => (1.5 + k * 6.3 + x * 0.7).toFixed(1);
      if (!hp) lines.push(win ? `${n}     *        *        *     Esgotado o tempo limite do pedido.` : `${n}  * * *`);
      else lines.push(win ? `${n}  ${Math.round(ms(0))} ms  ${Math.round(ms(1))} ms  ${Math.round(ms(2))} ms  ${hp.name} [${hp.ip}]` : `${n}  ${hp.name} (${hp.ip})  ${ms(0)} ms  ${ms(1)} ms  ${ms(2)} ms`);
    });
    if (!hops[hops.length - 1]) lines.push(win ? "Rastreamento interrompido: destino inacessível." : "(destino não alcançado)");
    out(lines.join("\n"));
  }

  function cmdNetstat(lvl) {
    const conns = (lvl.net && lvl.net.conns) || [
      { proto: "tcp", local: "0.0.0.0:22", remote: "0.0.0.0:*", state: "LISTEN" },
      { proto: "tcp", local: `${localIp(lvl)}:22`, remote: "10.0.0.5:51122", state: "ESTABLISHED" }
    ];
    out(["Proto  Endereço local           Endereço externo         Estado",
      ...conns.map((c) => `${c.proto.padEnd(6)} ${c.local.padEnd(24)} ${c.remote.padEnd(24)} ${c.state}`)].join("\n"));
  }

  // MAC estável derivado do IP, para máquinas sem MAC definido
  const macOf = (h) => h.mac || h.ip.split(".").map((n) => (Number(n) * 37 + 11) % 256).concat([0x5c, 0x1a]).map((n) => n.toString(16).padStart(2, "0")).join(":");

  function cmdNmap(lvl, target) {
    if (!target) { out("Uso: nmap <host>", "line-err"); return; }
    const h = resolveHost(lvl, target);
    if (!h) { out(`Falha ao resolver "${target}".`, "line-err"); return; }
    const head = `Nmap scan report for ${hostLabel(h)} (${h.ip})`;
    if (!isUp(h)) { out(`${head}\nNote: Host parece estar desligado ou inacessível desta rede.`, "line-warn"); return; }
    const ports = Object.keys(h.ports || {}).map(Number).sort((a, b) => a - b);
    if (!ports.length) { out(`${head}\nTodas as 1000 portas verificadas estão fechadas.`); return; }
    out([head, "PORTA       ESTADO  SERVIÇO", ...ports.map((p) => `${(p + "/tcp").padEnd(11)} open    ${h.ports[p].svc}`)].join("\n"));
  }

  function cmdConnect(lvl, target, port) {
    if (!target || !port) { out("Uso: nc <host> <porta>   (ou telnet <host> <porta>)", "line-err"); return; }
    const h = resolveHost(lvl, target);
    if (!h) { out(`nc: ${target}: nome desconhecido`, "line-err"); return; }
    if (!isUp(h)) { out(`nc: conexão com ${target} porta ${port}: tempo esgotado (inacessível desta rede)`, "line-err"); return; }
    const p = h.ports && h.ports[port];
    if (!p) { out(`nc: conexão com ${target} porta ${port}: Conexão recusada`, "line-err"); return; }
    out(`Conectado a ${hostLabel(h)} (${h.ip}) porta ${port}.\n${p.banner || ""}\nConexão encerrada pelo servidor.`);
  }

  function cmdCurl(lvl, url, isWget, headOnly, withHead) {
    if (!url) { out(`Uso: ${isWget ? "wget" : "curl"} http://<host>/<caminho>`, "line-err"); return; }
    const m = String(url).match(/^(?:https?:\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/i);
    if (!m) { out(`curl: (3) URL inválida: ${url}`, "line-err"); return; }
    const h = resolveHost(lvl, m[1]);
    const port = Number(m[2] || 80);
    const path = (m[3] || "/").replace(/\/+$/, "") || "/";
    if (!h) { out(`curl: (6) Não foi possível resolver o host: ${m[1]}`, "line-err"); return; }
    if (!isUp(h) || !h.ports || !h.ports[port]) { out(`curl: (7) Falha ao conectar em ${m[1]} porta ${port}: ${isUp(h) ? "Conexão recusada" : "host inacessível desta rede"}`, "line-err"); return; }
    const pages = h.http || {};
    const key = Object.keys(pages).find((k) => k.toLowerCase() === path.toLowerCase());
    const body = key ? pages[key] : "<html><h1>404 Not Found</h1></html>";
    if (headOnly || withHead) {
      const hk = h.headers && Object.keys(h.headers).find((k) => k.toLowerCase() === path.toLowerCase());
      const hd = Object.assign({ Server: "nginx", "Content-Type": "text/html; charset=utf-8", "Content-Length": String(body.length) }, hk ? h.headers[hk] : {});
      out([`HTTP/1.1 ${key ? "200 OK" : "404 Not Found"}`, ...Object.entries(hd).map(([k, v]) => `${k}: ${v}`)].join("\n"));
      if (headOnly) return;
    }
    if (isWget) out(`--> GET ${path} ... ${key ? "200 OK" : "404 Not Found"}`, "line-dim");
    out(body, key ? "line-out" : "line-warn");
  }

  function cmdSsh(lvl, args) {
    const target = args.find((a) => !a.startsWith("-") && !/^\d+$/.test(a));
    if (!target || !target.includes("@")) { out("Uso: ssh usuario@host", "line-err"); return; }
    const [user, hostName] = target.split("@");
    const h = resolveHost(lvl, hostName);
    if (!h) { out(`ssh: Não foi possível resolver o host ${hostName}`, "line-err"); return; }
    if (!isUp(h) || !h.ports || !h.ports[22] || !h.ssh) { out(`ssh: conectar ao host ${hostName} porta 22: ${isUp(h) ? "Conexão recusada" : "host inacessível desta rede"}`, "line-err"); return; }
    if (run.session && run.session.host === h) { out(`Você já está em ${hostLabel(h)}.`, "line-warn"); return; }
    run.pending = { host: h, user, tries: 0 };
    out(`${user}@${hostLabel(h)}'s password: (digite a senha e aperte Enter; Esc cancela)`, "line-warn");
    setPasswordMode(true);
  }

  function handlePassword(raw) {
    const p = run.pending;
    appendLine("*".repeat(Math.max(4, String(raw).length)), "line-dim");
    const ok = p.host.ssh.users && Object.prototype.hasOwnProperty.call(p.host.ssh.users, p.user) && p.host.ssh.users[p.user] === String(raw);
    if (ok) {
      run.pending = null;
      setPasswordMode(false);
      run.localCwd = run.cwd;
      run.cwd = "";
      run.session = { host: p.host, user: p.user };
      appendLine(`Bem-vindo a ${hostLabel(p.host)} (${p.host.ip}). Você está num servidor remoto; 'exit' volta para sua máquina.`, "line-ok");
      SFX.coin();
      refreshPromptAndChips();
      return;
    }
    p.tries++;
    SFX.err();
    if (p.tries >= 3) {
      run.pending = null;
      setPasswordMode(false);
      appendLine(`${p.user}@${hostLabel(p.host)}: Permission denied (publickey,password).`, "line-err");
    } else {
      appendLine("Permission denied, please try again.", "line-err");
      appendLine(`${p.user}@${hostLabel(p.host)}'s password:`, "line-warn");
    }
  }

  function setPasswordMode(on) {
    const inp = document.getElementById("cmdInput");
    if (!inp) return;
    inp.type = on ? "password" : "text";
    inp.placeholder = on ? "Senha do ssh (Enter envia, Esc cancela)" : "Digite um comando (ex: help)";
  }

  function cancelPassword() {
    if (!run.pending) return false;
    run.pending = null;
    setPasswordMode(false);
    appendLine("^C (conexão cancelada)", "line-dim");
    return true;
  }

  function refreshPromptAndChips() {
    $("promptPrefix").textContent = getPromptLabel();
    renderQuickChips();
  }

  // ---------- Ferramentas de texto ----------
  // Fonte do texto: arquivo indicado, ou o que veio pelo pipe.
  function sourceText(lvl, cmd, fileArg) {
    if (fileArg) {
      const c = readFile(lvl, cleanArg(fileArg));
      if (c === null) {
        fileNotFound(lvl, cleanArg(fileArg));
        return null;
      }
      return c;
    }
    if (io && io.stdin !== null) return io.stdin;
    out(`Uso: ${cmd} [opções] <arquivo>   (ou use depois de um |)`, "line-err");
    return null;
  }

  function numOpt(args, name, def) {
    for (let k = 0; k < args.length; k++) {
      const a = args[k];
      if (a === name && args[k + 1] !== undefined) return parseInt(args[k + 1], 10);
      if (a.startsWith(name) && a.length > name.length) return parseInt(a.slice(name.length), 10);
      if (/^-\d+$/.test(a) && name === "-n") return parseInt(a.slice(1), 10);
    }
    return def;
  }

  // Divide a linha em comandos (|) e argumentos, respeitando aspas.
  function tokenize(line) {
    const stages = [[]];
    let cur = null;
    let q = null;
    for (const c of line) {
      if (q) {
        if (c === q) q = null;
        else cur += c;
        continue;
      }
      if (c === '"' || c === "'") { q = c; if (cur === null) cur = ""; continue; }
      if (c === "|") {
        if (cur !== null) stages[stages.length - 1].push(cur);
        cur = null;
        stages.push([]);
        continue;
      }
      if (/\s/.test(c)) {
        if (cur !== null) stages[stages.length - 1].push(cur);
        cur = null;
        continue;
      }
      if (cur === null) cur = "";
      cur += c;
    }
    if (cur !== null) stages[stages.length - 1].push(cur);
    return { stages, unclosed: !!q };
  }

  function runCommand(raw) {
    if (run.pending) {
      handlePassword(raw);
      return;
    }
    const trimmed = String(raw || "").trim();
    if (!trimmed) return;

    if (state.history[state.history.length - 1] !== trimmed) state.history.push(trimmed);
    if (state.history.length > 80) state.history.shift();
    run.histIndex = state.history.length;
    saveState();
    SFX.run();

    appendLine(`${getPromptLabel()} ${trimmed}`, "line-cmd");

    // Terminal clássico: a resposta é digitada como se fosse um comando
    if (state.classic && !run.session && looksLikeAnswer(trimmed)) {
      validateAnswer(trimmed, true);
      return;
    }

    const { stages, unclosed } = tokenize(trimmed);
    if (unclosed) {
      appendLine("Aspas não fechadas.", "line-err");
      return;
    }
    if (stages.some((s) => !s.length)) {
      appendLine("Pipe incompleto: use cmd1 | cmd2", "line-err");
      return;
    }
    if (stages.some((s) => s.some((tk) => /^>>?$/.test(tk) || /^\d?>/.test(tk)))) {
      appendLine("Redirecionamento (>) não é suportado aqui. Use | para passar a saída para outro comando.", "line-err");
      return;
    }

    runStages(stages);
    tutorialOnCommand(trimmed);
  }

  // Executa cmd1 | cmd2 | ... A saída do último vai para a tela, ou para o pipe de fora
  // (quando um script ./x.sh roda dentro de outro pipe).
  let scriptDepth = 0;
  function runStages(stages) {
    const outer = io;
    let stdin = null;
    for (let k = 0; k < stages.length; k++) {
      const last = k === stages.length - 1;
      io = last && outer && outer.capture
        ? { stdin, capture: true, buf: outer.buf, failed: false }
        : { stdin, capture: !last, buf: [], failed: false };
      try {
        execOne(stages[k]);
      } catch (err) {
        appendLine(`Erro interno: ${err.message}`, "line-err");
        io.failed = true;
      }
      const failed = io.failed;
      stdin = io.buf.join("\n");
      io = outer;
      if (failed) {
        if (outer) outer.failed = true;
        break;
      }
    }
  }

  // ./script.sh: precisa de permissão de execução; roda cada linha (menos comentários)
  function runScript(lvl, path) {
    const name = cleanArg(path);
    const k = findFile(lvl, name);
    if (!k) { out(`bash: ${path}: Arquivo ou diretório inexistente`, "line-err"); return; }
    const v = curFiles(lvl)[k];
    if (!((isObj(v) && v.mode) || "").includes("x")) {
      out(`bash: ${path}: Permissão negada   (veja ${isWinStyle() ? "dir /q" : "ls -l"}: falta o x)`, "line-err");
      return;
    }
    if (scriptDepth > 3) { out("bash: scripts demais aninhados", "line-err"); return; }
    scriptDepth++;
    try {
      entryContent(v).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).forEach((l) => {
        const { stages, unclosed } = tokenize(l);
        if (!unclosed && stages.every((s) => s.length)) runStages(stages);
      });
    } finally {
      scriptDepth--;
    }
  }

  // ---------- Ferramentas de texto avançadas ----------
  const globRe = (pat, ci) => new RegExp("^" + String(pat).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", ci ? "i" : "");

  function expandSet(s) {
    return String(s).replace(/(.)-(.)/g, (m, a, b) => {
      let r = "";
      for (let c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) r += String.fromCharCode(c);
      return r;
    });
  }

  function cmdTr(lvl, args) {
    const del = args[0] === "-d";
    const sets = args.filter((a) => a !== "-d");
    const usage = () => out("Uso: tr 'ABC' 'XYZ' (troca A→X, B→Y, C→Z) | tr -d 'abc' (apaga). Use depois de um | ou com um arquivo no fim.", "line-err");
    if (!sets[0] || (!del && !sets[1])) { usage(); return; }
    const s1 = expandSet(sets[0]);
    const s2 = del ? "" : expandSet(sets[1]);
    const src = sourceText(lvl, "tr", sets[del ? 1 : 2] || "");
    if (src === null) return;
    out(src.split("").map((c) => {
      const k = s1.indexOf(c);
      if (k < 0) return c;
      return del ? "" : s2[Math.min(k, s2.length - 1)];
    }).join(""));
  }

  function cmdSed(lvl, args) {
    const quiet = args.includes("-n");
    const rest = args.filter((a) => a !== "-n" && a !== "-e" && a !== "-E");
    const expr = rest[0] || "";
    const usage = () => out("Uso: sed 's/velho/novo/g' <arquivo> | sed -n '5p' <arquivo> | sed '3d' <arquivo>", "line-err");
    if (!expr) { usage(); return; }
    const src = sourceText(lvl, "sed", rest[1] || "");
    if (src === null) return;
    const lines = src.split("\n");
    let m;
    if ((m = expr.match(/^(\d+)(?:,(\d+))?([pd])$/))) {
      const a = +m[1], b = +(m[2] || m[1]);
      const inRange = (k) => k + 1 >= a && k + 1 <= b;
      if (m[3] === "p") out(lines.flatMap((l, k) => (inRange(k) ? (quiet ? [l] : [l, l]) : quiet ? [] : [l])).join("\n"));
      else out(lines.filter((_, k) => !inRange(k)).join("\n"));
      return;
    }
    if (expr[0] === "s" && expr.length > 3) {
      const parts = expr.slice(2).split(expr[1]);
      if (parts.length !== 3) { usage(); return; }
      const [pat, rep, fl] = parts;
      let re;
      try {
        re = new RegExp(pat, (fl.includes("g") ? "g" : "") + (fl.includes("i") || fl.includes("I") ? "i" : ""));
      } catch (e) {
        out(`sed: expressão inválida: ${pat}`, "line-err");
        return;
      }
      const repJs = rep.replace(/\$/g, "$$$$").replace(/\\(\d)/g, "$$$1").replace(/(^|[^\\])&/g, "$1$$&").replace(/\\&/g, "&");
      const res = [];
      lines.forEach((l) => {
        const changed = l.replace(re, repJs);
        if (!quiet) res.push(changed);
        else if (fl.includes("p") && changed !== l) res.push(changed);
      });
      out(res.join("\n"));
      return;
    }
    usage();
  }

  // awk (subconjunto): [padrão] { comandos } [END { comandos }]
  // padrões: /regex/, $N ~ /regex/, $N == "x" (e != > < >= <=). comandos: print, x += expr, x++, x = expr
  function cmdAwk(lvl, args) {
    let fsep = null, prog = null, file = "";
    for (let k = 0; k < args.length; k++) {
      const a = args[k];
      if (a.startsWith("-F")) fsep = a.length > 2 ? a.slice(2) : args[++k];
      else if (prog === null) prog = a;
      else file = a;
    }
    const usage = () => out("Uso: awk '{print $2}' arq | awk -F, '{print $1}' arq | awk '$2==\"X\" {s+=$3} END {print s}' arq", "line-err");
    if (!prog) { usage(); return; }
    let parsed;
    try {
      parsed = parseAwk(prog);
    } catch (e) {
      usage();
      return;
    }
    const src = sourceText(lvl, "awk", file);
    if (src === null) return;
    const vars = {};
    const res = [];
    let nr = 0;
    try {
      src.split("\n").forEach((line) => {
        nr++;
        const f = fsep ? line.split(fsep === " " ? /\s+/ : fsep) : line.trim().split(/\s+/);
        const ctx = { f, line, NR: nr, NF: f.length };
        if (parsed.cond && !awkCond(parsed.cond, ctx, vars)) return;
        if (parsed.body) awkRun(parsed.body, ctx, vars, res);
      });
      if (parsed.end) awkRun(parsed.end, { f: [], line: "", NR: nr, NF: 0 }, vars, res);
    } catch (e) {
      usage();
      return;
    }
    out(res.join("\n"));
  }

  function parseAwk(prog) {
    const p = prog.trim();
    const m = p.match(/^([\s\S]*?)\s*\{([^}]*)\}\s*(?:END\s*\{([^}]*)\})?\s*$/);
    if (!m) {
      if (!p) throw new Error("vazio");
      return { cond: p, body: "print", end: null }; // só padrão: imprime as linhas que casam
    }
    const head = m[1].trim();
    if (head === "END") return { cond: null, body: null, end: m[2] };
    if (head === "BEGIN") throw new Error("BEGIN");
    return { cond: head || null, body: m[2], end: m[3] || null };
  }

  function awkTerm(t, ctx, vars) {
    t = t.trim();
    let m;
    if ((m = t.match(/^\$(\d+)$/))) return +m[1] === 0 ? ctx.line : ctx.f[+m[1] - 1] ?? "";
    if (t === "$NF") return ctx.f[ctx.f.length - 1] ?? "";
    if (t === "NR") return ctx.NR;
    if (t === "NF") return ctx.NF;
    if ((m = t.match(/^"(.*)"$/))) return m[1];
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (/^[a-zA-Z_]\w*$/.test(t)) return vars[t] ?? "";
    if ((m = t.match(/^(.+?)\s*([+\-*/])\s*(.+)$/))) {
      const a = Number(awkTerm(m[1], ctx, vars)) || 0, b = Number(awkTerm(m[3], ctx, vars)) || 0;
      return m[2] === "+" ? a + b : m[2] === "-" ? a - b : m[2] === "*" ? a * b : b ? a / b : 0;
    }
    throw new Error(`termo: ${t}`);
  }

  function awkCond(c, ctx, vars) {
    let m;
    if ((m = c.match(/^(!?)\/(.*)\/$/))) return new RegExp(m[2]).test(ctx.line) !== (m[1] === "!");
    if ((m = c.match(/^(.+?)\s*(!?~)\s*\/(.*)\/$/))) return new RegExp(m[3]).test(String(awkTerm(m[1], ctx, vars))) !== (m[2] === "!~");
    if ((m = c.match(/^(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+)$/))) {
      let a = awkTerm(m[1], ctx, vars), b = awkTerm(m[3], ctx, vars);
      if (a !== "" && b !== "" && !isNaN(a) && !isNaN(b)) { a = Number(a); b = Number(b); } else { a = String(a); b = String(b); }
      return { "==": a === b, "!=": a !== b, ">=": a >= b, "<=": a <= b, ">": a > b, "<": a < b }[m[2]];
    }
    throw new Error(`padrão: ${c}`);
  }

  function awkRun(body, ctx, vars, res) {
    body.split(";").map((x) => x.trim()).filter(Boolean).forEach((st) => {
      let m;
      if (st === "print") res.push(ctx.line);
      else if ((m = st.match(/^print\s+(.+)$/))) res.push(m[1].split(",").map((x) => awkTerm(x, ctx, vars)).join(" "));
      else if ((m = st.match(/^([a-zA-Z_]\w*)\s*([+\-*/]?=)\s*(.+)$/))) {
        const v = awkTerm(m[3], ctx, vars);
        const cur = Number(vars[m[1]]) || 0;
        vars[m[1]] = m[2] === "=" ? v : m[2] === "+=" ? cur + (Number(v) || 0) : m[2] === "-=" ? cur - (Number(v) || 0) : m[2] === "*=" ? cur * (Number(v) || 0) : cur / (Number(v) || 1);
      } else if ((m = st.match(/^([a-zA-Z_]\w*)(\+\+|--)$/))) vars[m[1]] = (Number(vars[m[1]]) || 0) + (m[2] === "++" ? 1 : -1);
      else throw new Error(`comando: ${st}`);
    });
  }

  // diff (formato normal do Unix) e fc (Windows)
  function cmdDiff(lvl, cmd, plain) {
    const [a, b] = plain.map(cleanArg);
    if (!a || !b) { out(`Uso: ${cmd} <arquivo1> <arquivo2>`, "line-err"); return; }
    const ta = readFile(lvl, a), tb = readFile(lvl, b);
    if (ta === null) { fileNotFound(lvl, a); return; }
    if (tb === null) { fileNotFound(lvl, b); return; }
    const A = ta.split("\n"), B = tb.split("\n");
    const n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const hunks = [];
    let i = 0, j = 0, cur = null;
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) {
        if (cur) { hunks.push(cur); cur = null; }
        i++; j++;
      } else {
        if (!cur) cur = { i, j, del: [], add: [] };
        if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) cur.add.push(B[j++]);
        else cur.del.push(A[i++]);
      }
    }
    if (cur) hunks.push(cur);
    if (!hunks.length) { out(cmd === "fc" ? "FC: nenhuma diferença encontrada" : "(os arquivos são iguais)", "line-dim"); return; }
    const lines = [];
    if (cmd === "fc") {
      lines.push(`Comparando os arquivos ${a} e ${b.toUpperCase()}`);
      hunks.forEach((h) => lines.push(`***** ${a.toUpperCase()}`, ...h.del, `***** ${b.toUpperCase()}`, ...h.add, "*****"));
    } else {
      const r = (start, len) => (len <= 1 ? String(start + 1) : `${start + 1},${start + len}`);
      hunks.forEach((h) => {
        const type = h.del.length && h.add.length ? "c" : h.del.length ? "d" : "a";
        const left = h.del.length ? r(h.i, h.del.length) : String(h.i);
        const right = h.add.length ? r(h.j, h.add.length) : String(h.j);
        lines.push(`${left}${type}${right}`, ...h.del.map((l) => "< " + l), ...(type === "c" ? ["---"] : []), ...h.add.map((l) => "> " + l));
      });
    }
    out(lines.join("\n"));
  }

  // find do Unix: find [pasta] [-name|-iname padrão] [-type f|d]
  const isUnixFind = (args) => !args.length || args.some((a) => /^-(i?name|type)$/.test(a)) || /^(\.|\.\/|~|\/)/.test(args[0]) && !/^\/[a-z]$/i.test(args[0]);
  function cmdFindFiles(lvl, args) {
    let start = ".", name = null, ci = false, type = null;
    for (let k = 0; k < args.length; k++) {
      const a = args[k];
      if (a === "-name" || a === "-iname") { name = cleanArg(args[++k] || ""); ci = a === "-iname"; }
      else if (a === "-type") type = args[++k];
      else if (k === 0) start = a;
    }
    const dir = findDir(lvl, start);
    if (dir === null) { out(`find: '${start}': Arquivo ou diretório inexistente`, "line-err"); return; }
    const base = dir ? dir.toLowerCase() + "/" : "";
    const re = name ? globRe(name, ci) : null;
    const results = new Set();
    fileKeys(lvl).filter((k) => k.toLowerCase().startsWith(base)).forEach((k) => {
      const segs = k.slice(base.length).split("/");
      for (let d = 1; d <= segs.length; d++) {
        const isDir = d < segs.length;
        if ((type === "f" && isDir) || (type === "d" && !isDir)) continue;
        if (re && !re.test(segs[d - 1])) continue;
        results.add(segs.slice(0, d).join("/"));
      }
    });
    const prefix = /^\.\/?$/.test(start) ? "./" : start.replace(/\/$/, "") + "/";
    if (!results.size) { out("(nada encontrado)", "line-dim"); return; }
    out([...results].sort().map((p) => prefix + p).join("\n"));
  }

  // tar -tf (lista) / tar -xf (extrai) — aceita as letras juntas: -xvzf, xf...
  function cmdTar(lvl, args) {
    const letters = args.filter((a) => /^-?[ctxvzfj]+$/i.test(a)).join("").replace(/-/g, "");
    const file = cleanArg(args.find((a) => /\.(tar|tgz|tar\.gz)$/i.test(a)) || "");
    if (!file || !/[tx]/.test(letters)) { out("Uso: tar -tf arquivo.tar.gz (lista) | tar -xf arquivo.tar.gz (extrai)", "line-err"); return; }
    const v = entryOf(lvl, file);
    if (!v) { fileNotFound(lvl, file); return; }
    if (!isObj(v) || !v.tar) { out(`tar: ${file}: não parece um arquivo tar`, "line-err"); return; }
    const names = Object.keys(v.tar);
    if (letters.includes("t")) { out(names.join("\n")); return; }
    const files = curFiles(lvl);
    const pre = run.cwd ? run.cwd + "/" : "";
    names.forEach((n) => (files[pre + n] = v.tar[n]));
    if (letters.includes("v")) out(names.join("\n"));
    else out(`(${names.length} arquivos extraídos)`, "line-dim");
    refreshPromptAndChips();
  }

  function cmdUnzip(lvl, args) {
    let pass = null, file = "";
    for (let k = 0; k < args.length; k++) {
      if (args[k] === "-P" || args[k] === "-p") pass = args[++k] ?? "";
      else if (!args[k].startsWith("-")) file = cleanArg(args[k]);
    }
    if (!file) { out("Uso: unzip arquivo.zip | unzip -P <senha> arquivo.zip", "line-err"); return; }
    const v = entryOf(lvl, file);
    if (!v) { fileNotFound(lvl, file); return; }
    if (!isObj(v) || !v.zip) { out(`unzip: ${file} não é um arquivo zip`, "line-err"); return; }
    const z = v.zip;
    const names = Object.keys(z.files);
    if (z.pass && pass === null) { out(`Archive:  ${file}\n[${file}] ${names[0]} password: (protegido; use unzip -P <senha> ${file})`, "line-warn"); return; }
    if (z.pass && pass !== z.pass) { out(`Archive:  ${file}\n   skipping: ${names[0]}  incorrect password`, "line-err"); return; }
    const files = curFiles(lvl);
    const pre = run.cwd ? run.cwd + "/" : "";
    names.forEach((n) => (files[pre + n] = z.files[n]));
    out([`Archive:  ${file}`, ...names.map((n) => `  inflating: ${n}`)].join("\n"));
    refreshPromptAndChips();
  }

  function cmdChmod(lvl, args) {
    const [mode, target] = args;
    if (!mode || !target) { out("Uso: chmod +x <arquivo>   (ou chmod 755 <arquivo>)", "line-err"); return; }
    const k = findFile(lvl, cleanArg(target));
    if (!k) { fileNotFound(lvl, cleanArg(target)); return; }
    const files = curFiles(lvl);
    const v = isObj(files[k]) ? files[k] : { content: files[k] };
    let cur = (v.mode || "-rw-r--r--").split("");
    if (/^[0-7]{3}$/.test(mode)) {
      cur = ["-", ...mode.split("").flatMap((d) => [d & 4 ? "r" : "-", d & 2 ? "w" : "-", d & 1 ? "x" : "-"])];
    } else if (/^[ugoa]*[+-][rwx]+$/.test(mode)) {
      const add = mode.includes("+");
      const who = (mode.match(/^[ugoa]*/)[0] || "a").replace("a", "ugo");
      const perms = mode.split(/[+-]/)[1];
      [..."ugo"].forEach((w, wi) => {
        if (!who.includes(w)) return;
        [..."rwx"].forEach((p, pi) => { if (perms.includes(p)) cur[1 + wi * 3 + pi] = add ? p : "-"; });
      });
    } else { out(`chmod: modo inválido: '${mode}'`, "line-err"); return; }
    files[k] = { ...v, mode: cur.join("") };
  }

  // ---------- Processos ----------
  function cmdPs(lvl, cmd, args) {
    const procs = curProcs(lvl).slice().sort((a, b) => a.pid - b.pid);
    const all = args.join(" ");
    if (cmd === "tasklist") {
      out(["Nome da imagem               PID    PPID   CPU%  Usuário", "========================= ====== ====== ===== ========",
        ...procs.map((p) => `${p.cmd.split(" ")[0].split("/").pop().padEnd(25)} ${String(p.pid).padStart(6)} ${String(p.ppid).padStart(6)} ${p.cpu.toFixed(1).padStart(5)} ${p.user}`)].join("\n"));
      return;
    }
    if (/(^|\s)-\w*f/.test(all)) {
      out(["UID        PID   PPID  C CMD", ...procs.map((p) => `${p.user.padEnd(8)} ${String(p.pid).padStart(5)} ${String(p.ppid).padStart(6)}  ${Math.round(p.cpu)} ${p.cmd}`)].join("\n"));
      return;
    }
    out(["USER       PID %CPU COMMAND", ...procs.map((p) => `${p.user.padEnd(8)} ${String(p.pid).padStart(5)} ${p.cpu.toFixed(1).padStart(4)} ${p.cmd}`)].join("\n"));
  }

  function cmdKill(lvl, cmd, args) {
    let pid;
    if (cmd === "taskkill") {
      const k = args.findIndex((a) => /^\/pid$/i.test(a));
      pid = parseInt(args[k + 1], 10);
    } else pid = parseInt(args.filter((a) => !/^-/.test(a))[0], 10);
    if (isNaN(pid)) { out(cmd === "taskkill" ? "Uso: taskkill /PID <número> [/F]" : "Uso: kill <PID>   (veja o PID com ps aux)", "line-err"); return; }
    const procs = curProcs(lvl);
    const p = procs.find((x) => x.pid === pid);
    if (!p) { out(cmd === "taskkill" ? `ERRO: o processo "${pid}" não foi encontrado.` : `kill: (${pid}) - Processo inexistente`, "line-err"); return; }
    if (p.pid === 1) { out(`${cmd}: (1) - Operação não permitida`, "line-err"); return; }
    procs.splice(procs.indexOf(p), 1);
    if (cmd === "taskkill") out(`ÊXITO: o processo com PID ${pid} foi finalizado.`, "line-ok");
    // o pai recria o filho com outro PID
    if (p.respawn && procs.some((x) => x.pid === p.ppid)) procs.push({ ...p, pid: p.pid + 17 + procs.length * 3 });
    if (p.onKill) {
      if (p.onKill.children) {
        const dead = new Set([p.pid]);
        let changed = true;
        while (changed) {
          changed = false;
          procs.slice().forEach((x) => { if (dead.has(x.ppid) && !dead.has(x.pid)) { dead.add(x.pid); procs.splice(procs.indexOf(x), 1); changed = true; } });
        }
      }
      const files = curFiles(lvl);
      Object.entries(p.onKill.files || {}).forEach(([k, v]) => (files[k] = v));
      out(`[sistema] ${p.onKill.msg}`, "line-ok");
      refreshPromptAndChips();
    }
  }

  // ---------- Análise de arquivos ----------
  function fileTypeOf(lvl, name) {
    const v = entryOf(lvl, name);
    if (!v) return findDir(lvl, name) !== null ? "directory" : null;
    if (isObj(v) && v.link) return `symbolic link to ${v.link}`;
    if (isObj(v) && v.tar) return "gzip compressed data, from Unix";
    if (isObj(v) && v.zip) return "Zip archive data, at least v2.0 to extract, encrypted";
    const c = String(entryContent(v));
    if (c.startsWith("ÿØÿ")) return "JPEG image data, JFIF standard 1.01";
    if (c.startsWith("#!")) return "POSIX shell script, ASCII text executable";
    const odd = [...c].filter((ch) => ch.charCodeAt(0) > 126 || (ch.charCodeAt(0) < 32 && ch !== "\n" && ch !== "\t")).length;
    if (odd > c.length * 0.2 || (isObj(v) && v.size)) return "data";
    return c.length ? "ASCII text" : "empty";
  }

  function cmdDu(lvl, flags, plain) {
    const human = flags.some((f) => /^-[a-z]*h/.test(f));
    const summary = flags.some((f) => /^-[a-z]*s/.test(f));
    const kb = (bytes) => Math.max(1, Math.ceil(bytes / 1024));
    const fmt = (k) => (human ? (k >= 1024 ? (k / 1024).toFixed(1) + "M" : k + "K") : String(k));
    const files = curFiles(lvl);
    const sizeOfDir = (dir) => {
      const base = dir ? dir.toLowerCase() + "/" : "";
      return fileKeys(lvl).filter((k) => k.toLowerCase().startsWith(base)).reduce((a, k) => a + kb(entrySize(files[k])), 0);
    };
    let targets = plain.length ? expandAll(lvl, plain) : null;
    if (!targets) {
      const subdirs = dirEntries(lvl, run.cwd).filter((e) => e.dir).map((e) => e.name);
      targets = summary ? ["."] : [...subdirs, "."];
    }
    const rows = [];
    for (const t of targets) {
      const fk = findFile(lvl, t);
      if (fk) { rows.push(`${fmt(kb(entrySize(files[fk])))}\t${t}`); continue; }
      const d = findDir(lvl, t);
      if (d === null) { out(`du: não foi possível acessar '${t}': Arquivo ou diretório inexistente`, "line-err"); continue; }
      rows.push(`${fmt(sizeOfDir(d))}\t${t}`);
    }
    if (rows.length) out(rows.join("\n"));
  }

  function cmdWhich(lvl, cmd, plain, flags) {
    const name = cleanArg(plain[0] || "");
    if (!name) { out(`Uso: ${cmd} <comando>`, "line-err"); return; }
    const env = curEnv(lvl);
    const path = env.PATH || "/usr/local/bin:/usr/bin:/bin";
    const hits = [];
    path.split(/[:;]/).filter(Boolean).forEach((d) => {
      const full = `${d.replace(/\/$/, "")}/${name}`;
      if (/^(\/home\/|~)/.test(d)) {
        const v = entryOf(lvl, full);
        if (v && ((isObj(v) && v.mode) || "").includes("x")) hits.push(full);
      } else if (d === "/usr/bin" && getAllowedCommands().includes(name)) hits.push(full);
    });
    if (!hits.length) { out(`${cmd}: nenhum '${name}' em (${path})`, "line-warn"); return; }
    out((cmd === "where" || flags.includes("-a") ? hits : hits.slice(0, 1)).join("\n"));
  }

  // date: data fixa do jogo; -d @N converte tempo Unix; -d "AAAA-MM-DD HH:MM:SS" +%s faz o contrário (UTC)
  function cmdDate(args) {
    let ts = Date.UTC(2026, 10, 30, 12, 0, 0) / 1000;
    const k = args.findIndex((a) => a === "-d" || a === "--date");
    const val = k >= 0 ? args[k + 1] : (args.find((a) => a.startsWith("--date=")) || "").slice(7);
    if (val) {
      if (val.startsWith("@")) ts = Number(val.slice(1));
      else {
        const m = val.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
        ts = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000 : NaN;
      }
      if (!isFinite(ts)) { out(`date: data inválida '${val}'   (ex: date -d @1764471462 ou date -d "2026-11-30 03:17:42" +%s)`, "line-err"); return; }
    }
    if (args.includes("+%s")) out(String(ts));
    else out(new Date(ts * 1000).toUTCString().replace("GMT", "UTC"));
  }

  // Manual: verbetes da fase atual (help) ou de um comando (man <cmd>)
  const phaseManual = (lvl) => (lvl.learn || []).map((c) => LV.MANUAL[c]).filter(Boolean);
  function cmdMan(word) {
    const w = String(word || "").toLowerCase();
    if (!w) { out("Uso: man <comando>   (ex: man grep). 'help' mostra o manual da fase atual.", "line-err"); return; }
    const re = new RegExp(`(^|[^a-z])${w.replace(/[^a-z0-9-]/g, "")}([^a-z]|$)`, "i");
    const hits = Object.values(LV.MANUAL).filter((t) => re.test(t));
    out(hits.length ? hits.join("\n") : `Sem manual para '${word}'. Digite help para ver todos os comandos.`, hits.length ? "line-out" : "line-warn");
  }

  function execOne(tokens) {
    const lvl = getLevel();
    const cmd = tokens[0].toLowerCase();
    const args = tokens.slice(1);
    // Flags: -a, -la, --count (Unix) e /a, /c, /a:h (Windows). "-3" (caesar) e ".-" (Morse) não são flags.
    const isFlag = (a) => /^-{1,2}[a-z]/i.test(a) || /^\/[a-z](:\w+)?$/i.test(a);
    const flags = args.filter(isFlag).map((a) => a.toLowerCase());
    const plain = args.filter((a) => !isFlag(a));
    const arg1 = cleanArg(args[0] || "");
    const rest = args.join(" ");

    if (cmd === "clear" || cmd === "cls") {
      clearScreen();
      return;
    }
    if (cmd === "help" || cmd === "ajuda" || cmd === "?") {
      out(getHelpText());
      return;
    }
    if (cmd === "fullscreen" || cmd === "fs") {
      toggleFullscreen(false);
      out("Alternando tela cheia.", "line-ok");
      return;
    }
    if (cmd === "imersivo" || cmd === "immersive" || cmd === "zen") {
      toggleFullscreen(true);
      out("Alternando modo imersivo.", "line-ok");
      return;
    }
    if (cmd === "os") {
      const mode = arg1.toLowerCase();
      if (["all", "win", "linux", "mac", "other"].includes(mode)) {
        state.osMode = mode;
        saveState();
        renderUI();
        out(`SO alterado para: ${mode.toUpperCase()}`, "line-ok");
      } else {
        out("Uso: os <all|win|linux|mac|other>", "line-warn");
      }
      return;
    }

    if (["pkg", "apt", "apt-get", "brew", "winget", "install"].includes(cmd)) {
      const direct = cmd === "install";
      const sub = direct ? "install" : (args[0] || "").toLowerCase();
      const name = (direct ? args[0] || "" : args[1] || "").toLowerCase();
      const avail = Object.keys(INSTALLABLE_PKGS).join(", ");
      if (sub === "list" || sub === "installed") {
        out(state.installedPkgs.length ? `Instalados: ${state.installedPkgs.join(", ")}` : `Nenhum pacote instalado. Disponíveis: ${avail}`);
        return;
      }
      if (sub === "install") {
        if (!name) { out(`Pacotes disponíveis: ${avail}`, "line-warn"); return; }
        if (!INSTALLABLE_PKGS[name]) { out(`Pacote '${name}' não existe. Disponíveis: ${avail}`, "line-err"); return; }
        const had = state.installedPkgs.includes(name);
        if (!had) {
          state.installedPkgs.push(name);
          saveState();
          renderUI();
        }
        out(had ? `'${name}' já está instalado.` : `[OK] '${name}' instalado e salvo. ${INSTALLABLE_PKGS[name]}`, "line-ok");
        return;
      }
      out(`Uso: ${cmd} install <${Object.keys(INSTALLABLE_PKGS).join("|")}> ou ${cmd} list`, "line-warn");
      return;
    }

    if (INSTALLABLE_PKGS[cmd] && !state.installedPkgs.includes(cmd)) {
      out(`'${cmd}' não está instalado. Use: pkg install ${cmd}`, "line-warn");
      return;
    }
    if (state.installedPkgs.includes(cmd)) {
      if (cmd === "tree") {
        out(treeText(lvl));
        return;
      }
      const target = cleanArg(plain[0] || "");
      const content = readFile(lvl, target);
      if (content === null) {
        if (!target) out(`Uso: ${cmd} <arquivo>`, "line-err");
        else fileNotFound(lvl, target);
        return;
      }
      if (cmd === "xxd") {
        out(Array.from(content).map((ch) => ch.charCodeAt(0).toString(16).padStart(2, "0")).join(" "));
        return;
      }
      out(`--- [${cmd}] ${target} ---\n${content}\n--- fim ---`);
      return;
    }

    if (/^\.{1,2}[\\/]./.test(tokens[0])) {
      runScript(lvl, tokens[0]);
      return;
    }

    const allowed = getAllowedCommands();
    if (!allowed.includes(cmd)) {
      const eq = CMD_EQUIV[cmd];
      if (eq && allowed.includes(eq.split(" ")[0])) {
        out(`'${cmd}' não existe no modo ${state.osMode.toUpperCase()}. Aqui use '${eq}' (ou mude o SO no menu ⚙).`, "line-err");
      } else {
        out(`Comando não reconhecido: '${cmd}'. Digite 'help' para ver a lista.`, "line-err");
      }
      return;
    }

    switch (cmd) {
      case "dir":
      case "ls":
        listCommand(lvl, flags, plain);
        return;

      case "cd": {
        if (!arg1) {
          if (isWinStyle() && !run.session) out(getPromptLabel().replace(/>$/, ""));
          else run.cwd = "";
          break;
        }
        const d = findDir(lvl, arg1);
        if (d === null) {
          if (findFile(lvl, arg1)) out(`'${arg1}' é um arquivo, não uma pasta. Use ${cmdNames().read} para ler.`, "line-err");
          else out(`Pasta '${arg1}' não encontrada.`, "line-err");
          return;
        }
        run.cwd = d;
        break;
      }

      case "pwd":
        out((run.session ? `/home/${run.session.user}` : "") + "/" + run.cwd);
        return;

      case "type":
      case "cat": {
        if (!plain.length) {
          if (io && io.stdin !== null) { out(io.stdin); return; }
          out(`Uso: ${cmd} <arquivo>`, "line-err");
          return;
        }
        const parts = [];
        for (const f of expandAll(lvl, plain)) {
          const name = cleanArg(f);
          const content = readFile(lvl, name);
          if (content === null) {
            if (findDir(lvl, name) !== null) out(`'${name}' é uma pasta. Use cd ${name}.`, "line-err");
            else fileNotFound(lvl, name);
            return;
          }
          parts.push(content);
        }
        out(parts.join("\n"));
        return;
      }

      case "set":
      case "env": {
        const env = curEnv(lvl);
        const keys = Object.keys(env);
        out(keys.length ? keys.map((k) => `${k}=${env[k]}`).join("\n") : "(sem variáveis)");
        return;
      }

      case "findstr":
      case "grep":
      case "find": {
        if (cmd === "find" && isUnixFind(args)) { cmdFindFiles(lvl, args); return; }
        if (!plain.length) {
          out(`Uso: ${cmd === "find" ? "find /c" : cmd} <termo> [arquivo]`, "line-err");
          return;
        }
        // Como no terminal de verdade: diferencia maiúsculas, a não ser com -i (/i no Windows)
        const opt = (letter, win) => flags.some((f) => (/^-[a-z]+$/.test(f) && f.includes(letter)) || f === win);
        const ci = opt("i", "/i");
        const useRe = opt("e", "/r");
        const term = cleanArg(plain[0]);
        const fname = plain.length > 1 ? plain[plain.length - 1] : "";
        const content = sourceText(lvl, cmd, fname);
        if (content === null) return;
        const invert = opt("v", "/v");
        const number = opt("n", "/n");
        let test;
        if (useRe) {
          let re;
          // findstr /r é limitado como no Windows: sem {n}, + ou ? (chaves viram texto)
          const src = cmd === "grep" ? term : term.replace(/[{}+?|()]/g, "\\$&");
          try { re = new RegExp(src, ci ? "i" : ""); } catch (e) { out(`${cmd}: expressão regular inválida: ${term}`, "line-err"); return; }
          test = (ln) => re.test(ln);
        } else if (term === "" && cmd === "find") test = () => !invert; // find /v "" conta todas as linhas
        else test = ci ? (ln) => ln.toLowerCase().includes(term.toLowerCase()) : (ln) => ln.includes(term);
        const all = content.split("\n");
        const hits = [];
        all.forEach((ln, k) => { if (test(ln) !== invert) hits.push(number ? `${k + 1}:${ln}` : ln); });
        const count = cmd === "find" ? flags.includes("/c") : opt("c", "--count");
        if (count) {
          out(cmd === "find" ? `---------- ${(fname || "ENTRADA").toUpperCase()}: ${hits.length}` : String(hits.length), "line-ok");
          return;
        }
        if (!hits.length) {
          const caseMiss = !ci && !useRe && term && all.some((ln) => ln.toLowerCase().includes(term.toLowerCase()) !== invert);
          out(caseMiss ? `(nenhuma linha encontrada — ${cmd} diferencia MAIÚSCULAS de minúsculas; tente ${cmd === "grep" ? "-i" : "/i"})` : "(nenhuma linha encontrada)", "line-dim");
          return;
        }
        out(hits.join("\n"), "line-ok");
        if (hits.length > 1) out(`(${hits.length} linhas)`, "line-dim");
        return;
      }

      case "head":
      case "tail": {
        const n = numOpt(args, "-n", 10);
        // o número logo depois de -n não é arquivo
        const fileArg = args.filter((x, k) => !isFlag(x) && !/^-\d+$/.test(x) && args[k - 1] !== "-n").pop() || "";
        const content = sourceText(lvl, cmd, fileArg);
        if (content === null) return;
        const lines = content.split("\n");
        out((cmd === "head" ? lines.slice(0, n) : lines.slice(-n)).join("\n"));
        return;
      }

      case "wc": {
        const content = sourceText(lvl, cmd, plain[0] || "");
        if (content === null) return;
        const lines = content === "" ? 0 : content.split("\n").length;
        const words = (content.match(/\S+/g) || []).length;
        if (flags.includes("-l")) out(String(lines));
        else if (flags.includes("-w")) out(String(words));
        else if (flags.includes("-c") || flags.includes("-m")) out(String(content.length));
        else out(`${lines} ${words} ${content.length}${plain[0] ? " " + plain[0] : ""}`);
        return;
      }

      case "sort": {
        const content = sourceText(lvl, cmd, plain[0] || "");
        if (content === null) return;
        let lines = content.split("\n");
        const numeric = flags.some((f) => f.startsWith("-") && f.includes("n"));
        const reverse = flags.some((f) => (f.startsWith("-") && f.includes("r")) || f === "/r");
        lines.sort(numeric ? (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0) : (a, b) => a.localeCompare(b));
        if (reverse) lines.reverse();
        if (flags.some((f) => f.startsWith("-") && f.includes("u"))) lines = [...new Set(lines)];
        out(lines.join("\n"));
        return;
      }

      case "uniq": {
        const content = sourceText(lvl, cmd, plain[0] || "");
        if (content === null) return;
        const res = [];
        content.split("\n").forEach((ln) => {
          const lastRow = res[res.length - 1];
          if (lastRow && lastRow.line === ln) lastRow.n++;
          else res.push({ line: ln, n: 1 });
        });
        const rows = flags.includes("-u") ? res.filter((r) => r.n === 1) : flags.includes("-d") ? res.filter((r) => r.n > 1) : res;
        out(flags.includes("-c") ? rows.map((r) => `${String(r.n).padStart(7)} ${r.line}`).join("\n") : rows.map((r) => r.line).join("\n"));
        return;
      }

      case "cut": {
        let delim = "\t";
        let fields = "";
        let file = "";
        for (let k = 0; k < args.length; k++) {
          const a = args[k];
          if (a.startsWith("-d")) delim = a.length > 2 ? a.slice(2) : (args[++k] ?? "\t");
          else if (a.startsWith("-f")) fields = a.length > 2 ? a.slice(2) : (args[++k] || "");
          else file = a;
        }
        if (!fields) { out("Uso: cut -d' ' -f N [arquivo]   (ex: cut -d' ' -f7 auth.log)", "line-err"); return; }
        const want = new Set();
        fields.split(",").forEach((f) => {
          const [a, b] = f.split("-").map((x) => parseInt(x, 10));
          if (isNaN(b)) want.add(a);
          else for (let x = a; x <= b; x++) want.add(x);
        });
        const content = sourceText(lvl, cmd, file);
        if (content === null) return;
        out(content.split("\n").map((ln) => {
          if (!ln.includes(delim)) return ln;
          return ln.split(delim).filter((_, k) => want.has(k + 1)).join(delim);
        }).join("\n"));
        return;
      }

      case "rot13": {
        const src = textOrFile(lvl, rest);
        if (!src) { out("Uso: rot13 <texto ou arquivo>", "line-err"); return; }
        out(LV.rot13Str(src), "line-ok");
        return;
      }

      case "rev": {
        const src = textOrFile(lvl, rest);
        if (!src) { out("Uso: rev <texto ou arquivo>", "line-err"); return; }
        out(src.split("\n").map(LV.revStr).join("\n"), "line-ok");
        return;
      }

      case "caesar": {
        if (args[0] === "-a" || args[0] === "--todos" || args[0] === "--all") {
          const src = textOrFile(lvl, args.slice(1).join(" "));
          if (!src) { out("Uso: caesar -a <texto ou arquivo>", "line-err"); return; }
          out(Array.from({ length: 25 }, (_, n) => `${String(n + 1).padStart(2)}: ${LV.caesarStr(src, -(n + 1))}`).join("\n"));
          return;
        }
        const k = parseInt(args[0], 10);
        const src = textOrFile(lvl, args.slice(1).join(" "));
        if (isNaN(k) || !src) {
          out("Uso: caesar <N> <texto>   (ex: caesar -3 KHOOR desfaz deslocamento 3)", "line-err");
          return;
        }
        out(LV.caesarStr(src, k), "line-ok");
        return;
      }

      case "base64":
      case "b64": {
        const decode = cmd === "b64" || flags.some((f) => f === "-d" || f === "--decode");
        const src = textOrFile(lvl, plain.join(" ")).trim();
        if (!src) { out("Uso: base64 -d <texto ou arquivo>", "line-err"); return; }
        if (decode) {
          try {
            out(atob(src.replace(/\s+/g, "")), "line-ok");
          } catch (err) {
            out("Isso não é Base64 válido.", "line-err");
          }
        } else {
          out(btoa(unescape(encodeURIComponent(src))), "line-ok");
        }
        return;
      }

      case "unhex": {
        const bytes = textOrFile(lvl, rest).replace(/0x/gi, "").match(/[0-9a-fA-F]{2}/g);
        if (!bytes) { out("Uso: unhex <bytes ou arquivo>   (ex: unhex 4F 49)", "line-err"); return; }
        out(bytes.map((h) => String.fromCharCode(parseInt(h, 16))).join(""), "line-ok");
        return;
      }

      case "morse": {
        const src = textOrFile(lvl, rest).trim();
        if (!src) { out("Uso: morse <código ou arquivo>   (ex: morse .- -...)", "line-err"); return; }
        out(/^[.\-\s/]+$/.test(src) ? LV.morseDecode(src) : LV.morseEncode(src), "line-ok");
        return;
      }

      case "xor": {
        const k = parseInt(args[0], 10);
        const src = textOrFile(lvl, args.slice(1).join(" "));
        const nums = (src.match(/\d+/g) || []).map(Number);
        if (isNaN(k) || !nums.length) { out("Uso: xor <chave> <números ou arquivo>   (ex: xor 7 70 66)", "line-err"); return; }
        out(nums.map((n) => String.fromCharCode(n ^ k)).join(""), "line-ok");
        return;
      }

      case "calc": {
        const v = safeCalc(rest || (io && io.stdin) || "");
        if (v === null) out("Uso: calc <conta>   (ex: calc 12+30, calc 0b1010, calc 0x3F)", "line-err");
        else out(String(v), "line-ok");
        return;
      }

      // ----- Rede -----
      case "ifconfig":
      case "ip":
      case "ipconfig": {
        const ip = run.session ? run.session.host.ip : localIp(lvl);
        const gw = ip.split(".").slice(0, 3).concat("1").join(".");
        out(cmd === "ipconfig"
          ? `Adaptador Ethernet:\n   Endereço IPv4. . . . . . . : ${ip}\n   Máscara de Sub-rede. . . . : 255.0.0.0\n   Gateway Padrão . . . . . . : ${gw}`
          : `eth0: flags=4163<UP,BROADCAST,RUNNING>  mtu 1500\n        inet ${ip}  netmask 255.0.0.0  gateway ${gw}`);
        return;
      }

      case "hostname":
        out(run.session ? hostLabel(run.session.host) : "estacao-local");
        return;

      case "arp": {
        const seen = netHosts(lvl).filter((h) => isReachable(h) && !(run.session && run.session.host === h));
        out(seen.length ? seen.map((h) => (isWinStyle() && !run.session ? `  ${h.ip.padEnd(16)} ${macOf(h).replace(/:/g, "-")}   dinâmico   (${hostLabel(h)})` : `${hostLabel(h)} (${h.ip}) em ${macOf(h)} [ether] em eth0`)).join("\n") : "(nenhuma máquina encontrada nesta rede)", seen.length ? "line-out" : "line-dim");
        return;
      }

      case "ping":
        cmdPing(lvl, plain[0], flags, plain);
        return;

      case "nslookup":
      case "host":
      case "dig":
        cmdLookup(lvl, cmd, args);
        return;

      case "nmap":
        cmdNmap(lvl, plain[0]);
        return;

      case "nc":
      case "telnet":
        cmdConnect(lvl, plain[0], plain[1]);
        return;

      case "curl":
      case "wget":
        cmdCurl(lvl, plain[0], cmd === "wget", args.includes("-I") || args.includes("--head"), args.includes("-i"));
        return;

      case "ssh":
        cmdSsh(lvl, args);
        return;

      case "exit":
      case "logout":
        if (!run.session) {
          out("Você está na sua máquina; 'exit' só fecha uma conexão ssh.", "line-dim");
          return;
        }
        out(`Conexão com ${hostLabel(run.session.host)} encerrada.`, "line-ok");
        run.session = null;
        run.cwd = run.localCwd;
        break;

      case "echo": {
        const env = curEnv(lvl);
        out(args.join(" ").replace(/\$(\w+)|%(\w+)%/g, (m, a, b) => env[a || b] ?? (a ? "" : m)));
        return;
      }
      case "tr": cmdTr(lvl, args); return;
      case "sed": cmdSed(lvl, args); return;
      case "awk": cmdAwk(lvl, args); return;
      case "diff":
      case "fc":
        cmdDiff(lvl, cmd, plain);
        return;
      case "readlink": {
        const v = entryOf(lvl, arg1);
        if (!v) { fileNotFound(lvl, arg1); return; }
        if (isObj(v) && v.link) out(v.link);
        else out(`readlink: '${arg1}' não é um link`, "line-warn");
        return;
      }
      case "tar": cmdTar(lvl, args); return;
      case "unzip": cmdUnzip(lvl, args); return;
      case "traceroute":
      case "tracert":
        cmdTrace(lvl, plain[0], cmd === "tracert");
        return;
      case "netstat":
      case "ss":
        cmdNetstat(lvl);
        return;
      case "ps":
      case "tasklist":
        cmdPs(lvl, cmd, args);
        return;
      case "kill":
      case "taskkill":
        cmdKill(lvl, cmd, args);
        return;
      case "chmod": cmdChmod(lvl, args); return;
      case "file": {
        if (!plain.length) { out("Uso: file <arquivo>   (ou file *)", "line-err"); return; }
        out(expandAll(lvl, plain).map((n) => `${n}: ${fileTypeOf(lvl, n) || "não encontrado"}`).join("\n"));
        return;
      }
      case "strings": {
        const c = sourceText(lvl, cmd, plain[0] || "");
        if (c === null) return;
        out((c.match(/[\x20-\x7e]{4,}/g) || []).join("\n") || "(nenhum texto legível)");
        return;
      }
      case "md5sum": {
        if (!plain.length) { out("Uso: md5sum <arquivos>   (ex: md5sum *.conf)", "line-err"); return; }
        const rows = [];
        for (const n of expandAll(lvl, plain)) {
          const c = readFile(lvl, n);
          if (c === null) { fileNotFound(lvl, n); return; }
          rows.push(`${LV.md5(c)}  ${n}`);
        }
        out(rows.join("\n"));
        return;
      }
      case "certutil": {
        const k = args.findIndex((a) => /^-hashfile$/i.test(a));
        const n = cleanArg(args[k + 1] || "");
        if (k < 0 || !n) { out("Uso: certutil -hashfile <arquivo> MD5", "line-err"); return; }
        const c = readFile(lvl, n);
        if (c === null) { fileNotFound(lvl, n); return; }
        out(`Hash MD5 de ${n}:\n${LV.md5(c)}\nCertUtil: -hashfile comando concluído com êxito.`);
        return;
      }
      case "du": cmdDu(lvl, flags, plain); return;
      case "which":
      case "where":
        cmdWhich(lvl, cmd, plain, flags);
        return;
      case "crontab":
        if (!flags.includes("-l")) { out("Uso: crontab -l   (lista as tarefas agendadas)", "line-err"); return; }
        out(lvl.cron && !run.session ? lvl.cron : "no crontab for " + (run.session ? run.session.user : "op"), lvl.cron && !run.session ? "line-out" : "line-dim");
        return;
      case "date": cmdDate(args); return;
      case "man": cmdMan(arg1); return;

      case "uname":
        out(run.session ? "Linux 6.8.0-cmdzero x86_64" : "CMD-ZERO-BSD 14.2-RELEASE amd64");
        return;

      case "id":
      case "whoami":
        if (run.session) out(cmd === "id" ? `uid=1001(${run.session.user}) gid=1001(${run.session.user})` : run.session.user);
        else out(cmd === "id" ? `uid=1000(${state.name}) gid=1000(operadores)` : state.name);
        return;

      case "open":
        out("[open] Nada para abrir aqui. Use cat para ler arquivos.");
        return;

      default:
        out(`Comando não reconhecido: '${cmd}'. Digite 'help'.`, "line-err");
        return;
    }
    // cd e exit chegam aqui: atualiza prompt e atalhos
    refreshPromptAndChips();
  }

  // ===================== Resposta, recompensas e conquistas =====================
  const normalizeKey = (str) => String(str || "").trim().toUpperCase().replace(/\s+/g, " ");

  function validateAnswer(raw, inline) {
    const lvl = getLevel();
    const norm = normalizeKey(raw).replace(/^(CHAVE EXATA|RESPOSTA)\s*:\s*/, "");
    if (!norm) {
      appendLine("Digite a resposta antes de enviar.", "line-warn");
      return;
    }
    const target = normalizeKey(lvl.answer);
    if (norm === target) {
      onSolved(lvl);
      return;
    }

    run.wrong++;
    SFX.err();
    const cleanInput = norm.replace(/[-_\s]/g, "");
    const cleanTarget = target.replace(/[-_\s]/g, "");
    const targetParts = target.split(/[-_]/).filter(Boolean);
    if (cleanInput === cleanTarget) {
      appendLine(`[QUASE] Os caracteres estão certos! Confira os separadores: formato ${lvl.format}.`, "line-warn");
      showToast("Quase! Veja o separador");
    } else if (targetParts.length >= 2 && targetParts.some((p) => p.length >= 2 && norm === p)) {
      appendLine(`[PERTO] Essa parte está certa, mas falta montar o formato completo: ${lvl.format}.`, "line-warn");
      showToast("Perto! Falta completar");
    } else if (cleanInput.length >= 3 && cleanTarget.includes(cleanInput)) {
      appendLine("[PERTO] Isso faz parte da resposta, mas está incompleto.", "line-warn");
      showToast("Perto!");
    } else {
      if (inline) appendLine(`Comando inválido: '${String(raw).trim()}' não é um comando nem a resposta desta fase.`, "line-err");
      else appendLine(`[X] Resposta incorreta. Formato esperado: ${lvl.format}`, "line-err");
      showToast("Incorreto");
    }
    if (run.wrong === 3) appendLine("Travou? Toque em 'Dicas' no topo para receber uma pista.", "line-warn");
  }

  function onSolved(lvl) {
    const prev = state.solved[lvl.id];
    const hintsUsed = (state.unlockedHints[lvl.id] || []).length;
    const wrong = run.wrong;
    const stars = hintsUsed === 0 && wrong <= 1 ? 3 : hintsUsed <= 1 && wrong <= 3 ? 2 : 1;
    let gain = 0;
    const parts = [];
    if (!prev) {
      gain = REWARD.base;
      parts.push(`+${REWARD.base} base`);
      if (hintsUsed === 0) { gain += REWARD.noHints; parts.push(`+${REWARD.noHints} sem dicas`); }
      if (wrong === 0) { gain += REWARD.noErrors; parts.push(`+${REWARD.noErrors} sem erros`); }
      state.coins += gain;
      if (hintsUsed === 0) {
        state.stats.noHintStreak++;
        state.stats.bestNoHint = Math.max(state.stats.bestNoHint, state.stats.noHintStreak);
      } else {
        state.stats.noHintStreak = 0;
      }
    }
    state.solved[lvl.id] = { stars: Math.max(stars, prev ? prev.stars : 0), hints: hintsUsed, wrong, at: Date.now() };
    run.wrong = 0;
    $("hashInput").value = "";

    SFX.ok();
    appendLine(`[OK] Resposta correta! ${starStr(stars)}${gain ? `   +${gain} moedas (${parts.join(", ")})` : "   (fase repetida: sem moedas)"}`, "line-ok");
    showToast(`${starStr(stars)}  ${gain ? "+" + gain + " moedas" : "Resolvido!"}`);

    if (lvl.tier === "facil" && lvl.index === 1) finishTutorial();
    const beat = !prev && STORY[lvl.tier].beats[lvl.index];
    if (beat) appendLine(beat, "line-story");

    const tierDoneNow = !prev && LEVELS[lvl.tier].every((l) => state.solved[l.id]);
    checkAchievements();

    // Próxima fase: a primeira não resolvida depois desta (ou a seguinte)
    const nextOpen = LEVELS[lvl.tier].find((l) => l.index > lvl.index && !state.solved[l.id]);
    if (lvl.index < PER) state.currentByTier[lvl.tier] = nextOpen ? nextOpen.index : lvl.index + 1;
    saveState();
    renderUI();

    if (tierDoneNow) {
      setTimeout(() => openTierModal(lvl.tier), 900);
    } else if (lvl.index < PER) {
      setTimeout(() => { renderUI(); renderBoot(); }, 1300);
    } else {
      const missing = LEVELS[lvl.tier].filter((l) => !state.solved[l.id]).map((l) => l.index);
      if (missing.length) appendLine(`Fase ${PER} concluída! Ainda faltam neste nível: ${missing.join(", ")}.`, "line-warn");
    }
  }

  function achievementMet(a) {
    const solvedIds = Object.keys(state.solved);
    if (a.kinds) {
      return solvedIds.some((id) => {
        const [tier, n] = id.split("_");
        const l = LEVELS[tier] && LEVELS[tier][n - 1];
        return l && a.kinds.includes(l.kind);
      });
    }
    const tierDone = (t) => LEVELS[t].every((l) => state.solved[l.id]);
    switch (a.id) {
      case "primeiro": return solvedIds.length >= 1;
      case "tutorial": return state.tutorialDone;
      case "semdica5": return state.stats.bestNoHint >= 5;
      case "perfeito10": return solvedIds.filter((id) => state.solved[id].stars === 3).length >= 10;
      case "rico": return state.coins >= 300;
      case "t_facil": return tierDone("facil");
      case "t_medio": return tierDone("medio");
      case "t_dificil": return tierDone("dificil");
      case "t_mago": return tierDone("mago");
      case "arquimago": return tierDone("mago") && LEVELS.mago.every((l) => state.solved[l.id].hints === 0);
      case "lenda": return TIERS.every(tierDone);
      default: return false;
    }
  }

  function checkAchievements() {
    const fresh = ACHIEVEMENTS.filter((a) => !state.achievements[a.id] && achievementMet(a));
    fresh.forEach((a, k) => {
      state.achievements[a.id] = Date.now();
      setTimeout(() => {
        SFX.unlock();
        showToast(`Conquista: ${a.name}`);
        appendLine(`[CONQUISTA] ${a.name} — ${a.desc}`, "line-ok");
      }, 600 + k * 2000);
    });
    if (fresh.length) saveState();
  }

  // ===================== Autocompletar =====================
  function updateAutocomplete() {
    const inp = $("cmdInput");
    const box = $("acBox");
    const val = inp.value;
    if (!val.trim()) {
      box.classList.remove("open");
      run.acItems = [];
      return;
    }
    const lvl = getLevel();
    const parts = val.split(/\s+/);
    const out = [];

    if (parts.length === 1) {
      const q = parts[0].toLowerCase();
      getAllowedCommands().filter((c) => c.startsWith(q) && c !== q).forEach((c) => out.push({ label: c, insert: c + " ", tag: "comando" }));
    } else {
      const prefix = parts.slice(0, -1).join(" ");
      const last = parts[parts.length - 1];
      const slash = Math.max(last.lastIndexOf("/"), last.lastIndexOf("\\"));
      const dirPart = slash >= 0 ? last.slice(0, slash + 1) : "";
      const base = last.slice(slash + 1).toLowerCase();
      const dir = findDir(lvl, dirPart || ".");
      if (dir !== null) {
        dirEntries(lvl, dir)
          .filter((e) => e.name.toLowerCase().startsWith(base) && (base.startsWith(".") || !e.name.startsWith(".") || base.length > 0))
          .forEach((e) => {
            const full = `${prefix} ${dirPart}${e.name}${e.dir ? "/" : ""}`;
            out.push({ label: full, insert: full, tag: e.dir ? "pasta" : "arquivo" });
          });
      }
      const p0 = parts[0].toLowerCase();
      if ((["pkg", "apt", "brew", "winget"].includes(p0) && (parts[1] || "").toLowerCase() === "install") || (p0 === "install" && parts.length === 2)) {
        Object.keys(INSTALLABLE_PKGS).filter((p) => p.startsWith(last.toLowerCase())).forEach((p) => out.push({ label: `${prefix} ${p}`, insert: `${prefix} ${p}`, tag: "pacote" }));
      }
    }

    run.acItems = out.slice(0, 6);
    run.acActive = 0;
    if (!run.acItems.length) {
      box.classList.remove("open");
      return;
    }
    const frag = document.createDocumentFragment();
    run.acItems.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "ac-item" + (idx === 0 ? " active" : "");
      row.setAttribute("role", "option");
      const lab = document.createElement("span");
      lab.textContent = item.label;
      const tag = document.createElement("span");
      tag.className = "ac-tag";
      tag.textContent = item.tag;
      row.append(lab, tag);
      row.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        applyAutocomplete(idx);
      });
      frag.appendChild(row);
    });
    box.replaceChildren(frag);
    box.classList.add("open");
  }

  function applyAutocomplete(idx) {
    if (!run.acItems.length) return;
    const chosen = run.acItems[idx % run.acItems.length];
    const inp = $("cmdInput");
    inp.value = chosen.insert;
    $("acBox").classList.remove("open");
    run.acItems = [];
    if (/\/$/.test(chosen.insert)) updateAutocomplete(); // pasta: já mostra o conteúdo dela
    inp.focus();
  }

  function tabComplete() {
    if (run.acItems.length) {
      applyAutocomplete(run.acActive);
      return;
    }
    const inp = $("cmdInput");
    const q = inp.value.trim().toLowerCase();
    const match = q && getAllowedCommands().find((c) => c.startsWith(q));
    if (match) inp.value = match + " ";
    inp.focus();
  }

  // ===================== Tocar numa palavra do terminal =====================
  function tokenAt(x, y) {
    let node, off;
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (!p) return null;
      node = p.offsetNode;
      off = p.offset;
    } else if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (!r) return null;
      node = r.startContainer;
      off = r.startOffset;
    }
    if (!node || node.nodeType !== 3) return null;
    const text = node.textContent;
    const sep = (c) => /[\s,;]/.test(c);
    let a = off, b = off;
    while (a > 0 && !sep(text[a - 1])) a--;
    while (b < text.length && !sep(text[b])) b++;
    let tok = text.slice(a, b);
    const kv = tok.match(/^[A-Za-z_][\w]*=(.+)$/);
    if (kv) tok = kv[1];
    tok = tok.replace(/^[("'[]+/, "").replace(/[)"'\]:?]+$/, "").replace(/\.$/, "");
    return tok && tok.length <= 120 ? tok : null;
  }

  function insertToken(tok) {
    const target = run.lastInput === "hash" ? $("hashInput") : $("cmdInput");
    const v = target.value;
    target.value = v && !/\s$/.test(v) && run.lastInput !== "hash" ? `${v} ${tok}` : (v + tok).toUpperCase();
    if (target === $("cmdInput")) updateAutocomplete();
    if (!COARSE) target.focus();
    showToast(`+ ${tok}`);
  }

  // ===================== Modais =====================
  function openModal(id) { $(id).classList.add("open"); }
  function closeModal(id) {
    $(id).classList.remove("open");
    if (id === "loginModal") stopCam();
  }

  function openHints() {
    const lvl = getLevel();
    const unlocked = state.unlockedHints[lvl.id] || [];
    const wrap = $("hintsList");
    const frag = document.createDocumentFragment();
    lvl.hints.forEach((txt, idx) => {
      const card = document.createElement("div");
      card.className = "hint-card";
      if (unlocked.includes(idx)) {
        card.textContent = `Dica ${idx + 1}: ${txt}`;
      } else if (idx === unlocked.length) {
        card.textContent = `Dica ${idx + 1} — ${HINT_COSTS[idx]} moedas (você tem ${state.coins})`;
        const b = document.createElement("button");
        b.className = "btn primary";
        b.type = "button";
        b.style.marginTop = "6px";
        b.style.display = "block";
        b.textContent = "Desbloquear";
        b.addEventListener("click", () => {
          if (state.coins < HINT_COSTS[idx]) {
            showToast("Moedas insuficientes");
            SFX.err();
            return;
          }
          state.coins -= HINT_COSTS[idx];
          state.unlockedHints[lvl.id] = [...unlocked, idx];
          SFX.coin();
          saveState();
          renderUI();
          openHints();
        });
        card.appendChild(b);
      } else {
        card.textContent = `Dica ${idx + 1} — desbloqueie a anterior primeiro.`;
        card.style.opacity = "0.6";
      }
      frag.appendChild(card);
    });
    wrap.replaceChildren(frag);
    openModal("hintsModal");
  }

  let helpStep = 0;
  function openHelp(step) {
    helpStep = step || 0;
    const s = HELP_STEPS[helpStep];
    $("helpTitle").textContent = s.t;
    $("helpBody").textContent = s.b;
    $("btnNextHelp").textContent = helpStep < HELP_STEPS.length - 1 ? "Próximo" : "Entendi";
    openModal("helpModal");
  }

  function renderMenu() {
    $("osSelect").value = state.osMode;
    $("btnTheme").textContent = `Tema: ${THEME_NAMES[state.theme]}`;
    $("fontLabel").textContent = `${Math.round(state.fontScale * 100)}%`;
    $("btnSound").textContent = `Som: ${state.sound ? "ligado" : "desligado"}`;
    $("btnClassic").textContent = `Terminal clássico: ${state.classic ? "ligado" : "desligado"}`;
    const got = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
    $("achCount").textContent = `(${got}/${ACHIEVEMENTS.length})`;
    const frag = document.createDocumentFragment();
    ACHIEVEMENTS.forEach((a) => {
      const d = document.createElement("div");
      d.className = "ach" + (state.achievements[a.id] ? " got" : "");
      const b = document.createElement("b");
      b.textContent = (state.achievements[a.id] ? "✔ " : "") + a.name;
      d.append(b, document.createTextNode(a.desc));
      frag.appendChild(d);
    });
    $("achList").replaceChildren(frag);
  }

  function openTierModal(tier) {
    const lv = LEVELS[tier];
    const stars = lv.reduce((a, l) => a + (state.solved[l.id] ? state.solved[l.id].stars : 0), 0);
    const noHint = lv.filter((l) => state.solved[l.id] && state.solved[l.id].hints === 0).length;
    const perfect = lv.filter((l) => state.solved[l.id] && state.solved[l.id].stars === 3).length;
    const next = TIERS[TIERS.indexOf(tier) + 1];
    $("tierTitle").textContent = `Nível ${TIER_LABELS[tier]} concluído!`;
    $("tierStory").textContent = STORY[tier].outro;
    const cells = [[`★ ${stars}/${PER * 3}`, "estrelas"], [`${perfect}/${PER}`, "fases perfeitas"], [`${noHint}/${PER}`, "sem dicas"], [`◎ ${state.coins}`, "moedas"]];
    $("tierSummary").replaceChildren(...cells.map(([v, l]) => {
      const d = document.createElement("div");
      const b = document.createElement("b");
      b.textContent = v;
      d.append(b, document.createTextNode(l));
      return d;
    }));
    $("btnNextTier").textContent = next ? `Ir para ${TIER_LABELS[next]}` : "Fechar";
    $("btnNextTier").onclick = () => {
      closeModal("tierModal");
      if (next) {
        state.tier = next;
        saveState();
      }
      renderUI();
      renderBoot();
    };
    $("btnShare").onclick = () => shareResult(tier, stars);
    SFX.unlock();
    openModal("tierModal");
  }

  async function shareResult(tier, stars) {
    const url = /^https?:/.test(location.protocol) ? location.origin + location.pathname : "";
    const text = `Concluí o nível ${TIER_LABELS[tier]} do CMD-ZERO com ★${stars}/${PER * 3}!${url ? " Jogue também: " + url : ""}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "CMD-ZERO", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      showToast("Texto copiado! Cole onde quiser.");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      appendLine(text, "line-out");
      showToast("Copie o texto do terminal");
    }
  }

  // ----- Perfil -----
  let camStream = null;
  function stopCam() {
    if (camStream) camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
    $("camArea").style.display = "none";
  }

  function syncLoginPreview() {
    $("loginAvatarPreview").textContent = state.avatar;
    const img = $("loginPhotoPreview");
    if (state.photoData) {
      img.src = state.photoData;
      img.style.display = "block";
    } else {
      img.style.display = "none";
    }
  }

  function openProfile() {
    const grid = $("avatarGrid");
    const frag = document.createDocumentFragment();
    AVATARS.forEach((av) => {
      const d = document.createElement("button");
      d.type = "button";
      d.className = "avatar-opt" + (state.avatar === av && !state.photoData ? " active" : "");
      d.textContent = av;
      d.addEventListener("click", () => {
        state.avatar = av;
        state.photoData = "";
        grid.querySelectorAll(".avatar-opt").forEach((x) => x.classList.remove("active"));
        d.classList.add("active");
        syncLoginPreview();
      });
      frag.appendChild(d);
    });
    grid.replaceChildren(frag);
    $("loginNickInput").value = state.name;
    syncLoginPreview();
    openModal("loginModal");
  }

  function squareThumb(src, sw, sh) {
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    const side = Math.min(sw, sh);
    c.getContext("2d").drawImage(src, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, 96, 96);
    return c.toDataURL("image/jpeg", 0.8);
  }

  // ----- Progresso: exportar / importar / reiniciar -----
  function exportProgress() {
    flushSave();
    const data = JSON.stringify({ app: "cmd-zero", exportedAt: new Date().toISOString(), state }, null, 1);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = `cmd-zero-progresso-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    showToast("Progresso exportado");
  }

  function importProgress(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!obj || obj.app !== "cmd-zero" || typeof obj.state !== "object") throw new Error("formato");
        if (obj.state.levelsVersion !== LEVELS_VERSION) throw new Error("versão");
        applyNewState(sanitizeState(obj.state));
        showToast("Progresso importado!");
        closeModal("menuModal");
      } catch (e) {
        showToast(e.message === "versão" ? "Arquivo de outra versão do jogo" : "Arquivo inválido");
      }
    };
    reader.readAsText(file);
  }

  function applyNewState(s) {
    state = s;
    LEVELS = LV.buildLevels(state.seed);
    run.levelId = "";
    run.histIndex = state.history.length;
    nodeSelectSig = "";
    chipsSig = "";
    flushSave();
    renderUI();
    renderBoot();
    renderMenu();
  }

  let resetArmed = 0;
  function resetProgress() {
    const btn = $("btnReset");
    if (Date.now() - resetArmed > 4000) {
      resetArmed = Date.now();
      btn.textContent = "Toque de novo para confirmar";
      setTimeout(() => { btn.textContent = "Reiniciar tudo"; }, 4000);
      return;
    }
    resetArmed = 0;
    btn.textContent = "Reiniciar tudo";
    const keep = { name: state.name, avatar: state.avatar, photoData: state.photoData, theme: state.theme, sound: state.sound, fontScale: state.fontScale, osMode: state.osMode, classic: state.classic };
    applyNewState(Object.assign(defaultState(), keep));
    closeModal("menuModal");
    showToast("Progresso reiniciado");
  }

  // ----- Tela cheia e modo imersivo -----
  // A tela cheia é pedida na página inteira (não só em #appRoot): menus, dicas e avisos ficam
  // fora de #appRoot e sumiriam, porque só o elemento em tela cheia e seus filhos aparecem.
  // Modo imersivo = tela cheia + só o terminal (sem topo, status e atalhos).
  const realFsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isPseudoFs = () => $("appRoot").classList.contains("pseudo-fullscreen");
  const isFullscreen = () => !!realFsEl() || isPseudoFs();
  const isImmersive = () => document.body.classList.contains("immersive");

  function syncViewMode() {
    const fs = isFullscreen();
    if (!fs) document.body.classList.remove("immersive");
    $("appRoot").classList.toggle("fs-full", fs);
    $("btnFullscreen").textContent = fs && !isImmersive() ? "Sair da tela cheia" : "Tela cheia";
    $("btnImmersive").textContent = isImmersive() ? "Sair do modo imersivo" : "Modo imersivo";
    const scr = $("consoleScreen");
    requestAnimationFrame(() => { scr.scrollTop = scr.scrollHeight; });
  }

  function enterFullscreen(immersive) {
    document.body.classList.toggle("immersive", !!immersive);
    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (immersive) showToast("Modo imersivo: Esc ou ✕ para sair");
    if (!realFsEl() && !isPseudoFs()) {
      if (request) {
        // Assíncrono: só sincroniza depois da resposta, senão o imersivo é desligado antes da tela cheia entrar
        Promise.resolve(request.call(root))
          .then(() => { if (!realFsEl()) $("appRoot").classList.add("pseudo-fullscreen"); })
          .catch(() => $("appRoot").classList.add("pseudo-fullscreen"))
          .then(syncViewMode);
        return;
      }
      $("appRoot").classList.add("pseudo-fullscreen"); // navegadores sem Fullscreen API (ex: iPhone)
    }
    syncViewMode();
  }

  function exitFullscreen() {
    document.body.classList.remove("immersive");
    $("appRoot").classList.remove("pseudo-fullscreen");
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (realFsEl() && exit) Promise.resolve(exit.call(document)).catch(() => {});
    syncViewMode();
  }

  // Mesmo modo ativo = sai; outro modo = troca para ele
  function toggleFullscreen(immersive) {
    if (isFullscreen() && isImmersive() === !!immersive) exitFullscreen();
    else enterFullscreen(immersive);
  }

  document.addEventListener("fullscreenchange", () => { if (!realFsEl()) $("appRoot").classList.remove("pseudo-fullscreen"); syncViewMode(); });
  document.addEventListener("webkitfullscreenchange", syncViewMode);

  // ===================== Eventos =====================
  const cmdInp = $("cmdInput");
  cmdInp.addEventListener("input", () => { if (!run.pending) updateAutocomplete(); });
  cmdInp.addEventListener("focus", () => { run.lastInput = "cmd"; });
  $("hashInput").addEventListener("focus", () => { run.lastInput = "hash"; });
  // Resposta sempre em maiúsculas, mantendo a posição do cursor
  $("hashInput").addEventListener("input", (e) => {
    const el = e.target;
    const up = el.value.toUpperCase();
    if (up === el.value) return;
    const a = el.selectionStart;
    const b = el.selectionEnd;
    el.value = up;
    try { el.setSelectionRange(a, b); } catch (err) {}
  });
  [cmdInp, $("hashInput")].forEach((el) => el.addEventListener("keydown", (e) => { if (e.key.length === 1) SFX.key(); }));

  // Rolagem do terminal pelo teclado, como num terminal real
  function scrollConsole(e) {
    const scr = $("consoleScreen");
    const page = scr.clientHeight * 0.85;
    const line = 20;
    let dy = 0;
    if (e.key === "PageUp") dy = -page;
    else if (e.key === "PageDown") dy = page;
    else if (e.shiftKey && e.key === "ArrowUp") dy = -line * 3;
    else if (e.shiftKey && e.key === "ArrowDown") dy = line * 3;
    else if (e.ctrlKey && e.key === "Home") dy = -scr.scrollHeight;
    else if (e.ctrlKey && e.key === "End") dy = scr.scrollHeight;
    if (!dy) return false;
    e.preventDefault();
    scr.scrollBy({ top: dy });
    return true;
  }
  $("hashInput").addEventListener("keydown", scrollConsole);

  cmdInp.addEventListener("keydown", (e) => {
    if (scrollConsole(e)) return;
    // Digitando a senha do ssh: sem histórico nem autocompletar; Esc cancela
    if (run.pending) {
      if (e.key === "Escape" || (e.ctrlKey && e.key.toLowerCase() === "c")) {
        e.preventDefault();
        cancelPassword();
      } else if (e.key === "Tab" || e.key === "ArrowUp" || e.key === "ArrowDown") e.preventDefault();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      tabComplete();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if ($("acBox").classList.contains("open") && run.acItems.length > 1) {
        e.preventDefault();
        run.acActive = (run.acActive + (e.key === "ArrowDown" ? 1 : run.acItems.length - 1)) % run.acItems.length;
        $("acBox").querySelectorAll(".ac-item").forEach((r, k) => r.classList.toggle("active", k === run.acActive));
        return;
      }
      if (!state.history.length) return;
      e.preventDefault();
      run.histIndex = e.key === "ArrowUp" ? Math.max(0, run.histIndex - 1) : Math.min(state.history.length, run.histIndex + 1);
      cmdInp.value = state.history[run.histIndex] || "";
    } else if (e.key === "Escape") {
      $("acBox").classList.remove("open");
    }
  });
  cmdInp.addEventListener("blur", () => setTimeout(() => $("acBox").classList.remove("open"), 150));

  $("cmdForm").addEventListener("submit", (e) => {
    e.preventDefault();
    $("acBox").classList.remove("open");
    run.acItems = [];
    const v = cmdInp.value;
    cmdInp.value = "";
    runCommand(v);
  });

  $("hashForm").addEventListener("submit", (e) => {
    e.preventDefault();
    validateAnswer($("hashInput").value);
  });

  $("btnPaste").addEventListener("click", async () => {
    try {
      const t = await navigator.clipboard.readText();
      $("hashInput").value = t.trim().toUpperCase();
      run.lastInput = "hash";
    } catch (e) {
      showToast("Sem permissão: segure no campo e escolha Colar");
    }
  });

  $("quickCmds").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    if (b.dataset.insert === "TAB") {
      tabComplete();
      return;
    }
    runCommand(b.dataset.cmd);
  });

  $("consoleScreen").addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("#cmdForm")) return; // clique no próprio prompt (terminal clássico)
    const sel = window.getSelection();
    if (sel && sel.toString()) return;
    const tok = tokenAt(e.clientX, e.clientY);
    if (tok) insertToken(tok);
    else if (state.classic && e.target.id !== "cmdInput") $("cmdInput").focus({ preventScroll: true });
  });

  $("tierSelect").addEventListener("change", (e) => {
    state.tier = e.target.value;
    saveState();
    renderUI();
    renderBoot();
  });

  $("nodeSelect").addEventListener("change", (e) => {
    const n = parseInt(e.target.value, 10);
    if (!isNaN(n)) {
      state.currentByTier[state.tier] = n;
      saveState();
      renderUI();
      renderBoot();
    }
  });

  $("btnHints").addEventListener("click", openHints);
  $("btnMenu").addEventListener("click", () => { renderMenu(); openModal("menuModal"); });
  $("btnProfile").addEventListener("click", openProfile);
  $("btnHelp").addEventListener("click", () => { closeModal("menuModal"); openHelp(0); });
  $("btnNextHelp").addEventListener("click", () => {
    if (helpStep < HELP_STEPS.length - 1) openHelp(helpStep + 1);
    else closeModal("helpModal");
  });
  $("btnTutorial").addEventListener("click", () => {
    state.tutorialDone = false;
    state.tutorialStep = 0;
    state.tier = "facil";
    state.currentByTier.facil = 1;
    saveState();
    closeModal("menuModal");
    renderUI();
    renderBoot();
  });
  $("coachSkip").addEventListener("click", () => {
    finishTutorial();
    renderQuickChips();
    renderBoot();
  });
  $("btnFullscreen").addEventListener("click", () => { closeModal("menuModal"); toggleFullscreen(false); });
  $("btnImmersive").addEventListener("click", () => { closeModal("menuModal"); toggleFullscreen(true); });
  $("btnImmHints").addEventListener("click", openHints);
  $("btnImmMenu").addEventListener("click", () => { renderMenu(); openModal("menuModal"); });
  $("btnImmExit").addEventListener("click", exitFullscreen);
  $("osSelect").addEventListener("change", (e) => {
    state.osMode = e.target.value;
    saveState();
    renderUI();
    appendLine(`SO selecionado: ${state.osMode.toUpperCase()}`, "line-ok");
  });
  $("btnTheme").addEventListener("click", () => {
    state.theme = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length];
    saveState();
    renderUI();
    renderMenu();
  });
  const setFont = (d) => {
    state.fontScale = Math.round(Math.min(1.4, Math.max(0.8, state.fontScale + d)) * 10) / 10;
    saveState();
    renderUI();
    renderMenu();
  };
  $("btnFontUp").addEventListener("click", () => setFont(0.1));
  $("btnFontDown").addEventListener("click", () => setFont(-0.1));
  $("btnClassic").addEventListener("click", () => {
    state.classic = !state.classic;
    saveState();
    renderUI();
    renderMenu();
    appendLine(state.classic
      ? "Terminal clássico ligado: digite os comandos aqui mesmo. Para responder, digite a resposta como se fosse um comando (ex: PALAVRA-123)."
      : "Terminal clássico desligado: comandos na barra de baixo, resposta na barra de resposta.", "line-dim");
  });
  $("btnSound").addEventListener("click", () => {
    state.sound = !state.sound;
    SFX.setEnabled(state.sound);
    if (state.sound) SFX.coin();
    saveState();
    renderMenu();
  });
  $("btnExport").addEventListener("click", exportProgress);
  $("importFile").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) importProgress(f);
    e.target.value = "";
  });
  $("btnReset").addEventListener("click", resetProgress);

  // Perfil
  $("btnOpenCam").addEventListener("click", async () => {
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      $("camVideo").srcObject = camStream;
      $("camArea").style.display = "flex";
    } catch (e) {
      showToast("Câmera indisponível");
    }
  });
  $("btnCloseCam").addEventListener("click", stopCam);
  $("btnSnap").addEventListener("click", () => {
    const v = $("camVideo");
    state.photoData = squareThumb(v, v.videoWidth || 96, v.videoHeight || 96);
    stopCam();
    syncLoginPreview();
    showToast("Foto capturada");
  });
  $("galleryFile").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      state.photoData = squareThumb(img, img.width, img.height); // reduz para 96x96: fotos grandes estouravam o localStorage
      URL.revokeObjectURL(url);
      syncLoginPreview();
      showToast("Imagem selecionada");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast("Imagem inválida");
    };
    img.src = url;
    e.target.value = "";
  });
  $("btnSaveLogin").addEventListener("click", () => {
    state.name = $("loginNickInput").value.trim().slice(0, 20) || "Operador";
    saveState();
    renderUI();
    closeModal("loginModal");
  });

  // Fechar modais: botões [data-close], clique fora e Esc
  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target === m || e.target.closest("[data-close]")) closeModal(m.id);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const open = [...document.querySelectorAll(".modal-backdrop.open")].pop();
    if (open) closeModal(open.id);
    else if (isPseudoFs()) exitFullscreen(); // tela cheia real: o navegador já sai com Esc
  });

  // Modo dev (?dev=1): segurar o logo mostra a resposta da fase
  if (DEV_MODE) {
    const brand = $("brand");
    const bar = $("holdBar");
    let timer = null;
    let raf = null;
    brand.title = "Segure para ver a resposta (dev)";
    brand.addEventListener("pointerdown", () => {
      const t0 = performance.now();
      const step = (now) => {
        bar.style.width = Math.min(100, ((now - t0) / 650) * 100) + "%";
        if (now - t0 < 650) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      timer = setTimeout(() => {
        bar.style.width = "0%";
        const lvl = getLevel();
        $("devInfo").textContent = `${TIER_LABELS[lvl.tier]} — Fase ${lvl.index} (${lvl.kind}) — semente ${state.seed}`;
        $("devSolutionBox").textContent = `Resposta: ${lvl.answer}\n\n${lvl.hints.join("\n")}`;
        openModal("devModal");
      }, 650);
    });
    const cancel = () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      bar.style.width = "0%";
    };
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => brand.addEventListener(ev, cancel));
    $("btnFillSolution").addEventListener("click", () => {
      $("hashInput").value = getLevel().answer;
      closeModal("devModal");
    });
  }

  // Ajusta a altura quando o teclado virtual abre (iOS não atualiza 100dvh)
  if (window.visualViewport) {
    const fit = () => { $("appRoot").style.height = window.visualViewport.height + "px"; };
    visualViewport.addEventListener("resize", fit);
    fit();
  }

  // ===================== PWA: instalar e funcionar offline =====================
  let deferredInstall = null;
  const isStandalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function showInfo(title, body) {
    $("helpTitle").textContent = title;
    $("helpBody").textContent = body;
    helpStep = HELP_STEPS.length - 1; // o botão vira "Entendi" e fecha
    $("btnNextHelp").textContent = "Entendi";
    openModal("helpModal");
  }

  function renderInstall() {
    const btn = $("btnInstall");
    btn.textContent = isStandalone() ? "App instalado ✔" : "Instalar app";
    btn.classList.toggle("primary", !!deferredInstall && !isStandalone());
  }

  async function installApp() {
    if (isStandalone()) {
      showToast("Você já está usando o app instalado");
      return;
    }
    if (deferredInstall) {
      deferredInstall.prompt();
      const choice = await deferredInstall.userChoice.catch(() => null);
      deferredInstall = null;
      renderInstall();
      if (choice && choice.outcome === "accepted") showToast("Instalando o CMD-ZERO...");
      return;
    }
    closeModal("menuModal");
    if (!/^https?:$/.test(location.protocol)) {
      showInfo("Instalar app", "Para instalar, abra o jogo pelo site (https://ederdandan.github.io/enigma-cmd/). Aberto direto do arquivo não dá para instalar.");
    } else if (isIOS) {
      showInfo("Instalar no iPhone / iPad", "1) Abra o jogo no Safari.\n2) Toque em Compartilhar (o quadrado com a seta para cima).\n3) Escolha \"Adicionar à Tela de Início\" e confirme.\n\nO CMD-ZERO vai aparecer como um app e funciona offline.");
    } else {
      showInfo("Instalar app", "Abra o menu do navegador (⋮) e escolha \"Instalar CMD-ZERO\" ou \"Adicionar à tela inicial\". No computador também aparece um ícone de instalar na barra de endereço.\n\nObs: o Firefox de computador não instala apps; use Chrome, Edge ou Safari.");
    }
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // guarda o pedido para o botão do menu
    deferredInstall = e;
    renderInstall();
    if (!state.installHintShown) {
      state.installHintShown = true;
      saveState();
      appendLine("Dica: dá para instalar o CMD-ZERO como app e jogar offline (Menu ⚙ > Instalar app).", "line-dim");
    }
  });
  window.addEventListener("appinstalled", () => {
    deferredInstall = null;
    renderInstall();
    showToast("CMD-ZERO instalado!");
  });
  $("btnInstall").addEventListener("click", installApp);
  renderInstall();

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    const hadController = !!navigator.serviceWorker.controller;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").then((reg) => {
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            // Só avisa se já havia uma versão antiga controlando a página
            if (nw.state === "activated" && hadController) {
              appendLine("Nova versão do CMD-ZERO baixada. Recarregue a página para usar.", "line-warn");
              showToast("Nova versão: recarregue a página");
            }
          });
        });
      }).catch(() => {});
    });
  }

  // ===================== Início =====================
  renderUI();
  renderBoot();
  checkAchievements();

  // Ganchos para os testes automáticos (tests/e2e.html)
  window.__CZ = {
    get state() { return state; },
    get levels() { return LEVELS; },
    get cwd() { return run.cwd; },
    runCommand, validateAnswer, renderUI, renderBoot, applyNewState, sanitizeState, defaultState,
    go(tier, n) { state.tier = tier; state.currentByTier[tier] = n; renderUI(); renderBoot(); }
  };
})();
