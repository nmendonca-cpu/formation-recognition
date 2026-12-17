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
const deps = { ...formation, ...alignment };

const defendersToCheck = new Set(['Ni', 'BS', 'FS']);
const flatPathways = new Set(['curl_flat', 'weak_curl_flat', 'mcd', 'weak_mcd', 'wall_flat', 'weak_wall_flat']);
let boards = 0;
let paths = 0;
let crossings = 0;
let qbNameBoards = 0;
let deDrops = 0;
let dropMismatches = 0;

for (const { value: baseBoardId, call } of blitz.BLITZ_BASE_BOARD_OPTIONS) {
  for (const frontMode of ['4-3', '4-4']) {
    for (const { value: boardSpot } of blitz.BLITZ_BOARD_SPOT_OPTIONS) {
      const board = buildBlitzBoardShell(baseBoardId, frontMode, boardSpot, deps);
      const ballX = blitz.getBlitzOriginX(board.offensePlayers);
      const passAway = board.passStrength === 'left' ? 'right' : 'left';
      const nonReceivers = new Set([...formation.FIXED_OL_IDS, 'QB', 'RB', 'R', 'F', 'FB']);
      const receivers = board.offensePlayers.filter((player) => !nonReceivers.has(player.id));
      const countOn = (side) => receivers.filter((player) => side === 'left' ? player.x < ballX : player.x > ballX).length;
      const isThreeByOne = countOn(board.passStrength) === 3 && countOn(passAway) === 1;
      const boundarySide = boardSpot === 'hash' ? (ballX < 50 ? 'left' : 'right') : null;
      for (const { value: callId, label } of blitz.BLITZ_CALL_OPTIONS) {
        boards++;
        const isQbName = blitz.getBlitzCallType(callId) === 'last_name';
        if (isQbName) qbNameBoards++;
        const overlays = blitz.buildBlitzTemplateOverlays({ ...board, callId, baseBoardId, frontMode });
        for (const overlay of overlays) {
          const { defenderId, pathwayId, layer } = overlay.pathway ?? {};
          const isFlat = defendersToCheck.has(defenderId) && flatPathways.has(pathwayId);
          const isDeDrop = isQbName && ['SDE', 'WDE'].includes(defenderId) && ['coverage', 'cover2'].includes(layer);
          if (!isFlat && !isDeDrop) continue;
          const defender = board.defensePlayers.find((player) => player.id === defenderId);
          const alignSide = defender.x < ballX ? 'left' : 'right';
          if (isDeDrop) {
            deDrops++;
            const expected = alignSide === boundarySide || (isThreeByOne && alignSide === passAway) ? 'drop_curl_flat' : 'drop_hook';
            if (pathwayId !== expected) {
              console.log(`${label} | ${frontMode} | ${call} | ${boardSpot.toUpperCase()} | ${defenderId} drop: ${pathwayId}, expected ${expected}`);
              dropMismatches++;
            }
            continue;
          }
          const end = overlay.path.at(-1);
          if (defenderId === 'FS' && defender.x === ballX) continue;
          paths++;
          if ((alignSide === 'left' && end.x > ballX) || (alignSide === 'right' && end.x < ballX)) {
            console.log(`${label} | ${frontMode} | ${call} | ${boardSpot.toUpperCase()} | ${defenderId} ${pathwayId} | x=${defender.x} -> ${end.x}, ball=${ballX}`);
            crossings++;
          }
        }
      }
    }
  }
}

console.log(`${crossings} cross-field C/F-family paths across ${paths} assignments on ${boards} Blitz boards.`);
console.log(`${dropMismatches} incorrect DE drop assignments across ${deDrops} drops on ${qbNameBoards} QB-name boards.`);
process.exitCode = crossings || dropMismatches ? 1 : 0;
