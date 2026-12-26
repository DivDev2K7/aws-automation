import bpy,sys,math,random
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
names,scale,samples,out=args[0].split(','),float(args[1]),int(args[2]),args[3]
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple(((x/12.92) if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES'
    p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
    for d in p.devices:d.use=d.type=='OPTIX'
    s.cycles.device='GPU';s.cycles.samples=samples;s.cycles.use_denoising=True
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True
    return s
def world(c,k=1):
    b=bpy.context.scene.world.node_tree.nodes['Background'];b.inputs[0].default_value=lin(c);b.inputs[1].default_value=k
def mat(c,rough=.6,emit=0,trans=0,sub=0,metal=0,bump=0):
    m=bpy.data.materials.new('m');m.use_nodes=True;n=m.node_tree;b=n.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(c);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit:b.inputs['Emission Color'].default_value=lin(c);b.inputs['Emission Strength'].default_value=emit
    if trans:b.inputs['Transmission Weight'].default_value=trans;b.inputs['IOR'].default_value=1.31
    if sub:b.inputs['Subsurface Weight'].default_value=sub;b.inputs['Subsurface Radius'].default_value=(.4,.3,.4)
    if bump:
        t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=60;t.inputs['Detail'].default_value=8
        u=n.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.02
        n.links.new(t.outputs[0],u.inputs['Height']);n.links.new(u.outputs[0],b.inputs['Normal'])
    return m
def cube(loc,size,m,bev=.02,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=size;bpy.ops.object.transform_apply(location=False,rotation=False)
    if bev:
        x=o.modifiers.new('b','BEVEL');x.width=bev;x.segments=3
    o.data.materials.append(m);return o
def ball(loc,r,m,seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=loc,segments=seg,ring_count=seg//2);o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.materials.append(m);return o
def cyl(loc,r,h,m,rot=(0,0,0),v=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=loc,rotation=rot,vertices=v);o=bpy.context.object
    x=o.modifiers.new('b','BEVEL');x.width=min(.02,h/4);x.segments=2;x.limit_method='ANGLE'
    bpy.ops.object.shade_smooth_by_angle(angle=.6);o.data.materials.append(m);return o
def cam(loc,look,lens,dof=None,f=2.8,shift=(0,0),ortho=None):
    d=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',d);bpy.context.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.shift_x,d.shift_y=shift;d.clip_end=500
    if ortho:d.type='ORTHO';d.ortho_scale=ortho
    if dof:d.dof.use_dof=True;d.dof.focus_distance=dof;d.dof.aperture_fstop=f
    bpy.context.scene.camera=o
def area(loc,look,size,power,c='#ffffff'):
    d=bpy.data.lights.new('a','AREA');d.size=size;d.energy=power;d.color=lin(c)[:3];o=bpy.data.objects.new('a',d);bpy.context.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def sun(rot,power,c='#ffffff',angle=.01):
    d=bpy.data.lights.new('s','SUN');d.energy=power;d.angle=angle;d.color=lin(c)[:3];o=bpy.data.objects.new('s',d);bpy.context.collection.objects.link(o);o.rotation_euler=[math.radians(x) for x in rot]
def cyc(c,y=6,rough=.8):
    m=mat(c,rough);v=[];f=[];n=24;R=4
    prof=[(-30,0),(y-R,0)]+[(y-R+R*math.sin(a*math.pi/2/n),R-R*math.cos(a*math.pi/2/n)) for a in range(1,n+1)]+[(y,60)]
    for a,b in prof:v+=[(-60,a,b),(60,a,b)]
    f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(prof)-1)]
    me=bpy.data.meshes.new('c');me.from_pydata(v,[],f);me.update()
    for p in me.polygons:p.use_smooth=True
    o=bpy.data.objects.new('c',me);bpy.context.collection.objects.link(o);me.materials.append(m)

def after_hours():
    # A hostel block that is also a server rack: every room dark except the ones still working.
    random.seed(11);world('#5a48b8',.5)
    wall=mat('#55479a',.85,bump=.25);dark=mat('#0c0a1c',.15);frame=mat('#241c45',.6)
    lit=mat('#ff8a1c',.5,emit=7);dim=mat('#ff9900',.5,emit=1.2);sill=mat('#4a3d7a',.8)
    cols,rows=7,14;cube((0,1.6,rows*.75),(cols*1.5+1,2,rows*1.5+6),wall,.05)
    on={(4,6):2,(1,3):1,(5,9):1,(2,10):1,(4,7):0}
    for i in range(cols):
        for j in range(rows):
            x=(i-(cols-1)/2)*1.5;z=j*1.5
            for sx in(-.56,.56):cube((x+sx,.42,z),(.1,.45,1.12),wall,.015)
            for sz in(-.56,.56):cube((x,.42,z+sz),(1.22,.45,.1),sill if sz<0 else wall,.015)
            s=on.get((i,j));m=lit if s==2 else dim if s==1 else dark
            cube((x,.58,z),(1.02,.04,1.02),m,0)
            cube((x,.53,z),(.045,.05,1.02),frame,0)
            cube((x,.53,z+.12),(1.02,.05,.045),frame,0)
            if s==2:
                area((x,.3,z),(x,-3,z-.6),.9,55,'#ff9a3c')
                k=mat('#120b14',.8);cube((x-.24,.5,z-.3),(.34,.02,.22),k,.01);ball((x+.2,.49,z-.12),.12,k);cube((x+.2,.49,z-.38),(.34,.05,.32),k,.08)
    sun((58,0,-42),3.4,'#a99bff',.02)
    cam((-3.6,-17,1.5),(-.1,.5,10.2),52)
def cloud():
    # A cloud on a plinth with nothing holding it up.
    world('#c9b5ff',.55);cyc('#b49af5',7)
    m=mat('#fbf7ff',.6,sub=.25);parts=[]
    for x,y,z,r in[(-1.75,0,0,.78),(-.85,.1,.42,1.0),(.25,0,.85,1.22),(1.25,.05,.35,.95),(2.05,.05,-.08,.66),(-.35,-.55,-.05,.82),(.75,-.6,0,.85),(-1.25,-.45,-.12,.66),(1.6,-.4,-.15,.6),(-2.35,.05,-.22,.48),(-.45,-.35,.95,.6)]:parts.append(ball((x,y,z+3.3),r,m,64))
    parts.append(cube((-.1,-.1,2.98),(3.9,1.0,.7),m,.3))
    for q in parts:q.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    for q in parts:
        bpy.context.view_layer.objects.active=q
        for x in list(q.modifiers):bpy.ops.object.modifier_apply(modifier=x.name)
    bpy.context.view_layer.objects.active=parts[0]
    for q in parts:q.select_set(True)
    bpy.ops.object.join();o=bpy.context.object;x=o.modifiers.new('r','REMESH');x.mode='VOXEL';x.voxel_size=.035;x.use_smooth_shade=True;x=o.modifiers.new('s','SMOOTH');x.iterations=9;x.factor=.6
    p=mat('#9d80ea',.7);cyl((0,0,.35),1.75,.7,p);cyl((0,0,.95),1.35,.5,p);ball((-2.5,-1.5,.26),.26,mat('#ff8a00',.35))
    area((-5,-4,9),(0,0,3),4,900,'#fff1e0');area((5,-2,3),(0,0,3),3,240,'#ff9a50');area((0,4.5,7),(0,0,3),4,260,'#ffffff')
    cam((0,-14,3.6),(0,0,2.75),58,14,5.6)
def stairs():
    # Monochrome orange steps, one paper plane leaving from the top.
    world('#ff9a3a',.3);o=mat('#f25c00',.85,bump=.12);o2=mat('#ff7300',.85,bump=.12)
    cube((0,30,0),(120,.5,120),mat('#ff8410',.95),0);cube((0,0,-.25),(120,80,.5),o,0)
    n=9
    for i in range(n):cube((-3.4+i*.72,0,(i+1)*.31),(.72,3.2,(i+1)*.62),o2,.012)
    cube((5.05,0,3.05),(3.2,3.2,6.1),o2,.012);cube((-5.6,3.4,3.4),(2.6,2.2,6.8),o,.012);cyl((-5.6,3.4,6.8),1.3,2.2,o,(math.pi/2,0,0))
    cube((6.2,3.2,5.2),(2.2,2.4,10.4),o,.012)
    w=mat('#fff7ea',.7);v=[(1.5,0,.12),(-1.1,.85,.2),(-1.1,.1,.12),(-1.0,0,-.42),(-1.1,-.1,.12),(-1.1,-.85,.2)];f=[(0,1,2),(0,2,3),(0,3,4),(0,4,5)]
    me=bpy.data.meshes.new('p');me.from_pydata(v,[],f);q=bpy.data.objects.new('p',me);bpy.context.collection.objects.link(q);me.materials.append(w);q.location=(2.6,-1.3,8.3);q.rotation_euler=(math.radians(28),math.radians(-24),math.radians(-12));q.scale=(1.05,)*3
    sun((50,8,-48),3.3,'#ffe9cf',.006)
    cam((-1.5,-26,8.2),(.6,0,5.6),58)
def sheet():
    # A sheet of paper going straight through the wall.
    world('#5fb8ae',.5);t=mat('#1f8f86',.85,bump=.12)
    cube((0,3,-.25),(60,60,.5),mat('#23988e',.8),0)
    cube((-13.3,0,5),(20,1.2,10),t,.01);cube((13.3,0,5),(20,1.2,10),t,.01);cube((0,0,1.1),(6.7,1.2,2.2),t,.01);cube((0,0,6.55),(6.7,1.2,7.9),t,.01)
    m=mat('#fdf8ee',.75);n=60;v=[];f=[]
    for i in range(n+1):
        u=i/n;y=-4.6+u*9;z=2.42+.55*math.sin(u*math.pi*1.7+3.35)*(1-min(1,abs(y)/9))*max(0,min(1,(abs(y)-.6)/1.6))
        v+=[(-2.3,y,z),(2.3,y,z)]
    f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)];me=bpy.data.meshes.new('s');me.from_pydata(v,[],f)
    for p in me.polygons:p.use_smooth=True
    q=bpy.data.objects.new('s',me);bpy.context.collection.objects.link(q);me.materials.append(m);x=q.modifiers.new('s','SOLIDIFY');x.thickness=.025
    area((0,7,5),(0,0,2.4),5,900,'#ffb060');sun((50,0,35),3.2,'#fff0da',.02)
    cube((7.6,-2.2,1.2),(2.4,2.4,2.4),mat('#ff8a00',.6),.03);cam((-5.2,-15,6),(.9,0,2.6),42)
def ice():
    # Cold start: something warm inside something frozen.
    world('#0d1a2c',.6);cyc('#1a3350',7,.35)
    g=mat('#e8f6ff',.06,trans=1);cube((0,0,1.5),(3,3,3),g,.12,(0,0,.5));cube((0,0,1.45),(1.15,1.15,1.15),mat('#ff6a00',.5,emit=2.2),.08,(.35,.4,.2))
    random.seed(3)
    for i in range(26):
        a=random.random()*6.28;r=2.6+random.random()*3;s=.08+random.random()**2*.4;cube((math.cos(a)*r,math.sin(a)*r*.8,s/2),(s,s*1.1,s*.9),g,.02,(random.random(),random.random(),a))
    area((-5,-2,7),(0,0,1.5),3,700,'#a9d4ff');area((4,4,5),(0,0,1.5),3,600,'#dcefff');cam((1.8,-11,4.3),(0,0,1.35),52,11.6,4)
def dots():
    # 100 x 100 balls. Each stands for 100 requests, so the field is exactly one million.
    world('#efe7da',.9);cube((0,0,-.05),(600,600,.1),mat('#efe6d6',.8),0);w=mat('#fffaf0',.45);k=mat('#1a1620',.4);o=mat('#ff8000',.35)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.36,segments=24,ring_count=12);b=bpy.context.object;bpy.ops.object.shade_smooth();me=b.data;me.materials.append(k);mo=me.copy();mo.materials.clear();mo.materials.append(o);b.location=(-49.5,-49.5,.36)
    for i in range(100):
        for j in range(100):
            if i or j:
                q=bpy.data.objects.new('b',mo if (i,j)==(52,19) else me);q.location=(i-49.5,j-49.5,.36);bpy.context.collection.objects.link(q)
    sun((48,0,40),3.4,'#fff1dc',.02);cam((-6,-66,24),(2,-22,0),50)
def chairs():
    # An interview set before anyone sits down.
    world('#a8452a',.35);cyc('#a8432a',6);a=mat('#ff8a00',.6);b=mat('#f3e9da',.6)
    for x,m,r in((-1.75,a,-.55),(1.75,b,.55)):
        root=bpy.data.objects.new('r',None);bpy.context.collection.objects.link(root)
        parts=[cube((0,0,.95),(1.3,1.25,.16),m,.06),cube((0,.6,1.75),(1.3,.14,1.45),m,.06,(-.12,0,0))]
        for lx in(-.55,.55):
            for ly in(-.5,.52):parts.append(cyl((lx,ly,.44),.045,.88,m,v=24))
        for p in parts:p.parent=root
        root.location=(x,0,0);root.rotation_euler=(0,0,-r if x>0 else -r)
        root.rotation_euler[2]=.75 if x<0 else -.75
    t=mat('#1d0f0c',.4);cyl((0,-.1,.8),.42,.05,t);cyl((0,-.1,.4),.04,.8,t,v=24);cyl((.08,-.15,.93),.09,.2,mat('#ffffff',.05,trans=1),v=48);cyl((-.17,-.02,.9),.08,.14,mat('#f3e9da',.4),v=48)
    d=bpy.data.lights.new('s','SPOT');d.energy=2600;d.spot_size=.85;d.spot_blend=.35;d.color=lin('#ffe2bd')[:3];d.shadow_soft_size=.25;q=bpy.data.objects.new('s',d);bpy.context.collection.objects.link(q);q.location=(-1.5,-5,9);q.rotation_euler=(Vector((0,.3,.6))-q.location).to_track_quat('-Z','Y').to_euler()
    cam((0,-12,2.8),(0,0,1.55),50,12,5.6)
def three():
    # The same small orange cube in three homes: a server rack, a shipping container and a cloud.
    world('#f3e4d2',.5);cyc('#ead9c4',7);d=mat('#2b2540',.45);o=mat('#ff7a00',.5);v=mat('#8a74d6',.6);w=mat('#fbf7ff',.6,sub=.25)
    cube((-3.7,0,.5),(2.5,2.1,1),mat('#d9c5ac',.8),.03);cube((0,0,.25),(3.0,2.1,.5),mat('#d9c5ac',.8),.03);cube((3.7,0,.8),(2.5,2.1,1.6),mat('#d9c5ac',.8),.03)
    for z in range(5):
        cube((-3.7,0,1.3+z*.52),(1.7,1.4,.44),d,.04)
        for k in range(3):cube((-4.3+k*.16,-.71,1.3+z*.52),(.07,.03,.07),mat('#ff9900',.5,emit=1.5) if k==0 else v,0)
    cube((-3.7,-.1,3.95),(.55,.55,.55),o,.04,(0,0,.4))
    cube((0,0,1.35),(2.7,1.4,1.7),v,.02)
    for k in range(13):cube((-1.2+k*.2,-.71,1.35),(.09,.07,1.45),v,.01)
    cube((.3,-.1,2.47),(.55,.55,.55),o,.04,(0,0,-.3))
    for x,z,r in[(-.8,0,.42),(-.3,.2,.55),(.3,.28,.62),(.85,.02,.45),(0,-.08,.5),(.5,-.1,.46)]:ball((3.7+x,0,2.75+z),r,w,64)
    cube((3.85,-.1,3.87),(.55,.55,.55),o,.04,(0,0,.2))
    area((-6,-5,9),(0,0,2),4,1100,'#fff1e0');area((6,-3,5),(0,0,2),3,260,'#cdbcff');cam((0,-15,4.4),(0,0,2.1),50,15,8)
S={'three':(three,1600,1000),'after-hours':(after_hours,1200,1600),'cloud':(cloud,1200,1600),'stairs':(stairs,1200,1600),'sheet':(sheet,1600,1200),'ice':(ice,1200,1500),'dots':(dots,1600,1000),'chairs':(chairs,1600,1200)}
for n in names:
    s=reset();fn,w,h=S[n];s.render.resolution_x=int(w*scale);s.render.resolution_y=int(h*scale);fn();s.render.filepath=f'{out}/{n}.png';bpy.ops.render.render(write_still=True);print('DONE',n,flush=True)
