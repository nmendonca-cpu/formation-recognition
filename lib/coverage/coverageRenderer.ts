import type { CoverageFrame, CoverageNote, CoveragePoint, CoverageRep } from "@/lib/coverage/coverageLogic";

// Turns a simulated coverage rep into what the board draws at time t.

function frameIndexAt(rep: CoverageRep, t: number) {
  const { frames } = rep;
  if (t <= 0) return 0;
  if (t >= rep.duration) return frames.length - 1;
  let lo = 0;
  let hi = frames.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= t) lo = mid;
    else hi = mid;
  }
  return lo;
}

const lerp = (a: CoveragePoint, b: CoveragePoint, f: number) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });

export function sampleCoverageFrame(rep: CoverageRep, t: number): Omit<CoverageFrame, "t"> {
  const i = frameIndexAt(rep, t);
  const a = rep.frames[i];
  const b = rep.frames[Math.min(rep.frames.length - 1, i + 1)];
  const span = b.t - a.t || 1;
  const f = Math.min(1, Math.max(0, (t - a.t) / span));
  const mix = (from: Record<string, CoveragePoint>, to: Record<string, CoveragePoint>) =>
    Object.fromEntries(Object.keys(from).map((id) => [id, lerp(from[id], to[id] ?? from[id], f)]));
  return { offense: mix(a.offense, b.offense), defense: mix(a.defense, b.defense) };
}

// The path a player has traveled up to time t (every few frames, plus the exact current spot).
export function coverageTrail(rep: CoverageRep, id: string, side: "offense" | "defense", t: number, stride = 3): CoveragePoint[] {
  const end = frameIndexAt(rep, t);
  const points: CoveragePoint[] = [];
  for (let i = 0; i <= end; i += stride) points.push(rep.frames[i][side][id]);
  const now = sampleCoverageFrame(rep, t)[side][id];
  if (now) points.push(now);
  return points;
}

// The latest note for each defender at time t (newest first).
export function activeCoverageNotes(rep: CoverageRep, t: number): CoverageNote[] {
  const latest = new Map<string, CoverageNote>();
  rep.notes.forEach((note) => {
    if (note.t <= t) latest.set(note.id, note);
  });
  return [...latest.values()].sort((a, b) => b.t - a.t);
}

// Offense coordinates (y downfield from the LOS) to board percentages (offense at the bottom).
export const toBoardPoint = (point: CoveragePoint) => ({ x: point.x, y: 100 - point.y });
