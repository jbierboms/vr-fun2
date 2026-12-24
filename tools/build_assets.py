"""Erzeugt alle Modelle -> public/models/<gruppe>.glb und Vorschaubilder -> .shots/
Aufruf: blender -b --python tools/build_assets.py -- [gruppe ...] [--noshots]"""
import sys, os, math, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import Asset, PAL
ROOT = os.path.dirname(HERE); OUT = ROOT+'/public/models'; SHOTS = ROOT+'/.shots'
A = []
def new(name, group): a = Asset(name, group); A.append(a); return a
def ring(n, r, off=0): return [(math.cos(2*math.pi*i/n+off)*r, math.sin(2*math.pi*i/n+off)*r) for i in range(n)]

# ---------------------------------------------------------------- Figuren
def human(name, group, h=1.7, skin='skin', shirt='blue', pants='navy', shoes='dark', hair=None, hat=None, fat=1, extra=None, dress=False, face=True, sleeve=None):
    a = new(name, group); k = h/1.7; f = fat
    B = lambda s, p, c, **kw: a.box([x*k for x in s], [x*k for x in p], c, **kw)
    # Rumpf
    if dress: a.lathe([(.33*k*f, .42*k), (.2*k*f, .8*k), (.23*k*f, 1.12*k), (.12*k, 1.2*k)], shirt, seg=9, scale=(1, .75))
    else:
        B((.38*f, .24*f, .2), (0, 0, .62), pants, bevel=.02*k)
        B((.4*f, .26*f, .42), (0, 0, .78), shirt, bevel=.035*k, taper=(.92, .85))
    B((.12, .12, .06), (0, 0, 1.18), skin, bevel=0)
    a.node('head', (0, 0, 1.22*k))
    B((.36, .34, .36), (0, 0, 1.22), skin, bevel=.07*k)
    if face:
        for s in (-1, 1): B((.05, .02, .08), (s*.085, -.172, 1.38), 'black', bevel=0)
        B((.06, .05, .05), (0, -.18, 1.33), skin, bevel=.01*k)
    if hair == 'short': B((.39, .37, .13), (0, .01, 1.5), extra or 'wood2', bevel=.04*k); B((.39, .1, .22), (0, .15, 1.34), extra or 'wood2', bevel=.03*k)
    if hair == 'long': B((.4, .38, .13), (0, .01, 1.5), extra or 'wood2', bevel=.04*k); B((.42, .13, .5), (0, .15, 1.1), extra or 'wood2', bevel=.04*k)
    if hair == 'bun': B((.39, .37, .13), (0, .01, 1.5), extra or 'grey', bevel=.04*k); a.ball(.11*k, (0, .08*k, 1.68*k), extra or 'grey')
    if hat == 'cone': a.lathe([(.24*k, 0), (.17*k, .14*k), (.09*k, .33*k), (0, .5*k)], extra or 'red', (0, .01*k, 1.52*k), 8, (-8, 0, 0)); a.cyl(.255*k, .06*k, (0, .01*k, 1.49*k), 'cream', seg=8)
    if hat == 'cap': B((.39, .37, .12), (0, 0, 1.52), extra or 'navy', bevel=.04*k); B((.3, .16, .03), (0, -.24, 1.52), 'black', bevel=.005)
    if hat == 'top': a.cyl(.28*k, .03*k, (0, 0, 1.56*k), 'black'); a.cyl(.18*k, .25*k, (0, 0, 1.58*k), 'black', r2=.2*k); a.cyl(.187*k, .05*k, (0, 0, 1.6*k), 'red')
    if hat == 'fedora': a.cyl(.31*k, .025*k, (0, 0, 1.55*k), extra or 'wood2'); a.cyl(.2*k, .16*k, (0, 0, 1.57*k), extra or 'wood2', r2=.16*k)
    if hat == 'helm': a.lathe([(.25*k, 0), (.24*k, .1*k), (.13*k, .22*k), (0, .26*k)], 'steel', (0, 0, 1.46*k), 8)
    for s, n in ((1, 'L'), (-1, 'R')):       # Vorderseite -Y: links = +X
        a.node('arm_'+n, (s*.235*k*f, 0, 1.13*k))
        B((.12, .13, .34), (s*(.2*f+.055), 0, .82), sleeve or shirt, bevel=.025*k); B((.11, .12, .13), (s*(.2*f+.055), 0, .7), skin, bevel=.025*k)
        a.node('leg_'+n, (s*.1*k*f, 0, .66*k))
        if not dress: B((.15*f, .17, .5), (s*.1*f, 0, .14), pants, bevel=.02*k)
        else: B((.1, .11, .5), (s*.1, 0, .14), skin, bevel=.02*k)
        B((.16, .26, .14), (s*.1*f, -.04, 0), shoes, bevel=.03*k)
    return a

# ---------------------------------------------------------------- common
G = 'common'
a = new('hand', G)            # rechte Hand im WebXR-Griffraum: Finger -Z, Daumen +Y, Handruecken +X
a.box((.034, .088, .085), (0, 0, -.045), 'cream', bevel=.01)
a.box((.05, .078, .04), (0, 0, .035), 'red', bevel=.008); a.box((.056, .084, .014), (0, 0, .03), 'gold', bevel=.004)
for i in range(4):
    y = .033-i*.022; L = (.036, .04, .038, .03)[i]
    a.node(f'f{i}', (0, y, -.045)).box((.023, .02, L+.006), (0, y, -.045-L), 'cream', bevel=.005)
    a.node(f'g{i}', (0, y, -.045-L), f'f{i}').box((.021, .019, L), (0, y, -.045-2*L+.004), 'cream', bevel=.005)
a.node('thumb', (-.005, .04, .01)).box((.023, .024, .055), (-.008, .058, -.042), 'cream', rot=(28, 0, 0), bevel=.006)
a = new('pedestal', G); a.cyl(.5, .12, (0, 0, 0), 'stone2', seg=8, bevel=.02).cyl(.36, .7, (0, 0, .12), 'stone', r2=.3, seg=8, bevel=.02).cyl(.46, .1, (0, 0, .82), 'stone2', seg=8, bevel=.02).cyl(.4, .02, (0, 0, .92), 'glowc', seg=8, glow=True)
a = new('island', G); a.lathe([(0, -4.5), (1.6, -3.4), (4, -1.7), (6.3, -.45)], 'stone2', seg=14, jitter=.22).lathe([(6.3, -.5), (6.6, -.15), (6.3, 0)], 'green', seg=14)
for i, (x, y) in enumerate(ring(9, 5.6, .3)): a.ball(.28+.1*(i % 3), (x, y, .05), ('green2', 'lime', 'stone')[i % 3], (1, 1, .7), jitter=.12)
a = new('tree', G); a.cyl(.16, 1.2, (0, 0, 0), 'wood2', r2=.1, seg=6)
for x, y, z, r, c in ((0, 0, 1.7, .8, 'green'), (.45, .1, 1.45, .5, 'green2'), (-.4, -.2, 1.4, .52, 'lime')): a.ball(r, (x, y, z), c, jitter=.08)
a = new('pine', G); a.cyl(.13, .6, (0, 0, 0), 'wood2', seg=6)
for i in range(3): a.lathe([(.75-i*.18, .45+i*.55), (0, 1.35+i*.55)], ('green2', 'green', 'green')[i], seg=7, jitter=.04)
a = new('rock', G); a.ball(.5, (0, 0, .22), 'stone', (1.2, .9, .75), jitter=.18)
a = new('cloud', G)
for x, z, r in ((0, 0, .9), (.9, -.1, .65), (-.9, -.15, .6), (.3, .4, .6)): a.ball(r, (x, 0, z), 'white', (1.1, .8, .7), jitter=.05)
a = new('bush', G); a.ball(.4, (0, 0, .25), 'green', jitter=.1).ball(.28, (.32, .05, .18), 'lime', jitter=.1)
a = new('crystal', G); a.lathe([(0, 0), (.13, .2), (.1, .38), (0, .55)], 'glowc', seg=6, glow=True)
a = new('crate', G); a.box((.6, .6, .6), (0, 0, 0), 'wood', bevel=.02)
for s in (-1, 1): a.box((.66, .08, .08), (0, s*.3, .02), 'wood2', bevel=.01).box((.66, .08, .08), (0, s*.3, .5), 'wood2', bevel=.01).box((.076, .668, .076), (s*.3, 0, .022), 'wood2', bevel=.01).box((.076, .668, .076), (s*.3, 0, .502), 'wood2', bevel=.01)
human('hero', G, .95, shirt='teal', pants='wood2', hair='short', extra='orange')
a = new('player_head', G); a.box((.24, .22, .27), (0, 0, -.14), 'skin', bevel=.05).box((.27, .12, .13), (0, -.09, -.05), 'dark', bevel=.03).box((.2, .02, .05), (0, -.155, -.02), 'glowc', glow=True, bevel=0).box((.265, .245, .1), (0, .01, .07), 'wood2', bevel=.035)
a = new('player_body', G); a.lathe([(.12, 0), (.2, .1), (.22, .38), (.1, .52)], 'blue', (0, 0, -.72), 8, scale=(1, .7)).box((.3, .2, .05), (0, 0, -.62), 'gold', bevel=.01)

# ---------------------------------------------------------------- museum
G = 'museum'
a = human('statue', G, 1.95, 'marble', 'marble', 'marble', 'marble2', hair='long', extra='marble2', dress=True, sleeve='marble', face=False)
a.use('head')
for s in (-1, 1): a.box((.07, .02, .03), (s*.095, -.197, 1.57), 'dark', bevel=0)
a.box((.1, .02, .02), (0, -.197, 1.45), 'dark', bevel=0)
a.use('body')
for s in (-1, 1):
    for i in range(4): a.prism([(0, 0), (s*(.75-i*.12), .42-i*.24), (s*(.62-i*.1), .1-i*.27), (0, -.22)], .05, (s*.08, .17+.03*i, 1.18-i*.1), 'marble' if i % 2 else 'marble2')
a = new('column', G); a.box((.9, .9, .2), (0, 0, 0), 'marble2', bevel=.03).cyl(.34, 3.3, (0, 0, .2), 'marble', r2=.29, seg=12).cyl(.38, .12, (0, 0, .2), 'marble2', seg=12).cyl(.38, .12, (0, 0, 3.4), 'marble2', seg=12).box((.85, .85, .22), (0, 0, 3.5), 'marble2', bevel=.03)
a = new('plinth', G); a.box((.95, .95, .12), (0, 0, 0), 'marble2', bevel=.02).box((.75, .75, .55), (0, 0, .12), 'marble', bevel=.02).box((.9, .9, .1), (0, 0, .67), 'marble2', bevel=.02)
a = new('bench', G); a.box((1.5, .45, .1), (0, 0, .38), 'wood', bevel=.02)
for s in (-1, 1): a.box((.12, .4, .38), (s*.55, 0, 0), 'iron', bevel=.015)
a = new('fusebox', G); a.box((.6, .16, .8), (0, 0, 0), 'iron', bevel=.02).box((.5, .02, .66), (0, -.085, .07), 'dark', bevel=0)
for i in range(3): a.box((.1, .03, .3), (-.16+i*.16, -.1, .16), 'steel', bevel=.005)
a = new('fuse', G); a.cyl(.032, .13, (0, 0, -.065), 'glowy', seg=8, glow=True).cyl(.038, .035, (0, 0, -.09), 'gold', seg=8).cyl(.038, .035, (0, 0, .055), 'gold', seg=8)
a = new('keypad', G); a.box((.34, .07, .5), (0, 0, 0), 'iron', bevel=.015).box((.27, .01, .09), (0, -.036, .37), 'black', bevel=0)
a = new('key', G); a.lathe([(.055, -.012), (.055, .012)], 'gold', (0, 0, .1), 8, (90, 0, 0)).box((.022, .02, .16), (0, 0, -.1), 'gold', bevel=.003).box((.06, .02, .024), (.03, 0, -.1), 'gold', bevel=.003).box((.045, .02, .02), (.024, 0, -.06), 'gold', bevel=.003)
a = new('bigdoor', G); a.box((.3, .4, 3), (-1.05, 0, 0), 'marble2', bevel=.03).box((.3, .4, 3), (1.05, 0, 0), 'marble2', bevel=.03).box((2.6, .5, .35), (0, 0, 3), 'marble', bevel=.04)
for s, n in ((-1, 'left'), (1, 'right')):
    a.node(n, (s*.9, 0, 0)).box((.9, .12, 2.98), (s*.45, 0, .01), 'wood2', bevel=.02)
    for z in (.3, 1.65): a.box((.62, .16, 1.05), (s*.45, 0, z), 'wood', bevel=.02)
    a.box((.06, .3, .22), (s*.1, 0, 1.35), 'gold', bevel=.01)
a = new('painting', G); a.box((1.3, .07, 1), (0, 0, 0), 'gold', bevel=.025).box((1.12, .02, .82), (0, -.035, .09), 'sky', bevel=0).prism([(-.56, 0), (-.2, .42), (.05, .15), (.28, .5), (.56, 0)], .012, (0, -.05, .09), 'purple').ball(.09, (-.3, -.05, .72), 'yellow', (1, .15, 1))
a = new('vase', G); a.lathe([(.11, 0), (.2, .18), (.2, .3), (.08, .46), (.12, .55)], 'teal', seg=10).cyl(.204, .05, (0, 0, .22), 'gold', seg=10)
a = new('skull', G); a.ball(.5, (0, .15, .5), 'bone', (.8, 1, .85), jitter=.05).box((.5, .9, .28), (0, -.55, .3), 'bone', bevel=.06, taper=(.7, .9)).box((.46, .85, .14), (0, -.5, .06), 'bone', bevel=.03)
for s in (-1, 1):
    a.ball(.13, (s*.32, -.12, .62), 'black').lathe([(.09, 0), (0, .55)], 'cream', (s*.22, .2, .85), 6, (30, s*22, 0))
    for i in range(4): a.lathe([(.035, 0), (0, .13)], 'white', (s*.2, -.92+i*.19, .33), 4, (180, 0, 0))
a = new('flashlight', G); a.cyl(.022, .15, (0, 0, -.07), 'red', seg=8, rot=(-90, 0, 0)).cyl(.024, .05, (0, .08, -.07), 'dark', r2=.04, seg=8, rot=(-90, 0, 0)).cyl(.034, .006, (0, .13, -.07), 'glowy', seg=8, rot=(-90, 0, 0), glow=True)
a = new('rope', G)
for s in (-1, 1): a.cyl(.16, .04, (s*.7, 0, 0), 'gold', seg=8).cyl(.025, .9, (s*.7, 0, .04), 'gold', seg=6).ball(.05, (s*.7, 0, .97), 'gold')
P = [(-.7, .85), (-.35, .68), (0, .62), (.35, .68), (.7, .85)]
for p, q in zip(P, P[1:]): a.rod((p[0], 0, p[1]), (q[0], 0, q[1]), .028, 'red')

# ---------------------------------------------------------------- living (jeder Gegenstand kann bespukt werden)
G = 'living'
a = new('sofa', G); a.box((2, .85, .3), (0, 0, .12), 'teal', bevel=.06).box((2, .25, .55), (0, .35, .35), 'teal', bevel=.07)
for s in (-1, 1): a.box((.25, .85, .5), (s*.95, 0, .12), 'teal', bevel=.07).box((.78, .6, .16), (s*.41, -.08, .42), 'sky', bevel=.05); [a.box((.08, .08, .12), (s*.85, y, 0), 'wood2', bevel=0) for y in (-.3, .3)]
a = new('armchair', G); a.box((.95, .85, .3), (0, 0, .12), 'orange', bevel=.06).box((.95, .25, .65), (0, .35, .35), 'orange', bevel=.07).box((.55, .6, .14), (0, -.08, .42), 'yellow', bevel=.04)
for s in (-1, 1): a.box((.2, .8, .48), (s*.43, 0, .12), 'orange', bevel=.06)
a = new('coffeetable', G); a.box((1.1, .6, .07), (0, 0, .36), 'wood', bevel=.015); [a.box((.07, .07, .36), (x*.47, y*.23, 0), 'wood2', bevel=0) for x in (-1, 1) for y in (-1, 1)]
a = new('floorlamp', G); a.cyl(.2, .05, (0, 0, 0), 'dark', seg=10).cyl(.022, 1.4, (0, 0, .05), 'dark', seg=6).cyl(.28, .34, (0, 0, 1.35), 'yellow', r2=.18, seg=10).ball(.09, (0, 0, 1.4), 'glowy', glow=True)
a = new('tablelamp', G); a.lathe([(.1, 0), (.13, .08), (.05, .22)], 'pink', seg=9).cyl(.19, .2, (0, 0, .24), 'cream', r2=.11, seg=9)
a = new('bookshelf', G); a.box((1.2, .35, .06), (0, 0, 0), 'wood2', bevel=0).box((1.2, .03, 1.9), (0, .16, 0), 'wood2', bevel=0)
for s in (-1, 1): a.box((.06, .35, 1.95), (s*.6, 0, 0), 'wood', bevel=.01)
for i in range(4):
    a.box((1.2, .35, .05), (0, 0, .48*(i+1)-.02), 'wood', bevel=.01); x = -.52
    while x < .4 and i < 4:
        w = a.rng.uniform(.05, .1); hh = a.rng.uniform(.24, .37); a.box((w*.92, .22, hh), (x+w/2, .02, .48*i+.03+(.03 if i == 0 else 0)), a.rng.choice(['red', 'blue', 'green', 'yellow', 'purple', 'teal', 'cream']), bevel=0); x += w+(a.rng.random() < .15)*.15
a = new('plant', G); a.cyl(.17, .3, (0, 0, 0), 'brick', r2=.23, seg=9).cyl(.2, .02, (0, 0, .29), 'dirt', seg=9)
for i in range(9):
    x, y = ring(9, 1, .2)[i]; r = .32+.12*(i % 3); a.prism([(-.02, 0), (.02, 0), (.1, .35+.1*(i % 3)), (0, .62+.1*(i % 3)), (-.1, .35+.1*(i % 3))], .02, (x*.05, y*.05, .3), ('green', 'green2', 'lime')[i % 3], rot=(12+r*45, 0, i*40))
a = new('tv', G); a.box((1.5, .45, .42), (0, 0, 0), 'wood', bevel=.02); [a.box((.68, .02, .3), (s*.36, -.225, .06), 'woodl', bevel=.004) for s in (-1, 1)]; a.box((1.25, .08, .74), (0, 0, .5), 'black', bevel=.015).box((1.15, .01, .64), (0, -.045, .55), 'navy', bevel=0).box((.4, .2, .09), (0, 0, .42), 'dark', bevel=.01)
a = new('grandclock', G); a.box((.5, .35, .25), (0, 0, 0), 'wood2', bevel=.02).box((.38, .28, 1.05), (0, 0, .25), 'wood', bevel=.015).box((.5, .35, .5), (0, 0, 1.3), 'wood2', bevel=.02).prism([(-.27, 0), (.27, 0), (0, .2)], .36, (0, 0, 1.8), 'wood').cyl(.18, .02, (0, -.175, 1.55), 'cream', seg=12, rot=(90, 0, 0)).box((.02, .01, .13), (0, -.2, 1.55), 'black', bevel=0).box((.02, .01, .1), (0, -.2, 1.55), 'black', bevel=0, rot=(0, 110, 0)).box((.24, .02, .75), (0, -.14, .4), 'dark', bevel=0).cyl(.07, .02, (0, -.15, .55), 'gold', seg=8, rot=(90, 0, 0))
a = new('chair', G); a.box((.45, .45, .06), (0, 0, .42), 'woodl', bevel=.015).box((.45, .05, .2), (0, .2, .78), 'woodl', bevel=.015); [a.box((.05, .05, .42), (x*.19, y*.19, 0), 'wood', bevel=0) for x in (-1, 1) for y in (-1, 1)]; [a.box((.042, .042, .38), (x*.19, .2, .44), 'wood', bevel=0) for x in (-1, 1)]
a = new('diningtable', G); a.cyl(.72, .06, (0, 0, .7), 'woodl', seg=12, bevel=.015).cyl(.07, .66, (0, 0, .05), 'wood', seg=8).cyl(.34, .06, (0, 0, 0), 'wood', r2=.2, seg=8)
a = new('cushion', G); a.box((.42, .42, .15), (0, 0, 0), 'pink', bevel=.06)
a = new('teddy', G); a.ball(.16, (0, 0, .16), 'wood', (1, .85, 1.05)).ball(.12, (0, -.01, .38), 'wood').ball(.05, (0, -.11, .36), 'woodl').ball(.018, (0, -.16, .375), 'black')
for s in (-1, 1): a.ball(.045, (s*.09, 0, .48), 'wood2').ball(.06, (s*.16, -.04, .22), 'wood2').ball(.07, (s*.09, -.12, .06), 'wood2').ball(.015, (s*.045, -.115, .41), 'black')
a = new('globe', G); a.cyl(.13, .03, (0, 0, 0), 'wood2', seg=8).cyl(.02, .1, (0, 0, .03), 'gold', seg=6).ball(.17, (0, 0, .28), 'blue', sub=2); a.ball(.09, (.08, -.1, .33), 'green', (1, .8, 1), jitter=.2).ball(.08, (-.1, -.07, .24), 'green', jitter=.2).ball(.07, (0, .12, .3), 'green', jitter=.2)
a = new('radio', G); a.box((.42, .17, .24), (0, 0, 0), 'red', bevel=.025).cyl(.075, .01, (-.1, -.085, .12), 'cream', seg=10, rot=(90, 0, 0)).cyl(.075, .01, (.1, -.085, .12), 'cream', seg=10, rot=(90, 0, 0)).rod((.15, .03, .24), (.24, .03, .5), .006, 'steel', seg=4)
a = new('teapot', G); a.ball(.12, (0, 0, .12), 'white', (1, 1, .85)).ball(.03, (0, 0, .24), 'red').rod((.1, 0, .1), (.2, 0, .19), .028, 'white', .016).box((.02, .025, .1), (-.15, 0, .08), 'red', bevel=0).box((.06, .025, .02), (-.12, 0, .17), 'red', bevel=0)
a = new('mug', G); a.cyl(.05, .11, (0, 0, 0), 'yellow', seg=9).cyl(.043, .004, (0, 0, .109), 'wood2', seg=9).box((.035, .015, .06), (.06, 0, .025), 'yellow', bevel=0)
a = new('trashbin', G); a.cyl(.14, .34, (0, 0, 0), 'grey', r2=.18, seg=10).cyl(.165, .01, (0, 0, .338), 'dark', seg=10)
a = new('stool', G); a.cyl(.2, .06, (0, 0, .42), 'red', seg=10, bevel=.015); [a.rod((x*1.15, y*1.15, 0), (x*.7, y*.7, .43), .02, 'wood') for x, y in ring(3, .16)]
a = new('umbrellastand', G); a.cyl(.12, .5, (0, 0, 0), 'navy', r2=.14, seg=9).rod((.02, 0, .2), (.1, 0, .85), .03, 'purple', .012).rod((-.03, .02, .2), (-.09, .03, .8), .03, 'red', .012)
a = new('guitar', G); a.lathe([(.2, -.05), (.2, .05)], 'orange', (0, 0, .22), 9, (90, 0, 0)).lathe([(.145, -.05), (.145, .05)], 'orange', (0, 0, .48), 9, (90, 0, 0)).lathe([(.055, -.052), (.055, .052)], 'dark', (0, 0, .4), 8, (90, 0, 0)).box((.05, .035, .5), (0, -.02, .55), 'wood2', bevel=0).box((.085, .03, .14), (0, -.01, 1.03), 'wood2', bevel=.005)
a = new('box', G); a.box((.5, .4, .32), (0, 0, 0), 'woodl', bevel=.01).box((.08, .41, .325), (0, 0, 0), 'cream', bevel=0)
a = new('fireplace', G); a.box((1.8, .5, .12), (0, 0, 1.1), 'wood2', bevel=.02).box((.4, .42, 1.1), (-.6, 0, 0), 'brick', bevel=.02).box((.4, .42, 1.1), (.6, 0, 0), 'brick', bevel=.02).box((.8, .42, .35), (0, 0, .75), 'brick', bevel=0).box((.8, .04, .75), (0, .19, 0), 'black', bevel=0).box((1.1, .4, 1.6), (0, .02, 1.22), 'brick', bevel=.02)
for s in (-1, 1): a.rod((s*.25, 0, .07), (-s*.25, .06, .12), .05, 'wood2')
for x, hh in ((0, .42), (.13, .3), (-.13, .28)): a.lathe([(.09, 0), (.1, .1), (0, hh)], 'orange' if x else 'yellow', (x, -.02, .1), 6, glow=True)
a = new('window', G); a.box((1.5, .1, 1.5), (0, 0, 0), 'white', bevel=.02).box((1.3, .02, 1.3), (0, -.045, .1), 'navy', bevel=0).box((.06, .04, 1.3), (0, -.05, .1), 'white', bevel=0).box((1.3, .04, .06), (0, -.05, .72), 'white', bevel=0).ball(.13, (.35, -.05, 1.15), 'glowy', (1, .1, 1), glow=True)
for s in (-1, 1): a.box((.35, .1, 1.75), (s*.85, -.06, -.1), 'red', bevel=.03)
a = new('vacuum', G); a.box((.13, .3, .16), (0, .1, -.05), 'red', bevel=.03).cyl(.05, .22, (0, .24, .03), 'steel', r2=.09, seg=9, rot=(-90, 0, 0)).cyl(.092, .03, (0, .46, .03), 'gold', seg=9, rot=(-90, 0, 0)).cyl(.06, .12, (0, .1, .11), 'glowc', seg=8, glow=True).cyl(.066, .02, (0, .1, .22), 'dark', seg=8).box((.035, .05, .12), (0, 0, -.14), 'dark', bevel=.008)
a = new('ghost', G); a.lathe([(.26, 0), (.3, .12), (.28, .4), (.17, .6), (0, .68)], 'ghost', seg=9, glow=True)
for s in (-1, 1): a.ball(.045, (s*.09, -.24, .42), 'black', (1, .6, 1.4)).ball(.07, (s*.3, -.05, .28), 'ghost', glow=True)
a.ball(.05, (0, -.27, .27), 'black', (1, .5, 1.3))

# ---------------------------------------------------------------- god (Jump'n'Run)
G = 'god'
a = new('grassblock', G)      # 2x2x2, Oberkante z=0
a.box((2, 2, 1.7), (0, 0, -2), 'dirt', bevel=.05, jitter=.02).box((2.08, 2.08, .34), (0, 0, -.34), 'green', bevel=.07)
for i in range(4): a.box((.35, .1, .25), (-.75+i*.5, -1.03, -.52), 'green', bevel=.02)
a = new('stoneblock', G); a.box((2, 2, 2), (0, 0, -2), 'stone', bevel=.07); a.box((.6, .05, .3), (-.4, -1, -.7), 'stone2', bevel=.01).box((.5, .05, .25), (.5, -1, -1.4), 'stone2', bevel=.01)
a = new('bridge', G)          # 4 lang (X), Oberkante z=0
for i in range(8): a.box((.44, 1.3, .12), (-1.75+i*.5, 0, -.12), 'wood' if i % 2 else 'woodl', bevel=.02)
for s in (-1, 1): a.box((4, .1, .1), (0, s*.5, -.21), 'wood2', bevel=0)
a = new('platform', G); a.cyl(.95, .22, (0, 0, -.22), 'purple', seg=8, bevel=.04).lathe([(0, -.75), (.75, -.22)], 'stone2', seg=8, jitter=.03).cyl(.5, .01, (0, 0, 0), 'pink', seg=8)
a = new('switch', G); a.cyl(.5, .1, (0, 0, 0), 'stone2', seg=8, bevel=.02).node('knob', (0, 0, .1)).cyl(.36, .14, (0, 0, .08), 'red', seg=8, bevel=.03)
a = new('gear', G); a.lathe([(1.25, -.14), (1.25, .14)], 'gold', seg=12, bevel=.03).cyl(.3, .4, (0, 0, -.2), 'iron', seg=8)
for i, (x, y) in enumerate(ring(12, 1.38)): a.box((.36, .3, .26), (x, y, -.13), 'gold', rot=(0, 0, i*30), bevel=.03)
a = new('flag', G); a.cyl(.3, .1, (0, 0, 0), 'stone', seg=8).cyl(.05, 2.4, (0, 0, .1), 'white', seg=6).node('cloth', (.05, 0, 2)).prism([(.05, 1.7), (.95, 2.05), (.05, 2.4)], .05, (0, 0, 0), 'red')
a = new('bird', G); a.ball(.3, (0, 0, 0), 'purple', (.9, 1.15, .9)).lathe([(.1, 0), (0, .25)], 'orange', (0, -.3, 0), 4, (90, 0, 0))
for s in (-1, 1): a.ball(.08, (s*.13, -.24, .1), 'white').ball(.035, (s*.14, -.31, .1), 'black')
for s, n in ((1, 'L'), (-1, 'R')): a.node('wing_'+n, (s*.24, 0, .05)).prism([(0, -.05), (s*.7, .08), (s*.6, -.08), (0, -.16)], .32, (s*.2, 0, .12), 'pink')
a = new('cage_dome', G); a.lathe([(1.5, 0), (1.45, .8), (1, 1.5), (0, 1.85)], 'sky', seg=10)
a = new('gate', G); [a.box((.35, .4, 2.3), (0, s*1, 0), 'stone', bevel=.04) for s in (-1, 1)]; a.box((.45, 2.6, .35), (0, 0, 2.3), 'stone2', bevel=.05).node('bars'); [a.cyl(.06, 2.3, (0, -.7+i*.35, 0), 'iron', seg=6) for i in range(5)]; a.box((.1, 1.7, .12), (0, 0, 1.2), 'iron', bevel=0)
a = new('wheel', G); a.cyl(.12, .5, (0, 0, 0), 'iron', seg=8).node('rad', (0, 0, .5))
for i, (x, y) in enumerate(ring(10, .55)):
    p = ring(10, .55)[(i+1) % 10]; a.rod((x, y, .55), (p[0], p[1], .55), .07, 'red')
    if i % 2 == 0: a.rod((0, 0, .55), (x, y, .55), .045, 'gold')

# ---------------------------------------------------------------- village
G = 'village'
def house(name, w, d, h, wall, roof, chim=True):
    a = new(name, G)          # offenes Haus: 4 Waende, Tuer vorne, abnehmbares Dach
    t = .18; dw = .9
    a.box((w, d, .1), (0, 0, 0), 'woodl', bevel=0)
    a.box((w, t, h), (0, d/2-t/2, 0), wall, bevel=.03); [a.box((t, d, h), (s*(w/2-t/2), 0, 0), wall, bevel=.03) for s in (-1, 1)]
    sw = (w-dw)/2; [a.box((sw, t, h), (s*(dw/2+sw/2), -d/2+t/2, 0), wall, bevel=.03) for s in (-1, 1)]
    a.box((dw+.1, t, h-1.5), (0, -d/2+t/2, 1.5), wall, bevel=0)
    [a.box((.14, .14, h), (x*(w/2-.03), y*(d/2-.03), 0), 'wood2', bevel=.02) for x in (-1, 1) for y in (-1, 1)]
    [a.box((.12, .24, 1.5), (s*(dw/2+.03), -d/2+t/2, 0), 'wood2', bevel=.01) for s in (-1, 1)]; a.box((dw+.3, .24, .13), (0, -d/2+t/2, 1.5), 'wood2', bevel=.01)
    for s in (-1, 1): a.box((.06, .62, .6), (s*(w/2+.005), 0, .9), 'wood2', bevel=.01).box((.08, .5, .48), (s*(w/2+.005), 0, .96), 'glowy', bevel=0, glow=True)
    a.node('roof', (0, 0, h)); r = h*.62; o = .3
    for s in (-1, 1):
        L = math.hypot(w/2+o, r); ang = math.degrees(math.atan2(r, w/2+o))
        a.box((L+.06, d+2*o, .14), (s*(w/2+o)/2, 0, h+r/2-.05), roof, rot=(0, s*ang, 0), bevel=.03)
        for j in range(1, 3): f = j/3; a.box((.1, d+2*o+.04, .1), (s*(w/2+o)*f, 0, h+r*(1-f)+.03), roof, rot=(0, s*ang, 0), bevel=.02)
        a.prism([(-w/2, 0), (w/2, 0), (0, r*(w/2)/(w/2+o))], .12, (0, s*(d/2-.07), h), wall)
    a.box((.2, d+2*o+.1, .16), (0, 0, h+r-.02), 'wood2', bevel=.03)
    if chim: a.box((.42, .42, 1), (w*.25, d*.2, h+r*.3), 'stone', bevel=.03).box((.52, .52, .14), (w*.25, d*.2, h+r*.3+1), 'stone2', bevel=.02)
house('house_a', 3.6, 3.2, 2.2, 'cream', 'red'); house('house_b', 4.4, 3.4, 2.3, 'white', 'teal'); house('house_c', 3, 3, 2.7, 'sky', 'purple', False)
a = new('well', G); a.lathe([(.8, 0), (.8, .7), (.62, .7), (.62, .15), (0, .15)], 'stone', seg=10).cyl(.62, .02, (0, 0, .3), 'blue', seg=10); [a.box((.1, .1, 1.7), (s*.7, 0, 0), 'wood2', bevel=0) for s in (-1, 1)]
for s in (-1, 1): a.box((.75, 1.3, .08), (s*.33, 0, 1.75), 'red', rot=(0, s*38, 0), bevel=.02)
a.rod((-.7, 0, 1.4), (.7, 0, 1.4), .05, 'wood')
a = new('barrel', G); a.lathe([(.27, 0), (.36, .25), (.36, .55), (.27, .8)], 'wood', seg=10); [a.cyl(r, .06, (0, 0, z), 'iron', seg=10) for z, r in ((.14, .335), (.6, .36))]
a = new('haybale', G); a.lathe([(.5, -.5), (.5, .5)], 'straw', (0, 0, .5), 10, (90, 0, 0), bevel=.05); [a.lathe([(.512, -.04), (.512, .04)], 'orange', (0, y, .5), 10, (90, 0, 0)) for y in (-.25, .25)]
a = new('fence', G); [a.box((.12, .1, .8), (x, 0, 0), 'woodl', bevel=.02) for x in (-.9, 0, .9)]; [a.box((2, .06, .12), (0, -.06, z), 'wood', bevel=.015) for z in (.25, .55)]
a = new('cart', G); a.box((1.6, .95, .1), (0, 0, .5), 'wood', bevel=.01); [a.box((1.6, .07, .35), (0, s*.45, .58), 'woodl', bevel=.01) for s in (-1, 1)]; a.box((.07, .9, .35), (.78, 0, .58), 'woodl', bevel=.01); [a.lathe([(.42, -.05), (.42, .05)], 'wood2', (-.1, s*.56, .42), 10, (90, 0, 0)) for s in (-1, 1)]; [a.rod((-.75, s*.35, .55), (-1.7, s*.3, .35), .04, 'wood2') for s in (-1, 1)]
a = new('catapult', G); [a.box((2.6, .18, .22), (0, s*.6, .25), 'wood', bevel=.03) for s in (-1, 1)]; [a.box((.18, 1.3, .18), (x, 0, .28), 'wood2', bevel=.02) for x in (-1.1, 1.1)]
for s in (-1, 1): [a.lathe([(.34, -.07), (.34, .07)], 'wood2', (x, s*.78, .34), 9, (90, 0, 0)) for x in (-.95, .95)]; a.rod((-.4, s*.6, .4), (.1, s*.6, 1.55), .09, 'wood').rod((.6, s*.6, .4), (.1, s*.6, 1.55), .09, 'wood')
a.rod((.1, -.7, 1.5), (.1, .7, 1.5), .08, 'iron').node('arm', (.1, 0, 1.1)).box((3, .2, .18), (-.65, 0, 1.02), 'woodl', bevel=.03).lathe([(.1, 0), (.38, .15), (.42, .3), (.34, .3), (0, .12)], 'wood2', (-2, 0, 1.15), 9).box((.5, .7, .55), (.75, 0, .75), 'stone2', bevel=.05)
a = new('part_wheel', G); a.lathe([(.36, -.08), (.36, .08)], 'wood2', (0, 0, .36), 9, (90, 0, 0)).lathe([(.13, -.12), (.13, .12)], 'gold', (0, 0, .36), 8, (90, 0, 0))
a = new('part_beam', G); a.box((1.1, .22, .22), (0, 0, 0), 'woodl', bevel=.03); [a.box((.1, .25, .25), (s*.4, 0, -.01), 'gold', bevel=.01) for s in (-1, 1)]
a = new('part_rope', G); a.lathe([(.18, 0), (.32, .05), (.32, .2), (.18, .25)], 'straw', seg=10).cyl(.19, .255, (0, 0, 0), 'wood2', seg=8)
a = new('part_bucket', G); a.lathe([(.18, 0), (.32, .4), (.26, .4), (0, .1)], 'steel', seg=9).cyl(.3, .05, (0, 0, .3), 'gold', seg=9)
a = new('part_weight', G); a.box((.5, .5, .4), (0, 0, 0), 'iron', bevel=.07, taper=.75).lathe([(.1, -.03), (.1, .03)], 'gold', (0, 0, .45), 8, (90, 0, 0))
a = new('cage', G); a.box((2.4, 2.4, .15), (0, 0, 0), 'wood2', bevel=.03).box((2.4, 2.4, .15), (0, 0, 2.1), 'wood2', bevel=.03)
for i in range(6):
    t = -1.05+i*.42; [a.cyl(.05, 2, (x, y, .12), 'gold', seg=6) for x, y in ((t, -1.05), (t, 1.05), (-1.05, t), (1.05, t))]
a = new('tower', G); a.box((2, 2, 4.2), (0, 0, 0), 'white', bevel=.05).box((2.2, 2.2, .2), (0, 0, 4.2), 'wood2', bevel=.03).lathe([(1.65, 0), (0, 2.4)], 'navy', (0, 0, 4.4), 4).cyl(.4, .05, (0, -1.02, 3.3), 'cream', seg=12, rot=(90, 0, 0)).box((.05, .02, .3), (0, -1.09, 3.3), 'black', bevel=0).box((.7, .1, 1.3), (0, -1, 0), 'wood2', bevel=.03).ball(.12, (0, 0, 6.85), 'gold')
human('wichtel', G, .9, shirt='green2', pants='wood2', shoes='wood', hat='cone', extra='red', fat=1.1)
a = new('giant_head', G); a.ball(.17, (0, 0, 0), 'skin2', (.9, .95, 1.15), sub=2, jitter=.03).box((.1, .08, .09), (0, -.17, -.05), 'skin2', bevel=.025).lathe([(.05, -.3), (.17, -.12), (.165, -.04)], 'orange', (0, -.02, 0), 8).box((.24, .06, .035), (0, -.145, .055), 'orange', bevel=.012)
for s in (-1, 1): a.ball(.026, (s*.06, -.15, .02), 'white').ball(.012, (s*.06, -.172, .02), 'black').ball(.045, (s*.16, .01, 0), 'skin2', (.5, 1, 1.2))
a = new('giant_body', G); a.lathe([(.14, -1), (.3, -.75), (.32, -.45), (.1, -.24)], 'purple', seg=10, scale=(1, .7)).cyl(.315, .06, (0, 0, -.72), 'wood2', seg=10, scale=(1, .7))

# ---------------------------------------------------------------- heist
G = 'heist'
human('guard', G, 1.8, shirt='navy', pants='dark', hat='cap', extra='navy', fat=1.12).use('arm_R').cyl(.03, .3, (-.3, -.06, .72), 'yellow', seg=7, rot=(90, 0, 0))
a = new('camera', G); a.box((.12, .1, .12), (0, .1, -.06), 'dark', bevel=.01).node('cam', (0, 0, 0)).box((.16, .34, .16), (0, -.12, -.12), 'steel', bevel=.025).cyl(.055, .06, (0, -.29, -.04), 'black', seg=9, rot=(90, 0, 0)).ball(.02, (.05, -.29, .03), 'glowr', glow=True)
a = new('laser', G); a.box((.16, .12, .22), (0, 0, -.11), 'dark', bevel=.02).cyl(.035, .04, (0, -.06, 0), 'glowr', seg=8, rot=(90, 0, 0), glow=True)
a = new('door', G); a.box((.14, .26, 2.3), (-.62, 0, 0), 'iron', bevel=.02).box((.14, .26, 2.3), (.62, 0, 0), 'iron', bevel=.02).box((1.38, .26, .16), (0, 0, 2.25), 'iron', bevel=.02).node('leaf', (0, 0, 0)).box((1.1, .1, 2.24), (0, 0, .01), 'blue', bevel=.015).box((.8, .13, .55), (0, 0, 1.4), 'navy', bevel=.01).box((.8, .13, .5), (0, 0, .5), 'navy', bevel=.01)
a = new('lock', G); a.box((.4, .12, .5), (0, 0, -.25), 'steel', bevel=.03).cyl(.13, .03, (0, -.06, .02), 'gold', seg=12, rot=(90, 0, 0)).box((.025, .03, .1), (0, -.085, -.03), 'black', bevel=0)
a = new('safe', G); a.box((1.2, .12, 1.4), (0, .49, .1), 'iron', bevel=0); [a.box((.12, 1.1, 1.4), (s*.6, 0, .1), 'iron', bevel=.02) for s in (-1, 1)]; [a.box((1.32, 1.1, .12), (0, 0, z), 'iron', bevel=.02) for z in (.06, 1.44)]; a.box((1.1, .9, .06), (0, .05, .7), 'steel', bevel=0)
for i in range(5): a.box((.2, .1, .07), (-.36+i*.18, 0, .76), 'gold', bevel=.012); a.box((.2, .1, .07), (-.27+i*.13, .02, .83), 'gold', bevel=.012)
for x in (-.3, 0, .3): a.box((.24, .4, .16), (x, .05, .18), 'green', bevel=.01).box((.07, .41, .165), (x, .05, .18), 'cream', bevel=0)
a.node('leaf', (-.6, -.5, .75)).box((1.08, .14, 1.26), (0, -.5, .17), 'steel', bevel=.03).box((.86, .04, 1.02), (0, -.58, .29), 'iron', bevel=.015)
a.node('dial', (-.12, -.62, .85), 'leaf').cyl(.17, .06, (-.12, -.6, .85), 'black', seg=16, rot=(90, 0, 0)).box((.02, .01, .07), (-.12, -.665, .92), 'white', bevel=0).cyl(.05, .04, (-.12, -.65, .85), 'steel', seg=8, rot=(90, 0, 0))
a.node('handle', (.27, -.62, .85), 'leaf').cyl(.05, .08, (.27, -.6, .85), 'gold', seg=8, rot=(90, 0, 0)); [a.rod((.27, -.66, .85), (.27+x, -.66, .85+y), .022, 'gold') for x, y in ring(3, .16, .5)]
a = new('desk', G); a.box((1.6, .75, .06), (0, 0, .7), 'woodl', bevel=.012); a.box((.45, .65, .7), (.5, 0, 0), 'iron', bevel=.015).box((.06, .65, .7), (-.72, 0, 0), 'iron', bevel=.01); [a.box((.4, .02, .18), (.5, -.33, .07+i*.21), 'steel', bevel=.004) for i in range(3)]; a.box((.55, .05, .36), (-.2, .15, .86), 'black', bevel=.012).box((.5, .01, .3), (-.2, .12, .89), 'glowc', bevel=0, glow=True).box((.18, .12, .1), (-.2, .16, .76), 'dark', bevel=0).box((.42, .15, .025), (-.2, -.13, .76), 'dark', bevel=.005)
a = new('server', G); a.box((.65, .7, 1.95), (0, 0, 0), 'dark', bevel=.02)
for i in range(7): a.box((.55, .02, .2), (0, -.35, .12+i*.25), 'iron', bevel=0); [a.box((.03, .01, .03), (-.2+j*.07, -.365, .2+i*.25), ('glowg', 'glowc', 'glowr')[(i*j+i) % 3], bevel=0, glow=True) for j in range(3)]
a = new('cablebox', G); a.box((.5, .12, .6), (0, 0, 0), 'steel', bevel=.015).box((.42, .02, .5), (0, -.06, .05), 'dark', bevel=0); [a.box((.4, .03, .02), (0, -.08, z), 'iron', bevel=0) for z in (.07, .5)]
a = new('cash', G); a.box((.24, .12, .07), (0, 0, -.035), 'green', bevel=.008).box((.06, .125, .075), (0, 0, -.037), 'cream', bevel=0)
a = new('goldbar', G); a.box((.2, .09, .06), (0, 0, -.03), 'gold', bevel=.01, taper=(.9, .75))
a = new('vending', G); a.box((.9, .75, 1.9), (0, 0, 0), 'red', bevel=.03).box((.55, .02, 1.2), (-.12, -.375, .5), 'glowc', bevel=0, glow=True); [a.box((.08, .06, .12), (-.3+i*.12, -.39, .6+j*.3), ('yellow', 'green', 'purple', 'orange')[(i+j) % 4], bevel=0) for i in range(4) for j in range(4)]; a.box((.12, .02, .3), (.33, -.375, 1.1), 'dark', bevel=0)
a = new('exitsign', G); a.box((.7, .06, .28), (0, 0, 0), 'glowg', bevel=0, glow=True).box((.76, .05, .34), (0, .02, -.03), 'dark', bevel=.01)

# ---------------------------------------------------------------- dungeon
G = 'dungeon'
a = new('wall', G)            # 2 breit, 3 hoch, 0.4 tief
a.box((2, .34, 3), (0, 0, 0), 'stone2', bevel=0)
for r in range(6):
    x = -1+(r % 2)*-.33
    while x < 1:
        w = .66; x0, x1 = max(x, -1), min(x+w, 1)
        if x1-x0 > .1: a.box((x1-x0-.05, .4+a.rng.uniform(-.03, .05), .44), ((x0+x1)/2, 0, r*.5+.03), 'stone2' if a.rng.random() < .6 else 'stone', bevel=.03)
        x += w
a = new('floor', G); a.box((2, 2, .2), (0, 0, -.23), 'iron', bevel=0); [a.box((.94, .94, .2), (x*.5, y*.5, -.2+a.rng.uniform(-.012, .0)), 'stone2', bevel=.03) for x in (-1, 1) for y in (-1, 1)]
a = new('torch', G); a.box((.12, .08, .25), (0, .04, -.1), 'iron', bevel=.01).rod((0, 0, -.05), (0, -.16, .3), .035, 'wood').cyl(.06, .07, (0, -.17, .28), 'iron', r2=.08, seg=7).lathe([(.06, 0), (.09, .09), (0, .32)], 'orange', (0, -.17, .34), 6, glow=True).lathe([(.03, 0), (.05, .05), (0, .18)], 'yellow', (0, -.19, .35), 6, glow=True)
a = new('sword', G); a.cyl(.018, .16, (0, 0, 0), 'wood2', seg=7, rot=(-90, 0, 0)); a.ball(.03, (0, -.02, 0), 'gold').box((.2, .035, .045), (0, .17, -.022), 'gold', bevel=.01)
a.prism([(-.035, .19), (.035, .19), (.03, .85), (0, .98), (-.03, .85)], .014, (0, 0, 0), 'steel', rot=(-90, 0, 0)).box((.012, .6, .02), (0, .5, -.01), 'white', bevel=0)
a = new('shield', G); a.lathe([(.32, 0), (.3, .035), (0, .07)], 'blue', (0, 0, 0), 12, (0, 90, 0)).lathe([(.34, -.01), (.34, .03), (.29, .045), (.29, -.01)], 'steel', (0, 0, 0), 12, (0, 90, 0)).lathe([(.09, 0), (.06, .06), (0, .08)], 'gold', (.05, 0, 0), 8, (0, 90, 0))
a = new('chest', G); a.box((1, .6, .42), (0, 0, 0), 'wood', bevel=.02); [a.box((.1, .64, .44), (x, 0, 0), 'gold', bevel=.01) for x in (-.4, .4)]; a.box((.9, .5, .02), (0, 0, .415), 'gold', bevel=0); [a.ball(.07, (a.rng.uniform(-.35, .35), a.rng.uniform(-.18, .18), .45), ('yellow', 'gold', 'glowc')[i % 3]) for i in range(9)]
a.node('lid', (0, .3, .42)).lathe([(.3, -.507), (.3, .507)], 'wood', (0, 0, .43), 12, (0, 90, 0), scale=(.6, 1)); [a.lathe([(.32, -.05), (.32, .05)], 'gold', (x, 0, .42), 12, (0, 90, 0), scale=(.62, 1)) for x in (-.4, .4)]; a.box((.14, .06, .18), (0, -.31, .33), 'gold', bevel=.01)
a = new('spikes', G); a.box((1.6, 1.6, .04), (0, 0, 0), 'iron', bevel=.01); [a.cyl(.07, .01, (-.6+x*.4, -.6+y*.4, .036), 'black', seg=6) for x in range(4) for y in range(4)]; a.node('spikes_up'); [a.lathe([(.05, 0), (0, .7)], 'steel', (-.6+x*.4, -.6+y*.4, 0), 5) for x in range(4) for y in range(4)]
a = new('arrowtrap', G); a.box((.6, .3, .6), (0, 0, -.3), 'stone2', bevel=.04).box((.3, .05, .3), (0, -.14, -.15), 'black', bevel=0).box((.08, .06, .08), (0, -.16, .19), 'glowr', bevel=0, glow=True)
a = new('arrow', G); a.rod((0, .3, 0), (0, -.3, 0), .012, 'woodl', seg=5).lathe([(.035, 0), (0, .1)], 'steel', (0, -.3, 0), 4, (90, 0, 0)).box((.07, .1, .006), (0, .25, 0), 'red', bevel=0).box((.006, .1, .07), (0, .25, -.035), 'red', bevel=0)
a = new('potion', G); a.lathe([(.05, 0), (.075, .05), (.06, .11), (.024, .15), (.024, .2)], 'glowr', (0, 0, -.08), 8, glow=True).cyl(.028, .035, (0, 0, .11), 'wood', seg=7)
a = new('lever', G); a.box((.24, .1, .36), (0, 0, -.18), 'iron', bevel=.02).node('stick', (0, -.05, 0)).rod((0, -.05, 0), (0, -.3, .22), .022, 'wood').ball(.045, (0, -.31, .23), 'red')
a = new('portcullis', G); [a.cyl(.04, 2.8, (-.9+i*.3, 0, 0), 'iron', seg=6) for i in range(7)]; [a.box((2, .1, .1), (0, 0, z), 'iron', bevel=.01) for z in (.5, 1.3, 2.1)]
a = human('skeleton', G, 1.6, 'bone', 'bone', 'bone', 'bone', fat=.55, face=False); k = 1.6/1.7
for i in range(3): a.use('body').box((.34*k, .22*k, .05), (0, 0, (.85+i*.11)*k), 'bone', bevel=.012)
a.use('head').box((.2, .02, .04), (0, -.162, 1.21), 'black', bevel=0); [a.box((.09, .02, .1), (s*.08, -.162, 1.31), 'black', bevel=0).box((.035, .02, .035), (s*.08, -.17, 1.34), 'glowr', bevel=0, glow=True) for s in (-1, 1)]
a.use('arm_R').box((.05, .7, .03), (-.18, -.36, .68), 'steel', bevel=.008).box((.05, .04, .16), (-.18, -.05, .615), 'wood2', bevel=0)
a = human('ogre', G, 2.4, 'ogre', 'wood2', 'dark', 'ogre', fat=1.7, sleeve='ogre'); a.use('head'); [a.lathe([(.04, 0), (0, .16)], 'white', (s*.12, -.25, 1.78), 5) for s in (-1, 1)]; a.box((.4, .06, .07), (0, -.24, 2.03), 'green2', bevel=.02); a.use('arm_R').rod((-.62, -.05, 1.04), (-.62, -1.2, 1.35), .07, 'wood', .17, seg=7)
a = new('heart', G); a.prism([(0, -.12), (.12, .02), (.11, .09), (.05, .11), (0, .06), (-.05, .11), (-.11, .09), (-.12, .02)], .06, (0, 0, 0), 'glowr', glow=True)

# ---------------------------------------------------------------- party
G = 'party'
human('guest_1', G, 1.75, shirt='black', pants='dark', hair='short', extra='black'); human('guest_2', G, 1.7, shirt='red', dress=True, hair='long', extra='yellow', sleeve='skin'); human('guest_3', G, 1.72, 'skin2', shirt='white', pants='navy', hair='short', extra='black')
human('guest_4', G, 1.68, 'skin2', shirt='purple', dress=True, hair='bun', extra='black', sleeve='skin2'); human('guest_5', G, 1.78, shirt='green2', pants='green2', hat='top', fat=1.15); human('guest_6', G, 1.66, shirt='teal', dress=True, hair='bun', extra='orange', sleeve='skin')
human('detective', G, 1.78, shirt='woodl', pants='wood2', hat='fedora')
a = new('glass', G); a.cyl(.035, .008, (0, 0, -.06), 'sky', seg=8).cyl(.006, .06, (0, 0, -.055), 'sky', seg=5).lathe([(.01, 0), (.032, .04), (.028, .09)], 'yellow', seg=8)
a = new('bar', G); a.box((4, .7, 1.05), (0, 0, 0), 'wood2', bevel=.02).box((4.2, .9, .08), (0, 0, 1.05), 'woodl', bevel=.02); [a.box((.85, .04, .7), (-1.5+i, -.36, .18), 'wood', bevel=.015) for i in range(4)]; [a.lathe([(.05, 0), (.05, .2), (.02, .27), (.02, .34)], ('green', 'red', 'teal', 'gold', 'purple')[i % 5], (-1.6+i*.28, .2, 1.13), 7) for i in range(6)]
a = new('buffet', G); a.box((2.4, .9, .8), (0, 0, 0), 'white', bevel=.03).box((2.5, 1, .05), (0, 0, .8), 'cream', bevel=.015).cyl(.3, .16, (0, 0, .85), 'pink', seg=12).cyl(.2, .14, (0, 0, 1.01), 'cream', seg=12).ball(.05, (0, 0, 1.2), 'red'); [a.cyl(.2, .02, (x, 0, .85), 'steel', seg=10) for x in (-.8, .8)]; [a.ball(.06, (s*.8+x, y, .9), ('orange', 'green', 'red')[i % 3]) for s in (-1, 1) for i, (x, y) in enumerate(ring(5, .1))]
a = new('speaker', G); a.box((.6, .5, 1.3), (0, 0, 0), 'black', bevel=.03); [a.cyl(r, .02, (0, -.25, z), 'grey', seg=12, rot=(90, 0, 0)).cyl(r*.4, .03, (0, -.26, z), 'dark', seg=8, rot=(90, 0, 0)) for r, z in ((.21, .4), (.14, .95))]
a = new('discoball', G); a.ball(.4, (0, 0, 0), 'steel', sub=2).cyl(.03, .8, (0, 0, .38), 'dark', seg=6)
a = new('hightable', G); a.cyl(.4, .05, (0, 0, 1.05), 'white', seg=12, bevel=.01).cyl(.04, 1.05, (0, 0, 0), 'steel', seg=8).cyl(.28, .04, (0, 0, 0), 'steel', seg=10)
a = new('piano', G); a.box((1.6, .7, .3), (0, .1, .7), 'black', bevel=.03).box((1.6, .3, .06), (0, -.35, .72), 'white', bevel=0); [a.box((.05, .16, .03), (-.7+i*.1, -.29, .775), 'black', bevel=0) for i in range(15) if i % 7 not in (2, 6)]; [a.box((.1, .1, .7), (x, y, 0), 'black', bevel=0) for x in (-.7, .7) for y in (-.4, .35)]; a.box((1.6, .06, .5), (0, .4, 1), 'black', bevel=.01)
a = new('briefcase', G); a.box((.42, .13, .3), (0, 0, 0), 'wood2', bevel=.02).box((.14, .04, .05), (0, 0, .3), 'gold', bevel=.01)
a = new('statuette', G); a.box((.2, .2, .1), (0, 0, 0), 'black', bevel=.01).lathe([(.05, 0), (.07, .15), (.04, .3)], 'gold', (0, 0, .1), 8).ball(.06, (0, 0, .45), 'gold')
a = new('phone', G); a.box((.3, .22, .09), (0, 0, 0), 'red', bevel=.03).box((.34, .08, .07), (0, 0, .11), 'red', bevel=.025).cyl(.06, .01, (0, -.08, .085), 'cream', seg=10, rot=(25, 0, 0))

# ================================================================ Export + Vorschau
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
want = [x for x in args if not x.startswith('-')]
bpy.ops.wm.read_factory_settings(use_empty=True)
os.makedirs(SHOTS, exist_ok=True)
G = 'magic'
def band(a, r, w, z, col, seg=24): [a.box((2*math.pi*r/seg*1.06, w, .014), (math.cos(t)*r, math.sin(t)*r, z), col, (0, 0, math.degrees(t)+90), bevel=0, glow=True) for t in (2*math.pi*i/seg for i in range(seg))]; return a
for i, (robe, hat, skin) in enumerate((('blue', 'navy', 'skin'), ('red', 'brick', 'skin2'), ('green2', 'green', 'skin'), ('purple', 'pink', 'skin2'))):
    a = human(f'mage_{i+1}', G, 1.7, skin, shirt=robe, dress=True, hat='cone', extra=hat, sleeve=robe); a.use('head').cyl(.36, .035, (0, .01, 1.5), hat, seg=10)
    if i % 2 == 0: a.box((.12, .1, .34), (0, -.18, .97), 'white', bevel=.02, taper=(2.4, 1))
    a.use('body').cyl(.215, .06, (0, 0, .8), 'gold', seg=9)
a = new('fireball', G); a.ball(.16, (0, 0, 0), 'glowy', glow=True, jitter=.12).ball(.2, (0, .06, 0), 'orange', (1, 1.1, 1), glow=True, jitter=.2)
for x, z, l in ((0, .06, .55), (.1, -.05, .4), (-.1, -.03, .42)): a.rod((x, .1, z), (x*1.3, l, z*1.4), .1, 'glowr', .005, seg=5, glow=True)
a = new('iceshard', G); a.rod((0, .04, 0), (0, -.3, 0), .085, 'glowc', .004, seg=6, glow=True).rod((0, .04, 0), (0, .2, 0), .085, 'sky', .004, seg=6, glow=True)
a = new('manaball', G); a.ball(.1, (0, 0, 0), 'white', glow=True).lathe([(.15, -.02), (.17, 0), (.15, .02)], 'purple', seg=10, rot=(25, 20, 0), glow=True).lathe([(.15, -.02), (.17, 0), (.15, .02)], 'glowc', seg=10, rot=(-35, 60, 0), glow=True)
a = new('boulder', G); a.ball(.36, (0, 0, 0), 'stone2', jitter=.18, sub=1)
for r in ((90, 0, 20), (90, 40, 80), (20, 60, 0)): a.lathe([(.33, -.02), (.365, 0), (.33, .02)], 'purple', seg=9, rot=r, glow=True)
a = new('sickle', G); a.prism([(1.5*math.sin(-1.15+i*.23), 1.5*math.cos(-1.15+i*.23)-1.2) for i in range(11)] + [(1.45*math.sin(1.1-i*.22), .824*math.cos(1.1-i*.22)-.924) for i in range(11)], .05, (0, 0, 0), 'glowg', rot=(-90, 0, 0), glow=True)
a = new('bolt', G); pts = [(0, 0, 0), (.18, 0, .8), (-.12, 0, .9), (.15, .05, 1.9), (-.15, 0, 2), (.12, 0, 3.2), (-.1, 0, 3.3), (.1, 0, 5)]
for p0, p1 in zip(pts, pts[1:]): a.rod(p0, p1, .05, 'glowy', .06, seg=5, glow=True)
a = new('duelstone', G); a.lathe([(.4, -.9), (.62, -.25), (.66, 0)], 'stone2', seg=9, jitter=.03).cyl(.6, .04, (0, 0, 0), 'stone', seg=9); band(a, .44, .05, .038, 'glowc', 12)
a = new('arena', G); a.lathe([(.5, -3.4), (1.7, -1.6), (2.5, -.5), (2.7, -.12)], 'stone2', seg=14, jitter=.07).cyl(2.7, .12, (0, 0, -.12), 'stone', seg=14, bevel=.02)
for r, c in ((2.2, 'glowc'), (1.2, 'purple')): band(a, r, .07, 0, c, 28)
for i, (x, y) in enumerate(ring(8, 1.7)): a.box((.2, .05, .012), (x, y, 0), 'glowc', (0, 0, i*45), bevel=0, glow=True).box((.05, .2, .012), (x, y, 0), 'glowc', (0, 0, i*45+30), bevel=0, glow=True)
a = new('obelisk', G); a.box((.8, .8, .25), (0, 0, 0), 'stone2', bevel=.04).box((.55, .55, 2.6), (0, 0, .25), 'stone', bevel=.04, taper=.65).lathe([(.25, 0), (0, .35)], 'gold', (0, 0, 2.85), 4, (0, 0, 0)); [a.box((.16, .02, .05), (0, -.262+z*.035, z), 'glowc', (0, r, 0), bevel=0, glow=True) for z, r in ((.8, 40), (1.1, -40), (1.45, 0), (1.8, 60), (2.1, -30))]
a = new('ruin', G); a.cyl(.45, .2, (0, 0, 0), 'stone2', seg=10).cyl(.33, 1.5, (0, 0, .2), 'stone', r2=.3, seg=10).lathe([(.3, 1.7), (.31, 1.85), (.12, 2.2)], 'stone', seg=10, jitter=.06).box((.5, .4, .3), (.75, -.2, 0), 'stone', (0, 12, 30), bevel=.04)

G = 'city'
def building(name, w, h, wall, trim, flat=True):
    a = new(name, G); a.box((w, w, h), (0, 0, 0), wall, bevel=0).box((w+.3, w+.3, .5), (0, 0, 0), 'iron', bevel=.05).box((w+.3, w+.3, .35), (0, 0, h), trim, bevel=.05).box((w-.5, w-.5, .1), (0, 0, h+.3), 'dark', bevel=0)
    fl = int((h-1)//2.6); n = int((w-1)//2.2)
    for f_ in range(fl):
        for i in range(n):
            for sd in range(4):
                lit = a.rng.random() < .2; u = (i-(n-1)/2)*2.2; z = 1.3+f_*2.6; q = w/2+.02; at = ((u, -q), (q, u), (u, q), (-q, u))[sd]
                if f_ == 0 and i == n//2 and sd % 2 == 0: a.box((1.2, .1, 2.2), (at[0], at[1], 0), 'wood2', bevel=.02); continue
                a.box((1.1, .08, 1.4) if sd % 2 == 0 else (.08, 1.1, 1.4), (at[0], at[1], z), 'yellow' if lit else 'black', bevel=0, glow=lit)
    a.box((1.6, 1.2, 1), (w*.2, w*.15, h+.35), 'grey', bevel=.05).cyl(.5, 1.3, (-w*.25, -w*.2, h+.35), 'wood2', seg=8).rod((w*.3, -w*.3, h), (w*.3, -w*.3, h+2.5), .04, 'iron')
building('bld_1', 10, 7, 'brick', 'cream'); building('bld_2', 10, 10, 'stone2', 'grey'); building('bld_3', 10, 13, 'navy', 'blue'); building('bld_4', 10, 5, 'dirt', 'woodl'); building('bld_5', 10, 9, 'iron', 'teal')
for n_, c in (('car_1', 'red'), ('car_2', 'teal'), ('car_3', 'cream')):
    a = new(n_, G); a.box((1.8, 4.2, .6), (0, 0, .35), c, bevel=.12).box((1.6, 2.2, .6), (0, .2, .92), 'black', bevel=.1, taper=.82).box((1.32, 1.75, .06), (0, .2, 1.5), c, bevel=.02)
    [a.cyl(.36, .24, (sx*.92-.12, sy*1.35, .36), 'black', seg=9, rot=(0, 90, 0)) for sx in (-1, 1) for sy in (-1, 1)]; [a.box((.35, .05, .16), (sx*.6, -2.11, .6), 'cream', bevel=0).box((.35, .05, .14), (sx*.6, 2.11, .6), 'red', bevel=0) for sx in (-1, 1)]
a = new('streetlamp', G); a.cyl(.16, .3, (0, 0, 0), 'iron', seg=7).rod((0, 0, .2), (0, 0, 4.6), .06, 'iron').rod((0, 0, 4.6), (0, -1.1, 4.8), .05, 'iron').box((.3, .6, .08), (0, -1.2, 4.72), 'iron', bevel=.02).box((.22, .5, .04), (0, -1.2, 4.68), 'glowy', glow=True, bevel=0)
a = new('barrier', G); a.box((2, .55, 1), (0, 0, 0), 'stone', bevel=.05, taper=(1, .45)); [a.box((.35, .02, .25), (-.7+i*.7, -.21, .55), 'red', (-9, 0, 0), bevel=0) for i in range(3)]
a = new('dumpster', G); a.box((1.9, 1.1, 1.1), (0, 0, .12), 'green2', bevel=.04, taper=(1.05, 1.1)).box((2.05, 1.25, .1), (0, 0, 1.22), 'dark', bevel=.02); [a.cyl(.1, .1, (sx*.75-.05, sy*.4, .1), 'black', seg=7, rot=(0, 90, 0)) for sx in (-1, 1) for sy in (-1, 1)]
a = new('jammer', G); a.box((.9, .7, .8), (0, 0, 0), 'iron', bevel=.04).box((.7, .04, .4), (0, -.36, .25), 'dark', bevel=0).box((.12, .03, .12), (-.2, -.385, .4), 'glowr', bevel=0, glow=True).box((.3, .03, .08), (.12, -.385, .42), 'yellow', bevel=0).rod((.25, .1, .8), (.25, .1, 2.1), .025, 'steel').rod((-.25, .1, .8), (-.25, .1, 1.7), .025, 'steel').lathe([(.03, 0), (.28, .12)], 'grey', (.25, .02, 1.5), 9, (75, 0, 0))
a = new('rifle', G); a.box((.055, .5, .09), (0, -.12, -.01), 'dark', bevel=.008).rod((0, -.37, .04), (0, -.62, .04), .014, 'iron').rod((0, -.6, .04), (0, -.7, .04), .022, 'black').box((.045, .07, .16), (0, .02, -.15), 'black', (15, 0, 0), bevel=.008).box((.04, .08, .2), (0, -.17, -.2), 'iron', (-10, 0, 0), bevel=.006).box((.045, .22, .1), (0, .24, -.045), 'dark', bevel=.01).box((.03, .16, .03), (0, -.1, .08), 'black', bevel=0).box((.04, .06, .05), (0, -.08, .1), 'iron', bevel=.006).box((.02, .01, .02), (0, -.05, .117), 'glowr', bevel=0, glow=True)
a = new('drone', G); a.box((.5, .6, .18), (0, 0, 0), 'dark', bevel=.05).ball(.1, (0, -.25, -.06), 'black').box((.06, .03, .03), (0, .31, .08), 'glowr', bevel=0, glow=True)
for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))): a.use('body').rod((sx*.2, sy*.2, .1), (sx*.62, sy*.62, .16), .03, 'iron').node(f'rotor{i}', (sx*.62, sy*.62, .2)).box((.7, .05, .015), (sx*.62, sy*.62, .2), 'grey', bevel=0)
a = new('supply', G); a.box((.7, .7, .55), (0, 0, 0), 'green2', bevel=.04).box((.74, .16, .57), (0, 0, 0), 'dark', bevel=.01).box((.3, .02, .1), (0, -.36, .3), 'white', bevel=0).box((.1, .02, .3), (0, -.361, .2), 'white', bevel=0).node('chute', (0, 0, .5)); [a.rod((sx*.3, sy*.3, .5), (sx*.7, sy*.7, 1.9), .008, 'cream', seg=4) for sx in (-1, 1) for sy in (-1, 1)]; a.lathe([(1.1, 1.85), (.95, 2.25), (.5, 2.55), (0, 2.65)], 'orange', seg=10)
a = new('rocket', G); a.rod((0, 0, 0), (0, 0, 1), .08, 'steel').lathe([(.08, 0), (0, -.25)][::-1], 'red', (0, 0, 0), 7); [a.box((.02, .3, .25), (0, 0, .8), 'red', (0, 0, r), bevel=0) for r in (0, 90)]; a.lathe([(.07, 1), (0, 1.7)], 'glowy', seg=6, glow=True)
a = new('heli', G); a.box((1.7, 3.6, 1.6), (0, 0, .6), 'green2', bevel=.3).box((1.5, .6, .8), (0, -1.6, 1.2), 'black', bevel=.15).box((.4, 3.6, .45), (0, 3.2, 1.5), 'green2', bevel=.08, taper=.8).box((.12, .7, 1.1), (0, 4.8, 1.6), 'green2', bevel=.03).cyl(.15, .4, (0, 0, 2.2), 'iron', seg=7); [a.box((.1, 3, .08), (sx*.9, 0, 0), 'iron', bevel=.02).rod((sx*.9, -.8, .05), (sx*.6, -.8, .7), .04, 'iron').rod((sx*.9, .8, .05), (sx*.6, .8, .7), .04, 'iron') for sx in (-1, 1)]
a.node('rotor', (0, 0, 2.6)).box((9, .22, .05), (0, 0, 2.6), 'dark', bevel=0).box((.22, 9, .05), (0, 0, 2.6), 'dark', bevel=0)
a = human('trooper', G, 1.78, shirt='dark', pants='iron', shoes='black', hat='cap', extra='black', fat=1.1); a.use('head').box((.38, .06, .17), (0, -.17, 1.22), 'red', bevel=.01); a.use('body').box((.46, .34, .34), (0, 0, .85), 'wood2', bevel=.03)
a.use('arm_R').box((.06, .1, .75), (-.25, -.08, .3), 'black', bevel=.01)

sc = bpy.context.scene; groups = {}
for a in A: groups.setdefault(a.group, []).append(a)
for g, items in groups.items():
    if want and g not in want: continue
    col = bpy.data.collections.new(g); sc.collection.children.link(col)
    for a in items: a.build(col)
    bpy.ops.object.select_all(action='DESELECT')
    for o in col.all_objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{g}.glb', export_format='GLB', use_selection=True, export_vertex_color='MATERIAL', export_all_vertex_colors=False, export_yup=True, export_animations=False, export_texcoords=False, export_extras=True)
    print(f'GROUP {g}: {len(items)} Modelle, {sum(a.tris for a in items)} Dreiecke, max {max((a.tris, a.name) for a in items)}, {os.path.getsize(f"{OUT}/{g}.glb")//1024} KB')
    col.hide_render = True
if '--noshots' in args: sys.exit()
from mathutils import Vector
p = bpy.context.preferences; import addon_utils; addon_utils.enable('cycles')
cp = p.addons['cycles'].preferences; cp.compute_device_type = 'CUDA'; cp.get_devices()
for d in cp.devices: d.use = d.type == 'CUDA'
sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.cycles.denoising_use_gpu = False; sc.render.use_persistent_data = True
sc.render.resolution_x, sc.render.resolution_y = 1500, 1000; sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .7, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
L = bpy.data.lights.new('s', 'SUN'); L.energy = 3; L.angle = .1; lo = bpy.data.objects.new('s', L); lo.rotation_euler = (.75, .15, -.6); sc.collection.objects.link(lo)
me = bpy.data.meshes.new('gr'); me.from_pydata([(-300, -300, -5), (300, -300, -5), (300, 300, -5), (-300, 300, -5)], [], [(0, 1, 2, 3)]); 
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
for g, items in groups.items():
    if want and g not in want: continue
    col = bpy.data.collections[g]; col.hide_render = False
    n = len(items); nx = math.ceil(math.sqrt(n*1.5)); 
    for i, a in enumerate(items):               # jedes Modell auf Einheitsgroesse
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(c) for o in a.root.children_recursive for c in o.bound_box]
        lo_ = Vector([min(q[j] for q in pts) for j in range(3)]); hi_ = Vector([max(q[j] for q in pts) for j in range(3)])
        s = 1.5/max((hi_-lo_).length*.8, .01); c = (lo_+hi_)/2; a.root.scale = (s, s, s)
        a.root.location = Vector((i % nx)*2, ) if False else Vector(((i % nx)*2, 0, -(i//nx)*2)) - c*s
        a.root.rotation_euler = (0, 0, 0)
    piv = bpy.data.objects.new('p', None); sc.collection.objects.link(piv)
    ny = math.ceil(n/nx); cx, cz = (nx-1), -(ny-1); d = Vector((.45, -1, .5)).normalized()
    cam.location = Vector((cx, 0, cz)) + d*60; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cam.data.ortho_scale = max(nx*2, ny*2*1.5)*1.08
    sc.render.filepath = f'{SHOTS}/{g}.png'; bpy.ops.render.render(write_still=True); col.hide_render = True
