import numpy as np, sys
from pathlib import Path
name=sys.argv[1]
folder=Path(name)
a=np.load(folder/'tris.npy')
# Refine long edges for smooth contact shadows without altering the faceted silhouette.
d={'study':.065,'tech':.074,'mocha':.083}[name]
def split(a):
    while True:
        pos=a[:,:9].reshape(-1,3,3)
        edges=np.roll(pos,-1,axis=1)-pos
        lengths=(edges**2).sum(axis=2)
        choose=lengths.argmax(axis=1)
        refine=(lengths.max(axis=1)>d**2)&(~np.isin(a[:,-2],[2,3,4,5,6,7,8,9,10,12,13,14,15]))
        yield a[~refine]
        if not refine.any():break
        part=a[refine]
        pts=part[:,:18].reshape(-1,2,3,3)
        start=choose[refine]
        edge=pts[np.arange(len(pts))[:,None],:,(start[:,None]+np.arange(3))%3,:].transpose(0,2,1,3)
        mid=(edge[:,:,0,:]+edge[:,:,1,:])*.5
        mid[:,1]/=np.maximum(1e-7,np.linalg.norm(mid[:,1],axis=1)[:,None])
        one=edge.copy();one[:,:,1,:]=mid
        edge[:,:,0,:]=mid
        a=np.c_[np.concatenate([one,edge]).reshape(-1,18),np.tile(part[:,18:],(2,1))]
parts=list(split(a))
arr=np.concatenate(parts).astype('f')
order=np.where(arr[:,-2]==6,3,np.where(arr[:,-2]==12,4,np.where(arr[:,-2]==9,5,0)))
arr=arr[np.argsort(order,kind='stable')]
print(name,'Refined',len(arr))
vis=~np.isin(arr[:,-2],[3,4,5,6,7,8,9,10,12,13,14,15])
np.c_[arr[:,:18],vis].astype('f').tofile(folder/'bakein')
np.save(folder/'final.npy',arr)

