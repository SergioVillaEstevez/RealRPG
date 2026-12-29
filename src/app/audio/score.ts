/** The music of the game, written down. Nothing here makes a sound. */

export type Instrument =
  | 'piano'
  | 'harp'
  | 'oud'
  | 'pizz'
  | 'strings'
  | 'stac'
  | 'choir'
  | 'brass'
  | 'flute'
  | 'bell'
  | 'bass'
  | 'organ'
  | Drum;
export type Drum = 'taiko' | 'boom' | 'frame' | 'snare' | 'hat' | 'shaker' | 'crash';
const DRUMS: ReadonlySet<string> = new Set<Drum>([
  'taiko',
  'boom',
  'frame',
  'snare',
  'hat',
  'shaker',
  'crash',
]);
export const isDrum = (i: Instrument): i is Drum => DRUMS.has(i);

export type Piece =
  | 'hogar'
  | 'historia'
  | 'ciudad'
  | 'campo'
  | 'noche'
  | 'nieve'
  | 'desierto'
  | 'paramo'
  | 'mazmorra'
  | 'torre'
  | 'combate'
  | 'jefe'
  | 'leyenda';

interface Voice {
  i: Instrument;
  g: number;
  pan?: number;
  /**
   * `tune` sings the melody, `pad` holds the chord and `low` its lowest note. Anything else is a
   * bar cut in equal steps: numbers go up the chord, `c` is all of it, `_` holds and `.` is silent;
   * for drums, `o`, `x` and `X` from soft to strong. A bar after `|` alternates with the others.
   */
  play: string;
  oct?: number;
  /** Sections where it is heard; without it, in all. */
  in?: string;
  /** From what heat on. */
  from?: number;
}
export interface Track {
  bpm: number;
  beats: number;
  /** Order of the sections. After the last one it starts again. */
  form: string;
  parts: Record<string, { chords: string; tune?: string }>;
  voices: Voice[];
  /** How far everything is, from none to one. */
  room: number;
}

/** The theme of the hunter. It comes back in the fights, slower in the tale, and in the wastes. */
const THEME = {
  chords: 'Dm Bb F C Dm Gm Bb A',
  tune: `A4:1.5 D5:.5 E5:1 F5:1 | F5:1.5 E5:.5 D5:2 | C5:1.5 A4:.5 C5:1 F5:1 | E5:3 .:1 |
    A4:1.5 D5:.5 E5:1 F5:1 | G5:1.5 F5:.5 D5:2 | Bb4:1 D5:1 G5:1 F5:1 | E5:2 C#5:2`,
};
const RISE = {
  chords: 'Bb C Am Dm Bb C D D',
  tune: `D5:1 F5:1 Bb5:1.5 A5:.5 | G5:2 E5:1 G5:1 | A5:1.5 G5:.5 E5:2 | F5:3 E5:1 |
    D5:1 F5:1 Bb5:1 C6:1 | C6:1.5 Bb5:.5 G5:1 A5:1 | A5:4 | F#5:3 .:1`,
};

export const TRACKS: Record<Piece, Track> = {
  hogar: {
    bpm: 78,
    beats: 4,
    form: 'IABCAB',
    room: 0.5,
    parts: { I: { chords: 'Dm Bb F C' }, A: THEME, B: RISE, C: { chords: 'Gm Dm Bb F Gm Dm A A' } },
    voices: [
      { i: 'piano', g: 0.62, play: 'tune', in: 'A' },
      { i: 'piano', g: 0.26, play: '1 3 4 5 6 5 4 3', oct: -1, pan: -0.15 },
      { i: 'strings', g: 0.52, play: 'tune', in: 'B' },
      { i: 'flute', g: 0.3, play: 'tune', in: 'B', oct: 0, pan: 0.25 },
      { i: 'strings', g: 0.24, play: 'pad', in: 'ABC' },
      { i: 'strings', g: 0.3, play: 'low', oct: -1, in: 'BC' },
      { i: 'harp', g: 0.3, play: '4 5 6 7 8 7 6 5', in: 'BC', pan: 0.35 },
      { i: 'choir', g: 0.2, play: 'pad', in: 'B' },
      { i: 'bell', g: 0.2, play: '7 . . . 6 . . .|8 . . . . . . .', in: 'IC', pan: 0.4 },
      { i: 'boom', g: 0.4, play: 'o . . . . . . .', in: 'B' },
    ],
  },
  historia: {
    bpm: 62,
    beats: 4,
    form: 'IAB',
    room: 0.62,
    parts: { I: { chords: 'Dm Gm Bb A' }, A: THEME, B: RISE },
    voices: [
      { i: 'piano', g: 0.55, play: 'tune', in: 'A' },
      { i: 'piano', g: 0.24, play: '1 3 5 3', oct: -1 },
      { i: 'strings', g: 0.5, play: 'tune', in: 'B' },
      { i: 'strings', g: 0.28, play: 'pad' },
      { i: 'strings', g: 0.32, play: 'low', oct: -1 },
      { i: 'choir', g: 0.26, play: 'pad', in: 'IB' },
      { i: 'boom', g: 0.4, play: 'o . . .|. . . .', in: 'IB' },
    ],
  },
  ciudad: {
    bpm: 128,
    beats: 3,
    form: 'IABAC',
    room: 0.3,
    parts: {
      I: { chords: 'F C F C' },
      A: {
        chords: 'F C Dm Bb F Gm C C',
        tune: `C5:1 F5:1 A5:1 | G5:1.5 F5:.5 E5:1 | F5:1 A5:1 D5:1 | D5:1.5 F5:.5 Bb5:1 |
          A5:1 G5:1 F5:1 | D5:1 G5:1 Bb5:1 | G5:2 E5:1 | C5:3`,
      },
      B: {
        chords: 'Dm Am Bb F Gm F C C',
        tune: `D5:1 F5:1 A5:1 | A5:1.5 G5:.5 E5:1 | D5:1 F5:1 Bb5:1 | A5:3 |
          Bb5:1 A5:1 G5:1 | A5:1 G5:1 F5:1 | E5:1 G5:1 C6:1 | C6:2 .:1`,
      },
      C: {
        chords: 'Bb C F Dm Bb C F F',
        tune: `D6:1 C6:1 Bb5:1 | C6:1.5 Bb5:.5 G5:1 | A5:1 F5:1 C5:1 | D5:3 |
          D5:1 F5:1 Bb5:1 | G5:1 A5:1 Bb5:1 | A5:1.5 G5:.5 F5:1 | F5:3`,
      },
    },
    voices: [
      { i: 'flute', g: 0.42, play: 'tune', pan: -0.1 },
      { i: 'bell', g: 0.2, play: 'tune', in: 'C', pan: 0.3 },
      { i: 'harp', g: 0.34, play: '4 5 6 7 6 5', pan: 0.3 },
      { i: 'pizz', g: 0.5, play: '1 . .|3 . .', oct: -1 },
      { i: 'pizz', g: 0.24, play: '. c c', pan: -0.3 },
      { i: 'strings', g: 0.18, play: 'pad', in: 'BC' },
      { i: 'frame', g: 0.34, play: 'X . o . x o' },
      { i: 'shaker', g: 0.13, play: 'o x x', in: 'ABC', pan: 0.4 },
    ],
  },
  campo: {
    bpm: 82,
    beats: 4,
    form: 'IAIBCAB',
    room: 0.55,
    parts: {
      I: { chords: 'D G Em A' },
      A: {
        chords: 'D G Bm A G D Em A',
        tune: `F#5:1.5 E5:.5 D5:1 A4:1 | B4:2 D5:1 G5:1 | F#5:3 E5:.5 D5:.5 | E5:4 |
          D5:1.5 B4:.5 G4:1 B4:1 | A4:2 D5:1 F#5:1 | G5:1.5 F#5:.5 E5:1 B4:1 | C#5:2 E5:2`,
      },
      B: {
        chords: 'G A F#m Bm G A D D',
        tune: `B5:2 A5:1 G5:1 | A5:1.5 E5:.5 C#5:2 | A5:1 C#6:1 F#5:2 | F#5:1 D5:1 B4:2 |
          B4:1 D5:1 G5:1.5 F#5:.5 | E5:1 A5:1 G5:1 E5:1 | F#5:4 | .:4`,
      },
      C: { chords: 'Bm G D A Bm G Em A' },
    },
    voices: [
      { i: 'piano', g: 0.5, play: 'tune', in: 'A' },
      { i: 'flute', g: 0.42, play: 'tune', in: 'B', pan: -0.15 },
      { i: 'strings', g: 0.26, play: 'tune', in: 'B', oct: -1 },
      { i: 'harp', g: 0.3, play: '1 3 4 5 7 5 4 3', pan: 0.3 },
      { i: 'strings', g: 0.24, play: 'pad' },
      { i: 'bass', g: 0.2, play: 'low', oct: -1, in: 'BC' },
      { i: 'pizz', g: 0.24, play: '4 . 6 . 5 . 7 .|. 6 . 5 . 4 . .', in: 'C', pan: -0.35 },
      { i: 'shaker', g: 0.1, play: 'o . x . o . x o', in: 'BC', pan: 0.4 },
      { i: 'frame', g: 0.22, play: 'x . . o . . x .', in: 'BC' },
    ],
  },
  noche: {
    bpm: 66,
    beats: 4,
    form: 'IAIB',
    room: 0.7,
    parts: {
      I: { chords: 'Bb F Gm Dm' },
      A: {
        chords: 'Bb F Gm Dm Bb F C C',
        tune: `F5:2 A5:2 | C6:3 A5:1 | Bb5:2 G5:2 | A5:4 | F5:2 D5:1 F5:1 | A5:3 G5:1 | E5:2 G5:2 |
          C5:4`,
      },
      B: {
        chords: 'Dm C Bb Am Dm C Bb A',
        tune: `A4:1.5 D5:.5 E5:1 F5:1 | E5:3 C5:1 | D5:1.5 F5:.5 D5:2 | C5:3 .:1 |
          A4:1.5 D5:.5 E5:1 F5:1 | G5:3 E5:1 | F5:2 D5:2 | C#5:4`,
      },
    },
    voices: [
      { i: 'bell', g: 0.34, play: 'tune', in: 'A', pan: 0.15 },
      { i: 'flute', g: 0.34, play: 'tune', in: 'B', pan: -0.2 },
      { i: 'harp', g: 0.26, play: '1 3 5 6 . . . .|1 3 4 6 8 . . .', pan: -0.3 },
      { i: 'strings', g: 0.2, play: 'pad' },
      { i: 'bass', g: 0.18, play: 'low', oct: -1 },
    ],
  },
  nieve: {
    bpm: 70,
    beats: 4,
    form: 'IAIB',
    room: 0.72,
    parts: {
      I: { chords: 'G D Em Bm' },
      A: {
        chords: 'G D Em Bm G D A A',
        tune: `D5:2 B4:1 D5:1 | A5:3 F#5:1 | G5:1.5 F#5:.5 E5:2 | D5:3 .:1 | B4:2 D5:1 G5:1 |
          F#5:2 A5:2 | E5:2 C#5:1 E5:1 | A4:4`,
      },
      B: {
        chords: 'Em C G D Em C D D',
        tune: `G5:2 F#5:1 E5:1 | E5:3 G5:1 | D5:2 B4:2 | A4:3 .:1 | G5:1 B5:2 A5:1 | G5:3 E5:1 |
          F#5:2 D5:2 | D5:4`,
      },
    },
    voices: [
      { i: 'flute', g: 0.36, play: 'tune', in: 'A', pan: -0.1 },
      { i: 'strings', g: 0.42, play: 'tune', in: 'B' },
      { i: 'bell', g: 0.2, play: '7 5 6 4 8 6 7 5', pan: 0.35 },
      { i: 'harp', g: 0.22, play: '1 . 3 . 4 . 3 .', pan: -0.3 },
      { i: 'choir', g: 0.22, play: 'pad' },
      { i: 'strings', g: 0.2, play: 'low', oct: -1 },
    ],
  },
  desierto: {
    bpm: 94,
    beats: 4,
    form: 'IABA',
    room: 0.42,
    parts: {
      I: { chords: 'D D Eb D' },
      A: {
        chords: 'D Eb D Cm D Eb Cm D',
        tune: `D5:.75 Eb5:.25 F#5:1 G5:1 F#5:1 | G5:1.5 Bb5:.5 G5:1 Eb5:1 | F#5:1 Eb5:.5 D5:.5 D5:2 |
          Eb5:1 D5:.5 C5:.5 G4:1 C5:1 | A5:1.5 Bb5:.5 A5:1 F#5:1 | G5:1 Eb5:1 Bb4:1 Eb5:1 |
          C5:1 Eb5:1 D5:.5 Eb5:.5 C5:1 | D5:4`,
      },
      B: { chords: 'Gm Gm D D Cm Eb D D' },
    },
    voices: [
      { i: 'oud', g: 0.56, play: 'tune' },
      { i: 'oud', g: 0.3, play: '1 . 3 4 . 3 1 .', oct: -1, pan: -0.25 },
      { i: 'flute', g: 0.22, play: 'tune', in: 'A', pan: 0.3 },
      { i: 'strings', g: 0.22, play: 'low', oct: -1 },
      { i: 'strings', g: 0.16, play: 'pad', in: 'B' },
      { i: 'frame', g: 0.46, play: 'X . o x . o X . o x o .|X . o x . x X o x . x o' },
      { i: 'shaker', g: 0.12, play: 'x o o x o o x o', pan: 0.4 },
    ],
  },
  paramo: {
    bpm: 72,
    beats: 4,
    form: 'IAB',
    room: 0.66,
    parts: {
      I: { chords: 'Cm Ab Cm G' },
      A: {
        chords: 'Cm Ab Fm G Cm Ab Fm G',
        tune: `G4:1.5 C5:.5 D5:1 Eb5:1 | Eb5:1.5 D5:.5 C5:2 | Ab4:1 C5:1 F5:1 Eb5:1 | D5:2 B4:2 |
          G4:1.5 C5:.5 D5:1 Eb5:1 | Eb5:1 Ab5:2 G5:1 | F5:2 Ab4:1 C5:1 | B4:4`,
      },
      B: { chords: 'Ab Eb Fm Cm Ab Eb G G' },
    },
    voices: [
      { i: 'strings', g: 0.46, play: 'tune', oct: -1 },
      { i: 'piano', g: 0.24, play: '1 . 3 . 5 . . .|. . 4 . 6 . . .', pan: 0.2 },
      { i: 'choir', g: 0.28, play: 'pad' },
      { i: 'bass', g: 0.26, play: 'low', oct: -1 },
      { i: 'boom', g: 0.5, play: 'x . . . . . o .' },
      { i: 'taiko', g: 0.26, play: '. . . . . . o o|. . . . o . . .', in: 'AB' },
    ],
  },
  mazmorra: {
    bpm: 58,
    beats: 4,
    form: 'IAIB',
    room: 0.85,
    parts: {
      I: { chords: 'Dm Dm Eb Dm' },
      A: {
        chords: 'Dm A Bb A Dm Eb Gm A',
        tune: `A5:2 F5:2 | E5:3 .:1 | D5:2 Bb5:2 | A5:4 | F5:2 E5:1 D5:1 | Eb5:2 G5:2 |
          Bb5:1 A5:1 G5:2 | C#5:4`,
      },
      B: { chords: 'Gm Dm Eb A Gm Dm A A' },
    },
    voices: [
      { i: 'piano', g: 0.36, play: 'tune', pan: 0.2 },
      { i: 'strings', g: 0.34, play: 'low', oct: -1 },
      { i: 'bass', g: 0.24, play: 'low', oct: -1 },
      { i: 'choir', g: 0.22, play: 'pad', in: 'AB' },
      { i: 'bell', g: 0.16, play: '. . . 8 . . . .|. . . . . 6 . .', pan: -0.4 },
      { i: 'boom', g: 0.46, play: 'x o . . . . . .' },
      { i: 'stac', g: 0.16, play: '1 1 . 1 . . 1 .', in: 'B', pan: -0.2 },
    ],
  },
  torre: {
    bpm: 104,
    beats: 4,
    form: 'IABA',
    room: 0.7,
    parts: {
      I: { chords: 'Am F Dm E' },
      A: {
        chords: 'Am F Dm E Am F Dm E',
        tune: `E5:2 A5:1 B5:1 | C6:2 A5:2 | F5:1 A5:1 D6:1 C6:1 | B5:2 G#5:2 | A5:1.5 E5:.5 C5:1 E5:1 |
          F5:2 A5:2 | D5:1 F5:1 A5:1 F5:1 | E5:4`,
      },
      B: { chords: 'F G Am Am F G E E' },
    },
    voices: [
      { i: 'organ', g: 0.34, play: 'tune' },
      { i: 'organ', g: 0.2, play: 'pad', oct: -1 },
      { i: 'stac', g: 0.3, play: '1 3 4 5 4 3 5 4 1 3 4 6 5 4 3 4', pan: 0.2 },
      { i: 'choir', g: 0.26, play: 'pad', in: 'B' },
      { i: 'bass', g: 0.28, play: '1 . . 1 . . 1 .', oct: -1 },
      { i: 'taiko', g: 0.34, play: 'x . . o . . x .', in: 'AB' },
      { i: 'hat', g: 0.1, play: '. x . x . x . x', pan: 0.3 },
    ],
  },
  combate: {
    bpm: 150,
    beats: 4,
    form: 'IABCAB',
    room: 0.28,
    parts: {
      I: { chords: 'Dm Dm Bb C' },
      A: {
        chords: 'Dm Dm Bb C Dm Dm Gm A',
        tune: `A4:1.5 D5:.5 E5:1 F5:1 | F5:.5 E5:.5 D5:3 | D5:1 F5:1 Bb5:2 | G5:1.5 E5:.5 C5:2 |
          A5:1.5 G5:.5 F5:1 E5:1 | F5:3 D5:1 | Bb4:1 D5:1 G5:1 Bb5:1 | A5:2 C#5:2`,
      },
      B: {
        chords: 'Bb C Am Dm Bb C Dm A',
        tune: `D5:2 F5:2 | G5:2 E5:2 | C5:1 E5:1 A5:2 | A5:3 F5:1 | Bb5:2 A5:1 F5:1 | G5:1 E5:1 C6:2 |
          A5:3 F5:1 | E5:2 C#5:2`,
      },
      C: { chords: 'Dm Dm Eb Eb Dm Dm Eb A' },
    },
    voices: [
      { i: 'stac', g: 0.36, play: '1 1 4 1 3 1 4 1 1 1 4 1 3 1 5 1', pan: 0.2 },
      { i: 'bass', g: 0.36, play: '1 1 1 1 1 1 1 1', oct: -1 },
      { i: 'brass', g: 0.44, play: 'tune', in: 'A', pan: -0.1 },
      { i: 'strings', g: 0.52, play: 'tune', in: 'B' },
      { i: 'strings', g: 0.24, play: 'pad', in: 'AB' },
      { i: 'brass', g: 0.3, play: 'c . . . . . c .|c . . c . . . .', in: 'IC', oct: -1 },
      { i: 'choir', g: 0.3, play: 'pad', in: 'BC', from: 0.4 },
      { i: 'piano', g: 0.26, play: '4 . . 5 . . 6 .', in: 'BC', pan: -0.35 },
      {
        i: 'taiko',
        g: 0.56,
        play: 'X . . x . . X . o . X . o o x x|X . . x . . X . o . X . x x x x',
      },
      { i: 'snare', g: 0.28, play: '. . x . . . x .', in: 'ABC' },
      { i: 'hat', g: 0.13, play: 'x o x o x o x o', from: 0.2, pan: 0.3 },
      { i: 'boom', g: 0.5, play: 'X . . . x . . .' },
    ],
  },
  jefe: {
    bpm: 164,
    beats: 4,
    form: 'IABAC',
    room: 0.36,
    parts: {
      I: { chords: 'Cm Cm Ab G' },
      A: {
        chords: 'Cm Ab Fm G Cm Ab Fm G',
        tune: `C5:1 G5:1.5 F5:.5 Eb5:1 | Eb5:1 D5:.5 C5:.5 Ab4:2 | F5:1 Ab5:1.5 G5:.5 F5:1 | G5:2 B4:2 |
          C5:.5 D5:.5 Eb5:1 G5:1 C6:1 | C6:1.5 Bb5:.5 Ab5:2 | F5:1 G5:1 Ab5:1 F5:1 | G5:4`,
      },
      B: {
        chords: 'Ab Bb Gm Cm Ab Bb G G',
        tune: `C5:2 Eb5:2 | D5:2 F5:2 | Bb4:2 D5:2 | Eb5:3 D5:1 | Eb5:2 Ab5:2 | F5:2 Bb5:2 | B5:2 G5:2 |
          D5:4`,
      },
      C: { chords: 'Cm Db Cm Db Fm Fm G G' },
    },
    voices: [
      { i: 'stac', g: 0.38, play: '1 4 1 3 1 4 1 5 1 4 1 3 1 6 5 4', pan: 0.2 },
      { i: 'bass', g: 0.42, play: '1 1 1 1 1 1 1 1', oct: -1 },
      { i: 'brass', g: 0.5, play: 'tune', in: 'A' },
      { i: 'brass', g: 0.34, play: 'tune', in: 'A', oct: -1, pan: -0.25 },
      { i: 'choir', g: 0.5, play: 'tune', in: 'B' },
      { i: 'choir', g: 0.32, play: 'pad', in: 'IAC' },
      { i: 'strings', g: 0.3, play: 'pad', in: 'AB' },
      { i: 'organ', g: 0.2, play: 'pad', in: 'BC', from: 0.4 },
      { i: 'brass', g: 0.34, play: 'c . c . . c . .|c . . c . . c c', in: 'IC', oct: -1 },
      {
        i: 'taiko',
        g: 0.62,
        play: 'X . x X . x X . X . x X . x x x|X . x X . x X . X x X x X x X x',
      },
      { i: 'snare', g: 0.32, play: '. . x . . . x .|. . x . . x x x' },
      { i: 'hat', g: 0.15, play: 'x o x o x o x o', pan: 0.3 },
      { i: 'boom', g: 0.56, play: 'X . x . X . x .' },
    ],
  },
  leyenda: {
    bpm: 140,
    beats: 4,
    form: 'IABACB',
    room: 0.5,
    parts: {
      I: { chords: 'Em C Am B' },
      A: {
        chords: 'Em C G D Em C Am B',
        tune: `B4:1.5 E5:.5 F#5:1 G5:1 | G5:1.5 F#5:.5 E5:2 | D5:1 G5:1 B5:2 | A5:3 F#5:1 |
          B5:1.5 A5:.5 G5:1 F#5:1 | G5:2 C6:2 | C6:1 B5:1 A5:1 E5:1 | F#5:2 D#5:2`,
      },
      B: {
        chords: 'C D Em Em C D B B',
        tune: `E5:2 G5:2 | F#5:2 A5:2 | G5:1 B5:3 | B5:2 E5:2 | C6:2 G5:2 | A5:2 D6:2 | B5:4 |
          D#5:2 F#5:2`,
      },
      C: { chords: 'Em F Em F Am C B B' },
    },
    voices: [
      { i: 'choir', g: 0.5, play: 'tune', in: 'AB' },
      { i: 'brass', g: 0.44, play: 'tune', in: 'AB', oct: -1, pan: -0.2 },
      { i: 'strings', g: 0.46, play: 'tune', in: 'B' },
      { i: 'organ', g: 0.26, play: 'pad', oct: -1 },
      { i: 'choir', g: 0.36, play: 'pad', in: 'IC' },
      { i: 'stac', g: 0.36, play: '1 3 4 3 1 3 5 3 1 3 4 3 6 5 4 3', pan: 0.2 },
      { i: 'bass', g: 0.4, play: '1 . 1 1 . 1 1 1', oct: -1 },
      { i: 'bell', g: 0.22, play: '4 . . . . . . .|. . . . 5 . . .', in: 'IC', oct: -1 },
      {
        i: 'taiko',
        g: 0.62,
        play: 'X . . X . . x . X . . X . x x x|X . . X . . x . X x x X x x X X',
      },
      { i: 'snare', g: 0.28, play: '. . x . . . x .', in: 'AB' },
      { i: 'boom', g: 0.6, play: 'X . . . X . . .' },
    ],
  },
};

/* ---------- reading it ---------- */
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const bend = (s: string) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
/** Number of a note in a keyboard: A4 is 69. */
export function midi(n: string): number {
  const [, l, a, o] = /^([A-G])([#b]?)(-?\d)$/.exec(n)!;
  return STEPS[l] + bend(a) + 12 * (+o + 1);
}
export interface Chord {
  root: number;
  tones: number[];
}
export function chord(n: string): Chord {
  const [, l, a, minor] = /^([A-G])([#b]?)(m?)$/.exec(n)!;
  return { root: (STEPS[l] + bend(a) + 12) % 12, tones: [0, minor ? 3 : 4, 7] };
}
/** Note number `n` going up a chord from its root, which is number one. */
export const climb = (c: Chord, n: number) =>
  48 + c.root + c.tones[(n - 1) % 3] + 12 * Math.floor((n - 1) / 3);

export interface Note {
  i: Instrument;
  /** Beats from the start of the bar, and how long. */
  t: number;
  d: number;
  /** Nothing for drums. */
  n: number;
  g: number;
  pan: number;
}
export interface Tone {
  t: number;
  d: number;
  n: number;
}
export function melody(s: string): Tone[] {
  let t = 0;
  const res: Tone[] = [];
  for (const w of s.split(/[\s|]+/).filter(Boolean)) {
    const [n, long] = w.split(':');
    const d = +long;
    if (n !== '.') res.push({ t, d, n: midi(n) });
    t += d;
  }
  return res;
}
const tunes = new Map<string, Tone[]>();
const heard = (s: string) => {
  let t = tunes.get(s);
  if (!t) tunes.set(s, (t = melody(s)));
  return t;
};
export const barsOf = (t: Track) =>
  [...t.form].reduce((a, p) => a + t.parts[p].chords.split(' ').length, 0);

/** Three voices around the middle of the keyboard, so that chords slide instead of jumping. */
const spread = (c: Chord) =>
  c.tones.map((x) => {
    const n = (c.root + x) % 12;
    return n < 4 ? n + 60 : n + 48;
  });
const FORCE: Record<string, number> = { o: 0.45, x: 0.75, X: 1 };

/** All that sounds in one bar. `heat` is how bad things are, from none to one. */
export function bar(t: Track, at: number, heat = 0): Note[] {
  let n = at % barsOf(t);
  let name = '';
  let chords: string[] = [];
  for (name of t.form) {
    chords = t.parts[name].chords.split(' ');
    if (n < chords.length) break;
    n -= chords.length;
  }
  const c = chord(chords[n]);
  const res: Note[] = [];
  for (const v of t.voices) {
    if ((v.in && !v.in.includes(name)) || (v.from ?? 0) > heat) continue;
    const up = 12 * (v.oct ?? 0);
    const put = (at: number, d: number, key: number, g = 1) =>
      res.push({ i: v.i, t: at, d, n: key + up, g: v.g * g, pan: v.pan ?? 0 });
    if (v.play === 'pad') spread(c).forEach((k) => put(0, t.beats, k));
    else if (v.play === 'low') put(0, t.beats, 48 + c.root - (c.root > 7 ? 12 : 0));
    else if (v.play === 'tune') {
      const from = n * t.beats;
      for (const k of heard(t.parts[name].tune ?? ''))
        if (k.t >= from - 1e-6 && k.t < from + t.beats - 1e-6)
          put(k.t - from, k.d, k.n, k.t === from ? 1 : 0.88);
    } else {
      const ways = v.play.split('|');
      const steps = ways[n % ways.length].split(' ');
      const long = t.beats / steps.length;
      steps.forEach((s, i) => {
        if (s === '.' || s === '_') return;
        let d = long;
        for (let j = i + 1; steps[j] === '_'; j++) d += long;
        const g = i ? (i % 4 ? 0.78 : 0.9) : 1;
        if (isDrum(v.i)) put(i * long, d, -up, FORCE[s]);
        else if (s === 'c') spread(c).forEach((k) => put(i * long, d, k, g));
        else put(i * long, d, climb(c, +s), g);
      });
    }
  }
  // A cymbal opens each part of the loud ones.
  if (!n && t.voices.some((v) => v.i === 'taiko' && v.g > 0.5))
    res.push({ i: 'crash', t: 0, d: 4, n: 0, g: 0.26, pan: 0.2 });
  return res;
}
