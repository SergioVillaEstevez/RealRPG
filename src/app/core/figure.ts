import { Kit, Look } from './models';
import { AURAS, EYES, HAIR_COLORS, SKINS } from './rules';

/** For each cut that used to be drawn, the closest one there is now: see CUTS and HAIRS. */
const HAIR = {
  a: [3, 1, 0, 1, 4, 1, 1, 0, 1, 3, 4, 4, 3, 0, 0, 1, 3, 4, 1, 0],
  b: [1, 7, 5, 8, 4, 2, 5, 6, 1, 8, 4, 5, 6, 5, 5, 1, 1, 6, 7, 4],
};
/** Which pieces a look is made of. The first characters were drawn: theirs come from what they had. */
export function piecesFor({ body, kit, hair, nose = 0, jaw = 0, mouth = 0 }: Look): Kit {
  if (kit) return kit;
  return {
    face: (nose + jaw) % (body === 'a' ? 4 : 8),
    suit: mouth % (body === 'a' ? 3 : 8),
    hair: HAIR[body][hair] ?? HAIR[body][0],
  };
}
/** The one that whoever arrives finds in the mirror. */
export const FIRST_LOOK: Look = {
  body: 'a',
  hair: 0,
  hairColor: HAIR_COLORS[0],
  skin: SKINS[0],
  aura: AURAS[0],
  eyes: EYES[0],
  kit: { face: 0, suit: 2, hair: 0 },
};
