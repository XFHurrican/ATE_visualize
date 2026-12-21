"""Run with blender -b --factory-startup --python-exit-code 1 -P build_ate.py"""
import bpy,bmesh,json,math
from mathutils import Matrix,Vector
from pathlib import Path
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.preferences.filepaths.file_preview_type="NONE"
materials=[]
def metal(name,hexcode,metallic=.68,rough=.34):
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple((c/255)**2.2 for c in bytes.fromhex(hexcode))+(1,)
    m.metallic=metallic
    m.roughness=rough
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Metallic'].default_value=metallic
    shader.inputs['Roughness'].default_value=rough
    materials.append(m)
    return len(materials)-1
al=metal('Satin aluminium','bcc2cd')
steel=metal('Machined steel','778296')
edge=metal('Polished edge','e0e6f0',.83,.24)
blue=metal('Enamel','204989',.36)
bk=metal('PBT','161b26',.12)
slate=metal('Titanium','364152')
pcb=metal('Soldermask','075541',.2)
gold=metal('ENIG','ffc35b',.7)
cu=metal('Masked copper','54a383',.42)
cream=metal('Ceramic','c89e72',.1)
white=metal('Silkscreen','d4e8df',0)
red=metal('Red','e24548',.16)
def pt(x,y,z):return Vector((x,-z,y))
def begin():
    global mesh
    mesh=bmesh.new()
def finish(name):
    data=bpy.data.meshes.new(name)
    mesh.normal_update()
    # Smooth turned metal and bevels, retaining sharp machined edges.
    for face in mesh.faces:face.smooth=True
    for edge_item in mesh.edges:
        edge_item.smooth=edge_item.calc_face_angle(math.pi)<.80
    mesh.to_mesh(data);mesh.free()
    for m in materials:data.materials.append(m)
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    return obj
def paint(verts,m):
    for v in verts:
        for face in v.link_faces:face.material_index=m
def box(m,x,y,z,w,h,d,r=0):
    verts=bmesh.ops.create_cube(mesh,size=1,matrix=Matrix.Translation(pt(x,y,z))@Matrix.Diagonal((w,d,h,1)))['verts']
    paint(verts,m)
    if r:
        edges=list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(mesh,geom=edges,offset=min(r,min(w,h,d)*.48),segments=3,affect='EDGES',material=m)
def link(m,a,b,r,n=12):
    a,b=pt(*a),pt(*b)
    mat=Matrix.Translation((a+b)/2)@(b-a).to_track_quat('Z','Y').to_matrix().to_4x4()
    paint(bmesh.ops.create_cone(mesh,cap_ends=True,segments=n,radius1=r,radius2=r,depth=(b-a).length,matrix=mat)['verts'],m)
def cyl(m,x,y,z,r,h,axis=1,n=16):
    a=[x,y,z];b=a.copy();a[axis]-=h/2;b[axis]+=h/2
    link(m,a,b,r,n)
def screw(x,y,z,r=.056):
    cyl(edge,x,y,z,r,.028)
    cyl(slate,x,y+.016,z,r*.49,.009,1,6)
def ball(x,y,z):
    paint(bmesh.ops.create_uvsphere(mesh,u_segments=16,v_segments=10,radius=.046,matrix=Matrix.Translation(pt(x,y,z)))['verts'],edge)
begin()
# Tower, spindle, telescopic manipulator and service bundle
box(steel,-8.46,2,-1,2.52,6.23,2.68,.14)
box(al,-8.46,2,-1,2.55,6.04,2.72,.09)
box(blue,-9.42,2,.38,.38,5.99,.12,.036)
for x in [-8.77,-7.8]:
    box(steel,x,2,.38,.965,5.89,.08)
    box(al,x,2,.42,.945,5.86,.06,.025)
    box(bk,x-.32,2,.49,.11,.61,.1,.042)
    for z in [-2,0]:
        cyl(slate,x,-1.17,z,.18,.17);cyl(edge,x,-1.24,z,.21,.06)
    for i in range(12):box(slate,x,-.64+i*.035,.456,.6,.014,.014)
for i in range(32):box(bk,-7.18,3+i*.045,-1,.02,.025,1.62)
for i in range(3):
    cyl([pcb,gold,red][i],-7.8,5.4+i*.17,-1,.12,.155)
    cyl(steel,-7.8,5.31+i*.17,-1,.124,.017)
cyl(edge,-7.8,5.2,-1,.056,.36)
# Center the cabinet, pivot and arm on the head side panel.
axis_y,axis_z=1.82,0
mesh.transform(Matrix.Translation(pt(0,0,axis_z+1)))
for x,r,w,m in [(-7.0125,1.1,.345,slate),(-6.765,.93,.15,steel),(-6.63,.82,.12,bk),(-6.43,.68,.28,edge),(-6.205,.52,.17,steel)]:
    cyl(m,x,axis_y,axis_z,r,w,0,48)
for i in range(16):
    a=i*math.pi/8
    cyl(edge,-6.67,axis_y+.87*math.sin(a),axis_z+.87*math.cos(a),.045,.08,0,8)
head_face=-(3.83+.36/2)
plate=.14
for start,end,m,h in [(-6.12,-5.61,al,.91),(-5.61,-4.83,steel,.74),(-4.83,head_face-plate,al,.99)]:
    x=(start+end)/2
    box(m,x,axis_y,axis_z,end-start,h,1.02,.055)
    for offset in [-.24,.24]:cyl(slate,x,axis_y+offset,axis_z+.515,.052,.026,2,6)
for j in range(5):
    z=axis_z+(j-2)*.105
    pts=[(-6.95,.9,z),(-6.86,.59,z),(-6.54,.42,z),(-5.7,.42,z),(head_face+.01,.93,z)]
    for a,b in zip(pts,pts[1:]):link(bk,a,b,.049)
# Access panels, latches, cable glands and lifting eyes.
for a in [-8.77,-7.8]:
    for u in [-.4,.4]:
        for h in [-.75,1.18,3.05,4.77]:
            cyl(steel,a+u,h,1.456,.031,.021,2,8)
    for h in [1.22,3.1]:
        box(slate,a,h,1.454,.92,.014,.008)
    for h in [-.43,3.68]:box(edge,a+.432,h,1.475,.038,.21,.045,.012)
for x in [-9.44,-7.51]:
    for z in [-1.02,1.02]:
        cyl(steel,x,5.14,z,.105,.082)
        pts=[(x+.088*math.cos(k*math.pi/10),5.252+.106*math.sin(k*math.pi/10),z) for k in range(21)]
        for a,b in zip(pts,pts[1:]):link(edge,a,b,.022,8)
box(slate,-8.52,5.137,0,.84,.066,1.64,.025)
for j in range(18):box(bk,-8.52,5.173,-.72+.083*j,.72,.01,.04)
finish('Tower')
begin()
box(steel,head_face-plate/2,axis_y,axis_z,plate,1.44,1.48,.05)
for dy in [-.59,.59]:
    for dz in [-.61,.61]:
        cyl(edge,head_face-plate-.025,axis_y+dy,axis_z+dz,.068,.05,0,6)
box(al,0,.12,0,8,.33,6,.138)
box(slate,0,1.78,-2.83,7.94,3.23,.3,.08)
box(al,0,3.44,0,8.03,.32,6.03,.11)
box(steel,0,3.606,0,7.72,.03,5.78,.014)
for side in [-1,1]:
    box(al,side*3.83,1.82,0,.36,3.43,5.98,.12)
    box(blue,side*3.84,1.82,2.45,.38,2.96,1,.08)
    box(bk,side*4.075,1.79,1.55,.13,1,.19,.06)
    for y in [1.33,2.25]:box(slate,side*4.039,y,1.55,.15,.12,.21,.025)
    for z in [-2.6,-1,.9,2.7]:
        for y in [.47,3.12]:cyl(steel,side*4.02,y,z,.052,.045,0,6)
    for j in range(26):box(slate,side*4.012,1+j*.064,-1.9,.014,.032,1.4)
    for i in range(13):screw((i-6)*.57,3.63,side*2.79)
    for z in [-2.28,2.28]:
        cyl(slate,side*3.43,3.67,z,.178,.118)
        cyl(edge,side*3.43,3.79,z,.104,.28)
    box(slate,side*3.16,3.715,0,.19,.18,4.38,.04)
for i in range(7):
    x=-3.39+i*.448
    box(pcb,x,1.75,-.15,.075,2.46,4.97)
    box(steel,x,1.77,2.4,.435,2.84,.32,.038)
    box(al,x,1.77,2.571,.412,2.76,.05)
    box(bk,x,1.8,2.73,.104,.99,.16,.04)
    for y in [.49,3.04]:cyl(slate,x,y,2.61,.052,.06,2,6)
    for y in [1.35,2.25]:box(slate,x,y,2.66,.14,.12,.18,.023)
    for y in [.69,2.58]:
        for j in range(-2,3):box(bk,x+j*.064,y,2.6,.037,.26,.016)
    for j in range(3):cyl([gold,pcb,slate][j],x+(j-1)*.089,1.02,2.61,.023,.025,2,8)
for j in range(14):
    for y in [.31,3.25]:box(steel,1.03+j*.19,y,0,.06,.07,5.45)
# Recessed guide frame, captive fasteners and side service hatch.
for y in [.255,3.298]:
    box(steel,0,y,2.96,7.45,.11,.115,.023)
    for j in range(13):
        x=-3.48+j*.58
        cyl(edge,x,y,3.023,.042,.021,2)
        cyl(slate,x,y,3.037,.021,.009,2,6)
for side in [-1,1]:
    box(slate,side*4.012,1.78,.18,.016,2.4,2.52,.006)
    box(al,side*4.029,1.78,.18,.028,2.36,2.47,.013)
    for z in [-.93,1.27]:
        for y in [.716,2.84]:
            cyl(edge,side*4.052,y,z,.05,.03,0)
            cyl(slate,side*4.07,y,z,.027,.01,0,6)
    for j in range(4):
        box(steel,side*4.05,.86+.045*j,.62,.012,.021,.61)
    box(slate,side*3.59,1.78,2.87,.09,2.89,.21,.023)
for j in range(7):
    x=-3.39+j*.448
    for y in [.488,3.04]:
        cyl(edge,x,y,2.651,.03,.025,2,6)
    box(slate,x,2.342,2.615,.294,.086,.029)
    for n in [-1,0,1]:box(edge,x+n*.074,2.343,2.633,.031,.042,.011)
finish('Head')
# Four isolated output stages. Pair terminals coincide with powerWire in model.ts.
begin()
box(pcb,.06,1.75,.1,.094,2.48,5.1,.024)
box(blue,.06,1.75,2.72,.38,2.78,.15,.034)
for y in [.47,3.03]:
    box(edge,.06,y,0,.21,.106,5.34,.025)
    cyl(slate,.06,y,2.81,.055,.06,2,6)
for i in range(4):
    y=.94+i*.54
    box(slate,.06,y,2.807,.29,.37,.046,.018)
    for j in range(i+1):
        box(white,-.035+j*.061,y,2.834,.031,.13,.009)
    for j in range(2):
        h=y+j*.15
        box(cu,.112,h,1.68,.016,.06,1.34)
        cyl(red if j==0 else bk,.221,h,1.1,.071,.214,0)
        cyl(edge,.333,h,1.1,.054,.048,0)
    for j in range(3):
        z=2.32-j*.316
        cyl(steel,.217,y+.079,z,.132,.216,0)
        cyl(edge,.332,y+.079,z,.116,.023,0)
        box(slate,.347,y+.079,z,.009,.018,.17)
    for j in range(4):
        z=.68-j*.79
        box(bk,.178,y+.07,z,.14,.36,.51,.032)
        for k in range(7):
            box(steel,.283,y+.07,z-.222+k*.074,.107,.32,.029)
        for k in range(4):
            box(cream,.135,y-.09+k*.102,z-.341,.06,.068,.092)
finish('DPS')
begin()
box(pcb,1.31,1.75,.1,.1,2.48,5.1,.025)
box(al,1.29,1.75,2.72,.34,2.78,.15,.034)
for y in [.47,3.03]:
    box(edge,1.3,y,0,.24,.106,5.34,.027)
    cyl(slate,1.3,y,2.81,.055,.06,2,6)
for i in range(10):
    for j in range(6):
        z=2.31-i*.49;y=.78+j*.39
        if (j in [2,3] and i in [1,2,3]) or (i in [4,5] and j in [1,2,3,4]):continue
        box(slate if (i+j)%5==0 else bk,1.4,y,z,.08,.215,.29,.012)
        for k in range(6):
            for s in [-1,1]:box(gold,1.38,y+s*.123,z-.116+k*.045,.04,.037,.016)
        if i in (0,6) and j in (1,4):
            box(al,1.451,y,z,.022,.205,.282,.006)
            for k in range(7):
                box(edge,1.489,y,z-.12+k*.04,.065,.194,.016,.004)
        for k in range(2+(i+j)%2):
            cy=y-.09+k*.08
            box(cream if k==0 else slate,1.38,cy,z+.206,.036,.042,.033)
            for side in (-1,1):
                box(edge,1.377,cy+side*.025,z+.206,.035,.01,.036)
for i in range(12):
    y=1.06+i*.116
    cyl(gold,1.49,y,.36,.055,.22,0)
    cyl(edge,1.59,y,.36,.046,.046,0)
    box(cu,1.366,y,1.25,.013,.017,1.77)
for j in range(3):
    z=-1.32-j*.477
    for k in range(6):
        y=.77+.389*k
        for q in range(3):
            box(edge,1.458,y-.056+q*.056,z,.01,.012,.15)
for y in [.59,2.9]:
    for j in range(46):
        z=2.47-.105*j
        cyl(gold,1.365,y,z,.019,.014,0,8)
        cyl(bk,1.374,y,z,.009,.01,0,8)
finish('PE')

# (local X, outward Z) routes from dedicated pogo contacts to socket lands.
paths={
 'A':[(-1.07,1.32),(-1.07,.02),(-.68,-.37),(-.34,-.37),(-.19,-.22)],
 'B':[(-.67,1.32),(-.67,.29),(-.38,0),(-.19,0)],
 'GND':[(-.19,1.32),(-.19,.22)],
 'Y':[(.19,1.32),(.19,.22)],
 'VCC':[(1.10,1.32),(1.10,.30),(.58,-.22),(.19,-.22)]}
sites=[]
for i,(x,z,s) in enumerate([(1.49,1.08,1),(-1.49,1.08,1),(-1.49,-1.08,-1),(1.49,-1.08,-1)]):
    nets={k:[[round(x+s*a,4),round(z+s*b,4)] for a,b in route] for k,route in paths.items()}
    sites.append(dict(x=x,z=z,s=s,nets=nets))
(root/'sites.json').write_text(json.dumps(sites,indent=2))
begin()
for site in sites:
    x,z,s=site['x'],site['z'],site['s']
    box(slate,x,3.691,z+s*1.32,2.81,.135,.42,.047)
    box(bk,x,3.761,z+s*1.32,2.57,.032,.31,.014)
    for a in [-1,1]:screw(x+a*1.34,3.765,z+s*1.32)
    for route in site['nets'].values():
        a,b=route[0]
        cyl(gold,a,3.574,b,.041,.532)
        cyl(edge,a,3.37,b,.059,.14)
        cyl(gold,a,3.78,b,.064,.046)
        for j in [-1,1]:cyl(gold,a+j*.141,3.808,b,.026,.064,1,10)
finish('Pogo')

# Replaceable fixtures share only the fixed pogo side of the interface.
# Half row spacing, pitch, socket half-width/depth, mold width/depth, mask.
fixtures={
    'YZP':(.19,.22,.54,.54,.654,.77,pcb),
    'DBV':(.422,.30,.61,.62,.53,.92,metal('DBV mask','10476b',.18)),
    'DCK':(.346,.245,.532,.51,.423,.716,metal('DCK mask','13615c',.2)),
    'DSF':(.162,.173,.398,.398,.423,.455,metal('DSF mask','492e67',.18)),
    'DRL':(.285,.196,.483,.446,.346,.583,metal('DRL mask','283447',.2)),
}
def export_selected(filename,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(root/filename),use_selection=True,
        export_format='GLB',export_yup=True,export_texcoords=False)

fixed=list(bpy.context.scene.objects)
variants={}
for kind,(dx,pitch,hx,hz,width,depth,mask) in fixtures.items():
    layout=[]
    for site in sites:
        x,z,s=site['x'],site['z'],site['s']
        nets={}
        for name,path in paths.items():
            u=dx if name in ('Y','VCC') else -dx
            v={'A':-pitch,'B':0,'GND':pitch,'Y':pitch,'VCC':-pitch}[name]
            points=path[:-1]+[(u,v)]
            if kind!='YZP':
                if name=='A':points=[path[0],(-1.07,-.08),(-.71,-.44),(-dx-.14,-.44),(u,v)]
                if name=='B':points=[path[0],(-.67,.18),(-.49,0),(u,v)]
                if name in ('Y','GND'):
                    a=path[0][0]
                    points=[path[0],(a,.62),(u,.62-abs(a-u)),(u,v)]
            nets[name]=[[round(x+s*a,4),round(z+s*b,4)] for a,b in points]
            assert nets[name][0]==site['nets'][name][0]
        layout.append(dict(x=x,z=z,s=s,nets=nets))
    variants[kind]=dict(sites=layout,hx=hx,hz=hz)
    begin()
    box(mask,0,3.94,0,6.12,.16,5.29,.069)
    for s in [-1,1]:
        box(gold,0,3.924,s*2.644,5.93,.008,.004)
        for x in [-2.9,0,2.9]:
            for z in [.12,1.91]:
                cyl(steel,x,4.03,z*s,.092,.036)
                screw(x,4.062,z*s,.065)
    for i,site in enumerate(layout):
        x,z,s=site['x'],site['z'],site['s']
        for name,route in site['nets'].items():
            a,b=route[0]
            for j in [-1,0,1]:
                cyl(gold,a+j*.141,3.85,b,.048 if j else .075,.02)
                if j:
                    cyl(cu,a+j*.141,3.94,b,.018,.18,1,8)
                    cyl(gold,a+j*.141,4.024,b,.027,.01,1,8)
            cyl(gold,a,3.938,b,.033,.188)
            cyl(slate,a,4.033,b,.014,.006)
            for (u,v),(w,t) in zip(route,route[1:]):
                if name in ['A','B','Y'] and (u,v)==tuple(route[0]):
                    link(cu,(u,4.019,v),(u,4.019,z+s*.998),.011,8)
                    v=z+s*.842
                link(cu,(u,4.019,v),(w,4.019,t),.018 if name in ['GND','VCC'] else .011,8)
            u,v=route[-1]
            if kind=='YZP':cyl(gold,u,4.03,v,.078,.02)
            else:box(gold,u,4.03,v,.113,.02,.099)
            if name in ['A','B','Y']:
                for j in [-1,1]:box(edge,a,4.052,z+s*(.92+j*.078),.104,.06,.05)
                box(bk,a,4.057,z+s*.92,.1,.061,.12)
                box(white,a,4.089,z+s*.92,.049,.002,.016)
        # Local bypass pair. Return lands have ground stitching vias.
        for j in range(2):
            cx=x+s*(.73+j*.214)
            cz=z-s*.22
            for k in [-1,1]:box(edge,cx,4.06,cz+s*k*.12,.13,.075,.071)
            box(cream,cx,4.059,cz,.124,.077,.18,.013)
            link(cu,(cx,4.021,cz+.12*s),(x+s*.7,4.021,z-s*.10),.023)
            cyl(gold,cx,4.023,cz-.198*s,.032,.014)
            link(cu,(cx,4.021,cz-.12*s),(cx,4.021,cz-.198*s),.021)
        for j in range(12):
            for side in [-1,1]:
                a=x+s*(j*.188-1.078);b=z+s*(.67 if side==1 else -.66)
                if side==1 and min(abs(j*.188-1.078-u) for u in [-1.07,-.67,-.19,.19,1.10])<.078:continue
                cyl(gold,a,4.024,b,.024,.01,1,8);cyl(bk,a,4.03,b,.012,.006,1,8)
        for j in range(i+1):box(white,x-.07*j,4.025,z-.81*s,.032,.009,.13)
        if kind=='DSF':box(gold,x+s*dx,4.03,z,.113,.02,.099)
    parts=[finish('LoadBoard')]
    begin()
    for site in layout:
        x,z,s=site['x'],site['z'],site['s']
        box(slate,x,4.117,z,2*hx,.138,2*hz,.04)
        for j in [-1,1]:
            box(bk,x+j*(hx-.05),4.24,z,.1,.216,2*hz,.018)
            box(bk,x,4.24,z+j*(hz-.05),2*hx-.2,.216,.1,.018)
            for k in [-1,1]:screw(x+j*(hx-.05),4.35,z+k*(hz-.05),.038)
        contacts=[route[-1] for route in site['nets'].values()]
        if kind=='DSF':contacts.append([x+s*dx,z])
        for a,b in contacts:
            cyl(gold,a,4.16,b,.032,.24)
            cyl(steel,a,4.2,b,.06,.042)
            if kind=='YZP':cyl(gold,a,4.251,b,.053,.052)
            else:box(gold,a,4.255,b,.087,.05,.073,.008)
        if kind in ('DBV','DRL','DCK'):
            for side in [-1,1]:
                box(steel,x+side*(hx-.05),4.363,z,.095,.04,hz,.015)
    parts.append(finish('Socket'))
    begin()
    for site in layout:
        x,z,s=site['x'],site['z'],site['s']
        if kind=='YZP':
            for route in site['nets'].values():ball(route[-1][0],4.326,route[-1][1])
            box(pcb,x,4.39,z,.66,.036,.778,.013)
            bottom,height=4.408,.148
        elif kind=='DSF':
            for side in [-1,1]:
                for j in [-1,0,1]:box(gold,x+side*dx,4.293,z+j*pitch,.092,.026,.078)
            bottom,height=4.306,.109
        else:
            bottom,height=4.337,.19 if kind=='DBV' else .145
            for route in site['nets'].values():
                a,b=route[-1];side=1 if a>x else -1
                bend=x+side*(dx-.054)
                box(edge,a,4.295,b,.112,.03,.081,.008)
                box(edge,bend,4.352,b,.031,.121,.081,.007)
                box(edge,(x+side*width/2+bend)/2,4.398,b,dx-.054-width/2+.022,.03,.081)
        top=bottom+height
        box(bk,x,bottom+height/2,z,width,height,depth,.03)
        cyl(edge,x-(width/2-.056)*s,top+.002,z-(depth/2-.057)*s,.025,.005)
        for j in range(5):box(steel,x+.042*j-.084,top+.002,z,.015,.003,.118 if j%2 else .08)
    parts.append(finish('DUT'))
    collection=bpy.data.collections.new('Kit '+kind)
    bpy.context.scene.collection.children.link(collection)
    for obj,part in zip(parts,['LoadBoard','Socket','DUT']):
        collection.objects.link(obj)
        bpy.context.scene.collection.objects.unlink(obj)
        obj.name=part if kind=='YZP' else part+'_'+kind
    if kind=='YZP':export_selected('ate.glb',fixed+parts)
    else:
        export_selected(kind+'.glb',parts)
        collection.hide_viewport=True
        collection.hide_render=True
(root/'fixtures.json').write_text(json.dumps(variants,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'ATE.blend'),compress=True)
