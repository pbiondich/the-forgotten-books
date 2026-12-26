"""Takes the grain out of the baked light with Blender's own denoiser. python clean.py <bake folder>"""
import bpy, sys, os, numpy as np
from PIL import Image, ImageDraw
out = sys.argv[1]
# Which piece of the room each dot of the picture belongs to. The gaps between pieces are filled from their own neighbour before and after the grain is taken out, or the light of one piece would leak into the next.
def isles(size):
    m = Image.new('I', (size, size), 0); d = ImageDraw.Draw(m)
    for id_, *q in np.load(out + '/isles.npy'): d.polygon([(q[k] * size - .5, (1 - q[k + 1]) * size - .5) for k in (0, 2, 4)], fill=int(id_) + 1)
    return np.array(m)
def spread(m, steps=8):
    """For every dot outside a piece, the nearest dot inside one."""
    h, w = m.shape; yy, xx = np.mgrid[0:h, 0:w]; full = m > 0; yy = yy.copy(); xx = xx.copy()
    for _ in range(steps):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            f = np.roll(full, (dy, dx), (0, 1)) & ~full; yy[f] = np.roll(yy, (dy, dx), (0, 1))[f]; xx[f] = np.roll(xx, (dy, dx), (0, 1))[f]; full = full | f
    return yy, xx
for name in ('lamp', 'screen', 'night'):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; a = np.load(f'{out}/light-{name}.npy').astype('f4'); a = np.minimum(np.nan_to_num(a), 12); h, w, _ = a.shape
    if name == 'lamp': own = isles(h) * (sum(np.load(f'{out}/light-{k}.npy').astype('f4').sum(-1) for k in ('lamp', 'screen', 'night')) > 1e-5); near = spread(own);
    a = a[near]
    i = bpy.data.images.new('in', w, h, float_buffer=True, is_data=True); q = np.ones((h, w, 4), 'f4'); q[..., :3] = a[::-1]; i.pixels.foreach_set(q.ravel()); i.update()
    t = bpy.data.node_groups.new('clean', 'CompositorNodeTree'); t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); n = t.nodes; src = n.new('CompositorNodeImage'); src.image = i; d = n.new('CompositorNodeDenoise'); o = n.new('NodeGroupOutput'); t.links.new(src.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0]); s.compositing_node_group = t
    if 'HDR' in d.inputs: d.inputs['HDR'].default_value = True
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; r = s.render; r.engine = 'CYCLES'; r.compositor_device = 'CPU'; s.cycles.samples = 1; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.use_compositing = True; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.filepath = f'{out}/{name}.exr'; s.view_settings.view_transform = 'Raw'; bpy.ops.render.render(write_still=True)
    e = bpy.data.images.load(f'{out}/{name}.exr'); e.colorspace_settings.name = 'Non-Color'; b = np.empty(w * h * 4, 'f4'); e.pixels.foreach_get(b); b = b.reshape(h, w, 4)[::-1, :, :3]; print(name, 'before', a.mean(), 'after', b.mean(), 'grain', np.abs(np.diff(a, axis=0)).mean(), np.abs(np.diff(b, axis=0)).mean()); np.save(f'{out}/clean-{name}.npy', b[near].astype('f2')); os.remove(f'{out}/{name}.exr')
