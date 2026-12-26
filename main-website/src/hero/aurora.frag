varying vec3 vColor;
varying float vAlpha;
void main(){
 float d=length(gl_PointCoord-.5)*2.;
 if(d>1.)discard;
 float a=1.-d;
 // A wide soft halo around a bright core; halos add up where waves overlap, which is the glow.
 gl_FragColor=vec4(vColor,(a*a*.5+smoothstep(.5,1.,a)*.95)*vAlpha);
 #include <colorspace_fragment>
}
