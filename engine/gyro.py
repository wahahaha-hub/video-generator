"""Generate the brass and enamel gyroscope. Run with Blender Python 4.3."""
import bpy
from pathlib import Path
from math import cos, sin, tau

scene = bpy.data.scenes.new("Orbital instrument")
bpy.context.window.scene = scene

def finish(name, rgb, metallic, roughness, emit=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*rgb, 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    return mat

gold = finish("Brushed champagne", (.83, .44, .135), .88, .24)
steel = finish("Titanium", (.48, .56, .61), .93, .27)
ink = finish("Midnight enamel", (.015, .044, .073), .62, .29)
aqua = finish("Light guide", (.015, .62, .84), .1, .18, 1.35)

def group(name):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    return obj

def solid(name, profile, material, parent, segments=128):
    verts, faces = [], []
    m = len(profile)
    for i in range(segments):
        a = tau * i / segments
        verts.extend((r*cos(a), r*sin(a), z) for r,z in profile)
        for j in range(m):
            n = (j+1)%m
            k = (i+1)%segments
            faces.append((i*m+j,k*m+j,k*m+n,i*m+n))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for face in mesh.polygons:
        face.use_smooth=True
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.parent=parent
    obj.data.materials.append(material)
    return obj

def ring(parent, r, width, height, mat, z=0):
    a,b=r-width/2,r+width/2
    h=height/2
    d=min(width,height)*.18
    return solid("Machined band",[(b-d,z-h),(b,z-h+d),(b,z+h-d),(b-d,z+h),(a+d,z+h),(a,z+h-d),(a,z-h+d),(a+d,z-h)],mat,parent)

for j,r in enumerate([2.72,2.25,1.78]):
    g = group("Gimbal"+str(j))
    ring(g,r,.245,.22,[gold,steel,gold][j])
    ring(g,r+.127,.013,.122,ink)
    for z in [-.115,.115]:
        ring(g,r,.174,.013,ink,z)
        ring(g,r+.106,.009,.009,steel,z)
        ring(g,r-.108,.009,.009,aqua,z)
    # Graduations are one mesh to keep browser draw calls low.
    vs,fs=[],[]
    for i in range(120):
        angle=tau*i/120
        for sign in [-1,1]:
            idx=len(vs)
            for radius,off in [(r-.071,-.003),(r+.065 if i%5==0 else r-.01,-.003),(r+.065 if i%5==0 else r-.01,.003),(r-.071,.003)]:
                vs.append((radius*cos(angle+off),radius*sin(angle+off),sign*.124))
            fs.append(tuple(idx+v for v in ([0,1,2,3] if sign>0 else [3,2,1,0])))
    mesh=bpy.data.meshes.new("Engraving")
    mesh.from_pydata(vs,[],fs)
    obj=bpy.data.objects.new("Engraving",mesh)
    scene.collection.objects.link(obj)
    obj.parent=g
    obj.data.materials.append(gold if j!=0 else steel)
    for sign in [-1,1]:
        pin=solid("Bearing",[(.001,-.2),(.105,-.2),(.122,-.17),(.122,.17),(.096,.21),(.001,.21)],steel,g,32)
        pin.rotation_euler[1]=tau/4
        pin.location.x=(r-.227)*sign

rotor=group("Rotor")
solid("Flywheel",[(.05,-.68),(.23,-.68),(.27,-.45),(.88,-.34),(1.18,-.24),(1.24,-.15),(1.24,.15),(1.18,.24),(.88,.34),(.27,.45),(.23,.68),(.05,.68)], ink,rotor)
ring(rotor,1.24,.035,.18,gold)
ring(rotor,1.265,.018,.047,aqua)
for s in [-1,1]:
    ring(rotor,.84,.08,.035,steel,s*.36)
    ring(rotor,.54,.1,.028,gold,s*.418)
    ring(rotor,.23,.1,.05,aqua,s*.67)
solid("Spindle",[(.001,-1.7),(.09,-1.7),(.15,-1.6),(.15,1.6),(.09,1.7),(.001,1.7)],gold,rotor,48)
dest=Path(__file__).resolve().parents[1]/"public"/"gyro.glb"
bpy.ops.export_scene.gltf(filepath=str(dest),export_format="GLB",use_active_scene=True,export_yup=True)
print(dest,dest.stat().st_size)
