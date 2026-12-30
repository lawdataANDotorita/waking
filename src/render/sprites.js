import * as THREE from 'three';

export const SHAPE = { glow: 0, bolt: 1, ring: 2, shard: 3, orb: 4, flare: 5, beam: 6, line: 7 };

// One draw call for every light, shot, spark and splinter.
export class Sprites {
  constructor(cap = 4000) {
    this.cap = cap; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aPos = attr('aPos', 4); this.aSize = attr('aSize', 4); this.aCol = attr('aCol', 4);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aPos,aSize,aCol; varying vec2 q; varying vec4 c; varying float sh; varying float asp;
        void main(){ q=position.xy; c=aCol; sh=aSize.w; asp=aSize.y/aSize.x; float s=sin(aPos.w),k=cos(aPos.w); vec2 p=position.xy*aSize.xy; p=vec2(p.x*k-p.y*s,p.x*s+p.y*k);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(aPos.xyz+vec3(p,0.),1.); }`,
      // rgb is added light; alpha darkens what is behind, which keeps shots readable on bright skies
      fragmentShader: `varying vec2 q; varying vec4 c; varying float sh; varying float asp;
        void main(){ float r=length(q),i=0.,core=0.,dark=0.; float s=floor(sh+.5);
          if(s<.5){ i=pow(max(0.,1.-r),2.2); }
          else if(s<1.5){ float x=q.x/(.95-.35*q.y); float b=exp(-x*x*9.)*smoothstep(1.,.55,q.y)*smoothstep(-1.,.7,q.y); i=b*.9; core=exp(-x*x*42.)*smoothstep(.9,.45,q.y)*smoothstep(-.7,.6,q.y); dark=b*.55; }
          else if(s<2.5){ i=smoothstep(.09,.0,abs(r-.88)); }
          else if(s<3.5){ float d=abs(q.x)*1.5+abs(q.y); i=smoothstep(1.,.8,d)*(.45+.55*step(0.,q.x)); }
          else if(s<4.5){ i=pow(max(0.,1.-r),1.6)*1.1; core=smoothstep(.42,.25,r); dark=smoothstep(.8,.3,r)*.6; float rg=smoothstep(.07,.0,abs(r-.62)); i+=rg*.8; }
          else if(s<5.5){ float a=max(0.,1.-abs(q.x))*exp(-abs(q.y)*26.)+max(0.,1.-abs(q.y))*exp(-abs(q.x)*26.); i=a+pow(max(0.,1.-r),4.)*1.4; core=pow(max(0.,1.-r*3.),2.); }
          else if(s<6.5){ float x=abs(q.x); i=exp(-x*x*7.)*(1.-x)*1.3; core=smoothstep(.24,.1,x)*.75; dark=.5*(1.-x); }
          else { i=smoothstep(1.,.2,abs(q.x))*(.55+.45*step(.5,fract(q.y*asp*.12))); }
          vec3 col=c.rgb*i*c.a+mix(c.rgb,vec3(1.),.72)*core*c.a*1.6;
          gl_FragColor=vec4(col,dark*c.a); }`,
    }));
    this.mesh.frustumCulled = false;
  }
  begin() { this.n = 0; }
  add(shape, x, y, z, sx, sy, rot, col, a = 1, gain = 1) {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4, P = this.aPos.array, S = this.aSize.array, C = this.aCol.array;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = rot;
    S[i] = sx; S[i + 1] = sy; S[i + 2] = 0; S[i + 3] = shape;
    C[i] = col.r * gain; C[i + 1] = col.g * gain; C[i + 2] = col.b * gain; C[i + 3] = a;
  }
  end() {
    this.mesh.geometry.instanceCount = this.n;
    for (const a of [this.aPos, this.aSize, this.aCol]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}

export class Particles {
  constructor(cap = 2600) { this.cap = cap; this.list = []; }
  spawn(o) { if (this.list.length < this.cap) this.list.push({ g: 0, drag: 0, rot: 0, spin: 0, life: 1, age: 0, size: 0.1, gain: 1, shape: SHAPE.glow, grow: 0, sy: 1, z: 0, vz: 0, ...o }); }
  burst(n, f) { for (let i = 0; i < n; i++) this.spawn(f(i)); }
  update(dt, onSplash) {
    let k = 0;
    for (const p of this.list) {
      p.age += dt; if (p.age >= p.life) continue;
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      if (p.y < 0.02 && p.vy < 0) { if (p.splash) onSplash(p); continue; }
      this.list[k++] = p;
    }
    this.list.length = k;
  }
  draw(s) {
    for (const p of this.list) {
      const t = p.age / p.life, z = p.size * (1 + p.grow * t);
      let a = p.shape === SHAPE.ring ? (1 - t) : Math.min(1, (1 - t) * 1.8);
      if (p.shape === SHAPE.shard) a *= 0.35 + 0.65 * Math.abs(Math.sin(p.rot * 1.7));
      s.add(p.shape, p.x, p.y, p.z, z, z * p.sy, p.rot, p.col, a * (p.a ?? 1), p.gain);
    }
  }
}
