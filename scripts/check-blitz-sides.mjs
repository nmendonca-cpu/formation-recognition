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

for (const { value: baseBoardId, call } of blitz.BLITZ_BASE_BOARD_OPTIONS) {
  for (const frontMode of ['4-3', '4-4']) {
    for (const { value: boardSpot } of blitz.BLITZ_BOARD_SPOT_OPTIONS) {
      const board = buildBlitzBoardShell(baseBoardId, frontMode, boardSpot, deps);
      const ballX = blitz.getBlitzOriginX(board.offensePlayers);
      for (const { value: callId, label } of blitz.BLITZ_CALL_OPTIONS) {
        boards++;
        const overlays = blitz.buildBlitzTemplateOverlays({ ...board, callId, baseBoardId, frontMode });
        for (const overlay of overlays) {
          const { defenderId, pathwayId } = overlay.pathway ?? {};
          if (!defendersToCheck.has(defenderId) || !flatPathways.has(pathwayId)) continue;
          const defender = board.defensePlayers.find((player) => player.id === defenderId);
          const end = overlay.path.at(-1);
          if (defenderId === 'FS' && defender.x === ballX) continue;
          paths++;
          const alignSide = defender.x < ballX ? 'left' : 'right';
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
process.exitCode = crossings ? 1 : 0;
