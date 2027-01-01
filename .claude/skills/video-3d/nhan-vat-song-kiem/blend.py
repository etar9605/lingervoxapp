"""model.vrm -> .blend (toon look for EEVEE, plain look for Cycles) and .fbx."""
import bpy, os, sys, json, struct, shutil
OUT = os.path.abspath("out"); N = "nhan-vat-song-kiem"; bpy.ops.wm.read_factory_settings(use_empty=True)
src = os.path.abspath("view/site/model.glb"); shutil.copy("view/site/model.vrm", src); bpy.ops.import_scene.gltf(filepath=src, bone_heuristic="TEMPERANCE", guess_original_bind_pose=False)
b = open("view/site/model.vrm", "rb").read(); G = json.loads(b[20:20 + struct.unpack("<I", b[12:16])[0]]); shade = {m["name"]: m["extensions"]["VRMC_materials_mtoon"] for m in G["materials"]}; binp = 28 + struct.unpack("<I", b[12:16])[0]; tx = f"{OUT}/texture"; shutil.rmtree(tx, ignore_errors=True); os.makedirs(tx)
def image(i, name): im = G["images"][G["textures"][i]["source"]]; v = G["bufferViews"][im["bufferView"]]; p = f"{tx}/{name}.{'png' if 'png' in im['mimeType'] else 'jpg'}"; open(p, "wb").write(b[binp + v["byteOffset"]:binp + v["byteOffset"] + v["byteLength"]]); return p
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); arm.name = "Xuong"; arm.show_in_front = True; arm.data.display_type = "STICK"
for o in [o for o in bpy.data.objects if o.name.startswith("Icosphere")]: bpy.data.objects.remove(o)
line = {}
for m in list(bpy.data.materials):
    if m.name not in shade: bpy.data.materials.remove(m) if not m.users else None; continue
    t = shade[m.name]; gm = next(g for g in G["materials"] if g["name"] == m.name); nt = m.node_tree; nd, lk = nt.nodes, nt.links; out = next(n for n in nd if n.type == "OUTPUT_MATERIAL"); out.target = "CYCLES"; bs = next(n for n in nd if n.type == "BSDF_PRINCIPLED")
    paths = {"base": image(gm["pbrMetallicRoughness"]["baseColorTexture"]["index"], m.name + "_mau"), "shade": image(t["shadeMultiplyTexture"]["index"], m.name + "_bong")}
    if "normalTexture" in gm: paths["normal"] = image(gm["normalTexture"]["index"], m.name + "_normal")
    tb = next(l.from_node for l in lk if l.to_node == bs and l.to_socket.name == "Base Color"); tb.image = bpy.data.images.load(paths["base"])
    for n in nd:
        if n.type == "NORMAL_MAP" and "normal" in paths: q = n.inputs["Color"].links[0].from_node; q = q if q.type == "TEX_IMAGE" else next(k for k in nd if k.type == "TEX_IMAGE" and k != tb); q.image = bpy.data.images.load(paths["normal"]); q.image.colorspace_settings.name = "Non-Color"
    ts = nd.new("ShaderNodeTexImage"); ts.image = bpy.data.images.load(paths["shade"]); ts.location = (-700, -700); df = nd.new("ShaderNodeBsdfDiffuse"); df.location = (-700, -450); nm = next((n for n in nd if n.type == "NORMAL_MAP"), None)
    if nm: lk.new(nm.outputs[0], df.inputs["Normal"])
    sr = nd.new("ShaderNodeShaderToRGB"); sr.location = (-500, -450); rp = nd.new("ShaderNodeValToRGB"); rp.location = (-320, -450); flat = m.name in ("eye", "lash", "mouth"); rp.color_ramp.elements[0].position = 0 if flat else .12 if m.name == "face" else .28; rp.color_ramp.elements[1].position = .001 if flat else .17 if m.name == "face" else .36; mx = nd.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.location = (-40, -600); em = nd.new("ShaderNodeEmission"); em.location = (160, -600); o2 = nd.new("ShaderNodeOutputMaterial"); o2.target = "EEVEE"; o2.location = (360, -600)
    lk.new(df.outputs[0], sr.inputs[0]); lk.new(sr.outputs[0], rp.inputs[0]); lk.new(rp.outputs[0], mx.inputs["Factor"]); lk.new(ts.outputs[0], mx.inputs[6]); lk.new(tb.outputs[0], mx.inputs[7]); lk.new(mx.outputs[2], em.inputs[0]); lk.new(em.outputs[0], o2.inputs[0]); m.use_backface_culling = not gm.get("doubleSided", False)
    if flat: lk.new(tb.outputs[0], em.inputs[0])
    w = t["outlineWidthFactor"]
    if w: k = bpy.data.materials.new("vien_" + m.name); e = k.node_tree.nodes; e.clear(); em = e.new("ShaderNodeEmission"); em.inputs[0].default_value = (*t["outlineColorFactor"], 1); o3 = e.new("ShaderNodeOutputMaterial"); k.node_tree.links.new(em.outputs[0], o3.inputs[0]); k.use_backface_culling = True; line[m.name] = (k, w)
bpy.ops.object.select_all(action="DESELECT")
for o in bpy.data.objects:
    if o.type == "MESH" or o == arm: o.select_set(True)
bpy.context.view_layer.objects.active = arm
for o in [o for o in bpy.data.objects if o.type == "MESH"]: print(o.name, len(o.data.polygons), "keys", len(o.data.shape_keys.key_blocks) - 1 if o.data.shape_keys else 0, [s.name for s in o.material_slots])
bpy.ops.export_scene.fbx(filepath=f"{OUT}/{N}.fbx", use_selection=True, object_types={"ARMATURE", "MESH"}, path_mode="COPY", embed_textures=True, add_leaf_bones=False, bake_anim=False, mesh_smooth_type="OFF")
for o in [o for o in bpy.data.objects if o.type == "MESH"]:   # ink line: a shell turned inside out
    ns = len(o.material_slots); has = [s.name in line for s in o.material_slots]
    if not any(has): continue
    for s in [s.name for s in o.material_slots]: o.data.materials.append(line[s][0] if s in line else line[[x for x in line][0]][0])
    g = o.vertex_groups.new(name="vien"); idx = {v for p in o.data.polygons if has[p.material_index] for v in p.vertices}; g.add(list(idx), 1, "REPLACE"); d = o.modifiers.new("Vien", "SOLIDIFY"); d.thickness = -max(line[s][1] for s in line if any(x.name == s for x in o.material_slots)); d.offset = -1 if d.thickness > 0 else 1; d.thickness = abs(d.thickness); d.use_flip_normals = True; d.use_rim = False; d.material_offset = ns; d.vertex_group = "vien"; d.thickness_vertex_group = 0
L = bpy.data.objects.new("Den", bpy.data.lights.new("Den", "SUN")); L.data.energy = 3; L.rotation_euler = (.9, 0, -.5); bpy.context.scene.collection.objects.link(L); cm = bpy.data.objects.new("May_quay", bpy.data.cameras.new("May_quay")); cm.location = (0, -6.5, .9); cm.rotation_euler = (1.5708, 0, 0); cm.data.lens = 85; bpy.context.scene.collection.objects.link(cm); sc = bpy.context.scene; sc.camera = cm; sc.render.resolution_x, sc.render.resolution_y = 1200, 1500; sc.view_settings.view_transform = "Standard"; sc.world = bpy.data.worlds.new("Nen"); sc.world.color = (.5, .5, .58); sc.render.engine = "BLENDER_EEVEE"
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/{N}.blend", compress=True); print("saved")
