from pathlib import Path
import struct
icns=[]
for t,w,r in [('icp4',16,1),('ic11',16,2),('icp5',32,1),('ic12',32,2),('ic07',128,1),('ic13',128,2),('ic08',256,1),('ic14',256,2),('ic09',512,1),('ic10',512,2)]:
 name='icon_'+str(w)+'x'+str(w)+('@2x' if r==2 else '')+'.png'
 p=Path('MissMinutes.iconset',name).read_bytes()
 assert p[:4]==b'\x89PNG' and struct.unpack('>II',p[16:24])==(w*r,w*r)
 icns.append(t.encode()+struct.pack('>I',len(p)+8)+p)
data=b''.join(icns)
Path('icon.icns').write_bytes(b'icns'+struct.pack('>I',len(data)+8)+data)
