# The music

The 1987 theme as notes, the band that is to play all the music, and the theme set for that band. The page does not use any of it yet; `PIECES` in `page/sound.ts` is still empty, and the title and the ending play the original's own sound. Paul hears it first.

His words: “Let's emulate Landors method but match the sound of the MP3”. Landor's method is music written as text and played live. The MP3 is a recording he had made of the theme by a period band. It is reference only: it is not in the repository, and nothing cut from it or its stems is either.

The first round's instruments were made from arithmetic. Paul: “It does sound like a cheap cousin, and it's because the instruments don't sound authentic.” He then agreed to real recorded notes. **So the band now plays real notes, free of all rights, and the recipes in `synth.ts` play only where those cannot be loaded.**

## Where things are

| | |
| --- | --- |
| `page/music/notes.ts` | the notation, and what turns it into notes. Adapted from Landor's `score.ts` |
| `page/music/theme.ts` | `VOICES`, the original's three voices; `theme()`, our setting of them |
| `page/music/takes.mp3`, `takes.json` | the real notes on one tape, and the table: where each lies, its true pitch, its library, file, licence and commit |
| `page/music/takes.ts` | which note is played when, how it is taken off the tape, how a held one goes round |
| `page/music/synth.ts` | the first round's recipes, kept for when the tape cannot be loaded; and the hall |
| `tools/music/cut.py` | cuts the notes from the libraries, which stay outside the repository, and writes the tape and the table |
| `page/music/band.ts` | who sits where, and how a note starts and stops, in the browser's terms but without a browser |
| `tools/music/render.ts` | plays the theme without a browser, into files |
| `tools/music/measure.py` | lays the recording and our band side by side; every number below comes from it |
| `tools/music/pairs.py` | the listening files, the recording and ours back to back |
| `test/music.test.ts` | the transcription against the trace, note by note; the setting against the transcription; loops, starts and ends; every real note has a source, and that source is CC0 or public domain |

    node --experimental-strip-types tools/music/render.ts OUT          # about a minute
    node --experimental-strip-types tools/music/render.ts OUT recipes  # the first round's instruments
    node --experimental-strip-types tools/music/render.ts OUT plain    # the bare notes
    python3 -I tools/music/cut.py SAMPLES                               # only when the set of notes changes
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

The notes are the original's, some moved by an octave or two. A test holds the setting to that. Who plays what follows the stems. **Invented**, or read into the recording: the drum strokes (the original has no drums; ours follow the recording's), the timpani always on C, how long and how unevenly people play, the swell on the last note of the loud parts (the recording has it), and the horn in “walk”, which the recording does not show and which is kept very soft. In the second round the tune an octave under the flute went from horn to recorder in the two loud parts: the library's horn has no notes there, and the stem looks no more like a horn than a recorder. The low strings are now plucked in “rock 2”, as they are in the recording, and plucked as well as bowed in “walk” and “run”.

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

## The real notes

| Instrument | Notes | From | |
| --- | --- | --- | --- |
| lute | 15 | Spanish classical guitar, FreePats | **a stand-in.** No lute free of rights was found. Nylon strings, plucked with the fingers |
| harp | 14 | folk harp, VCSL | |
| timpani | 6 | VCSL, Timpani 2 | the lowest drum there, slowed by 2.6 semitones to reach C |
| frame drum | 4 | large frame drum, VCSL, over a bass drum, VSCO 2 CE | both slowed by about 4 semitones; the bass drum gives the depth the recording has |
| fingers | 4 | muted frame drums, VCSL | |
| flute | 9 | VSCO 2 CE | a modern flute, not a wooden one |
| recorder | 8 | baroque tenor recorder, VCSL | |
| solo violin | 8 | VSCO 2 CE | |
| violins | 10 | violin section, VSCO 2 CE | |
| cellos | 8 | cello section, VSCO 2 CE | |
| low strings, plucked | 8 | cello section, VSCO 2 CE | two takes of each |
| horn | 5 | VSCO 2 CE | nothing between C4 and D5, so it is moved by up to 4.6 semitones |

VSCO 2 Community Edition and VCSL are by Versilian Studios, the guitar by Roberto for FreePats. All three licence files are CC0 1.0. Each note is moved by three semitones at most, the horn excepted. What was done to them: cut, brought to one loudness, the harp, flute, violins and drums dulled a little at the top, the drums thinned between 140 and 900 Hz, and the deep tones of the stereo ones taken from one microphone.

A repeat takes another note within reach and moves its pitch by a few cents. Quiet strokes of the timpani have notes of their own.

**A lute and a wooden flute are what the set lacks most.**

## Loading it in the page

Not wired yet. The tape goes into the build like Landor's `takes.mp3`. In Chrome here it is decoded in 0.3 seconds and the 99 notes lifted off in 0.8; the notes and the hall then take 50 MB. The decoded tape is another 72 MB and can be let go once they are lifted. A worker cannot decode, so the page decodes and hands the samples to the worker, which runs `lift` and the hall. Should any of it fail, the worker makes the recipes instead, which takes about 8 seconds and 69 MB.

## The recipes

Each is a table of overtone strengths at a few pitches, measured over the known notes in the stem where the instrument is most alone. The recorder's even overtones are guessed (it is never heard without the flute an octave above), the horn's come from two bars, the harp's from stems that hold 3% of the sound. The strengths of the parts were fitted to the recording, for the recipes and for the real notes alike, so that the balance agrees is no proof of anything by itself.

## Checked

In Chrome's own audio engine 24 seconds of the theme, played from the tape, came out as `render.ts` has them (likeness 0.9995).
