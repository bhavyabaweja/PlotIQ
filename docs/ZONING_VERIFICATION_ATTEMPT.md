# Final zoning-verification attempt for the demo location (M8)

Timebox: 30 minutes. Date: 2026-12-17. Question: is the Asoke demo area really in zone ย.9?

## What was reachable
| Source | Result |
|---|---|
| BMA City Planning portals (`cpud`, `gis`, `cpudti`, `webportal.bangkok.go.th/cpud`) | Unreachable (no connection) or HTTP 403. Not retried further. |
| ASA copy of the full regulation with annexes, `download.asa.or.th/03media/04law/cpa/mr56-bma-full.pdf` (287 pages, 15.7 MB) | **Opened.** Five pages are full-size map sheets (PDF pages 100, 101, 234, 249, 277). |

## What the annex map shows
PDF page 101 is the **land-use zoning map** annexed to the Ministerial Regulation enforcing the Bangkok Comprehensive Plan B.E. 2556 (title as printed: "แผนผังกำหนดการใช้ประโยชน์ที่ดิน ... ท้ายกฎกระทรวง", legend "ปรับปรุงครั้งที่ ๑"). Every block carries a printed sub-zone label (for example ย.๙-๑๔, พ.๕-๓). ย.8–ย.10 are one brown colour group (very dense residential); พ.1–พ.5 are red (commercial).

I located the Sukhumvit / Asoke Montri junction by its road pattern (Sukhumvit diagonal, Asoke Montri crossing it and running north to Phetchaburi Road, the blue public-facility block beside Sukhumvit Soi 23 that fits Srinakharinwirot Prasarnmit). Reading the labels there:

- The blocks **north of Sukhumvit and west of Asoke Montri** (Sukhumvit Soi 19 to Soi 21, where the demo plot sits) are printed in **red, พ.๕-… (commercial)**, with a ย.๑๐-๖ block directly south-east of it. **They are not ย.9.**
- The nearest block printed **ย.๙-๑๔** is north-east of Asoke Montri, towards Khlong Saen Saep. Further blocks labelled ย.๙-๑๘ and ย.๙-๒๓ / ย.๙-๒๖ lie to the north and south-east.

## Conclusion
- **Not verified, and the evidence points against the demo.** The Asoke demo plot appears to lie in a พ (commercial) zone, not ย.9. This is a visual reading of a scaled map image, not a survey-grade determination, and the map is the 2556 plan (the BMA Ordinance B.E. 2569 amendments may have changed labels).
- The app already says "Confirmed by you · not verified" and never claims the demo is in ย.9, and the demo plots are labelled made-up. The disclaimer stays.
- I did **not** georeference the sheet. The map has no machine-readable coordinates, so any ย.9 location I name from it would be a guess of a few hundred metres, which is the same size as a block.

## Decision needed
Either (a) keep the demo as a demonstration of the rules on a made-up plot, with a visible note that the area is mapped as พ/ย.10, or (b) choose a different demo location inside a block printed ย.๙-… and check it by hand against the same map. The analysis engine is unaffected either way.
