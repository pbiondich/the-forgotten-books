# Proposal: what the pipeline does not cover yet

Three additions in the manner of the handover, for you to accept, change or drop. Nothing here is built, apart from one example sheet in `proposal/`. Until you decide, the packets in `books/legacy/sources/art/packets/` keep the way by hand.

## 1. Walking steps

**A step is an edit of the character’s own finished standing sheet,** not of the master: `out_6x/<id>.png` goes in, and only the legs and arms change. So a character needs his standing sheet approved first, and his clothes carry over by themselves.

A second manifest, `steps.json`, holds each step once for the whole cast. Worked example:

```json
{
  "id": "step_near",
  "applies_to": ["hero", "hero_studded_hide", "guard"],
  "change": {
    "side": "A long step to the right. The leg NEARER to the viewer is in front, its heel just touching the ground, all of it visible. The leg FARTHER from the viewer is behind. The near arm swings back, the far arm forward.",
    "front": "A step towards the viewer. Arms hang loosely. The leg on the VIEWER'S RIGHT is lifted: knee bent, foot clear of the ground.",
    "back": "A step away from the viewer. Arms hang loosely. The leg on the VIEWER'S RIGHT is lifted: knee bent."
  },
  "keep": "face, hair, clothes, held things, size of the head, height"
}
```

Two more complete the walk, `step_pass` (side: the legs pass, the near leg straight, the far foot lifted) and `step_far` (side: the leg farther from the viewer in front). Only the side view is used from those two. The second step of the front and back view is the first one mirrored, as in the original; a thing worn on one side changes sides with it.

- **Files:** `raw/<id>__step_near_c1.png` and so on, `out_1x/<id>__step_near.png`.
- **Anchors:** the floor stays at y = 799. The feet cannot give the middle any more, because the normaliser would push the body sideways when one foot is lifted. The head can: on the master the middle of the top 20 rows of cells is at **278.5, 764.5 and 1277.5** (side, front, back). So `render_aligned` would take `--align head` with these three numbers. A step should also land within 3 cells of the height of its own standing sheet.
- **To watch in QA:** the same leg in front in `step_near` and `step_far`. It happened to Landor’s hero. Lay the two side by side.
- **Cost:** three calls a character and candidate. The hero, his five looks and the guard are the only ones who walk: 21 sheets.

## 2. Creatures with one view

**One figure, on the middle anchor, same grid, same floor.** A creature is an edit of a finished creature of Landor’s of about the same bulk, so there is a small set of one-view masters instead of one. `proposal/creature_large.png` is an example: Landor’s brown mound, 80 x 95 cells, middle at 764.5, floor at 799.

| Size class | Cells tall or wide | A master from Landor |
| --- | --- | --- |
| `creature_large` | 85 to 95 | the brown mound (standing masses) |
| `creature_wide` | 70 to 95 wide, 60 to 80 tall | the crab, the manta ray |
| `creature_upright` | 85 to 95 tall, 50 to 80 wide | the blue knight, the horned beast |

Which finished figure suits each of ours is listed for all 42 in `books/legacy/sources/art/NOTES.md`; the entry can name it directly. Worked example for `creatures.json`:

```json
{
  "id": "blistopod",
  "original": "creature-18-blistopod",
  "master": "creature_large",
  "what": "A great domed walker whose blistered mantle falls in heavy lobes to the ground on both sides like a cloak held shut.",
  "silhouette": "A bell with a small knob on top, as wide as it is high. In the dark hollow at the front a small sour face with slanting eyes and a round mouth.",
  "main_colour": "moss green, in darker and lighter tones, over nearly the whole body",
  "stance": "Stands still, facing the viewer.",
  "exclusions": ["no open red mouth", "no arms", "no ground", "no moss or leaves around it"],
  "chroma_key": "magenta",
  "post_process": { "outline_target_luma": 30 }
}
```

- **Prompt:** the handover’s, with “the one figure” for “the three figures” and *What, Silhouette, Main colour, Stance* for the person’s fields.
- **A second picture:** the original’s own creature, enlarged (`originals-….png` in the packets), “for silhouette and colour only”.
- **Normaliser:** needs a `--views 1` that takes the whole sheet as one band with the middle anchor; the height flag would come from the size class.
- **`chroma_key`:** purple creatures cannot stand on magenta. On it, the Giant Slug loses about half of itself. It wants green, and the test for ground in `extract_clean_grid` would have to follow.

## 3. Things

Cards, stones, the ball, the raft, the stuffed heads: the same schema as creatures with `"kind": "thing"`, no `stance`, and `"anchor": "centre"`, because a card has no feet. Example:

```json
{
  "id": "card_blank",
  "original": "card-hidden",
  "kind": "thing",
  "anchor": "centre",
  "master": null,
  "what": "A nearly square playing card of thick ivory stock, a double angle bracket stamped in dark red in each corner, nothing in the middle.",
  "silhouette": "A square with slightly rounded corners, 60 x 60 cells.",
  "main_colour": "ivory",
  "exclusions": ["no number", "no suit", "no pattern"]
}
```

No finished thing of the family is near these, so the first good one of them should become their master. Paintings (exhibits, title, ending) are not pixel art and stay outside the pipeline.
