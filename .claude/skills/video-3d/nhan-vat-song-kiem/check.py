import bpy, sys, os
if sys.argv[1] == "fbx": bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath="out/nhan-vat-song-kiem.fbx")
else: bpy.ops.wm.open_mainfile(filepath="out/nhan-vat-song-kiem.blend")
a = [o for o in bpy.data.objects if o.type == "ARMATURE"]; ms = [o for o in bpy.data.objects if o.type == "MESH"]; print(sys.argv[1], "bones", len(a[0].data.bones), "tris", sum(len(p.vertices) - 2 for m in ms for p in m.data.polygons), "keys", [k.name for m in ms if m.data.shape_keys for k in m.data.shape_keys.key_blocks], "images", len([i for i in bpy.data.images if i.size[0]]), "height", round(max((m.matrix_world @ v.co).z for m in ms for v in m.data.vertices), 3))
if sys.argv[1] == "blend":
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 12; s.render.resolution_x, s.render.resolution_y = 560, 700; s.cycles.max_bounces = 2; a[0].pose.bones["head"].rotation_mode = "XYZ"; a[0].pose.bones["head"].rotation_euler = (0, .5, 0); a[0].pose.bones["upperArm.L"].rotation_mode = "XYZ"; a[0].pose.bones["upperArm.L"].rotation_euler = (.0, 0, .9)
    for m in ms:
        for d in m.modifiers:
            if d.type == "SOLIDIFY": d.show_render = False
    s.render.filepath = os.path.abspath("blendcheck.png"); bpy.ops.render.render(write_still=True)
