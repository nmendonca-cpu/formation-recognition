# Formation Trainer

- Rule-built formations, not freehand.
- 11 players: 5 OL, QB, 5 skill. Legal LOS count.
- Skill players snap to buckets: attached, wing, slot, normal split, tight split, bunch, stack.
- X is on ball unless the formation calls for an exception. Off-ball receivers and wings sit one bubble behind the LOS at the OL-tangent reference size.
- TE/wing: tight to EMOLOS or flexed to slot.
- Empty: keep structure, RB to slot opposite pass strength (unless exception).
- Backfield: `o-qb-gun` is the shared center landmark for the gun QB and the under-center RB, about 5 yards deep. Offset gun RBs use `o-rb-left` or `o-rb-right`. The Pro FB depth is halfway between the under-center QB and the RB.
- Quiz answers must use the same selectable landmarks as users.
- Wing answers for Dog and B Trips use the off-ball wing landmark next to the tackle. In Bunch and Bunch Closed, H uses the inside bunch landmark.
- B Trey: Z answer-key landmark at wing/flex spot.
- Offensive build quiz: fixed OL stay at 40% opacity. After Check, correct skill players are green and wrong skill players are red with a red ring. Yellow ghosts mark the exact spots for wrong or unplaced skill players and appear above the OL.

## Bunch
- The point is on the LOS, one OL spacing outside the attached landmark. Y is the point in Bunch and X is the point in Bunch Closed.
- H and Z both use `OFF_Y`. H is 0.75 OL spacings inside the point and Z is 0.75 OL spacings outside it.
