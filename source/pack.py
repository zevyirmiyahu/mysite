import json,numpy as np,sys,gzip
from pathlib import Path
name=sys.argv[1]
folder=Path(name);dst=Path(__file__).resolve().parent.parent/'dist'/'models'
js=json.loads((folder/'view.json').read_text())
a=np.load(folder/'final.npy')
n=len(a)*3
bb=np.zeros((n,16),'u1')
bb[:,:6]=np.rint(a[:,:9].reshape(-1,3)*15000).astype('<i2').view('u1')
bb[:,6:9]=np.rint(a[:,9:18].reshape(-1,3)*127).astype('i1').view('u1')
bb[:,9:12]=np.repeat(a[:,18:21],3,axis=0)
bb[:,12:14]=np.fromfile(folder/'bakeout','u1').reshape(-1,2)
bb[:,14]=np.repeat(a[:,21],3,axis=0)
bb[:,15]=np.repeat(a[:,22]%16*16+a[:,23],3,axis=0)
js['opaque']=int((~np.isin(a[:,-2],[6,12,9])).sum()*3)
js['count']=int(n)
print('Vertex count',n)
# indexed mapping for GPU memory and transfer
flat=bb.view('V16').reshape(-1)
_,keys,indices=np.unique(flat,return_index=True,return_inverse=True)
js['verts']=int(len(keys));js['bytes']=2 if len(keys)<=65535 else 4
raw=(folder/'shadow').read_bytes()+bb[keys].tobytes()+indices.astype('<u'+str(js['bytes'])).tobytes()
assert len((folder/'shadow').read_bytes())==512**2
data=gzip.compress(raw,compresslevel=6,mtime=0)
print('Size',len(data),'of',len(raw))
(dst/(name+'.dat')).write_bytes(data)
(dst/(name+'.json')).write_text(json.dumps(js,separators=(',',':')))

