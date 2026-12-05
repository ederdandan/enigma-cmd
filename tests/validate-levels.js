/* Valida as 60 fases para várias sementes de jogador.
 * Uso: node tests/validate-levels.js [quantidadeDeSementes]
 * Falha (exit 1) se houver: tipo repetido em qualquer lugar do jogo, fase que não ensina
 * nenhum conceito novo, conceito sem manual, resposta ou conteúdo repetido, valor inválido,
 * dica 3 que entregue a resposta, ou curva de dificuldade que não sobe.
 */
"use strict";
require("../js/levels.js");
const { TIERS, PER_TIER, buildLevels, TIER_POOLS, MANUAL, md5 } = globalThis.CZLevels;

const seeds = Number(process.argv[2]) || 300;
const errors = [];
const fail = (msg) => { if (errors.length < 40) errors.push(msg); else errors.length++; };

// 0. MD5 correto (usado pelo md5sum do terminal)
if (md5("") !== "d41d8cd98f00b204e9800998ecf8427e") fail(`md5("") = ${md5("")}`);
if (md5("The quick brown fox jumps over the lazy dog") !== "9e107d9d372bb6826bd81d3542a419d6") fail("md5 da frase de teste errado");

// 1. Nenhum tipo aparece duas vezes no jogo
const owner = {};
for (const t of TIERS) {
  if (TIER_POOLS[t].length !== PER_TIER) fail(`${t} tem ${TIER_POOLS[t].length} tipos (esperado ${PER_TIER})`);
  for (const k of TIER_POOLS[t]) {
    if (owner[k]) fail(`tipo ${k} está em ${owner[k]} e ${t}`);
    owner[k] = t;
  }
}

// 2. Toda fase ensina pelo menos um conceito inédito, e todo conceito tem manual
{
  const L = buildLevels(1);
  const seen = new Set();
  for (const t of TIERS) for (const l of L[t]) {
    if (!l.learn || !l.learn.length) fail(`${l.id}: sem conceitos (learn)`);
    (l.learn || []).forEach((c) => { if (!MANUAL[c]) fail(`${l.id}: conceito '${c}' sem verbete no MANUAL`); });
    const fresh = (l.learn || []).filter((c) => !seen.has(c));
    if (!fresh.length) fail(`${l.id} (${l.kind}): não ensina nada novo (${l.learn.join(", ")})`);
    (l.learn || []).forEach((c) => seen.add(c));
  }
  const unused = Object.keys(MANUAL).filter((c) => !seen.has(c));
  if (unused.length) fail(`verbetes do MANUAL sem fase: ${unused.join(", ")}`);
}

const crossSeed = {};
for (let n = 0; n < seeds; n++) {
  const seed = n === 0 ? 1 : (n * 2654435761) >>> 0;
  const L = buildLevels(seed);
  const answers = new Map();
  const contents = new Map();
  for (const t of TIERS) {
    if (L[t].length !== PER_TIER) fail(`seed ${seed}: ${t} tem ${L[t].length} fases`);
    if (t === "facil" && L[t][0].kind !== "envSum") fail(`seed ${seed}: fase 1 não é o tutorial`);
    L[t].forEach((l) => {
      const json = JSON.stringify(l);
      if (/undefined|NaN/.test(json)) fail(`seed ${seed} ${l.id}: valor inválido`);
      if (!/^[A-Z0-9_-]+$/.test(l.answer)) fail(`seed ${seed} ${l.id}: resposta com caractere inválido '${l.answer}'`);
      if (l.hints.length !== 3) fail(`seed ${seed} ${l.id}: ${l.hints.length} dicas`);
      if (l.hints.some((h) => h.toUpperCase().includes(l.answer))) fail(`seed ${seed} ${l.id}: dica entrega a resposta`);
      if (answers.has(l.answer)) fail(`seed ${seed}: resposta ${l.answer} em ${answers.get(l.answer)} e ${l.id}`);
      answers.set(l.answer, l.id);
      const c = JSON.stringify([l.files, l.envVars, l.net, l.procs, l.cron]);
      if (contents.has(c)) fail(`seed ${seed}: conteúdo igual em ${contents.get(c)} e ${l.id}`);
      contents.set(c, l.id);
      if (n < 20) (crossSeed[l.id] = crossSeed[l.id] || new Set()).add(l.answer);
    });
  }
}

// 3. Sementes diferentes devem gerar respostas diferentes para a mesma fase
const sameEverywhere = Object.entries(crossSeed).filter(([, v]) => v.size < 2).map(([k]) => k);
if (sameEverywhere.length) fail(`fases com a mesma resposta para todos os jogadores: ${sameEverywhere.join(", ")}`);

// 4. Curva: cada nível exige mais que o anterior, e o fim do nível mais que o começo
const L = buildLevels(1);
const avg = (arr) => arr.reduce((a, l) => a + l.steps, 0) / arr.length;
let prevAvg = 0;
for (const t of TIERS) {
  const a = avg(L[t]);
  const first = avg(L[t].slice(0, 5));
  const last = avg(L[t].slice(-5));
  console.log(`${t.padEnd(8)} etapas média ${a.toFixed(1)} (fases 1-5: ${first.toFixed(1)}, 11-15: ${last.toFixed(1)}) | ${L[t].map((l) => l.kind).join(" ")}`);
  if (a <= prevAvg) fail(`curva: ${t} (média ${a.toFixed(2)}) não é mais trabalhoso que o nível anterior (${prevAvg.toFixed(2)})`);
  if (last <= first) fail(`curva: em ${t} as fases 11-15 (${last.toFixed(2)}) não são mais trabalhosas que as 1-5 (${first.toFixed(2)})`);
  prevAvg = a;
}
console.log(`${seeds} sementes x ${PER_TIER * TIERS.length} fases verificadas. Tipos: ${Object.keys(owner).length}. Conceitos: ${Object.keys(MANUAL).length}.`);

if (errors.length) {
  console.error(`\nFALHOU (${errors.length} problemas):\n- ` + errors.filter(Boolean).join("\n- "));
  process.exit(1);
}
console.log("OK: todas as fases são únicas, válidas e cada uma ensina algo novo.");
