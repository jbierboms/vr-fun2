"""Synthetisiert alle Soundeffekte -> public/sounds/*.ogg (numpy aus Blender)"""
import numpy as np, wave, subprocess, os, concurrent.futures as cf
SR = 44100; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/sounds')
R = np.random.default_rng(7); S = {}
t_ = lambda d: np.arange(int(d*SR))/SR
def env(d, a=.005, k=6): t = t_(d); return np.minimum(t/a, 1)*np.exp(-k*t/d)*np.minimum((d-t)/.01, 1)
def osc(f, d, kind='sin'):
    f = np.broadcast_to(np.asarray(f, float), (int(d*SR),)); p = np.cumsum(f)/SR
    if kind == 'sin': return np.sin(2*np.pi*p)
    if kind == 'tri': return 2*np.abs(2*(p % 1)-1)-1
    if kind == 'sq': return np.tanh(4*np.sin(2*np.pi*p))
    return 2*(p % 1)-1
def sw(a, b, d): return a*(b/a)**(t_(d)/d)
def noise(d, lo=20, hi=16000):
    n = int(d*SR); F = np.fft.rfft(R.standard_normal(n)); f = np.fft.rfftfreq(n, 1/SR)
    F *= 1/(1+(f/hi)**6)*(1-1/(1+(f/max(lo, 1))**6)); x = np.fft.irfft(F, n); return x/np.abs(x).max()
def mix(*xs):
    n = max(len(x)+int(o*SR) for x, o in xs); y = np.zeros(n)
    for x, o in xs: i = int(o*SR); y[i:i+len(x)] += x
    return y
def tone(f, d, kind='sin', k=6, a=.005): return osc(f, d, kind)*env(d, a, k)
def rev(x, d=1.2, m=.25): 
    ir = noise(d, 200, 5000)*np.exp(-5*t_(d)/d); n = len(x)+len(ir); w = np.fft.irfft(np.fft.rfft(x, n)*np.fft.rfft(ir, n), n); return np.pad(x, (0, len(ir)))+w/np.abs(w).max()*m*np.abs(x).max()
def bell(f, d, k=6): return sum(tone(f*r, d, k=k*q)*g for r, q, g in ((1, 1, 1), (2.01, 1.4, .5), (3.02, 2, .25), (5.1, 3, .12)))
def loop(x, f=.5):       # nahtlos: Ende in den Anfang ueberblenden
    n = int(f*SR); y = x[:-n].copy(); r = np.linspace(0, 1, n); y[:n] = x[:n]*np.sqrt(r)+x[-n:]*np.sqrt(1-r); return y
N = lambda m: 440*2**((m-69)/12)
# --- Oberflaeche / allgemein
S['click'] = tone(sw(900, 600, .06), .06, 'tri', 5); S['error'] = mix((tone(200, .15, 'sq', 3)*.5, 0), (tone(150, .22, 'sq', 3)*.5, .13))
S['join'] = mix((bell(N(72), .4), 0), (bell(N(79), .5), .1)); S['leave'] = mix((bell(N(79), .4), 0), (bell(N(72), .5), .1))
S['countdown'] = bell(N(69), .3); S['start'] = mix(*[(bell(N(m), .7), i*.08) for i, m in enumerate((60, 67, 72, 76))])
S['success'] = mix(*[(bell(N(m), .5), i*.07) for i, m in enumerate((72, 76, 79))])
S['win'] = mix(*[(mix((tone(N(m), .5, 'tri', 3), 0), (.5*bell(N(m+12), .8), 0)), o) for m, o in ((60, 0), (64, .12), (67, .24), (72, .36), (67, .54), (72, .66), (76, .66), (79, .66))])
S['lose'] = mix(*[(tone(N(m)*(1-.03*t_(.6)), .6, 'tri', 3), i*.25) for i, m in enumerate((63, 60, 57, 51))])
S['step'] = noise(.09, 100, 1400)*env(.09, .002, 7); S['step_stone'] = noise(.1, 500, 4000)*env(.1, .001, 9)+.5*tone(120, .1, k=9)
S['jump'] = tone(sw(260, 620, .2), .2, 'tri', 3); S['land'] = tone(sw(160, 60, .15), .15)+.4*noise(.15, 60, 900)*env(.15)
S['grab'] = noise(.08, 300, 2500)*env(.08, .003)+.6*tone(sw(300, 420, .08), .08, 'tri'); S['drop'] = tone(sw(300, 130, .12), .12, 'tri')+.4*noise(.12, 100, 1500)*env(.12)
S['throw'] = noise(.3, 500, 3000)*np.sin(np.pi*t_(.3)/.3)**2; S['pickup'] = mix((bell(N(76), .25), 0), (bell(N(83), .35), .06)); S['teleport'] = tone(sw(300, 1300, .25), .25, k=2)*.6+noise(.25, 1500, 8000)*env(.25, .1, 3)*.4
S['hit'] = tone(sw(220, 50, .2), .2)+noise(.2, 100, 3500)*env(.2, .001, 10); S['hurt'] = mix((S['hit'], 0), (tone(sw(420, 180, .3), .3, 'saw', 4)*.35, .02))
# --- Museum
d = 1.6; S['stone_drag'] = loop(noise(d+.4, 60, 900)*(.6+.4*np.sin(2*np.pi*7*t_(d+.4)))+.4*noise(d+.4, 900, 3000)*(R.standard_normal(int((d+.4)*SR)) > .5), .4)
S['fuse'] = mix((noise(.12, 1500, 9000)*env(.12), 0), (tone(100, .7, 'sq', 3)*.5, .05), (tone(200, .7, 'sin', 3)*.4, .05)); S['key'] = mix(*[(noise(.03, 2000, 9000)*env(.03, .001), o) for o in (0, .07, .12, .3)], (tone(180, .15, 'tri'), .3))
S['door_open'] = rev(mix((osc(70+15*np.sin(2*np.pi*3*t_(1.4)), 1.4, 'saw')*np.sin(np.pi*t_(1.4)/1.4)*.3, 0), (noise(1.4, 80, 700)*np.sin(np.pi*t_(1.4)/1.4)*.6, 0), (S['land'], 1.3)))
S['lights_out'] = mix((noise(.05, 1000, 7000)*env(.05, .001), 0), (tone(sw(400, 40, 1.1), 1.1, 'saw', 3)*.5, .03)); x = sum(osc(N(m)*(1+.01*np.sin(2*np.pi*9*t_(1.5))), 1.5, 'saw') for m in (60, 61, 66, 67.5, 78, 79.3)); S['scare'] = rev(x/6*env(1.5, .01, 3)+.6*noise(1.5, 300, 6000)*env(1.5, .005, 6))
def drone(ms, d, hi=700, g=.35): return loop(sum(osc(N(m)+.4*np.sin(2*np.pi*(.1+i*.05)*t_(d)), d, 'tri')*(.6+.4*np.sin(2*np.pi*(i+1)/d*t_(d)+i)) for i, m in enumerate(ms))/len(ms)+g*noise(d, 60, hi)*(.5+.5*np.sin(2*np.pi*2/d*t_(d))), 1.5)
S['amb_museum'] = drone((33, 40, 45.1, 52), 12, 400)
# --- Wohnzimmer
S['rattle'] = mix(*[(noise(.05, 700, 5000)*env(.05, .002)+.5*tone(R.uniform(300, 700), .05, 'tri'), i*.055) for i in range(8)]); S['thud'] = tone(sw(130, 45, .3), .3)+.7*noise(.3, 60, 1200)*env(.3, .001, 9)
d = 1.5; S['vacuum'] = loop(.5*noise(d, 300, 5000)+.35*osc(170+4*np.sin(2*np.pi*6*t_(d)), d, 'saw')+.2*osc(340, d, 'saw'), .4); S['poof'] = noise(.4, 200, 4000)*env(.4, .02, 5)+.5*tone(sw(700, 150, .4), .4)
S['laugh'] = rev(mix(*[(tone(sw(520-i*35, 380-i*35, .16), .16, 'tri', 3, .02), i*.17) for i in range(6)]), 1, .4); S['caught'] = mix((tone(sw(1200, 120, .9), .9, 'tri', 2), 0), (S['success'], .8))
x = mix(*[(noise(.02, 1500, 5000)*env(.02, .001)*(1 if i % 2 else .7)+0, i*1.) for i in range(8)]); y = drone((45, 52, 57, 60), 9.5, 300, .3)[:8*SR]; y = np.pad(y, (0, 8*SR-len(y))); y[:len(x)] += x[:8*SR]*.7; S['amb_living'] = y
# --- Hand Gottes / Dorf
S['place'] = mix((S['thud']*.8, 0), (tone(400, .1, 'tri'), .02)); S['switch'] = mix((noise(.04, 800, 5000)*env(.04), 0), (bell(N(67), .4), .04), (bell(N(74), .5), .14)); S['crystal'] = mix((bell(N(84), .4), 0), (bell(N(91), .6), .06)); S['bird'] = mix(*[(tone(sw(1300, 2300, .09), .09, 'tri', 2), i*.12) for i in range(3)])
S['fall'] = tone(sw(900, 120, .8), .8, 'tri', 2); d = 9; g = .5+.5*np.sin(2*np.pi*2/d*t_(d)); x = noise(d, 150, 900)*(.3+.4*g)
for i in range(14): x = mix((x, 0), (tone(sw(f := R.uniform(2200, 3600), f*R.uniform(1.1, 1.4), .07), .07, 'sin', 2)*.3, R.uniform(.6, 7.9)))[:int(d*SR)]
S['amb_meadow'] = loop(x, 1)
S['giant_step'] = tone(sw(80, 28, .5), .5, k=5)+.6*noise(.5, 30, 300)*env(.5, .005, 7); v = 1+.06*np.sin(2*np.pi*22*t_(1.2)); S['roar'] = rev(osc(sw(130, 70, 1.2)*v, 1.2, 'saw')*np.sin(np.pi*t_(1.2)/1.2)*.7+.5*noise(1.2, 150, 1400)*np.sin(np.pi*t_(1.2)/1.2), 1, .2)
S['catapult'] = mix((tone(sw(90, 200, .15), .15, 'saw')*.6, 0), (S['throw'], .08), (S['thud'], .2)); S['impact'] = mix((S['giant_step'], 0), (noise(.7, 200, 5000)*env(.7, .002, 8)*.7, 0)); S['squeak'] = tone(np.concatenate([sw(700, 1300, .1), sw(1300, 800, .12)]), len(np.concatenate([sw(700, 1300, .1), sw(1300, 800, .12)]))/SR, 'tri', 2)
S['build'] = mix(*[(noise(.05, 700, 4000)*env(.05, .001)+tone(520, .05, 'tri'), o) for o in (0, .16, .32)]); S['wood'] = mix((noise(.25, 200, 2500)*env(.25, .02, 5), 0), (tone(sw(180, 260, .25), .25, 'saw')*.25, 0))
# --- Einbruch
S['alarm'] = np.concatenate([osc(720, .4, 'sq'), osc(540, .4, 'sq')])*.6; S['lock_tick'] = noise(.03, 1800, 9000)*env(.03, .001)+.4*tone(1500, .03); S['lock_open'] = mix((S['lock_tick'], 0), (S['lock_tick'], .07), (tone(240, .2, 'tri')+.4*noise(.2, 300, 3000)*env(.2, .001, 9), .14)); S['zap'] = tone(sw(1800, 150, .3), .3, 'saw', 4)*.6+noise(.3, 2000, 9000)*env(.3)*.4
S['huh'] = tone(np.concatenate([sw(170, 160, .12), sw(160, 260, .16)]), .28, 'saw', 2, .03)[:int(.28*SR)]; S['beep'] = tone(1200, .09, 'sin', 1.5); S['hack'] = mix(*[(tone(R.uniform(500, 2200), .05, 'sq', 2)*.5, i*.055) for i in range(7)])
def seq(bpm, bars, f): b = 60/bpm; n = int(bars*4*b*SR); y = np.zeros(n+3*SR); f(lambda x, beat, g=1.: y.__setitem__(slice(i := int(beat*b*SR), i+len(x)), y[i:i+len(x)]+x*g)); y[:3*SR] += y[n:n+3*SR]; return y[:n]
kick = tone(sw(150, 42, .25), .25, k=5); hat = noise(.05, 6000, 14000)*env(.05, .001, 8); snare = noise(.18, 900, 7000)*env(.18, .001, 7)+.4*tone(190, .18)
def heist(p):
    for bar in range(4):
        r = (38, 38, 41, 36)[bar]
        for i, m in enumerate((0, 0, 12, 0, 10, 0, 12, 7)): p(tone(N(r+m), .22, 'tri', 5), bar*4+i*.5, .7)
        for i in range(8): p(hat, bar*4+i*.5, .18+.1*(i % 2))
        for m in (0, 3, 7): p(tone(N(r+24+m), .3, 'tri', 7), bar*4+2.5, .2)
S['mus_heist'] = seq(104, 4, heist)
def lobby(p):
    for bar, ch in enumerate(((60, 64, 67, 71), (57, 60, 64, 67), (53, 57, 60, 64), (55, 59, 62, 67))*2):
        p(tone(N(ch[0]-12), 1.6, 'tri', 3), bar*4, .5)
        for i in range(8): p(bell(N(ch[(i*3) % 4]+12*(1+(i % 5 == 0))), .7), bar*4+i*.5, .16)
        for m in ch: p(tone(N(m), 2, 'sin', 2, .25), bar*4, .12)
        for i in range(4): p(hat, bar*4+i+.5, .07)
S['mus_lobby'] = seq(96, 8, lobby)
def party(p):
    for bar, r in enumerate((45, 45, 41, 43)*2):
        for i in range(4): p(kick, bar*4+i, .8); p(hat, bar*4+i+.5, .25)
        p(snare, bar*4+1, .3); p(snare, bar*4+3, .3)
        for i in range(8): p(tone(N(r-12+(12 if i % 2 else 0)), .2, 'saw', 5), bar*4+i*.5, .3)
        for o in (0, .75, 1.5, 2.5, 3.25):
            for m in (0, 3 if r == 45 else 4, 7, 10): p(tone(N(r+12+m), .18, 'tri', 5), bar*4+o, .13)
S['mus_party'] = seq(118, 8, party)
# --- Dungeon
S['swing'] = noise(.22, 900, 5000)*np.sin(np.pi*t_(.22)/.22)**2; S['sword_hit'] = mix((noise(.08, 1500, 9000)*env(.08, .001), 0), (sum(tone(f, .5, k=7) for f in (1870, 2610, 3480))/5, 0), (S['hit']*.6, 0)); S['block'] = mix((S['thud']*.7, 0), (sum(tone(f, .5, k=8) for f in (620, 1130, 1790))/3, 0)); S['arrow'] = noise(.25, 1500, 6000)*env(.25, .01, 5)
S['spikes'] = mix((sum(tone(f, .4, k=7) for f in (2100, 3170))/3, .05), (noise(.12, 800, 7000)*env(.12, .001), 0)); S['bones'] = mix(*[(tone(R.uniform(500, 1100), .06, 'tri')+.4*noise(.06, 900, 5000)*env(.06), o) for o in (0, .05, .09, .17, .22, .33)]); S['ogre'] = osc(sw(105, 65, .7)*(1+.08*np.sin(2*np.pi*28*t_(.7))), .7, 'saw')*np.sin(np.pi*t_(.7)/.7)
S['potion'] = mix(*[(tone(sw(300+i*60, 500+i*80, .1), .1, 'sin', 3), i*.13) for i in range(4)], (S['success']*.6, .5)); S['gate'] = mix(*[(noise(.06, 400, 4000)*env(.06, .001)+.5*tone(260, .06, 'sq'), i*.1) for i in range(9)], (S['thud'], .95)); S['summon'] = rev(tone(sw(90, 420, .6), .6, 'saw', 2, .2)*.5+noise(.6, 300, 3000)*env(.6, .3, 2)*.4, 1, .4)
S['amb_dungeon'] = drone((29, 36, 41.2, 44), 12, 350, .5)
# --- Party
S['shot'] = rev(mix((noise(.35, 60, 9000)*env(.35, .0008, 11), 0), (tone(sw(200, 40, .3), .3)*.7, 0)), 1.4, .35); S['gasp'] = noise(.5, 600, 4500)*np.sin(np.pi*t_(.5)/.5)**2*.8+.3*tone(sw(400, 700, .5), .5, 'tri', 1, .2); S['tick'] = S['lock_tick']*.6
# --- Zauberduell
S['spell_fire'] = mix((noise(.7, 150, 2600)*np.sin(np.pi*np.minimum(t_(.7)/.7, 1)**.5)**2, 0), (tone(sw(160, 420, .5), .5, 'saw', 3, .05)*.3, 0)); S['spell_ice'] = rev(mix(*[(bell(N(m), .5), i*.05) for i, m in enumerate((88, 95, 91, 100))])*.6, .8, .3)
S['thunder'] = rev(mix((noise(.12, 1500, 12000)*env(.12, .001, 5), 0), (noise(1.3, 30, 500)*env(1.3, .01, 4), .03), (tone(sw(90, 30, 1), 1, k=4), .03)), 1.4, .4); S['sickle'] = osc(sw(500, 900, .8), .8, 'tri')*np.sin(np.pi*t_(.8)/.8)*(.6+.4*np.sin(2*np.pi*14*t_(.8)))*.6+noise(.8, 2000, 7000)*np.sin(np.pi*t_(.8)/.8)*.3
S['ward'] = rev(mix((bell(N(64), .8), 0), (bell(N(71), .8), .05), (tone(sw(200, 500, .3), .3, 'tri', 3)*.4, 0)), .8, .3); S['fizzle'] = mix((noise(.3, 800, 5000)*env(.3, .01, 5)*.6, 0), (tone(sw(500, 180, .3), .3, 'tri', 3)*.5, 0)); S['charge'] = osc(sw(180, 520, .9), .9, 'tri')*np.minimum(t_(.9)/.8, 1)*np.minimum((.9-t_(.9))/.05, 1)*.5
def duel(p):
    for bar, r in enumerate((38, 38, 34, 36, 38, 38, 43, 45)):
        for i, o in enumerate((0, 1.5, 2, 3)): p(kick, bar*4+o, .7)
        for i in range(8): p(tone(N(r+(0, 12, 7, 12)[i % 4]), .22, 'saw', 5), bar*4+i*.5, .28); p(hat, bar*4+i*.5+.25, .1)
        for i, m in enumerate((24, 27, 31, 36, 34, 31)): p(bell(N(r+m+12), .6), bar*4+i*.66, .14)
        for m in (12, 15, 19): p(tone(N(r+m+12), 1.8, 'tri', 2, .15), bar*4, .1)
S['mus_duel'] = seq(126, 8, duel)
# --- Nachtfalke
S['rifle'] = mix((noise(.05, 900, 12000)*env(.05, .0005, 5), 0), (noise(.28, 80, 2200)*env(.28, .001, 7)*.8, 0), (tone(sw(210, 55, .16), .16)*.9, 0)); S['reload'] = mix((S['lock_tick'], 0), (S['wood']*.4, .12), (S['lock_tick'], .5), (noise(.05, 900, 6000)*env(.05, .001), .62)); S['dry'] = S['lock_tick']*.7
S['explosion'] = rev(mix((noise(1.4, 25, 900)*env(1.4, .003, 5), 0), (noise(.3, 600, 7000)*env(.3, .001, 6)*.5, 0), (tone(sw(110, 24, 1), 1, k=4), 0)), 1.5, .4); S['flash'] = mix((noise(.25, 800, 14000)*env(.25, .0005, 6), 0), (tone(3200, 1.4, 'sin', 3)*.25, .05)); S['radio'] = mix((noise(.09, 1200, 5000)*env(.09, .003, 2)*.5, 0), (tone(1500, .07, 'sq', 2)*.4, .07), (tone(1900, .09, 'sq', 2)*.4, .15))
d = 1.5; S['drone_hum'] = loop(sum(osc(f+3*np.sin(2*np.pi*4*t_(d)), d, 'saw') for f in (180, 183, 271))/3*.4+.1*noise(d, 500, 3000), .4); S['heli'] = loop(noise(1.9, 40, 1200)*(.15+np.maximum(0, np.sin(2*np.pi*10*t_(1.9)))**3), .4)
d = 12; x = noise(d, 40, 420)*(.5+.3*np.sin(2*np.pi*2/d*t_(d)))+.1*osc(98, d); x = mix((x, 0), (tone(np.concatenate([sw(520, 760, .9), sw(760, 520, .9)]), 1.8, 'tri', 1, .5)[:int(1.8*SR)]*.05, 4))[:int(d*SR)]; S['amb_city'] = loop(x, 1)
QUIET = dict(amb_museum=.5, amb_living=.4, amb_meadow=.35, amb_dungeon=.55, mus_lobby=.5, mus_party=.6, mus_heist=.55, amb_city=.4, drone_hum=.35, mus_duel=.5, vacuum=.6, stone_drag=.7, step=.5, step_stone=.6, click=.5)
def save(n):
    x = S[n]; x = np.asarray(x, float); x = x/np.abs(x).max()*.89*QUIET.get(n, .85)
    if n not in LOOPS: x[-200:] *= np.linspace(1, 0, 200)
    w = f'/tmp/snd_{n}.wav'
    with wave.open(w, 'wb') as f: f.setparams((1, 2, SR, 0, 'NONE', '')); f.writeframes((x*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '3', f'{OUT}/{n}.ogg'], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-q:a', '5', f'{OUT}/{n}.mp3'], check=True); os.remove(w)   # Ersatz fuer aeltere iPhones ohne Ogg
LOOPS = {n for n in S if n.startswith(('amb_', 'mus_')) or n in ('vacuum', 'stone_drag', 'alarm')}
for n, x in S.items(): assert np.isfinite(x).all() and np.abs(x).max() > .01, n
with cf.ThreadPoolExecutor(5) as ex: list(ex.map(save, S))
print(f'SOUNDS {len(S)}, {sum(os.path.getsize(f"{OUT}/{n}.ogg") for n in S)//1024} KB, Schleifen: {sorted(LOOPS)}')
import json; json.dump(sorted(S), open(os.path.join(OUT, '../../src/core/sounds.json'), 'w'))
