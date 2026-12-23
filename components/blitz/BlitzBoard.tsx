"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2 } from "lucide-react";
import {
  BLITZ_BASE_BOARD_OPTIONS,
  BLITZ_BOARD_SPOT_OPTIONS,
  BLITZ_BOARD_STRUCTURE,
  BLITZ_CALL_FAMILY_OPTIONS,
  BLITZ_CALL_MATRIX,
  BLITZ_CALL_OPTIONS,
  BLITZ_CALL_TYPE_LABELS,
  BLITZ_PATHWAY_OPTIONS,
  buildBlitzPathwayOverlay,
  buildBlitzTemplateOverlays,
  getBlitzBoardCallLabel,
  getBlitzCallFamilyId,
  getBlitzCallId,
  getBlitzCallLabel,
  getBlitzCallType,
  getBlitzBoundarySide,
  getBlitzDlMovementLabel,
  getBlitzPathwayLabel,
  getBlitzPathwayMetaFromOverlay,
  getBlitzOriginX,
  isDeepCoverageBlitzPathway,
  type BlitzBaseBoardId,
  type BlitzBoardSpot,
  type BlitzCallFamilyId,
  type BlitzCallId,
  type BlitzCallType,
  type BlitzPathwayLayer,
  type BlitzPathwayId,
  type FrontMode,
} from "@/lib/blitz/blitzLogic";
import {
  buildBlitzBoardShell,
  buildBlitzDisplayOverlays,
  buildBlitzDraftOverlay,
  type BlitzRendererDeps,
} from "@/lib/blitz/blitzRenderer";

type RunFitEditorTool = "select" | "line" | "arrow" | "tag";
type RunFitArrowColor = "gold" | "cyan" | "sky" | "white" | "red";
type RunFitLineEnd = "square" | "circle" | "arrow";
type BlitzViewMode = "study" | "quiz";
type BlitzQuizSubmode = "create";
type BlitzQuizAnswerLabel =
  | "Step"
  | "Gap"
  | "C-Read"
  | "Stick"
  | "COP"
  | "Drop Hook"
  | "Drop C/F"
  | "Str Hook"
  | "Wk Hook"
  | "3 Up"
  | "Str C/F"
  | "Wk C/F"
  | "Hole"
  | "Wall Flat Str"
  | "Wall Flat Wk"
  | "Edge Blitz"
  | "A Gap Blitz"
  | "B Gap Blitz"
  | "C-Read Blitz"
  | "MOF"
  | "Deep Half Str"
  | "Deep Half Wk"
  | "MRT"
  | "Eyes"
  | "Str Eyes"
  | "Wk Eyes"
  | "Eyes 1/3"
  | "Eyes MOF"
  | "Match 1/3"
  | "Deep 1/3"
  | "MCD";

type RouteOverlay = {
  id: string;
  label: string;
  color: string;
  path: { x: number; y: number }[];
  labelX?: number;
  labelY?: number;
  strokeWidth?: number;
  dashed?: boolean;
  endCap?: "arrow" | "square" | "circle";
  pathway?: {
    defenderId: string;
    pathwayId: BlitzPathwayId | string;
    layer?: BlitzPathwayLayer;
  };
};

// How much of each depth (from the LOS) the Blitz field shows: under 1 squeezes the board vertically.
const BLITZ_DEPTH_SCALE = 0.87;
// Playbook-style layout: the LOS sits high on the field (0-100) with the offense packed tight above it,
// leaving most of the field for the defense and its pathways.
const BLITZ_DISPLAY_LOS_Y = 24;
const BLITZ_OFFENSE_DEPTH_SCALE = 0.66;
// Raw field units per yard, used for playbook yard lines and hash ticks.
const BLITZ_UNITS_PER_YARD = 5.2;
// Deep coverage pathways always show at least this much depth (0-100 field units) past their start.
const BLITZ_MIN_DEEP_PATH_DEPTH = 11;
// Distance (0-100 field units) between hash rows on the Blitz field. Bigger = fewer rows, more zoomed-in look.
const BLITZ_HASH_ROW_SPACING = 22;

// Field units to pixels on the reference 800 x 378 field (same as scripts/check-overlaps.mjs).
const BLITZ_FIELD_PX = { x: 8, y: 3.78 };
// Field units between a tackle and a tight surface (attached TE or wing) in the playbook drawing.
const BLITZ_TIGHT_SURFACE_GAP = 4.6;
// Note text under a defender uses his pathway color, lightened where it is hard to read on the green field.
const BLITZ_NOTE_TEXT_COLORS: Record<string, string> = { "#ef4444": "#fca5a5" };
// Offense circle radius plus a little clearance, in reference pixels (28px circles on a ~1120px field).
const BLITZ_OFFENSE_CIRCLE_RADIUS_PX = 11;

// Cuts a pathway where it first runs into an offensive player's circle, so it stops at the circumference.
function stopPathAtOffenseCircles(path: { x: number; y: number }[], offensePlayers: { x: number; y: number }[]) {
  const r = BLITZ_OFFENSE_CIRCLE_RADIUS_PX;
  for (let i = 1; i < path.length; i += 1) {
    const a = { x: path[i - 1].x * BLITZ_FIELD_PX.x, y: path[i - 1].y * BLITZ_FIELD_PX.y };
    const b = { x: path[i].x * BLITZ_FIELD_PX.x, y: path[i].y * BLITZ_FIELD_PX.y };
    const d = { x: b.x - a.x, y: b.y - a.y };
    const segLenSq = d.x * d.x + d.y * d.y;
    if (segLenSq < 1e-6) continue;
    let firstHit = Infinity;
    offensePlayers.forEach((player) => {
      const c = { x: player.x * BLITZ_FIELD_PX.x, y: player.y * BLITZ_FIELD_PX.y };
      const f = { x: a.x - c.x, y: a.y - c.y };
      const bq = 2 * (f.x * d.x + f.y * d.y);
      const cq = f.x * f.x + f.y * f.y - r * r;
      if (cq <= 0) return; // segment starts inside this circle; leave it alone
      const disc = bq * bq - 4 * segLenSq * cq;
      if (disc < 0) return;
      const t = (-bq - Math.sqrt(disc)) / (2 * segLenSq);
      if (t >= 0 && t <= 1) firstHit = Math.min(firstHit, t);
    });
    if (firstHit !== Infinity) {
      const cut = {
        x: path[i - 1].x + (path[i].x - path[i - 1].x) * firstHit,
        y: path[i - 1].y + (path[i].y - path[i - 1].y) * firstHit,
      };
      return [...path.slice(0, i), cut];
    }
  }
  return path;
}

type FieldTag = {
  id: string;
  label: string;
  x: number;
  y: number;
  tone?: "default" | "gold" | "cyan" | "sky";
};

type BlitzSavedBoard = {
  id: string;
  title: string;
  routeOverlays: RouteOverlay[];
  fieldTags: FieldTag[];
  baseBoardId: BlitzBaseBoardId;
  frontMode?: FrontMode;
  callId?: BlitzCallId;
  boardSpot?: BlitzBoardSpot;
};

type ScoreSummary = {
  awarded: number;
  total: number;
  blockedByReveal?: boolean;
  alreadyScored?: boolean;
};

type BlitzBoardProps = {
  isAdmin?: boolean;
  TrainingFieldComponent: React.ComponentType<any>;
  blitzRendererDeps: BlitzRendererDeps;
  scoreBlitzAttempt?: (accuracy: number, isCorrect: boolean, attemptKey: string) => void;
  markBlitzAttemptRevealed?: (attemptKey: string) => void;
  lastBlitzScoreSummary?: ScoreSummary;
  onBlitzRepAdvanced?: () => void;
};

const BLITZ_BOARDS_STORAGE_KEY = "formation-recognition-blitz-boards-v1";
const ADMIN_ONLY_BLITZ_FAMILIES = new Set<BlitzCallFamilyId>(["carr", "allen"]);
const isPublicBlitzFamily = (familyId: BlitzCallFamilyId) => !ADMIN_ONLY_BLITZ_FAMILIES.has(familyId);
const BLITZ_QUIZ_DE_OPTIONS: BlitzQuizAnswerLabel[] = ["Drop C/F", "Drop Hook", "COP", "Stick"];
const BLITZ_QUIZ_IDL_OPTIONS: BlitzQuizAnswerLabel[] = [...BLITZ_QUIZ_DE_OPTIONS, "C-Read", "Step", "Gap"];
// LBs and DBs share every non-DL option.
const BLITZ_QUIZ_BACK_SEVEN_OPTIONS: BlitzQuizAnswerLabel[] = ["Str Hook", "Wk Hook", "3 Up", "Str C/F", "Wk C/F", "Hole", "MCD", "Wall Flat Str", "Wall Flat Wk", "Match 1/3", "Deep 1/3", "MOF", "Deep Half Str", "Deep Half Wk", "MRT", "Eyes", "Str Eyes", "Wk Eyes", "Eyes 1/3", "Eyes MOF", "Edge Blitz", "A Gap Blitz", "B Gap Blitz", "C-Read Blitz"];

export function BlitzBoard({
  isAdmin = false,
  TrainingFieldComponent,
  blitzRendererDeps,
  scoreBlitzAttempt,
  markBlitzAttemptRevealed,
  lastBlitzScoreSummary,
  onBlitzRepAdvanced,
}: BlitzBoardProps) {
  const [blitzViewMode, setBlitzViewMode] = useState<BlitzViewMode>("study");
  const [blitzQuizSubmode] = useState<BlitzQuizSubmode>("create");
  const [showBlitzAdminTools, setShowBlitzAdminTools] = useState(false);
  const [selectedBlitzBaseBoardId, setSelectedBlitzBaseBoardId] = useState<BlitzBaseBoardId>("double");
  const [selectedBlitzFrontMode, setSelectedBlitzFrontMode] = useState<FrontMode>("4-4");
  const [selectedBlitzBoardSpot, setSelectedBlitzBoardSpot] = useState<BlitzBoardSpot>("mof");
  const [selectedBlitzCallId, setSelectedBlitzCallId] = useState<BlitzCallId>("newton");
  const [selectedBlitzCallFamilyId, setSelectedBlitzCallFamilyId] = useState<BlitzCallFamilyId>("newton");
  const [selectedBlitzCallType, setSelectedBlitzCallType] = useState<BlitzCallType>("last_name");
  const [savedFamilyPick, setSavedFamilyPick] = useState<BlitzCallFamilyId | "">("");
  const [savedCallPick, setSavedCallPick] = useState<BlitzCallType | "">("");
  const [savedFormationPick, setSavedFormationPick] = useState<BlitzBaseBoardId | "">("");
  const [blitzTitle, setBlitzTitle] = useState("Newton vs Double");
  const [blitzEditorTool, setBlitzEditorTool] = useState<RunFitEditorTool>("arrow");
  const [blitzLineColor, setBlitzLineColor] = useState<RunFitArrowColor>("red");
  const [blitzLineEnd, setBlitzLineEnd] = useState<RunFitLineEnd>("arrow");
  const [blitzLineLabel, setBlitzLineLabel] = useState("BLITZ");
  const [blitzDraftPoints, setBlitzDraftPoints] = useState<{ x: number; y: number }[]>([]);
  const [blitzFieldTags, setBlitzFieldTags] = useState<FieldTag[]>([]);
  const [blitzRouteOverlays, setBlitzRouteOverlays] = useState<RouteOverlay[]>([]);
  const [blitzTagLabel, setBlitzTagLabel] = useState("NEWTON");
  const [blitzTagTone, setBlitzTagTone] = useState<FieldTag["tone"]>("gold");
  const [blitzSavedBoards, setBlitzSavedBoards] = useState<BlitzSavedBoard[]>([]);
  const [selectedBlitzBoardId, setSelectedBlitzBoardId] = useState("working");
  const [blitzSaveNotice, setBlitzSaveNotice] = useState<string | null>(null);
  const [blitzBoardsHydrated, setBlitzBoardsHydrated] = useState(false);
  const [selectedBlitzPathwayDefenderId, setSelectedBlitzPathwayDefenderId] = useState("M");
  const [selectedBlitzPathwayId, setSelectedBlitzPathwayId] = useState<BlitzPathwayId>("a_gap_blitz");
  const [selectedBlitzQuizDefenderId, setSelectedBlitzQuizDefenderId] = useState("M");
  const [blitzQuizAnswers, setBlitzQuizAnswers] = useState<Record<string, BlitzQuizAnswerLabel | "">>({});
  const [blitzQuizChecked, setBlitzQuizChecked] = useState(false);
  const [showBlitzQuizAnswerKey, setShowBlitzQuizAnswerKey] = useState(false);
  const publicRandomizedOnEntryRef = useRef(false);

  const blitzPreview = useMemo(
    () => buildBlitzBoardShell(selectedBlitzBaseBoardId, selectedBlitzFrontMode, selectedBlitzBoardSpot, blitzRendererDeps),
    [blitzRendererDeps, selectedBlitzBaseBoardId, selectedBlitzBoardSpot, selectedBlitzFrontMode],
  );
  const blitzDraftOverlay = useMemo<RouteOverlay[]>(() => buildBlitzDraftOverlay({
    blitzDraftPoints,
    blitzLineLabel,
    blitzLineColor,
    blitzLineEnd,
    getRunFitArrowStroke: blitzRendererDeps.getRunFitArrowStroke,
  }), [blitzDraftPoints, blitzLineColor, blitzLineEnd, blitzLineLabel, blitzRendererDeps.getRunFitArrowStroke]);
  const blitzDisplayOverlays = useMemo(
    () => buildBlitzDisplayOverlays({
      blitzRouteOverlays,
      blitzDraftOverlay,
      blitzPreview,
      selectedBlitzFrontMode,
    }),
    [blitzDraftOverlay, blitzPreview, blitzRouteOverlays, selectedBlitzFrontMode],
  );
  const answerKeyOverlays = useMemo(() => buildBlitzTemplateOverlays({
    callId: selectedBlitzCallId,
    baseBoardId: selectedBlitzBaseBoardId,
    defensePlayers: blitzPreview.defensePlayers,
    offensePlayers: blitzPreview.offensePlayers,
    runStrength: blitzPreview.runStrength,
    passStrength: blitzPreview.passStrength,
    losY: blitzPreview.losY,
    wingY: blitzPreview.wingY,
    frontMode: selectedBlitzFrontMode,
    boardSpot: selectedBlitzBoardSpot,
  }), [blitzPreview, selectedBlitzBaseBoardId, selectedBlitzBoardSpot, selectedBlitzCallId, selectedBlitzFrontMode]);
  const selectedBlitzCallOption = useMemo(() => (
    BLITZ_CALL_OPTIONS.find((option) => option.value === selectedBlitzCallId) ?? BLITZ_CALL_OPTIONS[0]
  ), [selectedBlitzCallId]);
  const visibleBlitzCallFamilyOptions = useMemo(() => (
    BLITZ_CALL_FAMILY_OPTIONS.filter((option) => isAdmin || isPublicBlitzFamily(option.value))
  ), [isAdmin]);
  const savedCallId = savedFamilyPick && savedCallPick ? getBlitzCallId(savedFamilyPick, savedCallPick) : null;
  const matchingSavedBoards = useMemo(() => (
    blitzSavedBoards.filter((board) => (
      board.frontMode === selectedBlitzFrontMode
      && board.callId === savedCallId
      && (board.boardSpot ?? "mof") === selectedBlitzBoardSpot
    ))
  ), [blitzSavedBoards, savedCallId, selectedBlitzBoardSpot, selectedBlitzFrontMode]);
  // Every formation is listed for everyone: a saved board loads if one exists, otherwise the
  // auto-built answer key from the Blitz logic is shown.
  const savedFormationOptions = BLITZ_BASE_BOARD_OPTIONS;
  const showSavedBoardStatus = Boolean(savedCallId && savedFormationPick)
    && savedCallId === selectedBlitzCallId && savedFormationPick === selectedBlitzBaseBoardId;
  const selectedStructuredBlitzBoard = matchingSavedBoards.find((board) => board.baseBoardId === savedFormationPick);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BLITZ_BOARDS_STORAGE_KEY);
      if (!raw) {
        setBlitzTitle(blitzPreview.title);
        setBlitzRouteOverlays(blitzPreview.routeOverlays);
        setBlitzFieldTags(blitzPreview.fieldTags);
        setBlitzBoardsHydrated(true);
        return;
      }

      const parsed = JSON.parse(raw) as {
        selectedBaseBoardId?: BlitzBaseBoardId;
        selectedFrontMode?: FrontMode;
        selectedBoardSpot?: BlitzBoardSpot;
        selectedCallId?: BlitzCallId;
        working?: { title?: string; routeOverlays?: RouteOverlay[]; fieldTags?: FieldTag[] };
        boards?: BlitzSavedBoard[];
      };

      const savedBaseId = BLITZ_BASE_BOARD_OPTIONS.some((option) => option.value === parsed.selectedBaseBoardId)
        ? parsed.selectedBaseBoardId as BlitzBaseBoardId
        : "double";
      const savedFrontMode: FrontMode = parsed.selectedFrontMode === "4-3" ? "4-3" : "4-4";
      const savedBoardSpot: BlitzBoardSpot = parsed.selectedBoardSpot === "hash" ? "hash" : "mof";
      const savedCallId: BlitzCallId = BLITZ_CALL_OPTIONS.some((option) => option.value === parsed.selectedCallId)
        ? parsed.selectedCallId as BlitzCallId
        : "newton";
      setSelectedBlitzBaseBoardId(savedBaseId);
      setSelectedBlitzFrontMode(savedFrontMode);
      setSelectedBlitzBoardSpot(savedBoardSpot);
      setSelectedBlitzCallId(savedCallId);
      setSelectedBlitzCallFamilyId(getBlitzCallFamilyId(savedCallId));
      setSelectedBlitzCallType(getBlitzCallType(savedCallId));
      const savedPreview = buildBlitzBoardShell(savedBaseId, savedFrontMode, savedBoardSpot, blitzRendererDeps);
      setBlitzTitle(parsed.working?.title || savedPreview.title);
      setBlitzRouteOverlays(parsed.working?.routeOverlays || savedPreview.routeOverlays);
      setBlitzFieldTags(parsed.working?.fieldTags || savedPreview.fieldTags);
      setBlitzSavedBoards(Array.isArray(parsed.boards) ? parsed.boards : []);
      setBlitzBoardsHydrated(true);
    } catch {
      setBlitzTitle(blitzPreview.title);
      setBlitzRouteOverlays(blitzPreview.routeOverlays);
      setBlitzFieldTags(blitzPreview.fieldTags);
      setBlitzBoardsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!blitzBoardsHydrated) return;
    try {
      window.localStorage.setItem(
        BLITZ_BOARDS_STORAGE_KEY,
        JSON.stringify({
          selectedBaseBoardId: selectedBlitzBaseBoardId,
          selectedFrontMode: selectedBlitzFrontMode,
          selectedBoardSpot: selectedBlitzBoardSpot,
          selectedCallId: selectedBlitzCallId,
          working: {
            title: blitzTitle,
            routeOverlays: blitzRouteOverlays,
            fieldTags: blitzFieldTags,
          },
          boards: blitzSavedBoards,
        }),
      );
    } catch {}
  }, [blitzBoardsHydrated, blitzFieldTags, blitzRouteOverlays, blitzSavedBoards, blitzTitle, selectedBlitzBaseBoardId, selectedBlitzBoardSpot, selectedBlitzCallId, selectedBlitzFrontMode]);

  const loadBlitzStructuredSelection = ({
    familyId = selectedBlitzCallFamilyId,
    callType = selectedBlitzCallType,
    baseBoardId = selectedBlitzBaseBoardId,
    frontMode = selectedBlitzFrontMode,
    boardSpot = selectedBlitzBoardSpot,
  }: {
    familyId?: BlitzCallFamilyId;
    callType?: BlitzCallType;
    baseBoardId?: BlitzBaseBoardId;
    frontMode?: FrontMode;
    boardSpot?: BlitzBoardSpot;
  }) => {
    if (!isAdmin && ADMIN_ONLY_BLITZ_FAMILIES.has(familyId)) familyId = "newton";
    const nextCallId = getBlitzCallId(familyId, callType);
    const selectedBoard = blitzSavedBoards.find((board) => (
      board.frontMode === frontMode
      && board.callId === nextCallId
      && board.baseBoardId === baseBoardId
      && (board.boardSpot ?? "mof") === boardSpot
    ));

    setSelectedBlitzCallFamilyId(familyId);
    setSelectedBlitzCallType(callType);
    setSelectedBlitzCallId(nextCallId);
    setSelectedBlitzBaseBoardId(baseBoardId);
    setSelectedBlitzFrontMode(frontMode);
    setSelectedBlitzBoardSpot(boardSpot);

    if (selectedBoard) {
      setSelectedBlitzBoardId(selectedBoard.id);
      setBlitzTitle(selectedBoard.title);
      setBlitzRouteOverlays(selectedBoard.routeOverlays);
      setBlitzFieldTags(selectedBoard.fieldTags);
      setBlitzDraftPoints([]);
      setBlitzSaveNotice(`Loaded ${selectedBoard.title}.`);
      return;
    }

    const nextPreview = buildBlitzBoardShell(baseBoardId, frontMode, boardSpot, blitzRendererDeps);
    const routeOverlays = buildBlitzTemplateOverlays({
      callId: nextCallId,
      baseBoardId,
      defensePlayers: nextPreview.defensePlayers,
      offensePlayers: nextPreview.offensePlayers,
      runStrength: nextPreview.runStrength,
      passStrength: nextPreview.passStrength,
      losY: nextPreview.losY,
      wingY: nextPreview.wingY,
      frontMode,
      boardSpot,
    });
    const boardLabel = BLITZ_BASE_BOARD_OPTIONS.find((option) => option.value === baseBoardId)?.label ?? "Formation";
    const spotLabel = BLITZ_BOARD_SPOT_OPTIONS.find((option) => option.value === boardSpot)?.label ?? "MOF";
    const callLabel = getBlitzBoardCallLabel(nextCallId, frontMode);
    setSelectedBlitzBoardId("working");
    setBlitzTitle(`${callLabel} ${frontMode} ${spotLabel} vs ${boardLabel}`);
    setBlitzRouteOverlays(routeOverlays);
    setBlitzFieldTags(nextPreview.fieldTags);
    setBlitzDraftPoints([]);
    setBlitzSaveNotice(`Generated ${callLabel} ${frontMode} ${spotLabel} vs ${boardLabel}. Save it if you want to keep edits.`);
  };

  const loadBlitzFrontMode = (nextFrontMode: FrontMode) => {
    loadBlitzStructuredSelection({ frontMode: nextFrontMode });
  };

  const getBlitzQuizOptionsForDefender = (defenderId: string): BlitzQuizAnswerLabel[] => {
    const hidePlainCf = getBlitzCallType(selectedBlitzCallId) === "team_name";
    const withoutPlainCf = (options: BlitzQuizAnswerLabel[]) => (
      hidePlainCf ? options.filter((option) => option !== "Str C/F" && option !== "Wk C/F") : options
    );
    if (["SDE", "WDE"].includes(defenderId)) return BLITZ_QUIZ_DE_OPTIONS;
    if (["N", "T"].includes(defenderId)) return BLITZ_QUIZ_IDL_OPTIONS;
    return withoutPlainCf(BLITZ_QUIZ_BACK_SEVEN_OPTIONS);
  };

  const isBlitzQuizAnswerValidForDefender = (defenderId: string, answer: BlitzQuizAnswerLabel | "") => (
    Boolean(answer) && getBlitzQuizOptionsForDefender(defenderId).includes(answer as BlitzQuizAnswerLabel)
  );

  const getSidePathway = (strongPathway: BlitzPathwayId, weakPathway: BlitzPathwayId, side: "strong" | "weak") => (
    side === "strong" ? strongPathway : weakPathway
  );

  const getBlitzQuizPathwayForAnswer = (defender: { id: string; x: number }, answer: BlitzQuizAnswerLabel): BlitzPathwayId => {
    const originX = getBlitzOriginX(blitzPreview.offensePlayers);
    const defenderSide = defender.x < originX ? "left" : "right";
    const boundarySide = getBlitzBoundarySide(blitzPreview.offensePlayers);
    const fieldSide = boundarySide ? boundarySide === "left" ? "right" : "left" : null;
    const strongCoverageSide = fieldSide ?? blitzPreview.passStrength;
    const towardCenter = defenderSide === "left" ? "one_gap_slant_right" : "one_gap_slant_left";
    const awayFromCenter = defenderSide === "left" ? "one_gap_slant_left" : "one_gap_slant_right";
    const strongDeepHalf = blitzPreview.passStrength === "left" ? "deep_half_left" : "deep_half_right";
    const weakDeepHalf = blitzPreview.passStrength === "left" ? "deep_half_right" : "deep_half_left";
    const defenderDeepThird = defenderSide === "left" ? "deep_third_left" : "deep_third_right";
    const defenderMatchThird = defenderSide === "left" ? "match_third_left" : "match_third_right";
    const edgeBlitzPathway = defender.id === "W" || defender.id === "BS" ? "weak_edge_pressure" : "edge_pressure";
    const dlMovementMapping = (): Partial<Record<BlitzQuizAnswerLabel, BlitzPathwayId>> => {
      if (defender.id === "N") {
        return {
          Step: awayFromCenter,
          "C-Read": towardCenter,
        };
      }
      if (defender.id === "T") {
        return {
          Step: towardCenter,
          Gap: awayFromCenter,
        };
      }
      if (defender.id === "SDE" || defender.id === "WDE") {
        return {
          Stick: towardCenter,
          COP: "cop_rush",
        };
      }
      return {};
    };
    const mapping: Partial<Record<BlitzQuizAnswerLabel, BlitzPathwayId>> = {
      ...dlMovementMapping(),
      COP: "cop_rush",
      "Drop Hook": "drop_hook",
      "Drop C/F": "drop_curl_flat",
      "Str Hook": "strong_hook",
      "Wk Hook": "weak_hook",
      "3 Up": "weak_hook",
      "Str C/F": "curl_flat",
      "Wk C/F": "weak_curl_flat",
      MCD: strongCoverageSide === defenderSide ? "mcd" : "weak_mcd",
      Hole: "hole",
      "Wall Flat Str": "wall_flat",
      "Wall Flat Wk": "weak_wall_flat",
      "Edge Blitz": edgeBlitzPathway,
      "A Gap Blitz": "a_gap_blitz",
      "B Gap Blitz": "b_gap_blitz",
      "C-Read Blitz": "c_read_blitz",
      MOF: "mof",
      "Deep Half Str": getSidePathway(strongDeepHalf, weakDeepHalf, "strong"),
      "Deep Half Wk": getSidePathway(strongDeepHalf, weakDeepHalf, "weak"),
      "MRT": "tampa_pole",
      Eyes: "eyes",
      "Str Eyes": "strong_eyes",
      "Wk Eyes": "weak_eyes",
      "Eyes 1/3": defenderDeepThird,
      "Eyes MOF": "deep_third_middle",
      "Match 1/3": defenderMatchThird,
      "Deep 1/3": defenderDeepThird,
    };
    return mapping[answer] ?? "strong_hook";
  };

  const getBlitzQuizAnswerLabel = (overlay: RouteOverlay): BlitzQuizAnswerLabel | "" => {
    const meta = getBlitzPathwayMetaFromOverlay(overlay as Parameters<typeof getBlitzPathwayMetaFromOverlay>[0]);
    if (!meta) return "";
    const defender = blitzPreview.defensePlayers.find((player) => player.id === meta.defenderId);
    if (!defender) return "";

    if (meta.layer === "dl") {
      if (overlay.label === "COP") return "COP";
      const dlLabel = getBlitzDlMovementLabel(defender, blitzPreview.offensePlayers, meta.pathwayId as BlitzPathwayId, meta.layer);
      if (dlLabel === "Step") return "Step";
      if (dlLabel === "Gap") return "Gap";
      if (dlLabel === "C-Read") return "C-Read";
      if (dlLabel === "Stick") return "Stick";
      if (dlLabel === "COP") return "COP";
    }

    if (meta.pathwayId === "drop_hook") return "Drop Hook";
    if (meta.pathwayId === "drop_curl_flat") return "Drop C/F";
    if (meta.pathwayId === "strong_hook") return "Str Hook";
    if (meta.pathwayId === "weak_hook") return overlay.label === "3 Up" ? "3 Up" : "Wk Hook";
    if (meta.pathwayId === "curl_flat") return "Str C/F";
    if (meta.pathwayId === "weak_curl_flat") return "Wk C/F";
    if (meta.pathwayId === "mcd" || meta.pathwayId === "weak_mcd") return "MCD";
    if (meta.pathwayId === "hole") return "Hole";
    if (meta.pathwayId === "wall_flat") return "Wall Flat Str";
    if (meta.pathwayId === "weak_wall_flat") return "Wall Flat Wk";
    if (meta.pathwayId === "edge_pressure" || meta.pathwayId === "strong_edge_pressure" || meta.pathwayId === "weak_edge_pressure") return "Edge Blitz";
    if (meta.pathwayId === "a_gap_blitz" || meta.pathwayId === "weak_a_gap_blitz") return "A Gap Blitz";
    if (meta.pathwayId === "b_gap_blitz" || meta.pathwayId === "boundary_b_gap_blitz" || meta.pathwayId === "field_b_gap_blitz") return "B Gap Blitz";
    if (meta.pathwayId === "c_read_blitz") return "C-Read Blitz";
    if (meta.pathwayId === "mof") return "MOF";
    if (meta.pathwayId === "deep_third_middle") return ["FS", "BS"].includes(meta.defenderId) ? "Eyes MOF" : "MOF";
    if (meta.pathwayId === "tampa_pole") return "MRT";
    if (meta.pathwayId === "eyes") return "Eyes";
    if (meta.pathwayId === "strong_eyes") return "Str Eyes";
    if (meta.pathwayId === "weak_eyes") return "Wk Eyes";
    if (meta.pathwayId === "match_third_left" || meta.pathwayId === "match_third_right") return "Match 1/3";
    if (meta.pathwayId === "deep_area_third_left" || meta.pathwayId === "deep_area_third_right") return "Deep 1/3";
    if (meta.pathwayId === "deep_third_left" || meta.pathwayId === "deep_third_right") {
      return overlay.label === "Eyes 1/3" ? "Eyes 1/3" : "Deep 1/3";
    }
    if (meta.pathwayId === "deep_half_left" || meta.pathwayId === "deep_half_right") {
      const isStrong = meta.pathwayId === (blitzPreview.passStrength === "left" ? "deep_half_left" : "deep_half_right");
      return isStrong ? "Deep Half Str" : "Deep Half Wk";
    }
    if (meta.pathwayId === "cop_rush") return "COP";
    return "";
  };

  const blitzQuizAnswerKey = useMemo(() => {
    const entries = answerKeyOverlays.flatMap((overlay) => {
      const meta = getBlitzPathwayMetaFromOverlay(overlay as Parameters<typeof getBlitzPathwayMetaFromOverlay>[0]);
      const label = getBlitzQuizAnswerLabel(overlay as RouteOverlay);
      return meta && label ? [[meta.defenderId, label] as const] : [];
    });
    return Object.fromEntries(entries) as Record<string, BlitzQuizAnswerLabel>;
  }, [answerKeyOverlays, blitzPreview.defensePlayers, blitzPreview.offensePlayers, blitzPreview.passStrength]);

  const blitzQuizPreviewOverlays = useMemo(() => (
    Object.entries(blitzQuizAnswers).flatMap(([defenderId, answer]) => {
      if (!isBlitzQuizAnswerValidForDefender(defenderId, answer)) return [];
      const validAnswer = answer as BlitzQuizAnswerLabel;
      const defender = blitzPreview.defensePlayers.find((player) => player.id === defenderId);
      if (!defender) return [];
      return buildBlitzPathwayOverlay({
        id: `blitz-quiz-preview-${defenderId}`,
        defender,
        offensePlayers: blitzPreview.offensePlayers,
        defensePlayers: blitzPreview.defensePlayers,
        pathwayId: getBlitzQuizPathwayForAnswer(defender, validAnswer),
        runStrength: blitzPreview.runStrength,
        passStrength: blitzPreview.passStrength,
        losY: blitzPreview.losY,
        wingY: blitzPreview.wingY,
        frontMode: selectedBlitzFrontMode,
        layer: ["SDE", "WDE", "N", "T"].includes(defenderId) && ["Step", "Gap", "C-Read", "Stick", "COP"].includes(validAnswer) ? "dl" : ["Edge Blitz", "A Gap Blitz", "B Gap Blitz", "C-Read Blitz"].includes(validAnswer) ? "pressure" : "coverage",
      }) as RouteOverlay;
    })
  ), [blitzPreview, blitzQuizAnswers, selectedBlitzFrontMode]);

  const blitzQuizWrongOverlays = useMemo(() => {
    if (!blitzQuizChecked || showBlitzQuizAnswerKey) return [];
    return answerKeyOverlays.filter((overlay) => {
      const meta = getBlitzPathwayMetaFromOverlay(overlay as Parameters<typeof getBlitzPathwayMetaFromOverlay>[0]);
      if (!meta) return false;
      return blitzQuizAnswers[meta.defenderId] !== blitzQuizAnswerKey[meta.defenderId];
    }) as RouteOverlay[];
  }, [answerKeyOverlays, blitzQuizAnswerKey, blitzQuizAnswers, blitzQuizChecked, showBlitzQuizAnswerKey]);

  const blitzQuizDisplayOverlays = useMemo(() => (
    blitzViewMode === "quiz"
      ? showBlitzQuizAnswerKey ? answerKeyOverlays : [...blitzQuizPreviewOverlays, ...blitzQuizWrongOverlays]
      : blitzDisplayOverlays
  ), [answerKeyOverlays, blitzDisplayOverlays, blitzQuizPreviewOverlays, blitzQuizWrongOverlays, blitzViewMode, showBlitzQuizAnswerKey]);

  // Display-only depth squeeze: pull every depth toward the LOS so deep DB pathways have room
  // at the bottom of the field. Hash rows are set separately (BLITZ_HASH_ROW_SPACING).
  const blitzFieldDisplay = useMemo(() => {
    const losY = blitzPreview.losY;
    const displayLosY = BLITZ_DISPLAY_LOS_Y;
    const squeezeY = (y: number) => (
      y < losY
        ? displayLosY - (losY - y) * BLITZ_OFFENSE_DEPTH_SCALE
        : displayLosY + (y - losY) * BLITZ_DEPTH_SCALE
    );
    const squeezePoint = <T extends { y: number }>(point: T): T => ({ ...point, y: squeezeY(point.y) });
    // Hash rows are spaced wide (fewer rows) so the field reads as zoomed in.
    const yardStep = BLITZ_HASH_ROW_SPACING;
    const hashRows = [displayLosY - yardStep / 2, displayLosY + yardStep / 2];
    while (hashRows[0] - yardStep > 3) hashRows.unshift(hashRows[0] - yardStep);
    while (hashRows[hashRows.length - 1] + yardStep < 97) hashRows.push(hashRows[hashRows.length - 1] + yardStep);
    // Surfaces are spaced for full-size bubbles. With the small playbook symbols an attached TE or a wing
    // would look detached (a wing reads like a slot), so draw them tight to the tackle and move the DE
    // aligned on them by the same amount. Display only: the rules and answer keys are unchanged.
    const tackles = { left: blitzPreview.offensePlayers.find((p) => p.id === "LT"), right: blitzPreview.offensePlayers.find((p) => p.id === "RT") };
    const surfaceShift: Record<string, number> = {};
    (["left", "right"] as const).forEach((side) => {
      const tackle = tackles[side];
      if (!tackle) return;
      const out = side === "left" ? -1 : 1;
      const onSide = blitzPreview.offensePlayers.filter((p) => (p.x - tackle.x) * out > 0.5);
      const attached = onSide.find((p) => !(p as { wing?: boolean }).wing && Math.abs(p.y - losY) < 0.5 && Math.abs(p.x - tackle.x) <= 8);
      let surfaceX = tackle.x;
      if (attached) {
        surfaceX = tackle.x + out * BLITZ_TIGHT_SURFACE_GAP;
        surfaceShift[attached.id] = surfaceX - attached.x;
      }
      const wing = onSide.find((p) => (p as { wing?: boolean }).wing && Math.abs(p.x - tackle.x) <= 14);
      if (wing) surfaceShift[wing.id] = surfaceX + out * BLITZ_TIGHT_SURFACE_GAP - wing.x;
    });
    const shiftedSurfaces = blitzPreview.offensePlayers.filter((p) => surfaceShift[p.id]);
    // A DL player shaded on a moved surface (6i/6/7T/9T, within a shade of his x) moves with him.
    const defenseShift: Record<string, number> = {};
    blitzPreview.defensePlayers.forEach((defender) => {
      if (defender.y - losY > 15) return;
      const surface = shiftedSurfaces.find((p) => Math.abs(defender.x - p.x) <= 2.5);
      if (surface) defenseShift[defender.id] = surfaceShift[surface.id];
    });
    const offensePlayers = blitzPreview.offensePlayers.map((p) => squeezePoint({ ...p, x: p.x + (surfaceShift[p.id] ?? 0) }));
    return {
      offensePlayers,
      defensePlayers: blitzPreview.defensePlayers.map((p) => squeezePoint({ ...p, x: p.x + (defenseShift[p.id] ?? 0) })),
      routeOverlays: blitzQuizDisplayOverlays.map((overlay) => {
        const dx = overlay.pathway ? defenseShift[overlay.pathway.defenderId] ?? 0 : 0;
        let path = stopPathAtOffenseCircles(overlay.path.map((point) => squeezePoint({ ...point, x: point.x + dx })), offensePlayers);
        // A deep defender (like a hash-board FS) can line up so deep that his drop is only a few yards.
        // Push the end of a deep pathway down so the line and arrow show clearly below the letter.
        if (overlay.pathway && isDeepCoverageBlitzPathway(overlay.pathway.pathwayId) && path.length >= 2) {
          const start = path[0];
          const end = path[path.length - 1];
          const endY = Math.min(94, Math.max(end.y, start.y + BLITZ_MIN_DEEP_PATH_DEPTH));
          if (endY !== end.y) {
            const stretch = end.y === start.y ? 1 : (endY - start.y) / (end.y - start.y);
            path = path.map((point, index) => (
              index === 0 ? point
              : index === path.length - 1 ? { ...point, y: endY }
              : { ...point, y: start.y + (point.y - start.y) * stretch }
            ));
          }
        }
        return {
          ...overlay,
          path,
          labelY: overlay.labelY === undefined ? undefined : squeezeY(overlay.labelY),
        };
      }),
      fieldTags: blitzFieldTags.map(squeezePoint),
      hashRows,
      // Playbook notes under each defender: his assignment, in the pathway color.
      defenseNotes: Object.fromEntries(blitzQuizDisplayOverlays
        .filter((overlay) => overlay.pathway && overlay.label)
        .map((overlay) => [overlay.pathway!.defenderId, { lines: [overlay.label], color: BLITZ_NOTE_TEXT_COLORS[overlay.color] ?? overlay.color }])),
    };
  }, [blitzFieldTags, blitzPreview.defensePlayers, blitzPreview.losY, blitzPreview.offensePlayers, blitzQuizDisplayOverlays]);

  const blitzQuizDefenderIds = useMemo(() => (
    blitzPreview.defensePlayers.map((player) => player.id)
  ), [blitzPreview.defensePlayers]);

  const blitzQuizCorrectCount = useMemo(() => (
    blitzQuizDefenderIds.filter((id) => blitzQuizAnswers[id] && blitzQuizAnswers[id] === blitzQuizAnswerKey[id]).length
  ), [blitzQuizAnswerKey, blitzQuizAnswers, blitzQuizDefenderIds]);
  const blitzQuizIsCorrect = blitzQuizDefenderIds.length > 0 && blitzQuizCorrectCount === blitzQuizDefenderIds.length;

  const blitzQuizAssignedCount = useMemo(() => (
    blitzQuizDefenderIds.filter((id) => Boolean(blitzQuizAnswers[id])).length
  ), [blitzQuizAnswers, blitzQuizDefenderIds]);
  const allBlitzQuizAssigned = blitzQuizDefenderIds.length > 0 && blitzQuizAssignedCount === blitzQuizDefenderIds.length;
  const selectedBlitzQuizDefender = blitzPreview.defensePlayers.find((player) => player.id === selectedBlitzQuizDefenderId) ?? blitzPreview.defensePlayers[0];
  const selectedBlitzQuizAnswer =
    selectedBlitzQuizDefender && isBlitzQuizAnswerValidForDefender(selectedBlitzQuizDefender.id, blitzQuizAnswers[selectedBlitzQuizDefender.id] || "")
      ? blitzQuizAnswers[selectedBlitzQuizDefender.id]
      : "unassigned";
  const incorrectBlitzQuizDefenderIds = useMemo(() => (
    blitzQuizChecked
      ? blitzQuizDefenderIds.filter((id) => blitzQuizAnswers[id] !== blitzQuizAnswerKey[id])
      : []
  ), [blitzQuizAnswerKey, blitzQuizAnswers, blitzQuizChecked, blitzQuizDefenderIds]);

  const resetBlitzQuiz = (nextSelectedId = selectedBlitzQuizDefenderId) => {
    setBlitzQuizAnswers({});
    setBlitzQuizChecked(false);
    setShowBlitzQuizAnswerKey(false);
    setSelectedBlitzQuizDefenderId(nextSelectedId);
  };

  const getBlitzQuizAttemptKey = () => (
    `blitz::${selectedBlitzFrontMode}::${selectedBlitzBoardSpot}::${selectedBlitzCallId}::${selectedBlitzBaseBoardId}`
  );

  const checkBlitzQuizAnswers = () => {
    if (!allBlitzQuizAssigned) return;
    setBlitzQuizChecked(true);
    setShowBlitzQuizAnswerKey(false);
    scoreBlitzAttempt?.(
      blitzQuizCorrectCount / Math.max(1, blitzQuizDefenderIds.length),
      blitzQuizIsCorrect,
      getBlitzQuizAttemptKey(),
    );
  };

  const toggleBlitzQuizAnswerKey = () => {
    if (!showBlitzQuizAnswerKey) {
      markBlitzAttemptRevealed?.(getBlitzQuizAttemptKey());
    }
    setBlitzQuizChecked(true);
    setShowBlitzQuizAnswerKey((prev) => !prev);
  };

  const randomizeBlitzQuizRep = () => {
    onBlitzRepAdvanced?.();
    const firstDefenderId = blitzPreview.defensePlayers[0]?.id ?? "M";
    resetBlitzQuiz(firstDefenderId);
    randomizePublicBlitzRep();
  };

  const randomizePublicBlitzRep = () => {
    const pickRandom = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
    const familyOption = pickRandom(visibleBlitzCallFamilyOptions.filter((option) => isAdmin || isPublicBlitzFamily(option.value)));
    const familyId = familyOption?.value ?? "newton";
    const callTypes = Object.keys(BLITZ_CALL_MATRIX[familyId]) as BlitzCallType[];
    loadBlitzStructuredSelection({
      familyId,
      callType: pickRandom(callTypes) ?? "last_name",
      baseBoardId: pickRandom(BLITZ_BASE_BOARD_OPTIONS)?.value ?? "double",
      frontMode: pickRandom(["4-4", "4-3"] as FrontMode[]) ?? "4-4",
      boardSpot: pickRandom(BLITZ_BOARD_SPOT_OPTIONS)?.value ?? "mof",
    });
  };

  const assignBlitzQuizAnswer = (defenderId: string, answer: BlitzQuizAnswerLabel) => {
    if (!isBlitzQuizAnswerValidForDefender(defenderId, answer)) return;
    setBlitzQuizAnswers((prev) => ({ ...prev, [defenderId]: answer }));
    setBlitzQuizChecked(false);
    setShowBlitzQuizAnswerKey(false);
  };

  useEffect(() => {
    if (!blitzQuizDefenderIds.length) return;
    if (!blitzQuizDefenderIds.includes(selectedBlitzQuizDefenderId)) {
      setSelectedBlitzQuizDefenderId(blitzQuizDefenderIds[0]);
    }
  }, [blitzQuizDefenderIds, selectedBlitzQuizDefenderId]);

  useEffect(() => {
    setBlitzQuizAnswers({});
    setBlitzQuizChecked(false);
    setShowBlitzQuizAnswerKey(false);
  }, [selectedBlitzBaseBoardId, selectedBlitzBoardSpot, selectedBlitzCallId, selectedBlitzFrontMode]);

  useEffect(() => {
    if (!blitzBoardsHydrated || blitzViewMode !== "quiz") return;
    randomizeBlitzQuizRep();
  }, [blitzBoardsHydrated, blitzViewMode]);

  useEffect(() => {
    if (!blitzBoardsHydrated || isAdmin || isPublicBlitzFamily(selectedBlitzCallFamilyId)) return;
    loadBlitzStructuredSelection({ familyId: "newton" });
  }, [blitzBoardsHydrated, isAdmin, selectedBlitzCallFamilyId]);

  useEffect(() => {
    if (!blitzBoardsHydrated || isAdmin || publicRandomizedOnEntryRef.current) return;
    publicRandomizedOnEntryRef.current = true;
    randomizePublicBlitzRep();
  }, [blitzBoardsHydrated, isAdmin]);

  const handleBlitzFieldClick = (x: number, y: number) => {
    if (!isAdmin) return;

    if (blitzEditorTool === "tag") {
      const cleanLabel = blitzTagLabel.trim();
      if (!cleanLabel) return;
      setBlitzFieldTags((prev) => [
        ...prev,
        {
          id: `blitz-tag-${Date.now()}-${prev.length}`,
          label: cleanLabel,
          x,
          y,
          tone: blitzTagTone,
        },
      ]);
      setBlitzSaveNotice("Placed tag on the board.");
      return;
    }

    setBlitzDraftPoints((prev) => [...prev, { x, y }]);
    setBlitzSaveNotice(null);
  };

  const commitBlitzLine = (points: { x: number; y: number }[]) => {
    if (points.length < 2) return;
    const cleanLabel = blitzLineLabel.trim();
    setBlitzRouteOverlays((prev) => [
      ...prev,
      {
        id: `blitz-line-${Date.now()}-${prev.length}`,
        label: cleanLabel,
        color: blitzRendererDeps.getRunFitArrowStroke(blitzLineColor),
        path: points,
        labelX: cleanLabel ? points[points.length - 1]?.x ?? 50 : undefined,
        labelY: cleanLabel ? (points[points.length - 1]?.y ?? 50) - 3 : undefined,
        endCap: blitzLineEnd,
      },
    ]);
    setBlitzDraftPoints([]);
    setBlitzSaveNotice("Line added to the board.");
  };

  const finishBlitzLine = () => {
    commitBlitzLine(blitzDraftPoints);
  };

  const handleBlitzFieldDoubleClick = (x: number, y: number) => {
    if (!isAdmin || blitzEditorTool !== "arrow") return;
    commitBlitzLine([...blitzDraftPoints, { x, y }]);
  };

  const addBlitzPathway = () => {
    if (!isAdmin) return;
    const defender = blitzPreview.defensePlayers.find((player) => player.id === selectedBlitzPathwayDefenderId);
    if (!defender) {
      setBlitzSaveNotice("Choose a defender that exists on this board.");
      return;
    }

    const overlay = buildBlitzPathwayOverlay({
      defender,
      offensePlayers: blitzPreview.offensePlayers,
      defensePlayers: blitzPreview.defensePlayers,
      pathwayId: selectedBlitzPathwayId,
      runStrength: blitzPreview.runStrength,
      passStrength: blitzPreview.passStrength,
      losY: blitzPreview.losY,
      wingY: blitzPreview.wingY,
      frontMode: selectedBlitzFrontMode,
    });
    setBlitzRouteOverlays((prev) => prev
      .filter((existing) => getBlitzPathwayMetaFromOverlay(existing as Parameters<typeof getBlitzPathwayMetaFromOverlay>[0])?.defenderId !== defender.id)
      .concat(overlay));
    setBlitzDraftPoints([]);
    setBlitzSaveNotice(`Added ${getBlitzPathwayLabel(selectedBlitzPathwayId)} for ${defender.id}.`);
  };

  const applyBlitzCallTemplate = () => {
    if (!isAdmin) return;
    const overlays = buildBlitzTemplateOverlays({
      callId: selectedBlitzCallId,
      baseBoardId: selectedBlitzBaseBoardId,
      defensePlayers: blitzPreview.defensePlayers,
      offensePlayers: blitzPreview.offensePlayers,
      runStrength: blitzPreview.runStrength,
      passStrength: blitzPreview.passStrength,
      losY: blitzPreview.losY,
      wingY: blitzPreview.wingY,
      frontMode: selectedBlitzFrontMode,
      boardSpot: selectedBlitzBoardSpot,
    });
    const templateDefenderIds = new Set(overlays.map((overlay) => overlay.pathway?.defenderId).filter(Boolean));

    setBlitzRouteOverlays((prev) => [
      ...prev.filter((existing) => {
        const meta = getBlitzPathwayMetaFromOverlay(existing as Parameters<typeof getBlitzPathwayMetaFromOverlay>[0]);
        return !meta || !templateDefenderIds.has(meta.defenderId);
      }),
      ...overlays,
    ]);
    setBlitzDraftPoints([]);
    const spotLabel = BLITZ_BOARD_SPOT_OPTIONS.find((option) => option.value === selectedBlitzBoardSpot)?.label ?? "MOF";
    const callLabel = getBlitzBoardCallLabel(selectedBlitzCallId, selectedBlitzFrontMode);
    setBlitzTitle(`${callLabel} ${selectedBlitzFrontMode} ${spotLabel} vs ${BLITZ_BASE_BOARD_OPTIONS.find((option) => option.value === selectedBlitzBaseBoardId)?.label ?? "Formation"}`);
    setBlitzSaveNotice(`Applied ${callLabel} template.`);
  };

  const buildSavedBlitzBoard = (callId: BlitzCallId, boardOption: typeof BLITZ_BASE_BOARD_OPTIONS[number], index: number): BlitzSavedBoard => {
    const callLabel = getBlitzBoardCallLabel(callId, selectedBlitzFrontMode);
    const spotLabel = BLITZ_BOARD_SPOT_OPTIONS.find((option) => option.value === selectedBlitzBoardSpot)?.label ?? "MOF";
    const preview = buildBlitzBoardShell(boardOption.value, selectedBlitzFrontMode, selectedBlitzBoardSpot, blitzRendererDeps);
    const routeOverlays = buildBlitzTemplateOverlays({
      callId,
      baseBoardId: boardOption.value,
      defensePlayers: preview.defensePlayers,
      offensePlayers: preview.offensePlayers,
      runStrength: preview.runStrength,
      passStrength: preview.passStrength,
      losY: preview.losY,
      wingY: preview.wingY,
      frontMode: selectedBlitzFrontMode,
      boardSpot: selectedBlitzBoardSpot,
    });

    return {
      id: `blitz-${callId}-${selectedBlitzFrontMode}-${selectedBlitzBoardSpot}-${boardOption.value}-${Date.now()}-${index}`,
      title: `${callLabel} ${selectedBlitzFrontMode} ${spotLabel} vs ${boardOption.label}`,
      baseBoardId: boardOption.value,
      frontMode: selectedBlitzFrontMode,
      callId,
      boardSpot: selectedBlitzBoardSpot,
      routeOverlays,
      fieldTags: preview.fieldTags,
    };
  };

  const applyBlitzCallTemplateToAllBoards = () => {
    if (!isAdmin) return;
    const callLabel = getBlitzCallLabel(selectedBlitzCallId);
    const stampedBoards = BLITZ_BASE_BOARD_OPTIONS.map((boardOption, index) => (
      buildSavedBlitzBoard(selectedBlitzCallId, boardOption, index)
    ));

    const firstBoard = stampedBoards[0];
    setBlitzSavedBoards((prev) => [
      ...prev.filter((board) => !(
        board.callId === selectedBlitzCallId
        && board.frontMode === selectedBlitzFrontMode
        && (board.boardSpot ?? "mof") === selectedBlitzBoardSpot
      )),
      ...stampedBoards,
    ]);
    setSelectedBlitzBoardId(firstBoard.id);
    setSelectedBlitzBaseBoardId(firstBoard.baseBoardId);
    setSelectedBlitzBoardSpot(firstBoard.boardSpot ?? "mof");
    setBlitzTitle(firstBoard.title);
    setBlitzRouteOverlays(firstBoard.routeOverlays);
    setBlitzFieldTags(firstBoard.fieldTags);
    setBlitzDraftPoints([]);
    setBlitzSaveNotice(`Applied ${callLabel} to all ${selectedBlitzFrontMode} base boards.`);
  };

  const applyEveryBlitzTemplateToAllBoards = () => {
    if (!isAdmin) return;
    const stampedBoards = BLITZ_CALL_OPTIONS.flatMap((callOption, callIndex) => (
      BLITZ_BASE_BOARD_OPTIONS.map((boardOption, boardIndex) => (
        buildSavedBlitzBoard(callOption.value, boardOption, callIndex * BLITZ_BASE_BOARD_OPTIONS.length + boardIndex)
      ))
    ));

    const activeBoard = stampedBoards.find((board) => (
      board.callId === selectedBlitzCallId
      && board.baseBoardId === selectedBlitzBaseBoardId
      && (board.boardSpot ?? "mof") === selectedBlitzBoardSpot
    )) ?? stampedBoards[0];
    setBlitzSavedBoards((prev) => [
      ...prev.filter((board) => !(
        board.frontMode === selectedBlitzFrontMode
        && (board.boardSpot ?? "mof") === selectedBlitzBoardSpot
      )),
      ...stampedBoards,
    ]);
    setSelectedBlitzBoardId(activeBoard.id);
    setSelectedBlitzBaseBoardId(activeBoard.baseBoardId);
    setSelectedBlitzBoardSpot(activeBoard.boardSpot ?? "mof");
    setBlitzTitle(activeBoard.title);
    setBlitzRouteOverlays(activeBoard.routeOverlays);
    setBlitzFieldTags(activeBoard.fieldTags);
    setBlitzDraftPoints([]);
    setBlitzSaveNotice(`Applied all loaded blitzes to all ${selectedBlitzFrontMode} base boards.`);
  };

  const saveBlitzBoard = () => {
    const cleanTitle = blitzTitle.trim() || "Untitled Blitz";
    if (selectedBlitzBoardId !== "working") {
      setBlitzSavedBoards((prev) => prev.map((board) => (
        board.id === selectedBlitzBoardId
          ? { ...board, title: cleanTitle, baseBoardId: selectedBlitzBaseBoardId, frontMode: selectedBlitzFrontMode, callId: selectedBlitzCallId, boardSpot: selectedBlitzBoardSpot, routeOverlays: blitzRouteOverlays, fieldTags: blitzFieldTags }
          : board
      )));
      setBlitzSaveNotice(`Updated ${cleanTitle}.`);
      return;
    }

    const nextBoard: BlitzSavedBoard = {
      id: `blitz-${Date.now()}`,
      title: cleanTitle,
      baseBoardId: selectedBlitzBaseBoardId,
      frontMode: selectedBlitzFrontMode,
      callId: selectedBlitzCallId,
      boardSpot: selectedBlitzBoardSpot,
      routeOverlays: blitzRouteOverlays,
      fieldTags: blitzFieldTags,
    };
    setBlitzSavedBoards((prev) => [...prev, nextBoard]);
    setSelectedBlitzBoardId(nextBoard.id);
    setBlitzSaveNotice(`Saved ${cleanTitle}.`);
  };

  const deleteBlitzBoard = () => {
    if (selectedBlitzBoardId === "working") return;
    const deletedBoard = blitzSavedBoards.find((board) => board.id === selectedBlitzBoardId);
    setBlitzSavedBoards((prev) => prev.filter((board) => board.id !== selectedBlitzBoardId));
    const nextPreview = buildBlitzBoardShell(selectedBlitzBaseBoardId, selectedBlitzFrontMode, selectedBlitzBoardSpot, blitzRendererDeps);
    setSelectedBlitzBoardId("working");
    setBlitzTitle(nextPreview.title);
    setBlitzRouteOverlays(nextPreview.routeOverlays);
    setBlitzFieldTags(nextPreview.fieldTags);
    setBlitzDraftPoints([]);
    setBlitzSaveNotice(deletedBoard ? `Deleted ${deletedBoard.title}.` : "Deleted saved board.");
  };

  const resetBlitzSample = () => {
    const nextPreview = buildBlitzBoardShell(selectedBlitzBaseBoardId, selectedBlitzFrontMode, selectedBlitzBoardSpot, blitzRendererDeps);
    setSelectedBlitzBoardId("working");
    setBlitzTitle(nextPreview.title);
    setBlitzRouteOverlays(nextPreview.routeOverlays);
    setBlitzFieldTags(nextPreview.fieldTags);
    setBlitzDraftPoints([]);
    setBlitzSaveNotice("Reset to the selected blitz board.");
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <div className="rounded-2xl border bg-white p-4">
          <div className="mb-3">
            <div className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Blitz Mode</div>
            <div className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              {blitzViewMode === "quiz" ? `${getBlitzBoardCallLabel(selectedBlitzCallId, selectedBlitzFrontMode)} vs ${BLITZ_BASE_BOARD_OPTIONS.find((option) => option.value === selectedBlitzBaseBoardId)?.label ?? "Formation"}` : blitzTitle}
            </div>
            <div className="mt-1 text-sm text-slate-600">
              {blitzViewMode === "quiz"
                ? "Click each defender, choose his assignment, then check the blitz."
                : "Pick a formation, defensive shell, and blitz call, then study the answer key."}
            </div>
          </div>
          <TrainingFieldComponent
            smallDefenseLetters
            offensePlayers={blitzFieldDisplay.offensePlayers}
            dimOffenseOnAnswers
            smallOffense
            fieldHashMarkRows={blitzFieldDisplay.hashRows}
            playbook={{
              yardUnits: { offense: BLITZ_UNITS_PER_YARD * BLITZ_OFFENSE_DEPTH_SCALE, defense: BLITZ_UNITS_PER_YARD * BLITZ_DEPTH_SCALE },
              defenseNotes: blitzFieldDisplay.defenseNotes,
            }}
            defensePlayers={blitzFieldDisplay.defensePlayers}
            routeOverlays={blitzFieldDisplay.routeOverlays}
            routeOverlaysOnTop
            fieldTags={blitzFieldDisplay.fieldTags}
            enhancedLandmarks
            wideFieldMarks
            fieldHashXs={blitzPreview.hashXs}
            losReferenceY={BLITZ_DISPLAY_LOS_Y}
            incorrectDefenseIds={incorrectBlitzQuizDefenderIds}
            onDefenseClick={blitzViewMode === "quiz" ? setSelectedBlitzQuizDefenderId : undefined}
          />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border bg-white p-4 text-sm text-slate-600">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={blitzViewMode === "study" ? "default" : "outline"}
            className="rounded-xl"
            onClick={() => setBlitzViewMode("study")}
          >
            Study
          </Button>
          <Button
            variant={blitzViewMode === "quiz" ? "default" : "outline"}
            className="rounded-xl"
            onClick={() => setBlitzViewMode("quiz")}
          >
            Quiz
          </Button>
        </div>
        {blitzViewMode === "quiz" ? (
          <>
            <div className="truncate rounded-xl border bg-slate-50 p-2 text-xs text-slate-500">
              <span className="font-semibold">{blitzQuizSubmode === "create" ? "Create the Blitz" : "Quiz"}</span>
              {" · "}<span className="font-bold text-slate-900">{getBlitzBoardCallLabel(selectedBlitzCallId, selectedBlitzFrontMode)}</span>
              {" · "}{selectedBlitzFrontMode} {selectedBlitzBoardSpot.toUpperCase()} vs {BLITZ_BASE_BOARD_OPTIONS.find((option) => option.value === selectedBlitzBaseBoardId)?.label ?? "Formation"}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {blitzPreview.defensePlayers.map((defender) => {
                const isWrong = blitzQuizChecked && blitzQuizAnswers[defender.id] !== blitzQuizAnswerKey[defender.id];
                const isCorrect = blitzQuizChecked && blitzQuizAnswers[defender.id] === blitzQuizAnswerKey[defender.id];
                return (
                  <button
                    key={defender.id}
                    type="button"
                    onClick={() => setSelectedBlitzQuizDefenderId(defender.id)}
                    className={`rounded-xl border px-2 py-1.5 text-xs font-bold transition ${
                      selectedBlitzQuizDefenderId === defender.id
                        ? "border-slate-950 bg-slate-950 text-white"
                        : isCorrect
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : isWrong
                            ? "border-red-300 bg-red-50 text-red-800"
                            : blitzQuizAnswers[defender.id]
                              ? "border-sky-200 bg-sky-50 text-sky-800"
                              : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {defender.id}
                  </button>
                );
              })}
            </div>
            {selectedBlitzQuizDefender ? (
              <div>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Assignment</div>
                <Select
                  value={selectedBlitzQuizAnswer}
                  onValueChange={(value) => {
                    if (value === "unassigned") return;
                    assignBlitzQuizAnswer(selectedBlitzQuizDefender.id, value as BlitzQuizAnswerLabel);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-80 overflow-y-auto">
                    <SelectItem value="unassigned">Choose pathway</SelectItem>
                    {[...getBlitzQuizOptionsForDefender(selectedBlitzQuizDefender.id)].sort((a, b) => a.localeCompare(b)).map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="rounded-xl"
                disabled={!allBlitzQuizAssigned}
                onClick={checkBlitzQuizAnswers}
              >
                Check
              </Button>
              <Button
                variant="outline"
                className="whitespace-nowrap rounded-xl px-2 text-xs sm:text-sm"
                onClick={toggleBlitzQuizAnswerKey}
              >
                {showBlitzQuizAnswerKey ? "Hide Answer" : "Show Answer"}
              </Button>
              <Button variant="outline" className="col-span-2 rounded-xl" onClick={randomizeBlitzQuizRep}>
                Random Rep
              </Button>
            </div>
            <div className="rounded-xl border border-dashed bg-slate-50 p-3 text-sm leading-6 text-slate-600">
              {blitzQuizChecked ? (
                <div className="space-y-3">
                  <div className="font-bold text-slate-900">
                    Score: {blitzQuizCorrectCount}/{blitzQuizDefenderIds.length}
                  </div>
                  <div>
                    {showBlitzQuizAnswerKey
                      ? "Showing the correct answer key only. Hide it to return to the user's submitted answer and red mistake highlights."
                      : "Wrong defenders are highlighted in red. The user's submitted pathways stay on the board."}
                  </div>
                  {lastBlitzScoreSummary ? (
                    <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                      <span className="font-semibold">Points earned:</span> {lastBlitzScoreSummary.awarded}
                      <div>
                        <span className="font-semibold">Blitz total:</span> {lastBlitzScoreSummary.total}
                      </div>
                      {lastBlitzScoreSummary.blockedByReveal ? (
                        <div className="mt-2 font-semibold text-amber-800">No points awarded because answers were revealed first.</div>
                      ) : null}
                      {lastBlitzScoreSummary.alreadyScored ? (
                        <div className="mt-2 font-semibold text-amber-800">No points awarded because this rep was already scored.</div>
                      ) : null}
                    </div>
                  ) : null}
                  {blitzQuizIsCorrect ? (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-100 p-3 text-sm font-semibold text-emerald-700">
                      <CheckCircle2 className="h-5 w-5" /> Correct Blitz
                    </div>
                  ) : null}
                </div>
              ) : (
                <div>
                  Assigned {blitzQuizAssignedCount}/{blitzQuizDefenderIds.length}. Click defender circles or use the defender menu.
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <Button variant="outline" className="w-full rounded-xl" onClick={randomizePublicBlitzRep}>
              Random Rep
            </Button>
            <div className="rounded-xl border bg-slate-50 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Defense</div>
              <Select value={selectedBlitzFrontMode} onValueChange={(value: FrontMode) => loadBlitzFrontMode(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="4-4">4-4</SelectItem>
                  <SelectItem value="4-3">4-3</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border bg-slate-50 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Hash or MOF</div>
              <Select value={selectedBlitzBoardSpot} onValueChange={(value: BlitzBoardSpot) => loadBlitzStructuredSelection({ boardSpot: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BLITZ_BOARD_SPOT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border bg-slate-50 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Blitz family</div>
              <div className="grid gap-2">
                <Select value={savedFamilyPick} onValueChange={(value: BlitzCallFamilyId) => {
                  setSavedFamilyPick(value);
                  setSavedCallPick("");
                  setSavedFormationPick("");
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose blitz family" />
                  </SelectTrigger>
                  <SelectContent className="max-h-80 overflow-y-auto">
                    {visibleBlitzCallFamilyOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {savedFamilyPick ? (
                  <Select value={savedCallPick} onValueChange={(value: BlitzCallType) => {
                    setSavedCallPick(value);
                    setSavedFormationPick("");
                  }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose call" />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.entries(BLITZ_CALL_MATRIX[savedFamilyPick]) as [BlitzCallType, BlitzCallId][]).map(([callType, callId]) => (
                        <SelectItem key={callType} value={callType}>
                          {getBlitzCallLabel(callId)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                {savedFamilyPick && savedCallPick ? (
                  <Select
                    value={savedFormationOptions.some((option) => option.value === savedFormationPick) ? savedFormationPick : ""}
                    onValueChange={(value: BlitzBaseBoardId) => {
                      setSavedFormationPick(value);
                      loadBlitzStructuredSelection({ familyId: savedFamilyPick, callType: savedCallPick, baseBoardId: value });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose formation" />
                    </SelectTrigger>
                    <SelectContent className="max-h-80 overflow-y-auto">
                      {savedFormationOptions.length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-slate-600">No saved formations for this front and board spot.</div>
                      ) : null}
                      {(["2x2", "3x1"] as const).map((structure) => {
                        const options = savedFormationOptions
                          .filter((option) => BLITZ_BOARD_STRUCTURE[option.value] === structure)
                          .sort((a, b) => a.label.localeCompare(b.label));
                        return options.length ? (
                          <SelectGroup key={structure}>
                            <SelectLabel>{structure}</SelectLabel>
                            {options.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        ) : null;
                      })}
                    </SelectContent>
                  </Select>
                ) : null}
                {showSavedBoardStatus ? (
                  <div className="rounded-lg border bg-white p-2 text-xs leading-5 text-slate-600">
                    {selectedStructuredBlitzBoard ? `Loaded: ${selectedStructuredBlitzBoard.title}` : "No saved board yet for this family / type / formation."}
                  </div>
                ) : null}
              </div>
            </div>
            {isAdmin ? (
              <>
                <Button
                  variant={showBlitzAdminTools ? "default" : "outline"}
                  className="w-full rounded-xl"
                  onClick={() => setShowBlitzAdminTools((prev) => !prev)}
                >
                  {showBlitzAdminTools ? "Hide Admin Tools" : "Show Admin Tools"}
                </Button>
                {showBlitzAdminTools ? (
                  <>
                    <div className="rounded-xl border bg-slate-50 p-3">
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Board Title</div>
                      <Input value={blitzTitle} onChange={(e) => setBlitzTitle(e.target.value)} />
                    </div>
                    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <div>
                        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-800">Blitz Call Template</div>
                        <div className="text-xs leading-5 text-amber-950/80">
                          Apply the full call, then tweak individual defenders below if needed.
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Select value={selectedBlitzCallFamilyId} onValueChange={(value: BlitzCallFamilyId) => loadBlitzStructuredSelection({ familyId: value })}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-80 overflow-y-auto">
                            {visibleBlitzCallFamilyOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Select value={selectedBlitzCallType} onValueChange={(value: BlitzCallType) => loadBlitzStructuredSelection({ callType: value })}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.entries(BLITZ_CALL_MATRIX[selectedBlitzCallFamilyId]) as [BlitzCallType, BlitzCallId][]).map(([callType, callId]) => (
                              <SelectItem key={callType} value={callType}>
                                {getBlitzCallLabel(callId)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-white/70 p-2 text-xs leading-5 text-amber-950">
                        <div className="font-semibold">{selectedBlitzCallOption.family} • {BLITZ_CALL_TYPE_LABELS[selectedBlitzCallType]}</div>
                        <div>{selectedBlitzCallOption.detail}</div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Button className="rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400" onClick={applyBlitzCallTemplate}>
                          Apply Current
                        </Button>
                        <Button variant="outline" className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-amber-100" onClick={applyBlitzCallTemplateToAllBoards}>
                          Apply Call
                        </Button>
                        <Button variant="outline" className="rounded-xl border-amber-300 bg-white/70 text-amber-950 hover:bg-amber-100" onClick={applyEveryBlitzTemplateToAllBoards}>
                          Apply All
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-3 rounded-xl border border-red-100 bg-red-50/60 p-3">
                      <div>
                        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-red-700">Premade Pathway</div>
                        <div className="text-xs leading-5 text-red-900/80">
                          Stamp a structured assignment onto the board. These are the first gradeable pathway building blocks.
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Defender</div>
                          <Select value={selectedBlitzPathwayDefenderId} onValueChange={setSelectedBlitzPathwayDefenderId}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-80 overflow-y-auto">
                              {blitzPreview.defensePlayers.map((defender) => (
                                <SelectItem key={defender.id} value={defender.id}>
                                  {defender.id}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Pathway</div>
                          <Select value={selectedBlitzPathwayId} onValueChange={(value: BlitzPathwayId) => setSelectedBlitzPathwayId(value)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-80 overflow-y-auto">
                              {BLITZ_PATHWAY_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <Button className="w-full rounded-xl bg-red-600 text-white hover:bg-red-700" onClick={addBlitzPathway}>
                        Add Pathway
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button className="rounded-xl" onClick={saveBlitzBoard}>
                        Save Board
                      </Button>
                      <Button variant="outline" className="rounded-xl" onClick={resetBlitzSample}>
                        Reset Board
                      </Button>
                      <Button
                        variant="outline"
                        className="rounded-xl"
                        onClick={() => setBlitzRouteOverlays((prev) => prev.slice(0, -1))}
                        disabled={!blitzRouteOverlays.length}
                      >
                        Undo Line
                      </Button>
                      <Button
                        variant="outline"
                        className="rounded-xl border-red-200 text-red-700 hover:bg-red-50"
                        onClick={deleteBlitzBoard}
                        disabled={selectedBlitzBoardId === "working"}
                      >
                        Delete Board
                      </Button>
                    </div>
                  </>
                ) : null}
              </>
            ) : null}
            {isAdmin && blitzSaveNotice ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                {blitzSaveNotice}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
