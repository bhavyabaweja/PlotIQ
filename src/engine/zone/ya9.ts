// Zone ย.9 constants, each with its source. Values read from the Gazette text; see
// docs/REGULATORY_MATRIX.md and docs/RESEARCH_REPORT.md. Changing a value here changes every rule.
export const YA9 = {
  id: 'ya9',
  far: { max: 7, source: 'Plan B.E. 2556 ข้อ ๑๖ (๑), ข้อ ๔ (Gazette vol. 130 part 41 ก, 16 May 2556)' },
  /** OSR = open space / total floor area >= 4.5 %. Expressed as parts per thousand for exact integer tests. */
  osrPerMille: { min: 45, source: 'Plan B.E. 2556 ข้อ ๑๖ (๒), ข้อ ๔' },
  openSpaceShare: {
    residentialPct: 30,
    nonResidentialPct: 10,
    source: 'Bangkok Building Ordinance 2544 ข้อ ๕๒(1)-(2); MR 55/2543 ข้อ ๓๓; MR 33/2535 ข้อ ๖',
  },
  permeablePct: { min: 50, source: 'Plan B.E. 2556 ข้อ ๑๖ (๒)' },
  highRiseM: 23,
  extraLargeM2: 10_000,
  highRiseSetbackM: 6,
} as const;
export const DISCLOSURE =
  'Rules from the Bangkok Comprehensive Plan B.E. 2556 as amended by BMA Ordinance B.E. 2569 (Gazette 13 Mar 2026). A replacement plan is expected around 2027. Zoning is not verified by this tool.';
