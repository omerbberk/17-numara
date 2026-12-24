# blender -b --factory-startup -P blender/ipucu/sahne.py -- 5|6|kaset|iz|nazar|boncuk|fener|on17|yuz17|hurda|para|sikke10|sikke20|sikkeeski|levha|yol
# (5: kopuk telsiz, 6: ehliyet, iz: kardaki lastik izi, on17: arkadan gelen dolmuşun önü, yol: ayrımdaki boş levha)
import bpy, math, sys, random, os
klasor=os.path.dirname(os.path.abspath(__file__))
from mathutils import Vector
hangi=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; random.seed(17)
S.render.engine='CYCLES'; S.cycles.samples=140 if len(sys.argv[-1])==1 else 110; S.cycles.use_denoising=True; S.render.resolution_x=S.render.resolution_y=768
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
elif hangi=='6':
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
elif hangi=='kaset':
    zemin=mat('zemin',(.05,.052,.038),.3,.2,.65,6,.55); kutu('zemin',(0,0,-.05),(6,6,.1),zemin,.0)
    govde=mat('kgovde',(.10,.105,.085),.34,0,.45,16,.12); etiket=mat('etiket',(.60,.56,.38),.7,0,.42,7,.2); koyu=mat('koyu',(.012,.014,.012),.35,0,.3,20); serit=mat('serit',(.075,.035,.018),.18,.1,.3,30); murekkep=mat('murekkep',(.02,.025,.06),.6,0,.2,20,0); beyaz=mat('makara',(.55,.53,.42),.45,0,.3,20)
    bpy.ops.object.empty_add(location=(0,0,0)); kok=bpy.context.object; once=set(bpy.data.objects)
    kutu('g',(0,0,.075),(1.42,.90,.13),govde,.03); kutu('alt',(0,-.35,.148),(.98,.17,.03),govde,.012); kutu('e',(0,.10,.142),(1.26,.56,.012),etiket,.01); kutu('pencere',(0,.03,.147),(.70,.20,.014),koyu,.03)
    kutu('cizgi',(0,.235,.149),(1.16,.006,.004),murekkep,.0); kutu('kirmizi',(0,-.135,.149),(1.26,.035,.004),mat('kir',(.42,.05,.03),.6,0,.4,12,0),.0)
    for x in(-.23,.23):
        silindir((x,.03,.153),.082,.012,beyaz,(0,0,0)); silindir((x,.03,.160),.045,.012,koyu,(0,0,0))
        for k in range(6): a=k*math.tau/6; kutu('dis',(x+math.cos(a)*.047,.03+math.sin(a)*.047,.164),(.022,.011,.01),beyaz,.002,(0,0,a))
    silindir((-.115,.03,.152),.155,.006,serit,(0,0,0)); 
    for x,y in((-.65,.38),(.65,.38),(-.65,-.38),(.65,-.38),(0,-.36)): silindir((x,y,.144+(.02 if x==0 else 0)),.024,.012,mat('vida',(.4,.39,.3),.3,1,.5,20),(0,0,0))
    t=bpy.data.curves.new('y','FONT'); t.body='17'; t.font=bpy.data.fonts.load('/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf'); t.size=.17; t.extrude=.001; o=bpy.data.objects.new('y',t); S.collection.objects.link(o); o.location=(-.55,.255,.149); o.rotation_euler=(0,0,.03); t.materials.append(murekkep)
    for o in set(bpy.data.objects)-once: o.parent=kok
    kok.rotation_euler=(0,0,.24); kok.location=(-.03,.16,0)
    def bant(n,g=.017):
        c=bpy.data.curves.new('b','CURVE'); c.dimensions='3D'; c.extrude=g; c.bevel_depth=0; q=c.splines.new('NURBS'); q.points.add(len(n)-1); q.use_endpoint_u=True; q.order_u=4
        for a,b in zip(q.points,n): a.co=(*b,1); a.tilt=random.uniform(-.9,.9)
        o=bpy.data.objects.new('b',c); S.collection.objects.link(o); c.materials.append(serit)
    for k,(bx,by) in enumerate(((-.12,-.30),(.13,-.25))):
        n=[(bx,by,.10),(bx,by-.10,.05)]; x,y=bx,by-.18
        for i in range(64): f=i*.83+k*2; x=(-.30 if k==0 else .34)+math.cos(f)*(.13+.0035*i)+random.uniform(-.09,.09)+(i/64)*(-.22 if k==0 else .30); y=-.62+math.sin(f*1.13)*(.10+.002*i)+random.uniform(-.05,.05); n.append((x,y,.025+.0011*i+.03*random.random()))
        bant(n)
    for k in range(110):
        x,y=random.uniform(-1.4,1.4),random.uniform(-1.2,1.1); ic=abs(x)<.62 and -.2<y<.5; damla((x,y,.152 if ic else .002),random.uniform(.006,.02)*(.6 if ic else 1),su)
    lamba("SPOT",(-1.6,-1.5,1.9),(-.05,.0,0),300,SARI,.10,aci=.62); lamba('AREA',(1.6,1.8,1.4),(0,0,0),7,(.45,.8,.6),.8)
    kamera((.02,-1.62,1.95),(.0,-.10,0),50,(0,0,.1))
elif hangi in('nazar','boncuk'):
    zemin=mat('zemin',(.05,.052,.038),.3,.2,.65,6,.55); kutu('zemin',(0,0,-.05),(6,6,.1),zemin,.0)
    def cam(renk):
        m=bpy.data.materials.new('cam'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*renk,1); b.inputs['Roughness'].default_value=.12; b.inputs['Coat Weight'].default_value=.7; b.inputs['Coat Roughness'].default_value=.04; return m
    renkler=[(.62,cam((.008,.035,.17)),.10),(.40,cam((.62,.66,.58)),.125),(.255,cam((.05,.22,.36)),.142),(.125,cam((.006,.007,.010)),.158)]
    kirik=[(-.02,.70),(.05,.46),(-.05,.30),(.06,.13),(-.045,-.04),(.05,-.19),(-.035,-.36),(.03,-.50),(-.02,-.70)]
    def yari(r,m,h,sag,yer,don):
        n=[]; adim=70; ic=[p for p in kirik if math.hypot(*p)<r]
        def kes(a,b):
            for i in range(200):
                t=i/199; x,y=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t
                if math.hypot(x,y)<=r: return (x,y)
        i0=kirik.index(ic[0]); i1=kirik.index(ic[-1]); ust=kes(kirik[i0-1],kirik[i0]) if i0 else ic[0]; alt=kes(kirik[i1+1],kirik[i1]) if i1+1<len(kirik) else ic[-1]
        a0,a1=math.atan2(ust[1],ust[0]),math.atan2(alt[1],alt[0])
        if sag: a1=a1 if a1<a0 else a1-math.tau
        else: a1=a1 if a1>a0 else a1+math.tau
        yay=[(math.cos(a0+(a1-a0)*k/adim)*r,math.sin(a0+(a1-a0)*k/adim)*r) for k in range(adim+1)]; n=yay+[p for p in reversed(ic)]
        if sag: n=n[::-1]
        me=bpy.data.meshes.new('h'); me.from_pydata([(x,y,0) for x,y in n],[],[tuple(range(len(n)))]); o=bpy.data.objects.new('h',me); S.collection.objects.link(o); o.location=(*yer,.0); o.rotation_euler=(0,0,don); so=o.modifiers.new('s','SOLIDIFY'); so.thickness=h; so.offset=1; bv=o.modifiers.new('b','BEVEL'); bv.width=.014; bv.segments=3; o.data.materials.append(m)
    if hangi=='boncuk':
        for r,m,h in renkler: silindir((0,0,h/2),r,h,m,(0,0,0),.03,96)
    for r,m,h in renkler if hangi=='nazar' else (): yari(r,m,h,False,(-.10,.02),.10); yari(r,m,h,True,(-.035,.005),.015)
    for k in range(16 if hangi=='nazar' else 0): a=random.uniform(0,6.28); d=random.uniform(.1,.95); kutu('kirinti',(.02+math.cos(a)*d*.35,-.62-d*.28,.008),(random.uniform(.012,.05),random.uniform(.01,.035),.016),renkler[k%3][1],.002,(random.random(),random.random(),a))
    ip=mat('ip',(.30,.27,.17),.8,0,.5,30); tel([(-.13,.60,.10),(-.16,.78,.06),(-.05,.96,.02),(.22,1.0,.02),(.46,.84,.02),(.60,.98,.02),(.86,.92,.02)],.017,ip); silindir((-.13,.60,.10),.05,.05,mat('halka',(.42,.40,.27),.3,1,.5,18),(0,0,0))
    for k in range(6): u=Vector((.86,.92,.02)); tel([u,u+Vector((.05,random.uniform(-.03,.03),0)),u+Vector((.10+.04*random.random(),random.uniform(-.09,.06),0))],.004,ip)
    for k in range(120): x,y=random.uniform(-1.3,1.3),random.uniform(-1.1,1.1); ic=math.hypot(x,y)<.55; damla((x,y,.12 if ic and math.hypot(x,y)<.38 else .002),random.uniform(.006,.02)*(.6 if ic else 1),su)
    lamba("SPOT",(-1.5,-1.6,1.9),(-.02,.0,0),300,SARI,.10,aci=.60); lamba('AREA',(1.3,1.6,1.3),(0,0,0),10,(.45,.85,.75),.6)
    kamera((.02,-1.42,2.05),(.02,.03,0),50,(0,0,.1))
elif hangi=='fener':
    zemin=mat('zemin',(.05,.052,.038),.3,.2,.65,6,.55); kutu('zemin',(0,0,-.05),(6,6,.1),zemin,.0)
    krom=mat('fkrom',(.50,.48,.34),.26,1,.45,14); kauc=mat('kauc',(.02,.022,.018),.42,0,.4,30); d=(0,math.pi/2,0); z=.17
    bpy.ops.object.empty_add(location=(0,0,0)); kok=bpy.context.object; once=set(bpy.data.objects)
    silindir((-.18,0,z),.125,.95,krom,d); silindir((-.69,0,z),.135,.09,krom,d); silindir((-.20,0,z),.133,.46,kauc,d)
    for k in range(12): silindir((-.41+k*.038,0,z),.140,.013,kauc,d)
    bpy.ops.mesh.primitive_cone_add(radius1=.125,radius2=.225,depth=.20,location=(.39,0,z),rotation=d,vertices=48); bpy.context.object.data.materials.append(krom); bpy.ops.object.shade_smooth()
    silindir((.53,0,z),.235,.09,krom,d); silindir((.572,0,z),.20,.012,mat('mercek',(.9,.88,.6),.1,0,.05,9,0,((1,.93,.6),9)),d)
    kutu('dugme',(.10,-.0,z+.135),(.13,.05,.03),kauc,.01); lamba('SPOT',(.60,0,z),(2,0,.02),160,(1,.93,.62),.05,aci=1.3)
    for o in set(bpy.data.objects)-once: o.parent=kok
    kok.rotation_euler=(0,0,-.42); kok.location=(-.14,.10,0)
    for k in range(90): damla((random.uniform(-1.3,1.3),random.uniform(-1.1,1.1),.002),random.uniform(.006,.02),su)
    lamba("SPOT",(-1.3,-1.7,1.9),(-.1,.0,.1),260,SARI,.12,aci=.62); lamba('AREA',(1.2,1.7,1.3),(0,0,0),8,(.45,.85,.7),.6)
    kamera((.02,-1.60,1.75),(.02,-.02,.08),50,(0,0,.1))
elif hangi=='iz':
    from mathutils import noise as G
    kar=mat('kar',(.50,.56,.54),.62,0,.22,5,.35); b=kar.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value=.25; b.inputs['Subsurface Radius'].default_value=(.12,.16,.18)
    nx,ny=420,620; X=lambda i:-5.2+10.4*i/(nx-1); Y=lambda j:-1+20*(j/(ny-1))**1.5; vs=[]
    def orta(y): return .05+.0065*max(0,y-2)**2*(1 if y<11 else 1)
    for j in range(ny):
        y=Y(j)
        for i in range(nx):
            x=X(i); z=.10*G.noise((x*.45,y*.4,1))+.025*G.noise((x*2.3,y*2.0,5))+.010*G.noise((x*9,y*8,9)); 
            if y>12.2: z-=(y-12.2)**1.4*.55
            m=orta(y)
            for yan in(-.62,.62):
                u=abs(x-m-yan)
                if u<.17: z-=.085*(1-(u/.17)**6)+.012*(1 if (int(y*16)+int((x+9)*22))%2 else 0)
                elif u<.29: z+=.035*(1-abs(u-.22)/.07)
            z+=.07*math.exp(-((x-m)/.30)**2)*.25; vs.append((x,y,z))
    fs=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]; me=bpy.data.meshes.new('kar'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('kar',me); S.collection.objects.link(o); me.materials.append(kar); [setattr(p,'use_smooth',True) for p in me.polygons]
    pas=mat('pas',(.20,.17,.11),.5,.6,.6,6,.4); m=orta(12)
    for x in(-4.6,-3.3,-2.0,-.75,2.35,3.6,4.8): kutu('dikme',(x,12.0,.40),(.13,.13,1.0),pas,.02); kutu('karust',(x,12.0,.92),(.17,.17,.06),kar,.02)
    for z in(.42,.74):
        kutu('ray',(-2.75,12.0,z),(4.0,.05,.11),pas,.01); kutu('ray',(3.6,12.0,z),(2.5,.05,.11),pas,.01)
        kutu('egri',(-.42,12.35,z-.10),(.95,.05,.11),pas,.01,(.0,.24,.72)); kutu('egri',(2.05,12.42,z-.13),(.9,.05,.11),pas,.01,(0,-.2,-.85))
    for k in range(420):
        y=random.uniform(.6,12); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(.004,.011)*(1+y*.12),location=(random.uniform(-.45,.45)*(y+1.4),y,random.uniform(.2,.5*(y+1.2)))); bpy.context.object.data.materials.append(kar)
    lamba('SPOT',(-.65,-1.3,.95),(.5,9,.0),2600,SARI,.10,aci=.62); lamba('SPOT',(.75,-1.3,.95),(1.1,9,.0),2600,SARI,.10,aci=.62); lamba('AREA',(-3,16,6),(0,8,0),90,(.45,.75,.85),4)
    kamera((.05,-1.0,1.42),(.55,8.6,.12),34)
elif hangi in('on17','yuz17','hurda'):
    pasli=hangi=='hurda'; kok=None; once=set(bpy.data.objects)
    boya=mat('boya',(.50,.46,.30) if not pasli else (.25,.155,.075),.42,.1,.55 if not pasli else .90,3.2 if not pasli else 4.5,.22 if not pasli else .7); bant=mat('bant',(.26,.05,.025),.45,.1,.6,5,.25); krom=mat('krom',(.46,.45,.34),.28,1,.55 if not pasli else .85,12,.3); kauc=mat('kauc',(.012,.014,.011),.5,0,.4,20); ic=mat('ic',(.05,.058,.042),.8,0,.5,6); vinil=mat('vinil',(.10,.14,.065),.5,0,.5,8)
    fark=dict(on17=(9,9),yuz17=(26,26),hurda=(0,14))[hangi]
    def yuzey(n,m,kal=.03):
        me=bpy.data.meshes.new('y'); me.from_pydata([Vector(q) for q in n],[],[tuple(range(len(n)))]); o=bpy.data.objects.new('y',me); S.collection.objects.link(o); k=o.modifiers.new('s','SOLIDIFY'); k.thickness=kal; k.offset=0; b=o.modifiers.new('b','BEVEL'); b.width=min(.012,kal*.4); b.segments=2; o.data.materials.append(m); return o
    P=lambda u,v,d=0: Vector((u*(.95-.14*v),-.17+.46*v-d*.89,1.22+.90*v+d*.45))
    dik=lambda a,b,c,e,m,d=.0,kal=.05: yuzey([P(a,c,d),P(b,c,d),P(b,e,d),P(a,e,d)],m,kal)
    kutu('alt',(0,1.93,.80),(1.96,4.2,.90),boya,.17); kutu('etek',(0,1.95,.35),(1.74,4.0,.16),kauc,.03); kutu('bant',(0,1.93,1.10),(1.985,4.215,.13),bant,.05)
    for a,b,c,e in((-1,-.86,0,1),(.86,1,0,1),(-1,1,.90,1.02),(-1,1,-.02,.09)): dik(a,b,c,e,boya,0,.07)
    dik(-.022,.022,.05,.95,kauc,.02,.03)
    for a,b in((-.875,-.86),(.86,.875)): dik(a,b,.08,.91,kauc,.03,.03)
    for c,e in((.075,.10),(.89,.915)): dik(-.87,.87,c,e,kauc,.03,.03)
    for yan in(-1,1):
        kol=[(yan*.95,-.17,1.22),(yan*.95,3.95,1.22),(yan*.81,3.85,2.12),(yan*.81,.29,2.12)]; yuzey([(yan*.95,-.17,1.22),(yan*.95,3.95,1.22),(yan*.93,3.94,1.36),(yan*.93,-.10,1.36)],boya,.05); yuzey([(yan*.835,.22,1.98),(yan*.835,3.86,1.98),(yan*.81,3.85,2.12),(yan*.81,.29,2.12)],boya,.05)
        for y in(.92,1.9,2.9,3.9): yuzey([(yan*.94,y-.05,1.3),(yan*.94,y+.05,1.3),(yan*.82,y+.05,2.05),(yan*.82,y-.05,2.05)],boya,.05)
        kutu('kol',(yan*1.04,-.02,1.50),(.18,.025,.025),krom,.006); kutu('ayna',(yan*1.155,-.05,1.56),(.13,.05,.24),kauc,.03)
        guc=fark[0 if yan<0 else 1]; silindir((yan*.68,-.185,.82),.165,.06,krom,yuv=.02); silindir((yan*.68,-.215,.82),.128,.035,mat('far',(.9,.88,.62),.12,0,.1,30,.1,((1,.93,.62),guc) if guc else None),yuv=.012)
        kutu('sinyal',(yan*.86,-.17,.82),(.10,.05,.15),mat('sinyal',(.50,.16,.02),.3,0,.4,20),.02); silindir((yan*.80,.75,.33),.33,.22,kauc,(0,math.pi/2,0),.05)
        tel([P(yan*.20,.10,.05),P(yan*.34,.30,.07),P(yan*.50,.52,.06)],.011,kauc)
    yuzey([(-.81,.29,2.12),(.81,.29,2.12),(.81,3.85,2.12),(-.81,3.85,2.12)],boya,.07)
    kutu('izgara',(0,-.165,.83),(1.02,.05,.27),kauc,.02)
    for k in range(6): kutu('dilim',(0,-.20,.725+k*.042),(1.0,.03,.014),krom,.005)
    kutu('tampon',(0,-.27,.47),(1.92,.12,.15),krom,.05); kutu('tabela',(0,.36,2.24),(.86,.20,.27),kauc,.03)
    t=bpy.data.curves.new('n','FONT'); t.body='17'; t.font=bpy.data.fonts.load('/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf'); t.size=.29; t.align_x='CENTER'; t.align_y='CENTER'; t.extrude=.004; o=bpy.data.objects.new('n',t); S.collection.objects.link(o); o.location=(0,.252,2.225); o.rotation_euler=(math.pi/2,0,0); t.materials.append(mat('no',(.8,.42,.10),.4,0,.2,20,0,((1,.55,.12),1.2 if pasli else 5)))
    # The cabin is lit and nobody is at the wheel.
    kutu('taban',(0,2,1.12),(1.8,3.9,.04),ic,.0); kutu('son',(0,3.9,1.7),(1.8,.05,1.0),ic,.0); bpy.ops.mesh.primitive_torus_add(location=(.42,.30,1.40),rotation=(1.12,0,0),major_radius=.20,minor_radius=.017); bpy.context.object.data.materials.append(kauc); kutu('gobek',(.42,.31,1.40),(.36,.02,.035),kauc,.006,(-.45,0,0))
    kutu('sofor',(.42,.98,1.50),(.52,.13,.72),vinil,.05); kutu('sofor2',(.42,.78,1.22),(.52,.5,.14),vinil,.05); kutu('torpido',(0,.10,1.26),(1.7,.34,.10),kauc,.03)
    for r in range(3):
        for x in(-.62,-.12,.62): kutu('koltuk',(x,1.75+r*.75,1.46),(.42,.10,.52),vinil,.05)
    silindir((0,.20,1.90),.035,.012,krom); kutu('dikiz',(0,.19,1.97),(.30,.03,.085),kauc,.015)
    if not pasli: lamba('AREA',(0,1.5,2.05),(0,1.2,1),15 if hangi=='on17' else 26,(.80,1,.50),.5); lamba('POINT',(.42,.50,1.98),(0,0,0),3.5,(.85,1,.55),.05)
    bpy.ops.object.empty_add(location=(0,0,0)); kok=bpy.context.object
    for o in set(bpy.data.objects)-once-{kok}: o.parent=kok
    random.seed(8)
    if hangi=='on17':
        S.render.film_transparent=True; S.cycles.samples=90
        lamba('AREA',(-2.6,-4.2,3.4),(0,0,1.2),95,(.62,.86,.66),1.2); lamba('AREA',(2.8,-3.4,.4),(0,0,1),34,SARI,1); kamera((0,-9.5,1.45),(0,0,1.24),118)
    elif hangi=='yuz17':
        kok.rotation_euler=(0,0,.07); zemin=mat('zemin',(.03,.034,.027),.16,.2,.6,5,.5); kutu('zemin',(0,0,-.03),(30,30,.05),zemin,.0)
        for k in range(150): damla((random.uniform(-.95,.95),-.225,random.uniform(.5,1.15)),random.uniform(.004,.011),su)
        for yan in(-1,1): lamba('SPOT',(yan*.68,-.30,.82),(yan*.5,-3,.2),240,(1,.93,.62),.10,aci=1.2)
        lamba('AREA',(-1.7,-2.0,2.5),(0,0,1.3),52,(.62,.90,.60),.7); kamera((.16,-2.30,.66),(.04,0,1.36),31)
    else:
        from mathutils import noise as G
        kok.rotation_euler=(-.10,-.27,-.52); kok.location=(.15,.35,-.52); camur=mat('camur',(.085,.072,.042),.36,0,.55,2.2,.8); nx=ny=260; vs=[]
        for j in range(ny):
            for i in range(nx):
                x,y=-6+12*i/(nx-1),-4+13*j/(ny-1); vs.append((x,y,.22*G.noise((x*.55,y*.55,2))+.08*G.noise((x*1.9,y*1.9,6))+.025*G.noise((x*7,y*7,1))+.05*max(0,y-4)))
        fs=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]; me=bpy.data.meshes.new('c'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('c',me); S.collection.objects.link(o); me.materials.append(camur); [setattr(q,'use_smooth',True) for q in me.polygons]
        kutu('su',(0,-.8,-.075),(14,12,.04),mat('gol',(.008,.012,.009),.05,0,.2,3,.12),.0)
        saz=mat('saz',(.13,.13,.055),.7,0,.6,9)
        for k in range(170):
            x,y=random.choice((random.uniform(-3.4,-1.5),random.uniform(1.6,3.6))),random.uniform(-1.4,3.6); h=random.uniform(.35,1.15); e=random.uniform(-.35,.35); tel([(x,y,-.1),(x+e*.2,y,h*.6),(x+e,y+random.uniform(-.2,.2),h)],random.uniform(.004,.010),saz)
        tel([(-.95,-.05,1.35),(-.3,-.4,.95),(.4,-.42,.72),(1.0,-.2,.40)],.014,saz); tel([(-.7,.1,1.65),(-.2,-.30,1.15),(.1,-.45,.55)],.010,saz)
        lamba('SPOT',(-3.2,-4.0,3.6),(0,.4,.7),620,SARI,.25,aci=.62); lamba('SPOT',(.95,-.40,.30),(1.4,-3.6,-.1),190,(1,.92,.58),.08,aci=1.0); lamba('AREA',(3.4,3.5,3.2),(0,.5,.8),70,(.42,.78,.74),1.6); kamera((.35,-4.7,1.15),(.20,.2,.60),55)
elif hangi in('para','sikke10','sikke20','sikkeeski'):
    def cam2(ad,renk,rough,kir): return mat(ad,renk,rough,.92,kir,7,.35)
    gumus=cam2('gumus',(.62,.60,.50),.30,.35); altin=cam2('altin',(.66,.45,.17),.30,.35); kufl=mat('kuf',(.115,.17,.105),.62,.45,.85,5,.9); kara=mat('kara',(.075,.065,.045),.5,.7,.8,6,.7)
    def sikke(yer,don,r,m,m2,yazi=None,delik=False):
        bpy.ops.object.empty_add(location=(0,0,0)); kok=bpy.context.object; once=set(bpy.data.objects)
        silindir((0,0,0),r,.10*r,m,(0,0,0),.018*r,96); bpy.ops.mesh.primitive_torus_add(major_radius=r*.94,minor_radius=r*.045,location=(0,0,.05*r),major_segments=96); bpy.context.object.data.materials.append(m); bpy.ops.object.shade_smooth()
        if not delik: silindir((0,0,.012*r),r*.66,.10*r,m2,(0,0,0),.02*r,96)
        for k in range(28): a=k*math.tau/28; kutu('dis',(math.cos(a)*r*.80,math.sin(a)*r*.80,.055*r),(r*.075,r*.022,r*.02),m,.004*r,(0,0,a))
        if yazi:
            t=bpy.data.curves.new('y','FONT'); t.body=yazi; t.font=bpy.data.fonts.load('/System/Library/Fonts/Supplemental/Georgia Bold.ttf'); t.size=r*.98; t.extrude=.022*r; t.bevel_depth=.008*r; t.align_x='CENTER'; t.align_y='CENTER'; o=bpy.data.objects.new('y',t); S.collection.objects.link(o); o.location=(0,-.03*r,.066*r); t.materials.append(kara)
        if delik:
            silindir((0,0,.02*r),r*.215,.13*r,mat('bos',(.002,.003,.002),.9,0,.1,9,0),(0,0,0),.004,64); bpy.ops.mesh.primitive_torus_add(major_radius=r*.25,minor_radius=r*.045,location=(0,0,.05*r)); bpy.context.object.data.materials.append(m2); bpy.ops.object.shade_smooth()
            for k in range(8):
                a=k*math.tau/8+.2
                for q in(.42,.52,.62): kutu('basak',(math.cos(a)*r*q,math.sin(a)*r*q,.052*r),(r*.10,r*.045,r*.022),m2,.012*r,(0,0,a+.6))
            for k in range(26): a,q=random.uniform(0,6.28),random.uniform(.3,.95); bpy.ops.mesh.primitive_uv_sphere_add(radius=r*random.uniform(.02,.06),location=(math.cos(a)*r*q,math.sin(a)*r*q,.05*r),segments=14,ring_count=8); o=bpy.context.object; o.scale=(1.3,.9,.35); o.data.materials.append(kufl)
        for o in set(bpy.data.objects)-once: o.parent=kok
        kok.location=yer; kok.rotation_euler=don
    zemin=mat('zemin',(.045,.048,.036),.3,.2,.65,6,.55)
    if hangi=='para':
        kutu('zemin',(0,0,-.05),(6,6,.1),zemin,.0); yer=[]
        for k in range(17):
            for _ in range(400):
                x,y=random.gauss(-.02,.42),random.gauss(-.05,.34)
                if all(math.hypot(x-a,y-b)>.31 for a,b in yer) or k>11: break
            yer.append((x,y)); ust=.02 if k<=11 else .065; sikke((x,y,ust),(random.uniform(-.05,.05) if k<=11 else random.uniform(-.2,.2),random.uniform(-.05,.05) if k<=11 else random.uniform(-.2,.2),random.uniform(0,6.28)),random.choice((.15,.17,.19)),random.choice((kufl,kara,kara)),random.choice((kara,kufl)),None,True)
        for k in range(150): damla((random.uniform(-1.3,1.3),random.uniform(-1.1,1.1),.002),random.uniform(.006,.024),su)
        lamba("SPOT",(-1.5,-1.6,1.9),(-.02,.0,0),300,SARI,.10,aci=.60); lamba('AREA',(1.3,1.6,1.3),(0,0,0),12,(.45,.85,.75),.6); kamera((.02,-1.35,1.75),(.0,-.03,0),50,(0,0,.05))
    else:
        S.render.resolution_x=S.render.resolution_y=384; S.cycles.samples=70; S.render.film_transparent=True; eski=hangi=='sikkeeski'
        sikke((0,0,0),(0,0,.14 if not eski else -.3),1,kufl if eski else (gumus if hangi=='sikke10' else altin),kara if eski else (altin if hangi=='sikke10' else gumus),None if eski else hangi[5:],eski)
        if eski: [damla((math.cos(a)*q,math.sin(a)*q,.06),random.uniform(.03,.07),su) for a,q in [(random.uniform(0,6.28),random.uniform(.35,.9)) for _ in range(12)]]
        lamba('AREA',(-2.2,-2.0,2.4),(0,0,0),150 if not eski else 210,SARI,.7); lamba('AREA',(2.2,1.6,1.6),(0,0,0),60,(.55,.85,.75),1); kamera((0,-.55,4.6),(0,.0,0),75)
elif hangi in('levha','yol'):
    pas=mat('pas',(.21,.15,.09),.55,.6,.65,7,.5); yuz=mat('yuz',(.50,.52,.40),.42,.15,.42 if hangi=='yol' else .62,3.5,.22); koyu=mat('koyu',(.022,.028,.020),.5,0,.3,12); arka=mat('arkap',(.12,.12,.09),.5,.6,.5,8)
    def plaka(yer,don,yon,boy=1.62,en=.40):
        n=[(-boy/2,-en/2),(boy/2-.20,-en/2),(boy/2,0),(boy/2-.20,en/2),(-boy/2,en/2)]; n=[(x*yon,z) for x,z in n]; n=n if yon>0 else n[::-1]
        def yap(q,y,m,kal):
            me=bpy.data.meshes.new('p'); me.from_pydata([(x*q[0],y,z*q[1]) for x,z in n],[],[tuple(range(5))]); o=bpy.data.objects.new('p',me); S.collection.objects.link(o); k=o.modifiers.new('s','SOLIDIFY'); k.thickness=kal; k.offset=0; b=o.modifiers.new('b','BEVEL'); b.width=.008; b.segments=2; o.data.materials.append(m); o.parent=kk; return o
        bpy.ops.object.empty_add(location=yer,rotation=don); kk=bpy.context.object; yap((1,1),0,arka,.03); yap((.985,.94),-.014,koyu,.02); yap((.965,.86),-.026,yuz,.014)
        for x in(-.1,.1): silindir((0,0,0),.018,.02,pas); o=bpy.context.object; o.parent=kk; o.location=(x,-.036,en*.30)
        return kk
    if hangi=='yol':
        S.render.film_transparent=True; S.cycles.samples=90; silindir((0,.06,-.2),.045,3.6,pas,(0,0,0)); plaka((-.42,0,1.06),(0,.02,0),-1); plaka((.42,0,.56),(0,-.03,0),1); lamba('SPOT',(-.7,-6,-.2),(0,0,.8),1500,SARI,.3,aci=.7); lamba('AREA',(2,-2,3),(0,0,1),25,(.5,.8,.7),1); kamera((0,-8.2,.42),(0,0,.42),88)
    else:
        from mathutils import noise as G
        camur=mat('camur',(.075,.070,.045),.34,0,.55,2.4,.8); nx=ny=220; vs=[(-3+6*i/(nx-1),-2.4+7*j/(ny-1),0) for j in range(ny) for i in range(nx)]; vs=[(x,y,.12*G.noise((x*.9,y*.9,3))+.04*G.noise((x*3,y*3,4))+.012*G.noise((x*11,y*11,7))) for x,y,_ in vs]
        fs=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]; me=bpy.data.meshes.new('c'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('c',me); S.collection.objects.link(o); me.materials.append(camur); [setattr(q,'use_smooth',True) for q in me.polygons]; kutu('su',(0,0,-.035),(8,8,.02),mat('gol',(.008,.012,.009),.05,0,.2,3,.12),.0)
        silindir((.10,.12,.72),.045,1.9,pas,(.10,.20,0)); kk=plaka((.24,-.02,1.12),(-.10,.20,.06),-1,1.5,.52)
        # A bridge without words: two piers, the deck and a gap in the middle.
        for x,z,w,h,d in((-.24,.055,.34,.055,0),(.31,.055,.34,.055,0),(-.33,-.08,.06,.22,0),(.40,-.08,.06,.22,0),(-.035,-.005,.13,.05,.75),(.105,-.005,.13,.05,-.75)): o=kutu('sim',(0,0,0),(w,.012,h),koyu,.004); o.parent=kk; o.location=(x,-.040,z+.02); o.rotation_euler=(0,d,0)
        for k in range(70): x,y=random.uniform(-1.8,1.8),random.uniform(-.8,2.4); h=random.uniform(.15,.5); e=random.uniform(-.2,.2); tel([(x,y,-.05),(x+e*.3,y,h*.6),(x+e,y,h)],random.uniform(.003,.007),mat('saz',(.13,.13,.055),.7,0,.6,9) if k==0 else bpy.data.materials['saz'])
        for k in range(2): kutu('mil',(-.75+k*.10,-.35-k*.12,.03),(.05,.24,.05),pas,.01,(.1,0,.5+k))
        lamba('SPOT',(-1.7,-3.2,.55),(.2,0,.85),420,SARI,.12,aci=.75); lamba('AREA',(2.2,2.4,2.4),(0,0,.5),38,(.42,.78,.74),1.2); kamera((-.12,-3.35,.72),(.12,0,.72),50)
S.render.filepath=f'{klasor}/ham{hangi}.png'; bpy.ops.render.render(write_still=True)
