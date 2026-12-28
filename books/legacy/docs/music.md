# The music

The 1987 theme as notes, the band that plays all the music, the theme set for that band, and the first two pieces for places. In the new look the page plays, as a trial, the open land and the museum by this band. At the title and the ending it plays Paul's orchestral recording of the theme, at his word (28 December 2026); the band's own setting of the theme is kept here, unused. Elsewhere, and in the look of 1987, everything is as before (`docs/page.md`, calls 101 to 110).

His words at the start: “Let's emulate Landors method but match the sound of the MP3”. Landor's method is music written as text and played live. The MP3 is a recording he had made of the theme by a period band; it was the reference for arrangement and mood, and is now itself the theme of the game (below). Nothing the band plays is cut from it or from its stems. Of the fourth round's way of playing, on bars 59 to 75, he said: “That'll work!” That way is the method for every piece here.

## Where things are

| | |
| --- | --- |
| `page/music/notes.ts` | the notation; what a player does with a line: phrases that grow and fall away, weight on the beats, notes joined |
| `page/music/theme.ts` | `VOICES`, the original's three voices; `theme()`, our setting of them |
| `page/music/land.ts`, `museum.ts` | the open land; the museum. New |
| `page/music/pieces.ts` | every piece by name |
| `page/music/band.ts` | who sits where; `perform`, which turns a score into orders for the browser's audio engine; `needs`, the recorded notes a piece uses |
| `page/music/hall.ts` | the hall, worked out |
| `page/music/takes/`, `takes.json` | the recorded notes, a tape for every instrument; the table: where each lies, its true pitch, its library, file, licence and commit |
| `page/music/takes.ts` | how a note is taken off its tape, how a held one goes round |
| `page/music/player.ts` | loads a piece and plays it in the browser |
| `tools/music/cut.py` | cuts the notes from the libraries, which stay outside the repository, and writes tapes and table |
| `tools/music/render.ts` | plays a piece without a browser, into files |
| `tools/music/measure.py` | lays the recording and the theme side by side |
| `test/music.test.ts` | the transcription against the trace, note by note; every written note in the setting; every piece within the band's reach and within 62 MB; every recorded note with its source, free of rights |

    node --experimental-strip-types tools/music/render.ts OUT theme each   # under two minutes; `land twice`, `museum twice`
    python3 -I tools/music/cut.py SAMPLES                                   # only when the set of notes changes
    python3 -I tools/music/measure.py REFERENCE OUT                         # needs librosa

## The theme

C major, 75 bars of two seconds. A bar has four beats and each beat three counts, so `:3` is a beat. The third tune goes in twos and fours against that (`:1.5`, `:.75`).

All 1157 written notes agree with the trace in pitch, and in start and end to a sixtieth of a second; 36 of them are the doublings in “alone”. One thing is not copied: from the fiftieth bar on the original runs two sixtieths late, a rounding in its own tables.

**Every written note is played, at its time; the test holds that. Notes are added around them.** In `theme.ts` a line that reads `V.something` is the original's, and one that is written out is added.

| Bars | Part | Who has the written notes | Added |
| --- | --- | --- | --- |
| 1 to 2 | opening | violins, horn, lute, cellos | basses, violas, rolled harp, a few soft strokes |
| 3 to 10 | leap | flute an octave up, recorder; lute | plucked basses, rolled harp, a full hand-drum part |
| 11 to 18 | leap | solo violin, flute far behind; lute, harp | violas on the chords, harp runs where the tune holds, a stroke before every bar |
| 19 to 26 | rock | flute, recorder; lute, harp | soft chords; a broken chord on the lute where the tune rests |
| 27 to 34 | rock | the same over plucked strings and cellos | violas, a violin that answers where the tune rests, taps on all four beats |
| 35 to 42 | alone | flute; the harp two octaves below | quiet harp chords |
| 43 to 50 | walk | violins, cellos, horn; harp | basses, violas, harp chords, a recorder that answers |
| 51 to 58 | leap | everybody | as in the last leap, thinner drums |
| 59 to 66 | run | violins in two octaves, harp and lute running | basses an octave down, violas, horn, lute chords, the recorder's answer, a hand on the drum |
| 67 to 74 | leap | everybody | basses, violas, harp runs, lute chords, full drums, a roll and a fifth on top of the last swell |
| 75 | close | violins, cellos, lute | a full chord and the last stroke |

**From his recording:** who plays when; the drum strokes of the leaps and of “rock 2” (where they fall, which are deep); the chords under “rock”, “alone” and “walk”, most held inner chords, the octaves below the bass, the swell on the last note. The original has no drums at all.

**Invented:** the recorder's and the violin's answers, the horn's call before the last leap and its place on the middle voice in the loud parts, the harp runs, the lute's broken chords in “run”, the hand drum in “run” (his is silent there), the fills at the ends of bars 54, 58, 70 and 74, the roll, the light strokes being stronger than his, the timpani always on C, and all that players do with time and strength.

## The places

**The open land** (`land.ts`): 40 bars, 1 minute 47 seconds, C major, a third slower than the theme. The tune begins with the theme's leap (C G C) and goes on in the step of its third tune; the quiet part has the falling head of the second; the horn's call at the start is the leap alone. Tunes, chords and all else are new. Lute, harp and low strings always play; `tune`, `warm` (violas, horn) and `drum` are layers.

**The museum** (`museum.ts`): 32 bars, 1 minute 36 seconds, very slow. The leap one note at a time on the harp, a held low note, now and then three or four notes from a flute or a recorder, no drum, and whole bars of silence, so that the hum of the cases stays in front. `voice` and `warm` are layers. How its notes sit with the pitch of that hum has not been checked.

Both go round without a seam: the next round is laid over the ringing of the last. Rounds take turns between two performances, with other takes and other small unevennesses. The layers are only marked; nothing decides about them yet.

## The recorded notes

279 notes on 15 tapes, 8.5 MB. All three libraries' licence files are CC0 1.0: VSCO 2 Community Edition and VCSL by Versilian Studios, the guitar by Roberto for FreePats.

| Instrument | From | |
| --- | --- | --- |
| violins, violas, cellos | sections, VSCO 2 CE | soft and loud, and short strokes of the bow |
| basses, plucked basses | one double bass, VSCO 2 CE | |
| solo violin | VSCO 2 CE | |
| flute | VSCO 2 CE | a modern flute, not a wooden one; tongued notes for short ones |
| recorder | baroque tenor, VCSL | |
| horn | VSCO 2 CE | nothing between C4 and D5, so E4 is C4 moved by four semitones |
| lute | Spanish classical guitar, FreePats | **a stand-in**: nylon strings; no lute free of rights was found |
| harp | folk harp, VCSL | soft and loud |
| timpani, roll | VCSL Timpani 2; VSCO 2 CE | slowed to reach C |
| bass drum, frame drums, hand | VSCO 2 CE; VCSL | |

What was done to them: cut, brought to one loudness, slow swaying evened out, the strings, flute and harp opened a little at the top, the deep tones of the stereo ones taken from one microphone.

**A lute and a wooden flute are what the set lacks most.** The violin section speaks slowly, so quick notes lean on short strokes laid under them.

## Paul's recording

`page/music/recording/medieval-orchestral.mp3`: 2 minutes 34 seconds, stereo, 3.7 MB. Paul made it from the 1987 theme with a music model, Google's Lyria. **It is not one of the free tapes** and is not in `takes.json`. Whether Lyria's terms allow this use is his to check. The file carries a label at its front that says how it was made (C2PA); it is kept, also in the page's copy.

The file begins with two seconds of silence. The build leaves out 1.97 of them, whole frames and nothing else, so that the theme begins when it is asked for. `page/music/recording.ts` plays it as a stream, 2.7 decibels softer than it was made, which is the loudness the band's setting had (−16.9 LUFS).

## What a piece costs

A tape is fetched, unpacked, the notes the piece needs are lifted off (and of each only as much as is ever heard), and the tape is let go.

| | Download | Kept in memory | Made ready, in Chrome here |
| --- | --- | --- | --- |
| theme, the band's setting (unused) | 8.5 MB | 53 MB | 2.3 s |
| open land | 8.1 MB | 40 MB | 2.3 s |
| museum | 4.6 MB | 9 MB | 0.8 s |

The largest tape takes 17 MB for a moment while it is unpacked. The second piece finds its tapes in the browser's cache. The fourth round's trial kept 154 MB. What made the difference: only what is heard is kept; each tape is unpacked at the lowest rate its content allows (16000 to 32000 a second); notes whose left and right hardly differ are kept in one channel. What lies above those rates is more than 40 dB below the rest, so no smaller set was made beside a better one.

The theme has up to 128 sounds at once and took a fifth of one processor here. **It has not been tried on a phone.**

## Loading it in the page

`new Player(ctx, to, 'music/', table)`, with the tapes served from that folder and `takes.json` in the build; then `play('land')`, `layer('drum', 0)`, `stop()`. A piece that is playing fades and is let go before the next is loaded. `play` fails if a tape cannot be had. `page/score.ts` says which piece belongs where and when it comes and goes; `page/sound.ts` gives the band its room and turns to the chip when it cannot be had.

The tapes have one source, `page/music/takes/`. `npm run build` copies them to `web/music/`, which is committed, and its `--check` tells when the two differ.

## Checked

Chrome's own audio engine, given the same orders by `player.ts`, came out as `render.ts` has them (likeness 0.999 and better, the same loudness). Nobody but Paul has heard any of it.
