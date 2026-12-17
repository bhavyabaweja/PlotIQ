# Bangkok plot-feasibility tool: research report v2 (second pass)

Updated 2026-12-16. Scope: zone ย.9 (provisional), concept massing for a plot drawn by the user. Discretionary FAR bonuses are **excluded** from the first build (your decision). No application code written.

Companion file: [REGULATORY_MATRIX.md](REGULATORY_MATRIX.md) (rule-by-rule source, condition, formula, inputs, validation).

**Evidence labels**
- **[PRIMARY]**: I read the clause myself. For text PDFs I extracted the Thai text locally; for image-encoded gazette PDFs I read the rendered page.
- **[SECONDARY]**: news, a professional-body page, a law-website reproduction or a listing.
- **[INTERPRETATION]**: my reading of the law.
- **[OPEN]**: not verified.

Local copies: `research\txt\` (regulation texts), `research\txt2\` (Act 2562, BMA ordinance 2569, EIA notification), `research\img\` (rendered gazette pages).

---

## 0. What changed since v1 (and what I got wrong or left open)

| # | v1 position | v2 finding |
|---|---|---|
| 1 | Plan validity [OPEN]; five-year term might have lapsed in 2018 | **Resolved with high confidence.** The BMA itself amended the 2556 regulation on 13 Mar 2026 (see 1.1), so the plan is in force. v1's worry came from the "สิ้นอายุ 15 พ.ค. 61" label on a secondary index; that label is superseded by the 2015 and 2019 statutes. |
| 2 | "The BMA plan is a ministerial regulation" | Since the 2019 Act, changes are made by **BMA ordinance (ข้อบัญญัติ)**. A new amending ordinance exists (2569) and changes the **prohibited-factory wording in ย.9 (ข้อ ๑๖)**, so v1's ย.9 prohibition list must be read as amended. FAR and OSR are untouched. |
| 3 | Road width ambiguous (right-of-way vs paved) | **Partly resolved.** Bangkok Ordinance ข้อ ๕(4) defines "เขตทาง" as the full width between land boundaries on both sides, including carriageway, footpath, planting strip and ditches. |
| 4 | Height rule geometry unresolved | The 2:1 rule gives a **continuous sloping envelope**, not steps (3). Two different height-measurement definitions exist in the same law set (trap). |
| 5 | FAR floor area counting [OPEN] | Textual reading: all floors count, including basements and parking, except what the text excludes. Still not confirmed against BMA practice. |
| 6 | EIA thresholds not researched | **Found** (6). A condo of 80 units or 4,000 m² usable area needs an EIA. Almost every design the tool produces will trip this. |
| 7 | Overlays not researched | New: planned-road widening (ข้อ ๓๖, ๔๔-๔๕) and open-space strips (ข้อ ๔๐) can shrink or reshape the buildable plot. |
| 8 | "Station distance measured to platform boundary" | Confirmed (ข้อ ๓๗). |
| 9 | I said ย.9 has "29 prohibitions" | Still right, but item (๑) is now different. |

Contradictions I found and how I handled them:
- ASA's index (https://asa.or.th/mr-cp/) lists the 2556 regulation as expiring 15 May 2561 with no extension, yet the same page's header says plans issued since 9 Sep 2558 have no end date and entry 1.1ก lists the 2569 BMA ordinance amending it. The statutes resolve this (1.1).
- Listings for Sukhumvit 63 describe the same area as "brown ย.9-19", "orange ย.9" and, elsewhere, "red". Listings are unreliable evidence of zoning (6).

---

## 1. Is the 2556 plan legally effective? (task 1)

### 1.1 Chain of authority

| Step | Instrument and clause | Label |
|---|---|---|
| a | Regulation enforcing the Bangkok Comprehensive Plan B.E. 2556, ข้อ ๑: "ใช้บังคับได้มีกำหนดห้าปี"; Royal Gazette vol. 130 part 41 ก, 16 May 2556, p.1 (https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf) | PRIMARY |
| b | Town Planning Act (No. 4) B.E. 2558 (in force 9 Sep 2015; Royal Gazette vol. 132 part 86 ก, 8 Sep 2558): มาตรา ๑๐ rewrites the old §26 so a plan is enforced by ministerial regulation with a five-year review rather than a fixed term; มาตรา ๑๔ lets regulations already in force continue until a new one is issued | SECONDARY (hydrolaw.thaiwater.net reproduction; clause text truncated at "จนกว่าจะมีกฎกระทรวง...") |
| c | Town Planning Act B.E. 2562, Royal Gazette vol. 136 part 71 ก, 29 May 2562, pp.27-70 (https://download.asa.or.th/03media/04law/cpa/cpa62.pdf): มาตรา ๒ (in force 180 days after publication, so about 25 Nov 2019); มาตรา ๓ repeals the 2518 Act and its amendments including No. 4 of 2558; มาตรา ๑๐๙ keeps instruments issued under the old Act in force unless they conflict; **มาตรา ๑๑๑**: a ministerial regulation enforcing a comprehensive plan that "ยังมีผลใช้บังคับอยู่" before the Act "ให้มีผลใช้บังคับได้ต่อไปจนกว่าจะมีประกาศกระทรวงมหาดไทยหรือข้อบัญญัติท้องถิ่น" for the same area; **มาตรา ๑๑๑ วรรคสอง**: until then, amending or repealing such a regulation may be done by MOI announcement or local ordinance | PRIMARY |
| d | **BMA Ordinance "ให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. ๒๕๖๙"**, signed 18 Feb 2569, Royal Gazette vol. 143 special part 66 ง, pp.40-45, 13 Mar 2569. Its preamble says it amends the "กฎกระทรวงให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. ๒๕๕๖" under Act 2562 §33 para 1 and **§111 para 2**. It takes effect the day after publication (ข้อ ๒) | PRIMARY (read from rendered pages) |

- **Conclusion [INTERPRETATION, high confidence]:** the 2556 regulation, as amended by the 2569 ordinance, is the operative plan in Dec 2026. The Bangkok Governor's own instrument treats it as live.
- **Residual risk:**
  - **[OPEN]** I have not read the gazette text of Act No. 4 §14, so whether the regulation counted as "ยังมีผลใช้บังคับอยู่" on 25 Nov 2019 after its nominal 2018 expiry rests on the chain in b plus the BMA's own conduct in d.
  - **[OPEN]** I could not confirm whether a Royal Gazette extension notice exists. None was found.
  - The 4th revision is **not** enacted. The Nation (3 Feb 2026) says promulgation is expected around mid-2027; ASA's index (updated 22 Oct 2569) shows no replacement. Source: https://www.nationthailand.com/news/general/40062056
- **Tool disclosure to display:** "Rules from the Bangkok Comprehensive Plan B.E. 2556 as amended by BMA Ordinance B.E. 2569 (Gazette 13 Mar 2026). A replacement plan is expected around 2027."

### 1.2 What the 2569 ordinance changes (all six pages read)
- Rewrites the first item of the "prohibited uses" clause for zones ข้อ ๙ to ๒๒ (ย.1 to พ.5) and ข้อ ๒๙-๓๐ (factories: allowed only if on the annex list, not a nuisance or polluter, and with an operating area cap).
  - For **ย.9 (ข้อ ๑๖)**: the factory carve-out now reads "ไม่เกิน ๕๐๐ ตารางเมตร และโรงงานลำดับที่ ๙๐ ตามบัญชีท้ายข้อบัญญัติ" (replacing the older wording).
- Adds ข้อ ๓๓/๑: public health and medical land use run by state bodies is not bound by the zone use limits in ข้อ ๘-๓๒.
- Adds factory item ๙๐ (water supply and treatment plants) to the annex; replaces item ๗๖(๑).
- **Does not touch** FAR, OSR, road conditions, bonuses or open-space overlays.

---

## 2. Amendments to the building rules (task 2)

| Instrument | What I read | Amendment status |
|---|---|---|
| MR No. 55 (2543) | ASA consolidation "a1_bcmr55-63", current through **MR No. 68 (2563, gazetted 3 Dec 2020)**. Amendment history in its own footnotes: 58/2546, 61/2550, 66/2559, 68/2563 | **[PRIMARY]** through 2563. **[OPEN]** any regulation after MR 68: I found none, but could not search the Royal Gazette. |
| MR No. 33 (2535) | Two ASA copies: "mr35-33-upd69" and "a3_bcmr33-64". Footnotes in the text I read show amendments by MR 42/2537 and MR 50/2540. I did not diff the two copies | **[PRIMARY]** as consolidated by ASA. Whether later amendments exist beyond the copies: **[OPEN]**. |
| Bangkok Building Control Ordinance 2544 | ASA copy "bb44-03". The file I extracted carries only the original preamble. It records **no** amendment notes | **[OPEN, material]** I cannot say whether clauses ๔๙-๕๕ were later amended. |
| Relation between the ordinance and the ministerial regulations | Not read (Act 2522 §§8-9) | **[OPEN]** Treat both as binding and apply the stricter result. |
| New in-force instruments found | The 2569 zoning ordinance above (zoning, not building law) | n/a |

Searches for "MR 69 to 72" returned only blogs, not instruments. I am not asserting any exist.

Wording conflicts between sources:
- A secondary blog (stableinter.com) says 9-23 m buildings need a setback of "1/2 of height" from boundaries. The regulations I read say **2 m (≤9 m) or 3 m (9-23 m) for walls with openings** (MR 55 ข้อ ๕๐; Ordinance ข้อ ๕๔), and a 6 m all-round rule for buildings of 23 m or more (MR 33 ข้อ ๔). The "1/2 of height" figure does not appear in any text I read. Not used.

---

## 3. The height rule: formula and geometry (task 3)

### 3.1 Text [PRIMARY]
- **MR 55 ข้อ ๔๔ ¶1:** "ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกินสองเท่าของระยะราบ วัดจากจุดนั้นไปตั้งฉากกับแนวเขตด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด" (Gazette 7 Aug 2543, vol. 117 part 75 ก)
- **Bangkok Ordinance 2544 ข้อ ๔๙** repeats it, adding: if the building is on or within 100 m of a public road at least 80 m wide, with access of at least 12 m, the height is computed from the widest road.
- **MR 55 ข้อ ๔๔ ¶2:** height is measured vertically from road level or ground level to the highest part of the building. For gabled or hipped roofs, to the top of the top-storey wall.
- **MR 55 ข้อ ๔๔ ¶3** (added by MR 68/2563): "other constructions" that are buildings and sit on the roof or deck are **not** counted.
- **MR 55 ข้อ ๔๕:** a building between two roads of unequal width, roads ≤60 m apart and building width along the wider road ≤60 m: at any point, height ≤ 2 × the shortest perpendicular distance to the opposite boundary of the **wider** road.
- **MR 55 ข้อ ๔๖:** corner building on two unequal roads: same wider-road rule, and the length along the narrower road must be ≤60 m (≤15 m for row houses).

### 3.2 Geometric interpretation [INTERPRETATION]
Define, for a point p of the building, d(p) as the perpendicular distance from p to the opposite boundary of the nearest public road. Then the limit is h(p) ≤ 2·d(p).

- **Does d vary across the building? Yes.** d grows linearly as p moves away from the road, so the permitted height rises by 2 m per metre moved back. Over a straight road the envelope is a **single inclined plane** (a "sloping" envelope). It is not stepped by law; a stepped massing is just how a designer fits under the plane.
- **At the front building line:** d = road width W + setback s, so the cap there is 2(W + s). Example: W = 12 m, s = 2 m gives 28 m. A secondary example in the search results used an 18 m road plus a 6 m setback to get 48 m (tooktee.com, SECONDARY).
- **Opposite boundary:** the road's far edge, treated as a line. Where the far edge is irregular, d is measured to the nearest boundary line. Whether the foot of the perpendicular must lie on the boundary segment is **not stated [OPEN]**.
- **Several roads:** the clause says "the nearest road to the building". Literally, each point uses the nearest road only. A stricter reading takes the minimum over all roads. ข้อ ๔๕ and ๔๖ settle the two-road case in favour of the **wider** road when their conditions hold. For three or more roads and for roads more than 60 m apart, the text is silent **[OPEN]**. I recommend computing the literal rule and the minimum-over-roads rule and showing which one binds, with the stricter as the default.
- **Which "road width"?** Ordinance ข้อ ๕(4) defines เขตทาง as the full width between land boundaries. MR 55 does not define road width, but its high-rise cousin (MR 33 ข้อ ๒) uses "เขตทาง". Use ROW everywhere.
- **Planned widening:** for planned roads of type ก (12 m) and ข (16 m) that widen existing roads, plan ข้อ ๓๖ ¶3 says the planned ROW line is to be treated as the road boundary "สำหรับใช้ในการกำหนดแนวอาคารและระยะต่าง ๆ ตามกฎหมายว่าด้วยการควบคุมอาคาร" (for fixing building lines and the various distances under the building control law). **[INTERPRETATION]** "ระยะต่าง ๆ" plausibly includes the 2:1 height distance, since it is a distance under that law, but the text does not name the height rule. Treat as likely applicable and flag it. **[OPEN]**

### 3.3 Two measurement conventions (trap)
- **For the 2:1 rule:** to the highest part, excluding separate roof structures (MR 55 ข้อ ๔๔ ¶2-3).
- **For the 23 m high-rise threshold:** from ground to the **roof deck floor** (พื้นดาดฟ้า); for gabled roofs, to the top of the highest wall (MR 33 ข้อ ๑; Ordinance ข้อ ๕(110); MR 55 ข้อ ๑ for "large building").
- A tower with a 3 m rooftop machine room can sit under 23 m by one measure and over it by the other. The tool should hold both heights.

---

## 4. FAR, OSR, building-law open space and footprint (task 4)

### 4.1 Definitions and denominators [PRIMARY]

| Quantity | Source | Definition | Denominator or base |
|---|---|---|---|
| FAR | Plan ข้อ ๔ (p.2) | "อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน": total floor area of all floors of all buildings ÷ site area | Site = "พื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร": the land parcel(s) submitted for the permit, one or several contiguous deeds (MR 33 ข้อ ๑, added by MR 50/2540) |
| Floor area (พื้นที่อาคาร) | MR 33 ข้อ ๑; Ordinance ข้อ ๕(62) | Floor of each storey usable by people, within the outer edge of beams or walls, **including balconies**; excludes the roof deck and external stairs outside the roof | Per building, summed over all storeys |
| OSR | Plan ข้อ ๔ (p.2) | "อัตราส่วนของที่ว่างต่อพื้นที่อาคารรวม": uncovered open space of the site ÷ total floor area of all buildings | **Floor area**, not site area |
| Open space (ที่ว่าง) | MR 33 ข้อ ๑; MR 55 ข้อ ๑; Ordinance ข้อ ๕(36) | Area free of roof or cover; may be ponds, pools, septic tank areas, refuse points or **uncovered parking**; includes structures or buildings **not higher than 1.20 m** above ground with no roof or cover above | Counts only if nothing covers it |
| Building-law open space, residential | **Two readings:** (a) Ordinance ข้อ ๕๒(1): ≥30% of the **site area**; (b) MR 55 ข้อ ๓๓(1): ≥30% of the **largest single floor area**; (c) for high-rise: MR 33 ข้อ ๖(1): ≥30% of the site | |
| Building-law open space, other | Ordinance ข้อ ๕๒(2): ≥10% of site; MR 55 ข้อ ๓๓(2): ≥10% of largest floor; MR 33 ข้อ ๖(2) for high-rise: ≥10% of site; if any residential use is included, the 30% rule applies | |
| Permeable share | Plan ย.9 ข้อ ๑๖ para (๒) | ≥50% of the open space must be permeable and plantable | Of the open space |

### 4.2 How they combine [INTERPRETATION, arithmetic checked]
Let A = site area, G = total floor area, O = required uncovered open space on the ground.

- **O ≥ max( OSR × G , 0.30 A (residential, ordinance and MR 33) , 0.30 × largest floor (MR 55) )**, plus the permeable half of that.
- **Footprint:** all covered ground area (including overhangs, since cover removes open space) must satisfy covered area ≤ A − O.
- **At the maximum ย.9 FAR (G = 7A):** OSR × G = 0.045 × 7A = **0.315 A**. This beats the 30% building-law minimum, so **OSR binds** and covered area ≤ **0.685 A**.
- **If G is less than 6.67 A**, then 0.045G < 0.30A and the 30% building-law rule binds instead. So which rule binds depends on how much floor area the design uses. The tool should show the binding rule.
- **Largest floor test:** 0.30 × largest floor is almost always weaker than 0.30 A, but it can bind for a low-rise design on a large site with a large podium floor. Compute it anyway.
- **Mixed use with any residential part:** the 30% rule governs (MR 55 ข้อ ๓๓(2) proviso; MR 33 ข้อ ๖(2) proviso).
- **Cannot count as open space:** anything under a roof, podium slab, deck or cantilever, and roof gardens. **[INTERPRETATION]** The definition says "free of roof or cover"; it does not say "at ground level", but the open-space rules are written around the site.

### 4.3 What counts toward FAR [INTERPRETATION, practice OPEN]
- Textually, every storey counts, including basements, mechanical floors and parking storeys, plus balconies. Excluded by the text: roof deck, external stairs outside the roof, and (via the plan's ข้อ ๕๔) extra *public* parking near stations, which is a bonus case.
- I found **no** text that exempts private parking or basements. I also found no BMA practice note. If the tool shows "excluded areas", it must label them as an assumption.

---

## 5. Crossing 23 m and other thresholds (task 5)

| Trigger | Consequence | Source [PRIMARY] |
|---|---|---|
| Height ≥ 23.00 m (to roof deck) = **อาคารสูง** | 6.00 m clear zone from every plot boundary and every public road, above and below ground (foundations excluded); 6 m wide uncovered paved fire lane around the building; FAR ≤ 10:1; open space ≥30% of site (residential); frontage of ≥12 m on a public road with ROW ≥10 m, continuous to another public road with ROW ≥10 m; 12 m wide frontage strip must stay clear for fire engines | MR 33 ข้อ ๑-๖ (as amended by MR 50/2540) |
| Total floor area ≥ 10,000 m² in all floors or any one floor = **อาคารขนาดใหญ่พิเศษ** | Same MR 33 package as above | MR 33 ข้อ ๑ |
| Total floor area > 30,000 m² (high-rise or extra-large) | Frontage road ROW must be ≥ **18 m** (both the front road and the road it connects to) | MR 33 ข้อ ๒ ¶2 |
| Height ≥ 15 m, or area > 2,000 m² = **อาคารขนาดใหญ่** (large building) | Fire-resistance, stair, wall rules (not geometric); Ordinance ข้อ ๕๐ road setback applies to large buildings | MR 55 ข้อ ๑ (definition: >2,000 m² in all floors or one floor; or height ≥15 m with area >1,000 m²); Ordinance ข้อ ๕(101), ข้อ ๕๐ |
| Height > 2 storeys or > 8 m | Road setback rule applies (MR 55 ข้อ ๔๑ ¶2; Ordinance ข้อ ๕๐ ¶2) | as listed |
| Height > 9 m | Walls with openings ≥3 m from plot boundary (2 m up to 9 m); 4/5/6 m spacing tiers between buildings on one plot | MR 55 ข้อ ๔๘, ๕๐; Ordinance ข้อ ๕๔ |
| Height > 15 m | Blank-wall spacing changes (3 to 3.5 m tiers); open space around building ≥2 m (1 m at ≤15 m) | MR 55 ข้อ ๔๘(2); Ordinance ข้อ ๕๕ |
| Height 15 to 23 m | Blank-wall-to-blank-wall minimum 1 m between buildings | MR 55 ข้อ ๔๘(3) |

Use-based thresholds in ย.9 (plan ข้อ ๑๖ prohibition list [PRIMARY]):
- **Hotel > 80 rooms:** ROW ≥12 m, or within 500 m of a mass-transit station platform.
- **Retail > 5,000 m² operating area:** ROW ≥12 m (up to 10,000 m²) or ≥16 m (over 10,000 m²), or within 500 m of a station.
- **Office > 10,000 m² operating area:** ROW ≥16 m or within 500 m of a station.
- **Convention hall, bus terminal, higher education:** ROW ≥16 m or station; warehouse: ROW ≥30 m.
- Each exception also needs the plot qualifications of ข้อ ๓๖ (frontage, continuous road, distance-from-road limit). "Operating area" (พื้นที่ประกอบการ) is a defined term; its mapping to floor area is **[OPEN]**.

---

## 6. A specific location in ย.9 (task 6)

### 6.1 Result
**I could not obtain authoritative evidence of a specific plot's zone.** I want to be explicit about this rather than name a location on weak evidence.

| Evidence tried | Result |
|---|---|
| BMA ArcGIS zoning layer (`3d-cpd.bangkok.go.th/ArcGIS/rest/services/DOL/LupDolWms/MapServer`, layer 1 "ผังเมืองรวม 2556") | Address learned from a third-party repo, not from BMA. My shell could not connect (connection closed on HTTP; timeout on HTTPS). The built-in browser refused the site (blocked by permissions). **Unverified.** Plain HTTP would also be blocked as mixed content from an HTTPS site. |
| cpud.bangkok.go.th, webportal.bangkok.go.th | Timed out / HTTP 403 from here |
| Royal Gazette annex maps | The ASA copy I read (82 pages) holds the regulation text only; the annex list "รายการประกอบแผนผัง" and the zone maps are not in it. ASA links a 14.9 MB full file (`mr56-bma-full.pdf`) that I did not open. |
| Listings (SECONDARY) | Name Sukhumvit 38, 55, 63 (Ekkamai) and near Thonglor as "brown ย.9", one as "ย.๙-๑๙", but contradict each other (orange, red). Sources: teedin108.com and livinginsider.com listings. Not authoritative. |

- **Structure fact [PRIMARY]:** ย.9 is divided into numbered sub-areas **ย.9-1 to ย.9-30**; ย.10 into ย.10-1 to ย.10-13 (plan ข้อ ๗, p.4-5). A plot is identified by its sub-area on the annex map.
- **What you can do:** open the BMA zoning viewer yourself in your browser, or read `mr56-bma-full.pdf`'s annex list, and confirm the sub-area for the chosen plot. I can read what you send. Alternatively choose a site by a gazette-listed boundary description and have the tool state it as "zone from plan annex, verified by hand".

### 6.2 Surrounding data
- **OSM via Overpass:** my test queries returned HTTP 502/504 (overload) and, on one mirror, an empty result for a box around Asoke (13.735-13.741 N, 100.558-100.564 E). I do not trust the empty result. **No count of buildings or height tags obtained. [OPEN]** Retry later or download a Geofabrik Thailand extract.
- **Heights:** a 2025 Bangkok study (https://mdpi.com/2072-4292/17/7/1204) says open footprint layers exist but height is missing and had to be estimated; no coverage percentages found. Plan for a documented fallback (levels × 3 m, else a default) and show it.
- **Roads:** OSM has road lines but no ROW. ROW must be a user input or an on-screen estimate.
- **Licences:** OSM (ODbL) and Overture (open licences) need attribution. BMA map data had "no licence stated" in the source I saw.

---

## 7. Building types the tool can support accurately in ย.9 (task 7)

| Type | Zone use status in ย.9 | Rules that change with type |
|---|---|---|
| **Condominium / multi-family residential** (อาคารอยู่อาศัยรวม: "หลายครอบครัว ... หน่วยแยกจากกัน") | Allowed (not on the prohibition list) | Open space 30% of site; MR 55 ข้อ ๑๙ min 20 m² per unit; corridor width 1.50 m (ข้อ ๒๑); EIA at ≥80 units or ≥4,000 m² usable |
| **Hotel** (โรงแรม) | Allowed up to 80 rooms; above that, ROW ≥12 m or ≤500 m from a station | If the hotel counts as residential, the 30% open-space rule applies: "อาคารอยู่อาศัย" includes temporary residence (MR 55 ข้อ ๑), so I read hotels as residential **[INTERPRETATION]**; EIA at ≥80 rooms or ≥4,000 m² usable |
| **Office** (สำนักงาน) | Allowed up to 10,000 m² operating area; above that, ROW ≥16 m or ≤500 m from station | Building-law open space 10% (but plan OSR 4.5% of G still gives 31.5% of A at full FAR); EIA item ๒๗.๓ (private offices) only when ≥23 m or ≥10,000 m² |

Why these three: each is permitted, each exercises a different threshold set, and each can be checked from the clause text without guessing design intent. Not recommended for v1: retail (the "operating area" definition is [OPEN]), mixed-use (compounds interpretation risk), and anything on the public-building list.

How changing the type moves the calculation:
- **Open-space share** (30% vs 10%), which only matters when G is below about 6.67 A, as in 4.2.
- **Use-threshold gates** (hotel 80 rooms, office 10,000 m², retail 5,000 m²).
- **Per-unit rules** (unit minimum, corridor widths) feed the design generator, not the envelope.
- **EIA flag** (6 below).
- FAR, OSR, height, road setbacks and the 23 m / 10,000 m² / 30,000 m² regime do **not** depend on type, apart from the above.

---

## 8. Frontage, road width, irregular and corner plots (task 8)

| Situation | Effect | Source |
|---|---|---|
| Road ROW <6 m | Building line ≥3 m from road centre line (any building) | MR 55 ข้อ ๔๑ ¶1; Ordinance ข้อ ๕๐ ¶1 |
| Over 2 storeys/8 m, ROW <10 m | ≥6 m from centre line | MR 55 ข้อ ๔๑ ¶2(1); Ordinance ข้อ ๕๐(1) |
| Over 2 storeys/8 m, ROW 10 to 20 m | ≥ ROW/10 from road boundary | ข้อ ๔๑ ¶2(2); ข้อ ๕๐(2) |
| Over 2 storeys/8 m, ROW >20 m | ≥2 m from road boundary | ข้อ ๔๑ ¶2(3); ข้อ ๕๐(3) |
| High-rise on any road | 6 m clear of public road as well | MR 33 ข้อ ๔ |
| Corner plot, roads of unequal width | Wider road governs height; length along narrower road ≤60 m | MR 55 ข้อ ๔๖ |
| Two roads ≤60 m apart | Wider road governs if width along it ≤60 m | MR 55 ข้อ ๔๕ |
| Corner fence/wall at road 3 to 8 m wide, angle <135° | 4 m splay (fences, walls) | Ordinance ข้อ ๕๑; MR 55 ข้อ ๕ |
| Planned road (type ก 12 m, ข 16 m, ค 20 m, ง 30 m, จ 40 m, ฉ 50 m, ช 60 m) | Land inside the planned ROW may be used only for transport and public benefit; for ก and ข widening of existing roads, the planned line is the road boundary for building lines and "ระยะต่าง ๆ" (likely including the height distance, see 3.2) | Plan ข้อ ๔๔(๑)-(๗), ข้อ ๔๕, ข้อ ๓๖ ¶3 |
| Roadside open-space overlays (ล.๒) and canal edges (ล.๓) | 2 m planted strip from the ROW line along listed roads; 3 m / 6 m along canals under or over 10 m wide | Plan ข้อ ๔๐(๑)-(๒) |
| Frontage for high-rise | ≥12 m of plot edge on a ROW ≥10 m road continuous to another ≥10 m road (18 m if >30,000 m²) | MR 33 ข้อ ๒ |
| Plot not on a public road | Front open space 6 m (over 2 storeys), 12 m (over 3 storeys) of continuous length ≥ perimeter/6, linked by a 6 m road | Ordinance ข้อ ๕๒(6) |
| Plot on a public road | Building front line along the road >1/8 of perimeter and within 20 m of the road | Ordinance ข้อ ๕๓ |

Computation notes:
- **Plot edges need a role:** road-facing (with ROW and the opposite boundary), neighbour-facing, or water-facing. The user must tag them, or the tool must infer them from nearby road lines and ask for ROW.
- **Concave and irregular plots:** a single inward buffer cannot apply different distances per edge. Use an offset with per-edge distances (for example half-plane intersection on convex pieces, or a straight-skeleton or mitred offset with validity checks).
- **High-rise 6 m zone:** applies on every side. The tool can simply take the larger of the 6 m rule and the other setbacks per edge.

---

## 9. Environmental assessment and other site restrictions (task 9)

### 9.1 EIA thresholds
Source: Ministry of Natural Resources and Environment notification, "กำหนดโครงการ กิจการ หรือการดำเนินการ ซึ่งต้องจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม ..." B.E. 2566, announced 20 Dec 2566, Royal Gazette vol. 141 special part 4 ง, 5 Jan 2567, pp.240 onward (https://www.onep.go.th/wp-content/uploads/2024/01/2567-01-05-p240-mnre-announcement.pdf). Read from rendered pages; Annex 4 table, gazette pp.262-263. **[PRIMARY]**

| Item | Project | Size threshold | Step |
|---|---|---|---|
| ลำดับ ๒๗ | High-rise or extra-large building under the building control law, with 27.1 location by river/sea/historic or national park, 27.2 retail/wholesale use, or 27.3 private office use | Height ≥23 m, or total or one-floor area ≥10,000 m² | At permit stage, or at notification |
| ลำดับ ๓๐ | Hotel or resort under the hotel law | ≥80 rooms, or usable area (พื้นที่ใช้สอย) ≥4,000 m² | At permit stage, or at notification |
| ลำดับ ๓๑ | **Multi-family residential building** (อาคารอยู่อาศัยรวม) under the building control law | ≥80 units or rooms, or usable area ≥4,000 m² | At permit stage, or at notification |
| ลำดับ ๒๘ | Land subdivision for residential or commercial use | ≥500 plots or >100 rai | n/a |

- **Impact:** every condo or hotel design the tool produces will cross 4,000 m² and almost certainly 80 units, so the tool should **flag EIA required** for them, and state that this adds time and an approval step. It does not change the geometry.
- **[OPEN]** "Usable area" (พื้นที่ใช้สอย) is not the same as gross floor area; the notification's own definition was not captured. Say "approximately" in the UI.
- **[OPEN]** The ONEP index lists an earlier 2561 notification and amendments (No. 2 of 2562, No. 7 of 2566, read: it only changes sea-structure items). I read the 2566 consolidated text for the table above. I did not check whether later notifications exist after Jan 2024.
- A secondary ONEP press page (https://www.onep.go.th/eia/, 2021) gives the same 80 rooms / 4,000 m² figures for condos.

### 9.2 Other restrictions not modeled or not researched
- Aviation height limits near Don Mueang and Suvarnabhumi, and BTS/MRT structure clearances: **not researched [OPEN]**.
- Flood and drainage requirements: the plan's retention bonus is excluded. Mandatory retention rules: **not researched**.
- Parking minimums, lift and stair counts, fire-fighting systems: they affect design feasibility but not the legal envelope; **not modeled**. The tool should say so.
- Heritage and Chao Phraya riverside controls: not applicable to the Sukhumvit corridor, but a river-adjacent plot would trigger EIA item ๒๗.๑ and the water-body setbacks of MR 55 ข้อ ๔๒ (3 m / 6 m / 12 m).

---

## 10. What the tool can compute, needs from the user, or cannot verify (task 10)

**Deterministic from geometry and law text** (see the matrix for IDs):
- Site area, FAR cap and bonus-free GFA, OSR, building-law open space (both readings), permeable share, footprint cap.
- Road setbacks by ROW, 23 m / 10,000 m² / 30,000 m² regimes, 6 m high-rise zone, window-wall setbacks, building spacing, 2:1 height envelope, floor areas that sum.

**Requires user input (or a labelled default):**
- Plot polygon and edge roles; ROW of each road and the opposite boundary geometry; building type and unit/room count (for EIA and hotel gates); station distance (platform data); zone and sub-area; whether the plot is a split of a larger used parcel.

**Cannot be verified by the tool:**
- Zoning of the plot (needs authoritative map); true ROW and planned road lines; actual surrounding building heights; legal ownership, deed boundaries, easements; EIA "usable area" definition; BMA's FAR counting practice; later amendments; whether a given design is *approvable*.

---

## 11. Unresolved issues (returned, not invented)

1. Gazette text of Act No. 4 §14 (transitional) and any extension notice for the 2556 regulation. The conclusion in 1.1 relies on the later statutes and the BMA's 2569 ordinance instead.
2. Amendments to the Bangkok ordinance after 2544, and the formal relation between the ordinance and the ministerial regulations.
3. Whether any MR after No. 68 (2563) changes MR 55, and whether MR 33 was amended after the ASA copies.
4. Authoritative zone evidence for any specific plot; BMA GIS address validity and licence.
5. Opposite-boundary measurement details (segment foot point), multi-road handling beyond ข้อ ๔๕-๔๖, and the role of planned-road lines in the height rule.
6. FAR counting of parking and basements in BMA practice.
7. OSM/Overture building and height coverage for any chosen area (queries failed).
8. EIA "usable area" definition and any post-Jan-2024 changes.
9. Mapping of "operating area" to floor area for retail and office gates.
10. Whether hotels are "อาคารอยู่อาศัย" for the 30% rule (my reading says yes).

---

## 12. Sources

Primary (Royal Gazette text via mirrors):
- Plan regulation B.E. 2556: https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf (Gazette vol. 130 part 41 ก, 16 May 2556)
- BMA Ordinance B.E. 2569 amending it: https://download.asa.or.th/03media/04law/cpa/bb69-bma.pdf (Gazette vol. 143 special 66 ง, 13 Mar 2569, pp.40-45)
- Town Planning Act B.E. 2562: https://download.asa.or.th/03media/04law/cpa/cpa62.pdf (Gazette vol. 136 part 71 ก, 29 May 2562)
- MR No. 55 (2543, consolidated through MR 68/2563): https://download.asa.or.th/03media/04law/fubr/a1_bcmr55-63.pdf
- MR No. 33 (2535): https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf and https://download.asa.or.th/03media/04law/fubr/a3_bcmr33-64.pdf
- Bangkok Building Control Ordinance 2544: https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf
- MNRE EIA notification B.E. 2566: https://www.onep.go.th/wp-content/uploads/2024/01/2567-01-05-p240-mnre-announcement.pdf; amendment No. 7: https://www.onep.go.th/wp-content/uploads/2023/06/2566-06-06-mnre-announcement-eia.pdf

Secondary:
- ASA list of plan regulations (updated 22 Oct 2569): https://asa.or.th/mr-cp/; ASA summary of the 2562 Act: https://asa.or.th/laws/news20191217/
- Town Planning Act No. 4 text reproduction: hydrolaw.thaiwater.net (page "พระราชบัญญัติการผังเมือง (ฉบับที่ 4) พ.ศ. 2558")
- Rajapark Journal 2019: https://so05.tci-thaijo.org/index.php/RJPJ/article/download/146945/140845
- The Nation, 3 Feb 2026: https://www.nationthailand.com/news/general/40062056
- Bangkok building data study: https://mdpi.com/2072-4292/17/7/1204
- Overture buildings guide: https://docs.overturemaps.org/guides/buildings
- ONEP EIA press page: https://www.onep.go.th/eia/

Caveat: the ASA-hosted files are copies. The originals on the Royal Gazette site were not reachable from here.
