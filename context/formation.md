# Formation Trainer

- Rule-built formations, not freehand.
- 11 players: 5 OL, QB, 5 skill. Legal LOS count.
- Skill players snap to buckets: attached, wing, slot, normal split, tight split, bunch, stack.
- X is on ball unless the formation calls for an exception. Off-ball receivers, wings and the empty RB sit 1 yard off the LOS (5.2 field units per yard).
- TE/wing: tight to EMOLOS or flexed to slot.
- Empty: keep structure, RB to slot opposite pass strength (unless exception).
- Backfield: the under-center QB is tucked right behind the C. `o-qb-gun` is the shotgun QB, 4 yards deep; offset gun RBs use `o-rb-left` or `o-rb-right` at the same depth. The under-center RB uses `o-rb-under`, about 5 yards deep. The Pro FB depth is halfway between the under-center QB and the RB.
- Hashes are pulled in (35% of the way from attached to wide); slots sit on the hash. OL splits are tight and the playbook symbols scale with the field width.
- Quiz answers must use the same selectable landmarks as users.
- Wing answers for Dog and B Trips use the off-ball wing landmark next to the tackle. In Bunch and Bunch Closed, H uses the inside bunch landmark.
- B Trey: Z answer-key landmark at wing/flex spot.
- Offensive build quiz: fixed OL stay at 40% opacity. After Check, correct skill players are green and wrong skill players are red with a red ring. Yellow ghosts mark the exact spots for wrong or unplaced skill players and appear above the OL.

## Bunch
- The point is on the LOS, one OL spacing outside the attached landmark. Y is the point in Bunch and X is the point in Bunch Closed.
- H and Z both use `OFF_Y`. H is 0.75 OL spacings inside the point and Z is 0.75 OL spacings outside it.
