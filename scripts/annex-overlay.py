# Draw OSM roads (from annex-roads-px.mjs) and a 250 m ring over the annex zoning-map sheet, for the manual comparison in docs/ZONING_VERIFICATION_ATTEMPT.md.
# Usage: python -I annex-overlay.py x0 y0 x1 y1 zoom out.png [centreX centreY]   (pixel units: the sheet rendered at 2x; see georef-annex.mjs)
import pymupdf, json, sys
from PIL import Image, ImageDraw
roads=json.load(open('roads_px.json',encoding='utf-8'))
x0,y0,x1,y1,z=map(float,sys.argv[1:6]); out=sys.argv[6]; CX=float(sys.argv[7]) if len(sys.argv)>7 else 2396.8; CY=float(sys.argv[8]) if len(sys.argv)>8 else 2463.5
d=pymupdf.open('full.pdf'); p=d[100]
pm=p.get_pixmap(matrix=pymupdf.Matrix(z,z),clip=pymupdf.Rect(x0/2,y0/2,x1/2,y1/2))
im=Image.frombytes('RGB',(pm.width,pm.height),pm.samples)
dr=ImageDraw.Draw(im)
col={'motorway':(0,0,255),'trunk':(0,0,255),'primary':(0,120,255),'secondary':(0,150,0),'tertiary':(140,0,180)}
for r in roads:
    pts=[((x-x0)/2*z,(y-y0)/2*z) for x,y in r['p']]
    if all(q[0]<-50 or q[0]>im.width+50 for q in pts) or all(q[1]<-50 or q[1]>im.height+50 for q in pts): continue
    dr.line(pts,fill=col.get(r['h'],(0,0,0)),width=2)
im.save(out); print(im.size)
# marker for the demo rectangle and a 250 m accuracy ring (74.7 px/km at scale-2 px)
cx,cy=(CX-x0)/2*z,(CY-y0)/2*z; r=0.25*74.7/2*z
dr.ellipse([cx-r,cy-r,cx+r,cy+r],outline=(220,0,0),width=3); dr.ellipse([cx-5,cy-5,cx+5,cy+5],fill=(220,0,0))
im.convert('RGB').save(out.replace('.png','.jpg'),quality=82)
