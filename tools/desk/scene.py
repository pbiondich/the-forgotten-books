"""The room of the disk scene (src/room.ts), built in Blender from measurements and photographs of the real machines. INVENTED apart from those.
Lengths are inches. The room is built the way the game sees it: x to the right, y up, z towards the viewer; Blender does not mind.
  python scene.py <folder with the prints and woods> look <shot> <out.png> [samples] [width] [height] [layers]     a quick look through one of the game's cameras
  python scene.py <folder> bake <out folder> [size] [samples, 0 for the shapes alone]                                             the light, painted into pictures
Needs Python 3.13 with the packages bpy and pillow."""
import bpy, bmesh, json, math, sys, random
from mathutils import Vector, Matrix, Euler, Quaternion

SRC, JOB = sys.argv[1], sys.argv[2]
RECT = json.load(open(SRC + '/prints.json')); SHEET = 2048
random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---- materials --------------------------------------------------------------------------------------------
def lin(c):
    c = c / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
MATS = {}
def mat(name, hex_=0x888888, rough=0.6, tex=None, metal=0.0, coat=0.0, bump=None):
    """tex: None, 'print', 'desk' or 'wall'."""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; p = n.get('Principled BSDF')
    rgb = tuple(lin((hex_ >> s) & 255) for s in (16, 8, 0)); p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    if tex:
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(SRC + '/' + {'print': 'desk-print.png', 'desk': 'wood-desk.png', 'wall': 'wood-wall.png'}[tex], check_existing=True); m.node_tree.links.new(t.outputs['Color'], p.inputs['Base Color'])
    m['rgb'] = [(hex_ >> s) & 255 for s in (16, 8, 0)]; m['rough'] = rough; m['tex'] = tex or ''; MATS[name] = m
    return m
BEIGE = mat('beige', 0xc4b79c, 0.52); BEIGE2 = mat('beige2', 0xb8aa8d, 0.55); SEAM = mat('seam', 0x4a4236, 0.9); DARK = mat('dark', 0x1b1816, 0.55); BROWN = mat('brown', 0x3a2c25, 0.42); KEY = mat('key', 0x33291f, 0.42); FKEY = mat('fkey', 0x6b6353, 0.45); BLACK = mat('black', 0x0a0a0b, 0.35); PIT = mat('pit', 0x020202, 1.0)
PRINT = mat('print', 0xffffff, 0.62, 'print'); GLOSS = mat('gloss', 0xffffff, 0.38, 'print'); DESK = mat('desk', 0xffffff, 0.34, 'desk'); WALL = mat('wall', 0xffffff, 0.6, 'wall'); METAL = mat('metal', 0xb9bcc0, 0.3, metal=0.6); ENAMEL = mat('enamel', 0x1f5a55, 0.28); WHITE = mat('white', 0xe8e2d4, 0.5); PAPER = mat('paper', 0xe6dfcc, 0.85); RED = mat('red', 0xb3231a, 0.32); TRIM = mat('trim', 0xcfc7b4, 0.5); SLAT = mat('slat', 0xd9d3c4, 0.5); SMOKE = mat('smoke', 0x3b3029, 0.25); CORK = mat('cork', 0x9a6a3c, 0.95)

# ---- shapes ------------------------------------------------------------------------------------------------
OBJ = []
def emit(name, me, m, at=(0, 0, 0), rot=(0, 0, 0), smooth=40, density=1.0, key=0):
    """Put a mesh in the room. density: how finely its light is painted."""
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.location = at; o.rotation_euler = Euler(rot, 'XYZ'); o.data.materials.append(m) if not me.materials else None
    o['density'] = density; o['key'] = key; me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth)); OBJ.append(o); return o
def done(bm, name='m'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me
def box(name, w, h, d, m, at, rot=(0, 0, 0), r=0.12, seg=2, **k):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((w, h, d, 1)))
    if r > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w / 2.1, h / 2.1, d / 2.1), segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    return emit(name, done(bm), m, at, rot, **k)
def loft(rings, close=True, caps=True):
    """A skin over rings of points, all of one length."""
    bm = bmesh.new(); vs = [[bm.verts.new(p) for p in q] for q in rings]; n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n if close else n - 1): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if caps: bm.faces.new(vs[0]); bm.faces.new(vs[-1])
    return done(bm)
def lathe(name, pts, m, at, rot=(0, 0, 0), n=40, fine=0, **k):
    """pts: radius and height, turned round y."""
    if fine:   # a curve through the points, for what stands near the eye
        P = [Vector((r, y)) for r, y in pts]; Q = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; pts = []
        for i in range(1, len(Q) - 2):
            for s in range(fine): t = s / fine; a, b, c, d = Q[i - 1:i + 3]; v = 0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); pts.append((max(v.x, 0.01), v.y))
        pts.append(tuple(P[-1]))
    rings = [[(max(r, 1e-3) * math.cos(2 * math.pi * i / n), y, max(r, 1e-3) * math.sin(2 * math.pi * i / n)) for i in range(n)] for r, y in pts]; return emit(name, loft(rings, caps=False), m, at, rot, **k)
def tube(name, pts, r, m, n=10, steps=8, up=(0, 1, 0.01), **k):
    """A cable or an arm through these points."""
    P = [Vector(p) for p in pts]; path = []
    if steps > 1:
        Q = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
        for i in range(1, len(Q) - 2):
            for s in range(steps):
                t = s / steps; a, b, c, d = Q[i - 1:i + 3]; path.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        path.append(P[-1])
    else: path = P
    rings = []; up = Vector(up).normalized()
    for i, p in enumerate(path):
        f = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); s = f.cross(up); s = s.normalized() if s.length > 1e-3 else Vector((1, 0, 0)); u = s.cross(f); rings.append([p + r * (math.cos(2 * math.pi * j / n) * s + math.sin(2 * math.pi * j / n) * u) for j in range(n)])
    return emit(name, loft(rings), m, **k)
def rounded(w, h, r, z, cx=0, cy=0, n=6):
    """A rectangle with round corners, seen from the front."""
    out = []
    for sx, sy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1): t = math.radians(a + 90 * i / n); out.append((cx + sx * (w / 2 - r) + r * math.cos(t), cy + sy * (h / 2 - r) + r * math.sin(t), z))
    return out
def shell(name, w, prof, m, at, grooves=(), depth=0.07, r=0.3, ends=0.5, seg=5, smooth=32, **k):
    """A moulded case: a side view (z, y), counted from the front foot over the top, drawn out along x with rounded ends. grooves: (from z, to z, how many), cut across its top."""
    pts = [prof[0]]
    for a, b in zip(prof, prof[1:]):
        cut = []
        for z0, z1, n in grooves:
            step = (z1 - z0) / n
            for i in range(n):
                g0 = z0 + step * (i + 0.28); g1 = z0 + step * (i + 0.72); e = 0.03 if z1 > z0 else -0.03
                for z, q in ((g0, 0), (g0 + e, 1), (g1 - e, 1), (g1, 0)):
                    if (a[0] - z) * (b[0] - z) < 0 and a[1] > 1 and b[1] > 1: cut.append((z, a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]), q))
        cut.sort(key=lambda c: abs(c[0] - a[0])); pts += [c for c in cut]; pts.append(b)
    flat = [(p[0], p[1]) for p in pts]; deep = [(p[0], p[1] - (depth if len(p) > 2 and p[2] else 0)) for p in pts]; n = len(flat); nor = []
    for i in range(n):
        a, b = Vector(flat[i - 1]), Vector(flat[(i + 1) % n]); c = Vector(flat[i]); d1 = (c - a).normalized(); d2 = (b - c).normalized(); t = d1 + d2; t = t.normalized() if t.length > 1e-6 else d1; q = Vector((t.y, -t.x)); c_ = max(0.45, q.dot(Vector((d1.y, -d1.x)))); nor.append(q / c_)
    mid = Vector((sum(p[0] for p in flat) / n, sum(p[1] for p in flat) / n)); sign = 1 if sum((Vector(flat[i]) - mid).dot(nor[i]) for i in range(n)) > 0 else -1
    def ring(x, inset, prof): return [(x, prof[i][1] - sign * nor[i].y * inset, prof[i][0] - sign * nor[i].x * inset) for i in range(n)]
    h = w / 2; curve = [(r * (1 - math.cos(math.pi / 2 * i / seg)), r * (1 - math.sin(math.pi / 2 * i / seg))) for i in range(seg + 1)]; rings = [ring(-h + x, q, flat) for x, q in curve]
    if grooves: rings += [ring(-h + ends, 0, flat), ring(-h + ends + 0.03, 0, deep), ring(h - ends - 0.03, 0, deep), ring(h - ends, 0, flat)]
    return emit(name, loft(rings + [ring(h - x, q, flat) for x, q in reversed(curve)]), m, at, smooth=smooth, **k)
def arc(cx, cy, r, a0, a1, n=5): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def cut(o, tools, keep=False):
    """Take these shapes out of that one."""
    bpy.context.view_layer.update()
    for t in tools:
        b = o.modifiers.new('cut', 'BOOLEAN'); b.object = t; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; me.set_sharp_from_angle(angle=math.radians(32))
    for t in tools: OBJ.remove(t); bpy.data.objects.remove(t)
    return o
def sheet(name, what, w, h, at, rot=(0, 0, 0), m=None, part=(0, 0, 1, 1), curl=0.0, nx=1, ny=1, both=False, **k):
    """A flat piece of what is printed on the sheet, facing z before it is turned."""
    x, y, a, b = RECT[what]; x += a * part[0]; y += b * part[1]; a *= part[2]; b *= part[3]; bm = bmesh.new(); uv = bm.loops.layers.uv.new('print'); g = [[bm.verts.new(((i / nx - 0.5) * w, (j / ny - 0.5) * h, curl * (abs(2 * i / nx - 1) ** 3 * (0.4 + 0.6 * j / ny)))) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
            for l, (u, v) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uv].uv = ((x + 1 + (a - 2) * u / nx) / SHEET, 1 - (y + b - 1 - (b - 2) * v / ny) / SHEET)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return emit(name, me, m or PRINT, at, rot, **k)
def tiled(name, w, h, size, m, at, rot, off=(0, 0), **k):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('print'); q = [bm.verts.new(p) for p in ((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0))]; f = bm.faces.new(q)
    for l, (a, b) in zip(f.loops, ((0, 0), (w, 0), (w, h), (0, h))): l[uv].uv = ((a + off[0]) / size, (b + off[1]) / size)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return emit(name, me, m, at, rot, **k)

# ---- the room ----------------------------------------------------------------------------------------------
WALLZ = -21
tiled('desktop', 96, 100, 26, DESK, (0, 0, 28), (-math.pi / 2, 0, 0), density=0.55)
WX, WY, WW, WH = 23.5, 19.5, 16, 21   # the window
for x0, x1, y0, y1 in ((-65, WX - WW / 2, -8, 56), (WX + WW / 2, 65, -8, 56), (WX - WW / 2, WX + WW / 2, -8, WY - WH / 2), (WX - WW / 2, WX + WW / 2, WY + WH / 2, 56)): tiled('panelling', x1 - x0, y1 - y0, 34, WALL, ((x0 + x1) / 2, (y0 + y1) / 2, WALLZ), (0, 0, 0), off=(x0 + 68, y0 + 34), density=0.3)
for i in range(-9, 10):
    gx = i * 6.8 + 1.2
    for y0, y1 in (((-8, WY - WH / 2), (WY + WH / 2, 56)) if abs(gx - WX) < WW / 2 + 0.3 else ((-8, 56),)): box('groove', 0.22, y1 - y0, 0.1, mat('groove', 0x1a0e07, 0.8), (gx, (y0 + y1) / 2, WALLZ + 0.02), r=0, density=0.3)
box('deskback', 96, 1.0, 0.5, mat('deskedge', 0x2b160c, 0.4), (0, 0.3, -21.6), r=0.1)

# ---- the monitor -------------------------------------------------------------------------------------------
SY, SZ = 7.9, -1.9
body = shell('monitor', 14.6, [(-2.6, 0.5), (-2.6, 13.35)] + arc(-3.0, 13.35, 0.4, 0, 90, 4)[1:] + [(-14.6, 13.5), (-15.4, 12.6), (-16.4, 11.4), (-16.4, 2.0), (-15.0, 0.5)], BEIGE, (0, 0, 0), grooves=((-6.5, -13.5, 14),), r=0.35, ends=2.2, density=0.9)
bez = emit('bezel', loft([rounded(14.0, 12.5, 0.45, -2.7, 0, 7.1), rounded(14.5, 13.0, 0.5, -2.45, 0, 7.1), rounded(14.5, 13.0, 0.5, -1.62, 0, 7.1), rounded(14.26, 12.76, 0.42, -1.45, 0, 7.1)]), BEIGE, density=1.6)
hole = emit('h', loft([rounded(11.9, 9.35, 0.7, -1.0, 0, SY), rounded(11.7, 9.15, 0.7, -1.62, 0, SY), rounded(11.6, 9.05, 0.7, -3.5, 0, SY)]), DARK)
door = box('h', 7.3, 1.15, 0.3, DARK, (-2.2, 1.75, -1.45), r=0.05); seam_ = box('h', 14.7, 0.045, 0.5, SEAM, (0, 2.62, -1.5), r=0); knob = box('h', 1.5, 0.75, 0.25, DARK, (5.6, 1.75, -1.45), r=0.05)
cut(bez, [hole, door, seam_, knob])
mask_ = emit('mask', loft([rounded(11.66, 9.1, 0.7, -1.62, 0, SY, 8), rounded(11.2, 8.6, 0.75, -1.72, 0, SY, 8), rounded(10.62, 7.92, 0.85, -1.80, 0, SY, 8), rounded(10.62, 7.92, 0.85, -2.6, 0, SY, 8)], caps=False), mat('mask', 0x141314, 0.38), density=1.6)
mask_.data.flip_normals()   # its inside is what is seen
box('flap', 7.16, 1.02, 0.12, BEIGE2, (-2.2, 1.75, -1.56), r=0.04, density=1.6); sheet('tubebadge', 'tube', 4.0, 0.42, (-3.3, 1.8, -1.49), density=1.5); box('pull', 0.8, 0.12, 0.1, BEIGE2, (0.7, 1.4, -1.48), r=0.03)
for i, c in enumerate((0xd8c04a, 0xe8e2d4)): lathe('jack', [(0.02, 0), (0.24, 0), (0.24, 0.1), (0.15, 0.12), (0.15, 0.02), (0.02, 0.02)], mat('jack%d' % i, c, 0.4), (2.35 + i * 0.75, 1.75, -1.47), (math.pi / 2, 0, 0), n=20)
box('onoff', 0.9, 0.42, 0.22, BEIGE2, (5.45, 1.75, -1.5), r=0.06)
for x in (-5.6, 5.6):
    for z in (-3.6, -13.6): lathe('foot', [(0.6, 0), (0.6, 0.55)], BLACK, (x, 0, z), n=16)
sheet('sticky', 'note2', 2.3, 2.3, (6.35, 12.95, -1.33), (-0.02, 0, -0.09), curl=0.14, nx=4, ny=3, density=2)

# ---- the computer ------------------------------------------------------------------------------------------
top = lambda z: 1.52 + (8.6 - z) * (1.06 / 5.5)   # the slope the keys lie on
front = [(8.95, 0.22), (9.25, 0.45), (9.39, 0.75), (9.41, 0.9), (9.42, 1.05), (9.3, 1.32), (9.05, 1.47), (8.6, 1.52), (3.1, 2.58), (2.75, 2.66), (1.72, 2.66)] + arc(1.72, 2.36, 0.3, 90, 180, 4)[1:] + [(1.36, 0.45), (1.6, 0.22)]
c64 = shell('c64', 15.9, front, BEIGE, (0, 0, 0), grooves=((2.85, 1.7, 6),), depth=0.06, r=0.28, ends=0.55, density=2.2)
tilt = math.atan2(1.06, 5.5)
box('seamline', 15.36, 0.035, 0.03, SEAM, (0, 0.9, 9.4), r=0)
for x in (-7.945, 7.945): box('seamline', 0.03, 0.035, 7.4, SEAM, (x, 0.9, 5.4), r=0)
def place(x, u, up):
    """A place on the sloping top: across, back from its front edge, and up from it."""
    return (x, 1.52 + u * math.sin(tilt) + up * math.cos(tilt), 8.6 - u * math.cos(tilt) + up * math.sin(tilt))
KX, PITCH, U0 = -7.15, 0.75, 0.78
wells = [box('h', 12.35, 0.9, 3.12, DARK, place(KX + 6.0 - 0.09, U0 + 0.75 + 1.5, -0.1), (tilt, 0, 0), r=0.06), box('h', 7.1, 0.9, 0.85, DARK, place(KX + 5.55, U0 + 0.36, -0.1), (tilt, 0, 0), r=0.06), box('h', 1.36, 0.9, 3.12, DARK, place(6.05, U0 + 0.75 + 1.5, -0.1), (tilt, 0, 0), r=0.06)]
cut(c64, wells); assert len(c64.data.polygons) > 300
def cap(name, x, u, w, m, cell=None, fcell=None, key=0, d=0.7, h=0.5, what='keys', cells=(16, 5)):
    """A key: a tapered cap with a hollow on top, its letters on it and its signs on the front."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('print'); W = w * PITCH - 0.05; R = RECT[what]; bx, by, bw, bh = R; dark = ((bx + 3) / SHEET, 1 - (by + 3) / SHEET)
    lv = [(W / 2, d / 2, 0, 0.05), (W / 2 - 0.01, d / 2 - 0.01, 0.12, 0.05), (W / 2 - 0.1, d / 2 - 0.1, h - 0.05, 0.08), (W / 2 - 0.14, d / 2 - 0.13, h, 0.08)]; rings = []
    for a, b, y, r in lv:
        q = []
        for sx, sz, t0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for i in range(3): t = math.radians(t0 + 45 * i); q.append(bm.verts.new((sx * (a - r) + r * math.cos(t), y, sz * (b - r) + r * math.sin(t) - (0.05 if y > 0.2 else 0))))
        rings.append(q)
    n = 12
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            f = bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
            for l in f.loops: l[uv].uv = dark
            if a is rings[1] and i == 2 and fcell is not None:   # the front
                x0, y0, k = (bx + bw * fcell / 16, by + 256, 64) if what == 'keys' else (bx + bw * (4 + fcell) / 8, by + 5, 100)
                for l, (p, q) in zip(f.loops, ((1, 0), (1, 1), (0, 1), (0, 0))): l[uv].uv = ((x0 + 4 + (k - 8) * p) / SHEET, 1 - (y0 + (k - 6) * (1 - q) + 3) / SHEET)
    c = bm.verts.new((0, h - 0.035, -0.05))
    A, B = W / 2 - 0.14, d / 2 - 0.13
    for i in range(n):
        f = bm.faces.new((rings[-1][i], c, rings[-1][(i + 1) % n]))
        for l in f.loops:
            if cell is None: l[uv].uv = dark; continue
            cw, ch = bw / cells[0], bh / cells[1]; s = min(1.0, B / A * (cw / ch)) if w <= 1.2 else 1; px = l.vert.co.x / A * 0.5 / (1 if w <= 1.2 else 1); pz = (l.vert.co.z + 0.05) / B * 0.5
            if w > 1.2: px = l.vert.co.x / B * 0.5   # letters keep their shape on a wide key, and the rest of it stays plain
            u_ = bx + cw * (cell[0] + 0.5 + max(-0.48, min(0.48, px * 0.98))); v_ = by + ch * (cell[1] + 0.5 + max(-0.48, min(0.48, pz * 0.98))); l[uv].uv = (u_ / SHEET, 1 - v_ / SHEET)
    return emit(name, done(bm), m, place(x, u, -0.2), (tilt, 0, 0), smooth=35, density=2.2, key=key)
KP = mat('keyprint', 0xffffff, 0.42, 'print')
rows = [(0, [1] * 16), (0, [1.5] + [1] * 13 + [1.5]), (-0.25, [1, 1] + [1] * 12 + [2]), (-0.25, [1, 1.5] + [1] * 10 + [1.5, 1, 1])]; KEYS = {}; code = 1
for j, (off, ws) in enumerate(rows):
    x = KX + off * PITCH
    for i, w in enumerate(ws):
        cap('key', x + w * PITCH / 2, U0 + 0.38 + PITCH * (4 - j), w, KP, (i, j), (i + j * 5) % 16 if w == 1 and j > 0 and 0 < i < 14 else None, code); KEYS['%d,%d' % (j, i)] = code; code += 1; x += w * PITCH
cap('space', KX + 5.55, U0 + 0.38, 9, KP, None, None, code); KEYS['space'] = code; code += 1
for i in range(4): cap('f', 6.05, U0 + 0.38 + PITCH * (4 - i), 1.62, KP, (i, 0), i, 0, what='fbig', cells=(8, 1))
sheet('badge', 'c64', 4.6, 0.43, (-4.9, 2.69, 2.28), (-math.pi / 2, 0, 0), m=GLOSS, density=3); sheet('power', 'power', 1.0, 0.29, (5.3, 2.69, 2.28), (-math.pi / 2, 0, 0), m=GLOSS, density=3)

# ---- the disk drive ----------------------------------------------------------------------------------------
X, Z, SLOT = 14.2, 4.0, 1.72
prof = [(3.75, 0.3), (3.98, 0.5), (4.0, 0.8), (4.0, 3.25)] + arc(3.62, 3.2, 0.38, 8, 80, 4) + [(2.2, 3.72), (0.0, 3.84), (-10.3, 3.84)] + arc(-10.3, 3.44, 0.4, 90, 180, 4)[1:] + [(-10.75, 0.7), (-10.4, 0.3)]
drv = shell('drive', 7.9, prof, BEIGE, (X, 0, 0), grooves=((-4.6, -10.0, 17),), depth=0.09, r=0.28, ends=0.42, density=2.4)
ring = box('h', 9, 0.05, 16, SEAM, (X, 1.42, -3.4), r=0); core = box('h', 7.72, 0.4, 14.55, BEIGE, (X, 1.42, -3.37), r=0.3); cut(ring, [core]); well = box('h', 7.02, 2.1, 0.8, DARK, (X + 0.1, 1.62, 3.95), r=0.05); cut(drv, [ring, well])
plate = box('plate', 6.9, 1.98, 0.8, BROWN, (X + 0.1, 1.62, 3.56), r=0.06, density=3)
slit = box('h', 5.7, 0.17, 2.5, PIT, (X + 0.1, SLOT, 3.4), r=0.03)
w0 = [(-0.95, 0.52, 0), (0.95, 0.52, 0), (0.95, -0.95, 0), (-0.95, -0.95, 0)]; scoop = emit('h', loft([[(X + 0.1 + a * 1.18, SLOT + b * (1.0 if b > 0 else 1.05), 4.1) for a, b, _ in w0], [(X + 0.1 + a * 0.72, SLOT + b * (0.25 if b > 0 else 0.3), 3.58) for a, b, _ in w0]]), BROWN)
step = box('h', 7.2, 0.05, 0.3, PIT, (X + 0.1, 2.28, 4.0), r=0); eye1 = box('h', 0.62, 0.24, 0.2, PIT, (X - 2.7, 0.98, 4.0), r=0); cut(plate, [scoop, slit, step, eye1])
sheet('driveband', 'drive', 7.35, 0.62, (X, 2.98, 4.012), m=GLOSS, density=3)
lathe('greenring', [(0.02, 0), (0.17, 0), (0.17, 0.06), (0.1, 0.07)], BLACK, (X - 3.66, 1.9, 4.0), (math.pi / 2, 0, 0), n=20, density=2)
for x in (-3, 3):
    for z in (2.5, -9.5): lathe('foot', [(0.45, 0), (0.45, 0.4)], BLACK, (X + x, 0, z), n=16)
LEVER = (X + 0.1, SLOT + 0.52, 3.98)
def lever():
    a = lathe('lever', [(0.02, -0.4), (0.19, -0.4), (0.19, 0.3), (0.15, 0.36), (0.02, 0.37)], mat('lever', 0x54453b, 0.35), LEVER, (math.pi / 2, 0, 0), n=20, density=5, key=200); b = box('lever', 0.46, 1.25, 0.15, mat('lever'), (LEVER[0], LEVER[1] - 0.5, LEVER[2] + 0.24), r=0.06, seg=3, density=5, key=200); return a, b
lever()

# ---- the lamp ----------------------------------------------------------------------------------------------
MOUTH, AIM = Vector((-22.5, 17.6, 7.5)), Vector((-5.5, 2.0, 2.5)); D = (AIM - MOUTH).normalized(); q = Vector((0, -1, 0)).rotation_difference(D).to_euler('XYZ')
lathe('shade', [(3.35, 0), (3.42, 0.05), (3.3, 0.5), (2.75, 2.2), (1.9, 3.7), (1.15, 4.4), (1.05, 5.6), (0.8, 6.0), (0.02, 6.05)], ENAMEL, MOUTH, q, n=56); lathe('shadein', [(3.33, 0.02), (3.2, 0.5), (2.65, 2.15), (1.8, 3.6), (1.0, 4.3), (0.02, 4.35)], mat('lampwhite', 0xf4efe2, 0.6), MOUTH, q, n=56)
back = MOUTH - D * 5.0; elbow = Vector((-33.5, 15.0, -8.5)); foot = Vector((-29.5, 0.9, -8))
for s in (-0.45, 0.45): tube('arm', [foot + Vector((s, 0, 0)), elbow + Vector((s, 0, 0))], 0.17, METAL, steps=1); tube('arm', [elbow + Vector((s, 0, 0)), back + Vector((s, 0, 0))], 0.17, METAL, steps=1)
for p in (foot, elbow, back): lathe('joint', [(0.02, -0.8), (0.55, -0.8), (0.55, 0.8), (0.02, 0.8)], ENAMEL, p, (0, 0, math.pi / 2), n=20)
lathe('lampbase', [(3.6, 0), (3.6, 0.35), (3.3, 0.7), (0.9, 0.95), (0.6, 1.4), (0.02, 1.4)], ENAMEL, (-29.5, 0, -8), n=72, fine=3, smooth=50)

# ---- the window --------------------------------------------------------------------------------------------
for a, b, w, h in ((0, WH / 2 + 0.6, WW + 3.2, 1.6), (0, -WH / 2 - 0.5, WW + 4.4, 1.2), (-WW / 2 - 0.7, 0, 1.6, WH), (WW / 2 + 0.7, 0, 1.6, WH)): box('frame', w, h, 1.2 if h != 1.2 else 2.6, TRIM, (WX + a, WY + b, WALLZ + (0.5 if h != 1.2 else 1.2)), r=0.15, density=0.6)
night = tiled('night', WW, WH, 60, mat('night', 0x05070f, 0.2), (WX, WY, WALLZ + 0.06), (0, 0, 0), density=0.1)
for i in range(21): box('slat', WW - 0.3, 0.07, 1.0, SLAT, (WX, WY - WH / 2 + 0.5 + i * 1.0, WALLZ + 1.25), (0.62, 0, 0), r=0, density=0.5)
for x in (-5.5, 5.5): tube('cord', [(WX + x, WY - WH / 2, WALLZ + 1.8), (WX + x, WY + WH / 2, WALLZ + 1.8)], 0.05, WHITE, n=5, steps=1)

# ---- on the wall -------------------------------------------------------------------------------------------
sheet('map', 'map', 23, 15.6, (-20.5, 18.6, WALLZ + 0.12), (0, 0, 0.012), curl=0.35, nx=10, ny=4, density=0.8); sheet('poster', 'poster', 12.6, 18.1, (0.5, 24.8, WALLZ + 0.12), (0, 0, -0.008), m=GLOSS, curl=0.3, nx=8, ny=4, density=0.6)
sheet('calendar', 'calendar', 5.9, 8.45, (10.9, 14.2, WALLZ + 0.14), (0, 0, 0.01), m=GLOSS, curl=0.2, nx=6, ny=3, density=1)
for x, y in ((-31.4, 25.8), (-9.6, 26.0), (-5.2, 33.2), (6.2, 33.1), (10.9, 18.1)): lathe('pin', [(0.02, 0), (0.22, 0.05), (0.2, 0.3), (0.02, 0.36)], RED, (x, y, WALLZ + 0.3), (math.pi / 2, 0, 0), n=12)

# ---- books and the rest ------------------------------------------------------------------------------------
x = -20.6
for i in (1, 0, 8, 3, 9, 5, 2, 7, 10, 11):
    w = (1.15, 0.9, 1.3, 0.8, 1.0)[i % 5]; h = 8.2 + ((i * 37) % 5) * 0.42; d = 6.0 + (i % 3) * 0.4; lean = 0.0 if i != 11 else 0.16
    if lean: x += 0.75
    r_, y_, a_, b_ = RECT['spines']; box('book', w, h, d, mat('cover%d' % i, (0x7a1f1c, 0x7a1f1c, 0xd9cda9, 0x1f5a4a, 0x22365f, 0x8a5a22, 0x2a2a2e, 0xcfc6b0, 0x4d2a5e, 0x38506a, 0xa33a22, 0xe4dcc4)[i] if i else 0x1d1733, 0.6), (x + w / 2, h / 2 + (0.1 if lean else 0), -13.2 - d / 2), (0, 0, lean), r=0.05, seg=1, density=0.8)
    sheet('spine', 'spines', w - 0.06, h - 0.06, (x + w / 2, h / 2 + (0.1 if lean else 0), -13.18), (0, 0, lean), part=(i / 12, 0, 1 / 12, 1), density=1.2); x += w + 0.04
def floppy(at, turn, label, up=0.0, lift=0.0):
    r0 = (-math.pi / 2 + lift, 0, 0); rr = (Euler((0, turn, 0)).to_matrix() @ Euler(r0).to_matrix()).to_euler('XYZ'); box('floppy', 5.25, 5.25, 0.06, mat('jacket', 0x17161a, 0.5), at, rr, r=0.01, seg=1, density=1.4)
    nrm = rr.to_matrix() @ Vector((0, 0, 1)); base = Vector(at) + nrm * 0.036
    if label == 'landor': sheet('floppyface', 'disk', 5.2, 5.2, base, rr, density=1.6); return
    upv = rr.to_matrix() @ Vector((0, 1, 0))
    sheet('floppylabel', 'labels', 4.6, 0.95, base + upv * 1.95, rr, part=(0, label / 7, 1, 0.136), density=2); lathe('hub', [(0.02, 0), (0.56, 0), (0.62, 0.02), (0.62, 0.035), (0.56, 0.045), (0.02, 0.045)], mat('hub', 0x6b5a4e, 0.45), base - nrm * 0.02, (rr.to_matrix() @ Euler((math.pi / 2, 0, 0)).to_matrix()).to_euler('XYZ'), n=28, density=2); box('window', 0.46, 1.35, 0.03, mat('media', 0x4c3a30, 0.25), base - upv * 1.7, rr, r=0.01, seg=1, density=2)
floppy((21.8, 0.05, 9.6), 0.35, 3); floppy((23.6, 0.12, 7.2), -0.5, 0); floppy((25.2, 0.19, 10.2), 0.15, 5)
# a box of disks, its lid open
CX, CZ = 30.6, -4.5; box('case', 6.2, 3.6, 5.2, mat('tray', 0xcabb95, 0.4), (CX, 1.8, CZ), r=0.18, density=1); box('lid', 6.3, 0.25, 5.3, SMOKE, (CX, 6.0, CZ - 3.2), (1.25, 0, 0), r=0.1); sheet('caselabel', 'case', 3.4, 2.2, (CX - 0.6, 1.8, CZ + 2.62), (0, 0, 0.03), density=1.6)
for i in range(9): zz = CZ + 1.9 - i * 0.43; box('filed', 5.25, 5.25, 0.08, mat('jacket'), (CX + random.uniform(-0.12, 0.12), 2.75 + random.uniform(-0.08, 0.12), zz), (-0.1, 0, random.uniform(-0.015, 0.015)), r=0, density=0.9); sheet('filedlabel', 'labels', 4.6, 0.95, (CX, 4.85 + random.uniform(-0.06, 0.06), zz + 0.05 - 0.21), (-0.1, 0, 0), part=(0, (i % 7) / 7, 1, 0.136), density=1.2)
# a clock radio on two books
for i, (w, h, d, c, t) in enumerate(((10.4, 1.3, 7.2, 0x1f5a4a, 0.05), (9.6, 1.1, 6.8, 0x8a5a22, -0.06))): box('flat', w, h, d, mat('flat%d' % i, c, 0.6), (23.0, 0.65 + i * 1.2, -13.4), (0, t, 0), r=0.06, seg=1); box('pages', w - 0.2, h - 0.25, d - 0.1, PAPER, (23.0, 0.65 + i * 1.2, -13.2), (0, t, 0), r=0, seg=1)
CL = (22.8, 4.0, -13.0); box('radio', 9.4, 3.2, 5.6, mat('veneer', 0x4a2c18, 0.4), CL, (0, -0.12, 0), r=0.25, seg=3); box('radioface', 8.9, 2.75, 0.3, BLACK, (CL[0] - 0.33, CL[1], CL[2] + 2.75), (0, -0.12, 0), r=0.08); CLOCK = sheet('clock', 'clock', 5.0, 1.78, (CL[0] - 1.9, CL[1] + 0.05, CL[2] + 2.78), (0, -0.12, 0), m=mat('clockface', 0xffffff, 0.3, 'print'), density=2)
for i in range(7): box('grille', 2.6, 0.1, 0.08, mat('grille', 0x55504a, 0.4), (CL[0] + 2.35, CL[1] - 0.9 + i * 0.3, CL[2] + 3.22), (0, -0.12, 0), r=0)
# a mug of pencils
MX, MZ = 23.4, -4.4
R_ = RECT['mug']; bm = bmesh.new(); uv = bm.loops.layers.uv.new('print'); n = 48; a = [bm.verts.new((1.65 * math.sin(2 * math.pi * i / n), 0.12, 1.65 * math.cos(2 * math.pi * i / n))) for i in range(n)]; b = [bm.verts.new((1.65 * math.sin(2 * math.pi * i / n), 3.75, 1.65 * math.cos(2 * math.pi * i / n))) for i in range(n)]
for i in range(n):
    f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for l, (u, v) in zip(f.loops, ((i, 0), (i + 1, 0), (i + 1, 1), (i, 1))): l[uv].uv = ((R_[0] + 2 + (R_[2] - 4) * ((u / n + 0.52) if u / n + 0.52 <= 1.0001 else u / n - 0.48)) / SHEET, 1 - (R_[1] + R_[3] - 2 - (R_[3] - 4) * v) / SHEET) if (i / n + 0.52) % 1 < (((i + 1) / n + 0.52) % 1 or 1) else ((R_[0] + 4) / SHEET, 1 - (R_[1] + 60) / SHEET)
me = bpy.data.meshes.new('mug'); bm.to_mesh(me); bm.free(); emit('mug', me, mat('mugprint', 0xffffff, 0.22, 'print'), (MX, 0, MZ), density=1.6); lathe('mugin', [(1.65, 3.75), (1.6, 3.82), (1.52, 3.75), (1.48, 0.4), (0.02, 0.35)], mat('mugin', 0xe9dfc9, 0.3), (MX, 0, MZ), n=48); lathe('mugfoot', [(1.5, 0), (1.65, 0.12)], mat('mugred', 0x7a1f1c, 0.25), (MX, 0, MZ), n=48); tube('handle', [(MX + 1.5, 3.1, MZ), (MX + 2.1, 3.2, MZ), (MX + 2.72, 2.75, MZ), (MX + 2.78, 1.9, MZ), (MX + 2.4, 1.1, MZ), (MX + 1.5, 0.85, MZ)], 0.21, mat('mugred'), n=14, up=(0, 0, 1))
for i, (c, t, l) in enumerate(((0xe0a92a, 0.15, 6.6), (0xc0392b, -0.12, 6.0), (0x2f6db0, 0.02, 7.0), (0xe0a92a, -0.2, 5.6))):
    a = (5.3, 0.9, 2.6, 3.9)[i]; p = Vector((MX - 0.35 * math.sin(a), 0.5, MZ - 0.35 * math.cos(a))); dirn = (Vector((MX + 1.26 * math.sin(a), 3.8, MZ + 1.26 * math.cos(a))) - p).normalized(); tube('pencil', [p, p + dirn * l], 0.15, mat('pencil%d' % i, c, 0.45), n=6, steps=1); tube('ferrule', [p + dirn * l, p + dirn * (l + 0.35)], 0.155, METAL, n=8, steps=1); tube('rubber', [p + dirn * (l + 0.35), p + dirn * (l + 0.65)], 0.15, mat('rubber', 0xd98a8a, 0.8), n=8, steps=1)
# papers before the keys, and the guide from the box
flatr = lambda t: (Euler((0, t, 0)).to_matrix() @ Euler((-math.pi / 2, 0, 0)).to_matrix()).to_euler('XYZ')
sheet('graph', 'graph', 8.2, 10.5, (12.4, 0.03, 13.6), flatr(-0.2), curl=0.25, nx=8, ny=4, density=1.2); sheet('note', 'note', 6.4, 8.4, (6.6, 0.07, 15.2), flatr(0.12), curl=0.16, nx=8, ny=4, density=1.2); sheet('magazine', 'magazine', 8.0, 10.6, (-26.5, 0.26, 12.5), flatr(0.5), m=GLOSS, density=1); mg = box('magpages', 7.95, 10.55, 0.22, PAPER, (-26.5, 0.13, 12.5), flatr(0.5), r=0, density=0.6)
p = Vector((9.4, 0.33, 12.2)); dd = Vector((0.62, 0, 0.5)).normalized(); tube('pencil', [p, p + dd * 6.2], 0.15, mat('pencil0'), n=6, steps=1); tube('tip', [p - dd * 0.02, p - dd * 0.5], 0.06, mat('tipwood', 0xd9b382, 0.7), n=6, steps=1); tube('ferrule', [p + dd * 6.2, p + dd * 6.55], 0.155, METAL, n=8, steps=1); tube('rubber', [p + dd * 6.55, p + dd * 6.85], 0.15, mat('rubber'), n=8, steps=1)
# a joystick, waiting
JX, JZ, jr = -21.8, 6.4, 0.45; J = Matrix.Translation((JX, 0, JZ)) @ Matrix.Rotation(jr, 4, 'Y')
def jat(x, y, z): return tuple(J @ Vector((x, y, z)))
box('joybase', 3.7, 1.2, 4.0, BLACK, jat(0, 0.75, 0), (0, jr, 0), r=0.3, seg=4, density=1.8); lathe('joycollar', [(1.35, 0), (1.3, 0.2), (0.95, 0.42), (0.55, 0.62), (0.3, 0.9), (0.02, 0.95)], mat('rubberblack', 0x141414, 0.75), jat(0.1, 1.33, 0.25), n=48, fine=3, smooth=60, density=1.8); lathe('joyring', [(1.5, 0), (1.5, 0.07), (1.3, 0.09)], RED, jat(0.1, 1.33, 0.25), n=40, density=1.8)
lathe('stick', [(0.2, 0), (0.2, 1.5), (0.42, 1.8), (0.5, 2.6), (0.47, 3.4), (0.36, 3.74), (0.18, 3.86), (0.02, 3.88)], RED, jat(0.1, 1.9, 0.25), (0.03, 0, -0.07), n=48, fine=4, smooth=60, density=2.4); lathe('fire', [(0.52, 0), (0.52, 0.2), (0.49, 0.27), (0.42, 0.31), (0.2, 0.335), (0.02, 0.34)], RED, jat(-1.15, 1.33, -1.3), n=48, smooth=60, density=2.4)
for x_, z_ in ((-1.3, 1.5), (1.3, 1.5), (-1.3, -1.5), (1.3, -1.5)): lathe('sucker', [(0.5, 0), (0.42, 0.16), (0.2, 0.2)], BLACK, jat(x_, 0, z_), n=16)
tube('joycable', [jat(0, 0.6, -1.9), jat(0.3, 0.14, -3.2), (-18.8, 0.13, 0.6), (-19.6, 0.13, -4.4), (-14.6, 0.13, -8.6), (-9.4, 0.13, -7.0), (-8.4, 0.5, -1.4), (-6.8, 0.8, 0.9), (-6.2, 0.9, 1.4)], 0.12, BLACK, n=8, steps=10); tube('drivecable', [(13.0, 1.2, -10.7), (12.8, 0.4, -12.2), (10.4, 0.18, -11.6), (9.0, 0.18, -5.8), (8.7, 0.18, -0.6), (6.6, 0.4, 0.4), (5.0, 0.8, 1.4)], 0.16, mat('greycable', 0x6d675c, 0.6), n=8, steps=10)

# ---- the light ---------------------------------------------------------------------------------------------
LIGHTS = {'lamp': [], 'screen': [], 'night': []}
def glow(name, mesh, rgb, power, at, rot, layer):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); e = n.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*rgb, 1); e.inputs['Strength'].default_value = power; m.node_tree.links.new(e.outputs[0], n.new('ShaderNodeOutputMaterial').inputs['Surface']); mesh.materials.clear(); mesh.materials.append(m); o = bpy.data.objects.new(name, mesh); scene.collection.objects.link(o); o.location = at; o.rotation_euler = rot; LIGHTS[layer].append(o); return o
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1.05); glow('bulb', done(bm), (1.0, 0.62, 0.30), 300, MOUTH - D * 1.5, (0, 0, 0), 'lamp')
glass = loft([[(x * 5.3, SY + y * 3.95, SZ - 0.17 + 0.28 * (1 - (x * x + y * y) / 2)) for x in [i / 8 - 1 for i in range(17)]] for y in [j / 6 - 1 for j in range(13)]], close=False, caps=False)
hall = bpy.data.lights.new('hall', 'AREA'); hall.size = 26; hall.energy = 4500; hall.color = (1.0, 0.66, 0.38); hallo = bpy.data.objects.new('hall', hall); scene.collection.objects.link(hallo); hallo.location = (34, 34, 62); hallo.rotation_euler = (Vector((10, 2, 0)) - Vector((34, 34, 62))).to_track_quat('-Z', 'Y').to_euler(); LIGHTS['lamp'].append(hallo)  # a door left open behind the viewer
SCREENRGB = (1, 1, 1); GLASS = glow('tubeglow', glass, SCREENRGB, 7.0, (0, 0, 0), (0, 0, 0), 'screen')
sun = bpy.data.lights.new('moon', 'SUN'); sun.energy = 5.5; sun.angle = 0.007; sun.color = (1, 1, 1); moon = bpy.data.objects.new('moon', sun); scene.collection.objects.link(moon); moon.rotation_euler = Vector((-0.42, -0.52, 0.86)).normalized().to_track_quat('-Z', 'Y').to_euler(); LIGHTS['night'].append(moon)
for o in OBJ:
    if o.name.startswith('night'): o.visible_shadow = False
for w, h, a, b in ((400, 200, 0, 156), (200, 260, -164, 50), (200, 260, 164, 50)):   # the rest of the house keeps the moon out
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((w, h, 0.5, 1))); me = done(bm); me.materials.append(BLACK); o = bpy.data.objects.new('house', me); scene.collection.objects.link(o); o.location = (a, b, WALLZ - 0.6); o.visible_camera = False
sky = bpy.data.lights.new('sky', 'AREA'); sky.shape = 'RECTANGLE'; sky.size = WW; sky.size_y = WH; sky.energy = 900; skyo = bpy.data.objects.new('sky', sky); scene.collection.objects.link(skyo); skyo.location = (WX, WY, WALLZ + 2.6); skyo.rotation_euler = (0, math.pi, 0); skyo.visible_camera = False; LIGHTS['night'].append(skyo)
room = bpy.data.worlds.new('room'); room.use_nodes = True; scene.world = room; room.node_tree.nodes['Background'].inputs[0].default_value = (0.6, 0.66, 1.0, 1); BACK = room.node_tree.nodes['Background'].inputs[1]
def only(*names):
    for k, v in LIGHTS.items():
        for o in v: o.hide_render = k not in names
    BACK.default_value = 0.05 if 'night' in names else 0.0
CY = scene.cycles; scene.render.engine = 'CYCLES'; CY.device = 'CPU'; CY.use_denoising = True; CY.denoiser = 'OPENIMAGEDENOISE'; CY.max_bounces = 7; CY.diffuse_bounces = 5; CY.caustics_reflective = CY.caustics_refractive = False; CY.sample_clamp_indirect = 8; scene.view_settings.view_transform = 'AgX'; scene.render.threads_mode = 'AUTO'
SHOTS = {'box': ((-10, 13.5, 36), (-11.5, 7, 0), 15), 'rise': ((-9, 14, 36), (-10.5, 9, 0), 15), 'drive': ((9, 9.5, 28), (12.4, 3.4, 2), 13), 'slot': ((10, 7.5, 24), (13, 2.8, 1), 11), 'wide': ((0, 15, 38), (0, 6.2, 0), 20), 'near': ((0, 11, 32), (0, 7.6, -1), 16), 'keys': ((-6, 8, 19), (0, 2, 5), 14), 'left': ((-12, 13, 30), (-22, 6, -4), 24), 'right': ((14, 14, 32), (20, 5, -4), 24)}
if JOB == 'look':
    shot, out = sys.argv[3], sys.argv[4]; spp, w, h = (int(a) for a in (sys.argv[5:8] or ['24', '640', '400'])); layers = (sys.argv[8] if len(sys.argv) > 8 else 'lamp,screen,night').split(','); eye, at, need = SHOTS[shot]
    cam = bpy.data.cameras.new('eye'); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(28); c = bpy.data.objects.new('eye', cam); scene.collection.objects.link(c); scene.camera = c; e, a = Vector(eye), Vector(at); tan = math.tan(math.radians(14)); far = max(1, need / (2 * tan * w / h) / (e - a).length); e = a + (e - a) * far; f = (a - e).normalized(); r = f.cross(Vector((0, 1, 0))).normalized(); u = r.cross(f); c.matrix_world = Matrix(((r.x, u.x, -f.x, e.x), (r.y, u.y, -f.y, e.y), (r.z, u.z, -f.z, e.z), (0, 0, 0, 1)))
    if shot in ('box', 'rise'): bx = box('carton', 8.4, 12.6, 1.64, mat('carton', 0x50405a, 0.4), (-13.6, 6.3, 0.5), (0, 0.3, 0), r=0)
    GLASS.data.materials[0].node_tree.nodes['Emission'].inputs['Color'].default_value = (0.16, 0.13, 0.62, 1); sky.color = sun.color = (0.42, 0.55, 1.0)
    only(*layers); CY.samples = spp; scene.render.resolution_x, scene.render.resolution_y = w, h; scene.render.filepath = out; bpy.ops.render.render(write_still=True); print('faces', sum(len(o.data.polygons) for o in OBJ), 'things', len(OBJ))

if JOB == 'bake':
    import numpy as np, base64, time
    out = sys.argv[3]; size, spp = int(sys.argv[4]), int(sys.argv[5]); dg = bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update()
    # ---- everything in one skin, with a note on each corner of what it is
    names = []; big = bmesh.new(); col = big.faces.layers.int.new('stuff'); kay = big.faces.layers.int.new('key'); den = big.faces.layers.float.new('density'); P = big.loops.layers.uv.new('print'); L = big.loops.layers.uv.new('light'); mats = []
    NOR = []
    for o in OBJ:
        if o.name.startswith('night'): continue
        me = o.data; m = me.materials[0]; M = o.matrix_world; N = M.to_3x3().inverted().transposed(); base = me.uv_layers.get('print')
        if m.name not in names: names.append(m.name); mats.append({'rgb': list(m['rgb']), 'rough': m['rough'], 'tex': m['tex'], 'name': m.name})
        vs = [big.verts.new(M @ v.co) for v in me.vertices]; cn = me.corner_normals; flip = M.to_3x3().determinant() < 0
        for f in me.polygons:
            c = M @ f.center; n = (N @ f.normal).normalized()
            if n.y < -0.9 and c.y < 0.35 or n.z < -0.75 and o.name not in ('bezel',) and c.z < 3 or (o.name.startswith('panelling') is False and c.z < WALLZ - 0.05): continue   # nobody ever sees these
            q = big.faces.new([vs[i] for i in f.vertices]); q[col] = names.index(m.name); q[kay] = o['key']; q[den] = o['density'] * (0.45 if n.z < -0.2 else 1)
            for l, i in zip(q.loops, f.loop_indices):
                if base: l[P].uv = base.data[i].uv
                NOR.append((N @ cn[i].vector).normalized())
    big.normal_update(); me = bpy.data.meshes.new('room'); big.to_mesh(me); big.free(); me.normals_split_custom_set([tuple(n) for n in NOR]); room_ = bpy.data.objects.new('room', me); scene.collection.objects.link(room_)
    for n in names: me.materials.append(MATS[n])
    stuff = me.attributes['stuff'].data; me.polygons.foreach_set('material_index', [d.value for d in stuff]); me.uv_layers.active = me.uv_layers['light']
    bpy.context.view_layer.objects.active = room_; room_.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.0, area_weight=0.0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    # ---- more of the picture for what is seen close to
    uv = me.uv_layers['light'].data; dens = me.attributes['density'].data; home = list(range(len(me.polygons)))
    def find(a):
        while home[a] != a: home[a] = home[home[a]]; a = home[a]
        return a
    seen = {}
    for f in me.polygons:
        n = f.loop_total
        for k in range(n):
            a, b = f.loop_start + k, f.loop_start + (k + 1) % n; ka = (me.loops[a].vertex_index, round(uv[a].uv.x, 5), round(uv[a].uv.y, 5)); kb = (me.loops[b].vertex_index, round(uv[b].uv.x, 5), round(uv[b].uv.y, 5)); e = (min(ka, kb), max(ka, kb))
            if e in seen: home[find(f.index)] = find(seen[e])
            else: seen[e] = f.index
    isl = {}
    for f in me.polygons: isl.setdefault(find(f.index), []).append(f)
    for fs in isl.values():
        ls = [i for f in fs for i in f.loop_indices]; cx = sum(uv[i].uv.x for i in ls) / len(ls); cy = sum(uv[i].uv.y for i in ls) / len(ls); k = max(dens[f.index].value for f in fs)
        for i in ls: uv[i].uv = (cx + (uv[i].uv.x - cx) * k, cy + (uv[i].uv.y - cy) * k)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=4.5 / size, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    uv = me.uv_layers['light'].data; stuff = me.attributes['stuff'].data; np.save(out + '/isles.npy', np.array([(find(f.index), *[c for i in t.loops for c in uv[i].uv]) for f, t in ((me.polygons[t.polygon_index], t) for t in (me.calc_loop_triangles() or me.loop_triangles))], 'f8')); print('islands', len(isl), 'faces', len(me.polygons))
    area = 0
    for f in me.polygons:
        q = [uv[i].uv for i in f.loop_indices]; area += abs(sum(a.x * b.y - b.x * a.y for a, b in zip(q, q[1:] + q[:1]))) / 2
    print('filled', round(area, 3))
    # ---- the shapes, for the game: one record of 28 bytes for every different corner
    me.calc_loop_triangles(); uvp = me.uv_layers['print'].data; keyd = me.attributes['key'].data; cn = me.corner_normals; seen = {}; recs = []; idx = [[], []]; S = 32767 / 100
    for t in me.loop_triangles:
        f = me.polygons[t.polygon_index]; sm = mats[stuff[f.index].value]; g = {'': 0, 'print': 0, 'desk': 1, 'wall': 2}[sm['tex']]
        while len(idx) <= g: idx.append([])
        for li in t.loops:
            v = me.vertices[me.loops[li].vertex_index].co; n = cn[li].vector; a = uvp[li].uv; b = uv[li].uv; w = [255 if sm['tex'] == 'print' else 0, 0][0]
            uu = (a.x, a.y) if sm['tex'] == 'print' else (a.x / 8, a.y / 8) if sm['tex'] else (0.8, 0.5)
            rec = (round(v.x * S), round(v.y * S), round(v.z * S), keyd[f.index].value, round(n.x * 127), round(n.y * 127), round(n.z * 127), 1 if sm['name'] == 'clockface' else 2 if sm['name'] in ('metal',) else 0, *sm['rgb'], round(sm['rough'] * 255), round(uu[0] * 65535), round(uu[1] * 65535), round(b.x * 65535), round(b.y * 65535), w)
            if rec not in seen: seen[rec] = len(recs); recs.append(rec)
            idx[g].append(seen[rec])
    dt = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('c', 'u1', 4), ('u', '<u2', 2), ('l', '<u2', 2), ('w', 'u1', 4)]); A = np.zeros(len(recs), dt); R = np.array(recs)
    A['p'] = R[:, 0:4]; A['n'] = R[:, 4:8]; A['c'] = R[:, 8:12]; A['u'] = np.clip(R[:, 12:14], 0, 65535); A['l'] = np.clip(R[:, 14:16], 0, 65535); A['w'][:, 0] = R[:, 16]; A['w'][:, 1] = R[:, 7]
    assert len(recs) < 65536; ind = np.array([i for g in idx for i in g], '<u2'); open(out + '/desk.bin', 'wb').write(A.tobytes() + ind.tobytes()); json.dump({'verts': len(recs), 'parts': [len(g) for g in idx], 'keys': KEYS, 'slot': [X + 0.1, SLOT, 3.96], 'lever': list(LEVER), 'glass': [SY, SZ], 'lamp': [list(MOUTH), list(D)]}, open(out + '/desk.json', 'w')); print('corners', len(recs), 'triangles', len(ind) // 3, 'bytes', A.nbytes + ind.nbytes)
    if spp == 0: sys.exit()
    # ---- the light
    for o in OBJ: o.hide_render = not o.name.startswith('night'); o.hide_set(True)
    room_.visible_shadow = True; CY.samples = spp; CY.use_denoising = False
    # light thrown about inside the lamp's shade is nearly all grain in a bake: its white is made dark, and the bulb a little stronger for it
    MATS['lampwhite'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.06, .06, .05, 1); ball = LIGHTS['lamp'].pop(0); ball.hide_render = True; bl = bpy.data.lights.new('point', 'POINT'); bl.shadow_soft_size = 1.05; bl.energy = 400 * 4 * math.pi ** 2 * 1.05 ** 2; bl.color = (1.0, 0.62, 0.30); bo = bpy.data.objects.new('point', bl); scene.collection.objects.link(bo); bo.location = MOUTH - D * 1.5; LIGHTS['lamp'].append(bo); CY.sample_clamp_indirect = 3
    # the moon comes through the wall where the window is: a hole is easier than a wall that lets light by
    for m in me.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'bake'; m.node_tree.nodes.active = n
    for layer in ('lamp', 'screen', 'night'):
        t0 = time.time(); img = bpy.data.images.new(layer, size, size, float_buffer=True, is_data=True)
        for m in me.materials: m.node_tree.nodes['bake'].image = img; m.node_tree.nodes.active = m.node_tree.nodes['bake']
        only(layer); room_.select_set(True); bpy.context.view_layer.objects.active = room_; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='EXTEND', use_clear=True); a = np.empty(size * size * 4, 'f4'); img.pixels.foreach_get(a); np.save(out + '/light-' + layer + '.npy', a.reshape(size, size, 4)[::-1, :, :3].astype('f2')); print(layer, 'took', round(time.time() - t0), 's, brightest', a.reshape(-1, 4)[:, :3].max(), 'usual', float(np.percentile(a.reshape(-1, 4)[:, :3], 99)))
