import bpy
import json
from pathlib import Path
from mathutils import Vector

root = Path('/home/louisxiv/louisblox')
info = {}
for name in ['vegeta', 'goku', 'rose']:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(root / 'assets' / 'models' / f'full-{name}.glb'))
    points = [obj.matrix_world @ vertex.co for obj in bpy.context.scene.objects if obj.type == 'MESH' for vertex in obj.data.vertices]
    low = [min(point[axis] for point in points) for axis in range(3)]
    high = [max(point[axis] for point in points) for axis in range(3)]
    center = Vector([(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2])
    height = high[2] - low[2]
    info[name] = {'height': height, 'width': high[0] - low[0], 'depth': high[1] - low[1]}
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 512
    scene.render.resolution_y = 768
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.film_transparent = True
    bpy.ops.object.camera_add(location=(center.x + height * 1.2, center.y - height * 4.2, center.z + height * 0.65))
    camera = bpy.context.object
    camera.rotation_euler = (center - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = height * 1.28
    scene.camera = camera
    for location, energy, size in [((2, -4, 5), 700, 4), ((-3, -2, 3), 450, 3), ((1, 3, 4), 500, 3)]:
        bpy.ops.object.light_add(type='AREA', location=location)
        light = bpy.context.object
        light.data.energy = energy
        light.data.shape = 'DISK'
        light.data.size = size
        light.rotation_euler = (center - light.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(root / 'assets' / 'avatars' / 'outfits' / 'models' / f'{name}.png')
    bpy.ops.render.render(write_still=True)
(root / '.tmp' / 'hunyuan-warriors' / 'model-info.json').write_text(json.dumps(info, indent=2))
print(json.dumps(info))
