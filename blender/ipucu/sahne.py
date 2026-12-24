# blender -b --factory-startup -P blender/ipucu/sahne.py -- 5|6  (5: kopuk telsiz, 6: ehliyet)
import bpy, math, sys, random, os
klasor=os.path.dirname(os.path.abspath(__file__))
from mathutils import Vector
hangi=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; random.seed(17)
S.render.engine='CYCLES'; S.cycles.samples=140; S.cycles.use_denoising=True; S.render.resolution_x=S.render.resolution_y=768
try:
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(d,'use',True) for d in p.devices]; S.cycles.device='GPU'
except Exception as e: print('cpu',e)
S.view_settings.view_transform='AgX'; w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.012,.02,.014,1); w.node_tree.nodes['Background'].inputs[1].default_value=.35
def mat(ad,renk,rough=.6,metal=0,kir=.5,olcek=9,cukur=.25,isik=None):
    m=bpy.data.materials.new(ad); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    b.inputs['Metallic'].default_value=metal
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=olcek; t.inputs['Detail'].default_value=9; t.inputs['Roughness'].default_value=.68; c=n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'],t.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.36; r.color_ramp.elements[1].position=.66; k=[x*(1-kir) for x in renk]; r.color_ramp.elements[0].color=(*k,1); r.color_ramp.elements[1].color=(*renk,1); l.new(t.outputs['Fac'],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
    q=n.new('ShaderNodeMapRange'); q.inputs['To Min'].default_value=max(.05,rough-.28); q.inputs['To Max'].default_value=min(1,rough+.2); l.new(t.outputs['Fac'],q.inputs[0]); l.new(q.outputs[0],b.inputs['Roughness'])
    u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=cukur; u.inputs['Distance'].default_value=.02; l.new(t.outputs['Fac'],u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal'])
    if isik: b.inputs['Emission Color'].default_value=(*isik[0],1); b.inputs['Emission Strength'].default_value=isik[1]
    return m
def kutu(ad,yer,boy,m,yuv=.01,don=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=yer,rotation=don); o=bpy.context.object; o.name=ad; o.scale=boy; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    v=o.modifiers.new('b','BEVEL'); v.width=yuv; v.segments=4; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def silindir(yer,r,h,m,don=(math.pi/2,0,0),yuv=.004,k=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=yer,rotation=don,vertices=k); o=bpy.context.object; v=o.modifiers.new('b','BEVEL'); v.width=yuv; v.segments=3; o.data.materials.append(m); bpy.ops.object.shade_auto_smooth() if hasattr(bpy.ops.object,'shade_auto_smooth') else bpy.ops.object.shade_smooth(); return o
def tel(nokta,r,m):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4; s=c.splines.new('NURBS'); s.points.add(len(nokta)-1); s.use_endpoint_u=True; s.order_u=4
    for a,b in zip(s.points,nokta): a.co=(*b,1)
    o=bpy.data.objects.new('t',c); S.collection.objects.link(o); c.materials.append(m); return o
def lamba(tip,yer,hedef,guc,renk,boy=.2,**k):
    d=bpy.data.lights.new('l',tip); d.energy=guc; d.color=renk
    if tip=='SPOT': d.spot_size=k.get('aci',.7); d.spot_blend=1; d.shadow_soft_size=boy
    elif tip=='AREA': d.size=boy
    else: d.shadow_soft_size=boy
    o=bpy.data.objects.new('l',d); S.collection.objects.link(o); o.location=yer; o.rotation_euler=(Vector(hedef)-Vector(yer)).to_track_quat('-Z','Y').to_euler(); return o
def kamera(yer,hedef,mm,odak=None):
    d=bpy.data.cameras.new('k'); d.lens=mm; o=bpy.data.objects.new('k',d); S.collection.objects.link(o); o.location=yer; o.rotation_euler=(Vector(hedef)-Vector(yer)).to_track_quat('-Z','Y').to_euler(); S.camera=o
    if odak: d.dof.use_dof=True; d.dof.focus_distance=(Vector(yer)-Vector(odak)).length; d.dof.aperture_fstop=5
def damla(yer,r,m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=yer,segments=20,ring_count=12); o=bpy.context.object; o.scale=(1,random.uniform(.8,1.3),.42); o.data.materials.append(m); bpy.ops.object.shade_smooth()
su=bpy.data.materials.new('su'); su.use_nodes=True; b=su.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.03; b.inputs['IOR'].default_value=1.33
SARI=(.95,1,.52)
if hangi=='5':
    govde=mat('govde',(.055,.062,.045),.42,.55,.6,14); on=mat('on',(.03,.034,.026),.5,.2,.5,20); torpido=mat('torpido',(.10,.095,.05),.62,0,.72,5,.5); kauc=mat('kauc',(.016,.018,.014),.42,0,.4,30); krom=mat('krom',(.42,.40,.27),.32,1,.55,18); bakir=mat('bakir',(.75,.32,.10),.3,1,.3,30)
    kutu('ust',(0,.12,.36),(2.6,.62,.30),torpido,.06); kutu('arka',(0,.62,-.4),(3,.1,2.4),torpido,.02); kutu('raf',(0,.2,.175),(1.36,.5,.03),krom,.006)
    for x in(-.60,.60): kutu('kulak',(x,.03,.07),(.035,.32,.26),krom,.006); silindir((x*1.045,-.03,.03),.034,.03,krom,(0,math.pi/2,0))
    kutu('radyo',(0,.06,.01),(1.12,.44,.27),govde,.018); kutu('on',(0,-.168,.01),(1.08,.02,.235),on,.008)
    for k in range(9): kutu('izgara',(-.385,-.182,-.068+k*.0195),(.24,.012,.007),govde,.002)
    kutu('cerceve',(.0,-.183,.045),(.36,.016,.105),krom,.006); kutu('cam',(0,-.190,.045),(.33,.012,.08),mat('kadran',(.25,.28,.09),.3,0,.35,40,.05,((.66,.72,.13),.42)),.004); kutu('ibre',(.055,-.198,.045),(.006,.004,.07),mat('ibre',(.5,.04,.02),.4,0,.2,9,0,((1,.10,.03),2.2)),.001)
    for k in range(11): kutu('cizgi',(-.14+k*.028,-.1975,.066),(.003,.003,.016 if k%5 else .028),on,.0005)
    for x,r in((.29,.052),(.43,.052)): silindir((x,-.21,.035),r,.075,kauc,yuv=.01); kutu('isaret',(x+.012,-.25,.035+r*.62),(.006,.006,.03),krom,.001,(0,.35,0))
    silindir((.36,-.186,-.068),.013,.02,mat('led',(.6,.03,.02),.3,0,.1,9,0,((1,.05,.02),30))); lamba('POINT',(.36,-.24,-.068),(0,0,0),.10,(1,.10,.04),.01)
    for x in(-.17,-.06,.05): silindir((x,-.186,-.066),.017,.026,krom)
    silindir((-.235,-.196,-.068),.03,.05,krom)
    # Coiled cord: leaves the socket, hangs down and ends torn.
    p=[]; n=1500; eks=[Vector((-.235,-.24,-.07)),Vector((-.255,-.34,-.12)),Vector((-.30,-.36,-.32)),Vector((-.235,-.35,-.58)),Vector((-.10,-.37,-.74)),Vector((.055,-.39,-.70))]
    def cat(t):
        t*=len(eks)-1; i=min(int(t),len(eks)-2); f=t-i; a,b,c,d=eks[max(0,i-1)],eks[i],eks[i+1],eks[min(len(eks)-1,i+2)]; return .5*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3)
    for k in range(n):
        t=k/(n-1); m0=cat(t); tg=(cat(min(1,t+.004))-cat(max(0,t-.004))).normalized(); yan=tg.cross(Vector((0,1,0))).normalized(); on2=tg.cross(yan); zar=min(1,t*14)*min(1,(1-t)*9); a=t*math.tau*44; p.append(m0+(yan*math.cos(a)+on2*math.sin(a))*.036*zar)
    tel(p,.0095,kauc); uc=eks[-1]; yon=(cat(1)-cat(.985)).normalized()
    for k in range(9):
        a=k*math.tau/9; dal=Vector((math.cos(a)*.03,math.sin(a)*.03,math.sin(a*2+1)*.03)); tel([uc-yon*.02,uc+yon*.028+dal*.3,uc+yon*(.055+.02*random.random())+dal*(1+random.random())],.0024,bakir)
    # The handset hangs on its hook with a short torn stub of its own.
    M=Vector((.30,-.30,-.38)); kutu('kanca',(.30,-.2,-.155),(.05,.12,.02),krom,.004); kutu('kanca2',(.30,-.255,-.19),(.03,.012,.09),krom,.003)
    a=kutu('ahize',M,(.21,.10,.31),kauc,.045,(0.06,.09,.05)); 
    for k in range(6): kutu('delik',M+Vector((.004+.0*k,-.054,.085-k*.021)),(.115,.008,.008),govde,.002,(0.06,.09,.05))
    kutu('mandal',M+Vector((-.112,-.004,.02)),(.022,.05,.12),govde,.006,(.06,.09,.05)); s0=M+Vector((.012,0,-.155)); tel([s0,s0+Vector((.004,-.01,-.06)),s0+Vector((-.012,-.02,-.10)),s0+Vector((.006,-.03,-.13))],.0095,kauc)
    for k in range(7): a=k*math.tau/7; u=s0+Vector((.006,-.03,-.13)); tel([u,u+Vector((math.cos(a)*.012,math.sin(a)*.012,-.025)),u+Vector((math.cos(a)*.032,math.sin(a)*.03,-.045-.02*random.random()))],.0022,bakir)
    for k in range(60): damla((random.uniform(-.55,.55),-.185-.0,random.uniform(-.1,.12)),random.uniform(.003,.007),su)
    lamba('AREA',(-1.1,-1.5,1.0),(0,0,-.15),34,SARI,.35); lamba('SPOT',(1.3,-1.3,.5),(.2,0,-.3),26,(.62,.9,.62),.3,aci=.9); lamba('POINT',(0,-.36,.045),(0,0,0),.35,(.75,.95,.3),.08)
    kamera((-.10,-2.35,-.10),(-.0,0,-.26),58,(0,-.25,-.1))
else:
    zemin=mat('zemin',(.045,.048,.034),.34,.25,.65,6,.55); kutu('zemin',(0,0,-.06),(6,6,.1),zemin,.0)
    bpy.ops.mesh.primitive_grid_add(size=1,x_subdivisions=90,y_subdivisions=60,location=(0,0,.012)); o=bpy.context.object; o.scale=(1.5,.98,1); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.rotation_euler=(0,0,.16)
    for v in o.data.vertices:
        x,y=v.co.x/.75,v.co.y/.49; v.co.z+=.012*math.sin(x*2.1+.5)*math.cos(y*1.4)+.12*max(0,(x+y)/2-.60)**1.6+.05*max(0,(-x+y)/2-.72)**1.4+.004*math.sin(x*13+y*6)
    m=bpy.data.materials.new('kart'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; i=n.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(klasor+'/kart.webp'); l.new(i.outputs['Color'],b.inputs['Base Color']); l.new(i.outputs['Alpha'],b.inputs['Alpha'])
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=7; t.inputs['Detail'].default_value=8; q=n.new('ShaderNodeMapRange'); q.inputs['To Min'].default_value=.12; q.inputs['To Max'].default_value=.85; l.new(t.outputs['Fac'],q.inputs[0]); l.new(q.outputs[0],b.inputs['Roughness']); u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=.35; u.inputs['Distance'].default_value=.02; l.new(t.outputs['Fac'],u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal']); o.data.materials.append(m); bpy.ops.object.shade_smooth()
    for k in range(120):
        x,y=random.uniform(-1.3,1.3),random.uniform(-1.1,1.1); ust=abs(x)<.7 and abs(y)<.42; damla((x,y,.03 if ust else -.008),random.uniform(.006,.022)*(.7 if ust else 1),su)
    krom=mat('krom',(.42,.40,.27),.3,1,.5,18); bpy.ops.mesh.primitive_torus_add(location=(.62,-.66,.0),major_radius=.085,minor_radius=.009); bpy.context.object.data.materials.append(krom)
    kutu('anahtar',(.49,-.83,.0),(.036,.24,.012),krom,.004,(0,0,-.55)); silindir((.565,-.71,.0),.055,.012,krom,(0,0,0)); 
    for k in range(3): kutu('dis',(.445-k*.018,-.89+k*.028+.0,.0),(.05,.014,.012),krom,.002,(0,0,-.55))
    lamba("SPOT",(-1.5,-1.7,1.9),(-.12,.0,0),300,SARI,.10,aci=.56); lamba('AREA',(1.6,1.8,1.4),(0,0,0),7,(.45,.8,.6),.8)
    kamera((.02,-1.42,1.70),(.04,-.07,0),50,(-.35,0,.02))
S.render.filepath=f'{klasor}/ham{hangi}.png'; bpy.ops.render.render(write_still=True)
