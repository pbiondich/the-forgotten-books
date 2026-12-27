# The music

First step only: the 1987 theme as notes, the band that is to play all the music, and the theme set for that band. The page does not use any of it yet; `PIECES` in `page/sound.ts` is still empty, and the title and the ending play the original's own sound. Paul hears this first.

His words: “Let's emulate Landors method but match the sound of the MP3”. Landor's method is music written as text and played live by instruments made from arithmetic. The MP3 is a recording he had made of the theme by a period band. It is reference only: it is not in the repository, and no piece of it is ever played.

## Where things are

| | |
| --- | --- |
| `page/music/notes.ts` | the notation, and what turns it into notes. Adapted from Landor's `score.ts` |
| `page/music/theme.ts` | `VOICES`, the original's three voices; `theme()`, our setting of them |
| `page/music/synth.ts` | the instruments. One self-contained function, as in Landor |
| `page/music/band.ts` | who sits where, and how a note starts and stops, in the browser's terms but without a browser |
| `tools/music/render.ts` | plays the theme without a browser, into files |
| `tools/music/measure.py` | lays the recording and our band side by side; every number below comes from it |
| `tools/music/pairs.py` | the listening files, the recording and ours back to back |
| `test/music.test.ts` | the transcription against the trace, note by note; the setting against the transcription; loops, starts and ends |

    node --experimental-strip-types tools/music/render.ts OUT          # about a minute
    node --experimental-strip-types tools/music/render.ts OUT plain    # the bare notes
    python3 -I tools/music/measure.py REFERENCE OUT                     # needs librosa
    python3 -I tools/music/pairs.py REFERENCE OUT LISTEN                # needs ffmpeg

## The theme

C major, 75 bars of two seconds. A bar has four beats and each beat three counts, so `:3` is a beat. The third tune goes in twos and fours against that (`:1.5`, `:.75`).

| Bars | Part | What it is |
| --- | --- | --- |
| 1 to 2 | opening | the head of the first tune, harmonised |
| 3 to 10, 11 to 18 | leap | the first tune, twice, over a rolling bass |
| 19 to 26, 27 to 34 | rock | the second tune, twice, over long low notes |
| 35 to 42 | alone | the third tune with nothing under it; the other two voices only double it |
| 43 to 50 | walk | the third tune over long notes |
| 51 to 58 | leap | |
| 59 to 66 | run | the third tune over a running middle voice |
| 67 to 74 | leap | |
| 75 | close | one short chord |

All 1157 written notes agree with the trace in pitch, and in start and end to a sixtieth of a second; the only other notes in the trace are the doublings in “alone”. One thing is not copied: from the fiftieth bar on the original runs two sixtieths late, a rounding in its own tables.

## The setting

The notes are the original's, some moved by an octave or two. A test holds the setting to that. Who plays what follows the stems. **Invented**, or read into the recording: the drum strokes (the original has no drums; ours follow the recording's), the timpani always on C, how long and how unevenly people play, the swell on the last note of the loud parts (the recording has it), and the horn in “walk”, which the recording does not show and which is kept very soft.

| Part | In the recording, and so in ours |
| --- | --- |
| opening | strings have the tune, a dark wind (taken for a horn) the middle voice, plucked bass |
| leap 1 | flute an octave up, recorder at the written pitch; lute and drum far behind |
| leap 2 | a violin has the tune, flute behind; lute and drum come forward |
| rock 1 | the winds, a few plucked notes, no drum |
| rock 2 | the same with low strings, harp, and light taps |
| alone | one flute, the harp far below |
| walk | strings, no winds, no drum |
| leap 3 | everybody, 6 dB louder |
| run | strings in two octaves, the harp running |
| leap 4 | everybody again, a little louder; the strings swell on the last note, then one stroke |

## The instruments

Each is a table of overtone strengths at a few pitches, measured over the known notes in the stem where the instrument is most alone, and corrected until our own sound, measured the same way, agreed. What could not be measured:

- **Recorder**: never heard without the flute an octave above it. Its odd overtones are measured; the even ones are guessed.
- **Horn**: from two bars of the opening. The stem does not say it is a horn. All its notes there lie on a natural horn in C.
- **Harp**: from the `piano` and `keys` stems, 3% of the sound and partly spill.
- **Low strings**: in “rock 2” the recording's bass starts like a plucked string and dies slowly. Ours is bowed, with the harp's low strings on the same notes.
- **Lute**: the lowest C has no measurable ground note in its stem; ours has one.
- Pitches outside the tables take the nearest row, so the band has only been fitted between C2 and C6.

The strengths of the parts were fitted to the recording, so that the balance agrees is no proof of anything by itself.

## Checked

In Chrome's own audio engine 24 seconds of the theme came out as `render.ts` has them (likeness 0.999). That engine needed 4.6 seconds for them, after 9 seconds to make 73 sounds; the whole theme needs 93 sounds, 73 MB while it plays. In the page they will have to be made in a background worker, as Landor does.
