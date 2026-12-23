"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pause, Play, RotateCcw, Shuffle } from "lucide-react";
import {
  COVERAGES,
  buildCoverageRep,
  getConceptPreview,
  getRandomCoverageSelection,
  type CoverageConceptSelection,
  type CoverageId,
} from "@/lib/coverage/coverageLogic";
import { activeCoverageNotes, coverageTrail, sampleCoverageFrame, toBoardPoint } from "@/lib/coverage/coverageRenderer";
import { THREE_BY_ONE_CONCEPTS, TWO_BY_TWO_CONCEPTS, type PassConceptBoardKind } from "@/lib/passConcept/passConceptLogic";

const DEFENSE_TRAIL_COLOR = "#fecaca";
const SPEEDS = [0.5, 1] as const;

export function CoverageBoard({ TrainingFieldComponent: TrainingField }: { TrainingFieldComponent: React.ComponentType<any> }) {
  const [selection, setSelection] = useState<CoverageConceptSelection>({ boardKind: "2x2", frontsideId: "spartan", backsideId: "dagger" });
  const [coverageId, setCoverageId] = useState<CoverageId>("match");
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showRoles, setShowRoles] = useState(true);

  const rep = useMemo(() => buildCoverageRep(selection, coverageId), [selection, coverageId]);
  const preview = useMemo(() => getConceptPreview(selection), [selection]);

  useEffect(() => {
    setT(0);
    setPlaying(false);
  }, [rep]);

  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) {
      lastTick.current = null;
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      const last = lastTick.current ?? now;
      lastTick.current = now;
      setT((prev) => {
        const next = Math.min(rep.duration, prev + ((now - last) / 1000) * speed);
        if (next >= rep.duration) setPlaying(false);
        return next;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, rep, speed]);

  const sample = sampleCoverageFrame(rep, t);
  // Center and a shotgun QB for perspective; they don't move.
  const offensePlayers = [
    { id: "C", x: 50, y: rep.losY },
    { id: "QB", x: 50, y: rep.losY - 5 * 3 },
    ...rep.receivers.map((receiver) => ({ id: receiver.id, ...sample.offense[receiver.id] })),
  ];
  const defensePlayers = rep.defenders.map((def) => ({ id: def.id, ...toBoardPoint(sample.defense[def.id]) }));
  const defenseNotes = showRoles
    ? Object.fromEntries(rep.defenders.map((def) => [def.id, { lines: [def.role.label] }]))
    : undefined;
  const notes = activeCoverageNotes(rep, t);
  const started = t > 0;
  const finished = t >= rep.duration;

  const toSvg = (points: { x: number; y: number }[]) => points.map((point) => toBoardPoint(point)).map((p) => `${p.x},${p.y}`).join(" ");

  const setBoardKind = (kind: PassConceptBoardKind) => {
    setSelection(kind === "2x2" ? { boardKind: "2x2", frontsideId: "spartan", backsideId: "dagger" } : { boardKind: "3x1", conceptId: THREE_BY_ONE_CONCEPTS[0].id });
  };

  const randomRep = () => {
    setSelection(getRandomCoverageSelection(selection.boardKind));
    setCoverageId(COVERAGES[Math.floor(Math.random() * COVERAGES.length)].id);
  };

  const conceptSelect = (value: string, onChange: (value: string) => void, items: { id: string; name: string }[], label: string, prefix = "") => (
    <div className="rounded-xl border bg-slate-50 p-2.5">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="h-auto min-h-8 border-0 bg-transparent px-0 py-0.5 text-base font-semibold text-slate-900 shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-80 overflow-y-auto">
          {items.map((item) => (
            <SelectItem key={item.id} value={item.id}>
              {prefix}{item.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Concept Family</span>
          <Select value={selection.boardKind} onValueChange={(value: PassConceptBoardKind) => setBoardKind(value)}>
            <SelectTrigger aria-label="Concept Family" className="min-w-[90px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2x2">2x2</SelectItem>
              <SelectItem value="3x1">3x1</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Coverage</span>
          <Select value={coverageId} onValueChange={(value: CoverageId) => setCoverageId(value)}>
            <SelectTrigger aria-label="Coverage" className="min-w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-80 overflow-y-auto">
              {COVERAGES.map((coverage) => (
                <SelectItem key={coverage.id} value={coverage.id}>
                  {coverage.name} ({coverage.front} {coverage.family})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" className="self-center whitespace-nowrap rounded-xl !px-2.5 !py-1.5 text-xs" onClick={randomRep}>
          <Shuffle className="mr-1.5 h-3.5 w-3.5" />
          Random Rep
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3 rounded-2xl border bg-white p-4">
          <div>
            <div className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Coverage vs Concept</div>
            <div className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">{rep.title}</div>
          </div>
          <div className="relative">
            <TrainingField
              offensePlayers={offensePlayers}
              defensePlayers={defensePlayers}
              // Pre-snap the concept is drawn in full; once the ball is snapped only faint guides stay.
              routeOverlays={started ? [] : preview.routesPreview}
              yardReferenceLines={preview.yardLines}
              yardReferenceScale={3}
              subtleHashMarks
              losReferenceY={rep.losY}
              flipOffense
              letterSkillPlayers
              smallDefenseLetters
              playbook={{ yardUnits: { offense: 3, defense: 3 }, offenseSize: "large", showYardNumbers: false, defenseNotes }}
            />
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {showRoutes && started
                ? preview.routesPreview.map((route) => (
                    <polyline
                      key={`plan-${route.id}`}
                      points={toSvg(route.path)}
                      fill="none"
                      stroke={route.color}
                      strokeOpacity={0.2}
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))
                : null}
              {started
                ? rep.receivers.map((receiver) => (
                    <polyline
                      key={`trail-${receiver.id}`}
                      points={toSvg(coverageTrail(rep, receiver.id, "offense", t))}
                      fill="none"
                      stroke={receiver.color}
                      strokeOpacity={0.9}
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))
                : null}
              {started
                ? rep.defenders.map((def) => (
                    <polyline
                      key={`trail-${def.id}`}
                      points={toSvg(coverageTrail(rep, def.id, "defense", t))}
                      fill="none"
                      stroke={DEFENSE_TRAIL_COLOR}
                      strokeOpacity={0.75}
                      strokeWidth={2.5}
                      strokeDasharray="4 3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))
                : null}
            </svg>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="rounded-xl"
              onClick={() => {
                if (finished) setT(0);
                setPlaying((prev) => !prev);
              }}
            >
              {playing ? <Pause className="mr-1.5 h-4 w-4" /> : <Play className="mr-1.5 h-4 w-4" />}
              {playing ? "Pause" : finished ? "Replay" : started ? "Resume" : "Snap"}
            </Button>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                setPlaying(false);
                setT(0);
              }}
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Pre-Snap
            </Button>
            <input
              type="range"
              aria-label="Timeline"
              className="min-w-[160px] flex-1 accent-slate-800"
              min={0}
              max={rep.duration}
              step={0.01}
              value={t}
              onChange={(event) => {
                setPlaying(false);
                setT(Number(event.target.value));
              }}
            />
            <span className="w-12 text-right text-xs font-semibold tabular-nums text-slate-500">{t.toFixed(1)}s</span>
            <div className="flex overflow-hidden rounded-xl border">
              {SPEEDS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`px-2.5 py-1.5 text-xs font-semibold ${speed === value ? "bg-slate-800 text-white" : "bg-white text-slate-600"}`}
                  onClick={() => setSpeed(value)}
                >
                  {value}x
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-600">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={showRoutes} onChange={(event) => setShowRoutes(event.target.checked)} />
              Faint routes during the play
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={showRoles} onChange={(event) => setShowRoles(event.target.checked)} />
              Show defender roles
            </label>
          </div>
        </div>
        <div className="space-y-3 rounded-2xl border bg-white p-4 text-sm text-slate-600">
          {selection.boardKind === "2x2" ? (
            <>
              {conceptSelect(selection.frontsideId, (value) => setSelection({ ...selection, frontsideId: value }), TWO_BY_TWO_CONCEPTS, "X Concept (strong)", "X ")}
              {conceptSelect(selection.backsideId, (value) => setSelection({ ...selection, backsideId: value }), TWO_BY_TWO_CONCEPTS, "Z Concept", "Z ")}
            </>
          ) : (
            conceptSelect(selection.conceptId, (value) => setSelection({ ...selection, conceptId: value }), THREE_BY_ONE_CONCEPTS, "Trips Concept (strong)")
          )}
          <div className="rounded-xl border bg-slate-50 p-2.5 text-xs text-slate-700">
            {rep.receivers.map((receiver) => (
              <div key={receiver.id}>
                <span className="font-semibold" style={{ color: receiver.color === "#f8fafc" ? undefined : receiver.color }}>{receiver.id} #{receiver.number}:</span> {receiver.route}
              </div>
            ))}
          </div>
          <div className="rounded-xl border bg-slate-50 p-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rep.coverage.front} {rep.coverage.family}</div>
            <div className="text-base font-semibold text-slate-900">{rep.coverage.name}</div>
            <div className="mt-1 text-xs text-slate-500">{rep.coverage.detail}</div>
            <div className="mt-2 space-y-0.5 text-xs text-slate-700">
              {rep.defenders.map((def) => (
                <div key={def.id}>
                  <span className="font-semibold">{def.id}:</span> {def.role.label}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border bg-slate-50 p-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reads</div>
            {notes.length ? (
              <div className="mt-1.5 space-y-1 text-xs text-slate-700">
                {notes.map((note) => (
                  <div key={`${note.id}-${note.t}`}>
                    <span className="font-semibold">{note.id}:</span> {note.text}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-1.5 text-xs text-slate-500">Press Snap to watch the coverage play out.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
