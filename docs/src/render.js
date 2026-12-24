// Pipeline de imagem.
// 1 pré-passe (normal, velocidade, profundidade)  2 oclusão e sombra de contato  3 luz volumétrica
// 4 cena em HDR com luz de imagem e reflexos  5 acúmulo temporal com ampliação  6 borrão de movimento
// 7 chuva e poeira  8 brilho e exposição  9 tons de filme
import * as THREE from 'three';
const { HalfFloatType: HF, FloatType: FL, NearestFilter: NE, LinearFilter: LI } = THREE;
const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w), M4 = () => new THREE.Matrix4();
const preto = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); preto.needsUpdate = true;
const zero = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); zero.needsUpdate = true;

/* ---------- Uniformes que todo material recebe ---------- */
export const G = {
  uTela: { value: 0 }, uRes: { value: V4(1, 1, 1, 1) }, uFr: { value: 0 }, uAO: { value: preto }, uZ: { value: zero }, uVol: { value: zero }, uHist: { value: zero }, uHistB: { value: zero },
  uIV: { value: M4() }, uProj: { value: M4() }, uPVPw: { value: M4() }, uEnvK: { value: V3(1, 1, 1) }, uPassos: { value: 16 }, uHistLod: { value: 1 },
  uMolh: { value: 0 }, uPingo: { value: 0 }, uTempo: { value: 0 }, uMip: { value: 0 }, uSomb: { value: [5, 8] }, uReb: { value: V3() }, uSaida: { value: V2(1, 1) }, uRaio: { value: 0 }, uLuaD: { value: V3(-.45, .42, .79).normalize() }, uLuaC: { value: V3(.1, .12, .16) },
};
const R11 = { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' }; // metade da memória, para passes já borrados
const RUIDO = `float ign(vec2 p,float f){p+=5.588238*mod(f,64.);return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

/* ---------- Remendos nos trechos de shader do Three ---------- */
export function remenda() {
  const S = THREE.ShaderChunk, troca = (k, a, b) => { if (!S[k].includes(a)) throw Error('trecho ausente em ' + k + ': ' + a.slice(0, 60)); S[k] = S[k].replace(a, b) };
  // três sondas de luz lado a lado em uma só textura: céu, cobertura e loja
  troca('cube_uv_reflection_fragment', 'vec3 bilinearCubeUV(', 'float qualSonda=0.;\n\tvec3 bilinearCubeUV(');
  troca('cube_uv_reflection_fragment', 'uv.x *= CUBEUV_TEXEL_WIDTH;', 'uv.x = (uv.x*CUBEUV_TEXEL_WIDTH+qualSonda)/3.;');
  S.envmap_physical_pars_fragment = `
#ifdef USE_ENVMAP
vec3 sonda(vec3 wp,vec3 d,float r){
  vec3 q=wp+d*.22; bool dentro=abs(q.x)<6.02&&q.z<.02&&q.z>-7.02&&q.y<3.42&&q.y>-.1;
  if(dentro){ // paralaxe corrigida: o reflexo bate nas paredes reais da loja
    vec3 a=(vec3(6.,3.4,0.)-wp)/d,b=(vec3(-6.,0.,-7.)-wp)/d,m=max(a,b);float t=max(min(min(m.x,m.y),m.z),0.);
    d=mix(wp+d*t-vec3(-.5,1.7,-3.4),d,r*r*.6);qualSonda=2.;return textureCubeUV(envMap,normalize(d),r).rgb*uEnvK.z;}
  float c=(1.-smoothstep(6.,9.5,abs(wp.x)))*(1.-smoothstep(3.6,7.,abs(wp.z-8.)))*step(wp.y,4.7);vec3 s=vec3(0.);
  if(c<1.){qualSonda=0.;s=textureCubeUV(envMap,d,r).rgb*uEnvK.x;}
  if(c>0.){vec3 e=d;if(d.y>.02){float t=(4.65-wp.y)/d.y;vec3 h=wp+d*t;if(abs(h.x)<7.&&abs(h.z-8.)<3.7)e=mix(h-vec3(0.,1.7,8.),d,r*r);}qualSonda=1.;s=mix(s,textureCubeUV(envMap,normalize(e),r).rgb*uEnvK.y,c);}
  return s;}
vec3 mundoP(){return (uIV*vec4(-vViewPosition,1.)).xyz;}
vec3 getIBLIrradiance(const in vec3 normal){return PI*sonda(mundoP(),inverseTransformDirection(normal,viewMatrix),1.)*envMapIntensity;}
vec3 getIBLRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness){
  vec3 r=reflect(-viewDir,normal);r=normalize(mix(r,normal,roughness*roughness));return sonda(mundoP(),inverseTransformDirection(r,viewMatrix),roughness)*envMapIntensity;}
// reflexo traçado na tela: caminha na profundidade do pré-passe e lê a cor do quadro anterior
vec4 reflexoTela(vec3 p,vec3 n,vec3 v,float rg){
  vec3 d=reflect(-v,n);if(d.z>.55)return vec4(0.);float L=14.;if(p.z+d.z*L>-.12)L=(-.12-p.z)/d.z;if(L<.05)return vec4(0.);
  p+=n*(.008-p.z*.0012);vec4 a=uProj*vec4(p,1.),b=uProj*vec4(p+d*L,1.);float ka=1./a.w,kb=1./b.w;vec2 ua=a.xy*ka*.5+.5,ub=b.xy*kb*.5+.5;
  vec2 dl=ub-ua;float cl=1.;if(ub.x>1.)cl=min(cl,(1.-ua.x)/dl.x);if(ub.x<0.)cl=min(cl,-ua.x/dl.x);if(ub.y>1.)cl=min(cl,(1.-ua.y)/dl.y);if(ub.y<0.)cl=min(cl,-ua.y/dl.y);
  float N=float(uPassos),j=ign(gl_FragCoord.xy,uFr),t0=0.,t=0.;bool ok=false;
  for(int i=0;i<uPassos;i++){float s=(float(i)+j+.25)/N;t=cl*s*(.35+.65*s);float w=1./mix(ka,kb,t);float z=textureLod(uZ,mix(ua,ub,t),0.).r;float e=w-z;if(e>0.&&e<.12+w*.02+(w-1./mix(ka,kb,t0))*1.5){ok=true;break;}t0=t;}
  if(!ok)return vec4(0.);
  for(int i=0;i<4;i++){float m=(t0+t)*.5;float w=1./mix(ka,kb,m);if(w>textureLod(uZ,mix(ua,ub,m),0.).r)t=m;else t0=m;}
  vec2 u=mix(ua,ub,t);float z=1./mix(ka,kb,t);vec3 h=vec3((u*2.-1.)*z/vec2(uProj[0][0],uProj[1][1]),-z);h.xy+=vec2(uProj[2][0],uProj[2][1])*z/vec2(uProj[0][0],uProj[1][1]);
  vec4 q=uPVPw*(uIV*vec4(h,1.));vec2 pu=q.xy/q.w*.5+.5;vec2 bd=smoothstep(vec2(0.),vec2(.09),pu)*smoothstep(vec2(0.),vec2(.09),1.-pu);
  float dist=distance(h,p),lod=min(log2(1.+rg*rg*dist/max(z,.3)*uRes.w*1.1),4.)*uHistLod;vec3 c=textureLod(uHist,pu,0.).rgb;if(lod>.5)c=mix(c,textureLod(uHistB,pu,max(lod-2.,0.)).rgb,smoothstep(.5,2.,lod));c=min(c,vec3(24.));
  return vec4(c,bd.x*bd.y*(1.-smoothstep(.28,.42,rg))*(1.-smoothstep(.25,.55,d.z))*(1.-smoothstep(.7,1.,dist/14.)));}
#endif`;
  troca('lights_fragment_maps', 'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', `radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
  #ifndef USE_CLEARCOAT
  if(uTela>.5&&uPassos>0&&material.roughness<.42){vec4 rt=reflexoTela(geometryPosition,geometryNormal,geometryViewDir,material.roughness);radiance=mix(radiance,rt.rgb,rt.a);}
  #endif`);
  troca('lights_fragment_maps', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', `clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
  if(uTela>.5&&uPassos>0){vec4 rt=reflexoTela(geometryPosition,geometryClearcoatNormal,geometryViewDir,material.clearcoatRoughness);clearcoatRadiance=mix(clearcoatRadiance,rt.rgb,rt.a);}`);
  // com resolução interna menor, as texturas precisam de um mip mais fino para o acúmulo temporal recuperar o detalhe
  troca('map_fragment', 'texture2D( map, vMapUv )', 'texture2D( map, vMapUv, uMip )');
  troca('normal_fragment_maps', 'vec3 mapN = texture2D( normalMap, vNormalMapUv )', 'vec3 mapN = texture2D( normalMap, vNormalMapUv, uMip )');
  troca('roughnessmap_fragment', 'texture2D( roughnessMap, vRoughnessMapUv )', 'texture2D( roughnessMap, vRoughnessMapUv, uMip )');
  S.map_fragment = '#ifndef TEM_MIP\n#define uMip 0.\n#endif\n' + S.map_fragment;
  // rebatida difusa das lâmpadas dentro da loja, sem mancha de brilho falsa em vidro e balcão
  troca('lights_fragment_begin', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
  { vec3 rw=(uIV*vec4(geometryPosition,1.)).xyz;if(uTela>-.5&&abs(rw.x)<6.04&&rw.z<.03&&rw.z>-7.06&&rw.y<3.42){vec3 rd=vec3(-1.2,.6,-3.2)-rw;irradiance+=uReb*(.55+.45*dot(inverseTransformDirection(geometryNormal,viewMatrix),normalize(rd)))/(1.+dot(rd,rd)*.035);} }`);
  // superfície de costas para a lâmpada não paga pela sombra
  S.lights_fragment_begin = S.lights_fragment_begin.replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap', 'directLight.color *= ( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > COSTAS ) ? getShadow( spotShadowMap');
  // rugosidade, metal e oclusão moram no mesmo arquivo
  S.metalnessmap_fragment = `float metalnessFactor=metalness;float aoFino=1.;
#if defined(ARM)&&defined(USE_ROUGHNESSMAP)
  metalnessFactor*=texelRoughness.b;aoFino=texelRoughness.r;
#endif`;
  // chão molhado: poças nas partes baixas, anéis de pingo, e filtro de brilho serrilhado
  S.lights_physical_fragment = `
#ifdef CHAO
{ vec3 wp=(uIV*vec4(-vViewPosition,1.)).xyz;float cob=max((1.-smoothstep(5.6,7.6,abs(wp.x)))*(1.-smoothstep(2.6,4.4,abs(wp.z-8.))),(1.-smoothstep(5.9,6.6,abs(wp.x)))*step(wp.z,.6)*step(-7.4,wp.z));
  float w=uMolh*(1.-cob*.82);float nz=rf(wp.xz*.33)*.62+rf(wp.xz*1.13+7.)*.28+rf(wp.xz*4.1)*.1;float al=1.-aoFino*.35;float poca=smoothstep(.635,.665,nz+w*.3-.14+al*.06)*smoothstep(.15,.6,w);
  diffuseColor.rgb*=mix(1.,.52,w*.8);roughnessFactor=mix(roughnessFactor,roughnessFactor*.5,w);roughnessFactor=mix(roughnessFactor,.045,poca);diffuseColor.rgb*=1.-poca*.45;
  vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),pn=up;
  if(poca*uPingo>.02&&vViewPosition.z<22.){vec2 g=vec2(0.);for(int k=0;k<2;k++){vec2 q=wp.xz*(k==0?3.1:4.7)+float(k)*17.3,c=floor(q),f=fract(q)-.5;float a=rh(c),t=fract(uTempo*(.9+a*.5)+a*7.);vec2 o=(vec2(rh(c+3.1),rh(c+9.7))-.5)*.5,e=f-o;float r=length(e);float o2=sin((r-t*.45)*46.)*exp(-abs(r-t*.45)*26.)*(1.-t);g+=e/max(r,.02)*o2;}pn=normalize(up+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*.3*uPingo*(1.-cob));}
  normal=normalize(mix(normal,pn,poca)); }
#endif
{ vec3 dx=dFdx(normal),dy=dFdy(normal);float k=min((dot(dx,dx)+dot(dy,dy))*.35,.16);roughnessFactor=sqrt(clamp(roughnessFactor*roughnessFactor+k,0.,1.)); }
` + S.lights_physical_fragment;
  // oclusão ambiente com rebatida de cor, oclusão de brilho e sombra de contato
  S.aomap_fragment = `#ifdef STANDARD
{ float ao=aoFino,ct=1.;
#ifndef VIDRO
  if(uTela>.5){vec2 p=gl_FragCoord.xy*.5-.5,f=fract(p);ivec2 b=ivec2(p),mx=textureSize(uAO,0)-1;vec3 s=vec3(0.);float z=vViewPosition.z;
    for(int i=0;i<4;i++){ivec2 o=ivec2(i&1,i>>1);vec4 q=texelFetch(uAO,clamp(b+o,ivec2(0),mx),0);float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+.02;w/=.01+abs(q.b-z)/z*8.;s+=vec3(q.rg*w,w);}
    s.xy/=s.z;ao=min(ao,s.x);ct=s.y;}
#endif
  vec3 al=min(material.diffuseColor,vec3(.95)),a=2.0404*al-.3324,b=-4.7951*al+.6417,c=2.7552*al+.6903;vec3 mb=max(vec3(ao),((ao*a+b)*ao+c)*ao);
  reflectedLight.indirectDiffuse*=mb;float nv=saturate(dot(geometryNormal,geometryViewDir));float so=computeSpecularOcclusion(nv,ao,material.roughness);reflectedLight.indirectSpecular*=so;
  reflectedLight.directDiffuse*=ct;reflectedLight.directSpecular*=ct;
#ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect*=mix(1.,so,.6);clearcoatSpecularDirect*=ct;
#endif
}
#endif`;
  // luzes sem mapa de sombra respeitam a loja e a cobertura por conta exata
  troca('lights_fragment_begin', 'getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight );\n\t\tdirectLight.color*=barra((uIV*vec4(geometryPosition,1.)).xyz,(uIV*vec4(pointLight.position,1.)).xyz);');
  troca('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\t{vec3 bw=(uIV*vec4(geometryPosition,1.)).xyz;directLight.color*=barra(bw,bw+mat3(uIV)*directLight.direction*120.);}');
  // pele: a luz entra e sai avermelhada. Luz apagada não custa nada.
  troca('lights_physical_pars_fragment', 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;', `if(!directLight.visible)return;float dotNL=saturate(dot(geometryNormal,directLight.direction));
#ifdef PELE
  vec3 wr=vec3(.42,.15,.07);vec3 irradiance=saturate((dot(geometryNormal,directLight.direction)+wr)/((1.+wr)*(1.+wr)))*directLight.color;
#else
  if(dotNL<=0.)return;vec3 irradiance=dotNL*directLight.color;
#endif`);
  // vidro: o brilho soma inteiro, só o corpo é transparente
  S.opaque_fragment = `#ifdef OPAQUE
diffuseColor.a=1.;
#endif
#ifdef VIDRO
{ float nv=saturate(dot(normal,normalize(vViewPosition)));float f=.04+.96*pow(1.-nv,5.);gl_FragColor=vec4(totalDiffuse*diffuseColor.a+totalSpecular,clamp(diffuseColor.a+f*(1.-diffuseColor.a),0.,1.)); }
#else
gl_FragColor=vec4(outgoingLight,diffuseColor.a);
#endif`;
  // sombra de área: procura quem bloqueia, mede a distância e abre a penumbra
  const i = S.shadowmap_pars_fragment.indexOf('float getShadow('), f = S.shadowmap_pars_fragment.indexOf('vec2 cubeToUV(');
  S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.slice(0, i) + `
float zLuz(float d,float far){return .3*far/(far-d*(far-.3));}
float getShadow(sampler2D m,vec2 sz,float inten,float bias,float rad,vec4 sc){
  sc.xyz/=sc.w;if(sc.x<0.||sc.x>1.||sc.y<0.||sc.y>1.||sc.z>1.||sc.w<=0.)return 1.;float far=floor(rad),tam=fract(rad),zr=zLuz(sc.z,far);
  float bz=zr-.012-zr*zr*.0009;float cmp=(far-.3*far/bz)/(far-.3)+bias;float a=ign(gl_FragCoord.xy,uFr)*6.2832;vec2 r=vec2(cos(a),sin(a));mat2 rot=mat2(r.x,r.y,-r.y,r.x);
  float busca=max(tam*(zr-.5)/zr*.42,1.5/sz.x),zb=0.,n=0.;
  int nb=uSomb[0],nf=uSomb[1];for(int k=0;k<nb;k++){float q=float(k)+.5;vec2 o=rot*(vec2(cos(q*2.4),sin(q*2.4))*sqrt(q/float(nb)));float d=unpackRGBAToDepth(texture2D(m,sc.xy+o*busca));if(d<cmp){zb+=zLuz(d,far);n+=1.;}}
  if(n<.5)return 1.;zb/=n;float pen=clamp(tam*(zr-zb)/(zb*zr)*1.4,1.1/sz.x,busca*1.2),s=0.;
  for(int k=0;k<nf;k++){float q=float(k)+.5;vec2 o=rot*(vec2(cos(q*2.4),sin(q*2.4))*sqrt(q/float(nf)));s+=step(cmp,unpackRGBAToDepth(texture2D(m,sc.xy+o*pen)));}
  return mix(1.,s/float(nf),inten);}
` + S.shadowmap_pars_fragment.slice(f);
  // ar: neblina que pesa perto do chão, clareia na direção da lua e recebe a luz volumétrica
  S.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vNev;\n#endif'; S.fog_vertex = '#ifdef USE_FOG\nvNev=mvPosition.xyz;\n#endif';
  S.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vNev;\n#endif';
  S.fog_fragment = `#ifdef USE_FOG
{ vec3 wd=mat3(uIV)*vNev;float ds=length(vNev),cy=uIV[3].y,py=cy+wd.y;float dy=py-cy;float h=abs(dy)<.05?exp(-max(cy,0.)*.07):(exp(-max(cy,0.)*.07)-exp(-max(py,0.)*.07))/(dy*.07);h=clamp(h,.05,1.2);
  float k=1.-exp(-fogDensity*fogDensity*ds*ds*h);vec3 dir=wd/max(ds,1e-3);float m=max(dot(dir,uLuaD),0.);vec3 fc=fogColor*(1.+.5*max(dir.y,0.))+uLuaC*(pow(m,6.)*.5+pow(m,40.));
  #ifdef VIDRO
  gl_FragColor.rgb*=1.-k;
  #else
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,k);
  #endif
  #ifdef OPAQUE
  if(uTela>.5){vec2 u=gl_FragCoord.xy*uRes.xy,e=uRes.xy*1.5;gl_FragColor.rgb+=(textureLod(uVol,u+e,0.).rgb+textureLod(uVol,u-e,0.).rgb+textureLod(uVol,u+vec2(e.x,-e.y),0.).rgb+textureLod(uVol,u+vec2(-e.x,e.y),0.).rgb)*.25;}
  #endif
}
#endif`;
  const decl = `
#define TEM_MIP
#ifdef PELE
#define COSTAS -.42
#else
#define COSTAS 0.
#endif
uniform float uMip;uniform int uSomb[2];uniform vec3 uReb;uniform float uTela,uFr,uHistLod,uMolh,uPingo,uTempo;uniform vec4 uRes;uniform sampler2D uAO,uZ,uVol,uHist,uHistB;uniform mat4 uIV,uProj,uPVPw;uniform vec3 uEnvK,uLuaD,uLuaC;uniform int uPassos;
${RUIDO}
float caixaB(vec3 a,vec3 d,vec3 mn,vec3 mx){vec3 i=1./(d+vec3(1e-5)),x=(mn-a)*i,y=(mx-a)*i,l=min(x,y),h=max(x,y);float n=max(max(l.x,l.y),l.z),f=min(min(h.x,h.y),h.z);return step(max(n,.004),min(f,.996));}
float barra(vec3 a,vec3 b){if(uTela<-.5)return 1.;vec3 d=b-a;bool ia=abs(a.x)<6.04&&a.z<.06&&a.z>-7.06&&a.y<3.42,ib=abs(b.x)<6.04&&b.z<.06&&b.z>-7.06&&b.y<3.42;float k=1.;if(a.y<4.7&&b.y>4.9){float t=(4.8-a.y)/d.y;vec3 h=a+d*t;float s=min(7.-abs(h.x),3.7-abs(h.z-8.)),w=clamp(.55*t/(1.-min(t,.97)),.02,.9);k=1.-smoothstep(-w,w,s);}
  if(ia!=ib){if(a.z*b.z>=0.)return 0.;vec3 h=a+d*(a.z/(a.z-b.z));return k*step(abs(h.x),5.9)*smoothstep(.9,1.,h.y)*(1.-smoothstep(2.7,2.8,h.y))*.85;}
  return ia?1.:k*(1.-caixaB(a,d,vec3(-6.1,0.,-7.1),vec3(6.1,3.5,-.1)));}
float rh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float rf(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y);}
`;
  const liga = function (s) { Object.assign(s.uniforms, G); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + decl) };
  for (const k of ['MeshStandardMaterial', 'MeshBasicMaterial', 'LineBasicMaterial']) THREE[k].prototype.onBeforeCompile = liga;
}

/* ---------- Passes de tela ---------- */
const VQ = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pas = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VQ, fragmentShader: 'precision highp float;varying vec2 v;' + RUIDO + f, depthTest: false, depthWrite: false, ...o });
const OCT = 'vec3 desoct(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}';
const NL = 8; // luzes que geram sombra de contato

export class Imagem {
  constructor(R, cena, cenaFx) {
    this.R = R; this.cena = cena; this.cenaFx = cenaFx; this.fr = 0; this.corte = true; this.op = { escala: .7, passos: 16, vol: 8, ao: 1, mb: 1, brilho: 1 };
    const q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), null); q.frustumCulled = false; this.q = q; this.qs = new THREE.Scene(); this.qs.add(q); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.pv = M4(); this.vp = M4(); this.ivp = M4(); this.pj = M4(); this.luzes = []; this.vols = [];
    this.PRE = new THREE.ShaderMaterial({
      side: 2, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, uniforms: { uPM: { value: M4() }, uA: { value: this.vp }, uB: { value: this.pv } },
      vertexShader: 'uniform mat4 uPM,uA,uB;varying vec3 n;varying vec4 a,b;void main(){vec4 p=vec4(position,1.);vec3 m=normal;\n#ifdef USE_INSTANCING\np=instanceMatrix*p;mat3 im=mat3(instanceMatrix);m/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));m=im*m;\n#endif\nn=normalMatrix*m;a=uA*(modelMatrix*p);b=uB*(uPM*p);vec4 mvPosition=modelViewMatrix*p;gl_Position=projectionMatrix*mvPosition;}',
      fragmentShader: 'varying vec3 n;varying vec4 a,b;void main(){vec3 m=normalize(n+1e-6);if(!gl_FrontFacing)m=-m;m/=abs(m.x)+abs(m.y)+abs(m.z);vec2 e=m.z>=0.?m.xy:(1.-abs(m.yx))*vec2(m.x>=0.?1.:-1.,m.y>=0.?1.:-1.);gl_FragColor=vec4(e,(a.xy/a.w-b.xy/b.w)*.5);}'
    });
    const t = () => ({ value: null }), u = this.u = { res: { value: V2() }, ir: { value: V2() }, pj: { value: this.pj }, fr: G.uFr, nf: { value: V2(.06, 900) } };
    this.mZ = pas({ d: t(), nf: u.nf }, 'uniform sampler2D d;uniform vec2 nf;void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2,m=textureSize(d,0)-1;float a=min(min(texelFetch(d,min(p,m),0).r,texelFetch(d,min(p+ivec2(1,0),m),0).r),min(texelFetch(d,min(p+ivec2(0,1),m),0).r,texelFetch(d,min(p+1,m),0).r));gl_FragColor=vec4(nf.x*nf.y/(nf.y-a*(nf.y-nf.x)));}');
    this.mAO = pas({ z: t(), n: t(), pj: u.pj, fr: u.fr, L: { value: Array.from({ length: NL }, () => V4()) }, fat: { value: 2 } }, OCT + `
uniform sampler2D z,n;uniform mat4 pj;uniform float fr;uniform vec4 L[${NL}];uniform int fat;
vec3 pos(vec2 u){float d=textureLod(z,u,0.).r;return vec3(((u*2.-1.)+vec2(pj[2][0],pj[2][1]))*d/vec2(pj[0][0],pj[1][1]),-d);}
void main(){vec3 p=pos(v);if(-p.z>90.){gl_FragColor=vec4(1.,1.,-p.z,1.);return;}vec3 N=desoct(textureLod(n,v,0.).xy),V=normalize(-p);p+=N*(.004-p.z*.0012);vec2 px=1./vec2(textureSize(z,0));
  float ru=ign(gl_FragCoord.xy,fr),rv=fract(ru*7.31+fr*.618),R=.85,vis=0.,rp=min(R*pj[1][1]*.5/-p.z,.3);vec2 as=vec2(pj[0][0]/pj[1][1],1.);
  for(int s=0;s<fat;s++){float a=(float(s)+ru)/float(fat)*3.14159;vec2 o=vec2(cos(a),sin(a));vec3 D=vec3(o,0.),oD=normalize(D-V*dot(D,V)),ax=normalize(cross(D,V)),pN=N-ax*dot(N,ax);float ln=length(pN)+1e-4;float cg=clamp(dot(pN,V)/ln,-1.,1.),g=sign(dot(oD,pN))*acos(cg);float h[2];
    for(int k=0;k<2;k++){float sg=k==0?-1.:1.,ch=cos(clamp(sg*1.5708+g,-3.1416,3.1416));ch=cos(g+sg*1.5708);for(int i=0;i<3;i++){float t=(float(i)+rv)/3.;t=t*t+.012;vec2 su=v+sg*o*as*rp*t;if(su.x<0.||su.y<0.||su.x>1.||su.y>1.)break;vec3 d=pos(su)-p;float l=length(d);float c=dot(d/l,V);float w=clamp(1.-(l-R*.6)/(R*.4),0.,1.);ch=max(ch,mix(cos(g+sg*1.5708),c,w));}h[k]=sg*acos(clamp(ch,-1.,1.));}
    float h0=g+max(h[0]-g,-1.5708),h1=g+min(h[1]-g,1.5708);vis+=ln*(cg+2.*h0*sin(g)-cos(2.*h0-g)+cg+2.*h1*sin(g)-cos(2.*h1-g))*.25;}
  vis=clamp(vis/float(fat),0.,1.);
  vec3 ld=vec3(0.);float mi=0.;for(int i=0;i<${NL};i++){if(L[i].w<=0.)continue;vec3 d=L[i].xyz-p;float q=dot(d,d),e=L[i].w/q*max(dot(N,d)/sqrt(q),0.);if(e>mi){mi=e;ld=d;}}
  float ct=1.;if(mi>.01&&-p.z<28.){float len=min(.32+.02*-p.z,length(ld)*.5);vec3 st=normalize(ld)*len;float jt=fract(ru+rv);for(int i=0;i<8;i++){float t=(float(i)+jt+.15)/8.;vec3 q=p+st*t*t;vec4 c=pj*vec4(q,1.);vec2 su=c.xy/c.w*.5+.5;if(su.x<0.||su.y<0.||su.x>1.||su.y>1.)break;float e=-q.z-textureLod(z,su,0.).r;if(e>.006-p.z*.0016&&e<.09-p.z*.006){ct=smoothstep(.55,1.,t);break;}}}
  gl_FragColor=vec4(vis,ct,-p.z,1.);}`);
    this.mAB = pas({ a: t() }, 'uniform sampler2D a;void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(a,0)-1;vec4 c=texelFetch(a,p,0);vec3 s=vec3(c.rg,1.);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if((x==0&&y==0)||abs(x)+abs(y)>3)continue;vec4 q=texelFetch(a,clamp(p+ivec2(x,y),ivec2(0),m),0);float w=exp(-abs(q.b-c.b)/c.b*42.)*.9;s+=vec3(q.rg*w,w);}gl_FragColor=vec4(pow(s.x/s.z,1.35),s.y/s.z,c.b,1.);}');
    this.mVol = pas({ z: t(), iv: G.uIV, pj: u.pj, fr: u.fr, tp: G.uTempo, dens: { value: .01 }, passos: { value: 8 }, P: { value: Array.from({ length: 5 }, () => V4()) }, D: { value: Array.from({ length: 5 }, () => V4()) }, C: { value: Array.from({ length: 5 }, () => V4()) }, S0: t(), S1: t(), S2: t(), S3: t(), SM: { value: [M4(), M4(), M4(), M4()] } }, `
uniform sampler2D z,S0,S1,S2,S3;uniform mat4 iv,pj,SM[4];uniform float fr,tp,dens;uniform int passos;uniform vec4 P[5],D[5],C[5];
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
float som(sampler2D m,mat4 M,vec3 w){vec4 c=M*vec4(w,1.);if(c.w<=0.)return 1.;c.xyz/=c.w;if(c.x<0.||c.y<0.||c.x>1.||c.y>1.||c.z>1.)return 1.;return step(c.z-.0006,dot(textureLod(m,c.xy,0.),vec4(255./256.,255./65536.,255./16777216.,1./16777216.)));}
void main(){float d=textureLod(z,v,0.).r;vec3 r=vec3(((v*2.-1.)+vec2(pj[2][0],pj[2][1]))/vec2(pj[0][0],pj[1][1]),-1.);float k=length(r);vec3 dir=mat3(iv)*(r/k),o=iv[3].xyz;float far=min(d*k,38.),j=ign(gl_FragCoord.xy,fr),t0=0.;vec3 s=vec3(0.);float tr=1.;
  for(int i=0;i<passos;i++){float q=(float(i)+1.)/float(passos),t1=far*q*mix(q,1.,.35),ds=t1-t0,t=t0+ds*j;vec3 w=o+dir*t;bool in_=abs(w.x)<6.1&&w.z<0.&&w.z>-7.1&&w.y<3.5;float den=dens*(in_?.22:exp(-max(w.y,0.)*.16)*(.35+1.3*n3(w*.42+vec3(tp*.16,0.,tp*.07))));vec3 e=vec3(0.);
    for(int l=0;l<5;l++){if(C[l].w<=0.)continue;vec3 a=P[l].xyz-w;float q2=dot(a,a),di=sqrt(q2);if(di>P[l].w)continue;a/=di;float c=D[l].w<-1.5?1.:smoothstep(D[l].w,mix(D[l].w,1.,.55),dot(-a,D[l].xyz));if(c<=0.)continue;if(l==0)c*=som(S0,SM[0],w);else if(l==1)c*=som(S1,SM[1],w);else if(l==2)c*=som(S2,SM[2],w);else if(l==3)c*=som(S3,SM[3],w);
      float g=.45,co=dot(dir,a),ph=.0796*(1.-g*g)/pow(1.+g*g-2.*g*co,1.5);float fa=1.-smoothstep(.7,1.,di/P[l].w);e+=C[l].rgb*c*ph*fa/(q2+.35);}
    tr*=exp(-den*ds*.5);s+=e*den*ds*tr;t0=t1;}
  gl_FragColor=vec4(s,1.);}`);
    this.mVB = pas({ a: t() }, 'uniform sampler2D a;void main(){vec2 e=.667/vec2(textureSize(a,0));gl_FragColor=vec4((textureLod(a,v+e,0.).rgb+textureLod(a,v-e,0.).rgb+textureLod(a,v+vec2(e.x,-e.y),0.).rgb+textureLod(a,v+vec2(-e.x,e.y),0.).rgb)*.25,1.);}');
    this.mT = pas({ c: t(), g: t(), d: t(), h: t(), ir: u.ir, or: u.res, jt: { value: V2() }, iv: { value: this.ivp }, pv: { value: this.pv }, corte: { value: 1 }, nit: { value: 1 } }, `
uniform sampler2D c,g,d,h;uniform vec2 ir,or,jt;uniform mat4 iv,pv;uniform float corte,nit;
vec3 Y(vec3 r){return vec3(dot(r,vec3(.25,.5,.25)),dot(r,vec3(.5,0.,-.5)),dot(r,vec3(-.25,.5,-.25)));}vec3 Ri(vec3 y){float t=y.x-y.z;return vec3(t+y.y,y.x+y.z,t-y.y);}
vec3 pega(ivec2 p){vec3 q=texelFetch(c,p,0).rgb;if(!(q.r+q.g+q.b<1e6))q=vec3(0.);q=clamp(q,0.,80.);return q/(1.+max(q.r,max(q.g,q.b)));}
vec3 hist(vec2 u){vec2 p=u*or,c1=floor(p-.5)+.5,f=p-c1,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w;vec2 a=(c1-1.)/or,b=(c1+o)/or,e=(c1+2.)/or;
  vec4 s=vec4(textureLod(h,vec2(b.x,a.y),0.).rgb,1.)*w.x*w0.y+vec4(textureLod(h,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w.y+vec4(textureLod(h,b,0.).rgb,1.)*w.x*w.y+vec4(textureLod(h,vec2(e.x,b.y),0.).rgb,1.)*w3.x*w.y+vec4(textureLod(h,vec2(b.x,e.y),0.).rgb,1.)*w.x*w3.y;vec3 r=max(s.rgb/s.a,0.);return r/(1.+max(r.r,max(r.g,r.b)));}
void main(){vec2 p=v*ir+jt;ivec2 b=ivec2(floor(p)),mx=ivec2(ir)-1;vec3 m1=vec3(0.),m2=vec3(0.),s=vec3(0.),mn=vec3(9.),mxx=vec3(-9.);float ws=0.,wm=0.,zc=2.;ivec2 zp=b;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(b+ivec2(x,y),ivec2(0),mx);vec3 k=Y(pega(q));vec2 e=p-(vec2(b+ivec2(x,y))+.5);float w=exp(-dot(e,e)*nit);s+=k*w;ws+=w;wm=max(wm,w);m1+=k;m2+=k*k;if(x*y!=0||(x==0&&y==0)){float z=texelFetch(d,q,0).r;if(z<zc){zc=z;zp=q;}}}
  s/=ws;m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.));vec2 vel;if(zc>=1.){vec4 w=iv*vec4(v*2.-1.,1.,1.);vec4 q=pv*vec4(w.xyz/w.w,1.);vel=v-(q.xy/q.w*.5+.5);}else vel=texelFetch(g,zp,0).zw;
  vec2 pu=v-vel;float sp=length(vel*or);vec3 H=Y(hist(pu));float ga=mix(1.35,.9,clamp(sp*.05,0.,1.));vec3 e=sg*ga+.0015,D=H-m1,U=abs(D/e);float ma=max(U.x,max(U.y,U.z));if(ma>1.)H=m1+D/ma;
  float al=mix(.05,.15,clamp(sp*.04,0.,1.))*mix(.18,1.,wm*wm);al=max(al,.012);if(pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.||corte>.5)al=1.;
  vec3 r=max(Ri(mix(H,s,al)),0.);r/=max(1.-max(r.r,max(r.g,r.b)),.004);gl_FragColor=vec4(r,1.);}`);
    this.mTM = pas({ g: t(), k: { value: V2() } }, 'uniform sampler2D g;uniform vec2 k;void main(){vec2 m=vec2(0.);float l=0.;vec2 T=vec2(textureSize(g,0));for(int y=0;y<8;y++)for(int x=0;x<8;x++){ivec2 p=ivec2((floor(gl_FragCoord.xy)+(vec2(x,y)+.5)/8.)*k*T);vec2 e=texelFetch(g,min(p,ivec2(T)-1),0).zw;float q=dot(e,e);if(q>l){l=q;m=e;}}gl_FragColor=vec4(m,0.,1.);}');
    this.mNM = pas({ g: t() }, 'uniform sampler2D g;void main(){ivec2 p=ivec2(gl_FragCoord.xy),M=textureSize(g,0)-1;vec2 m=vec2(0.);float l=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 e=texelFetch(g,clamp(p+ivec2(x,y),ivec2(0),M),0).xy;float q=dot(e,e);if(q>l){l=q;m=e;}}gl_FragColor=vec4(m,0.,1.);}');
    this.mMB = pas({ c: t(), g: t(), z: t(), n: t(), or: u.res, ob: { value: .5 }, fr: u.fr }, `uniform sampler2D c,g,z,n;uniform vec2 or;uniform float ob,fr;
void main(){vec3 C=textureLod(c,v,0.).rgb;float j=ign(gl_FragCoord.xy,fr);vec2 m=textureLod(n,v+(j-.5)*.02,0.).xy*ob;float l=length(m*or);if(l<1.){gl_FragColor=vec4(C,1.);return;}float mx=or.y*.035;if(l>mx){m*=mx/l;l=mx;}
  vec2 vc=textureLod(g,v,0.).zw*ob;float lc=min(length(vc*or),mx),zc=textureLod(z,v,0.).r,W=1./max(lc,1.),wt=W;vec3 s=C*W;
  for(int i=0;i<9;i++){if(i==4)continue;float t=mix(-1.,1.,(float(i)+j)/9.);vec2 u=v+m*t*.5;float d=abs(t)*l*.5,z1=textureLod(z,u,0.).r,l1=min(length(textureLod(g,u,0.).zw*ob*or),mx);float f=clamp(1.+(zc-z1)/(.02*zc+.05),0.,1.),b=clamp(1.+(z1-zc)/(.02*zc+.05),0.,1.);
    float w=f*clamp(1.-d/max(l1,.5),0.,1.)+b*clamp(1.-d/max(lc,.5),0.,1.)+(1.-smoothstep(.95*l1,1.05*l1+.01,d))*(1.-smoothstep(.95*lc,1.05*lc+.01,d))*2.;s+=textureLod(c,u,0.).rgb*w;wt+=w;}gl_FragColor=vec4(s/wt,1.);}`);
    this.mCop = pas({ c: t() }, 'uniform sampler2D c;void main(){gl_FragColor=textureLod(c,v,0.);}');
    this.mBD = pas({ c: t(), kr: { value: 0 } }, `uniform sampler2D c;uniform float kr;vec3 q(vec2 o){return textureLod(c,v+o*(1.+kr)/vec2(textureSize(c,0)),0.).rgb;}float kw(vec3 a){return 1./(1.+max(a.r,max(a.g,a.b)));}
void main(){vec3 a=q(vec2(-2,2)),b=q(vec2(0,2)),d=q(vec2(2,2)),e=q(vec2(-2,0)),f=q(vec2(0)),g=q(vec2(2,0)),h=q(vec2(-2,-2)),i=q(vec2(0,-2)),k=q(vec2(2,-2)),l=q(vec2(-1,1)),m=q(vec2(1,1)),n=q(vec2(-1,-1)),o=q(vec2(1,-1));vec3 A=(a+b+e+f)*.25,B=(b+d+f+g)*.25,D=(e+f+h+i)*.25,E=(f+g+i+k)*.25,F=(l+m+n+o)*.25;
  if(kr>.5){float x=kw(A)*.125,y=kw(B)*.125,z=kw(D)*.125,w=kw(E)*.125,u=kw(F)*.5;gl_FragColor=vec4((A*x+B*y+D*z+E*w+F*u)/(x+y+z+w+u),1.);}else gl_FragColor=vec4((A+B+D+E)*.125+F*.5,1.);}`);
    this.mBU = pas({ c: t(), r: { value: 1 } }, 'uniform sampler2D c;uniform float r;void main(){vec2 e=r/vec2(textureSize(c,0));vec3 s=textureLod(c,v,0.).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?float(i)*2.-1.:0.,i<2?0.:float(i)*2.-5.);s+=textureLod(c,v+o*e,0.).rgb*2.;vec2 q=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.);s+=textureLod(c,v+q*e,0.).rgb;}gl_FragColor=vec4(s/16.,1.);}', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mEx = pas({ c: t(), a: t(), k: { value: 1 } }, 'uniform sampler2D c,a;uniform float k;void main(){float s=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8.,6.);float l=dot(textureLod(c,u,0.).rgb,vec3(.21,.72,.07)),q=1.-.7*length(u-.5);s+=log2(max(l,.0008))*q;w+=q;}float e=clamp(pow(.055/exp2(s/w),.55),.62,2.1);float p=texelFetch(a,ivec2(0),0).r;gl_FragColor=vec4(mix(p,e,k),0.,0.,1.);}');
    this.mF = pas({ c: t(), b: t(), e: t(), t: G.uTempo, medo: { value: 0 }, cv: { value: 0 }, fita: { value: .4 }, br: { value: 1 }, golpe: { value: 0 }, res: u.res, nb: { value: .06 }, nit: { value: .35 } }, `
uniform sampler2D c,b,e;uniform float t,medo,cv,fita,br,golpe,nb,nit;uniform vec2 res;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 agx(vec3 x){x=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*x;x=clamp((log2(max(x,1e-10))+12.47393)/16.5,0.,1.);vec3 q=x*x,w=q*q;return 15.5*w*q-40.14*w*x+31.96*w-6.868*q*x+.4298*q+.1191*x-.00232;}
vec3 cor(vec2 u){return mix(textureLod(c,u,0.).rgb,textureLod(b,u,0.).rgb,nb);}
void main(){vec2 u=v,q=u-.5;float d=dot(q,q);
  if(cv>.5){u=.5+q*(1.+d*.35);float l=step(.994,h(vec2(floor(u.y*90.),floor(t*9.))));u.x+=l*.02;}
  u+=q*d*medo*.09*sin(t*1.7);float ln=floor(u.y*240.);u.x+=(h(vec2(ln,floor(t*24.)))-.5)*.0012*fita*(fita*fita*.9+medo*2.+golpe*26.);
  float ca=.0009*d*d*4.+.0004*fita*d*4.+.0009*max(fita-.5,0.)+.005*medo*d*4.+.014*golpe;vec3 x=cor(u);if(ca*length(q)*res.x>.35){x.r=cor(u+q*ca*2.).r;x.b=cor(u-q*ca*2.).b;}
  vec2 px=1./res;vec3 n1=textureLod(c,u+vec2(0.,px.y),0.).rgb,n2=textureLod(c,u-vec2(0.,px.y),0.).rgb,n3=textureLod(c,u+vec2(px.x,0.),0.).rgb,n4=textureLod(c,u-vec2(px.x,0.),0.).rgb,mn=min(x,min(min(n1,n2),min(n3,n4))),mx=max(x,max(max(n1,n2),max(n3,n4)));x=clamp(x+(x*4.-n1-n2-n3-n4)*nit*.25,mn,mx);
  x*=texelFetch(e,ivec2(0),0).r*br*(cv>.5?1.5:1.);x*=1.-d*(.55+medo*1.1);
  x=agx(x);float L=dot(x,vec3(.2126,.7152,.0722));x=pow(max(x*vec3(1.035,1.01,.985)+vec3(-.012,-.008,.0),0.),vec3(1.16));x=max(L+(x-L)*1.32,0.);
  x=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*x;x=clamp(x,0.,1.);
  float g=dot(x,vec3(.3,.59,.11));x+=(1.-smoothstep(0.,.35,g))*vec3(-.004,.002,.011);x=mix(x,vec3(g)*vec3(1.04,.98,.93),medo*.55);
  if(cv>.5){g=pow(g,.8)*1.25;x=vec3(g*.72,g,g*.8)*(.86+.14*sin(u.y*res.y*1.5))+.02;x*=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);}
  float n=h(u*res*.5+fract(t)*91.)-h(u*res*.5+fract(t)*37.+11.);x+=n*.5*(.016+.04*fita+.09*medo+cv*.1)*(1.-g*.6);x.r+=golpe*.1;gl_FragColor=vec4(x+(ign(gl_FragCoord.xy,t*60.)-.5)/255.,1.);}`);
    this.FX = this.mF.uniforms; this.ex = [0, 1].map(() => this.rt(1, 1, NE)); this.sondas();
  }
  rt(w, h, f = LI, o = {}) { const r = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: HF, minFilter: f, magFilter: f, depthBuffer: false, generateMipmaps: false, ...o }); return r }
  tamanho(w, h, op) { // alvos na resolução da tela
    Object.assign(this.op, op); const o = this.op; for (const r of this.saida || []) r.dispose();
    this.h = [0, 1].map(() => this.rt(w, h)); this.rb = this.rt(w >> 2, h >> 2, LI, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mb = this.rt(w, h);
    this.tm = this.rt(w / 32, h / 32, NE); this.nm = this.rt(w / 32, h / 32); this.b = []; for (let i = 0, a = w >> 1, b = h >> 1; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.b.push(this.rt(a, b, LI, R11)) }
    this.saida = [this.rb, ...this.h, this.mb, this.tm, this.nm, ...this.b]; this.w = w; this.H = h; this.u.res.value.set(w, h); G.uSaida.value.set(1 / w, 1 / h); G.uSomb.value = o.somb || [5, 8]; this.corte = true; this.interno(o.escala);
  }
  interno(e) { // alvos da cena: podem mudar durante o jogo sem perder o histórico
    const w = this.w, h = this.H, iw = Math.max(2, Math.round(w * e / 2) * 2), ih = Math.max(2, Math.round(h * e / 2) * 2); if (this.cena1 && iw === this.iw && ih === this.ih) return; for (const r of this.cena1 || []) r.dispose(); this.dz?.dispose();
    const dz = this.dz = new THREE.DepthTexture(iw, ih, THREE.UnsignedIntType); dz.minFilter = dz.magFilter = NE; this.pre = this.rt(iw, ih, NE, { depthBuffer: true, depthTexture: dz }); this.hdr = this.rt(iw, ih, NE, { depthBuffer: true, depthTexture: dz });
    this.z = this.rt(iw / 2, ih / 2, NE, { type: this.R.extensions.has('EXT_color_buffer_float') ? FL : HF, format: THREE.RedFormat }); this.a1 = this.rt(iw / 2, ih / 2, NE); this.a2 = this.rt(iw / 2, ih / 2, NE); this.vol = this.rt(iw / 2, ih / 2, LI, R11); this.vol2 = this.rt(iw / 2, ih / 2, LI, R11);
    this.cena1 = [this.pre, this.hdr, this.z, this.a1, this.a2, this.vol, this.vol2]; this.iw = iw; this.ih = ih; this.u.ir.value.set(iw, ih); this.mip = Math.log2(iw / w) - .35;
  }
  passo(m, alvo, u) { if (u) for (const k in u) m.uniforms[k].value = u[k]; this.q.material = m; this.R.setRenderTarget(alvo); this.R.render(this.qs, this.qc) }

  /* Sondas: a própria cena, em HDR, vira a luz ambiente e o reflexo de longe */
  sondas() {
    this.cubo = new THREE.WebGLCubeRenderTarget(128, { type: HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cc = new THREE.CubeCamera(.1, 600, this.cubo); this.cc.coordinateSystem = this.R.coordinateSystem; this.cc.updateCoordinateSystem(); this.pm = new THREE.PMREMGenerator(this.R);
    this.atlas = this.rt(1152, 512, LI); this.atlas.texture.mapping = THREE.CubeUVReflectionMapping; this.atlas.texture.name = 'sondas'; this.onde = [[-27, 2.6, 7], [0, 1.7, 8], [-.5, 1.7, -3.4]]; this.fila = []; this.esq = [1, 1, 1]; this.mS = pas({ c: { value: null }, al: { value: 1 } }, 'uniform sampler2D c;uniform float al;void main(){gl_FragColor=vec4(min(textureLod(c,v,0.).rgb,vec3(60.)),al);}', { transparent: true, blending: THREE.NormalBlending });
  }
  pedeSondas(quais = [2, 1, 0]) { this.fila = quais.map(k => ({ k, f: 0 })) }
  sonda1(lista) { // desenha uma face por quadro
    const j = this.fila[0], R = this.R; if (!j) return; if (j.f < 6) { const o = this.onde[j.k], esc = lista.filter(x => x.visible); esc.forEach(x => x.visible = false); this.cc.position.set(...o); this.cc.updateMatrixWorld(); const fc = this.cc.children[j.f]; G.uTela.value = 0; G.uIV.value.copy(fc.matrixWorld); G.uPassos.value = 0; R.autoClear = false; R.setClearColor(0, 1); R.setRenderTarget(this.cubo, j.f); R.clear(); const g = this.cubo.texture.generateMipmaps; this.cubo.texture.generateMipmaps = j.f === 5; R.render(this.cena, this.cc.children[j.f]); this.cubo.texture.generateMipmaps = g; esc.forEach(x => x.visible = true); j.f++; return }
    if (j.f === 6) { this.pmr = this.pm.fromCubemap(this.cubo.texture, this.pmr); j.a = 0; j.f++ }
    j.a++; const n = this.sondaDireta ? 1 : 6; const a = this.atlas; a.viewport.set(j.k * 384, 0, 384, 512); a.scissor.set(j.k * 384, 0, 384, 512); a.scissorTest = true; this.passo(this.mS, a, { c: this.pmr.texture, al: 1 / (n - j.a + 1) }); if (j.a >= n) { this.fila.shift(); this.aoFim?.(j.k) }
  }
  prontas(lista) { this.sondaDireta = true; for (let r = 0; r < 2; r++) { this.pedeSondas([0, 1, 2]); let i = 0; while (this.fila.length && i++ < 60) this.sonda1(lista) } this.sondaDireta = false; this.cena.environment = this.atlas.texture }

  avulso(cena, cam, alvo, estudio) { const R = this.R; cam.updateMatrixWorld(); G.uTela.value = estudio ? -1 : 0; G.uIV.value.copy(cam.matrixWorld); R.autoClear = true; R.setClearColor(0, 1); R.setRenderTarget(alvo); R.render(cena, cam); R.setRenderTarget(null); G.uTela.value = 0 }

  desenha(cam, dt, o) {
    const R = this.R, S = this.cena, u = this.u, op = this.op; this.fr++; if (this.ultC !== cam) { this.corte = true; this.ultC = cam } if (!this.fr || this.corte) this.fr = this.fr || 1;
    R.autoClear = false; const esconde = [], movel = []; cam.updateMatrixWorld(); S.updateMatrixWorld();
    // registra objetos novos e separa quem não entra no pré-passe
    S.traverseVisible(x => { if (!x.isMesh && !x.isLine && !x.isPoints) return; if (!x.isMesh || x.material.transparent || x.userData.ceu) { esconde.push(x); return } if (!x.userData.pm) { x.userData.pm = x.matrixWorld.clone(); const pre = this.PRE; x.onBeforeRender = (r, s, c, g, m) => { if (m === pre) { pre.side = x.material.side; pre.uniforms.uPM.value = x.userData.pm; pre.uniformsNeedUpdate = true } } } movel.push(x) });
    // tremor de meio pixel, sequência de Halton
    const N = this.iw / this.w < .62 ? 24 : this.iw / this.w < .85 ? 16 : 8, hl = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0 } return r }, k = this.fr % N + 1, jx = hl(k, 2) - .5, jy = hl(k, 3) - .5, pj = cam.projectionMatrix, limpa = pj.clone();
    if (this.corte) this.pv.multiplyMatrices(limpa, cam.matrixWorldInverse); this.vp.multiplyMatrices(limpa, cam.matrixWorldInverse); this.ivp.copy(this.vp).invert(); if (this.corte) for (const x of movel) x.userData.pm.copy(x.matrixWorld);
    pj.elements[8] -= jx * 2 / this.iw; pj.elements[9] -= jy * 2 / this.ih; cam.projectionMatrixInverse.copy(pj).invert(); this.pj.copy(pj); u.nf.value.set(cam.near, cam.far);
    G.uFr.value = this.fr % 64; G.uIV.value.copy(cam.matrixWorld); G.uProj.value.copy(pj); G.uPVPw.value.copy(this.pv); G.uRes.value.set(1 / this.iw, 1 / this.ih, this.iw, this.ih); G.uPassos.value = this.corte ? 0 : op.passos;
    // 1. pré-passe
    esconde.forEach(x => x.visible = false); S.overrideMaterial = this.PRE; R.setRenderTarget(this.pre); R.setClearColor(0, 0); R.clear(true, true, false); R.render(S, cam); S.overrideMaterial = null; esconde.forEach(x => x.visible = true);
    this.passo(this.mZ, this.z, { d: this.dz });
    // 2. oclusão e contato
    const ls = this.luzes.filter(l => l.intensity > .01), L = this.mAO.uniforms.L.value; for (let i = 0; i < NL; i++) { const l = ls[i]; if (l) { const p = V3().setFromMatrixPosition(l.matrixWorld).applyMatrix4(cam.matrixWorldInverse); L[i].set(p.x, p.y, p.z, l.intensity) } else L[i].set(0, 0, 0, 0) }
    this.passo(this.mAO, this.a1, { z: this.z.texture, n: this.pre.texture, fat: op.ao }); this.passo(this.mAB, this.a2, { a: this.a1.texture });
    // 3. ar iluminado
    if (op.vol) { const m = this.mVol.uniforms; this.vols.forEach((l, i) => { const p = V3().setFromMatrixPosition(l.matrixWorld), d = l.isSpotLight ? V3().setFromMatrixPosition(l.target.matrixWorld).sub(p).normalize() : V3(); m.P.value[i].set(p.x, p.y, p.z, l.distance || 40); m.D.value[i].set(d.x, d.y, d.z, l.isSpotLight ? Math.cos(l.angle) : -2); const kv = l.isSpotLight ? 1 : .3; m.C.value[i].set(l.color.r * l.intensity * kv, l.color.g * l.intensity * kv, l.color.b * l.intensity * kv, l.intensity > .01 ? 1 : 0); if (i < 4) { m['S' + i].value = l.castShadow && l.shadow.map ? l.shadow.map.texture : preto; if (l.castShadow) m.SM.value[i].copy(l.shadow.matrix) } }); this.passo(this.mVol, this.vol, { z: this.z.texture, dens: o.dens, passos: op.vol }); this.passo(this.mVB, this.vol2, { a: this.vol.texture }) }
    // 4. cena
    G.uTela.value = 1; G.uMip.value = this.mip; G.uAO.value = this.a2.texture; G.uZ.value = this.z.texture; G.uVol.value = op.vol ? this.vol2.texture : zero; const hi = this.fr & 1, ant = this.h[1 - hi], novo = this.h[hi]; G.uHist.value = ant.texture; G.uHistB.value = this.rb.texture; G.uHistLod.value = op.passos ? 1 : 0;
    R.setRenderTarget(this.hdr); R.clear(true, false, false); R.render(S, cam); G.uTela.value = 0; G.uMip.value = 0;
    pj.copy(limpa); cam.projectionMatrixInverse.copy(limpa).invert();
    // 5. acúmulo temporal na resolução da tela
    const mt = this.mT.uniforms; mt.jt.value.set(-jx, -jy).multiplyScalar(-1); this.passo(this.mT, novo, { c: this.hdr.texture, g: this.pre.texture, d: this.dz, h: ant.texture, corte: this.corte ? 1 : 0, nit: Math.min(5, 1.7 / Math.pow(this.iw / this.w, 1.8)) });
    // 6. borrão de movimento, obturador de 1/100 s
    if (op.mb && !o.cv && !this.corte) { this.passo(this.mTM, this.tm, { g: this.pre.texture, k: V2(1 / this.tm.width, 1 / this.tm.height) }); this.passo(this.mNM, this.nm, { g: this.tm.texture }); this.passo(this.mMB, this.mb, { c: novo.texture, g: this.pre.texture, z: this.z.texture, n: this.nm.texture, ob: Math.min(1, .01 * op.mb / Math.max(dt, .004)) }) } else this.passo(this.mCop, this.mb, { c: novo.texture });
    // 7. chuva e poeira, com borda macia contra os objetos
    G.uIV.value.copy(cam.matrixWorld); R.setRenderTarget(this.mb); R.render(this.cenaFx, cam);
    // 8. brilho e exposição
    this.passo(this.mBD, this.rb, { c: this.mb.texture, kr: 1 }); let s = this.rb.texture; this.b.forEach((b, i) => { if (i) this.passo(this.mBD, b, { c: s, kr: 0 }); else this.passo(this.mCop, b, { c: s }); s = b.texture }); const e = this.ex[hi], ea = this.ex[1 - hi]; this.passo(this.mEx, e, { c: this.b[2].texture, a: ea.texture, k: this.corte ? 1 : 1 - Math.exp(-dt * 1.6) }); if (op.brilho) for (let i = 4; i > 0; i--)this.passo(this.mBU, this.b[i - 1], { c: this.b[i].texture, r: 1 });
    // 9. filme
    this.passo(this.mF, null, { c: this.mb.texture, b: this.b[0].texture, e: e.texture, cv: o.cv ? 1 : 0, nb: op.brilho ? .055 / 3 : 0, nit: .25 + .75 * (1 - Math.min(1, this.iw / this.w)) });
    this.pv.copy(this.vp); for (const x of movel) x.userData.pm.copy(x.matrixWorld); this.corte = false; this.nMalhas = movel.length;
  }
}
