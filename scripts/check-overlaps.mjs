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
