"""Draws the Ombak icon SVGs: a tide curve with a dot at low water.
Run: python3 make_icon.py && for f in icon fg bg mono; do rsvg-convert -w 1024 -h 1024 $f.svg -o $f.png; done
Then: bun run tauri icon app-icon/manifest.json   (from the project root)
"""
import math

LIME, DARK = "#c8f031", "#14150f"
X0, X1, MID, AMP, PERIOD = 176, 848, 500, 92, 600  # curve span, centre line, height, wavelength
LIFT = 0          # vertical shift of the artwork
DOT_R, RING = 56, 22

pts = [(x, MID + AMP * math.cos(2 * math.pi * (x - 512) / PERIOD)) for x in range(X0, X1 + 1, 4)]
line = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
area = line + f" L{X1} 880 L{X0} 880 Z"
ty = MID + AMP + LIFT

defs = f'''<linearGradient id="g" x1="{X0}" y1="0" x2="{X1}" y2="0" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="{LIME}" stop-opacity="0.3"/><stop offset="0.3" stop-color="{LIME}"/>
 <stop offset="0.7" stop-color="{LIME}"/><stop offset="1" stop-color="{LIME}" stop-opacity="0.3"/></linearGradient>
<linearGradient id="a" x1="0" y1="{MID - AMP}" x2="0" y2="880" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="{LIME}" stop-opacity="0.22"/><stop offset="1" stop-color="{LIME}" stop-opacity="0"/></linearGradient>
<linearGradient id="fade" x1="{X0}" y1="0" x2="{X1}" y2="0" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.25" stop-color="#fff"/>
 <stop offset="0.75" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="m"><rect width="1024" height="1024" fill="url(#fade)"/></mask>'''
bgdefs = '''<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#1e2019"/><stop offset="1" stop-color="#0a0b09"/></linearGradient>'''

art = f'''<g transform="translate(0 {LIFT})">
 <path d="{area}" fill="url(#a)" mask="url(#m)"/>
 <path d="{line}" fill="none" stroke="url(#g)" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>
</g>
<circle cx="512" cy="{ty}" r="{DOT_R}" fill="#fff" stroke="{DARK}" stroke-width="{RING}"/>'''

# Monochrome (Android themed icons): one colour, so the dot's ring is a transparent cut-out.
mono = f'''<mask id="cut"><rect width="1024" height="1024" fill="#fff"/><circle cx="512" cy="{ty}" r="{DOT_R + RING}" fill="#000"/></mask>
<g mask="url(#cut)"><path transform="translate(0 {LIFT})" d="{line}" fill="none" stroke="#fff" stroke-width="54" stroke-linecap="round"/></g>
<circle cx="512" cy="{ty}" r="{DOT_R}" fill="#fff"/>'''

def svg(body, d=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>{d}</defs>{body}</svg>'

open("icon.svg", "w").write(svg(f'<rect width="1024" height="1024" rx="228" fill="url(#bg)"/>{art}', defs + bgdefs))
open("fg.svg", "w").write(svg(art, defs))
open("bg.svg", "w").write(svg('<rect width="1024" height="1024" fill="url(#bg)"/>', bgdefs))
open("mono.svg", "w").write(svg(mono))
