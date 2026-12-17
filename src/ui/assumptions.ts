// Plain-language list shown in the app. Source of truth with detail: docs/TOLERANCES_AND_INTERPRETATIONS.md.
export const ASSUMPTIONS: { head: string; body: string }[] = [
  { head: 'Zoning', body: 'Zone ย.9 is what you confirm; the tool has no zoning layer and never verifies it. A result is never "compliant" or "approved".' },
  { head: 'Floor area', body: 'Every modelled floor counts toward the FAR of 7. FAR bonuses are excluded.' },
  { head: 'Heights', body: 'Floor heights are assumptions: condominium 3.2 m, hotel 3.3 m, office 3.8 m, plus a 1.1 m parapet counted in the 2:1 test. High-rise starts at a 23.00 m roof deck.' },
  { head: 'Road width', body: 'The right-of-way (ROW) you enter is your input. The map\'s road widths are drawing widths only, never legal.' },
  { head: 'Several roads', body: 'With more than one road edge the strictest reading is used: the lowest height plane over all road edges.' },
  { head: 'Planned roads', body: 'Road-widening lines are applied only when real geometry is supplied. None is supplied here.' },
  { head: 'Open space around buildings', body: '1 m up to 15 m height and 2 m above is applied on every plot edge, roads included (the stricter reading).' },
  { head: 'Neighbour walls', body: 'Assumed to have openings (2 m setback up to 9 m height, 3 m above). There is no wall model.' },
  { head: 'Hotel', body: 'Treated as residential for the 30% open-space share. Rooms are estimated at 65% of floor area ÷ 32 m².' },
  { head: 'Units and EIA', body: 'Condominium units are estimated at 80% of floor area ÷ 35 m². EIA triggers are shown as obligations to verify, not as failures.' },
  { head: 'Fire lane and permeable space', body: 'A 6 m band around a high-rise or extra-large building is checked for space only. Whether it can be built and planted is for verification.' },
  { head: 'Facts only you can give', body: 'Road continuity to a second road, station distance and road-network tests are your statements and are never shown as verified.' },
  { head: 'Not modelled', body: 'Parking, stairs, lifts, corridors, fire systems, room layouts, structure, basements, water-body setbacks, wide-road permissions. These are never shown as passed.' },
  { head: 'Surrounding buildings', body: 'OpenStreetMap footprints. Heights come from the height tag, from storeys × 3.2 m, or are estimated from building type (marked on the map legend). They are not surveyed.' },
  { head: 'Validation', body: 'Checked with hand-computed cases and a second, independent implementation. Not validated against an approved real project.' },
];
