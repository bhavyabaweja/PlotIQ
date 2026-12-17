import type { Pt } from '../geo/crs';

/** Four statuses only (decision D-10). Nothing in the engine ever emits "compliant" or "verified". */
export type Status = 'pass' | 'fail' | 'requires_verification' | 'not_applicable';
export type BuildingType = 'condo' | 'hotel' | 'office';

/** Zoning is never "verified" by this tool. The user may confirm it (D-9, D-24). */
export type ZoneConfirmation = 'unconfirmed' | 'user-confirmed';
export interface ZoneState { id: 'ya9'; confirmation: ZoneConfirmation; subArea?: string }

export type EdgeRole = 'road' | 'neighbour';
export interface EdgeSpec {
  role: EdgeRole;
  /** Right-of-way width in metres (เขตทาง). Required for road edges. A user input, never inferred. */
  rowM?: number;
  /** Planned road boundary line. Applied ONLY when real geometry is supplied (D-3). */
  planned?: { a: Pt; b: Pt };
}
export interface Plot {
  /** Open ring, snapped to mm, counter-clockwise. edges[i] runs ring[i] -> ring[i+1]. */
  ring: Pt[];
  edges: EdgeSpec[];
  /** Twice the plot area in mm^2 (exact integer). */
  a2: number;
}

export interface Floor {
  /** 1 = first storey above ground. */
  level: number;
  z0M: number;
  /** Top of this floor's slab, metres above ground. */
  z1M: number;
  /** Simple rings, one per separate polygon of this floor (no holes; use concave rings for courtyards). */
  rings: Pt[][];
}
export interface Building { id: string; floors: Floor[] }
export interface Design {
  id: string;
  name: string;
  type: BuildingType;
  buildings: Building[];
  /** Parapet height counted in the 2:1 test, excluded from the roof-deck height (assumption, configurable). */
  parapetM: number;
}

/**
 * Facts only the user can supply. Each is optional; unknown means "requires verification", never an assumed pass.
 * Nothing here is verified by the tool (D-24).
 */
export interface Facts {
  /** Z7: a plot side on a road of the required tier, continuous to the paired road, within the tier distance. */
  roadNetworkQualifies?: boolean;
  /** Z4/Z8: plot within 500 m of a mass-transit station platform. */
  stationWithin500m?: boolean;
  /** S10: the frontage road is continuous to a second public road. */
  continuousToSecondRoad?: boolean;
  /** S10: right-of-way of that second road (m). */
  secondRoadRowM?: number;
  /** E3: near a river, the sea, or a national or historical park. */
  nearRiverOrPark?: boolean;
}

export interface CheckResult {
  ruleId: string;
  /** Distinguishes separately reported parts of one rule, e.g. S10 'frontage' and 'continuity'. */
  part?: string;
  title: string;
  status: Status;
  message: string;
  citation: string;
  measured?: number;
  limit?: number;
  unit?: string;
  edge?: number;
  buildingId?: string;
}

export interface BuildingClass {
  buildingId: string;
  storeys: number;
  hDeckM: number;
  hTopM: number;
  totalA2: number;
  maxFloorA2: number;
  highRise: boolean;
  extraLarge: boolean;
  regime: 'L' | 'H';
  /** More than 2 storeys or more than 8 m: triggers the road setback table (MR55 ข้อ ๔๑ ¶2). */
  tall: boolean;
}
