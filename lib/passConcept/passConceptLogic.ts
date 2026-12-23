import {
  buildFoothillFormation,
  getHash,
  type PlayerDot,
  type Side,
} from "@/lib/formation/formationLogic";

export type PassConceptViewMode = "study" | "quiz";
export type PassConceptPlayerId = "X" | "H" | "Y" | "Z";
export type PassConceptBoardKind = "2x2" | "3x1";
export type PassConceptFamilyFilter = "2x2" | "3x1" | "all";
export type PassConceptQuizMode = "build" | "identify";

export type YardReferenceLine = {
  id: string;
  yards: number;
  label?: string;
};

export type RouteOverlay = {
  id: string;
  label: string;
  color: string;
  path: { x: number; y: number }[];
  labelX?: number;
  labelY?: number;
  strokeWidth?: number;
  dashed?: boolean;
  endCap?: "arrow" | "square" | "circle";
  // Path point indexes drawn as sharp cuts; every other corner is rounded.
  sharpCorners?: number[];
};

export const PASS_CONCEPT_ROUTE_OPTIONS = [
  "Hitch",
  "Corner",
  "Fade",
  "12 Yard Out",
  "5 Yard Out",
  "5 Yard In",
  "Shallow Cross",
  "Seam",
  "Dig",
  "Post",
  "Bender",
  "Wheel",
  "Matt Curl",
  "Flat",
  "Slant",
  "Quick Out",
  "Fadestop",
] as const;

export type TwoByTwoConcept = {
  id: string;
  name: string;
  outsideRoute: (typeof PASS_CONCEPT_ROUTE_OPTIONS)[number];
  insideRoute: (typeof PASS_CONCEPT_ROUTE_OPTIONS)[number];
  detail?: string;
};

export type ThreeByOneConcept = {
  id: string;
  name: string;
  routes: Partial<Record<PassConceptPlayerId, (typeof PASS_CONCEPT_ROUTE_OPTIONS)[number]>>;
  detail?: string;
};

export type PassConceptCard = {
  label: string;
  name: string;
  assignments: { player: PassConceptPlayerId; roleLabel: string; route: string }[];
  detail?: string;
};

export type PassConceptDefinition = {
  boardKind: PassConceptBoardKind;
  formation: string;
  title: string;
  conceptName: string;
  frontsideConceptName?: string;
  backsideConceptName?: string;
  routes: Partial<Record<PassConceptPlayerId, string>>;
  activePlayers: PassConceptPlayerId[];
  cards: PassConceptCard[];
};

export type PassConceptPreview = PassConceptDefinition & {
  formationPlayers: PlayerDot[];
  routesPreview: RouteOverlay[];
  yardLines: YardReferenceLine[];
  losY: number;
};

export type PassConceptIdentifyResult = {
  frontsideNameResult: boolean;
  backsideNameResult: boolean;
  nameResult: boolean;
  identifyScore: number;
  identifyQuestionCount: number;
};

export const TWO_BY_TWO_CONCEPTS: TwoByTwoConcept[] = [
  { id: "spartan", name: "Spartan", outsideRoute: "Hitch", insideRoute: "Corner" },
  { id: "wolf", name: "Wolf", outsideRoute: "Fade", insideRoute: "12 Yard Out" },
  { id: "quinn", name: "Quinn", outsideRoute: "Fade", insideRoute: "5 Yard Out" },
  { id: "vegas", name: "Vegas", outsideRoute: "Fade", insideRoute: "Seam" },
  { id: "dagger", name: "Dagger", outsideRoute: "Dig", insideRoute: "Seam" },
  { id: "falcon", name: "Falcon", outsideRoute: "Post", insideRoute: "Bender", detail: "Deep crosser for the inside route." },
  { id: "malone", name: "Malone", outsideRoute: "Post", insideRoute: "Wheel" },
  { id: "matt", name: "Matt", outsideRoute: "Matt Curl", insideRoute: "Flat", detail: "Curl: 8-yard stem, 45-degree post stem to 12, then back to the ball at 10." },
  { id: "matt-smoke", name: "Matt Smoke", outsideRoute: "Matt Curl", insideRoute: "Wheel" },
  { id: "dusty", name: "Dusty", outsideRoute: "Slant", insideRoute: "Slant", detail: "Double slant: 4 yards vertical, then 45-degree cut inside." },
  { id: "duncan", name: "Duncan", outsideRoute: "Slant", insideRoute: "Quick Out", detail: "Quick out is a speed cut rolled out by 5 yards max." },
  { id: "harry", name: "Harry", outsideRoute: "Hitch", insideRoute: "Hitch" },
  { id: "hector", name: "Hector", outsideRoute: "Hitch", insideRoute: "Seam" },
  { id: "must", name: "Must", outsideRoute: "Fadestop", insideRoute: "Seam", detail: "Fadestop pushes to 15 and comes back to 12." },
];

export const THREE_BY_ONE_CONCEPTS: ThreeByOneConcept[] = [
  {
    id: "h-wolf",
    name: "H Wolf",
    routes: { Z: "Fade", H: "12 Yard Out", Y: "Quick Out" },
    detail: "Tagged H gets the 12-yard out. #3 runs the quick out.",
  },
  {
    id: "z-wolf",
    name: "Y Wolf",
    routes: { Z: "Fade", H: "5 Yard Out", Y: "12 Yard Out" },
    detail: "Tagged Y gets the 12-yard out. H runs the 5-yard out.",
  },
  {
    id: "h-grizz",
    name: "H Grizz",
    routes: { Z: "Post", H: "Dig", Y: "5 Yard In" },
    detail: "Tagged H gets the dig. #3 works the 5-yard in.",
  },
  {
    id: "z-grizz",
    name: "Y Grizz",
    routes: { Z: "Post", H: "5 Yard In", Y: "Dig" },
    detail: "Tagged Y gets the dig. H works the 5-yard in.",
  },
  {
    id: "vegas-z",
    name: "Vegas",
    routes: { Z: "Fade", H: "Seam", Y: "Bender" },
    detail: "Trips version from the deck: outside fade, middle seam, tagged Z on the bender.",
  },
  {
    id: "dagger-z",
    name: "Dagger",
    routes: { Z: "Dig", H: "Seam", Y: "Bender" },
    detail: "Trips Dagger from the deck: X dig, middle seam, tagged Z on the bender.",
  },
  {
    id: "td-special",
    name: "TD Special",
    routes: { Z: "Slant", H: "Slant", Y: "Quick Out" },
    detail: "Both outside eligibles work slant stems while #3 speed-cuts out.",
  },
  {
    id: "scrape",
    name: "Scrape",
    routes: { Z: "5 Yard In", H: "Seam", Y: "Bender" },
    detail: "Outside settles on the 5-yard in with seam plus bender stacked inside.",
  },
];

export const DEFAULT_ROUTE_TEMPLATES: Record<(typeof PASS_CONCEPT_ROUTE_OPTIONS)[number], { lateral: number; depth: number }[]> = {
  Hitch: [
    { lateral: 0, depth: 7 },
    { lateral: -2.1, depth: 5.8 },
  ],
  Corner: [
    { lateral: 0, depth: 10 },
    { lateral: 4.8, depth: 13.4 },
    { lateral: 10.2, depth: 18.6 },
  ],
  Fade: [
    { lateral: 0.15, depth: 20 },
  ],
  "12 Yard Out": [
    { lateral: 0.1, depth: 12 },
    { lateral: 18.2, depth: 12 },
  ],
  "5 Yard Out": [
    { lateral: 0.1, depth: 5.2 },
    { lateral: 18.2, depth: 5.2 },
  ],
  "5 Yard In": [
    { lateral: 0.1, depth: 5.2 },
    { lateral: -12.8, depth: 5.2 },
  ],
  "Shallow Cross": [
    { lateral: -3.2, depth: 4.6 },
    { lateral: -9.4, depth: 5.15 },
    { lateral: -18.6, depth: 5.15 },
  ],
  Seam: [
    { lateral: 0.15, depth: 20 },
  ],
  Dig: [
    { lateral: 0, depth: 15 },
    { lateral: -12.2, depth: 15 },
  ],
  Post: [
    { lateral: 0.2, depth: 12 },
    { lateral: -2.6, depth: 17.8 },
    { lateral: -5.4, depth: 23.5 },
  ],
  Bender: [
    { lateral: 0, depth: 9.5 },
    { lateral: -2.2, depth: 12.4 },
    { lateral: -6.8, depth: 15.1 },
    { lateral: -11.8, depth: 16.6 },
    { lateral: -15.2, depth: 17.2 },
  ],
  Wheel: [
    { lateral: 2.1, depth: 4.1 },
    { lateral: 11.2, depth: 5.2 },
    { lateral: 13.3, depth: 7.4 },
    { lateral: 13.8, depth: 20 },
  ],
  "Matt Curl": [
    { lateral: 0.2, depth: 7.7 },
    { lateral: -4.2, depth: 12.9 },
    { lateral: -5.6, depth: 10.8 },
  ],
  Flat: [
    { lateral: 2.0, depth: 4.1 },
    { lateral: 6.6, depth: 5.1 },
    { lateral: 17.2, depth: 5.1 },
  ],
  Slant: [
    { lateral: 0, depth: 4.2 },
    { lateral: -7.4, depth: 10.6 },
  ],
  "Quick Out": [
    { lateral: 0, depth: 3 },
    { lateral: 2.3, depth: 4.6 },
    { lateral: 6.8, depth: 5.15 },
    { lateral: 12.0, depth: 5.15 },
    { lateral: 16.0, depth: 5.15 },
  ],
  Fadestop: [
    { lateral: 2.2, depth: 4.6 },
    { lateral: 2.4, depth: 15.2 },
    // 45 degree comeback toward the sideline: 3 yards back = 4.3 field units across on the 19:9 board.
    { lateral: 6.7, depth: 12.2 },
  ],
};

// Which corners of each route are hard cuts (drawn as sharp angles). Every other corner is drawn
// rounded. Numbers are path point indexes: 0 is the receiver's start and 1 is the first template point.
export const ROUTE_SHARP_CORNERS: Partial<Record<(typeof PASS_CONCEPT_ROUTE_OPTIONS)[number], number[]>> = {
  Hitch: [1],
  Corner: [1],
  "12 Yard Out": [1],
  "5 Yard Out": [1],
  "5 Yard In": [1],
  Dig: [1],
  Post: [1],
  "Matt Curl": [1, 2],
  Slant: [1],
  Fadestop: [2],
};

// Trips (3x1) boards show three routes side by side, so each gets a clearly different color.
const THREE_BY_ONE_ROUTE_COLORS: Partial<Record<PassConceptPlayerId, string>> = {
  Z: "#facc15",
  H: "#f97316",
  Y: "#38bdf8",
};

// 2x2 boards show four routes, so each receiver gets its own clearly different color.
const TWO_BY_TWO_ROUTE_COLORS: Record<PassConceptPlayerId, string> = {
  X: "#facc15",
  H: "#f97316",
  Z: "#38bdf8",
  Y: "#f8fafc",
};

export function getRouteSharpCorners(routeName: string) {
  return ROUTE_SHARP_CORNERS[routeName as keyof typeof ROUTE_SHARP_CORNERS];
}

export function buildRoutePath(
  player: PlayerDot,
  routeName: string,
  previewLosY: number,
  yardsToPct: number,
  side: Side,
  // 2x2 boards have a crosser from each side, so deep crossers finish near the middle instead of the far hash.
  crossersToMiddle = false,
) {
  const start = { x: player.x, y: player.y - 2.2 };
  const outsideDir = side === "right" ? 1 : -1;
  const atDepth = (yards: number) => previewLosY + yards * yardsToPct;
  const defaultTemplate = DEFAULT_ROUTE_TEMPLATES[routeName as keyof typeof DEFAULT_ROUTE_TEMPLATES];
  const template = defaultTemplate ?? [{ lateral: 0, depth: 10 }];

  const path = [
    start,
    ...template.map((point) => ({
      x: start.x + point.lateral * outsideDir,
      y: atDepth(point.depth),
    })),
  ];
  const last = path[path.length - 1];
  if (routeName === "Slant") {
    // A slant works across to almost the middle of the field (never shorter than its normal length).
    const middleX = 50 + outsideDir * ROUTE_MIDDLE_STOP;
    const lateral = Math.max(Math.abs(last.x - start.x), Math.abs(middleX - start.x));
    last.x = start.x - outsideDir * lateral;
    // Every slant keeps the same angle, so a wider receiver finishes deeper: two slants on one side run
    // parallel, with the outside slant above the inside one instead of ending on top of it.
    const breakDepth = template[0]?.depth ?? 4.2;
    last.y = atDepth(breakDepth + Math.max(ROUTE_SLANT_MIN_RISE_YARDS, lateral * ROUTE_SLANT_YARDS_PER_UNIT));
  } else if (ROUTE_BREAK_TARGETS[routeName]) {
    // Every other breaking route works to a field landmark, and is never made shorter than its template.
    const routeTarget = ROUTE_BREAK_TARGETS[routeName];
    const { stretch, climbYardsPerUnit = 0 } = routeTarget;
    const target = crossersToMiddle && routeTarget.target === "farHash" ? "middle" : routeTarget.target;
    const targetX = target === "middle"
      ? 50 + outsideDir * ROUTE_MIDDLE_STOP
      : target === "nearHash"
        ? getHash(side)
        : target === "farHash"
          ? getHash(side === "right" ? "left" : "right")
          : side === "right" ? ROUTE_SIDELINE_MAX_X : ROUTE_SIDELINE_MIN_X;
    if (stretch === "lastPoint") {
      // Flat breaks (dig, in, out, flat): slide the end of the break across.
      if (Math.abs(targetX - start.x) > Math.abs(last.x - start.x)) last.x = targetX;
    } else {
      // Curved or angled breaks: widen the whole route (or just the break, after the stem) so it ends
      // at the landmark while keeping its shape.
      const anchor = stretch === "fromBreak" ? path[1] : start;
      const factor = Math.max(1, Math.abs(targetX - anchor.x) / (Math.abs(last.x - anchor.x) || 1));
      const firstIndex = stretch === "fromBreak" ? 2 : 1;
      path.forEach((point, index) => {
        if (index < firstIndex) return;
        const stretchedX = anchor.x + (point.x - anchor.x) * factor;
        // Deep crossers keep gaining depth as they carry across (capped so they stay on the board).
        const extraYards = Math.abs(stretchedX - point.x) * climbYardsPerUnit;
        point.x = stretchedX;
        point.y = Math.min(atDepth(ROUTE_MAX_DEPTH_YARDS), point.y + extraYards * yardsToPct);
      });
    }
  }
  if (routeName === "Wheel") {
    // Fake flat, then turn up: the flat stem carries out until the go finishes just outside the numbers.
    const endX = side === "right" ? ROUTE_WHEEL_END_X.right : ROUTE_WHEEL_END_X.left;
    const extra = (endX - last.x) * outsideDir;
    if (extra > 0) {
      path.forEach((point, index) => {
        if (index >= 2) point.x += outsideDir * extra;
      });
    }
  }
  if (routeName === "Matt Curl") {
    // The post stem works inside to just outside the near hash before curling back to the QB.
    const postTop = path[2];
    const stopX = getHash(side) + outsideDir * ROUTE_MATT_CURL_HASH_GAP;
    const extra = (postTop.x - stopX) * outsideDir;
    if (extra > 0) {
      path.forEach((point, index) => {
        if (index >= 2) point.x -= outsideDir * extra;
      });
    }
  }
  if (routeName === "Fadestop") {
    // A wide receiver near the sideline would have his 45 degree comeback squashed against it, so the
    // whole stem slides inside far enough for the full comeback to fit.
    const overflow = side === "right" ? last.x - ROUTE_SIDELINE_MAX_X : ROUTE_SIDELINE_MIN_X - last.x;
    if (overflow > 0) {
      path.forEach((point, index) => {
        if (index > 0) point.x -= outsideDir * overflow;
      });
    }
  }
  // Keep every route inside the sidelines.
  return path.map((point) => ({ ...point, x: Math.min(ROUTE_SIDELINE_MAX_X, Math.max(ROUTE_SIDELINE_MIN_X, point.x)) }));
}

// Field landmarks routes break to (field x, 0-100): out-breakers finish near the sideline, slants stop
// just short of the middle of the field.
const ROUTE_SIDELINE_MIN_X = 5;
const ROUTE_SIDELINE_MAX_X = 95;
const ROUTE_MIDDLE_STOP = 4;
// The wheel's go finishes slightly outside the numbers (numbers sit at field x 12 / 88).
const ROUTE_WHEEL_END_X = { left: 8, right: 92 } as const;
// The Matt Curl's post stem stops this many field units outside the near hash.
const ROUTE_MATT_CURL_HASH_GAP = 2;
// Slant angle: yards gained upfield per field unit across, with a minimum rise for short slants.
const ROUTE_SLANT_YARDS_PER_UNIT = 0.22;
const ROUTE_SLANT_MIN_RISE_YARDS = 4.5;
// Where each breaking route finishes, and how it stretches to get there:
// lastPoint = slide the end of a flat break; fromStart = widen the whole route; fromBreak = widen only
// the break after a vertical stem. Hitch, Fade, Seam and Fadestop keep their templates;
// Wheel and Matt Curl get their own stretches in buildRoutePath.
// climbYardsPerUnit: extra depth per field unit of added width (deep crossers keep climbing).
const ROUTE_MAX_DEPTH_YARDS = 24;
const ROUTE_BREAK_TARGETS: Record<string, { target: "middle" | "nearHash" | "farHash" | "sideline"; stretch: "lastPoint" | "fromStart" | "fromBreak"; climbYardsPerUnit?: number }> = {
  Dig: { target: "middle", stretch: "lastPoint" },
  "5 Yard In": { target: "middle", stretch: "lastPoint" },
  // A post aims at the hash marks on its own side, at the top of the board.
  Post: { target: "nearHash", stretch: "fromBreak" },
  Bender: { target: "farHash", stretch: "fromStart", climbYardsPerUnit: 0.22 },
  "Shallow Cross": { target: "farHash", stretch: "fromStart" },
  "Quick Out": { target: "sideline", stretch: "lastPoint" },
  "5 Yard Out": { target: "sideline", stretch: "lastPoint" },
  "12 Yard Out": { target: "sideline", stretch: "lastPoint" },
  Flat: { target: "sideline", stretch: "lastPoint" },
  Corner: { target: "sideline", stretch: "fromBreak" },
};

export function buildTwoByTwoPassConceptPreview(
  frontsideConcept: TwoByTwoConcept,
  backsideConcept: TwoByTwoConcept,
): PassConceptPreview {
  const previewLosY = 28;
  const yardsToPct = 3;
  const formation = buildFoothillFormation("Quad King Left", false);
  const receiverDepths: Record<string, number> = {
    X: previewLosY,
    Y: previewLosY,
    H: previewLosY - 7,
    Z: previewLosY - 7,
  };
  const previewPlayers = formation.players
    .filter((player) => ["X", "H", "Y", "Z"].includes(player.id))
    .map((player) => ({
      ...player,
      y: receiverDepths[player.id] ?? player.y,
    }));
  const byId = Object.fromEntries(previewPlayers.map((player) => [player.id, player])) as Record<string, PlayerDot>;
  const routesByPlayer: Record<PassConceptPlayerId, string> = {
    X: frontsideConcept.outsideRoute,
    H: frontsideConcept.insideRoute,
    Z: backsideConcept.outsideRoute,
    Y: backsideConcept.insideRoute,
  };
  const xConceptName = `X ${frontsideConcept.name}`;
  const zConceptName = `Z ${backsideConcept.name}`;

  const routes: RouteOverlay[] = [
    {
      id: `${frontsideConcept.id}-x-${routesByPlayer.X.toLowerCase().replace(/\s+/g, "-")}`,
      label: routesByPlayer.X,
      color: TWO_BY_TWO_ROUTE_COLORS.X,
      path: buildRoutePath(byId.X, routesByPlayer.X, previewLosY, yardsToPct, "right", true),
      sharpCorners: getRouteSharpCorners(routesByPlayer.X),
      labelX: byId.X.x,
      labelY: byId.X.y - 8.5,
    },
    {
      id: `${frontsideConcept.id}-h-${routesByPlayer.H.toLowerCase().replace(/\s+/g, "-")}`,
      label: routesByPlayer.H,
      color: TWO_BY_TWO_ROUTE_COLORS.H,
      path: buildRoutePath(byId.H, routesByPlayer.H, previewLosY, yardsToPct, "right", true),
      sharpCorners: getRouteSharpCorners(routesByPlayer.H),
      labelX: byId.H.x,
      labelY: byId.H.y - 8.5,
    },
    {
      id: `${backsideConcept.id}-y-${routesByPlayer.Y.toLowerCase().replace(/\s+/g, "-")}`,
      label: routesByPlayer.Y,
      color: TWO_BY_TWO_ROUTE_COLORS.Y,
      path: buildRoutePath(byId.Y, routesByPlayer.Y, previewLosY, yardsToPct, "left", true),
      sharpCorners: getRouteSharpCorners(routesByPlayer.Y),
      labelX: byId.Y.x,
      labelY: byId.Y.y - 8.5,
    },
    {
      id: `${backsideConcept.id}-z-${routesByPlayer.Z.toLowerCase().replace(/\s+/g, "-")}`,
      label: routesByPlayer.Z,
      color: TWO_BY_TWO_ROUTE_COLORS.Z,
      path: buildRoutePath(byId.Z, routesByPlayer.Z, previewLosY, yardsToPct, "left", true),
      sharpCorners: getRouteSharpCorners(routesByPlayer.Z),
      labelX: byId.Z.x,
      labelY: byId.Z.y - 8.5,
    },
  ];

  const yardLines: YardReferenceLine[] = [
    { id: "yard-0", yards: 0 },
    { id: "yard-5", yards: 5 },
    { id: "yard-10", yards: 10, label: "10" },
    { id: "yard-15", yards: 15 },
    { id: "yard-20", yards: 20, label: "20" },
  ];

  return {
    boardKind: "2x2",
    formation: formation.name,
    title: `${xConceptName} / ${zConceptName}`,
    conceptName: `${xConceptName} / ${zConceptName}`,
    frontsideConceptName: frontsideConcept.name,
    backsideConceptName: backsideConcept.name,
    routes: routesByPlayer,
    activePlayers: ["X", "H", "Y", "Z"],
    cards: [
      {
        label: "X Concept",
        name: xConceptName,
        assignments: [
          { player: "X", roleLabel: "#1", route: routesByPlayer.X },
          { player: "H", roleLabel: "#2", route: routesByPlayer.H },
        ],
        detail: frontsideConcept.detail,
      },
      {
        label: "Z Concept",
        name: zConceptName,
        assignments: [
          { player: "Z", roleLabel: "#1", route: routesByPlayer.Z },
          { player: "Y", roleLabel: "#2", route: routesByPlayer.Y },
        ],
        detail: backsideConcept.detail,
      },
    ],
    formationPlayers: previewPlayers,
    routesPreview: routes,
    yardLines,
    losY: previewLosY,
  };
}

export function buildThreeByOnePassConceptPreview(
  concept: ThreeByOneConcept,
): PassConceptPreview {
  const previewLosY = 28;
  const yardsToPct = 3;
  const previewPlayers: PlayerDot[] = [
    { id: "Y", x: 58, y: previewLosY },
    { id: "H", x: 72, y: previewLosY - 7 },
    { id: "Z", x: 86, y: previewLosY - 7 },
  ];
  const byId = Object.fromEntries(previewPlayers.map((player) => [player.id, player])) as Record<string, PlayerDot>;
  const activePlayers = (["Z", "H", "Y"] as PassConceptPlayerId[]).filter((playerId) => Boolean(concept.routes[playerId]));
  const routes: RouteOverlay[] = activePlayers.map((playerId) => ({
    id: `${concept.id}-${playerId.toLowerCase()}-${String(concept.routes[playerId]).toLowerCase().replace(/\s+/g, "-")}`,
    label: String(concept.routes[playerId]),
    color:
      THREE_BY_ONE_ROUTE_COLORS[playerId] ?? "#f6d36b",
    path: buildRoutePath(byId[playerId], String(concept.routes[playerId]), previewLosY, yardsToPct, "right"),
    sharpCorners: getRouteSharpCorners(String(concept.routes[playerId])),
    labelX: byId[playerId].x,
    labelY: byId[playerId].y - 8.5,
  }));
  const yardLines: YardReferenceLine[] = [
    { id: "yard-0", yards: 0 },
    { id: "yard-5", yards: 5 },
    { id: "yard-10", yards: 10, label: "10" },
    { id: "yard-15", yards: 15 },
    { id: "yard-20", yards: 20, label: "20" },
  ];

  return {
    boardKind: "3x1",
    formation: "Trips",
    title: concept.name,
    conceptName: concept.name,
    frontsideConceptName: concept.name,
    routes: concept.routes,
    activePlayers,
    cards: [
      {
        label: "Trips Side",
        name: concept.name,
        assignments: [
          ...(concept.routes.Z ? [{ player: "Z" as PassConceptPlayerId, roleLabel: "#1", route: concept.routes.Z }] : []),
          ...(concept.routes.H ? [{ player: "H" as PassConceptPlayerId, roleLabel: "#2", route: concept.routes.H }] : []),
          ...(concept.routes.Y ? [{ player: "Y" as PassConceptPlayerId, roleLabel: "#3", route: concept.routes.Y }] : []),
        ],
        detail: concept.detail,
      },
    ],
    formationPlayers: previewPlayers,
    routesPreview: routes,
    yardLines,
    losY: previewLosY,
  };
}

export function buildPassConceptQuizRoutePreview(
  passConceptViewMode: PassConceptViewMode,
  passConceptQuizMode: PassConceptQuizMode,
  showPassConceptAnswers: boolean,
  passConceptPreview: PassConceptPreview,
  passConceptAnswers: Record<PassConceptPlayerId, string>,
) {
  if (passConceptViewMode !== "quiz") return [];
  if (passConceptQuizMode === "identify") return passConceptPreview.routesPreview;
  if (showPassConceptAnswers) return passConceptPreview.routesPreview;

  return passConceptPreview.activePlayers.flatMap((playerId) => {
    const selectedRoute = passConceptAnswers[playerId];
    const player = passConceptPreview.formationPlayers.find((entry) => entry.id === playerId);
    if (!selectedRoute || !player) return [];

    const side: Side =
      passConceptPreview.boardKind === "2x2"
        ? (playerId === "X" || playerId === "H" ? "right" : "left")
        : "right";

    return [{
      id: `quiz-preview-${playerId}-${selectedRoute.toLowerCase().replace(/\s+/g, "-")}`,
      label: selectedRoute,
      color:
        passConceptPreview.boardKind === "3x1" ? THREE_BY_ONE_ROUTE_COLORS[playerId] ?? "#f6d36b"
        : TWO_BY_TWO_ROUTE_COLORS[playerId],
      path: buildRoutePath(player, selectedRoute, passConceptPreview.losY, 3, side, passConceptPreview.boardKind === "2x2"),
      sharpCorners: getRouteSharpCorners(selectedRoute),
      labelX: player.x,
      labelY: player.y - 8.5,
    }];
  });
}

export function getPassConceptRouteResult(
  passConceptDefinition: PassConceptDefinition,
  passConceptAnswers: Record<PassConceptPlayerId, string>,
) {
  return Object.fromEntries(
    (["X", "H", "Y", "Z"] as PassConceptPlayerId[]).map((playerId) => [
      playerId,
      !passConceptDefinition.activePlayers.includes(playerId)
        ? true
        : passConceptAnswers[playerId].trim().toLowerCase() === (passConceptDefinition.routes[playerId] ?? "").toLowerCase(),
    ]),
  ) as Record<PassConceptPlayerId, boolean>;
}

export function getPassConceptScore(
  passConceptDefinition: PassConceptDefinition,
  passConceptResult: Record<PassConceptPlayerId, boolean>,
) {
  return passConceptDefinition.activePlayers.filter((playerId) => passConceptResult[playerId]).length;
}

export function getAvailablePassConceptNames(effectivePassConceptBoardKind: PassConceptBoardKind) {
  return effectivePassConceptBoardKind === "2x2"
    ? TWO_BY_TWO_CONCEPTS.map((concept) => concept.name)
    : THREE_BY_ONE_CONCEPTS.map((concept) => concept.name);
}

export function getPassConceptIdentifyResult(
  passConceptDefinition: PassConceptDefinition,
  passConceptNameAnswer: string,
  passConceptFrontsideNameAnswer: string,
  passConceptBacksideNameAnswer: string,
): PassConceptIdentifyResult {
  const frontsideNameResult =
    passConceptDefinition.boardKind === "2x2"
      ? passConceptFrontsideNameAnswer.trim().toLowerCase() === (passConceptDefinition.frontsideConceptName ?? "").toLowerCase()
      : true;
  const backsideNameResult =
    passConceptDefinition.boardKind === "2x2"
      ? passConceptBacksideNameAnswer.trim().toLowerCase() === (passConceptDefinition.backsideConceptName ?? "").toLowerCase()
      : true;
  const nameResult =
    passConceptDefinition.boardKind === "2x2"
      ? frontsideNameResult && backsideNameResult
      : passConceptNameAnswer.trim().toLowerCase() === passConceptDefinition.conceptName.toLowerCase();
  const identifyScore =
    passConceptDefinition.boardKind === "2x2"
      ? Number(frontsideNameResult) + Number(backsideNameResult)
      : Number(nameResult);
  const identifyQuestionCount = passConceptDefinition.boardKind === "2x2" ? 2 : 1;

  return {
    frontsideNameResult,
    backsideNameResult,
    nameResult,
    identifyScore,
    identifyQuestionCount,
  };
}
