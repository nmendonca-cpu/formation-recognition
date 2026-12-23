"use client";

import React from "react";
import { Select, SelectContent, SelectDivider, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Shuffle } from "lucide-react";
import { nearestLandmark } from "@/lib/alignment/alignmentLogic";
import { LOS_Y } from "@/lib/formation/formationLogic";

// Field units per yard on the Alignment board, for playbook yard lines and DB depth notes.
const ALIGNMENT_UNITS_PER_YARD = 5.2;
const ALIGNMENT_NON_RECEIVER_IDS = new Set(["LT", "LG", "C", "RG", "RT", "QB", "RB", "FB"]);

type FrontMode = "4-3" | "4-4";
type AlignmentViewMode = "study" | "quiz";

export function AlignmentBoard(props: any) {
  const {
    TrainingFieldComponent: TrainingField,
    TokenTrayComponent: TokenTray,
    displayFormation,
    alignmentViewMode,
    setAlignmentViewMode,
    setShowAlignmentCheck,
    frontMode,
    setFrontMode,
    setAttemptStartedAt,
    setLastScoreSummary,
    setEnhancedLandmarks,
    alignmentStudyPlayers,
    alignmentPlayers,
    alignmentLandmarks,
    enhancedLandmarks,
    showAlignmentCheck,
    alignmentCheck,
    moveDefender,
    nextCall,
    remainingDefenders,
    addDefender,
    lastScoreSummary,
    current,
    index,
    pool,
    formationSelectGroups,
    setIndex,
  } = props;

  const defenseSublabels: Record<string, string> | undefined = alignmentViewMode === "study" ? {} : undefined;
  if (defenseSublabels) {
    for (const player of alignmentStudyPlayers) {
      const landmark = nearestLandmark(player.x, player.y, alignmentLandmarks);
      if ("label" in landmark && typeof landmark.label === "string" && Math.hypot(landmark.x - player.x, landmark.y - player.y) <= 0.5) {
        defenseSublabels[player.id] = landmark.label;
      }
    }
  }

  // Playbook notes under each defender in study mode: DL technique, LB alignment, and for DBs
  // leverage first (i/s inside, o/s outside, Head up) with depth in yards underneath.
  const defenseNotes: Record<string, { lines: string[] }> = {};
  if (alignmentViewMode === "study") {
    // Receivers: every eligible except the OL, QB, and backs still in the backfield. A back split out
    // (like the RB in Empty) counts as a receiver.
    const skill = displayFormation.players.filter((player: any) => (
      !ALIGNMENT_NON_RECEIVER_IDS.has(player.id) || (["RB", "FB"].includes(player.id) && Math.abs(player.x - 50) > 8)
    ));
    // Receivers count from the sideline in: #1 is the widest on that side.
    // The leverage landmark's id names the receiver it belongs to (like "lb-H-h"); use him, and only
    // fall back to the nearest receiver when the id does not name one.
    const receiverNumber = (x: number, landmarkId: string) => {
      const namedId = landmarkId.match(/^(?:lb|cb|db)-([A-Za-z]+)-/)?.[1];
      const named = skill.find((player: any) => player.id === namedId);
      const side = (named ? named.x : x) < 50 ? -1 : 1;
      const sameSide = skill
        .filter((player: any) => (player.x < 50 ? -1 : 1) === side)
        .sort((a: any, b: any) => side * (b.x - a.x));
      if (!sameSide.length) return "";
      const receiver = named ?? sameSide.reduce((best: any, player: any) => (Math.abs(player.x - x) < Math.abs(best.x - x) ? player : best));
      return ` #${sameSide.indexOf(receiver) + 1}`;
    };
    const leverageWords: Record<string, string> = { I: "i/s", H: "Head up", O: "o/s" };
    for (const player of alignmentStudyPlayers) {
      const landmark = nearestLandmark(player.x, player.y, alignmentLandmarks) as any;
      if (typeof landmark.label !== "string" || Math.hypot(landmark.x - player.x, landmark.y - player.y) > 0.5) continue;
      const label: string = landmark.label;
      const leverage = leverageWords[label];
      if (landmark.layer === "dl") {
        defenseNotes[player.id] = { lines: [/^\d+T?$/.test(label) ? `${label.replace("T", "")} tech` : label] };
      } else if (landmark.layer === "lb") {
        defenseNotes[player.id] = { lines: [leverage ? `${leverage}${receiverNumber(player.x, landmark.id)}` : label.replace(/T$/, "")] };
      } else {
        const yards = `${Math.round((player.y - LOS_Y) / ALIGNMENT_UNITS_PER_YARD)} yds`;
        const top = leverage ? `${leverage}${receiverNumber(player.x, landmark.id)}` : label;
        defenseNotes[player.id] = { lines: [top, yards] };
      }
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-2">
        <div className="flex flex-wrap justify-end gap-2">
          <div className="min-w-[140px]">
            <Select value={alignmentViewMode} onValueChange={(value: AlignmentViewMode) => { setAlignmentViewMode(value); setShowAlignmentCheck(false); }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-80 overflow-y-auto">
                <SelectItem value="study">Study</SelectItem>
                <SelectItem value="quiz">Quiz</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[110px]">
            <Select
              value={frontMode}
              onValueChange={(value: FrontMode) => {
                setFrontMode(value);
                setShowAlignmentCheck(false);
                setAttemptStartedAt(Date.now());
                setLastScoreSummary((prev) => {
                  const { alignment, ...rest } = prev;
                  return rest;
                });
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-80 overflow-y-auto">
                <SelectItem value="4-3">4-3</SelectItem>
                <SelectItem value="4-4">4-4</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" className="rounded-xl" onClick={() => setEnhancedLandmarks((p) => !p)}>
            Toggle Landmark Visibility
          </Button>
        </div>
        <div className="relative isolate">
          <TrainingField
            smallDefenseLetters
            offensePlayers={displayFormation.players}
            defensePlayers={alignmentViewMode === "study" ? alignmentStudyPlayers : alignmentPlayers}
            defenseSublabels={defenseSublabels}
            // In study mode the notes under each defender replace the landmark dots.
            defenseLandmarks={alignmentViewMode === "study" ? [] : alignmentLandmarks}
            playbook={{ yardUnits: { offense: ALIGNMENT_UNITS_PER_YARD, defense: ALIGNMENT_UNITS_PER_YARD }, defenseNotes }}
            enhancedLandmarks={enhancedLandmarks}
            editableDefense={alignmentViewMode === "quiz"}
            incorrectDefenseIds={alignmentViewMode === "quiz" && showAlignmentCheck ? alignmentCheck.incorrectIds : []}
            defenseGhosts={alignmentViewMode === "quiz" && showAlignmentCheck ? alignmentCheck.ghosts : []}
            onMoveDefense={alignmentViewMode === "quiz" ? moveDefender : undefined}
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex">
            <div className="rounded-lg bg-black/25 px-3 py-1 text-xs font-semibold text-white">
              {alignmentViewMode === "study" ? "Study the defensive alignments for this formation." : "Drag defenders to the defensive landmarks."}
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-4">
        {alignmentViewMode === "quiz" ? (
          <>
            <Button variant="outline" className="rounded-xl w-full" onClick={nextCall}>
              <Shuffle className="mr-2 h-4 w-4" />
              Randomize
            </Button>
            <TokenTray title="Defender Tray" ids={remainingDefenders as unknown as string[]} onAdd={addDefender} />
            <div className="space-y-3 rounded-2xl border bg-white p-4 text-sm text-slate-600">
              <div>Drag defenders to the defensive landmarks. Front: {frontMode}</div>
              <div className="grid grid-cols-2 gap-2">
                <Button className="rounded-xl" onClick={() => setShowAlignmentCheck(true)}>Check</Button>
                <Button variant="outline" className="rounded-xl" onClick={() => setShowAlignmentCheck(false)}>Hide Answers</Button>
              </div>
              {showAlignmentCheck ? (
                <div className="space-y-3">
                  <div>Wrong defenders are shown in red. Yellow letters show the correct alignments.</div>
                  {lastScoreSummary.alignment ? (
                    <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                      <span className="font-semibold">Points earned:</span> {lastScoreSummary.alignment.awarded}
                      <div>
                        <span className="font-semibold">Alignment total:</span> {lastScoreSummary.alignment.total}
                      </div>
                      {lastScoreSummary.alignment.blockedByReveal ? (
                        <div className="mt-2 font-semibold text-amber-800">No points awarded because answers were revealed first.</div>
                      ) : null}
                      {lastScoreSummary.alignment.alreadyScored ? (
                        <div className="mt-2 font-semibold text-amber-800">No points awarded because this rep was already scored.</div>
                      ) : null}
                    </div>
                  ) : null}
                  {alignmentCheck.isCorrect ? (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-100 p-3 text-sm font-semibold text-emerald-700">
                      <CheckCircle2 className="h-5 w-5" /> Correct Alignment
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <div className="space-y-3 rounded-2xl border bg-white p-4 text-sm text-slate-600">
            <Button className="rounded-xl" onClick={nextCall}>
              <Shuffle className="mr-2 h-4 w-4" />
              Randomize
            </Button>
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Formation</div>
              <Select
                value={`${current.playbook}::${current.name}::${current.personnel}::${index % Math.max(pool.length, 1)}`}
                onValueChange={(value) => {
                  const selected = formationSelectGroups
                    .flatMap((group) => group.options)
                    .find((option) => option.value === value);
                  if (selected) setIndex(selected.index);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80 overflow-y-auto">
                  {formationSelectGroups.map((group) => (
                    <React.Fragment key={group.personnel}>
                      <SelectGroup>
                        <SelectLabel>{group.personnel}P</SelectLabel>
                        {group.options.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                      {group.personnel !== formationSelectGroups[formationSelectGroups.length - 1]?.personnel ? (
                        <SelectDivider />
                      ) : null}
                    </React.Fragment>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>Study the answer-key alignment for this formation. Front: {frontMode}</div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
              The defenders are already placed on their correct alignments for study mode.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
