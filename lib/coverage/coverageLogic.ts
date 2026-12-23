import { getHash, type PlayerDot, type Side } from "@/lib/formation/formationLogic";
import {
  THREE_BY_ONE_CONCEPTS,
  TWO_BY_TWO_CONCEPTS,
  buildRoutePath,
  buildThreeByOnePassConceptPreview,
  buildTwoByTwoPassConceptPreview,
  type PassConceptBoardKind,
  type PassConceptPreview,
} from "@/lib/passConcept/passConceptLogic";

// Coverage mode: our coverage calls animated against a Pass Concept route concept.
// Everything here is in "offense coordinates" (the Pass Concept preview space): x 0-100 across the
// field, y = LOS + yards * 3 going downfield. The board flips it so the offense sits at the bottom.
// Strength and field are to the right (the X side in 2x2, the trips side in 3x1).

export type CoverageId = "match" | "swap" | "skate" | "buzz" | "mable" | "cloud" | "sky" | "tampa";
export type CoverageFront = "4-3" | "4-4";
export type DefenderId = "FC" | "BC" | "FS" | "BS" | "Ni" | "M" | "W";
export type CoverageTechnique =
  | "deep13"
  | "mof"
  | "mcd"
  | "spotCF"
  | "hook"
  | "vertHook"
  | "hole"
  | "runThru"
  | "deepHalf"
  | "sinkFlat"
  | "mod"
  | "skySafety";

export type CoverageRole = { tech: CoverageTechnique; side: Side; label: string };

export type CoverageDefinition = {
  id: CoverageId;
  name: string;
  front: CoverageFront;
  family: string;
  detail: string;
  roles: Record<DefenderId, CoverageRole>;
};

export type CoveragePoint = { x: number; y: number };
export type CoverageNote = { t: number; id: string; text: string };
export type CoverageFrame = { t: number; offense: Record<string, CoveragePoint>; defense: Record<string, CoveragePoint> };

export type CoverageRep = {
  title: string;
  conceptName: string;
  coverage: CoverageDefinition;
  boardKind: PassConceptBoardKind;
  losY: number;
  receivers: { id: string; route: string; color: string; side: Side; number: number }[];
  defenders: { id: DefenderId; role: CoverageRole }[];
  frames: CoverageFrame[];
  duration: number;
  notes: CoverageNote[];
};

export const COVERAGE_LOS_Y = 28;
const Y_PER_YARD = 3;
// The board is 53.3 yards wide across 100 field units.
const X_PER_YARD = 100 / 53.33;
const DT = 1 / 30;
const RECEIVER_SPEED = 7;
const DB_SPEED = 7.2;
const LB_SPEED = 6.2;
const REACT_TIME = 0.25;
const MAX_DEPTH = 22;
const SETTLE_TIME = 1.5;
const CORNER_BAIL_SPEED = 3.5;
// The MOF safety's priority routes.
const MOF_PRIORITY_ROUTES = ["Seam", "Post"];
const MOF_BAIL_SPEED = 3;

const both = (tech: CoverageTechnique, label: string) => ({ right: { tech, side: "right" as Side, label }, left: { tech, side: "left" as Side, label } });
const role = (tech: CoverageTechnique, side: Side, label: string): CoverageRole => ({ tech, side, label });

const COVER_3_CORNERS = {
  FC: role("deep13", "right", "Match 1/3"),
  BC: role("deep13", "left", "Match 1/3"),
};

export const COVERAGES: CoverageDefinition[] = [
  {
    id: "match",
    name: "Match",
    front: "4-4",
    family: "Cover 3",
    detail: "4-4 Cover 3. FS plays MOF. Ni and BS play MCD on the curl/flat.",
    roles: {
      ...COVER_3_CORNERS,
      FS: role("mof", "right", "MOF"),
      Ni: role("mcd", "right", "Str C/F (MCD)"),
      BS: role("mcd", "left", "Wk C/F (MCD)"),
      M: role("hook", "right", "Str Hook"),
      W: role("hook", "left", "Wk Hook"),
    },
  },
  {
    id: "swap",
    name: "Swap",
    front: "4-3",
    family: "Cover 3",
    detail: "FS rotates down to MCD. BS rotates to MOF.",
    roles: {
      ...COVER_3_CORNERS,
      BS: role("mof", "left", "MOF"),
      FS: role("mcd", "right", "Str C/F (MCD)"),
      W: role("spotCF", "left", "Wk C/F"),
      Ni: role("hook", "right", "Str Hook"),
      M: role("hook", "left", "Wk Hook"),
    },
  },
  {
    id: "skate",
    name: "Skate",
    front: "4-3",
    family: "Cover 3",
    detail: "BS rotates down to MCD. FS rotates to MOF.",
    roles: {
      ...COVER_3_CORNERS,
      FS: role("mof", "right", "MOF"),
      Ni: role("mcd", "right", "Str C/F (MCD)"),
      BS: role("mcd", "left", "Wk C/F (MCD)"),
      M: role("hook", "right", "Str Hook"),
      W: role("hook", "left", "Wk Hook"),
    },
  },
  {
    id: "buzz",
    name: "Buzz",
    front: "4-3",
    family: "Cover 3",
    detail: "BS rotates down to the weak hook. FS rotates to MOF.",
    roles: {
      ...COVER_3_CORNERS,
      FS: role("mof", "right", "MOF"),
      Ni: role("mcd", "right", "Str C/F (MCD)"),
      W: role("spotCF", "left", "Wk C/F"),
      M: role("hook", "right", "Str Hook"),
      BS: role("hook", "left", "Wk Hook"),
    },
  },
  {
    id: "mable",
    name: "Mable",
    front: "4-3",
    family: "Cover 3",
    detail: "FS rotates down to the strong hook. BS rotates to MOF.",
    roles: {
      ...COVER_3_CORNERS,
      BS: role("mof", "left", "MOF"),
      Ni: role("mcd", "right", "Str C/F (MCD)"),
      W: role("spotCF", "left", "Wk C/F"),
      FS: role("hook", "right", "Str Hook"),
      M: role("hook", "left", "Wk Hook"),
    },
  },
  {
    id: "cloud",
    name: "Cloud",
    front: "4-3",
    family: "Cover 2",
    detail: "4-3 Cover 2. Corners sink the flats, safeties play deep 1/2, Ni and W play Vert Hook, M plays the Hole.",
    roles: {
      FC: both("sinkFlat", "Sink Flats").right,
      BC: both("sinkFlat", "Sink Flats").left,
      FS: both("deepHalf", "Deep 1/2").right,
      BS: both("deepHalf", "Deep 1/2").left,
      Ni: both("vertHook", "Vert Hook").right,
      W: both("vertHook", "Vert Hook").left,
      M: role("hole", "right", "Hole"),
    },
  },
  {
    id: "sky",
    name: "Sky",
    front: "4-3",
    family: "Quarters",
    detail: "4-3 Quarters. Corners play MOD, safeties take #2 vertical, Ni and W spot-drop the curl/flat, M plays the Hole.",
    roles: {
      FC: both("mod", "MOD").right,
      BC: both("mod", "MOD").left,
      FS: both("skySafety", "#2 Vert / Inside").right,
      BS: both("skySafety", "#2 Vert / Inside").left,
      Ni: both("spotCF", "C/F").right,
      W: both("spotCF", "C/F").left,
      M: role("hole", "right", "Hole"),
    },
  },
  {
    id: "tampa",
    name: "Tampa",
    front: "4-3",
    family: "Tampa 2",
    detail: "Same as Cloud, except M runs through to the deep middle.",
    roles: {
      FC: both("sinkFlat", "Sink Flats").right,
      BC: both("sinkFlat", "Sink Flats").left,
      FS: both("deepHalf", "Deep 1/2").right,
      BS: both("deepHalf", "Deep 1/2").left,
      Ni: both("vertHook", "Vert Hook").right,
      W: both("vertHook", "Vert Hook").left,
      M: role("runThru", "right", "Run-Thru"),
    },
  },
];

export const DEFENDER_IDS: DefenderId[] = ["FC", "BC", "FS", "BS", "Ni", "M", "W"];

const TWO_BY_TWO_COLORS: Record<string, string> = { X: "#facc15", H: "#f97316", Z: "#38bdf8", Y: "#f8fafc" };
const THREE_BY_ONE_COLORS: Record<string, string> = { Z: "#facc15", H: "#f97316", Y: "#38bdf8" };

// ---------- geometry helpers ----------
const depthOf = (y: number) => (y - COVERAGE_LOS_Y) / Y_PER_YARD;
const yAt = (depth: number) => COVERAGE_LOS_Y + Math.min(MAX_DEPTH, depth) * Y_PER_YARD;
const at = (x: number, depth: number): CoveragePoint => ({ x: Math.min(97, Math.max(3, x)), y: yAt(depth) });
const yardsBetween = (a: CoveragePoint, b: CoveragePoint) => Math.hypot((a.x - b.x) / X_PER_YARD, (a.y - b.y) / Y_PER_YARD);
const dirOf = (side: Side) => (side === "right" ? 1 : -1);
const yardsX = (yards: number) => yards * X_PER_YARD;

// ---------- receivers ----------
type Receiver = {
  id: string;
  route: string;
  color: string;
  side: Side;
  number: number;
  start: CoveragePoint;
  path: CoveragePoint[];
  cumulative: number[];
  length: number;
};

function buildReceiver(player: PlayerDot, route: string, color: string, side: Side, crossersToMiddle: boolean): Receiver {
  const routePath = buildRoutePath(player, route, COVERAGE_LOS_Y, Y_PER_YARD, side, crossersToMiddle);
  const start = { x: player.x, y: player.y };
  const path = [start, ...routePath.slice(1)];
  const cumulative = [0];
  for (let i = 1; i < path.length; i += 1) cumulative.push(cumulative[i - 1] + yardsBetween(path[i - 1], path[i]));
  return { id: player.id, route, color, side, number: 0, start, path, cumulative, length: cumulative[cumulative.length - 1] };
}

function receiverAt(receiver: Receiver, t: number): CoveragePoint {
  const s = Math.min(receiver.length, Math.max(0, t) * RECEIVER_SPEED);
  for (let i = 1; i < receiver.path.length; i += 1) {
    if (s <= receiver.cumulative[i]) {
      const a = receiver.path[i - 1];
      const b = receiver.path[i];
      const span = receiver.cumulative[i] - receiver.cumulative[i - 1] || 1;
      const f = (s - receiver.cumulative[i - 1]) / span;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
  }
  return receiver.path[receiver.path.length - 1];
}

// How the route reads right now, from the last few tenths of a second of movement.
type RouteRead = "out" | "in" | "vertical" | "back" | "stopped";
// A read only counts once it holds for a tenth of a second (so a hitch coming back is not read as "in").
function readRoute(receiver: Receiver, t: number): RouteRead {
  const now = rawRouteRead(receiver, t);
  return now === rawRouteRead(receiver, t - 0.1) ? now : "stopped";
}

function rawRouteRead(receiver: Receiver, t: number): RouteRead {
  const now = receiverAt(receiver, t);
  const before = receiverAt(receiver, t - 0.2);
  const vOut = ((now.x - before.x) / X_PER_YARD) * dirOf(receiver.side);
  const vUp = (now.y - before.y) / Y_PER_YARD;
  if (Math.hypot(vOut, vUp) < 0.4) return "stopped";
  if (vUp < -0.3) return "back";
  if (vOut > 0 && vOut > Math.abs(vUp) * 0.5) return "out";
  if (vOut < 0 && -vOut > Math.abs(vUp) * 0.5) return "in";
  return "vertical";
}

// ---------- simulation ----------
type DefenderState = {
  id: DefenderId;
  role: CoverageRole;
  pos: CoveragePoint;
  start: CoveragePoint;
  speed: number;
  phase: string;
  phaseAt: number;
  matched?: string;
  passedOff?: string;
  // Depth an MCD player zones off at after delivering #2 (he has already climbed).
  zoneDepth?: number;
  // Speed for this tick only (yd/s), when a technique wants to move slower than full speed.
  pace?: number;
  target: CoveragePoint;
};

type SimContext = {
  t: number;
  receivers: Receiver[];
  positions: Record<string, CoveragePoint>;
  bySide: (side: Side, number: number) => Receiver | undefined;
  note: (def: DefenderState, text: string) => void;
  // Calls made during the rep (like a corner's SMASH call), heard by the rest of that side.
  calls: Record<Side, { smash?: boolean }>;
};

function setPhase(def: DefenderState, ctx: SimContext, phase: string, text?: string) {
  if (def.phase === phase) return;
  def.phase = phase;
  def.phaseAt = ctx.t;
  if (text) ctx.note(def, text);
}

// Zone with a leash: sit on the landmark, and match (stay underneath) the closest receiver who enters
// it, without leaving the landmark by more than the leash.
function zoneMatch(def: DefenderState, ctx: SimContext, landmark: CoveragePoint, radiusYards: number, leashYards: number, exclude: string[] = []) {
  const candidates = ctx.receivers
    .filter((receiver) => !exclude.includes(receiver.id))
    .map((receiver) => ({ receiver, pos: ctx.positions[receiver.id] }))
    .filter(({ pos }) => depthOf(pos.y) < depthOf(landmark.y) + 5 && yardsBetween(pos, landmark) <= radiusYards)
    .sort((a, b) => yardsBetween(a.pos, landmark) - yardsBetween(b.pos, landmark));
  const pick = candidates[0];
  if (!pick) {
    if (def.matched) def.matched = undefined;
    return landmark;
  }
  if (def.matched !== pick.receiver.id) {
    def.matched = pick.receiver.id;
    ctx.note(def, `Zone match: pick up ${pick.receiver.id}`);
  }
  // Stay a yard underneath him, on the ball side.
  const want = { x: pick.pos.x + (50 - pick.pos.x > 0 ? 1 : -1) * yardsX(0.5), y: pick.pos.y - Y_PER_YARD };
  const dist = yardsBetween(want, landmark);
  if (dist <= leashYards) return want;
  const f = leashYards / dist;
  return { x: landmark.x + (want.x - landmark.x) * f, y: landmark.y + (want.y - landmark.y) * f };
}

const cfLandmark = (side: Side, depth = 9) => at(getHash(side) + dirOf(side) * 3, depth);
const hookLandmark = (side: Side) => at(50 + dirOf(side) * 11, 9);

function deepestThreat(ctx: SimContext, inZone: (pos: CoveragePoint) => boolean, minDepth: number) {
  return ctx.receivers
    .map((receiver) => ({ receiver, pos: ctx.positions[receiver.id] }))
    .filter(({ pos }) => inZone(pos) && depthOf(pos.y) >= minDepth)
    .sort((a, b) => b.pos.y - a.pos.y);
}

// Cover 3 / Quarters corners: stay straight up, matching about half of #1's stem, but never let him
// get inside.
function insideLeverageX(def: DefenderState, one: Receiver, onePos: CoveragePoint) {
  const d = dirOf(def.role.side);
  const x = def.start.x + (onePos.x - one.start.x) * 0.5;
  const insideLimit = onePos.x - d * yardsX(0.5);
  return (x - insideLimit) * d > 0 ? insideLimit : x;
}

// Is he still climbing (gaining depth) right now?
function isClimbing(receiver: Receiver, t: number) {
  return depthOf(receiverAt(receiver, t).y) - depthOf(receiverAt(receiver, t - 0.3).y) > 0.6;
}

// SMASH (Spartan): #1 runs the hitch, so the corner calls SMASH. The curl/flat player comes off #2 and
// takes #1, and the corner zones off over #2's outside shoulder, carrying anything vertical.
function cornerSmash(def: DefenderState, ctx: SimContext) {
  const side = def.role.side;
  const d = dirOf(side);
  const one = ctx.bySide(side, 1);
  const two = ctx.bySide(side, 2);
  if (!one || !two) return null;
  const onePos = ctx.positions[one.id];
  if (def.phase !== "smash" && readRoute(one, ctx.t) === "back" && depthOf(onePos.y) < 9 && def.matched !== one.id) {
    ctx.calls[side].smash = true;
    setPhase(def, ctx, "smash", `SMASH! ${one.id} hitch: keep gaining ground, work over ${two.id}'s outside shoulder`);
  }
  if (def.phase !== "smash") return null;
  const twoPos = ctx.positions[two.id];
  const keepGaining = isClimbing(two, ctx.t) ? depthOf(def.pos.y) + 1 : 0;
  return at(twoPos.x + d * yardsX(1), Math.max(depthOf(def.start.y) + 2, depthOf(twoPos.y) + 2, keepGaining));
}

// Curl/flat player answering the SMASH call: come off #2 and take #1.
function answerSmash(def: DefenderState, ctx: SimContext) {
  const side = def.role.side;
  const one = ctx.bySide(side, 1);
  if (!one || !ctx.calls[side].smash) return null;
  setPhase(def, ctx, "smash", `SMASH call: come off #2, take ${one.id}`);
  const onePos = ctx.positions[one.id];
  return at(onePos.x - dirOf(side) * yardsX(0.8), depthOf(onePos.y));
}

const TECHNIQUES: Record<CoverageTechnique, (def: DefenderState, ctx: SimContext) => CoveragePoint> = {
  // Corner, Match 1/3: slight inside leverage, on top of #1, pathway straight up while slightly matching
  // #1's stem. The seams belong to the MOF; only routes outside them (wheel, corner) threaten the 1/3.
  deep13(def, ctx) {
    const side = def.role.side;
    const d = dirOf(side);
    const one = ctx.bySide(side, 1);
    const onePos = one ? ctx.positions[one.id] : undefined;
    const oneRead = one ? readRoute(one, ctx.t) : "stopped";
    const oneDepth = onePos ? depthOf(onePos.y) : 0;
    const myDepth = depthOf(def.pos.y);
    const outsideSeams = (pos: CoveragePoint) => (pos.x - 50) * d > 33;
    // The corner keeps gaining ground while anything on his side is still attacking deep: #1, a short
    // vertical stem that could still break to the corner or wheel, or a route outside the seams.
    const deepAttack = ctx.receivers.filter((receiver) => {
      if (receiver.side !== side || !isClimbing(receiver, ctx.t)) return false;
      const pos = ctx.positions[receiver.id];
      const depth = depthOf(pos.y);
      return depth >= 2 && (receiver.id === one?.id || depth < 12 || outsideSeams(pos));
    });
    const gain = (target: CoveragePoint) => {
      if (!deepAttack.length || depthOf(target.y) >= myDepth + 0.5) return target;
      // Keep bailing at a backpedal pace instead of stopping or coming down.
      def.pace = CORNER_BAIL_SPEED;
      return at(target.x, myDepth + 1);
    };

    const smash = cornerSmash(def, ctx);
    if (smash) return gain(smash);

    // Once #1 reaches about 10 yards the corner stays on him (curl, dig, post) unless someone else
    // threatens the third (like the wheel on curl-wheel or post-wheel).
    if (one && oneDepth >= 9.5) def.matched = one.id;
    const lockedOnOne = Boolean(one && def.matched === one.id);

    // A post climbing into the middle third can be delivered to the MOF.
    if (one && onePos && (def.phase === "deliver" || (lockedOnOne && Math.abs(onePos.x - 50) < 18 && oneRead === "in" && isClimbing(one, ctx.t)))) {
      setPhase(def, ctx, "deliver", `Deliver ${one.id}'s post to the MOF, play the deep 1/3`);
      return gain(at(50 + d * 28, Math.max(14, myDepth)));
    }

    const oneStillVertical = oneRead === "vertical" || (oneRead === "out" && oneDepth >= 7)
      || (oneRead === "stopped" && def.phase === `carry-${one?.id}`);
    if (one && onePos && oneStillVertical) {
      setPhase(def, ctx, `carry-${one.id}`, `Inside and on top of ${one.id}: carry him vertical`);
      return gain(at(insideLeverageX(def, one, onePos), Math.max(depthOf(def.start.y), oneDepth + 2.5)));
    }

    const otherThreat = deepestThreat(ctx, outsideSeams, 7)
      .find(({ receiver }) => receiver.id !== one?.id && readRoute(receiver, ctx.t) !== "in");
    if (otherThreat) {
      setPhase(def, ctx, `carry-${otherThreat.receiver.id}`, lockedOnOne
        ? `Let off ${one?.id}: play ${otherThreat.receiver.id} threatening the 1/3`
        : `Carry ${otherThreat.receiver.id} in the deep 1/3`);
      return gain(at(otherThreat.pos.x + d * yardsX(0.8), Math.max(depthOf(def.start.y), depthOf(otherThreat.pos.y) + 2)));
    }

    if (lockedOnOne && onePos) {
      setPhase(def, ctx, `stay-${one!.id}`, `No one else threatening the 1/3: stay on top of ${one!.id}`);
      return gain(at(onePos.x - d * yardsX(0.5), Math.max(depthOf(def.start.y), oneDepth + 1.5)));
    }

    setPhase(def, ctx, "sink", "Bail straight up in the deep 1/3");
    const stemX = one && onePos ? def.start.x + (onePos.x - one.start.x) * 0.3 : def.start.x;
    return gain(at(stemX, Math.max(depthOf(def.start.y) + 5, 12)));
  },

  // Deep middle: seams and posts come first. If either is on the field he ends up over it (splitting
  // two); with no seam or post he patrols the MOF.
  mof(def, ctx) {
    // He never stops gaining ground: if the spot he wants is not deeper, he keeps bailing anyway.
    const myDepth = depthOf(def.pos.y);
    const gain = (target: CoveragePoint) => {
      if (depthOf(target.y) >= myDepth + 0.5) return target;
      def.pace = MOF_BAIL_SPEED;
      return at(target.x, myDepth + 1);
    };
    const threats = ctx.receivers
      .filter((receiver) => MOF_PRIORITY_ROUTES.includes(receiver.route))
      .map((receiver) => ({ receiver, pos: ctx.positions[receiver.id] }))
      .filter(({ pos }) => depthOf(pos.y) >= 8)
      .sort((a, b) => b.pos.y - a.pos.y);
    if (threats.length >= 2) {
      setPhase(def, ctx, "split", `Split the ${threats[0].receiver.route.toLowerCase()} (${threats[0].receiver.id}) and ${threats[1].receiver.route.toLowerCase()} (${threats[1].receiver.id})`);
      const x = (threats[0].pos.x + threats[1].pos.x) / 2;
      return gain(at(Math.min(82, Math.max(18, x)), depthOf(threats[0].pos.y) + 3));
    }
    if (threats.length === 1) {
      const { receiver, pos } = threats[0];
      setPhase(def, ctx, `top-${receiver.id}`, `${receiver.route} by ${receiver.id}: get over the top of it`);
      return gain(at(Math.min(82, Math.max(18, pos.x)), depthOf(pos.y) + 3));
    }
    setPhase(def, ctx, "mof", "No seam or post: patrol the MOF, keep gaining ground");
    return gain(at(50, 14));
  },

  // MCD: Match out routes, Carry verticals / out-and-ups / wheels, Deliver in-breakers, then zone off.
  mcd(def, ctx) {
    const side = def.role.side;
    const d = dirOf(side);
    const read = ctx.bySide(side, 2) ?? ctx.bySide(side, 1);
    const landmark = cfLandmark(side);
    const smash = answerSmash(def, ctx);
    if (smash) return smash;
    if (!read) {
      setPhase(def, ctx, "zone", "No #2 to this side: zone off to the C/F");
      return zoneMatch(def, ctx, landmark, 7, 5);
    }
    const pos = ctx.positions[read.id];
    const routeRead = readRoute(read, ctx.t);
    const moved = yardsBetween(pos, read.start);
    const depth = depthOf(pos.y);

    if (def.phase === "start" || def.phase === "read") {
      setPhase(def, ctx, "read");
      if (moved >= 1.5) {
        if (routeRead === "out") setPhase(def, ctx, "match", `Match: ${read.id} breaks out`);
        else if (routeRead === "in") setPhase(def, ctx, "deliver", `Deliver: ride ${read.id} inside, then pass him off`);
        else if (routeRead === "vertical" && depth >= 5) setPhase(def, ctx, "carry", `Carry ${read.id} up the seam, outside leverage`);
      }
    } else if (def.phase === "match") {
      if (routeRead === "vertical" && depth >= 5) setPhase(def, ctx, "carry", `Carry: ${read.id} turns it up`);
    } else if (def.phase === "carry") {
      if (routeRead === "in" && depth < 16) setPhase(def, ctx, "deliver", `Deliver: ${read.id} breaks inside`);
      else if (routeRead === "out" && depth < 8) setPhase(def, ctx, "match", `Match: ${read.id} breaks out`);
    } else if (def.phase === "deliver") {
      // Ride him 1-2 steps, then pass him off: never follow #2 across on a dig or bender.
      if (ctx.t - def.phaseAt > 0.35) {
        def.passedOff = read.id;
        def.zoneDepth = Math.min(12, Math.max(9, depthOf(def.pos.y)));
        setPhase(def, ctx, "zone", `Pass off ${read.id}: zone off to the C/F`);
      }
    }

    // Plays like the corner, with outside leverage: climb as #2 climbs.
    switch (def.phase) {
      case "match":
        // On his upfield shoulder: break on the ball, ready to carry the wheel or out-and-up.
        return at(pos.x + d * yardsX(0.3), depth + 1.2);
      case "carry":
        // Never stop gaining ground while #2 is still climbing.
        return at(pos.x + d * yardsX(0.8), Math.max(depth + 0.8, isClimbing(read, ctx.t) ? depthOf(def.pos.y) : 0));
      case "deliver":
        return at(def.pos.x + (pos.x - def.pos.x) * 0.3, Math.max(depthOf(def.pos.y), depth));
      case "zone":
        return zoneMatch(def, ctx, cfLandmark(side, def.zoneDepth ?? 9), 6, 4, def.passedOff ? [def.passedOff] : []);
      default:
        // Reading #2: gain ground with him at a backpedal pace until he declares (out, in or vertical).
        if (isClimbing(read, ctx.t)) {
          def.pace = CORNER_BAIL_SPEED;
          return at(def.start.x, Math.max(depthOf(def.start.y), depthOf(def.pos.y) + 1, depth + 2));
        }
        return at(def.start.x, Math.max(depthOf(def.start.y), depthOf(def.pos.y), depth + 2));
    }
  },

  // ILB at the curl/flat: drop to the spot, then shade to what shows up there.
  spotCF(def, ctx) {
    const smash = answerSmash(def, ctx);
    if (smash) return smash;
    setPhase(def, ctx, "drop", "Spot drop to the C/F");
    return zoneMatch(def, ctx, cfLandmark(def.role.side, 10), 5, 3);
  },

  // Normal hook zone: match what enters it (like #3 or a delivered #2) on a leash.
  hook(def, ctx) {
    setPhase(def, ctx, "hook", "Drop to the hook");
    return zoneMatch(def, ctx, hookLandmark(def.role.side), 7, 6);
  },

  // Vert Hook: inside leverage on #2 and sink 5-7. #2 out: cut #1 coming inside. #2 under: hook zone.
  vertHook(def, ctx) {
    const side = def.role.side;
    const d = dirOf(side);
    const two = ctx.bySide(side, 2);
    const one = ctx.bySide(side, 1);
    const sinkDepth = depthOf(def.start.y) + 6;
    if (!two) {
      setPhase(def, ctx, "hook", "No #2: zone off to the hook");
      return zoneMatch(def, ctx, hookLandmark(side), 7, 5);
    }
    const twoPos = ctx.positions[two.id];
    const routeRead = readRoute(two, ctx.t);
    if (def.phase === "start" && yardsBetween(twoPos, two.start) >= 1.5) {
      if (routeRead === "out") setPhase(def, ctx, "cut1", `${two.id} goes out: look to cut #1 coming inside`);
      else if (routeRead === "in") setPhase(def, ctx, "hook", `${two.id} goes under: zone off in the hook`);
      else setPhase(def, ctx, "sink", `Inside leverage on ${two.id}, sink 5-7`);
    } else if (def.phase === "sink") {
      if (routeRead === "out") setPhase(def, ctx, "cut1", `${two.id} breaks out: look to cut #1 coming inside`);
      else if (routeRead === "in") setPhase(def, ctx, "hook", `${two.id} breaks under: zone off in the hook`);
    }
    if (def.phase === "cut1") {
      const onePos = one ? ctx.positions[one.id] : undefined;
      if (one && onePos && readRoute(one, ctx.t) === "in") return at(onePos.x - d * yardsX(0.5), depthOf(onePos.y) - 0.5);
      return at((one ? one.start.x : two.start.x + d * 10) * 0.5 + two.start.x * 0.5, sinkDepth);
    }
    if (def.phase === "hook") return zoneMatch(def, ctx, hookLandmark(side), 7, 5);
    if (def.phase === "sink") return at(twoPos.x - d * yardsX(1), Math.min(sinkDepth, Math.max(depthOf(def.start.y), depthOf(twoPos.y))));
    return at(def.start.x, depthOf(def.start.y) + 1);
  },

  // Hole: middle of the field underneath, matching crossers and #3 on a leash.
  hole(def, ctx) {
    setPhase(def, ctx, "hole", "Drop to the Hole");
    return zoneMatch(def, ctx, at(50, 11), 7, 5);
  },

  // Tampa Mike: run through to the deep middle, carrying anything vertical down the middle.
  runThru(def, ctx) {
    const threats = deepestThreat(ctx, (pos) => Math.abs(pos.x - 50) < 14, 8);
    if (threats[0]) {
      setPhase(def, ctx, `carry-${threats[0].receiver.id}`, `Run-thru: carry ${threats[0].receiver.id} down the middle`);
      return at(Math.min(60, Math.max(40, threats[0].pos.x)), Math.max(15, depthOf(threats[0].pos.y) + 1));
    }
    setPhase(def, ctx, "runThru", "Run-thru to the deep middle");
    return at(50, 16);
  },

  // Deep 1/2: stay deeper than the deepest threat in your half.
  deepHalf(def, ctx) {
    const d = dirOf(def.role.side);
    const landmark = at(50 + d * 20, 15);
    const threats = deepestThreat(ctx, (pos) => (pos.x - 50) * d > -3, 9);
    if (threats[0]) {
      setPhase(def, ctx, `top-${threats[0].receiver.id}`, `Deep 1/2: stay over ${threats[0].receiver.id}`);
      return at(landmark.x + (threats[0].pos.x - landmark.x) * 0.6, Math.max(15, depthOf(threats[0].pos.y) + 3));
    }
    setPhase(def, ctx, "half", "Deep 1/2");
    return landmark;
  },

  // Sink Flats: jam #1, sink under the vertical, drive on the flat once it's threatened.
  sinkFlat(def, ctx) {
    const side = def.role.side;
    const d = dirOf(side);
    const one = ctx.bySide(side, 1);
    if (ctx.t < 0.6 && one) {
      setPhase(def, ctx, "jam", `Jam ${one.id}`);
      return at(ctx.positions[one.id].x + d * yardsX(1), depthOf(def.start.y));
    }
    const flat = ctx.receivers
      .map((receiver) => ({ receiver, pos: ctx.positions[receiver.id] }))
      .filter(({ receiver, pos }) => (pos.x - 50) * d > 22 && depthOf(pos.y) < 8 && readRoute(receiver, ctx.t) === "out")
      .sort((a, b) => (b.pos.x - a.pos.x) * d)[0];
    if (flat || def.phase.startsWith("drive")) {
      const target = flat ?? (def.matched ? { receiver: ctx.receivers.find((r) => r.id === def.matched)!, pos: ctx.positions[def.matched] } : undefined);
      if (target) {
        def.matched = target.receiver.id;
        setPhase(def, ctx, `drive-${target.receiver.id}`, `Flat threatened: drive on ${target.receiver.id}`);
        return at(target.pos.x, depthOf(target.pos.y) + 1);
      }
    }
    if (one && readRoute(one, ctx.t) === "vertical") {
      setPhase(def, ctx, "sink", `Sink under ${one.id}'s vertical`);
      const onePos = ctx.positions[one.id];
      return at(onePos.x + d * yardsX(0.5), Math.min(12, Math.max(depthOf(def.start.y), depthOf(onePos.y) - 1.5)));
    }
    setPhase(def, ctx, "squat", "Sit in the flat");
    return at(def.start.x, Math.max(depthOf(def.start.y), 8));
  },

  // MOD: man on #1 outside or deep. #1 under: zone off in the quarter. #1 hitch: smash call.
  mod(def, ctx) {
    const side = def.role.side;
    const d = dirOf(side);
    const one = ctx.bySide(side, 1);
    const two = ctx.bySide(side, 2);
    const quarter = at(50 + d * 30, 13);
    if (!one) {
      setPhase(def, ctx, "quarter", "No #1: play the deep quarter");
      return quarter;
    }
    const onePos = ctx.positions[one.id];
    const depth = depthOf(onePos.y);
    const routeRead = readRoute(one, ctx.t);
    if (def.phase !== "quarter") {
      const smash = cornerSmash(def, ctx);
      if (smash) return smash;
    }
    if (!two && routeRead === "back" && depth < 9 && def.phase !== "quarter") setPhase(def, ctx, "quarter", `${one.id} hitch: zone off in the quarter`);
    if (yardsBetween(onePos, one.start) >= 1.5) {
      if (routeRead === "in" && depth < 10) setPhase(def, ctx, "quarter", `${one.id} goes under: zone off in the quarter`);
      else if (def.phase === "start" && (routeRead === "out" || routeRead === "vertical")) setPhase(def, ctx, "man", `Man on ${one.id}: outside or deep, inside leverage (carry the post)`);
    }
    if (def.phase === "quarter") {
      const deep = deepestThreat(ctx, (pos) => (pos.x - 50) * d > 20, 10)[0];
      return deep ? at(deep.pos.x + d * yardsX(0.5), depthOf(deep.pos.y) + 2) : quarter;
    }
    if (def.phase === "man") return at(insideLeverageX(def, one, onePos), Math.max(depthOf(def.start.y) - 1, depth + 1.2));
    return at(def.start.x, depthOf(def.start.y) + 0.5);
  },

  // Sky safety: take #2 vertical; otherwise play inside, behind the LBs.
  skySafety(def, ctx) {
    const side = def.role.side;
    const d = dirOf(side);
    const two = ctx.bySide(side, 2);
    const inside = at(50 + d * 15, 11);
    if (two) {
      const twoPos = ctx.positions[two.id];
      const routeRead = readRoute(two, ctx.t);
      if (def.phase === "start" && yardsBetween(twoPos, two.start) >= 1.5 && ctx.t > 0.4) {
        if (routeRead === "vertical" && depthOf(twoPos.y) >= 5) setPhase(def, ctx, "man2", `${two.id} vertical: take him`);
        else if (routeRead !== "vertical") setPhase(def, ctx, "inside", `${two.id} not vertical: play inside behind the LBs`);
      }
      if (def.phase === "man2") return at(twoPos.x - d * yardsX(0.5), depthOf(twoPos.y) + 1.5);
      if (def.phase === "start") return at(def.start.x, depthOf(def.start.y) + 1);
    } else {
      setPhase(def, ctx, "inside", "No #2: play inside behind the LBs");
    }
    return zoneMatch(def, ctx, inside, 7, 5);
  },
};

// ---------- alignment ----------
function getStartPositions(coverage: CoverageDefinition, bySide: (side: Side, number: number) => Receiver | undefined): Record<DefenderId, CoveragePoint> {
  const cornerDepth = coverage.id === "cloud" || coverage.id === "tampa" ? 5 : 7;
  const corner = (side: Side) => {
    const one = bySide(side, 1);
    // Cover 3 and Quarters corners: slight inside leverage (helps vs the post). Cloud/Tampa: slight outside.
    const leverage = coverage.family === "Cover 2" || coverage.family === "Tampa 2" ? 1 : -1;
    return one ? at(one.start.x + leverage * dirOf(side) * yardsX(1), cornerDepth) : at(50 + dirOf(side) * 36, cornerDepth);
  };
  const apex = (side: Side) => {
    const one = bySide(side, 1);
    const two = bySide(side, 2);
    if (one && two) return at((one.start.x + two.start.x) / 2, 5);
    return at(50 + dirOf(side) * 14, 4.5);
  };
  const isFourFour = coverage.front === "4-4";
  const willOlb = coverage.family !== "Cover 3";
  return {
    FC: corner("right"),
    BC: corner("left"),
    FS: isFourFour ? at(50, 12) : at(getHash("right") - 6, 11),
    BS: isFourFour ? apex("left") : at(getHash("left") + 6, 11),
    Ni: apex("right"),
    M: at(isFourFour ? 54 : 52, 5),
    W: willOlb ? apex("left") : at(isFourFour ? 46 : 44, 5),
  };
}

// ---------- rep builder ----------
export type CoverageConceptSelection =
  | { boardKind: "2x2"; frontsideId: string; backsideId: string }
  | { boardKind: "3x1"; conceptId: string };

export function getConceptPreview(selection: CoverageConceptSelection): PassConceptPreview {
  if (selection.boardKind === "2x2") {
    const front = TWO_BY_TWO_CONCEPTS.find((concept) => concept.id === selection.frontsideId) ?? TWO_BY_TWO_CONCEPTS[0];
    const back = TWO_BY_TWO_CONCEPTS.find((concept) => concept.id === selection.backsideId) ?? TWO_BY_TWO_CONCEPTS[0];
    return buildTwoByTwoPassConceptPreview(front, back);
  }
  const concept = THREE_BY_ONE_CONCEPTS.find((item) => item.id === selection.conceptId) ?? THREE_BY_ONE_CONCEPTS[0];
  return buildThreeByOnePassConceptPreview(concept);
}

export function buildCoverageRep(selection: CoverageConceptSelection, coverageId: CoverageId): CoverageRep {
  const coverage = COVERAGES.find((item) => item.id === coverageId) ?? COVERAGES[0];
  const preview = getConceptPreview(selection);
  const colors = selection.boardKind === "2x2" ? TWO_BY_TWO_COLORS : THREE_BY_ONE_COLORS;
  const receivers = preview.formationPlayers
    .filter((player) => preview.routes[player.id as keyof typeof preview.routes])
    .map((player) => {
      const side: Side = player.x >= 50 ? "right" : "left";
      return buildReceiver(player, String(preview.routes[player.id as keyof typeof preview.routes]), colors[player.id] ?? "#f6d36b", side, selection.boardKind === "2x2");
    });
  (["left", "right"] as Side[]).forEach((side) => {
    receivers
      .filter((receiver) => receiver.side === side)
      .sort((a, b) => Math.abs(b.start.x - 50) - Math.abs(a.start.x - 50))
      .forEach((receiver, index) => {
        receiver.number = index + 1;
      });
  });
  const bySide = (side: Side, number: number) => receivers.find((receiver) => receiver.side === side && receiver.number === number);

  const starts = getStartPositions(coverage, bySide);
  const defenders: DefenderState[] = DEFENDER_IDS.map((id) => ({
    id,
    role: coverage.roles[id],
    pos: { ...starts[id] },
    start: { ...starts[id] },
    speed: id === "M" || id === "W" ? LB_SPEED : DB_SPEED,
    phase: "start",
    phaseAt: 0,
    target: { ...starts[id] },
  }));

  const notes: CoverageNote[] = [];
  const calls: SimContext["calls"] = { left: {}, right: {} };
  const receiverDone = Math.max(...receivers.map((receiver) => receiver.length / RECEIVER_SPEED), 0);
  const frames: CoverageFrame[] = [];
  const snapshot = (t: number): CoverageFrame => ({
    t,
    offense: Object.fromEntries(receivers.map((receiver) => [receiver.id, receiverAt(receiver, t)])),
    defense: Object.fromEntries(defenders.map((def) => [def.id, { ...def.pos }])),
  });
  frames.push(snapshot(0));

  let t = 0;
  while (t < receiverDone + SETTLE_TIME) {
    t += DT;
    const positions = Object.fromEntries(receivers.map((receiver) => [receiver.id, receiverAt(receiver, t)]));
    const ctx: SimContext = {
      t,
      receivers,
      positions,
      bySide,
      calls,
      note: (def, text) => {
        const last = [...notes].reverse().find((item) => item.id === def.id);
        if (last?.text !== text) notes.push({ t: Math.round(t * 100) / 100, id: def.id, text });
      },
    };
    let settled = true;
    defenders.forEach((def) => {
      if (t < REACT_TIME) return;
      def.pace = undefined;
      def.target = TECHNIQUES[def.role.tech](def, ctx);
      const dist = yardsBetween(def.pos, def.target);
      const step = (def.pace ?? def.speed) * DT;
      if (dist > 0.05) {
        const f = Math.min(1, step / dist);
        def.pos = { x: def.pos.x + (def.target.x - def.pos.x) * f, y: def.pos.y + (def.target.y - def.pos.y) * f };
      }
      if (yardsBetween(def.pos, def.target) > 0.3) settled = false;
    });
    frames.push(snapshot(t));
    if (t >= receiverDone && settled) break;
  }

  const conceptName = preview.conceptName;
  return {
    title: `${coverage.name} vs ${conceptName}`,
    conceptName,
    coverage,
    boardKind: selection.boardKind,
    losY: COVERAGE_LOS_Y,
    receivers: receivers.map(({ id, route, color, side, number }) => ({ id, route, color, side, number })),
    defenders: defenders.map((def) => ({ id: def.id, role: def.role })),
    frames,
    duration: frames[frames.length - 1].t,
    notes,
  };
}

export function getRandomCoverageSelection(boardKind: PassConceptBoardKind): CoverageConceptSelection {
  const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
  if (boardKind === "3x1") return { boardKind, conceptId: pick(THREE_BY_ONE_CONCEPTS).id };
  return { boardKind, frontsideId: pick(TWO_BY_TWO_CONCEPTS).id, backsideId: pick(TWO_BY_TWO_CONCEPTS).id };
}
