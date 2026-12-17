# Zoning verification attempts (M8)

Two timeboxed attempts on 2026-12-17 to find out which zone the demo plots sit in. **Nothing here is parcel-level or official verification.** It is a manual comparison of a scanned annex map with OpenStreetMap roads.

## Sources
| Source | Result |
|---|---|
| BMA City Planning portals (`cpud`, `gis`, `cpudti`, `webportal.bangkok.go.th/cpud`) | Unreachable or HTTP 403. Not retried. |
| ASA copy of the full regulation with annexes, `download.asa.or.th/03media/04law/cpa/mr56-bma-full.pdf` (287 pages) | **Opened.** PDF page 101 is the land-use zoning map (title "แผนผังกำหนดการใช้ประโยชน์ที่ดิน ... ท้ายกฎกระทรวง", legend "ปรับปรุงครั้งที่ ๑", Bangkok Comprehensive Plan B.E. 2556). Every block carries a printed sub-zone label. ย.8–ย.10 share one brown colour, พ.1–พ.5 are red. |

The map is the 2556 plan. Later amendments (for example BMA Ordinance B.E. 2569) may have changed labels; I could not check.

## Method
1. The sheet's frame has printed UTM grid ticks (Thai numerals): eastings 645–710 km along the top, northings 1495–1540 km down the left side. I measured the tick pixels (a straight fit gives about 74.7 px per km at 2x render) and converted page pixels to UTM 47N and WGS84 (`scripts/georef-annex.mjs`).
2. Check: the Sukhumvit × Asoke Montri junction taken from OpenStreetMap lands within about 12 px (about 0.15 km) of where I read that junction on the printed map.
3. Overlay OSM main roads on the sheet (`scripts/annex-roads-px.mjs`, `scripts/annex-overlay.py`). Roads, canals and interchanges line up to about 100–200 m everywhere I checked.
4. Read the printed block label under each demo location.

Result: **placement accuracy about ±250 m**, no datum shift needed beyond that.

## Finding 1: the original Asoke demo is not ย.9
The old demo rectangle (about 13.7410 N, 100.5604 E, Sukhumvit Soi 19–21) falls in a block printed **พ.๕-๓ (commercial, red)**, next to ส.-๔๘ (public facility) and ย.๑๐-๔. The nearest ย.๙ blocks (ย.๙-๑๘, ย.๙-๑๔) are 0.4–1 km away, outside the ±250 m placement error. See `docs/annex-map-excerpt-asoke.jpg` (red ring = 250 m).

## Finding 2: a ย.9 block in Thonglor
The block printed **ย.๙-๑๔** (the last digit is hard to read at this scan resolution) lies north of Sukhumvit between the Soi 49/55 area (Thonglor) and Ekkamai, bounded on the north by Khlong Saen Saep and Phetchaburi Road, and on the east by the road with the printed ย.๗-๑๖ block beyond it. Its centre is about 13.7365 N, 100.5815 E.

The new primary demo (rectangle at 13.73517 N, 100.58145 E; the other demo plots lie within about 400 m of it) was placed from open ground in the OSM data inside that block. From the rectangle's centre on the printed map:
- nearest different zone: ย.๗-๑๖ (orange) about 0.7 km east; the canal and Phetchaburi Road about 0.8 km north; ย.๑๐-๘ about 0.9 km south; ย.๑๐-๔ about 1.2 km west.
- The ring of ±250 m stays inside the brown ย.๘–๑๐ colour group, and inside the ย.๙-๑๔ block as drawn.

See `docs/annex-map-excerpt-thonglor.jpg` (red ring = 250 m; blue/green/purple lines are OSM roads).

## Confidence
| Claim | Confidence |
|---|---|
| The old Asoke demo is not in ย.9 | **High.** Red พ.5 and ย.10 blocks around it, with a clear margin over the ±250 m error. |
| The Thonglor demo block is printed ย.9 on the 2556 annex map | **Medium.** Placement error ±250 m is well inside the block; the digit after ย.๙- is uncertain; the sub-zone number (14) does not change the rules PlotIQ applies. |
| The Thonglor demo is legally ย.9 today | **Unknown.** No parcel-level check, no amendment check, no land-use certificate. |

## What the app does about it
- Zoning stays "Confirmed by you · not verified". The demo plots are labelled as made-up shapes. The primary demo says the annex map reads that block as ย.9 with about 250 m accuracy. The stress test (kept, at Asoke) says Asoke is commercial or ย.10 on the annex map.
- A real user must still check the BMA zoning map or a land-use certificate for their own plot.
