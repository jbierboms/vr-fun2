"""Low-Poly-Baukasten: eine Palette, ein Material mit Vertexfarben, flache Schattierung.
Koordinaten in Metern, Z oben, Vorderseite = -Y (im Spiel: +Z)."""
import bpy, bmesh, math, random, zlib
from mathutils import Vector, Matrix, Euler

PAL = dict(
    white='f4efe6', cream='ead9b8', grey='8d93a1', dark='3a3f52', black='23263a', stone='a9adb8', stone2='7d8294',
    wood='b07a4a', wood2='85553a', woodl='d3a269', red='d9534f', orange='ee8f45', yellow='f5c84c', gold='e8b23a',
    green='6fb45a', green2='468a56', lime='a5cf5f', teal='3fa7a0', blue='4b86c9', navy='34508a', sky='9ad3ea',
    purple='8362b5', pink='e88fa8', skin='f0bc94', skin2='a86f4c', bone='ece3cc', steel='b4c0cd', iron='5b6377',
    straw='e6c25e', brick='bd6650', dirt='9a6b4b', ogre='7fa35a', ghost='cdeff2', glowy='fff0a8', glowc='7df3ff',
    glowr='ff5a55', glowg='8cff9a', marble='d5d8df', marble2='b9bfcc')

def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c]

def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
    nt.links.new(a.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .85
    if name == 'Glow':
        nt.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.5
    return m

class Asset:
    def __init__(s, name, group):
        s.name, s.group = name, group
        s.rng = random.Random(zlib.crc32(name.encode()))
        s.nodes = {}; s.order = []; s.node('body')
    def node(s, name, pivot=(0, 0, 0), parent=None):
        s.nodes[name] = dict(bm=bmesh.new(), pivot=Vector(pivot), parent=parent)
        s.order.append(name); s.cur = s.nodes[name]; return s
    def use(s, name): s.cur = s.nodes[name]; return s
    # --- Primitive -------------------------------------------------------
    def _add(s, verts, faces, col, at, rot, glow=False, bevel=0, jitter=0):
        t = bmesh.new()
        vs = [t.verts.new(Vector(v) + Vector([s.rng.uniform(-jitter, jitter) for _ in range(3)])) for v in verts]
        for f in faces: t.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        if bevel:
            t.normal_update()
            ed = [e for e in t.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .7]
            bmesh.ops.bevel(t, geom=ed, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
        M = Matrix.Translation(at) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
        t.transform(M)
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free()
        bm = s.cur['bm']; lay = s._lay(bm); n = len(bm.faces); bm.from_mesh(me); bpy.data.meshes.remove(me)
        bm.faces.ensure_lookup_table()
        base = lin(PAL.get(col, col))
        for f in bm.faces[n:]:
            f.material_index = 1 if glow else 0
            k = 1 if glow else 1 + s.rng.uniform(-.07, .07)
            f[lay] = Vector((base[0]*k, base[1]*k, base[2]*k))
        return s
    def _lay(s, bm): return bm.faces.layers.float_vector.get('c') or bm.faces.layers.float_vector.new('c')
    def box(s, size, at, col, rot=(0, 0, 0), bevel=None, taper=1, glow=False, jitter=0):
        """at = Mitte der Unterseite; taper = Skalierung oben."""
        x, y, z = size[0]/2, size[1]/2, size[2]
        tx, ty = (taper if isinstance(taper, tuple) else (taper, taper))
        v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x*tx, -y*ty, z), (x*tx, -y*ty, z), (x*tx, y*ty, z), (-x*tx, y*ty, z)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        if bevel is None: bevel = min(size)*.12
        if min(tx, ty) < .02: bevel = 0
        return s._add(v, f, col, at, rot, glow, bevel, jitter)
    def lathe(s, prof, col, at=(0, 0, 0), seg=10, rot=(0, 0, 0), scale=(1, 1), glow=False, jitter=0, bevel=0):
        """prof = [(radius, z), ...] von unten nach oben."""
        v, f, rings = [], [], []
        for r, z in prof:
            if r < 1e-5: v.append((0, 0, z)); rings.append([len(v)-1]*seg)
            else:
                rings.append(list(range(len(v), len(v)+seg)))
                v += [(math.cos(2*math.pi*(i+.5)/seg)*r*scale[0], math.sin(2*math.pi*(i+.5)/seg)*r*scale[1], z) for i in range(seg)]
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i+1) % seg; q = []
                for k in (a[i], a[j], b[j], b[i]):
                    if k not in q: q.append(k)
                if len(q) > 2: f.append(q)
        for e in (rings[0], rings[-1]):
            if e[0] != e[1]: f.append(e)
        return s._add(v, f, col, at, rot, glow, bevel, jitter)
    def cyl(s, r, h, at, col, r2=None, seg=10, **k): return s.lathe([(r, 0), (r if r2 is None else r2, h)], col, at, seg, **k)
    def ball(s, r, at, col, scale=(1, 1, 1), sub=1, jitter=0, rot=(0, 0, 0), glow=False):
        t = bmesh.new(); bmesh.ops.create_icosphere(t, subdivisions=sub, radius=r)
        t.verts.index_update()
        v = [(p.co.x*scale[0], p.co.y*scale[1], p.co.z*scale[2]) for p in t.verts]; f = [[p.index for p in q.verts] for q in t.faces]; t.free()
        return s._add(v, f, col, at, rot, glow, 0, jitter*r)
    def prism(s, pts, depth, at, col, rot=(0, 0, 0), bevel=0, glow=False):
        """Umriss in X/Z, Tiefe entlang Y, mittig."""
        n = len(pts); d = depth/2
        v = [(x, -d, z) for x, z in pts] + [(x, d, z) for x, z in pts]
        f = [list(range(n)), list(range(2*n-1, n-1, -1))] + [(i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n)]
        return s._add(v, f, col, at, rot, glow, bevel)
    def rod(s, a, b, r, col, r2=None, seg=6, glow=False):
        a, b = Vector(a), Vector(b); d = b-a; e = d.to_track_quat('Z', 'Y').to_euler()
        return s.lathe([(r, 0), (r if r2 is None else r2, d.length)], col, a, seg, [math.degrees(x) for x in e], glow=glow)
    # --- Fertigstellen ---------------------------------------------------
    def build(s, coll):
        mats = [material('Lowpoly'), material('Glow')]; objs = {}
        zs = [v.co.z for n in s.order for v in s.nodes[n]['bm'].verts]
        lo, hi = min(zs), max(zs); s.tris = 0; s.height = hi
        root = bpy.data.objects.new(s.name, None); root['asset'] = s.name; coll.objects.link(root)
        for n in s.order:
            d = s.nodes[n]; bm = d['bm']
            if not bm.faces and n == 'body': objs[n] = root; continue
            lay = s._lay(bm); cl = bm.loops.layers.float_color.new('Col')
            for f in bm.faces:
                c = f[lay]
                for l in f.loops:
                    g = 1 if f.material_index else .76+.32*(l.vert.co.z-lo)/max(hi-lo, 1e-4)
                    l[cl] = (min(c[0]*g, 1), min(c[1]*g, 1), min(c[2]*g, 1), 1)
            bm.faces.layers.float_vector.remove(lay)
            s.tris += sum(len(f.verts)-2 for f in bm.faces)
            bm.transform(Matrix.Translation(-d['pivot']))
            me = bpy.data.meshes.new(s.name+'_'+n); bm.to_mesh(me); bm.free()
            me.color_attributes.active_color = me.color_attributes['Col']
            used = {p.material_index for p in me.polygons}
            if used == {1}:
                me.materials.append(mats[1])
                for p in me.polygons: p.material_index = 0
            else:
                me.materials.append(mats[0])
                if 1 in used: me.materials.append(mats[1])
            o = bpy.data.objects.new(n if n != 'body' else s.name+'_body', me); coll.objects.link(o)
            o['part'] = n
            par = objs.get(d['parent']) if d['parent'] else None
            o.parent = par or root
            o.location = d['pivot'] - (s.nodes[d['parent']]['pivot'] if par else Vector())
            objs[n] = o
        s.root = root; return root
