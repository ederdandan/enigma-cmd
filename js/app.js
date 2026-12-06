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
      b: "Cada fase ensina um comando novo. Digite help: o topo mostra o manual do que é novo NESTA FASE (como usar, sem entregar a resposta). man <comando> mostra o manual de um comando. Pipes encadeiam ferramentas: cat dados.b64 | base64 -d. Atalho: toque numa palavra do terminal (no computador, Ctrl+clique) para colocá-la na barra."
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
    prevCwd: undefined, // cd -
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
      run.prevCwd = undefined;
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
    run.prevCwd = undefined;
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
      appendLine(`Comece com '${c.ls}' para listar e '${c.read} <arquivo>' para ler. ${COARSE ? "Toque" : "Ctrl+clique"} numa palavra do terminal para usá-la.`, "line-dim");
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
      "  <comando> --help   as opções que funcionam (ex: cut --help; Windows: findstr /?)",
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
  function longRow(lvl, name, v, isDir, human) {
    const sz = (n) => (human ? humanSize(n) : String(n)).padStart(7);
    if (isDir) return `drwxr-xr-x  ${sz(0)}  ${name}/`;
    if (isObj(v) && v.link) return `lrwxrwxrwx  ${sz(v.link.length)}  ${name} -> ${v.link}`;
    const mode = (isObj(v) && v.mode) || "-rw-r--r--";
    return `${mode}  ${sz(entrySize(v))}  ${name}`;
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

  function cmdPing(lvl, O) {
    const target = O.pos[0];
    if (!target) { out("Uso: ping <host>   (-c N no Linux, -n N no Windows)", "line-err"); return; }
    const raw = O.o.c ?? O.o.n;
    let n = 4;
    if (raw !== undefined) {
      n = Number(raw);
      if (!Number.isInteger(n) || n < 1) { out(`ping: número de pacotes inválido: '${raw}'`, "line-err"); return; }
      n = Math.min(10, n);
    }
    const h = resolveHost(lvl, target);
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
  // nslookup [-type=TXT] <nome|IP> | dig [TXT] [+short] [-x IP] <nome> | host [-t TXT] <nome>
  function cmdLookup(lvl, cmd, args) {
    let type = "A", short = false;
    const rest = [];
    for (let k = 0; k < args.length; k++) {
      const a = args[k];
      const m = a.match(/^-(?:type|q|query|querytype)=(\w+)$/i);
      if (cmd === "dig" && a === "+short") short = true;
      else if (cmd === "dig" && a === "-x") { if (args[k + 1]) rest.push(args[++k]); }
      else if (cmd === "dig" && /^[+-]/.test(a) && a !== "-t") { out(`dig: opção não suportada no jogo: '${a}'   (use +short, -x <IP> ou o tipo: dig TXT <nome>)`, "line-err"); return; }
      else if (m) type = m[1].toUpperCase();
      else if (a === "-t" && args[k + 1]) type = args[++k].toUpperCase();
      else if (/^(TXT|A|CNAME|MX)$/i.test(a) && cmd !== "nslookup") type = a.toUpperCase();
      else if (!a.startsWith("-")) rest.push(a);
    }
    const target = rest[0];
    if (!target) { out("Uso: nslookup [-type=TXT] <nome ou IP>   |   dig TXT <nome>   |   dig -x <IP>", "line-err"); return; }
    const h = resolveHost(lvl, target);
    const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(target);
    if (short) {
      if (!h) { out("(sem resposta)", "line-dim"); return; }
      if (type === "TXT") { const t = h.txt || []; if (t.length) out(t.map((x) => `"${x}"`).join("\n")); else out("(sem resposta)", "line-dim"); return; }
      if (isIp) { out(`${hostLabel(h)}.`); return; }
      out((h.cname && h.cname.toLowerCase() === target.toLowerCase() ? `${h.names[0]}.\n` : "") + h.ip);
      return;
    }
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
    if (isIp) {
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

  function cmdNetstat(lvl, O) {
    const o = (O && O.o) || {};
    let conns = (lvl.net && lvl.net.conns) || [
      { proto: "tcp", local: "0.0.0.0:22", remote: "0.0.0.0:*", state: "LISTEN" },
      { proto: "tcp", local: `${localIp(lvl)}:22`, remote: "10.0.0.5:51122", state: "ESTABLISHED" }
    ];
    if (o.l) conns = conns.filter((c) => c.state === "LISTEN");
    if (o.t && !o.u) conns = conns.filter((c) => c.proto.startsWith("tcp"));
    if (o.u && !o.t) conns = conns.filter((c) => c.proto.startsWith("udp"));
    const showPid = o.p || o.o;
    // processo dono da porta local: o serviço conhecido daquela porta, se estiver rodando
    const SVC = { 22: "sshd", 80: "nginx", 443: "nginx", 53: "named" };
    const pidOf = (c) => {
      const svc = SVC[c.local.split(":").pop()];
      const p = svc && curProcs(lvl).find((x) => x.cmd.includes(svc));
      return p ? (o.o ? String(p.pid) : `${p.pid}/${svc}`) : "-";
    };
    if (!conns.length) { out("(nenhuma conexão com esse filtro)", "line-dim"); return; }
    out([`Proto  Endereço local           Endereço externo         Estado${showPid ? "        " + (o.o ? "PID" : "PID/Programa") : ""}`,
      ...conns.map((c) => `${c.proto.padEnd(6)} ${c.local.padEnd(24)} ${c.remote.padEnd(24)} ${showPid ? c.state.padEnd(13) + " " + pidOf(c) : c.state}`)].join("\n"));
  }

  // MAC estável derivado do IP, para máquinas sem MAC definido
  const macOf = (h) => h.mac || h.ip.split(".").map((n) => (Number(n) * 37 + 11) % 256).concat([0x5c, 0x1a]).map((n) => n.toString(16).padStart(2, "0")).join(":");

  // -p: "22,80", "1-1000", "-" (todas)
  function parsePorts(spec) {
    if (spec === "-") return { test: () => true, list: null };
    const parts = String(spec).split(",");
    const ranges = [];
    for (const p of parts) {
      const m = p.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) return null;
      const a = +m[1], b = m[2] ? +m[2] : a;
      if (a < 1 || b > 65535 || b < a) return null;
      ranges.push([a, b]);
    }
    const list = ranges.every(([a, b]) => a === b) ? ranges.map(([a]) => a) : null;
    return { test: (x) => ranges.some(([a, b]) => x >= a && x <= b), list };
  }
  function cmdNmap(lvl, O) {
    const target = O.pos[0];
    if (!target) { out("Uso: nmap [-p portas] [-sV] <host>", "line-err"); return; }
    let sel = null;
    if (O.o.p !== undefined) {
      sel = parsePorts(O.o.p);
      if (!sel) { out(`nmap: lista de portas inválida: '${O.o.p}'   (ex: -p 22,80   -p 1-1000   -p-)`, "line-err"); return; }
    }
    const h = resolveHost(lvl, target);
    if (!h) { out(`Falha ao resolver "${target}".`, "line-err"); return; }
    const head = `Nmap scan report for ${hostLabel(h)} (${h.ip})`;
    if (!isUp(h)) { out(`${head}\nNote: Host parece estar desligado ou inacessível desta rede.`, "line-warn"); return; }
    const open = h.ports || {};
    const ver = (p) => (O.o.sV ? "  " + String((open[p] && (open[p].banner || "").split("\n")[0]) || "").trim() : "");
    let ports = Object.keys(open).map(Number).sort((a, b) => a - b);
    let rows;
    if (sel && sel.list) {
      // portas pedidas uma a uma: mostra também as fechadas
      rows = sel.list.map((p) => (open[p] ? `${(p + "/tcp").padEnd(11)} open    ${open[p].svc}${ver(p)}` : `${(p + "/tcp").padEnd(11)} closed  desconhecido`));
    } else {
      if (sel) ports = ports.filter(sel.test);
      if (!ports.length) { out(`${head}\nTodas as portas verificadas estão fechadas.`); return; }
      rows = ports.map((p) => `${(p + "/tcp").padEnd(11)} open    ${open[p].svc}${ver(p)}`);
    }
    out([head, `PORTA       ESTADO  SERVIÇO${O.o.sV ? "  VERSÃO" : ""}`, ...rows].join("\n"));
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

  function cmdCurl(lvl, O, isWget) {
    const o = O.o;
    const url = O.pos[0];
    const tool = isWget ? "wget" : "curl";
    if (!url) { out(`Uso: ${tool} http://<host>/<caminho>   (${tool} --help)`, "line-err"); return; }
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
    const status = key ? "200 OK" : "404 Not Found";
    const hk = h.headers && Object.keys(h.headers).find((k) => k.toLowerCase() === path.toLowerCase());
    const hd = Object.assign({ Server: "nginx", "Content-Type": "text/html; charset=utf-8", "Content-Length": String(body.length) }, hk ? h.headers[hk] : {});
    const headLines = [`HTTP/1.1 ${status}`, ...Object.entries(hd).map(([k, v]) => `${k}: ${v}`)];
    if (o.v) {
      out([`*   Trying ${h.ip}:${port}...`, `* Connected to ${m[1]} (${h.ip}) port ${port}`, `> ${o.I ? "HEAD" : "GET"} ${path} HTTP/1.1`, `> Host: ${m[1]}`, "> User-Agent: curl/8.5.0", ">",
        ...headLines.map((l) => "< " + l), "<"].join("\n"), "line-dim");
    }
    if (o.I || o.i) {
      out(headLines.join("\n"));
      if (o.I) return;
    }
    if (isWget && !o.q) out(`--> GET ${path} ... ${status}`, "line-dim");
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
      run.prevCwd = undefined;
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

  // Ctrl+C: descarta o que foi digitado e mostra a linha com ^C, como o bash
  function interruptLine(answerBar) {
    if (cancelPassword()) return;
    if (answerBar) { $("hashInput").value = ""; return; }
    const inp = $("cmdInput");
    appendLine(`${getPromptLabel()} ${inp.value}^C`, "line-cmd");
    inp.value = "";
    $("acBox").classList.remove("open");
    run.acItems = [];
    run.histIndex = state.history.length;
    if (!COARSE) inp.focus({ preventScroll: true });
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
    const CL = { upper: "A-Z", lower: "a-z", digit: "0-9", alpha: "a-zA-Z", alnum: "a-zA-Z0-9", space: " \t\n" };
    return String(s)
      .replace(/\[:(\w+):\]/g, (m, n) => CL[n] ?? m)
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/(.)-(.)/g, (m, a, b) => {
        let r = "";
        for (let c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) r += String.fromCharCode(c);
        return r;
      });
  }

  function cmdTr(lvl, O) {
    const o = O.o;
    const pos = O.pos.slice();
    const need = o.d ? (o.s ? 2 : 1) : o.s ? 1 : 2;
    let file = "";
    // arquivo no fim (o tr real só lê do pipe; aqui também aceita um arquivo)
    if (pos.length > need && readFile(lvl, cleanArg(pos[pos.length - 1])) !== null) file = pos.pop();
    if (!pos.length || pos.length < need) {
      out("Uso: tr 'ABC' 'XYZ' (troca A→X, B→Y, C→Z) | tr -d 'abc' (apaga) | tr -s ' ' (junta repetidos). Use depois de um | ou com um arquivo no fim.", "line-err");
      return;
    }
    const s1 = expandSet(pos[0]);
    const s2 = pos[1] !== undefined ? expandSet(pos[1]) : "";
    const src = sourceText(lvl, "tr", file);
    if (src === null) return;
    let r = Array.from(src);
    if (o.d) r = r.filter((c) => !s1.includes(c));
    else if (pos.length > 1) r = r.map((c) => { const k = s1.indexOf(c); return k < 0 ? c : s2[Math.min(k, s2.length - 1)]; });
    if (o.s) {
      const sq = pos.length > 1 ? s2 : s1;
      r = r.filter((c, k) => !(k > 0 && c === r[k - 1] && sq.includes(c)));
    }
    out(r.join(""));
  }


  // awk (subconjunto): [padrão] { comandos } [END { comandos }]
  // padrões: /regex/, $N ~ /regex/, $N == "x" (e != > < >= <=). comandos: print, x += expr, x++, x = expr
  function cmdAwk(lvl, O) {
    const fsep = O.o.F !== undefined ? String(O.o.F).replace(/\\t/g, "\t") : null;
    const prog = O.pos[0] ?? null;
    const file = O.pos[1] || "";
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
    if (letters.includes("t")) {
      out(letters.includes("v") ? names.map((n) => `${(isObj(v.tar[n]) && v.tar[n].mode) || "-rw-r--r--"} op/op ${String(entrySize(v.tar[n])).padStart(7)} 2026-11-30 03:00 ${n}`).join("\n") : names.join("\n"));
      return;
    }
    const files = curFiles(lvl);
    const pre = run.cwd ? run.cwd + "/" : "";
    names.forEach((n) => (files[pre + n] = v.tar[n]));
    if (letters.includes("v")) out(names.join("\n"));
    else out(`(${names.length} arquivos extraídos)`, "line-dim");
    refreshPromptAndChips();
  }

  function cmdUnzip(lvl, O) {
    const o = O.o;
    const pass = o.P !== undefined ? String(o.P) : null;
    const file = cleanArg(O.pos[0] || "");
    if (!file) { out("Uso: unzip arquivo.zip | unzip -l arquivo.zip | unzip -P <senha> arquivo.zip", "line-err"); return; }
    const v = entryOf(lvl, file);
    if (!v) { fileNotFound(lvl, file); return; }
    if (!isObj(v) || !v.zip) { out(`unzip: ${file} não é um arquivo zip`, "line-err"); return; }
    const z = v.zip;
    const names = Object.keys(z.files);
    if (o.l) {
      const sizes = names.map((n) => entrySize(z.files[n]));
      out([`Archive:  ${file}`, "  Length  Name", "--------  ----", ...names.map((n, k) => `${String(sizes[k]).padStart(8)}  ${n}`), "--------  ----",
        `${String(sizes.reduce((a, b) => a + b, 0)).padStart(8)}  ${names.length} arquivo(s)`].join("\n"));
      return;
    }
    if (z.pass && pass === null) { out(`Archive:  ${file}\n[${file}] ${names[0]} password: (protegido; use unzip -P <senha> ${file})`, "line-warn"); return; }
    if (z.pass && pass !== z.pass) { out(`Archive:  ${file}\n   skipping: ${names[0]}  incorrect password`, "line-err"); return; }
    if (o.p) { out(names.map((n) => entryContent(z.files[n])).join("\n")); return; }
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
  function cmdPs(lvl, cmd, args, O) {
    if (cmd !== "tasklist") { cmdPsUnix(lvl, O); return; }
    const bad = args.find((a) => /^[/-]/.test(a));
    if (bad) { out(`ERRO: argumento/opção inválida - '${bad}'.   (tasklist não tem opções no jogo)`, "line-err"); return; }
    const procs = curProcs(lvl).slice().sort((a, b) => a.pid - b.pid);
    out(["Nome da imagem               PID    PPID   CPU%  Usuário", "========================= ====== ====== ===== ========",
      ...procs.map((p) => `${imageOf(p).padEnd(25)} ${String(p.pid).padStart(6)} ${String(p.ppid).padStart(6)} ${p.cpu.toFixed(1).padStart(5)} ${p.user}`)].join("\n"));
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

  function cmdDu(lvl, O) {
    const o = O.o;
    const kb = (bytes) => Math.max(1, Math.ceil(bytes / 1024));
    const fmt = (k) => (o.h ? (k >= 1024 ? (k / 1024).toFixed(1) + "M" : k + "K") : String(k));
    const files = curFiles(lvl);
    const rows = [];
    // percorre a pasta: arquivos (com -a) e subpastas aparecem antes da pasta que os contém
    const walk = (dir, label, show) => {
      let total = 0;
      dirEntries(lvl, dir).forEach((e) => {
        const path = dir ? `${dir}/${e.name}` : e.name;
        const lab = `${label}/${e.name}`;
        if (e.dir) total += walk(path, lab, show);
        else {
          const k = kb(entrySize(files[e.key]));
          total += k;
          if (show && o.a) rows.push(`${fmt(k)}\t${lab}`);
        }
      });
      if (show) rows.push(`${fmt(total)}\t${label}`);
      return total;
    };
    for (const t of O.pos.length ? expandAll(lvl, O.pos) : ["."]) {
      const fk = findFile(lvl, t);
      if (fk) { rows.push(`${fmt(kb(entrySize(files[fk])))}\t${t}`); continue; }
      const d = findDir(lvl, t);
      if (d === null) { out(`du: não foi possível acessar '${t}': Arquivo ou diretório inexistente`, "line-err"); continue; }
      const label = t.replace(/\/$/, "") || t;
      if (o.s) rows.push(`${fmt(walk(d, label, false))}\t${label}`);
      else walk(d, label, true);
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
  // date: data fixa do jogo; -d @N converte tempo Unix; -d "AAAA-MM-DD HH:MM:SS" +%s faz o contrário (UTC)
  function cmdDate(O) {
    let ts = Date.UTC(2026, 10, 30, 12, 0, 0) / 1000;
    const val = O.o.d;
    if (val !== undefined) {
      if (String(val).startsWith("@")) ts = Number(val.slice(1));
      else {
        const m = String(val).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
        ts = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000 : NaN;
      }
      if (!isFinite(ts)) { out(`date: data inválida '${val}'   (ex: date -d @1764471462 ou date -d "2026-11-30 03:17:42" +%s)`, "line-err"); return; }
    }
    const extra = O.pos.find((p) => !p.startsWith("+"));
    if (extra) { out(`date: operando extra '${extra}'   (para converter use date -d "${extra}")`, "line-err"); return; }
    const fmt = O.pos.find((p) => p.startsWith("+"));
    if (fmt) out(strftime(fmt.slice(1), ts));
    else out(new Date(ts * 1000).toUTCString().replace("GMT", "UTC"));
  }

  // Manual: verbetes da fase atual (help) ou de um comando (man <cmd>), com as opções que funcionam
  const phaseManual = (lvl) => (lvl.learn || []).map((c) => LV.MANUAL[c]).filter(Boolean);
  function cmdMan(word) {
    const w = String(word || "").toLowerCase();
    if (!w) { out("Uso: man <comando>   (ex: man grep). 'help' mostra o manual da fase atual.", "line-err"); return; }
    const re = new RegExp(`(^|[^a-z])${w.replace(/[^a-z0-9-]/g, "")}([^a-z]|$)`, "i");
    const hits = Object.values(LV.MANUAL).filter((t) => re.test(t));
    const opts = OPTS[w] && OPTS[w].doc.length ? optHelp(w) : "";
    if (!hits.length && !opts) { out(`Sem manual para '${word}'. Digite help para ver todos os comandos.`, "line-warn"); return; }
    out([...hits, opts].filter(Boolean).join("\n"));
  }

  // ===================== Opções dos comandos =====================
  // Cada comando lista as opções que funcionam no jogo. Opção fora da lista dá erro, como no
  // terminal real, em vez de ser ignorada sem aviso. s: opções sem valor; v: opções que recebem
  // valor; num: "-5" vale como -<num> 5; long: --nome -> letra; words: tokens inteiros (-sV);
  // win: /x do Windows -> letra; custom: o próprio comando lê as opções; doc: texto do --help.
  const NO_OPTS = { doc: [] };
  const OPTS = {
    ls: { s: "alhR1S", long: { all: "a", "human-readable": "h", recursive: "R" }, doc: [
      "-a  mostra também os ocultos (nomes que começam com .)", "-l  formato longo: permissões, tamanho e destino de links",
      "-h  tamanhos legíveis com -l (1.5K, 2.0M)", "-R  entra em todas as subpastas", "-S  do maior para o menor", "-1  um nome por linha"] },
    cat: { s: "n", long: { number: "n" }, doc: ["-n  numera as linhas"] },
    grep: { s: "ivncEFowxlrR", v: "ABCm", long: { "ignore-case": "i", "invert-match": "v", "line-number": "n", count: "c", "only-matching": "o", "word-regexp": "w", "line-regexp": "x", "files-with-matches": "l", recursive: "r", "max-count": "m", "fixed-strings": "F", "extended-regexp": "E" }, doc: [
      "-i  ignora maiúsculas/minúsculas", "-v  mostra as linhas que NÃO casam", "-n  número da linha", "-c  só conta as linhas",
      "-E  regex estendida: + ? | ( ) {n}", "-F  texto literal (. e * não são especiais)", "-o  mostra só o trecho que casou", "-w  só palavra inteira",
      "-x  só se for a linha inteira", "-l  só o nome dos arquivos que casam", "-r  procura em todas as subpastas", "-A N / -B N / -C N  N linhas depois / antes / em volta",
      "-m N  para depois de N linhas", "sem -E: ^ início, $ fim, . qualquer caractere, [abc] um deles, * repete o anterior"] },
    head: { v: "n", num: "n", long: { lines: "n" }, doc: ["-n N  as N primeiras linhas (ou só -N)", "-n -N  tudo menos as N últimas"] },
    tail: { v: "n", s: "f", num: "n", long: { lines: "n", follow: "f" }, doc: ["-n N  as N últimas linhas (ou só -N)", "-n +N  da linha N até o fim", "-f  seguir o arquivo (aqui os arquivos não crescem)"] },
    wc: { s: "lwcm", long: { lines: "l", words: "w", bytes: "c", chars: "m" }, doc: ["-l linhas   -w palavras   -c caracteres", "com vários arquivos mostra cada um e o total"] },
    sort: { s: "nru", v: "kt", win: { "/r": "r" }, long: { "numeric-sort": "n", reverse: "r", unique: "u", key: "k", "field-separator": "t" }, doc: [
      "-n  ordem numérica", "-r  ordem inversa (Windows: /r)", "-u  remove as repetidas", "-k N  pela coluna N (-k2,2 só a coluna 2; -k2n numérica)", "-t C  colunas separadas por C (ex: -t,)"] },
    uniq: { s: "cdu", long: { count: "c", repeated: "d", unique: "u" }, doc: ["-c  conta as repetições", "-d  só as repetidas", "-u  só as que aparecem uma vez", "só junta linhas iguais vizinhas: use sort antes"] },
    cut: { v: "dfc", long: { delimiter: "d", fields: "f", characters: "c" }, doc: ["-d C  separador das colunas (padrão: tab)", "-f LISTA  colunas: 2   1,3   2-4   3-", "-c LISTA  caracteres por posição: -c1   -c1-5   -c3-"] },
    tr: { s: "ds", long: { delete: "d", "squeeze-repeats": "s" }, doc: ["tr 'abc' 'xyz'  troca a→x, b→y, c→z", "-d  apaga os caracteres do conjunto", "-s  junta repetidos (tr -s ' ' junta espaços)", "faixas a-z e classes [:upper:] [:lower:] [:digit:] [:alpha:] [:alnum:] [:space:]"] },
    sed: { s: "nEr", v: "e", long: { quiet: "n", silent: "n", expression: "e", "regexp-extended": "E" }, doc: [
      "s/velho/novo/g  troca (g = todas; i = ignora maiúsculas)", "-n '5p'  só a linha 5    -n '$p'  só a última", "-n '/padrão/p'  só as linhas que casam",
      "'3d'  '/padrão/d'  apaga linhas", "'2,5p'  faixa de linhas", "-E  regex estendida", "-e  vários comandos: sed -e 's/a/b/' -e '3d'"] },
    awk: { v: "F", long: { "field-separator": "F" }, doc: ["-F C  separador das colunas", "'{print $2}'   '$3 > 10'   '/regex/ {n++} END {print n}'"] },
    base64: { s: "d", long: { decode: "d" }, doc: ["-d  decodifica (sem -d, codifica)"] },
    b64: { s: "d", long: { decode: "d" }, doc: ["b64 <texto>  decodifica Base64"] },
    unzip: { s: "lp", v: "P", doc: ["-l  lista o conteúdo (não pede senha)", "-p  mostra o conteúdo na tela, sem extrair", "-P SENHA  senha do zip"] },
    tar: { custom: true, doc: ["-tf arq.tar.gz  lista   -tvf  lista com permissões e tamanhos", "-xf arq.tar.gz  extrai   -xvf  extrai mostrando os nomes"] },
    strings: { v: "n", num: "n", long: { bytes: "n" }, doc: ["-n N  só textos com pelo menos N caracteres (padrão 4); também -N"] },
    du: { s: "hsa", long: { "human-readable": "h", summarize: "s", all: "a" }, doc: ["-s  só o total", "-h  tamanhos legíveis (K, M)", "-a  mostra também cada arquivo"] },
    which: { s: "a", doc: ["-a  todos os que existem no PATH, não só o primeiro"] },
    crontab: { s: "l", doc: ["-l  lista as tarefas agendadas"] },
    date: { s: "u", v: "d", long: { date: "d", utc: "u" }, doc: ["-d @N  tempo Unix → data", "-d \"AAAA-MM-DD HH:MM:SS\" +%s  data → tempo Unix", "+FORMATO  ex: +%Y-%m-%d (%Y %m %d %H %M %S %s %F %T)", "-u  UTC (o jogo já usa UTC)"] },
    ps: { s: "efA", v: "p", long: { pid: "p" }, words: ["-aux"], doc: ["aux  todos, com usuário e %CPU", "-ef  todos, com o PID do pai (PPID)", "-p PID  só esse processo (com -f mostra o pai: ps -fp 123)"] },
    kill: { custom: true, doc: ["kill PID  pede para encerrar", "kill -9 PID  força (também -15, -KILL, -TERM, -s KILL)"] },
    taskkill: { custom: true, doc: ["/PID N  o processo N", "/IM nome  pelo nome (ex: /IM nota.exe)", "/F  força", "/T  junto com os processos filhos"] },
    findstr: { custom: true, doc: ["/i  ignora maiúsculas", "/v  linhas que NÃO casam", "/n  número da linha", "/x  só a linha inteira",
      "/r  regex (padrão): ^ $ . [A-Z] *   — não tem {n}, + nem ?", "/l  texto literal", "/c:\"frase com espaço\"  busca a frase inteira", "\"a b\" (sem /c:)  busca a OU b", "várias juntas: /in"] },
    find: { custom: true, doc: ["Windows: find \"texto\" arq   /c conta   /v inverte   /i ignora maiúsculas   /n numera", "Unix: find [pasta] -name '*.txt'   -iname   -type f|d"] },
    dir: { custom: true, doc: ["/a  inclui ocultos (/a:h só ocultos)", "/s /b  procura em todas as subpastas", "/q  mostra permissões e tamanhos", "/b /w  só os nomes"] },
    ping: { v: "cn", doc: ["-c N (Linux) / -n N (Windows)  quantos pacotes"] },
    netstat: { s: "antulpo", doc: ["-a todas   -n números (sem nomes)", "-t só TCP   -u só UDP", "-l só portas esperando conexão (LISTEN)", "-p (Linux) / -o (Windows)  mostra o processo"] },
    ss: { s: "antulp", doc: ["-t TCP   -u UDP   -l só LISTEN   -a todas   -n números   -p processo"] },
    nmap: { v: "p", words: ["-sV"], doc: ["-p 22,80  só essas portas   -p 1-1000  faixa   -p-  todas", "-sV  mostra a versão do serviço"] },
    nc: { s: "v", doc: ["nc <host> <porta>  conecta e mostra o que o serviço responde", "-v  detalhado"] },
    curl: { s: "Iisv", long: { head: "I", include: "i", silent: "s", verbose: "v" }, doc: ["-I  só o cabeçalho da resposta", "-i  cabeçalho + conteúdo", "-v  mostra o pedido e a resposta", "-s  silencioso"] },
    wget: { s: "q", long: { quiet: "q" }, doc: ["-q  silencioso"] },
    ssh: { v: "p", doc: ["ssh usuario@host", "-p 22  porta"] },
    arp: { s: "an", doc: ["-a  tabela de vizinhos (IP → MAC)", "-n  sem nomes"] },
    uname: { s: "a", doc: ["-a  tudo"] },
    diff: NO_OPTS, readlink: NO_OPTS, file: NO_OPTS, md5sum: NO_OPTS, traceroute: NO_OPTS,
    env: NO_OPTS, id: NO_OPTS, hostname: NO_OPTS, pwd: NO_OPTS
  };
  const optHelp = (cmd) => {
    const d = (OPTS[cmd] || NO_OPTS).doc;
    return d.length ? `Opções de ${cmd} que funcionam no jogo:\n${d.map((x) => "  " + x).join("\n")}` : `${cmd} não tem opções no jogo.`;
  };

  // Lê as opções como o getopt do Unix: -abc = -a -b -c; -n5 e -n 5; --nome e --nome=valor; -- encerra.
  function getopt(cmd, args, spec) {
    const o = {}, multi = {}, pos = [];
    const set = (k, v) => { o[k] = v; (multi[k] = multi[k] || []).push(v); };
    const sv = spec.s || "", vv = spec.v || "";
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === "--") { pos.push(...args.slice(i + 1)); break; }
      if (spec.words && spec.words.includes(a)) { set(a.replace(/^[-+]+/, ""), true); continue; }
      if (spec.win && spec.win[a.toLowerCase()]) { set(spec.win[a.toLowerCase()], true); continue; }
      if (spec.num && /^-\d+$/.test(a)) { set(spec.num, a.slice(1)); continue; }
      if (/^--[a-z]/i.test(a)) {
        const eq = a.indexOf("=");
        const name = (eq > 0 ? a.slice(2, eq) : a.slice(2)).toLowerCase();
        const L = spec.long && spec.long[name];
        if (!L) return { err: `${cmd}: opção não reconhecida '--${name}'` };
        if (vv.includes(L)) {
          const v = eq > 0 ? a.slice(eq + 1) : args[++i];
          if (v === undefined) return { err: `${cmd}: a opção '--${name}' precisa de um valor` };
          set(L, v);
        } else set(L, true);
        continue;
      }
      if (a.length > 1 && a[0] === "-") {
        for (let j = 1; j < a.length; j++) {
          const c = a[j];
          if (vv.includes(c)) {
            const v = j + 1 < a.length ? a.slice(j + 1) : args[++i];
            if (v === undefined) return { err: `${cmd}: a opção requer um argumento -- '${c}'` };
            set(c, v);
            break;
          }
          if (!sv.includes(c)) return { err: `${cmd}: opção inválida -- '${c}'` };
          set(c, true);
        }
        continue;
      }
      pos.push(a);
    }
    return { o, multi, pos };
  }

  // Opções do Windows (/x): erro claro para as que não existem no jogo
  function winFlagsOk(cmd, flags, allowed, extra) {
    const bad = flags.find((f) => !allowed.includes(f) && !(extra && extra(f)));
    if (!bad) return true;
    out(`Parâmetro inválido - ${bad}\n${optHelp(cmd)}`, "line-err");
    return false;
  }

  const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Regex básica (grep e sed sem -E): ( ) { } | + ? são texto; \( \) \{ \} \| \+ \? são especiais
  function breToJs(p) {
    let r = "";
    for (let k = 0; k < p.length; k++) {
      const c = p[k];
      if (c === "\\" && k + 1 < p.length) {
        const n = p[++k];
        r += "(){}|+?".includes(n) ? n : "\\" + n;
      } else r += "(){}|+?".includes(c) ? "\\" + c : c;
    }
    return r;
  }
  // findstr: ^ $ . * [ ] e \< \> (começo/fim de palavra); sem { } + ? | ( )
  const findstrRe = (p) => String(p).replace(/\\([<>])|([+?{}|()])/g, (m, b, c) => (b ? "\\b" : "\\" + c));
  const isBinaryText = (t) => {
    const s = String(t);
    let odd = 0;
    for (const ch of s) { const c = ch.charCodeAt(0); if (c > 126 || (c < 32 && c !== 10 && c !== 9 && c !== 13)) odd++; }
    return s.length > 0 && odd > s.length * 0.1;
  };
  const humanSize = (n) => (n < 1024 ? String(n) : n < 1048576 ? (n / 1024).toFixed(1) + "K" : (n / 1048576).toFixed(1) + "M");

  // Arquivos de onde grep/findstr leem: os indicados (com coringas), as pastas com -r, ou o pipe
  function collectSources(lvl, cmd, pos, recursive) {
    if (!pos.length && !recursive) {
      if (io && io.stdin !== null) return [{ label: "(entrada)", text: io.stdin }];
      out(`Uso: ${cmd} [opções] <padrão> <arquivo>   (ou use depois de um |)`, "line-err");
      return null;
    }
    const res = [];
    const roots = pos.length ? pos : ["."];
    for (const raw of roots) {
      const names = expandGlob(lvl, raw);
      for (const name of names) {
        const c = readFile(lvl, name);
        if (c !== null) { res.push({ label: name, text: c }); continue; }
        const d = findDir(lvl, name);
        if (d !== null && recursive) {
          const base = d ? d.toLowerCase() + "/" : "";
          const pre = pos.length ? cleanArg(raw).replace(/\/$/, "") + "/" : "";
          fileKeys(lvl).filter((k) => k.toLowerCase().startsWith(base)).sort().forEach((k) => {
            const t = readFile(lvl, "/" + k);
            if (t !== null) res.push({ label: pre + k.slice(base.length), text: t });
          });
          continue;
        }
        if (d !== null) { out(`${cmd}: ${name}: é uma pasta${cmd === "grep" ? " (use -r para procurar dentro dela)" : ""}`, "line-warn"); continue; }
        if (roots.length === 1 && names.length === 1) { fileNotFound(lvl, name); return null; }
        out(`${cmd}: ${name}: arquivo não encontrado`, "line-warn");
      }
    }
    return res;
  }

  // Motor comum de grep e findstr
  function searchLines(cmd, sources, p) {
    const lines2 = [], counts = [];
    let total = 0, caseMiss = false;
    const test = (re, ln) => { re.lastIndex = 0; return re.test(ln); };
    sources.forEach((s) => {
      const lines = s.text.split("\n");
      const hits = [];
      for (let k = 0; k < lines.length && hits.length < p.max; k++) if (test(p.re, lines[k]) !== !!p.inv) hits.push(k);
      if (!hits.length && !p.ci && lines.some((ln) => test(p.reCi, ln) !== !!p.inv)) caseMiss = true;
      total += hits.length;
      const tag = (k, sep) => (p.multi ? s.label + sep : "") + (p.n ? k + 1 + sep : "");
      if (p.c) { counts.push((p.multi ? s.label + ":" : "") + hits.length); return; }
      if (p.l) { if (hits.length) lines2.push(s.label); return; }
      if (!hits.length) return;
      if (isBinaryText(s.text)) { lines2.push(`Arquivo binário ${s.label} corresponde (use strings para ver o texto dele)`); return; }
      if (p.only && !p.inv) {
        hits.forEach((k) => {
          p.re.lastIndex = 0;
          let m;
          while ((m = p.re.exec(lines[k]))) {
            if (!m[0]) { p.re.lastIndex++; continue; }
            lines2.push(tag(k, ":") + m[0]);
          }
        });
        return;
      }
      if (p.A || p.B) {
        const show = new Map();
        hits.forEach((k) => {
          for (let j = Math.max(0, k - p.B); j <= Math.min(lines.length - 1, k + p.A); j++) if (!show.has(j)) show.set(j, false);
          show.set(k, true);
        });
        const ks = [...show.keys()].sort((a, b) => a - b);
        if (lines2.length) lines2.push("--");
        ks.forEach((k, i) => {
          if (i && k !== ks[i - 1] + 1) lines2.push("--");
          lines2.push(tag(k, show.get(k) ? ":" : "-") + lines[k]);
        });
        return;
      }
      hits.forEach((k) => lines2.push(tag(k, ":") + lines[k]));
    });
    if (p.c) { out(counts.join("\n"), "line-ok"); return; }
    if (!lines2.length) {
      out(caseMiss ? `(nenhuma linha encontrada — ${cmd} diferencia MAIÚSCULAS de minúsculas; tente ${p.hint})` : "(nenhuma linha encontrada)", "line-dim");
      return;
    }
    out(lines2.join("\n"), "line-ok");
    if (total > 1 && !p.l && !p.only) out(`(${total} linhas)`, "line-dim");
  }

  function cmdGrep(lvl, O) {
    const o = O.o;
    const pos = O.pos.slice();
    if (!pos.length) { out("Uso: grep [opções] <padrão> [arquivos]   (grep --help lista as opções)", "line-err"); return; }
    const term = pos.shift();
    let src = o.F ? escRe(term) : o.E ? term : breToJs(term);
    if (o.w) src = `(?<![A-Za-z0-9_])(?:${src})(?![A-Za-z0-9_])`;
    if (o.x) src = `^(?:${src})$`;
    let re, reCi;
    try {
      re = new RegExp(src, o.i ? "gi" : "g");
      reCi = new RegExp(src, "gi");
    } catch (e) {
      out(`grep: expressão regular inválida: ${term}`, "line-err");
      return;
    }
    const num = (v, flag) => {
      if (v === undefined) return 0;
      const n = parseInt(v, 10);
      if (isNaN(n) || n < 0 || String(n) !== String(v)) { out(`grep: ${v}: número inválido para ${flag}`, "line-err"); return null; }
      return n;
    };
    const A = num(o.A ?? o.C, o.A !== undefined ? "-A" : "-C"), B = num(o.B ?? o.C, o.B !== undefined ? "-B" : "-C");
    const m = o.m === undefined ? Infinity : num(o.m, "-m");
    if (A === null || B === null || m === null) return;
    const recursive = !!(o.r || o.R);
    const sources = collectSources(lvl, "grep", pos, recursive);
    if (!sources) return;
    searchLines("grep", sources, { re, reCi, inv: o.v, n: o.n, c: o.c, l: o.l, only: o.o, A, B, max: m, ci: o.i, multi: sources.length > 1 || recursive, hint: "-i" });
  }

  // findstr do Windows: regex por padrão, palavras separadas por espaço = OU, /c:"frase" = frase literal
  function cmdFindstr(lvl, args) {
    const o = {};
    const words = [];
    const bad = [];
    for (const a of args) {
      const m = a.match(/^\/([a-z]+)(?::([\s\S]*))?$/i);
      if (!m || /\//.test(m[1])) { words.push(a); continue; }
      const letters = m[1].toLowerCase();
      for (let j = 0; j < letters.length; j++) {
        const c = letters[j];
        if (c === "c") {
          if (j !== letters.length - 1 || m[2] === undefined) { bad.push("/c"); break; }
          o.c = m[2];
        } else if ("irlvnx".includes(c)) o[c] = true;
        else bad.push("/" + c);
      }
      if (m[2] !== undefined && !letters.endsWith("c")) bad.push(a);
    }
    bad.forEach((b) => out(`FINDSTR: ${b} ignorado (essa opção não existe no jogo; findstr /? lista as que existem)`, "line-warn"));
    const pats = o.c !== undefined ? [o.c] : words.length ? cleanArg(words.shift()).split(/\s+/).filter(Boolean) : [];
    if (!pats.length) { out("Uso: findstr [/i /v /n /x /r /l] \"termo\" <arquivo>   (/c:\"frase com espaço\")", "line-err"); return; }
    const literal = o.l || (o.c !== undefined && !o.r);
    let src = pats.map((p) => (literal ? escRe(p) : findstrRe(p))).join("|");
    src = o.x ? `^(?:${src})$` : `(?:${src})`;
    let re, reCi;
    try {
      re = new RegExp(src, o.i ? "gi" : "g");
      reCi = new RegExp(src, "gi");
    } catch (e) {
      out(`FINDSTR: expressão inválida: ${pats.join(" ")}`, "line-err");
      return;
    }
    const sources = collectSources(lvl, "findstr", words, false);
    if (!sources) return;
    searchLines("findstr", sources, { re, reCi, inv: o.v, n: o.n, A: 0, B: 0, max: Infinity, ci: o.i, multi: sources.length > 1, hint: "/i" });
  }

  // ls do Unix
  function cmdLs(lvl, O) {
    const o = O.o;
    const files = curFiles(lvl);
    const sizeOf = (e) => (e.dir ? 0 : entrySize(files[e.key]));
    const order = (items) => (o.S ? items.slice().sort((x, y) => sizeOf(y) - sizeOf(x) || x.name.localeCompare(y.name)) : items);
    const fmt = (e) => (o.l ? longRow(lvl, e.name, e.dir ? null : files[e.key], e.dir, o.h) : e.name + (e.dir ? "/" : ""));
    const join = (rows) => rows.join(o.l || o["1"] || (io && io.capture) ? "\n" : "   ");
    const fileRows = [], dirs = [];
    for (const t of O.pos.length ? expandAll(lvl, O.pos) : ["."]) {
      const name = cleanArg(t);
      const fk = findFile(lvl, name);
      if (fk) { fileRows.push({ name, dir: false, key: fk }); continue; }
      const d = findDir(lvl, name);
      if (d === null) { fileNotFound(lvl, name); return; }
      dirs.push({ label: name, dir: d });
    }
    const blocks = [];
    if (fileRows.length) blocks.push(join(order(fileRows).map(fmt)));
    const titled = dirs.length + (fileRows.length ? 1 : 0) > 1 || o.R;
    const walk = (label, dir) => {
      const items = order(visibleEntries(lvl, dir, o.a));
      const body = items.length ? join(items.map(fmt)) : "";
      blocks.push(titled ? `${label}:${body ? "\n" + body : ""}` : body);
      if (o.R) items.filter((e) => e.dir).forEach((e) => walk(`${label}/${e.name}`, dir ? `${dir}/${e.name}` : e.name));
    };
    dirs.forEach((d) => walk(d.label, d.dir));
    const text = blocks.filter((b) => b !== "").join("\n\n");
    if (!text) { out("(vazio)", "line-dim"); return; }
    out(text);
  }

  // cut: -f com -d (colunas) ou -c (caracteres). LISTA: 2  1,3  2-4  3-  -2
  function cutRanges(list) {
    const r = [];
    for (const part of String(list).split(",")) {
      const m = part.match(/^(\d*)(-?)(\d*)$/);
      if (!m || (!m[1] && !m[3]) || (!m[2] && m[3])) return null;
      const a = m[1] ? +m[1] : 1;
      const b = m[2] ? (m[3] ? +m[3] : Infinity) : a;
      if (a < 1 || b < a) return null;
      r.push([a, b]);
    }
    return r;
  }
  function cmdCut(lvl, O) {
    const o = O.o;
    const usage = "Uso: cut -d<sep> -f<colunas> [arquivo] | cut -c<posições> [arquivo]   (ex: cut -d, -f2 dados.csv   cut -c1 poema.txt)";
    const hasF = o.f !== undefined, hasC = o.c !== undefined;
    if (hasF && hasC) { out("cut: use só uma lista: -f (colunas) ou -c (caracteres)", "line-err"); return; }
    if (!hasF && !hasC) { out(`cut: diga o que cortar: -f (colunas) ou -c (caracteres)\n${usage}`, "line-err"); return; }
    if (o.d !== undefined && hasC) { out("cut: -d só vale com -f (colunas)", "line-err"); return; }
    const list = hasF ? o.f : o.c;
    const ranges = cutRanges(list);
    if (!ranges) { out(`cut: lista inválida: '${list}'   (ex: 2   1,3   2-4   3-)`, "line-err"); return; }
    const delim = o.d ?? "\t";
    if (delim.length !== 1) { out(`cut: o separador deve ser um único caractere (veio '${delim}')`, "line-err"); return; }
    const want = (k) => ranges.some(([a, b]) => k >= a && k <= b);
    const content = sourceText(lvl, "cut", O.pos[0] || "");
    if (content === null) return;
    out(content.split("\n").map((ln) => {
      if (hasC) return Array.from(ln).filter((_, k) => want(k + 1)).join("");
      if (!ln.includes(delim)) return ln;
      return ln.split(delim).filter((_, k) => want(k + 1)).join(delim);
    }).join("\n"));
  }

  // sed: comandos s p d q =, endereços N, $, /regex/ e faixas A,B; ! nega
  function parseSed(s, ere) {
    const cmds = [];
    let i = 0;
    const toRe = (p, fl) => new RegExp(ere ? p : breToJs(p), fl);
    const readDelim = (d) => {
      let r = "";
      while (i < s.length && s[i] !== d) {
        if (s[i] === "\\" && i + 1 < s.length) {
          r += s[i + 1] === d ? d : s[i] + s[i + 1];
          i += 2;
          continue;
        }
        r += s[i++];
      }
      if (s[i] !== d) throw new Error(`expressão não terminada (falta o ${d} final)`);
      i++;
      return r;
    };
    const readAddr = () => {
      if (/\d/.test(s[i] || "")) { let n = ""; while (/\d/.test(s[i] || "")) n += s[i++]; return { line: +n }; }
      if (s[i] === "$") { i++; return { last: true }; }
      if (s[i] === "/") { i++; return { re: toRe(readDelim("/"), "") }; }
      return null;
    };
    while (i < s.length) {
      while (i < s.length && /[\s;]/.test(s[i])) i++;
      if (i >= s.length) break;
      const c = { a1: readAddr(), a2: null, neg: false, active: false };
      if (c.a1 && s[i] === ",") {
        i++;
        c.a2 = readAddr();
        if (!c.a2) throw new Error("endereço inválido depois da vírgula");
      }
      while (s[i] === " ") i++;
      if (s[i] === "!") { c.neg = true; i++; while (s[i] === " ") i++; }
      const op = s[i++];
      if (op === "p" || op === "d" || op === "=" || op === "q") c.op = op;
      else if (op === "s") {
        const d = s[i++];
        if (!d || /[\s\\]/.test(d)) throw new Error("use s/velho/novo/");
        const pat = readDelim(d), rep = readDelim(d);
        let fl = "";
        while (i < s.length && /[gpiI]/.test(s[i])) fl += s[i++];
        c.op = "s";
        c.re = toRe(pat, (fl.includes("g") ? "g" : "") + (/[iI]/.test(fl) ? "i" : ""));
        c.print = fl.includes("p");
        // \1..\9 = grupo, & = trecho inteiro, \& = & literal, \n = quebra de linha
        c.rep = (...a) => {
          const caps = [];
          for (let j = 1; j < a.length && typeof a[j] !== "number"; j++) caps.push(a[j]);
          return rep.replace(/\\(\d)|\\([\s\S])|&/g, (t, dg, e) => (dg !== undefined ? (dg === "0" ? a[0] : caps[dg - 1] ?? "") : e !== undefined ? (e === "n" ? "\n" : e) : a[0]));
        };
      } else throw new Error(`comando desconhecido: '${op ?? ""}'   (use s, p, d, q ou =)`);
      cmds.push(c);
    }
    return cmds;
  }
  function sedHit(a, ln, n, last) {
    if (a.line !== undefined) return n === a.line;
    if (a.last) return n === last;
    a.re.lastIndex = 0;
    return a.re.test(ln);
  }
  function sedMatch(c, ln, n, last) {
    let m;
    if (!c.a1) m = true;
    else if (!c.a2) m = sedHit(c.a1, ln, n, last);
    else if (!c.active) {
      m = sedHit(c.a1, ln, n, last);
      if (m) c.active = !(c.a2.line !== undefined && c.a2.line <= n) && !(c.a2.last && n === last);
    } else {
      m = true;
      if (sedHit(c.a2, ln, n, last)) c.active = false;
    }
    return c.neg ? !m : m;
  }
  function cmdSed(lvl, O) {
    const o = O.o;
    const pos = O.pos.slice();
    const scripts = O.multi.e ? O.multi.e.slice() : pos.length ? [pos.shift()] : [];
    if (!scripts.length) { out("Uso: sed 's/velho/novo/g' <arquivo> | sed -n '5p' <arquivo> | sed '/padrão/d' <arquivo>   (sed --help)", "line-err"); return; }
    let cmds;
    try {
      cmds = parseSed(scripts.join("\n"), !!(o.E || o.r));
    } catch (e) {
      out(`sed: ${e.message}`, "line-err");
      return;
    }
    const src = sourceText(lvl, "sed", pos[0] || "");
    if (src === null) return;
    const lines = src.split("\n");
    const res = [];
    for (let k = 0; k < lines.length; k++) {
      let ln = lines[k];
      let deleted = false, quit = false;
      for (const c of cmds) {
        if (!sedMatch(c, ln, k + 1, lines.length)) continue;
        if (c.op === "p") res.push(ln);
        else if (c.op === "=") res.push(String(k + 1));
        else if (c.op === "d") { deleted = true; break; }
        else if (c.op === "q") { quit = true; break; }
        else {
          c.re.lastIndex = 0;
          const hit = c.re.test(ln);
          c.re.lastIndex = 0;
          if (hit) {
            ln = ln.replace(c.re, c.rep);
            if (c.print) res.push(ln);
          }
        }
      }
      if (!deleted && !o.n) res.push(ln);
      if (quit) break;
    }
    out(res.join("\n"));
  }

  // ps: aux (BSD), -e/-ef/-A, -p PID
  function cmdPsUnix(lvl, O) {
    const bad = O.pos.find((w) => !/^[aux]+$/.test(w));
    if (bad) { out(`ps: opção inválida: '${bad}'\n${optHelp("ps")}`, "line-err"); return; }
    let procs = curProcs(lvl).slice().sort((a, b) => a.pid - b.pid);
    if (O.o.p !== undefined) {
      const want = String(O.o.p).split(/[,\s]+/).filter(Boolean).map((x) => Number(x));
      if (!want.length || want.some((x) => !Number.isInteger(x))) { out(`ps: lista de PIDs inválida: '${O.o.p}'   (ex: ps -p 123)`, "line-err"); return; }
      procs = procs.filter((p) => want.includes(p.pid));
    }
    const rows = O.o.f
      ? ["UID        PID   PPID  C CMD", ...procs.map((p) => `${p.user.padEnd(8)} ${String(p.pid).padStart(5)} ${String(p.ppid).padStart(6)}  ${Math.round(p.cpu)} ${p.cmd}`)]
      : ["USER       PID %CPU COMMAND", ...procs.map((p) => `${p.user.padEnd(8)} ${String(p.pid).padStart(5)} ${p.cpu.toFixed(1).padStart(4)} ${p.cmd}`)];
    out(rows.join("\n"));
    if (!procs.length) out("(nenhum processo com esse PID)", "line-dim");
  }

  const imageOf = (p) => p.cmd.split(" ")[0].split("/").pop();
  const SIG_OK = /^(9|15|1|2|(SIG)?(KILL|TERM|HUP|INT))$/i;
  function cmdKill(lvl, cmd, args) {
    const procs = curProcs(lvl);
    const targets = [];
    let tree = false;
    if (cmd === "taskkill") {
      for (let k = 0; k < args.length; k++) {
        const a = args[k].toLowerCase();
        if (a === "/pid") {
          const v = Number(args[++k]);
          if (!Number.isInteger(v)) { out("Uso: taskkill /PID <número> [/F] [/T]   (veja o PID com tasklist)", "line-err"); return; }
          targets.push(v);
        } else if (a === "/im") {
          const raw = String(args[++k] || "");
          const name = raw.toLowerCase().replace(/\.exe$/, "");
          if (!name) { out("Uso: taskkill /IM <nome> [/F]", "line-err"); return; }
          const hit = procs.filter((p) => imageOf(p).toLowerCase().replace(/\.exe$/, "") === name);
          if (!hit.length) { out(`ERRO: o processo "${raw}" não foi encontrado.`, "line-err"); return; }
          targets.push(...hit.map((p) => p.pid));
        } else if (a === "/f") { /* forçar: aqui todo encerramento já é imediato */ }
        else if (a === "/t") tree = true;
        else { out(`ERRO: argumento/opção inválida - '${args[k]}'.\n${optHelp("taskkill")}`, "line-err"); return; }
      }
      if (!targets.length) { out("Uso: taskkill /PID <número> [/F] [/T]   (ou /IM <nome>)", "line-err"); return; }
    } else {
      for (let k = 0; k < args.length; k++) {
        const a = args[k];
        if (a === "-s") {
          if (!SIG_OK.test(args[++k] || "")) { out(`kill: ${args[k] || ""}: sinal inválido   (use -9 ou -15)`, "line-err"); return; }
          continue;
        }
        if (a.startsWith("-")) {
          if (!SIG_OK.test(a.slice(1))) { out(`kill: ${a.slice(1)}: sinal inválido   (use kill -9 PID ou kill -15 PID)`, "line-err"); return; }
          continue;
        }
        if (!/^\d+$/.test(a)) { out(`kill: ${a}: os argumentos devem ser PIDs (números)   (veja o PID com ps aux)`, "line-err"); return; }
        targets.push(Number(a));
      }
      if (!targets.length) { out("Uso: kill <PID>   (veja o PID com ps aux)", "line-err"); return; }
    }
    targets.forEach((pid) => killOne(lvl, cmd, pid, tree));
  }

  function killOne(lvl, cmd, pid, tree) {
    const procs = curProcs(lvl);
    const p = procs.find((x) => x.pid === pid);
    if (!p) { out(cmd === "taskkill" ? `ERRO: o processo "${pid}" não foi encontrado.` : `kill: (${pid}) - Processo inexistente`, "line-err"); return; }
    if (p.pid === 1) { out(`${cmd}: (1) - Operação não permitida`, "line-err"); return; }
    if (tree) {
      // /T: os filhos (e os filhos deles) caem primeiro, sem chance de renascer
      const dead = new Set([pid]);
      let changed = true;
      while (changed) {
        changed = false;
        procs.forEach((x) => { if (dead.has(x.ppid) && !dead.has(x.pid)) { dead.add(x.pid); changed = true; } });
      }
      dead.delete(pid);
      procs.filter((x) => dead.has(x.pid)).forEach((x) => {
        procs.splice(procs.indexOf(x), 1);
        out(`ÊXITO: o processo com PID ${x.pid}, filho do PID ${x.ppid}, foi finalizado.`, "line-ok");
      });
    }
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

  // data no formato do date +FORMATO
  function strftime(fmt, ts) {
    const d = new Date(ts * 1000);
    const p2 = (n) => String(n).padStart(2, "0");
    const map = {
      Y: d.getUTCFullYear(), m: p2(d.getUTCMonth() + 1), d: p2(d.getUTCDate()), H: p2(d.getUTCHours()), M: p2(d.getUTCMinutes()), S: p2(d.getUTCSeconds()), s: ts,
      F: `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`, T: `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`, "%": "%"
    };
    return fmt.replace(/%(.)/g, (m, c) => (map[c] !== undefined ? String(map[c]) : m));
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

    // Opções: só as que funcionam no jogo; o resto dá erro claro, como no terminal real
    const spec = OPTS[cmd];
    let O = null;
    if (spec) {
      if (args.includes("--help") || (spec.custom && args.includes("/?"))) { out(optHelp(cmd)); return; }
      if (!spec.custom) {
        O = getopt(cmd, args, spec);
        if (O.err) { out(`${O.err}\n${optHelp(cmd)}`, "line-err"); return; }
      }
    }

    switch (cmd) {
      case "dir":
        if (!winFlagsOk("dir", flags, ["/a", "/s", "/b", "/q", "/w"], (f) => /^\/a:/.test(f))) return;
        listCommand(lvl, flags, plain);
        return;
      case "ls":
        cmdLs(lvl, O);
        return;

      case "cd": {
        const here = () => (run.session ? `/home/${run.session.user}` : "") + "/" + run.cwd;
        if (arg1 === "-") {
          if (run.prevCwd === undefined) { out("cd: OLDPWD não definido (ainda não trocou de pasta)", "line-err"); return; }
          [run.cwd, run.prevCwd] = [run.prevCwd, run.cwd];
          out(here());
          break;
        }
        if (!arg1) {
          if (isWinStyle() && !run.session) out(getPromptLabel().replace(/>$/, ""));
          else { run.prevCwd = run.cwd; run.cwd = ""; }
          break;
        }
        const d = findDir(lvl, arg1);
        if (d === null) {
          if (findFile(lvl, arg1)) out(`'${arg1}' é um arquivo, não uma pasta. Use ${cmdNames().read} para ler.`, "line-err");
          else out(`Pasta '${arg1}' não encontrada.`, "line-err");
          return;
        }
        run.prevCwd = run.cwd;
        run.cwd = d;
        break;
      }

      case "pwd":
        out((run.session ? `/home/${run.session.user}` : "") + "/" + run.cwd);
        return;

      case "type":
      case "cat": {
        const names = O ? O.pos : plain;
        let text;
        if (!names.length) {
          if (!(io && io.stdin !== null)) { out(`Uso: ${cmd} <arquivo>`, "line-err"); return; }
          text = io.stdin;
        } else {
          const parts = [];
          for (const f of expandAll(lvl, names)) {
            const name = cleanArg(f);
            const content = readFile(lvl, name);
            if (content === null) {
              if (findDir(lvl, name) !== null) out(`'${name}' é uma pasta. Use cd ${name}.`, "line-err");
              else fileNotFound(lvl, name);
              return;
            }
            parts.push(content);
          }
          text = parts.join("\n");
        }
        if (O && O.o.n) text = text.split("\n").map((l, k) => `${String(k + 1).padStart(6)}\t${l}`).join("\n");
        out(text);
        return;
      }

      case "set":
      case "env": {
        const env = curEnv(lvl);
        const keys = Object.keys(env);
        out(keys.length ? keys.map((k) => `${k}=${env[k]}`).join("\n") : "(sem variáveis)");
        return;
      }

      case "grep":
        cmdGrep(lvl, O);
        return;
      case "findstr":
        cmdFindstr(lvl, args);
        return;

      case "find": {
        if (isUnixFind(args)) { cmdFindFiles(lvl, args); return; }
        // find do Windows: texto literal; /c conta, /v inverte, /i ignora maiúsculas, /n numera
        const bad = flags.find((f) => !["/c", "/v", "/i", "/n"].includes(f));
        if (bad) { out(`FIND: formato de parâmetro incorreto: ${bad}\n${optHelp("find")}`, "line-err"); return; }
        if (!plain.length) { out("Uso: find \"termo\" <arquivo>   (find /c \"termo\" conta as linhas)", "line-err"); return; }
        const ci = flags.includes("/i"), invert = flags.includes("/v"), number = flags.includes("/n");
        const term = cleanArg(plain[0]);
        const fname = plain.length > 1 ? plain[plain.length - 1] : "";
        const content = sourceText(lvl, cmd, fname);
        if (content === null) return;
        const test = term === "" ? () => !invert : ci ? (ln) => ln.toLowerCase().includes(term.toLowerCase()) : (ln) => ln.includes(term);
        const all = content.split("\n");
        const hits = [];
        all.forEach((ln, k) => { if (test(ln) !== invert) hits.push(number ? `[${k + 1}]${ln}` : ln); });
        if (flags.includes("/c")) {
          out(`---------- ${(fname || "ENTRADA").toUpperCase()}: ${hits.length}`, "line-ok");
          return;
        }
        if (!hits.length) {
          const caseMiss = !ci && term && all.some((ln) => ln.toLowerCase().includes(term.toLowerCase()) !== invert);
          out(caseMiss ? "(nenhuma linha encontrada — find diferencia MAIÚSCULAS de minúsculas; tente /i)" : "(nenhuma linha encontrada)", "line-dim");
          return;
        }
        out(hits.join("\n"), "line-ok");
        if (hits.length > 1) out(`(${hits.length} linhas)`, "line-dim");
        return;
      }

      case "head":
      case "tail": {
        const raw = O.o.n !== undefined ? String(O.o.n) : "10";
        const n = parseInt(raw, 10);
        if (isNaN(n) || !/^[+-]?\d+$/.test(raw)) { out(`${cmd}: número de linhas inválido: '${raw}'`, "line-err"); return; }
        const content = sourceText(lvl, cmd, O.pos[0] || "");
        if (content === null) return;
        const lines = content.split("\n");
        let res;
        if (cmd === "head") res = lines.slice(0, n); // -n -2: tudo menos as 2 últimas
        else if (raw.startsWith("+")) res = lines.slice(Math.max(0, n - 1)); // tail -n +5: da linha 5 em diante
        else res = n === 0 ? [] : lines.slice(-Math.abs(n));
        out(res.join("\n"));
        if (O.o.f) out("(tail -f fica esperando linhas novas; aqui os arquivos não crescem, então ele para no fim)", "line-dim");
        return;
      }

      case "wc": {
        const o = O.o;
        const chosen = ["l", "w", "c"].filter((k) => o[k] || (k === "c" && o.m));
        const pick = chosen.length ? chosen : ["l", "w", "c"];
        const stat = (t) => ({ l: t === "" ? 0 : t.split("\n").length, w: (t.match(/\S+/g) || []).length, c: t.length });
        const names = expandAll(lvl, O.pos);
        if (names.length <= 1) {
          const content = sourceText(lvl, cmd, names[0] || "");
          if (content === null) return;
          const s = stat(content);
          out(pick.length === 1 ? String(s[pick[0]]) : pick.map((k) => s[k]).join(" ") + (names[0] ? " " + names[0] : ""));
          return;
        }
        const rows = [];
        const tot = { l: 0, w: 0, c: 0 };
        for (const nm of names) {
          const c = readFile(lvl, nm);
          if (c === null) { fileNotFound(lvl, nm); return; }
          const s = stat(c);
          pick.forEach((k) => (tot[k] += s[k]));
          rows.push([...pick.map((k) => s[k]), nm]);
        }
        rows.push([...pick.map((k) => tot[k]), "total"]);
        const wd = pick.map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
        out(rows.map((r) => pick.map((_, i) => String(r[i]).padStart(wd[i])).join(" ") + " " + r[r.length - 1]).join("\n"));
        return;
      }

      case "sort": {
        const o = O.o;
        const content = sourceText(lvl, cmd, O.pos[0] || "");
        if (content === null) return;
        const km = o.k !== undefined ? String(o.k).match(/^(\d+)([nr]*)(?:,(\d+)([nr]*))?$/) : null;
        const kf = km ? km[2] + (km[4] || "") : ""; // letras da chave: -k2n, -k2,2nr
        if (o.k !== undefined && (!km || +km[1] < 1)) { out(`sort: coluna inválida: '${o.k}'   (ex: sort -k2 -n   sort -t, -k3,3)`, "line-err"); return; }
        const sep = o.t;
        if (sep !== undefined && sep.length !== 1) { out("sort: o separador (-t) deve ser um único caractere", "line-err"); return; }
        const numeric = o.n || kf.includes("n");
        const dir = o.r || kf.includes("r") ? -1 : 1;
        const key = (ln) => {
          if (!km) return ln;
          const f = sep !== undefined ? ln.split(sep) : ln.trim().split(/\s+/);
          return f.slice(+km[1] - 1, km[3] ? +km[3] : f.length).join(sep ?? " ");
        };
        const cmp = numeric ? (x, y) => (parseFloat(x) || 0) - (parseFloat(y) || 0) : (x, y) => x.localeCompare(y);
        let rows = content.split("\n").map((l) => ({ l, k: key(l) }));
        rows.sort((x, y) => dir * (cmp(x.k, y.k) || (km ? x.l.localeCompare(y.l) : 0)));
        if (o.u) {
          const seen = new Set();
          rows = rows.filter((x) => (seen.has(x.k) ? false : (seen.add(x.k), true)));
        }
        out(rows.map((x) => x.l).join("\n"));
        return;
      }

      case "uniq": {
        const o = O.o;
        const content = sourceText(lvl, cmd, O.pos[0] || "");
        if (content === null) return;
        const res = [];
        content.split("\n").forEach((ln) => {
          const lastRow = res[res.length - 1];
          if (lastRow && lastRow.line === ln) lastRow.n++;
          else res.push({ line: ln, n: 1 });
        });
        const rows = o.u ? res.filter((r) => r.n === 1) : o.d ? res.filter((r) => r.n > 1) : res;
        out(o.c ? rows.map((r) => `${String(r.n).padStart(7)} ${r.line}`).join("\n") : rows.map((r) => r.line).join("\n"));
        return;
      }

      case "cut":
        cmdCut(lvl, O);
        return;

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
        const decode = cmd === "b64" || !!O.o.d;
        const src = textOrFile(lvl, O.pos.join(" ")).trim();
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
        cmdPing(lvl, O);
        return;

      case "nslookup":
      case "host":
      case "dig":
        cmdLookup(lvl, cmd, args);
        return;

      case "nmap":
        cmdNmap(lvl, O);
        return;

      case "nc":
      case "telnet":
        cmdConnect(lvl, (O ? O.pos : plain)[0], (O ? O.pos : plain)[1]); // telnet não tem opções
        return;

      case "curl":
      case "wget":
        cmdCurl(lvl, O, cmd === "wget");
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
        run.prevCwd = undefined;
        break;

      case "echo": {
        const env = curEnv(lvl);
        out(args.join(" ").replace(/\$(\w+)|%(\w+)%/g, (m, a, b) => env[a || b] ?? (a ? "" : m)));
        return;
      }
      case "tr": cmdTr(lvl, O); return;
      case "sed": cmdSed(lvl, O); return;
      case "awk": cmdAwk(lvl, O); return;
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
      case "unzip": cmdUnzip(lvl, O); return;
      case "traceroute":
      case "tracert":
        cmdTrace(lvl, plain[0], cmd === "tracert");
        return;
      case "netstat":
      case "ss":
        cmdNetstat(lvl, O);
        return;
      case "ps":
      case "tasklist":
        cmdPs(lvl, cmd, args, O);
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
        const min = O.o.n === undefined ? 4 : Number(O.o.n);
        if (!Number.isInteger(min) || min < 1) { out(`strings: tamanho mínimo inválido: '${O.o.n}'`, "line-err"); return; }
        const c = sourceText(lvl, cmd, O.pos[0] || "");
        if (c === null) return;
        out((c.match(new RegExp(`[\\x20-\\x7e]{${min},}`, "g")) || []).join("\n") || "(nenhum texto legível)");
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
      case "du": cmdDu(lvl, O); return;
      case "which":
      case "where":
        cmdWhich(lvl, cmd, plain, flags);
        return;
      case "crontab":
        if (!flags.includes("-l")) { out("Uso: crontab -l   (lista as tarefas agendadas)", "line-err"); return; }
        out(lvl.cron && !run.session ? lvl.cron : "no crontab for " + (run.session ? run.session.user : "op"), lvl.cron && !run.session ? "line-out" : "line-dim");
        return;
      case "date": cmdDate(O); return;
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

  // Toque (celular) numa palavra do terminal coloca a palavra na barra. Com mouse, o clique simples
  // só põe o cursor na barra; Ctrl+clique (⌘+clique no Mac) insere a palavra.
  let lastPointer = "";
  $("consoleScreen").addEventListener("pointerdown", (e) => { lastPointer = e.pointerType; });
  $("consoleScreen").title = COARSE ? "Toque numa palavra para colocá-la na barra" : "Ctrl+clique (⌘+clique no Mac) numa palavra para colocá-la na barra";
  const setCtrl = (e) => document.body.classList.toggle("ctrl-down", !!(e.ctrlKey || e.metaKey));
  document.addEventListener("keydown", setCtrl);
  document.addEventListener("keyup", setCtrl);
  window.addEventListener("blur", () => document.body.classList.remove("ctrl-down"));

  $("consoleScreen").addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("#cmdForm")) return; // clique no próprio prompt (terminal clássico)
    const sel = window.getSelection();
    if (sel && sel.toString()) return;
    const mouse = lastPointer === "mouse";
    lastPointer = "";
    if (mouse && !(e.ctrlKey || e.metaKey)) {
      const bar = run.lastInput === "hash" && !state.classic ? $("hashInput") : $("cmdInput");
      bar.focus({ preventScroll: true });
      return;
    }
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
  // Ctrl+C como no terminal: com texto selecionado, copia; sem seleção, interrompe a linha (^C)
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || !e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.key.toLowerCase() !== "c") return;
    if (document.querySelector(".modal-backdrop.open")) return;
    const a = document.activeElement;
    const inField = a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA");
    if (inField && a.selectionStart !== a.selectionEnd) return; // copia o trecho selecionado no campo
    if (inField && a.id !== "cmdInput" && a.id !== "hashInput") return; // outros campos: Ctrl+C normal
    if (String(window.getSelection() || "")) return; // copia o texto selecionado no terminal
    e.preventDefault();
    interruptLine(a && a.id === "hashInput");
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
