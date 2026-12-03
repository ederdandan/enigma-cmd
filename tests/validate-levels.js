/* Valida as 120 fases para várias sementes de jogador.
 * Uso: node tests/validate-levels.js [quantidadeDeSementes]
 * Falha (exit 1) se houver resposta repetida, conteúdo repetido, tipo repetido
 * em fases seguidas, tipo compartilhado entre níveis, valor inválido ou dica 3
 * que entregue a resposta montada.
 */
"use strict";
require("../js/levels.js");
const { TIERS, buildLevels, TIER_POOLS } = globalThis.CZLevels;

const seeds = Number(process.argv[2]) || 300;
const errors = [];
const fail = (msg) => { if (errors.length < 40) errors.push(msg); else errors.length++; };

// 1. Tipos não podem se repetir entre níveis
const owner = {};
for (const t of TIERS) for (const k of TIER_POOLS[t]) {
  if (owner[k]) fail(`tipo ${k} está em ${owner[k]} e ${t}`);
  owner[k] = t;
}

const crossSeed = {};
for (let n = 0; n < seeds; n++) {
  const seed = n === 0 ? 1 : (n * 2654435761) >>> 0;
  const L = buildLevels(seed);
  const answers = new Map();
  const contents = new Map();
  for (const t of TIERS) {
    if (L[t].length !== 30) fail(`seed ${seed}: ${t} tem ${L[t].length} fases`);
    if (t === "facil" && L[t][0].kind !== "envSum") fail(`seed ${seed}: fase 1 não é o tutorial`);
    L[t].forEach((l, k) => {
      const json = JSON.stringify(l);
      if (/undefined|NaN|null/.test(json)) fail(`seed ${seed} ${l.id}: valor inválido`);
      if (!/^[A-Z0-9_-]+$/.test(l.answer)) fail(`seed ${seed} ${l.id}: resposta com caractere inválido '${l.answer}'`);
      if (l.hints.length !== 3) fail(`seed ${seed} ${l.id}: ${l.hints.length} dicas`);
      if (l.hints[2].includes(l.answer)) fail(`seed ${seed} ${l.id}: dica 3 entrega a resposta`);
      if (k > 0 && L[t][k - 1].kind === l.kind) fail(`seed ${seed} ${l.id}: mesmo tipo da fase anterior`);
      if (answers.has(l.answer)) fail(`seed ${seed}: resposta ${l.answer} em ${answers.get(l.answer)} e ${l.id}`);
      answers.set(l.answer, l.id);
      const c = JSON.stringify([l.files, l.envVars]);
      if (contents.has(c)) fail(`seed ${seed}: conteúdo igual em ${contents.get(c)} e ${l.id}`);
      contents.set(c, l.id);
      if (n < 20) (crossSeed[l.id] = crossSeed[l.id] || new Set()).add(l.answer);
    });
  }
}

// 2. Sementes diferentes devem gerar respostas diferentes para a mesma fase
const sameEverywhere = Object.entries(crossSeed).filter(([, v]) => v.size < 2).map(([k]) => k);
if (sameEverywhere.length) fail(`fases com a mesma resposta para todos os jogadores: ${sameEverywhere.join(", ")}`);

const L = buildLevels(1);
for (const t of TIERS) {
  const counts = {};
  L[t].forEach((l) => (counts[l.kind] = (counts[l.kind] || 0) + 1));
  console.log(`${t.padEnd(8)} ${Object.keys(counts).length} tipos: ${Object.entries(counts).map(([k, v]) => `${k}x${v}`).join(" ")}`);
}
console.log(`${seeds} sementes x 120 fases verificadas. Tipos: ${Object.keys(owner).length}.`);

if (errors.length) {
  console.error(`\nFALHOU (${errors.length} problemas):\n- ` + errors.filter(Boolean).join("\n- "));
  process.exit(1);
}
console.log("OK: todas as fases são únicas e válidas.");
