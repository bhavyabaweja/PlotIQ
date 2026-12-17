# Regulatory matrix (zone ย.9, concept massing, no discretionary FAR bonuses)

Companion to [RESEARCH_REPORT.md](RESEARCH_REPORT.md). Read that report for interpretation notes and open issues.

**Version 3 (2026-12-17).** Decisions fixed by the owner: zone ย.9; all modelled floors count toward FAR (conservative); no FAR bonuses; stricter reading wherever the multi-road text is unclear; planned-road lines applied **only when their geometry is actually supplied**. Corrections from review are marked **[v3]**. Rule IDs are stable; new rows are O8, S17, S18, E7, E8, and section H.

**Output statuses** (four only): **Pass**, **Fail**, **Requires verification**, **Not applicable**. A design is never labelled "legally compliant". The tool only says "no geometric or threshold rule *that it can check* failed". Anything it cannot check stays "Requires verification" (see section H).

**Abbreviations**
- Plan = Regulation enforcing the Bangkok Comprehensive Plan B.E. 2556, Royal Gazette vol. 130 part 41 ก, 16 May 2556, as amended by BMA Ordinance B.E. 2569 (Gazette vol. 143 special 66 ง, 13 Mar 2569).
- MR55 = Ministerial Regulation No. 55 B.E. 2543, as consolidated through MR 68/2563.
- MR33 = Ministerial Regulation No. 33 B.E. 2535, as amended by MR 50/2540.
- Ord = Bangkok Metropolitan Building Control Ordinance B.E. 2544 (base text read).
- Notation: A = site area (m²); G = total floor area of all storeys of all buildings; O = required uncovered open space; H = building height; W = road right-of-way (เขตทาง); d(p) = perpendicular distance from point p to the opposite boundary of the nearest public road.

**Class column**
- **D**: deterministic from geometry and the clause.
- **D+U**: deterministic once the user supplies the stated input.
- **U**: the user must supply or confirm; tool cannot derive.
- **N**: cannot be verified by the tool; flag only.

**Status column**
- **P**: clause read in primary text. **I**: my interpretation, flagged in the UI. **O**: open question, tool shows an assumption.

## A. Zone, use and definitions

| ID | Rule | Source and clause | Applies when | Formula | Inputs | Class | Status | Validation |
|---|---|---|---|---|---|---|---|---|
| Z1 | Plan in force | Plan ข้อ ๑; Act 2562 §3, §109, §111; BMA Ord. 2569 preamble | Always | None; a displayed disclosure | None | N | P/I | Show date and instrument; re-check the Royal Gazette before launch |
| Z2 | Zone is ย.9 (sub-area ย.9-1 to ย.9-30) | Plan ข้อ ๗, ข้อ ๑๖ | Plot lies wholly in ย.9 | Point-in-polygon of plot against zone polygon | Zone polygon, plot polygon | U | O | Confirm sub-area against the plan annex map by hand; refuse or split if plot straddles zones |
| Z3 | Residential (condo) permitted; hotel, retail, office, etc. permitted unless on the prohibition list | Plan ข้อ ๑๖ list (๑)-(๒๙) | Building type chosen | Lookup of type against list | Building type | D | P | Unit test per prohibited item |
| Z4 | **[v3]** Hotel with **> 80 rooms** (strictly more) needs the ข้อ ๓๖ road qualification **or** ≤500 m from a mass-transit station platform. Exactly 80 rooms or fewer: no gate. **Not decided by ROW width alone** | Plan ข้อ ๑๖ (๘); ข้อ ๓๖; ข้อ ๓๗ | Type = hotel and rooms > 80 | rooms ≤ 80 → Pass; else Pass only if station test passes, otherwise **Requires verification** (road-network test Z7 is user-confirmed, never auto-Pass); Fail only if the user states the network test fails | Rooms, user answers to Z7, platform location | D+U | P | Cases at 80 (no gate), 81 (gate) rooms; ROW 11.9 / 12 m with and without a qualifying continuous road; station 499 / 501 m. **Compare with E2: EIA triggers at ≥ 80 rooms**, so 80 rooms is zoning-free but EIA-flagged |
| Z5 | Retail > 5,000 m² operating area gate | Plan ข้อ ๑๖ (๙) | Type = retail | ≤5,000 pass; 5,000-10,000 needs ROW ≥12 m or station; >10,000 needs ROW ≥16 m or station | Operating area, ROW, station | D+U | P/O | "Operating area" mapping to floor area is open; not in v1 |
| Z6 | Office > 10,000 m² operating area gate | Plan ข้อ ๑๖ (๑๐) | Type = office | >10,000 needs ROW ≥16 m or station | Operating area, ROW, station | D+U | P/O | As Z5 |
| Z7 | **[v3]** Road-qualification test for gate exceptions is a **network** test, not a width test: a plot side ≥ the tier width on a road of the tier ROW, continuous to another public road of the paired ROW (10/8, 12/8, 16/12, 30/16 m), plot within 200/200/300/500 m of that road edge. OSM has no ROW, so the tool cannot decide it | Plan ข้อ ๓๖ (๑)-(๔) | A gate exception is used | Check each clause: frontage length, ROW tier, continuity, distance | Road network and ROW along the access route | U | P/O | Always **Requires verification** unless the user ticks a confirmation per clause; the tool records who confirmed what |
| Z8 | Station distance measured from platform boundary | Plan ข้อ ๓๗ | Any station test | Euclidean distance (plot boundary to platform) ≤ 500 m | Platform polygons | D+U | P | Test with known station and a point at 499/501 m |
| Z9 | FAR ceiling ย.9 | Plan ข้อ ๑๖ (๑), ข้อ ๔ | Always | G ≤ 7 × A | A | D | P | G = 7A exactly passes; hand-computed squares |
| Z10 | FAR applies to the whole parcel, including after later subdivision | Plan ข้อ ๑๖ (๑) | Parcel was "already used" and has been split | G of all resulting parcels combined ≤ 7 × combined A | Parcel history | U | P | Show a warning; cannot be verified |
| Z11 | OSR (open space ÷ total floor area) ≥ 4.5% | Plan ข้อ ๑๖ (๒), ข้อ ๔ | Always | O ≥ 0.045 × G | G | D | P | At G = 7A, O = 0.315A |
| Z12 | ≥50% of open space permeable and plantable | Plan ข้อ ๑๖ (๒) | Always | O_perm ≥ 0.5 × O | Design: planted share | D+U | P | Checklist item |
| Z13 | Roadside open-space strip (ล.๒): ≥2 m planted from ROW line on listed roads; canal strips 3 m / 6 m | Plan ข้อ ๔๐(๑)-(๒) | Plot on a listed road or canal | Setback strip of 2, 3 or 6 m with no buildings (fence, guard house, signage, entrances allowed) | Overlay data | U | P/O | Mark as user-confirmed |
| Z14 | Planned-road land use limited to transport and public benefit | Plan ข้อ ๔๔(๑)-(๗), ข้อ ๔๕ | Plot overlaps a planned road | Remove overlap from buildable area; treat planned line as road boundary (ก, ข widening) | Planned road layer | U | P/I | Overlay check |

## B. Open space and footprint

| ID | Rule | Source and clause | Applies when | Formula | Inputs | Class | Status | Validation |
|---|---|---|---|---|---|---|---|---|
| O1 | Residential open space ≥30% of site | Ord ข้อ ๕๒(1); MR33 ข้อ ๖(1) for high-rise | Residential or any residential use | O ≥ 0.30 × A | A | D | P | Unit test |
| O2 | Residential open space ≥30% of largest storey area | MR55 ข้อ ๓๓(1) | Residential | O ≥ 0.30 × max floor area | Floor areas | D | P | Compute alongside O1; flag the stricter |
| O3 | **[v3]** Non-residential open space ≥10%: of site (Ord ข้อ ๕๒(2); MR33 ข้อ ๖(2)) and ≥10% of the largest storey (MR55 ข้อ ๓๓(2)) | Ord ข้อ ๕๒(2); MR55 ข้อ ๓๓(2); MR33 ข้อ ๖(2) | Type has no residential part | O ≥ max(0.10 × A, 0.10 × largest storey) | A, floor areas | D | P | Mixed use with any residential part reverts to 30% (O1, O2) |
| O4 | **[v3 corrected]** Minimum **required** open space = max of the OSR rule and the type-specific building-law rules. The 30% share applies to residential (including any residential part); the 10% share applies to non-residential. The earlier row wrongly used 30% of the largest floor for non-residential buildings | Derived: Z11, O1-O3 | Always | Residential or mixed with residential: O_req = max(0.045G, 0.30A, 0.30·F_max). Non-residential: O_req = max(0.045G, 0.10A, 0.10·F_max). F_max = largest single storey area | G, A, F_max, type | D | I | At G = 7A the OSR term is 0.315A. Residential: 30% term binds when G < 6.67A. Non-residential: 10% term never binds above G = 2.22A; OSR (4.5% of G) usually dominates |
| O5 | **[v3]** Open-space definition: unroofed; includes ≤1.20 m structures with no cover above. **Actual** open space is measured from the *projection of every floor*, not just the ground storey: any part of any storey above (upper-floor projections, cantilevers, balconies, canopies, roof overhangs) removes the ground beneath it from open space | MR55 ข้อ ๑ ("ที่ว่าง"); MR33 ข้อ ๑; Ord ข้อ ๕(36) | Computing O | C = union over all floors of each floor polygon (outer edge including balconies); O_act = (A − C) clipped to the plot | Massing geometry per floor | D | P/I | Tests: tower with cantilevered upper floors (C larger than ground footprint); podium with open roof terrace over it (terrace does not count as open space) |
| O6 | **[v3]** Covered-area cap: C ≤ A − O_req. This is a hard design constraint | Derived | Always | Fail if O_act < O_req | As above | D | I | Footprint polygon area vs cap, with C from O5 |
| O8 | **[v3]** Required vs actual, and permeable open space. Required minimum open space (O_req, O4) and actual uncovered area (O_act, O5) are different numbers. The plan says ≥50% of "the open space" is permeable and planted. Conservative reading: P_req = 0.5 × O_act (stricter than 0.5 × O_req). Permeable area available = O_act − (paved areas that cannot be permeable: fire lane S9, driveways, parking, ramps, entrances, and any structure counted by the ≤1.20 m rule) | Plan ข้อ ๑๖ (๒) | Always | P_avail = O_act − O_paved; Pass if P_avail ≥ P_req | Paved allocation (fire lane and access from S9/S17 are computed; driveways and parking are user or default inputs) | D+U | P/I | Which base applies (required vs actual) is **unresolved**; show both and mark the less strict as Requires verification. Test: yard larger than the minimum, with and without a fire lane |
| O7 | Open space around buildings ≥1 m (H ≤15 m) or ≥2 m (H >15 m) | Ord ข้อ ๕๕ | Every building | Min gap from building line to plot boundary and between buildings | H, footprints | D | P | Min-distance test |

## C. Setbacks, spacing, high-rise regime

| ID | Rule | Source and clause | Applies when | Formula | Inputs | Class | Status | Validation |
|---|---|---|---|---|---|---|---|---|
| S1 | Road < 6 m: building line ≥3 m from road centre line | MR55 ข้อ ๔๑ ¶1; Ord ข้อ ๕๐ ¶1 | Any building on such a road | Offset = 3 − W/2 from road boundary (if W < 6) | W | D+U | P | Test W = 4, 5.9 |
| S2 | Over 2 storeys or 8 m, ROW < 10 m: ≥6 m from centre line | MR55 ข้อ ๔๑ ¶2(1); Ord ข้อ ๕๐(1) | Building > 2 storeys or > 8 m | Offset = 6 − W/2 | W | D+U | P | Test W = 8 |
| S3 | ROW 10–20 m: ≥ W/10 from road boundary | MR55 ข้อ ๔๑ ¶2(2); Ord ข้อ ๕๐(2) | As S2 | Offset = W/10 | W | D+U | P | W = 10 → 1.0 m; W = 20 → 2.0 m |
| S4 | ROW > 20 m: ≥2 m from road boundary | MR55 ข้อ ๔๑ ¶2(3); Ord ข้อ ๕๐(3) | As S2 | Offset = 2 | W | D+U | P | W = 20.1 |
| S5 | Small-residence exemption (≤3 storeys or ≤10 m, ≤1,000 m²) | Ord ข้อ ๕๐ ¶2 | Concept designs are larger | n/a for this tool | n/a | n/a | P | Not used |
| S6 | Walls with openings ≥2 m (H ≤9 m) or ≥3 m (9<H<23 m) from plot boundary; blank walls closer allowed with limits | MR55 ข้อ ๕๐; Ord ข้อ ๕๔ | Neighbour-facing edges | Offset = 2 or 3 m; for H ≥23 m MR33 ข้อ ๔ overrides with 6 m | H, wall type | D | P | Test at H = 9, 9.01 |
| S7 | Spacing between buildings on one plot: 4/5/6 m by height tier; blank-wall tiers 2–3.5 m; 1 m for two blank walls at 15–23 m | MR55 ข้อ ๔๘(1)-(3) | More than one building (e.g., podium + tower) | Min distance between facing walls per tier | Heights, wall types | D | P | Matrix tests per tier |
| S8 | **[v3]** **High-rise or extra-large** building: all outer parts, above and below ground (foundations excluded), ≥6.00 m from other owners' land and from public roads. Applies when **either** H_deck ≥ 23.00 m **or** the building is extra-large (S12), so an extra-large building under 23 m is still bound | MR33 ข้อ ๑, ข้อ ๔ | High-rise OR extra-large (per building) | Offset = 6 on every edge (max with S1-S6); basement walls included | H_deck, building areas | D | P | Tests: 22.99 m / 9,999 m² (not triggered); 22.99 m / 10,000 m² (triggered); 23.00 m / small area (triggered). The regime is evaluated per building, not per plot |
| S9 | **[v3]** High-rise or extra-large: a **road** with trafficable surface ≥6.00 m wide, free of cover, **around** the building so fire engines can enter and leave easily. Where a local ordinance or other law sets a widening line, width is counted from that line. A 6 m setback does **not** by itself prove a fire lane exists | MR33 ข้อ ๓ | As S8 | Geometric capacity only: an uncovered band of width ≥6 m exists on all sides of the building within the plot; band is one connected ring; band connects to the plot's frontage road. All three are checked by polygon operations | Footprint, plot, frontage edge | D+U | P/I | Tests: building 6 m inside a rectangular plot (ring fits), same building with an L-shaped neighbour notch (ring broken), ring blocked by a required planted strip (S17). Output is **Pass (geometric capacity)** at best. Surface loading, turning radius, gates, barriers and fire-brigade access are never evaluated, so the check lists them as Requires verification |
| S17 | **[v3]** Fire lane conflicts with other uses of the same ground: the lane surface is paved and uncovered. It counts as actual open space (O5) but **not** as permeable planted area (O8), and it cannot overlap the planted roadside strip (Z13) or canal strip | MR33 ข้อ ๓; Plan ข้อ ๑๖ (๒), ข้อ ๔๐ | S9 applies | Lane polygon = ring within the plot; Z13 strip must not be inside the lane unless the user asserts otherwise | Lane geometry, overlay strips | D | I | Test: Z13 strip along the frontage plus lane along the same edge: tool reports the conflict (Requires verification), never auto-Pass |
| S18 | **[v3]** Fire-lane access and continuity: the 12.00 m frontage strip required by S10 must stay free for fire-engine entry (MR33 ข้อ ๒), and the lane (S9) must be reachable from it | MR33 ข้อ ๒, ๓ | As S9 | Frontage strip ∩ footprint = ∅; lane connected to the strip | Frontage edge geometry | D | P/I | Test: tower placed across the entry strip fails |
| S10 | High-rise or extra-large: a plot side ≥12.00 m on a public road with ROW ≥10 m, continuous to another public road with ROW ≥10 m. If the building area (all floors) exceeds 30,000 m², both ROWs ≥18 m. The 12 m strip must stay free for fire engines | MR33 ข้อ ๒ | As S8 | Edge length ≥12 on a road of ROW ≥ threshold; continuity is a user-confirmed network fact | W of both roads, edge length, continuity | D+U | P | Edge 11.99 / 12.0 m; area 30,000 / 30,001 m². Continuity is always **Requires verification** unless user-confirmed |
| S11 | High-rise or extra-large FAR ≤ 10 | MR33 ข้อ ๕ | As S8 | G ≤ 10A (never binds under ย.9's 7:1) | A | D | P | Display only |
| S12 | **[v3]** Extra-large = a **single building** (หลังเดียวกัน) with total area of all floors, or any one floor, ≥10,000 m². Triggers S8, S9, S10, S11 and the MR33 fire and ventilation chapters even when H < 23 m. Two separate buildings each below 10,000 m² on one plot do not trigger it, but FAR (Z9, S11) is summed over the plot | MR33 ข้อ ๑ | Always | Σ floors of the building ≥ 10,000 or max floor ≥ 10,000 | Building boundaries and floors | D | P | Boundary tests at 9,999.99 and 10,000.00 m²; one tower vs two towers |
| S13 | Plot not on a public road: front open space 6 m (>2 storeys), 12 m (>3 storeys), continuous length ≥ perimeter/6, linked to a 6 m road | Ord ข้อ ๕๒(6) | Plot has no frontage on a public road | As stated | Frontage status | D+U | P | Cases |
| S14 | Plot on a public road: building line along the road >1/8 of perimeter and within 20 m of the road | Ord ข้อ ๕๓ | Plot on a public road | Frontage length check | Footprint | D | P | Cases |
| S15 | Water-body setback 3 m (<10 m wide), 6 m (≥10 m), 12 m (lakes, sea) | MR55 ข้อ ๔๒ | Plot adjoins water | Offset from water edge | Water geometry, width | U | P | User tags edge |
| S16 | Corner splay (fence or wall) ≥4 m at roads 3–8 m wide and corner angle <135° | MR55 ข้อ ๕; Ord ข้อ ๕๑ | Corner plot | Chamfer | Road widths, angle | D+U | P | Geometry check |

## D. Height

| ID | Rule | Source and clause | Applies when | Formula | Inputs | Class | Status | Validation |
|---|---|---|---|---|---|---|---|---|
| H1 | Height ≤ 2 × perpendicular distance to opposite boundary of the nearest public road | MR55 ข้อ ๔๔ ¶1; Ord ข้อ ๔๙ ¶1 | Every point of the building | h(p) ≤ 2·d(p); envelope is a plane per road | Road geometry and ROW | D+U | P/I | Point tests on a plane; check slope 2:1 |
| H2 | Two roads of unequal width, ≤60 m apart, width along wider road ≤60 m: use the wider road | MR55 ข้อ ๔๕ | As stated | d from wider road's opposite boundary | Both ROWs, spacing | D+U | P | Case tests |
| H3 | Corner plot, unequal roads: wider road for height; length along the narrower road ≤60 m (≤15 m for row houses) | MR55 ข้อ ๔๖ | Corner plot | As H1 plus length check | Both ROWs | D+U | P | Case tests |
| H4 | Road ≥80 m wide within 100 m, with access ≥12 m: use widest road | Ord ข้อ ๔๙ ¶2 | As stated | d from that road | Road data | U | P | Rare; flag only |
| H5 | Height measured vertically from road or ground level to highest part; separate roof "other constructions" excluded | MR55 ข้อ ๔๔ ¶2-3 | H1 | h includes parapets but not separate roof buildings | Massing | D | P | Test with roof plant |
| H6 | High-rise threshold uses height to roof deck floor | MR33 ข้อ ๑; Ord ข้อ ๕(110) | S8 trigger | H_deck | Massing | D | P | Keep two heights |
| H7 | Planned-road line used as road boundary for "ระยะต่าง ๆ" (ก, ข widening) | Plan ข้อ ๓๖ ¶3 | Plot on planned widening | Move opposite boundary by planned ROW | Planned road layer | U | P/I | Flag as likely |
| H8 | Multi-road rule beyond H2-H3 (3+ roads, roads >60 m apart) | Not stated | n/a | Compute literal and min-over-roads, default to stricter | Road data | U | O | Show which binds |

## E. Use thresholds, EIA and non-geometric flags

| ID | Rule | Source and clause | Applies when | Formula | Inputs | Class | Status | Validation |
|---|---|---|---|---|---|---|---|---|
| E1 | **[v3]** EIA is evaluated **per design**: multi-family residential ≥80 units or ≥4,000 m² usable area | MNRE notification B.E. 2566, Annex 4 ลำดับ ๓๑ (gazette 5 Jan 2567, p.263) | Type = condo | units ≥ 80 OR usable ≥ 4,000, using that design's own unit count and area | Units from the design, usable area proxy | D+U | P/O | "Usable area" (พื้นที่ใช้สอย) definition not captured: use GFA as a conservative proxy, mark the result **Requires verification** whenever the proxy is within 15% of 4,000 m² or units are within 10% of 80; elsewhere Pass/Fail on the threshold |
| E2 | **[v3]** EIA, hotel: **≥ 80 rooms** (inclusive) or ≥4,000 m² usable, per design. Note the zoning gate Z4 is **> 80** | Same, ลำดับ ๓๐ | Type = hotel | rooms ≥ 80 OR usable ≥ 4,000 | Rooms, area | D+U | P/O | Tests at 79, 80, 81 rooms: EIA flagged from 80; zoning gate from 81 |
| E3 | **[v3]** EIA, high-rise or extra-large building (per design) that is retail, wholesale, private office, or near river, sea or national or historical park | Same, ลำดับ ๒๗ (p.262) | Type = office or retail; or location flag | H_deck ≥ 23 OR S12 triggered | H_deck, building areas, location | D+U | P | Test boundaries per design. Location tests (27.1) are user-supplied, otherwise Requires verification |
| E4 | Large building definition (area >2,000 m², or H ≥15 m with area >1,000 m²) | MR55 ข้อ ๑ | Always | As stated | H, G | D | P | Non-geometric design rules apply |
| E5 | **[v3]** Residential unit ≥20 m², bedroom ≥8 m² and ≥2.5 m wide, corridor ≥1.50 m. The massing does **not** lay out rooms, so these are **never marked Pass**. Status: Requires verification (unit count is an estimate derived from an assumed average unit area) | MR55 ข้อ ๑๙, ๒๐, ๒๑ | Type = condo | Unit count estimate = efficiency × GFA ÷ assumed unit area; labelled "estimate" | Assumed efficiency and unit size | U | P | Checklist line shows the assumption; no room-level claim |
| E6 | **[v3]** Parking minimums, stairs, lifts, corridors, fire systems and egress. Parking requirement not located (O). The massing does not generate these. **Requires verification**, never Pass | Not researched | n/a | Not modeled | n/a | N | O | State clearly in UI |
| E7 | **[v3]** Internal room dimensions, daylight, ventilation, ceiling heights, refuge floors, structural and MEP | MR55 various, MR33 ข้อ ๗-๑๐ | Always | Not modeled | n/a | N | O | Single checklist group "Not assessed by massing" with status Requires verification |
| E8 | **[v3]** Basement presence: MR33 ข้อ ๔ includes below-ground parts in the 6 m clear zone. If the design includes basements the footprint of the basement must also satisfy S8 | MR33 ข้อ ๔ | High-rise or extra-large with basement | Basement polygon ⊂ plot eroded by 6 m | Basement polygon (default: none modelled; flagged) | D+U | P | If basements are not modelled the status is Requires verification, not Pass |

## F. Things the tool cannot verify

| ID | Item | Why |
|---|---|---|
| N1 | Zone of a specific plot | No authoritative machine-readable layer confirmed |
| N2 | True ROW and planned road lines | OSM has no ROW; planned lines come from the plan annex |
| N3 | Neighbouring building heights | OSM and Overture height data sparse; estimates only |
| N4 | Deed boundaries, easements, ownership | Out of scope |
| N5 | BMA practice for counting parking and basements toward FAR | No text found |
| N6 | Amendments after the texts read | Royal Gazette not searchable from here |
| N7 | Whether a design would be **approved** | Reviewers use judgement and documents the tool does not have |

## G. Validation plan (proposed)

1. **Unit tests per row** above at both sides of each boundary value (for example H = 22.99 and 23.00; G = 9,999 and 10,000; W = 9.99 and 10).
2. **Property tests** on random polygons (convex, concave, with notches): the buildable area is always inside the plot; every edge is at least its required offset; floor areas sum to G; no design exceeds any limit.
3. **Hand calculation set** (spreadsheet, outside the tool): at least five plots (square, rectangle, L, corner, flag) with expected O*, covered cap, setbacks and height envelope, independently computed.
4. **Real-plot check:** compare against a public EIA report for an approved ย.9 condo (site area, GFA, height, OSR). **Not yet located** (open item).
5. **Listing plausibility check only:** a Sukhumvit plot listing gave A = 2,393.6 m², FAR 8 (ย.10-8) and a "23 m height limit"; the model should give G ≤ 19,148.8 m². The listing is marketing material, so it does not validate rules.

## H. Compliance status model [v3]

Four statuses per check, per design: **Pass**, **Fail**, **Requires verification**, **Not applicable**.

| Status | Meaning | Examples |
|---|---|---|
| **Pass** | The tool computed the rule from geometry and inputs and the design satisfies it | Z9 FAR, O6 covered-area cap, H1 height envelope, S6 setbacks |
| **Fail** | The tool computed the rule and the design violates it, or a user-stated fact violates it | G > 7A; floor above the 2:1 envelope |
| **Requires verification** | The rule applies but one input cannot be established by the tool, the interpretation is open, or the design does not carry the detail needed | Z4 road-network test, S9 fire-lane engineering, E5-E7, O8 permeable base, EIA near thresholds, any user-confirmed zoning |
| **Not applicable** | The rule's trigger condition is false for this design | S8-S11 for a 20 m building of 5,000 m²; Z4 for ≤80 rooms; E3 for a condo |

Rules for the roll-up banner:
1. Any Fail → "Does not satisfy modelled rules".
2. No Fail but any Requires verification → "No modelled rule violated. N items require verification". The banner never says "compliant", "legal" or "approved".
3. Zone not confirmed by the user → the whole design is capped at Requires verification at the banner level and per-rule results are labelled "assuming zone ย.9".
4. Planned-road geometry is applied only when a layer or user-drawn line is supplied. If none is supplied, H7 and Z14 show **Requires verification** ("planned road lines not provided"), and the 2:1 height rule uses the existing road boundary.
5. Multi-road ambiguity (H8): the stricter of the literal and min-over-roads results is used; the other is shown.

Never a Pass without a check behind it: every Pass is produced by a function with a test (section G).
