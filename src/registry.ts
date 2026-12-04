// The list of layers on the map, bottom to top. Adding a layer = one new file
// in src/layers/ plus one line here.
import type { LayerDefinition } from './types.ts';
import { regions } from './layers/regions.ts';
import { power } from './layers/power.ts';
import { roads } from './layers/roads.ts';
import { rail } from './layers/rail.ts';
import { lifts } from './layers/lifts.ts';

export const registry: LayerDefinition[] = [regions, power, roads, rail, lifts];
