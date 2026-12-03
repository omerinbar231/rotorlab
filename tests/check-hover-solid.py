"""Repeat the plate-arm solid benchmark with Python 3 and a CalculiX executable.

    python tests/check-hover-solid.py /path/to/ccx

Units are N, mm and MPa. The two section loads are distributed equally over
their nodes. Sample axial stress away from the fixture and the load patches.
"""
import subprocess
import sys
import tempfile
from pathlib import Path

# Independent reference inputs from the default worksheet and its 450 mm X frame.
L = 185.7498472548798
w, h, modulus = 20, 5, 55_000
F = (1.350 / 4 - .063) * 9.80665
W = .012 * 9.80665
I = w * h**3 / 12
tip_estimate = (F * L**3 / 3 - W * (L/2)**2 * (3*L - L/2) / 6) / (modulus * I)

corners=[(0,0,0),(2,0,0),(2,2,0),(0,2,0),(0,0,2),(2,0,2),(2,2,2),(0,2,2)]
edges=[(0,1),(1,2),(2,3),(3,0),(4,5),(5,6),(6,7),(7,4),(0,4),(1,5),(2,6),(3,7)]
local=corners+[tuple((a+b)//2 for a,b in zip(corners[u],corners[v])) for u,v in edges]
def solve(root, executable, nx, ny, nz):
    nodes={};els=[];section=[]
    for i in range(nx):
        for j in range(ny):
            for k in range(nz):
                ids=[]
                for x,y,z in local:
                    coord=2*i+x,2*j+y,2*k+z
                    ids.append(nodes.setdefault(coord,len(nodes)+1))
                els.append(ids)
                if nx//4<=i<5*nx//16:section.append(len(els))
    rows=['*NODE']
    for (x,y,z),idx in nodes.items():
        rows.append(f'{idx},{L*x/(2*nx):.10f},{w*(y/(2*ny)-.5):.9f},{h*(z/(2*nz)-.5):.9f}')
    rows+=['*ELEMENT, TYPE=C3D20R, ELSET=SOLID']
    for idx,ids in enumerate(els,1):
        rows += [','.join(map(str,[idx]+ids[:15]))+',',','.join(map(str,ids[15:]))]
    rows+=['*ELSET, ELSET=SAMPLE']
    rows += [','.join(map(str,section[j:j+12])) for j in range(0,len(section),12)]
    for name,plane in [('ROOT',0),('TIP',2*nx)]:
        ids=[v for (x,y,z),v in nodes.items() if x==plane]
        rows+=['*NSET,NSET='+name]+[','.join(map(str,ids[j:j+12])) for j in range(0,len(ids),12)]
    rows+=['*MATERIAL,NAME=REF','*ELASTIC',f'{modulus},0.30','*SOLID SECTION, ELSET=SOLID,MATERIAL=REF',
           '*BOUNDARY','ROOT,1,3','*STEP','*STATIC','*CLOAD']
    for plane,load in [(2*nx,F),(nx,-W)]:
        ids=[v for (x,y,z),v in nodes.items() if x==plane]
        rows.extend(f'{idx},3,{load/len(ids):.12g}' for idx in ids)
    rows+=['*NODE PRINT,NSET=TIP','U','*NODE PRINT,NSET=ROOT,TOTALS=ONLY','RF','*EL PRINT,ELSET=SAMPLE','S','*END STEP']
    name=f'arm{nx}';(root/(name+'.inp')).write_text('\n'.join(rows)+'\n',encoding='ascii')
    run=subprocess.run([executable,'-i',name],cwd=root,capture_output=True,text=True)
    assert run.returncode==0,run.stdout[-2800:]+run.stderr
    txt=(root/(name+'.dat')).read_text()
    def values(title):
        block=txt.split(title,1)[1].split('\n\n',1)[1].strip().split('\n\n',1)[0]
        return [[float(v) for v in line.split()] for line in block.splitlines() if line.strip()]
    tip=values('displacements');disp=sum(row[-1] for row in tip)/len(tip)
    rxn=values('total force')[0][-1]; stresses=values('stresses')
    mean=sum(abs(row[2]) for row in stresses)/len(stresses)
    x=L*9/32;estimate=(F*(L-x)-W*max(0,L/2-x))*(h/4)/(w*h**3/12)
    print(nx,ny,nz,'tip mm',disp,'beam',tip_estimate,'section |Sxx| MPa',mean,'beam',estimate,'reaction N',rxn)
    assert abs(disp/tip_estimate-1)<.025 and abs(mean/estimate-1)<.025 and abs(rxn+F-W)<1e-5
if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Pass the path to the CalculiX executable.')
    with tempfile.TemporaryDirectory() as folder:
        for mesh in [(16, 4, 2), (32, 8, 4)]:
            solve(Path(folder), sys.argv[1], *mesh)
