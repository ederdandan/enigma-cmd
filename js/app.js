/* CMD-ZERO — interface, terminal e progresso. Depende de levels.js, story.js e audio.js. */
(function () {
  "use strict";

  const LV = window.CZLevels;
  const STORY = window.CZStory;
  const SFX = window.CZAudio;

  const STORAGE_KEY = "cmd_zero_multios_sim_v2";
  const LEVELS_VERSION = 4; // muda quando os enigmas mudam: zera progresso, mantém perfil
  const TIERS = LV.TIERS;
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
      b: "rot13, rev, caesar -N, base64 -d, unhex, morse, xor e calc (aceita 0b101 e 0x1F). Quase todas aceitam um arquivo no lugar do texto: base64 -d dados.b64. Dica de celular: toque numa palavra do terminal para colocá-la na barra."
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
    { id: "explorador", name: "Explorador", desc: "Resolva um enigma de pastas.", kinds: ["pastas", "deepdir"] },
    { id: "radio", name: "Radioamador", desc: "Traduza código Morse.", kinds: ["morse", "deepdir"] },
    { id: "imperador", name: "Imperador", desc: "Quebre uma cifra de César.", kinds: ["caesar", "caesarHidden"] },
    { id: "decodificador", name: "Decodificador", desc: "Decodifique Base64.", kinds: ["base64", "b64rot", "chain3"] },
    { id: "rico", name: "Cofre Cheio", desc: "Junte 300 moedas." },
    { id: "t_facil", name: "Estagiário", desc: "Conclua o nível Fácil." },
    { id: "t_medio", name: "Analista", desc: "Conclua o nível Médio." },
    { id: "t_dificil", name: "Criptógrafo", desc: "Conclua o nível Difícil." },
    { id: "t_mago", name: "Mago do Terminal", desc: "Conclua o nível Mago." },
    { id: "arquimago", name: "Arquimago", desc: "Conclua o Mago sem nenhuma dica." },
    { id: "lenda", name: "Lenda", desc: "Conclua as 120 fases." }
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
      const keep = { name: s.name, avatar: s.avatar, photoData: s.photoData, osMode: s.osMode, theme: s.theme, installedPkgs: s.installedPkgs };
      Object.assign(s, defaultState(), keep);
    }
    if (!TIERS.includes(s.tier)) s.tier = "facil";
    if (!THEMES.includes(s.theme)) s.theme = "phosphor";
    if (!["all", "win", "linux", "mac", "other"].includes(s.osMode)) s.osMode = "all";
    s.currentByTier = Object.assign({ facil: 1, medio: 1, dificil: 1, mago: 1 }, s.currentByTier);
    TIERS.forEach((t) => { s.currentByTier[t] = Math.min(30, Math.max(1, parseInt(s.currentByTier[t], 10) || 1)); });
    s.installedPkgs = Array.isArray(s.installedPkgs) ? [...new Set(s.installedPkgs.filter((p) => INSTALLABLE_PKGS[p]))] : [];
    s.history = Array.isArray(s.history) ? s.history.slice(-80) : [];
    s.fontScale = Math.min(1.4, Math.max(0.8, Number(s.fontScale) || 1));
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
  const run = { cwd: "", wrong: 0, levelId: "", histIndex: state.history.length, acItems: [], acActive: 0, lastInput: "cmd" };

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
      run.wrong = 0;
    }
  }

  // ===================== Sistema de arquivos da fase =====================
  const entryContent = (v) => (typeof v === "object" ? v.content : v);
  const fileKeys = (lvl) => Object.keys(lvl.files);

  function resolvePath(rel) {
    const p = String(rel || "").replace(/\\/g, "/").replace(/^[a-z]:/i, "");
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

  function readFile(lvl, rel) {
    const k = findFile(lvl, rel);
    return k ? entryContent(lvl.files[k]) : null;
  }

  // Texto direto ou conteúdo de arquivo. Remove rótulos como "Cifrado: " de arquivos de uma linha.
  function textOrFile(lvl, txt) {
    const c = readFile(lvl, txt.trim());
    if (c === null) return txt;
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
    scr.appendChild(d);
    while (scr.childElementCount > MAX_CONSOLE_LINES) scr.firstElementChild.remove();
    // Rolagem agrupada: um layout por frame, não um por linha
    if (!appendLine._raf) {
      appendLine._raf = requestAnimationFrame(() => {
        appendLine._raf = 0;
        scr.scrollTop = scr.scrollHeight;
      });
    }
  }

  function getPromptLabel() {
    const n = String(getLevel().index).padStart(2, "0");
    const cwd = run.cwd;
    switch (state.osMode) {
      case "win": return `C:\\${state.tier.toUpperCase()}\\N${n}${cwd ? "\\" + cwd.replace(/\//g, "\\") : ""}>`;
      case "linux": return `op@linux:~/n${n}${cwd ? "/" + cwd : ""}$`;
      case "mac": return `op@mac ${cwd ? cwd.split("/").pop() : "n" + n} %`;
      case "other": return `root@bsd:/n${n}${cwd ? "/" + cwd : ""}#`;
      default: return `[${state.tier.toUpperCase()}:N${n}${cwd ? " /" + cwd : ""}] $`;
    }
  }

  function getAllowedCommands() {
    const base = ["help", "clear", "cls", "cd", "rot13", "rev", "caesar", "base64", "b64", "unhex", "morse", "xor", "calc", "pkg", "apt", "brew", "winget", "install", "os", "fullscreen"];
    const win = ["dir", "type", "set", "findstr", "find"];
    const unix = ["ls", "cat", "env", "grep", "pwd"];
    const extra = { all: ["open", "uname", "id", "whoami"], win: ["whoami"], linux: ["whoami"], mac: ["open", "whoami"], other: ["uname", "id", "whoami"] };
    let list = [...base];
    if (state.osMode === "all") list.push(...win, ...unix);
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
    $("progressFill").style.width = `${(done.length / 30) * 100}%`;
    $("progressText").textContent = `${done.length}/30`;
    $("starText").textContent = `★${stars}`;
    $("coinCount").textContent = String(state.coins);
    $("promptPrefix").textContent = getPromptLabel();
    $("tierSelect").value = state.tier;
    [...$("tierSelect").options].forEach((o) => {
      o.textContent = `${TIER_LABELS[o.value]} ${solvedIn(o.value).length}/30`;
    });

    // A lista de fases só é refeita quando algo muda (evita recriar 30 <option> a cada comando)
    const sig = state.tier + "|" + lvl.index + "|" + done.map((l) => l.id + state.solved[l.id].stars).join(",");
    if (sig !== nodeSelectSig) {
      nodeSelectSig = sig;
      const nodeSel = $("nodeSelect");
      const maxUnlocked = Math.min(30, Math.max(1, state.currentByTier[state.tier], ...done.map((l) => l.index + 1)));
      const frag = document.createDocumentFragment();
      for (let n = 1; n <= 30; n++) {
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
    return isWinStyle()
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
    const chips = [c.ls, c.la, c.env, ...dirChips, ...fileChips, ...pkgChips, "help", c.clear];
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
    const lvl = getLevel();
    $("consoleScreen").replaceChildren();
    const st = STORY[state.tier];
    if (lvl.index === 1 && !state.storySeen[state.tier]) {
      state.storySeen[state.tier] = true;
      saveState();
      appendLine(`${st.chapter}\n${st.intro}`, "line-story");
    }
    appendLine(`${st.chapter} | Fase ${String(lvl.index).padStart(2, "0")}/30`, "line-dim");
    const rec = state.solved[lvl.id];
    if (rec) appendLine(`Fase já resolvida (${starStr(rec.stars)}). Pode jogar de novo, mas sem moedas.`, "line-dim");
    if (!tutorialActive()) {
      const c = cmdNames();
      appendLine(`Comece com '${c.ls}' para listar e '${c.read} <arquivo>' para ler. Toque numa palavra do terminal para usá-la.`, "line-dim");
    }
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
      text: () => "Some VALOR_1 + VALOR_2 (ex: digite calc 10+20). Depois escreva PREFIXO-SOMA na barra de resposta e toque em Enviar.",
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

  function fileNotFound(lvl, name) {
    const names = visibleEntries(lvl, run.cwd, false).map((e) => e.name + (e.dir ? "/" : ""));
    appendLine(`'${name}' não encontrado aqui. Visíveis: ${names.join(", ") || "(nenhum)"}. Tem ocultos? Tente ${isWinStyle() ? "dir /a" : "ls -a"}.`, "line-err");
  }

  const CMD_EQUIV = { ls: "dir", cat: "type", env: "set", grep: "findstr", pwd: "cd", dir: "ls", type: "cat", set: "env", findstr: "grep", find: "grep -c" };

  function safeCalc(expr) {
    const e = String(expr || "").replace(/[x×]/g, (m, o, s) => (/0$/.test(s.slice(0, o)) ? m : "*")).replace(/,/g, ".").trim();
    if (!e || !/^[0-9a-fA-FxXbBoO+\-*/%().\s]+$/.test(e)) return null;
    try {
      const v = Function(`"use strict"; return (${e});`)();
      return typeof v === "number" && isFinite(v) ? v : null;
    } catch (err) {
      return null;
    }
  }

  function getHelpText() {
    const w = isWinStyle();
    const both = state.osMode === "all";
    const pick = (win, unix) => (both ? `${win} / ${unix}` : w ? win : unix);
    return [
      "Comandos disponíveis:",
      `  ${pick("dir", "ls")}              lista arquivos e pastas`,
      `  ${pick("dir /a", "ls -a")}        inclui arquivos OCULTOS (começam com ponto)`,
      `  ${pick("dir /q", "ls -l")}        mostra permissões`,
      `  ${pick("type", "cat")} <arquivo>  mostra o conteúdo`,
      `  ${pick("set", "env")}             variáveis de ambiente`,
      `  ${pick("findstr", "grep")} <termo> <arquivo>   busca linhas`,
      w || both ? "  find /c <termo> <arquivo>   conta linhas" : "",
      !w ? "  grep -c <termo> <arquivo>   conta linhas" : "",
      `  cd <pasta> | cd .. ${w ? "" : "| pwd"}   navega entre pastas`,
      "  rot13 <texto>         decodifica ROT13",
      "  rev <texto>           inverte o texto",
      "  caesar <N> <texto>    desloca letras (use -N para desfazer)",
      "  base64 -d <texto>     decodifica Base64",
      "  unhex <bytes>         converte '41 42' em texto",
      "  morse <código>        traduz Morse",
      "  xor <chave> <números> desfaz XOR",
      "  calc <conta>          calcula (aceita 0b101 e 0x1F)",
      "  (as ferramentas acima aceitam um arquivo no lugar do texto)",
      "  pkg install <pac>     instala tree, xxd, nano, vim",
      "  os <all|win|linux|mac|other>   troca o SO",
      `  fullscreen | ${w ? "cls" : "clear"}`,
      "\nRolar o terminal: roda do mouse, arrastar o dedo, PageUp/PageDown ou Shift+setas."
    ].filter(Boolean).join("\n");
  }

  function listCommand(lvl, cmd, flags, plain) {
    const showAll = flags.some((f) => f === "/a" || f.startsWith("/a:") || (f.startsWith("-") && f.includes("a")));
    const long = flags.some((f) => f === "/q" || (f.startsWith("-") && !f.startsWith("--") && f.includes("l")));
    let dir = run.cwd;
    if (plain[0]) {
      const target = cleanArg(plain[0]);
      const fk = findFile(lvl, target);
      if (fk) {
        appendLine(fk.split("/").pop(), "line-out");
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
      appendLine("(vazio)", "line-dim");
      return;
    }
    if (long) {
      appendLine(items.map((e) => {
        const v = e.dir ? null : lvl.files[e.key];
        const mode = e.dir ? "drwxr-xr-x" : (typeof v === "object" && v.mode) || "-rw-r--r--";
        const size = e.dir ? 0 : entryContent(v).length;
        return `${mode}  ${String(size).padStart(4)}  ${e.name}${e.dir ? "/" : ""}`;
      }).join("\n"), "line-out");
      return;
    }
    appendLine(items.map((e) => e.name + (e.dir ? "/" : "")).join("   "), "line-out");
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

  function runCommand(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return;

    if (state.history[state.history.length - 1] !== trimmed) state.history.push(trimmed);
    if (state.history.length > 80) state.history.shift();
    run.histIndex = state.history.length;
    saveState();
    SFX.run();

    const lvl = getLevel();
    appendLine(`${getPromptLabel()} ${trimmed}`, "line-cmd");

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);
    // Flags: -a, -la, --count (Unix) e /a, /c, /a:h (Windows). "-3" (caesar) e ".-" (Morse) não são flags.
    const isFlag = (a) => /^-{1,2}[a-z]/i.test(a) || /^\/[a-z](:\w+)?$/i.test(a);
    const flags = args.filter(isFlag).map((a) => a.toLowerCase());
    const plain = args.filter((a) => !isFlag(a));
    const arg1 = cleanArg(args[0] || "");
    const rest = trimmed.slice(parts[0].length).trim();

    exec();
    tutorialOnCommand(trimmed);

    function exec() {
      if (cmd === "clear" || cmd === "cls") {
        $("consoleScreen").replaceChildren();
        return;
      }
      if (cmd === "help" || cmd === "ajuda" || cmd === "?") {
        appendLine(getHelpText(), "line-out");
        return;
      }
      if (cmd === "fullscreen" || cmd === "fs") {
        toggleFullscreen();
        appendLine("Alternando tela cheia.", "line-ok");
        return;
      }
      if (cmd === "os") {
        const mode = arg1.toLowerCase();
        if (["all", "win", "linux", "mac", "other"].includes(mode)) {
          state.osMode = mode;
          saveState();
          renderUI();
          appendLine(`SO alterado para: ${mode.toUpperCase()}`, "line-ok");
        } else {
          appendLine("Uso: os <all|win|linux|mac|other>", "line-warn");
        }
        return;
      }

      if (["pkg", "apt", "apt-get", "brew", "winget", "install"].includes(cmd)) {
        const direct = cmd === "install";
        const sub = direct ? "install" : (args[0] || "").toLowerCase();
        const name = (direct ? args[0] || "" : args[1] || "").toLowerCase();
        const avail = Object.keys(INSTALLABLE_PKGS).join(", ");
        if (sub === "list" || sub === "installed") {
          appendLine(state.installedPkgs.length ? `Instalados: ${state.installedPkgs.join(", ")}` : `Nenhum pacote instalado. Disponíveis: ${avail}`, "line-out");
          return;
        }
        if (sub === "install") {
          if (!name) { appendLine(`Pacotes disponíveis: ${avail}`, "line-warn"); return; }
          if (!INSTALLABLE_PKGS[name]) { appendLine(`Pacote '${name}' não existe. Disponíveis: ${avail}`, "line-err"); return; }
          const had = state.installedPkgs.includes(name);
          if (!had) {
            state.installedPkgs.push(name);
            saveState();
            renderUI();
          }
          appendLine(had ? `'${name}' já está instalado.` : `[OK] '${name}' instalado e salvo. ${INSTALLABLE_PKGS[name]}`, "line-ok");
          return;
        }
        appendLine(`Uso: ${cmd} install <${Object.keys(INSTALLABLE_PKGS).join("|")}> ou ${cmd} list`, "line-warn");
        return;
      }

      if (INSTALLABLE_PKGS[cmd] && !state.installedPkgs.includes(cmd)) {
        appendLine(`'${cmd}' não está instalado. Use: pkg install ${cmd}`, "line-warn");
        return;
      }
      if (state.installedPkgs.includes(cmd)) {
        if (cmd === "tree") {
          appendLine(treeText(lvl), "line-out");
          return;
        }
        const target = cleanArg(plain[0] || "");
        const content = readFile(lvl, target);
        if (content === null) {
          if (!target) appendLine(`Uso: ${cmd} <arquivo>`, "line-err");
          else fileNotFound(lvl, target);
          return;
        }
        if (cmd === "xxd") {
          appendLine(Array.from(content).map((ch) => ch.charCodeAt(0).toString(16).padStart(2, "0")).join(" "), "line-out");
          return;
        }
        appendLine(`--- [${cmd}] ${target} ---\n${content}\n--- fim ---`, "line-out");
        return;
      }

      const allowed = getAllowedCommands();
      if (!allowed.includes(cmd)) {
        const eq = CMD_EQUIV[cmd];
        if (eq && allowed.includes(eq.split(" ")[0])) {
          appendLine(`'${cmd}' não existe no modo ${state.osMode.toUpperCase()}. Aqui use '${eq}'.`, "line-warn");
        } else {
          appendLine(`Comando não reconhecido: '${cmd}'. Digite 'help' para ver a lista.`, "line-err");
        }
        return;
      }

      switch (cmd) {
        case "dir":
        case "ls":
          listCommand(lvl, cmd, flags, plain);
          return;

        case "cd": {
          if (!arg1) {
            if (isWinStyle()) appendLine(getPromptLabel().replace(/>$/, ""), "line-out");
            else run.cwd = "";
            break;
          }
          const d = findDir(lvl, arg1);
          if (d === null) {
            if (findFile(lvl, arg1)) appendLine(`'${arg1}' é um arquivo, não uma pasta. Use ${cmdNames().read} para ler.`, "line-err");
            else appendLine(`Pasta '${arg1}' não encontrada.`, "line-err");
            return;
          }
          run.cwd = d;
          break;
        }

        case "pwd":
          appendLine("/" + run.cwd, "line-out");
          return;

        case "type":
        case "cat": {
          if (!arg1) {
            appendLine(`Uso: ${cmd} <arquivo>`, "line-err");
            return;
          }
          const content = readFile(lvl, arg1);
          if (content === null) {
            if (findDir(lvl, arg1) !== null) appendLine(`'${arg1}' é uma pasta. Use cd ${arg1}.`, "line-err");
            else fileNotFound(lvl, arg1);
            return;
          }
          appendLine(content, "line-out");
          return;
        }

        case "set":
        case "env": {
          const keys = Object.keys(lvl.envVars);
          appendLine(keys.length ? keys.map((k) => `${k}=${lvl.envVars[k]}`).join("\n") : "(sem variáveis)", "line-out");
          return;
        }

        case "findstr":
        case "grep":
        case "find": {
          if (plain.length < 2) {
            appendLine(`Uso: ${cmd === "find" ? "find /c" : cmd} <termo> <arquivo>`, "line-err");
            return;
          }
          const term = cleanArg(plain.slice(0, -1).join(" ")).toLowerCase();
          const fname = cleanArg(plain[plain.length - 1]);
          const content = readFile(lvl, fname);
          if (content === null) {
            fileNotFound(lvl, fname);
            return;
          }
          const hits = content.split("\n").filter((ln) => ln.toLowerCase().includes(term));
          const count = cmd === "find" ? flags.includes("/c") : flags.some((f) => f === "-c" || f === "--count");
          if (count) {
            appendLine(cmd === "find" ? `---------- ${fname.toUpperCase()}: ${hits.length}` : String(hits.length), "line-ok");
            return;
          }
          appendLine(hits.length ? hits.join("\n") : "(nenhuma linha encontrada)", hits.length ? "line-ok" : "line-dim");
          if (hits.length > 1) appendLine(`(${hits.length} linhas)`, "line-dim");
          return;
        }

        case "rot13":
          if (!rest) { appendLine("Uso: rot13 <texto ou arquivo>", "line-err"); return; }
          appendLine(`ROT13: ${LV.rot13Str(textOrFile(lvl, cleanArg(rest)))}`, "line-ok");
          return;

        case "rev":
          if (!rest) { appendLine("Uso: rev <texto ou arquivo>", "line-err"); return; }
          appendLine(`Invertido: ${LV.revStr(textOrFile(lvl, cleanArg(rest)))}`, "line-ok");
          return;

        case "caesar": {
          const k = parseInt(args[0], 10);
          const txt = cleanArg(args.slice(1).join(" "));
          if (isNaN(k) || !txt) {
            appendLine("Uso: caesar <N> <texto>   (ex: caesar -3 KHOOR desfaz deslocamento 3)", "line-err");
            return;
          }
          appendLine(`César (${k > 0 ? "+" : ""}${k}): ${LV.caesarStr(textOrFile(lvl, txt), k)}`, "line-ok");
          return;
        }

        case "base64":
        case "b64": {
          const txt = cleanArg(plain.join(" "));
          if (!txt) { appendLine("Uso: base64 -d <texto ou arquivo>", "line-err"); return; }
          const decode = cmd === "b64" || flags.some((f) => f === "-d" || f === "--decode");
          const src = textOrFile(lvl, txt).trim();
          if (decode) {
            try {
              appendLine(`Decodificado: ${atob(src.replace(/\s+/g, ""))}`, "line-ok");
            } catch (err) {
              appendLine("Isso não é Base64 válido.", "line-err");
            }
          } else {
            appendLine(`Base64: ${btoa(unescape(encodeURIComponent(src)))}`, "line-ok");
          }
          return;
        }

        case "unhex": {
          const bytes = textOrFile(lvl, cleanArg(rest)).replace(/0x/gi, "").match(/[0-9a-fA-F]{2}/g);
          if (!bytes) { appendLine("Uso: unhex <bytes ou arquivo>   (ex: unhex 4F 49)", "line-err"); return; }
          appendLine(`Texto: ${bytes.map((h) => String.fromCharCode(parseInt(h, 16))).join("")}`, "line-ok");
          return;
        }

        case "morse": {
          const src = textOrFile(lvl, cleanArg(rest)).trim();
          if (!src) { appendLine("Uso: morse <código ou arquivo>   (ex: morse .- -...)", "line-err"); return; }
          appendLine(/^[.\-\s/]+$/.test(src) ? `Morse: ${LV.morseDecode(src)}` : `Morse: ${LV.morseEncode(src)}`, "line-ok");
          return;
        }

        case "xor": {
          const k = parseInt(args[0], 10);
          const src = textOrFile(lvl, cleanArg(args.slice(1).join(" ")));
          const nums = (src.match(/\d+/g) || []).map(Number);
          if (isNaN(k) || !nums.length) { appendLine("Uso: xor <chave> <números ou arquivo>   (ex: xor 7 70 66)", "line-err"); return; }
          appendLine(`XOR ${k}: ${nums.map((n) => String.fromCharCode(n ^ k)).join("")}`, "line-ok");
          return;
        }

        case "calc": {
          const v = safeCalc(rest);
          appendLine(v === null ? "Uso: calc <conta>   (ex: calc 12+30, calc 0b1010, calc 0x3F)" : `= ${v}`, v === null ? "line-err" : "line-ok");
          return;
        }

        case "uname":
          appendLine("CMD-ZERO-BSD 14.2-RELEASE amd64", "line-out");
          return;

        case "id":
        case "whoami":
          appendLine(cmd === "id" ? `uid=1000(${state.name}) gid=1000(operadores)` : state.name, "line-out");
          return;

        case "open":
          appendLine("[open] Nada para abrir aqui. Use cat para ler arquivos.", "line-out");
          return;

        default:
          appendLine(`Comando não reconhecido: '${cmd}'. Digite 'help'.`, "line-err");
          return;
      }
      // cd chega aqui: atualiza prompt e atalhos
      $("promptPrefix").textContent = getPromptLabel();
      renderQuickChips();
    }
  }

  // ===================== Resposta, recompensas e conquistas =====================
  const normalizeKey = (str) => String(str || "").trim().toUpperCase().replace(/\s+/g, " ");

  function validateAnswer(raw) {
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
      appendLine(`[X] Resposta incorreta. Formato esperado: ${lvl.format}`, "line-err");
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
    if (lvl.index < 30) state.currentByTier[lvl.tier] = nextOpen ? nextOpen.index : lvl.index + 1;
    saveState();
    renderUI();

    if (tierDoneNow) {
      setTimeout(() => openTierModal(lvl.tier), 900);
    } else if (lvl.index < 30) {
      setTimeout(() => { renderUI(); renderBoot(); }, 1300);
    } else {
      const missing = LEVELS[lvl.tier].filter((l) => !state.solved[l.id]).map((l) => l.index);
      if (missing.length) appendLine(`Fase 30 concluída! Ainda faltam neste nível: ${missing.join(", ")}.`, "line-warn");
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
    target.value = v && !/\s$/.test(v) && run.lastInput !== "hash" ? `${v} ${tok}` : v + tok;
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
    const cells = [[`★ ${stars}/90`, "estrelas"], [`${perfect}/30`, "fases perfeitas"], [`${noHint}/30`, "sem dicas"], [`◎ ${state.coins}`, "moedas"]];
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
    const text = `Concluí o nível ${TIER_LABELS[tier]} do CMD-ZERO com ★${stars}/90!${url ? " Jogue também: " + url : ""}`;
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
    const keep = { name: state.name, avatar: state.avatar, photoData: state.photoData, theme: state.theme, sound: state.sound, fontScale: state.fontScale, osMode: state.osMode };
    applyNewState(Object.assign(defaultState(), keep));
    closeModal("menuModal");
    showToast("Progresso reiniciado");
  }

  function toggleFullscreen() {
    const el = $("appRoot");
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => el.classList.toggle("pseudo-fullscreen"));
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.classList.toggle("pseudo-fullscreen");
    }
  }

  // ===================== Eventos =====================
  const cmdInp = $("cmdInput");
  cmdInp.addEventListener("input", updateAutocomplete);
  cmdInp.addEventListener("focus", () => { run.lastInput = "cmd"; });
  $("hashInput").addEventListener("focus", () => { run.lastInput = "hash"; });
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
      $("hashInput").value = t.trim();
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
    const sel = window.getSelection();
    if (sel && sel.toString()) return;
    const tok = tokenAt(e.clientX, e.clientY);
    if (tok) insertToken(tok);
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
  $("btnFullscreen").addEventListener("click", () => { closeModal("menuModal"); toggleFullscreen(); });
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

  // PWA: funciona offline quando servido por http(s)
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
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
