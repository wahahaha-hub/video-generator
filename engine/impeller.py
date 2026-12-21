"""A turbine with an exploded impeller, bearing race and front bezel."""
import bpy
from pathlib import Path
from math import tau, sin, cos

scene = bpy.data.scenes.new("Turbine")
bpy.context.window.scene = scene

def mat(name, rgb, metal, rough):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    b=m.node_tree.nodes.get("Principled BSDF")
    for channel,value in [("Base Color",(*rgb,1)),("Metallic",metal),("Roughness",rough)]:
        b.inputs[channel].default_value=value
    return m

gold=mat("Rose gold",(.91,.37,.09),.85,.21)
blue=mat("Ceramic",(.015,.09,.13),.64,.23)
silver=mat("Brass",(.88,.7,.41),.92,.2)
for i in range(3):
    part=bpy.data.objects.new("Stage"+str(i),None)
    scene.collection.objects.link(part)
    def mesh(points,faces,material,bevel):
        m=bpy.data.meshes.new("turning")
        m.from_pydata(points,[],faces)
        obj=bpy.data.objects.new("component",m)
        obj.parent=part
        scene.collection.objects.link(obj)
        obj.data.materials.append(material)
        edge=obj.modifiers.new('Polished edges','BEVEL')
        edge.width=bevel
        edge.segments=3
        obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    def ring(radius,width,depth,z,material):
        pts=[];quads=[]
        for j in range(120):
            a=j*tau/120
            for k,(r,d) in enumerate([(radius,-depth),(radius,depth),(radius-width,depth),(radius-width,-depth)]):
                pts.append((r*cos(a),r*sin(a),z+d))
                x=j*4;y=(j+1)%120*4;n=(k+1)%4
                quads.append((x+k,y+k,y+n,x+n))
        mesh(pts,quads,material,.016)
    if i==0:
        ring(2.37,.36,.27,-.4,blue)
        ring(2.42,.18,.048,-.53,gold)
        ring(1.99,1.72,.045,-.57,blue)
    if i==1:
        ring(.59,.4,.38,0,gold)
        ring(.38,.16,.13,.39,silver)
        pts=[];faces=[]
        for j in range(23):
            for k in range(9):
                a=tau*j/23+k*.042
                radius=.53+k*.18
                start=len(pts)
                for dd,z in [(0,-.25),(.07,-.25),(.038,.25),(0,.25)]:
                    pts.append((radius*cos(a+dd),radius*sin(a+dd),z))
                if k:
                    for u in range(4):
                        v=(u+1)%4
                        faces.append((start-4+u,start+u,start+v,start-4+v))
                if k==8:faces.append(tuple(range(start,start+4)))
        mesh(pts,faces,silver,.012)
    if i==2:
        ring(2.38,.35,.1,.34,gold)
        ring(2.26,.13,.051,.45,blue)
        ring(2.44,.05,.13,.16,silver)
        for j in range(12):
            a=tau*j/12
            bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.063,depth=.065,location=(2.2*cos(a),2.2*sin(a),.51))
            o=bpy.context.object;o.parent=part;o.data.materials.append(silver)
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'public'/'impeller.glb'),use_active_scene=True,export_apply=True,export_format='GLB')
