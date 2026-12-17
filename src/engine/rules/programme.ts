// Programme assumptions: the massing does not lay out rooms, so unit and room counts are ESTIMATES from floor area (matrix E5).
// They are configurable assumptions, shown in the UI, never legal values.
export const PROGRAMME = {
  condo: { efficiency: 0.8, unitM2: 35, label: 'estimated units: 80% of floor area is saleable, 35 m2 per unit' },
  hotel: { efficiency: 0.65, unitM2: 32, label: 'estimated rooms: 65% of floor area is guest rooms, 32 m2 per room' },
} as const;

export function unitsEstimate(type: 'condo' | 'hotel' | 'office', totalM2: number): number {
  if (type === 'office') return 0;
  const p = PROGRAMME[type];
  return Math.floor((p.efficiency * totalM2) / p.unitM2);
}

/** Storey heights (floor to floor) per type: configurable assumptions, not legal values (user decision). */
export const FLOOR_HEIGHT_M = { condo: 3.2, hotel: 3.3, office: 3.8 } as const;
export const PARAPET_M = 1.1;
