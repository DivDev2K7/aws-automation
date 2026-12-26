// Particle terrain of the hero aurora. Each layer is one flat grid of points; this shader lifts it into
// rolling waves that travel from left to right, with a valley in the middle where the emblem stands.
attribute float aSeed;
uniform float uTime,uSpeed,uAmp,uFreq,uLiftL,uLiftR,uPhase,uFlat,uBase,uCentre,uSize,uPx,uGlow,uIntro,uMouseK,uEdge;
uniform vec2 uMouse;
uniform vec3 uOffset,uColorA,uColorB;
varying vec3 vColor;
varying float vAlpha;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){return noise(p)*.6+noise(p*2.07+17.3)*.28+noise(p*4.1+41.7)*.12;}
void main(){
 vec3 p=position+uOffset;
 float xs=p.x/6.5;
 // The whole pattern is a function of (x - time): it flows towards +x.
 float flow=p.x*uFreq-uTime*uSpeed;
 float w1=sin(flow+p.z*.55+uPhase);
 float w2=sin(flow*1.9-p.z*.9+uPhase*1.7);
 float n=fbm(vec2(flow*.55+uPhase*3.,p.z*.55-uTime*.03));
 float lift=uLiftL*smoothstep(.14,1.,-xs)+uLiftR*smoothstep(.14,1.,xs);
 float open=mix(uFlat,1.,smoothstep(0.,.4,abs(xs)));
 float h=(lift*(.78+.22*w1)+uAmp*(w1*.55+w2*.25+(n-.5)*1.5))*open;
 // An occasional pulse of energy crossing the field, and ripples spreading from the cursor.
 float span=uEdge*2.+8.;
 float pulseX=mod(uTime*(uSpeed*2.4+.55)+uPhase*5.,span)-span*.5;
 float across=(p.x-pulseX)*.85;
 float pulse=exp(-across*across);
 float d=distance(p.xz,uMouse);
 float ring=sin(d*6.5-uTime*5.)*exp(-d*1.25)*uMouseK;
 float near=exp(-d*d*.55)*uMouseK;
 h=(h+pulse*.07+ring*.11)*uIntro;
 p.y+=h;
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 float dist=-mv.z;
 float crest=clamp(h/(uAmp*1.6+max(uLiftL,uLiftR)),0.,1.);
 float twinkle=.72+.28*sin(uTime*(1.4+aSeed*2.)+aSeed*50.);
 float centre=exp(-xs*xs*5.);
 float bright=(uBase+crest*1.05+centre*uCentre+pulse*.7+near*.8+max(ring,0.)*.6)*twinkle*(.82+.36*uGlow);
 float fade=(1.-smoothstep(10.5,17.,dist))*smoothstep(2.2,3.8,dist)*(1.-smoothstep(.84,1.,abs(p.x)/uEdge));
 vAlpha=min(2.,bright*1.75)*fade*uIntro;
 vColor=mix(uColorA,uColorB,clamp(crest*1.15+pulse*.4+near*.4,0.,1.));
 gl_PointSize=clamp(uSize*uPx*(.7+.6*aSeed)*(1.+crest*.8+near*.6)*6.5/dist,1.6,14.*uPx);
}
