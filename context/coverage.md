# Coverage Mode

- Defensive mode. The study view animates one of our coverages against a Pass Concept route concept. Quiz comes later.
- Routes reuse Pass Concept's `buildRoutePath` (2x2 and 3x1 boards). Strength and field are to the right (the X side in 2x2, the trips side in 3x1).
- Zone-match team: defenders pattern-match. The logic is a time-step simulation in `lib/coverage/coverageLogic.ts`: each defender's technique picks a target each tick. `coverageRenderer.ts` samples the recorded frames.
- Circles and letters MAY overlap during the animation. The no-overlap rule is for static alignment only.
- The rep ends when every WR reaches the end of their route and every defender settles. No throw for now.
- Labels match the other defensive modes: FC/BC, FS/BS, Ni, M (Mike), W (Will). In 4-3, Ni and Will are the OLBs. BS is the weak OLB in 4-4.
- Admins will be able to adjust paths later. The general rules here are the defaults.

## Calls
- Match = 4-4 Cover 3. Swap / Skate / Buzz / Mable = 4-3 Cover 3 rotations. Cloud = 4-3 Cover 2. Sky = 4-3 Quarters. Tampa = Tampa 2.

## Cover 3 roles (MOF / Str C/F / Wk C/F / Str Hook / Wk Hook)
- Swap: BS / FS / W / Ni / M
- Skate: FS / Ni / BS / M / W
- Buzz: FS / Ni / W / M / BS
- Mable: BS / Ni / W / FS / M
- Match: FS / Ni / BS / M / W
- Corners = Match 1/3.

## Techniques
- MCD (Match Carry Deliver), C/F. Only safeties and Ni play it. Out routes: match and drive on the throw. Out-and-up / wheel / vertical: carry up the seam, outside leverage on the upfield shoulder. In-breakers: deliver (ride 1–2 steps), pass off, zone off to C/F.
  - MCD plays like the corner, with outside leverage: climb as #2 climbs, and never stop gaining ground while #2 is going vertical (bail pace while he's still declaring). Only come off it to break out on an out route, or to zone off to the C/F when #2 goes in. Never follow #2 across on a dig or bender: ride 1–2 steps, then zone off to the C/F at the depth already gained (9–12). If #2 breaks out, sit on his upfield shoulder, ready to break on the ball or carry the wheel / out-and-up.
- ILB at C/F = spot-drop C/F.
- Hook = normal hook zone: match what enters it, on a leash.
- MOF = deep middle. Priority: seams and posts. If either is on the field, the MOF ends up over it (split two of them). With no seam or post, he patrols the MOF (middle). He never stops gaining ground: when the spot he wants isn't deeper, he keeps bailing at 3 yd/s.
- Match 1/3: inside and on top of #1. Once #1 reaches about 10 yards, stay on him: through a curl, and following a dig across the field. Let him go only when someone outside the seams threatens the 1/3 (the wheel on curl-wheel or post-wheel, a corner route). A post climbing into the middle third can be delivered to the MOF.
- Corners never stop going backwards while anything on their side is still attacking deep: #1, a short vertical stem that could still break to the corner or wheel, or a route outside the seams. They keep bailing at a backpedal pace, and only settle when nothing on their side is attacking deep.
- SMASH (Spartan): when #1 runs the hitch, the corner (Cover 3 or Sky) calls SMASH. The curl/flat player on that side (Ni, BS, FS or OLB) comes off #2 and takes #1. The corner zones off over #2's outside shoulder and carries any vertical.
- Corner leverage. Cover 3 and Sky: slight inside leverage. The pathway goes straight up, matching about half of #1's stem, and never lets him get inside. Cover 3 can deliver an inside-breaker that works into the middle third to the MOF. Sky must carry (double post). Cloud and Tampa: slight outside leverage, pathway leaning outside.
- Board: a C and a shotgun QB for perspective. Routes are drawn in full pre-snap. During the play only the trails show, plus faint route guides that you can toggle off.
- Sky: Ni/W spot-drop C/F. M = Hole. Safeties play #2 vertical, else inside behind the LBs. Corners play MOD: man on #1 outside or deep. If #1 goes under, they zone off in the quarter. If #1 runs a hitch, they make a smash call and play between #1 and #2.
- Cloud: Ni/W Vert Hook: inside leverage on #2, sink 5–7 yards. If #2 goes out, cut #1 coming inside. If #2 goes under, normal hook. M = Hole. Safeties = Deep 1/2. Corners = Sink Flats (jam #1, sink under the vertical, drive on the flat once it's threatened).
- Tampa: same as Cloud, but M is the middle run-thru.
