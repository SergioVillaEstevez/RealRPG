import { KORVUS } from './guise-korvus';
import { NIVARA } from './guise-nivara';
import { RHAZ } from './guise-rhaz';
import { SOLARION } from './guise-solarion';
import { VESPERA } from './guise-vespera';
import { ZHAREK } from './guise-zharek';
import type { Warrior } from './smith';

/** Everybody that can answer a wish. */
export const WARRIORS: Warrior[] = [RHAZ, NIVARA, ZHAREK, VESPERA, SOLARION, KORVUS];
