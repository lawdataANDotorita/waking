import * as THREE from 'three';

export const LIGHTS = 12, RIPPLES = 10;

export class Water {
  constructor(normalMap) {
    this.lights = Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, -99, 0, 0));
    this.lightCol = Array.from({ length: LIGHTS }, () => new THREE.Color(0));
    this.ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 99, 0));
    this.nextRipple = 0;
    this.u = {
      tN: { value: normalMap }, tRefl: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uAlarm: { value: 0 },
      uDeep: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uLine: { value: new THREE.Color() }, uChop: { value: 1 },
      uL: { value: this.lights }, uLC: { value: this.lightCol }, uR: { value: this.ripples },
    };
    const g = new THREE.PlaneGeometry(900, 460); g.rotateX(-Math.PI / 2); g.translate(0, 0, -208);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `
      varying vec3 w; uniform sampler2D tN,tRefl; uniform vec2 uRes; uniform float uTime,uAlarm,uChop; uniform vec3 uDeep,uFog,uLine;
      uniform vec4 uL[${LIGHTS}]; uniform vec3 uLC[${LIGHTS}]; uniform vec4 uR[${RIPPLES}];
      void main(){
        vec3 V = cameraPosition-w; float dist=length(V); V/=dist;
        vec3 a = texture2D(tN, w.xz*vec2(.035,.06)+vec2(uTime*.012,uTime*.017)).rgb;
        vec3 b = texture2D(tN, w.xz*vec2(.09,.13)+vec2(-uTime*.021,uTime*.026)).rgb;
        vec2 s = (a.rg-.5)*1.1+(b.rg-.5)*.8;
        float ring=0.;
        for(int i=0;i<${RIPPLES};i++){ vec4 r=uR[i]; if(r.z>3.) continue; vec2 d=(w.xz-r.xy)*vec2(1.,.8); float l=length(d)+.001;
          float k=r.z*3.4; float e=exp(-pow((l-k)*1.3,2.))*exp(-r.z*1.3)*r.w; s+=d/l*sin((l-k)*5.)*e*1.2; ring+=e*smoothstep(.35,.0,abs(l-k)); }
        s *= uChop*22./(22.+dist*.55);
        vec3 n = normalize(vec3(s.x*.5,1.,s.y*.5));
        vec2 uv = gl_FragCoord.xy/uRes;
        vec2 o = vec2(s.x*.045, -abs(s.y)*.05-.002);
        vec3 refl = texture2D(tRefl,uv+o).rgb*.5+texture2D(tRefl,uv+o*1.9).rgb*.3+texture2D(tRefl,uv+o*3.1).rgb*.2;
        float fr = .05+.95*pow(1.-max(dot(n,V),0.),4.);
        vec3 col = mix(uDeep, refl, clamp(fr*1.15+.16,0.,1.));
        // Lamp light breaking up on the swell.
        for(int i=0;i<${LIGHTS};i++){ if(uL[i].w<=0.) continue; vec3 L=uL[i].xyz-w; float d2=dot(L,L); L/=sqrt(d2);
          vec3 H=normalize(L+V); float sp=pow(max(dot(normalize(vec3(s.x*.34,1.,s.y*.6)),H),0.),260.);
          col += uLC[i]*uL[i].w*(sp*2.2+.55/(1.+d2*.5)); }
        float hgt=a.b*.6+b.b*.4; float c=hgt*11.; float fw=max(fwidth(c),.01); float ln=1.-smoothstep(fw*.5,fw*1.7,abs(fract(c)-.5));
        col += uLine*ln*.075*smoothstep(1.2,.1,fw);
        col += uLine*ring*.35;
        float fog=1.-exp(-max(dist-30.,0.)*.007);
        vec3 fc=mix(uFog,vec3(dot(uFog,vec3(.4)))*vec3(1.,.07,.05),uAlarm*.93);
        col = mix(col,fc*.95,fog*.85);
        gl_FragColor=vec4(col,1.);
      }`,
    }));
    this.mesh.frustumCulled = false;
  }
  ripple(x, amp = 1, z = 0) { this.ripples[this.nextRipple++ % RIPPLES].set(x, z, 0, amp); }
  blend(p, k) {
    this.u.uDeep.value.lerp(p.deep, k); this.u.uFog.value.lerp(p.horizon, k); this.u.uLine.value.lerp(p.line, k);
    this.u.uChop.value += ((p.storm ? 1.7 : 1) - this.u.uChop.value) * k;
  }
  update(dt, t) { this.u.uTime.value = t; for (const r of this.ripples) r.z += dt; }
}
