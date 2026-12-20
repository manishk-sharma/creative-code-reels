const noise = (oct) => `
  float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<${oct};i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
  const vec3 HZ=vec3(.20,.17,.42);`

const out = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

export const skyVert = `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`

export const skyFrag = (oct) => `uniform float t;varying vec3 d;${noise(oct)}
void main(){
  vec3 n=normalize(d);float h=n.y;
  vec3 c=mix(HZ,vec3(.028,.018,.10),smoothstep(0.,.34,h));
  c=mix(c,vec3(.004,.007,.035),smoothstep(.25,.95,h));
  float a=fb(n*2.6+vec3(0.,t*.004,0.)),b=fb(n*5.2+3.);
  c+=vec3(.20,.10,.42)*smoothstep(.48,.80,a)*(.35+b)*smoothstep(-.02,.2,h);
  c+=vec3(.36,.20,.10)*smoothstep(.58,.86,b)*smoothstep(.45,.7,a)*.5;
  vec3 g=n*95.,id=floor(g),f=fract(g)-.5;float r=h1(id+2.);
  float s=smoothstep(.22,0.,length(f))*step(.965,r)*(.6+.4*sin(t*1.5+r*400.));
  c+=s*mix(vec3(.75,.85,1.),vec3(1.,.86,.6),h1(id+9.))*smoothstep(0.,.16,h)*1.6;
  float m=fract(t*.045); // one slow shooting star per cycle
  vec3 p=normalize(vec3(-.9+m*9.,.75-m*1.6,-1.));
  c+=vec3(1.,.9,.7)*smoothstep(.006,0.,distance(n,p))*step(m,.2);
  gl_FragColor=vec4(c,1.);${out}}`

export const seaVert = `uniform float t;varying vec3 w,nn;varying float hh;
void g(vec2 d,float L,float A,float s,vec2 p,inout vec3 o,inout vec2 q){
  float k=6.2832/L,f=k*(dot(d,p)-t*s);o.y+=A*sin(f);o.xz+=d*A*.7*cos(f);q+=d*k*A*cos(f);}
void main(){
  vec4 p=modelMatrix*vec4(position,1.);vec3 o=vec3(0.);vec2 q=vec2(0.);
  g(normalize(vec2(1.,.35)),15.,.20,.75,p.xz,o,q);
  g(normalize(vec2(-.4,1.)),9.,.11,.6,p.xz,o,q);
  g(normalize(vec2(.7,-.8)),5.6,.05,.5,p.xz,o,q);
  float calm=mix(.35,1.,smoothstep(.9,2.6,length(p.xz/vec2(4.9,3.1)))); // stiller beside Sheshnag
  p.xyz+=o*calm;hh=o.y*calm;nn=normalize(vec3(-q.x*calm,1.,-q.y*calm));w=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;}`

export const seaFrag = (oct) => `uniform float t;varying vec3 w,nn;varying float hh;${noise(oct)}
float d2(vec2 p){return fb(vec3(p*.55,t*.11))+.45*fb(vec3(p*1.7+4.,t*.2));}
void main(){
  vec3 vv=cameraPosition-w;float D=length(vv);vec3 v=vv/D;float ep=.06;
  float n0=d2(w.xz),nx=d2(w.xz+vec2(ep,0.)),nz=d2(w.xz+vec2(0.,ep));
  float e=length(w.xz/vec2(4.9,3.1)),rp=sin((e-1.)*26.-t*1.6)*exp(-abs(e-1.)*3.2);
  float amp=.5/(1.+D*.05);vec2 rd=normalize(w.xz+.001)*rp*.10;
  vec3 n=normalize(nn+vec3(-(nx-n0)/ep*amp*.45+rd.x,0.,-(nz-n0)/ep*amp*.45+rd.y));
  float F=.03+.97*pow(1.-max(dot(n,v),0.),4.5);vec3 L=normalize(vec3(-6.,11.,9.));
  vec3 milk=mix(vec3(.30,.38,.62),vec3(.80,.82,.95),smoothstep(-.28,.34,hh+(n0-.7)*.35));
  milk*=.42+.62*max(dot(n,L),0.);
  vec3 r=reflect(-v,n);vec3 c=mix(milk,mix(HZ*1.25,vec3(.05,.04,.17),smoothstep(0.,.5,r.y)),F*.75);
  c+=vec3(1.,.82,.5)*pow(max(dot(r,L),0.),90.)*.9;
  c+=vec3(1.,.72,.32)*pow(max(dot(r,normalize(vec3(-1.9,4.6,-5.)-w)),0.),22.)*.35;
  c+=vec3(.95,.96,1.)*smoothstep(.98,1.12,n0+hh*.5)*.28; // foam
  c+=vec3(.9,.93,1.)*smoothstep(.16,0.,abs(e-1.02+(n0-.7)*.16))*.35; // foam at the coils
  c*=mix(.55,1.,smoothstep(.75,1.15,e));
  c=mix(c,HZ,smoothstep(16.,74.,D));gl_FragColor=vec4(c,1.);${out}}`

export const haloVert = `varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`

export const haloFrag = `uniform float t;varying vec2 u;
void main(){float r=length(u),a=atan(u.y,u.x);
  float ray=.5+.5*sin(a*24.+t*.12)*sin(a*9.-t*.07),g=pow(max(0.,1.-r),2.6);
  gl_FragColor=vec4(vec3(1.,.70,.30)*g*(.30+.28*ray),1.);}`
