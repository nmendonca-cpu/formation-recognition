import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const modules = new Map();

// Use the app's TypeScript generators and resolve its @/ imports without Next.js.
function loadSource(path) {
  if (modules.has(path)) return modules.get(path).exports;
  const module = { exports: {} };
  modules.set(path, module);
  const require = createRequire(path);
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  function requireSource(specifier) {
    if (!specifier.startsWith('@/') && !specifier.startsWith('.')) return require(specifier);
    const target = specifier.startsWith('@/')
      ? resolve(root, specifier.slice(2))
      : resolve(dirname(path), specifier);
    return loadSource(extname(target) ? target : `${target}.ts`);
  }
  new Function('require', 'module', 'exports', outputText)(requireSource, module, module.exports);
  return module.exports;
}

const formation = loadSource(resolve(root, 'lib/formation/formationLogic.ts'));
const alignment = loadSource(resolve(root, 'lib/alignment/alignmentLogic.ts'));
const blitz = loadSource(resolve(root, 'lib/blitz/blitzLogic.ts'));
const { buildBlitzBoardShell } = loadSource(resolve(root, 'lib/blitz/blitzRenderer.ts'));

const bubbleDiameter = 40;
const olGap = Math.min(...[formation.getLineXs(false), formation.getLineXs(true)].map((xs) => xs[1] - xs[0]));
// Include the two one-pixel field borders in the board's outer width.
const desktopWidth = bubbleDiameter / (olGap / 100) + 2;
const fieldWidth = desktopWidth - 2;
const fieldHeight = (bubbleDiameter / formation.BUBBLE_Y) * 100;
const fronts = ['4-3', '4-4'];
let boards = 0;
let overlaps = 0;

function checkBoard(name, players) {
  boards++;
  const pixels = players.map(({ id, x, y }) => ({ id, x: x * fieldWidth / 100, y: y * fieldHeight / 100 }));
  for (const [i, player] of pixels.entries()) {
    for (const other of pixels.slice(i + 1)) {
      const distance = Math.hypot(player.x - other.x, player.y - other.y);
      if (distance < bubbleDiameter - 1e-9) {
        console.log(`${name} | ${player.id} / ${other.id} | ${distance.toFixed(2)} px`);
        overlaps++;
      }
    }
  }
}

for (const [calls, build] of [
  [formation.ALIGNMENT_CALLS, formation.buildFoothillFormation],
  [formation.PRO_CALLS, formation.buildProFormation],
  [formation.WING_T_CALLS, formation.buildWingTFormation],
]) {
  for (const call of calls) {
    for (const wide of [false, true]) {
      const layout = build(call, wide);
      const name = `${layout.playbook} ${call} (${wide ? 'wide' : 'non-wide'})`;
      checkBoard(`Formation | ${name}`, layout.players);
      const landmarks = alignment.getAlignmentLandmarks(layout);
      for (const front of fronts) {
        const answer = alignment.getAlignmentAnswerKey(layout, landmarks, front);
        checkBoard(`Alignment ${front} | ${name}`, [...layout.players, ...alignment.getDefensePlayersFromAnswerKey(answer)]);
      }
    }
  }
}

// Formation Trainer ("formation" line spacing) draws playbook ovals, not 40px bubbles: OL 36×24, C 28×24,
// skill 40×28 px on a 950px-wide field, scaling with the field (FORMATION_SYMBOL_REFERENCE_WIDTH), so at
// this check's 800px width they are 800/950 of that.
const formationSymbolScale = 800 / 950;
const symbolSize = (id) => (id === 'C' ? [28, 24] : ['LT', 'LG', 'RG', 'RT'].includes(id) ? [36, 24] : [40, 28]).map((px) => px * formationSymbolScale);
// Distance from an oval's center to its edge in the direction (dx, dy).
const ovalRadius = ([w, h], dx, dy) => {
  const a = w / 2;
  const b = h / 2;
  const d = Math.hypot(dx, dy) || 1;
  return (a * b) / Math.hypot(b * (dx / d), a * (dy / d));
};
function checkFormationBoard(name, players) {
  boards++;
  const pixels = players.map(({ id, x, y }) => ({ id, x: x * fieldWidth / 100, y: y * fieldHeight / 100 }));
  for (const [i, player] of pixels.entries()) {
    for (const other of pixels.slice(i + 1)) {
      const dx = other.x - player.x;
      const dy = other.y - player.y;
      const reach = ovalRadius(symbolSize(player.id), dx, dy) + ovalRadius(symbolSize(other.id), dx, dy);
      if (Math.hypot(dx, dy) < reach - 1e-9) {
        console.log(`${name} | ${player.id} / ${other.id} | ${Math.hypot(dx, dy).toFixed(2)} px (needs ${reach.toFixed(2)})`);
        overlaps++;
      }
    }
  }
}
for (const [calls, build] of [
  [formation.ALIGNMENT_CALLS, formation.buildFoothillFormation],
  [formation.PRO_CALLS, formation.buildProFormation],
  [formation.WING_T_CALLS, formation.buildWingTFormation],
]) {
  for (const call of calls) {
    const layout = build(call, 'formation');
    checkFormationBoard(`Formation Trainer | ${layout.playbook} ${call}`, layout.players);
  }
}

for (const { value, call } of blitz.BLITZ_BASE_BOARD_OPTIONS) {
  for (const front of fronts) {
    for (const spot of ['mof', 'hash']) {
      const board = buildBlitzBoardShell(value, front, spot, { ...formation, ...alignment });
      checkBoard(`Blitz ${front} | ${call} (${spot})`, [...board.offensePlayers, ...board.defensePlayers]);
    }
  }
}

console.log(`${overlaps} overlapping pairs across ${boards} boards (${fieldWidth} × ${fieldHeight.toFixed(2)} px, ${bubbleDiameter} px bubbles).`);
process.exitCode = overlaps ? 1 : 0;
