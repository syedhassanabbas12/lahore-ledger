import cv2,numpy as np,json
T='/tmp/claude-tool-results/56d54536-f506-5aa4-b613-22cc1be59fa2/mcp-remote-browser-blob-'
S=0.2731; O=(567,368); out=[]
A=cv2.imread(T+'1798490754120-sz5yrj-5a226ecb.jpg');B=cv2.imread(T+'1798490754121-deklcp-7c2cfc9a.jpg')
print(A.shape)
for im,(dx,dy) in((A,(0,0)),(B,(52,629.4))):
    a=im.astype(int);d=np.minimum(np.abs(a-np.array([201,208,217])).max(2),np.abs(a-np.array([170,181,196])).max(2))
    m=(d<8).astype('uint8');m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),'uint8'))
    # text holes: fill contours
    cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    for c in cs:
        if cv2.contourArea(c)<700: continue
        x,y,w,h=cv2.boundingRect(c)
        if x<2 or y<2 or x+w>im.shape[1]-2 or y+h>im.shape[0]-2: continue
        h2=cv2.convexHull(c); p=c if cv2.contourArea(c)/cv2.contourArea(h2)<.9 else h2
        p=cv2.approxPolyDP(p,4.5,True)[:,0,:].astype(float)
        P=[[round((q[0]+dx-O[0])*S,1),round((q[1]+dy-O[1])*S,1)] for q in p]
        cx=np.mean([q[0] for q in P]);cz=np.mean([q[1] for q in P])
        if any(np.hypot(cx-o['c'][0],cz-o['c'][1])<7 for o in out): continue
        out.append(dict(c=[round(cx,1),round(cz,1)],p=P))
W=np.full((1300,1400,3),235,'uint8');ox,oy=780,360
W[:]=235
def put(im,dx,dy):
    M=np.float32([[1,0,dx-O[0]+ox],[0,1,dy-O[1]+oy]]);t=cv2.warpAffine(im,M,(1400,1300),borderValue=(0,0,0));k=t.sum(2)>0;W[k]=t[k]
put(B,52,629.4);put(A,0,0)
for i,o in enumerate(out):
    q=(np.array(o['p'])/S+[ox,oy]).astype(int);cv2.polylines(W,[q],True,(0,0,255),2);c=(np.array(o['c'])/S+[ox,oy]).astype(int);cv2.putText(W,str(i),(c[0]-8,c[1]+5),0,.6,(200,0,0),2)
cv2.imwrite('tr.png',W);json.dump(out,open('bld.json','w'));print(len(out))
for i,o in enumerate(out):print(i,o['c'],o['p'])
