import * as THREE from 'three';

const COLOURS = ['zenith', 'mid', 'horizon', 'cloud', 'line', 'orb'];

// Full-screen sky. Works in view-ray space so the water can mirror it exactly.
export class Sky {
  constructor(noise) {
    this.u = {
      tNoise: { value: noise }, uTime: { value: 0 }, uRect: { value: new THREE.Vector4() }, uCam: { value: new THREE.Vector3() },
      uFlip: { value: 1 }, uAlarm: { value: 0 }, uFlash: { value: 0 }, uHalo: { value: 1 },
      uOrbPos: { value: new THREE.Vector2() }, uOrbR: { value: 0 }, uOrbGain: { value: .6 }, uStars: { value: 1 }, uAurora: { value: 0 }, uStorm: { value: 0 },
    };
    for (const k of COLOURS) this.u['u_' + k] = { value: new THREE.Color() };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `
      varying vec2 vUv; uniform sampler2D tNoise; uniform vec4 uRect; uniform vec3 uCam;
      uniform float uTime,uFlip,uAlarm,uFlash,uHalo,uOrbR,uOrbGain,uStars,uAurora,uStorm; uniform vec2 uOrbPos;
      uniform vec3 u_zenith,u_mid,u_horizon,u_cloud,u_line,u_orb;
      float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        vec2 at = mix(uRect.xy, uRect.zw, vUv);
        vec2 p = (at - uCam.xy)/uCam.z; p.y *= uFlip;
        float y = max(p.y, 0.);
        vec3 col = mix(u_horizon, u_mid, smoothstep(0.,.24,y));
        col = mix(col, u_zenith, smoothstep(.16,.62,y));

        // Flowing leaded bands: warped noise cut into steps with a thin line on each step.
        float t = uTime*.0035;
        vec2 q = vec2(p.x*.42, y*.95);
        float w1 = texture2D(tNoise, q*.8+vec2(t,0.)).a - .5;
        float w2 = texture2D(tNoise, q*.6+vec2(-t*.7,.37)).g - .5;
        vec2 qq = q*vec2(.5,.95)+vec2(w1,w2)*.6+vec2(t*.6,0.); float f = texture2D(tNoise, qq).g*.7+texture2D(tNoise, qq*.6+.4).a*.3 + w2*.3;
        float grain = texture2D(tNoise, qq*2.+w1).r-.5;
        float cover = smoothstep(.36,.66,f)*mix(1.,.55,smoothstep(.3,.7,y))*smoothstep(.0,.16,y);
        float b = f*13.; float fb = fract(b), wd = max(fwidth(b), .004);
        float stepTone = (floor(b)+smoothstep(.0,.9,fb))/13.;
        col = mix(col, u_cloud*(.55+1.5*stepTone), cover*.8*(1.+grain*.9));
        float ln = 1.-smoothstep(wd*.35, wd*1.35, min(fb,1.-fb)); ln *= smoothstep(.6,.05,wd);
        col += u_line*ln*(.022+.075*cover)*smoothstep(.0,.08,y);

        col *= mix(.92,.44,smoothstep(.0,.36,y));
        // Stars.
        vec2 sp = p*vec2(34.,34.); vec2 id = floor(sp); float h = hash(id);
        vec2 off = vec2(hash(id+7.1),hash(id+3.7))*.7+.15; float d = length(fract(sp)-off);
        float tw = .65+.35*sin(uTime*(1.+h*2.)+h*40.);
        col += u_line*uStars*step(.72,h)*smoothstep(.05+.05*h*h,.0,d)*tw*1.4*(1.-cover*.85)*smoothstep(.06,.3,y);

        // Moon or sun, inside a drawn halo.
        vec2 o = p-uOrbPos; float r = length(o), a = atan(o.y,o.x);
        if(uOrbR>.0){
          float e = max(fwidth(r),.0008);
          col += u_orb*(.05*uOrbGain/(1.+pow(r/uOrbR,2.)*.5));
          float disc = smoothstep(uOrbR+e,uOrbR-e,r);
          float face = .82+.36*texture2D(tNoise,o*2.2+.3).r;
          col = mix(col, u_orb*uOrbGain*face, disc);
          float R = max(uOrbR*1.9,.085);
          float rings = smoothstep(e*1.6,0.,abs(r-R))+.6*smoothstep(e*1.4,0.,abs(r-R*1.09))+.8*smoothstep(e*1.6,0.,abs(r-R*1.55));
          float n = 36.; float seg = abs(fract(a/6.28318*n+uTime*.01)-.5);
          float petal = R*1.12+R*.38*sqrt(max(0.,1.-pow(seg*2.,2.)));
          rings += .55*smoothstep(e*1.6,0.,abs(r-petal));
          rings += .5*smoothstep(.035,.0,abs(seg-.0))*step(R*1.09,r)*step(r,R*1.3);
          col += u_line*rings*.26*uHalo*smoothstep(-.005,.02,p.y);
        }
        // Aurora curtains.
        if(uAurora>.0){
          vec3 au = vec3(0.);
          for(int i=0;i<3;i++){ float fi=float(i);
            float cx = p.x*(.5+.13*fi)+fi*.31+uTime*.006*(1.+fi*.4);
            float base = .16+.1*fi+.2*(texture2D(tNoise,vec2(cx*.55,fi*.21+uTime*.002)).r-.5);
            float ray = texture2D(tNoise,vec2(cx*3.1,fi*.4+y*.05)).g;
            float up = y-base; float c = smoothstep(-.012,.015,up)*exp(-max(up,0.)*(6.+4.*ray));
            au += c*(.25+1.1*ray*ray)*mix(vec3(.06,.85,.5),vec3(.5,.22,.95),clamp(up*3.6+fi*.12,0.,1.));
          }
          col += au*.5*uAurora;
        }
        // Lightning lights the cloud from behind.
        col += (u_line*(.25+1.6*cover*w1+cover*.6))*uFlash*.55;
        // Alarm: the whole sky bleeds red but keeps its drawing.
        float l = dot(col,vec3(.3,.55,.15)); l /= 1.+l*1.6;
        vec3 red = vec3(1.,.045,.04)*(l*1.05+.02)+vec3(.8,.3,.12)*l*l*.8;
        col = mix(col, red, uAlarm*.93);
        gl_FragColor = vec4(col,1.);
      }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -100;
  }
  // Moves the sky towards palette p by k (1 = at once).
  blend(p, k) {
    for (const c of COLOURS) this.u['u_' + c].value.lerp(p[c], k);
    const mix = (n, v) => { this.u[n].value += (v - this.u[n].value) * k; };
    this.u.uOrbPos.value.lerp(p.orbPos, k);
    mix('uOrbR', p.orbR); mix('uOrbGain', p.orbGain || 0.62); mix('uStars', p.stars); mix('uAurora', p.aurora); mix('uStorm', p.storm);
  }
}

// A tiny studio that turns the palette into reflections for the metalwork.
export function envFor(renderer, p) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { a: { value: p.zenith }, b: { value: p.horizon }, c: { value: p.deep }, o: { value: p.orb }, l: { value: p.cloud } },
    vertexShader: `varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);} `,
    fragmentShader: `varying vec3 d; uniform vec3 a,b,c,o,l; void main(){ vec3 n=normalize(d);
      vec3 col = n.y>0. ? mix(b*1.7,a*2.4+l*.5,smoothstep(0.,.8,n.y)) : mix(b*1.3,c*2.,smoothstep(0.,.25,-n.y));
      col += o*9.*smoothstep(.93,.985,dot(n,normalize(vec3(.55,.62,.6))));
      col += b*5.*smoothstep(.9,.98,dot(n,normalize(vec3(-.9,.25,.35))));
      gl_FragColor=vec4(col,1.);} `,
  })));
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02); g.dispose();
  return t.texture;
}
