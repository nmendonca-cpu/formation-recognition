import {
  BLITZ_BASE_BOARD_OPTIONS,
  buildBlitzPathwayOverlay,
  getBlitzHash,
  getBlitzOriginX,
  getBlitzPathwayMetaFromOverlay,
  type BlitzBaseBoardId,
  type BlitzBoardSpot,
  type BlitzPathwayLayer,
  type BlitzPathwayId,
  type FrontMode,
  type PlayerDot,
  type Side,
} from "./blitzLogic";

type FieldTag = {
  id: string;
  label: string;
  x: number;
  y: number;
  tone?: "default" | "gold" | "cyan" | "sky";
};

type FormationMeta = {
  runStrength: Side;
  passStrength: Side;
  players: PlayerDot[];
};

type Landmark = {
  id: string;
  x: number;
  y: number;
  label?: string;
  layer: string;
};

type RunFitArrowColor = "gold" | "cyan" | "sky" | "white" | "red";
type RunFitLineEnd = "square" | "circle" | "arrow";

type RouteOverlay = {
  id: string;
  label: string;
  color: string;
  path: { x: number; y: number }[];
  labelX?: number;
  labelY?: number;
  strokeWidth?: number;
  dashed?: boolean;
  endCap?: RunFitLineEnd;
  pathway?: {
    defenderId: string;
    pathwayId: any;
    layer?: BlitzPathwayLayer;
  };
};

export type BlitzBoardShell = {
  id: BlitzBaseBoardId;
  title: string;
  subtitle: string;
  boardSpot: BlitzBoardSpot;
  hashXs?: number[];
  runStrength: Side;
  passStrength: Side;
  losY: number;
  wingY: number;
  offensePlayers: PlayerDot[];
  defensePlayers: PlayerDot[];
  routeOverlays: RouteOverlay[];
  fieldTags: FieldTag[];
};

export type BlitzRendererDeps = {
  LOS_Y: number;
  WING_Y: number;
  DL_Y: number;
  clamp: (value: number, min: number, max: number) => number;
  buildFoothillFormation: (call: string, wide?: boolean) => FormationMeta;
  flipCallSide: (call: string) => string;
  getAlignmentLandmarks: (formation: FormationMeta) => Landmark[];
  getAlignmentAnswerKey: (formation: FormationMeta, landmarks: Landmark[], frontMode?: FrontMode) => Record<string, { x: number; y: number }>;
  getDefensePlayersFromAnswerKey: (answerKey: Record<string, { x: number; y: number }>) => PlayerDot[];
  getFormationLineXs: (formation: FormationMeta) => number[];
  getRunFitArrowStroke: (color: RunFitArrowColor) => string;
};

export function buildBlitzBoardShell(
  baseBoardId: BlitzBaseBoardId,
  frontMode: FrontMode = "4-4",
  boardSpot: BlitzBoardSpot = "mof",
  deps: BlitzRendererDeps,
): BlitzBoardShell {
  const boardOption = BLITZ_BASE_BOARD_OPTIONS.find((option) => option.value === baseBoardId) ?? BLITZ_BASE_BOARD_OPTIONS[0];
  const call = boardOption.call;
  const baseFormation = deps.buildFoothillFormation(call, true);
  const fieldCall = boardSpot === "hash" && baseFormation.passStrength !== "left" ? deps.flipCallSide(call) : call;
  const fieldFormation = fieldCall === call ? baseFormation : deps.buildFoothillFormation(fieldCall, true);
  const ballX = boardSpot === "hash" ? getBlitzHash("right") : 50;

  // Slide the board so the ball sits on the hash. Inside the tackles everything moves as-is; outside
  // them, each side is scaled toward the ball just enough to keep the widest player in bounds. Scaling
  // (not clamping) keeps relative spacing, so an apex defender stays halfway between his two players.
  const formationLineXs = deps.getFormationLineXs(fieldFormation);
  // An attached TE just outside the tackle also stays unscaled so he never crowds the tackle.
  const tackleOffset = Math.max(50 - formationLineXs[0], formationLineXs[4] - 50) + 8;
  const OUTER_LIMIT = 95;
  const widestOffset = (side: Side) => Math.max(
    tackleOffset,
    ...fieldFormation.players.map((player) => (side === "right" ? player.x - 50 : 50 - player.x)),
  );
  const outsideScale = (side: Side) => {
    const room = (side === "right" ? OUTER_LIMIT - ballX : ballX - (100 - OUTER_LIMIT)) - tackleOffset;
    const needed = widestOffset(side) - tackleOffset;
    return needed > room && needed > 0 ? Math.max(0, room) / needed : 1;
  };
  const scaleBySide = { left: outsideScale("left"), right: outsideScale("right") };
  const shiftX = (player: PlayerDot) => {
    const offset = player.x - 50;
    const side: Side = offset >= 0 ? "right" : "left";
    const distance = Math.abs(offset);
    const scaled = distance <= tackleOffset ? distance : tackleOffset + (distance - tackleOffset) * scaleBySide[side];
    return { ...player, x: deps.clamp(ballX + (side === "right" ? scaled : -scaled), 3, 97) };
  };
  const alignmentLandmarks = deps.getAlignmentLandmarks(fieldFormation);
  const answerKey = deps.getAlignmentAnswerKey(fieldFormation, alignmentLandmarks, frontMode);
  const ySurface = fieldFormation.players.find((player) => player.id === "Y");
  const verticalShift = -4;
  const blitzLosY = deps.LOS_Y + verticalShift;
  const blitzWingY = deps.WING_Y + verticalShift;
  const shiftY = (player: PlayerDot) => ({ ...player, y: deps.clamp(player.y + verticalShift, 3, 97) });
  const shiftBoard = (player: PlayerDot) => shiftY(shiftX(player));
  const lineXs = deps.getFormationLineXs(fieldFormation);
  const yTackleX = ySurface ? (ySurface.x < 50 ? lineXs[0] : lineXs[4]) : null;
  const yAttachedToSurface = Boolean(ySurface && yTackleX !== null && Math.abs(ySurface.y - deps.LOS_Y) < 1.25 && Math.abs(ySurface.x - yTackleX) <= 8);
  const ySide: Side | null = ySurface ? (ySurface.x < 50 ? "left" : "right") : null;
  const ySideWing = ySide
    ? fieldFormation.players.find((player) => (
      Math.abs(player.y - deps.WING_Y) < 1.75
      && (ySide === "left" ? player.x < ySurface!.x : player.x > ySurface!.x)
      && Math.abs(player.x - ySurface!.x) <= 8
    ))
    : null;
  const ySevenTechX = ySurface && ySide
    ? ySurface.x + (ySide === "left" ? -2.2 : 2.2)
    : ySurface?.x;
  const defensePlayers = deps.getDefensePlayersFromAnswerKey(answerKey).map((defender) => (
    defender.id === "SDE" && ySurface && yAttachedToSurface
      ? { ...defender, x: ySideWing ? ySevenTechX : ySurface.x, y: deps.DL_Y }
      : defender
  )).map(shiftBoard);

  return {
    id: baseBoardId,
    title: `Newton ${frontMode} vs ${boardOption.label}${boardSpot === "hash" ? " on Hash" : ""}`,
    subtitle: `Default Newton ${frontMode} install board against ${boardOption.label}${boardSpot === "hash" ? " with the ball on the right hash" : ""}.`,
    boardSpot,
    hashXs: boardSpot === "hash" ? [getBlitzHash("left"), getBlitzHash("right")] : undefined,
    runStrength: fieldFormation.runStrength,
    passStrength: fieldFormation.passStrength,
    losY: blitzLosY,
    wingY: blitzWingY,
    offensePlayers: fieldFormation.players.map(shiftBoard),
    defensePlayers,
    routeOverlays: [] as RouteOverlay[],
    fieldTags: [] as FieldTag[],
  };
}

export function buildRunFitBoardShell(baseBoardId: BlitzBaseBoardId, deps: BlitzRendererDeps) {
  const shell = buildBlitzBoardShell(baseBoardId, "4-4", "mof", deps);
  const originX = getBlitzOriginX(shell.offensePlayers);
  const widenFromBall = (x: number) => deps.clamp(originX + (x - originX) * 1.1, 3, 97);
  const deepenFromLos = (y: number) => (
    Math.abs(y - shell.losY) < 1.25
      ? y
      : deps.clamp(shell.losY + (y - shell.losY) * 1.1, 3, 97)
  );
  const expandPlayer = (player: PlayerDot) => ({
    ...player,
    x: widenFromBall(player.x),
    y: deepenFromLos(player.y),
  });

  return {
    ...shell,
    offensePlayers: shell.offensePlayers.map(expandPlayer),
    defensePlayers: shell.defensePlayers.map((player) => ({
      ...expandPlayer(player),
      y: deps.clamp(deepenFromLos(player.y) + 4.5, 3, 97),
    })),
  };
}

export function buildBlitzDraftOverlay({
  blitzDraftPoints,
  blitzLineLabel,
  blitzLineColor,
  blitzLineEnd,
  getRunFitArrowStroke,
}: {
  blitzDraftPoints: { x: number; y: number }[];
  blitzLineLabel: string;
  blitzLineColor: RunFitArrowColor;
  blitzLineEnd: RunFitLineEnd;
  getRunFitArrowStroke: (color: RunFitArrowColor) => string;
}): RouteOverlay[] {
  if (blitzDraftPoints.length < 2) return [];
  return [{
    id: "blitz-draft",
    label: blitzLineLabel.trim() || "Draft",
    color: getRunFitArrowStroke(blitzLineColor),
    path: blitzDraftPoints,
    labelX: blitzDraftPoints[blitzDraftPoints.length - 1]?.x ?? 50,
    labelY: (blitzDraftPoints[blitzDraftPoints.length - 1]?.y ?? 50) - 3,
    endCap: blitzLineEnd,
  }];
}

export function buildBlitzDisplayOverlays({
  blitzRouteOverlays,
  blitzDraftOverlay,
  blitzPreview,
  selectedBlitzFrontMode,
}: {
  blitzRouteOverlays: RouteOverlay[];
  blitzDraftOverlay: RouteOverlay[];
  blitzPreview: Pick<BlitzBoardShell, "defensePlayers" | "offensePlayers" | "runStrength" | "passStrength" | "losY" | "wingY">;
  selectedBlitzFrontMode: FrontMode;
}): RouteOverlay[] {
  const originX = getBlitzOriginX(blitzPreview.offensePlayers);
  const getDefenderSide = (defenderId: string): Side => (
    (blitzPreview.defensePlayers.find((player) => player.id === defenderId)?.x ?? originX) < originX ? "left" : "right"
  );
  const deDropSides = blitzRouteOverlays
    .map((overlay) => getBlitzPathwayMetaFromOverlay(overlay as Parameters<typeof getBlitzPathwayMetaFromOverlay>[0]))
    .filter((pathway): pathway is NonNullable<typeof pathway> => Boolean(pathway))
    .filter((pathway) => (
      ["SDE", "WDE"].includes(pathway.defenderId)
      && ["drop_hook", "drop_curl_flat"].includes(pathway.pathwayId)
    ))
    .map((pathway) => getDefenderSide(pathway.defenderId));
  const interiorCopDefenderIds = Array.from(new Set(deDropSides.map((dropSide) => {
    const interiors = blitzPreview.defensePlayers.filter((player) => ["N", "T"].includes(player.id));
    const closestInterior = interiors.sort((a, b) => (
      dropSide === "left" ? a.x - b.x : b.x - a.x
    ))[0];
    return closestInterior?.id;
  }).filter(Boolean) as string[]));

  return [
    ...blitzRouteOverlays.map((overlay) => {
      const pathway = getBlitzPathwayMetaFromOverlay(overlay as Parameters<typeof getBlitzPathwayMetaFromOverlay>[0]);
      if (!pathway) return overlay;
      const defender = blitzPreview.defensePlayers.find((player) => player.id === pathway.defenderId);
      if (!defender) return overlay;
      return buildBlitzPathwayOverlay({
        id: overlay.id,
        defender,
        offensePlayers: blitzPreview.offensePlayers,
        defensePlayers: blitzPreview.defensePlayers,
        pathwayId: pathway.pathwayId as BlitzPathwayId,
        runStrength: blitzPreview.runStrength,
        passStrength: blitzPreview.passStrength,
        losY: blitzPreview.losY,
        wingY: blitzPreview.wingY,
        frontMode: selectedBlitzFrontMode,
        layer: pathway.layer,
        interiorCopDefenderIds,
      });
    }),
    ...blitzDraftOverlay,
  ];
}
