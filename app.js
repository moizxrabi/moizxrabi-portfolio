/* ═══════════════════════════════════════════════
   MOIZ® — interactions + WebGL sculpture
   ═══════════════════════════════════════════════ */
(function () {
  'use strict';
  var d = document, w = window;
  var reduced = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = w.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ── entrance curtain ── */
  var curtain = d.getElementById('curtain');
  var count = d.getElementById('curtainCount');
  if (curtain && !reduced) {
    var n = 0, started = performance.now();
    (function tick(now) {
      n = Math.min(100, Math.floor((now - started) / 7.5));
      if (count) count.textContent = (n < 10 ? '0' : '') + n;
      if (n < 100) requestAnimationFrame(tick);
      else setTimeout(function () { curtain.classList.add('done'); }, 120);
    })(started);
  } else if (curtain) {
    curtain.classList.add('done');
  }

  /* ── header, menu, scrollspy, progress ── */
  var hdr = d.getElementById('top');
  var burger = d.getElementById('burger');
  var menu = d.getElementById('menu');
  var bar = d.getElementById('progressBar');
  var links = [].slice.call(menu.querySelectorAll('a[href^="#"]'));

  function onScroll() {
    var y = w.scrollY || d.documentElement.scrollTop;
    hdr.classList.toggle('solid', y > 40);
    var max = Math.max(1, d.documentElement.scrollHeight - w.innerHeight);
    if (bar) bar.style.width = (Math.min(1, y / max) * 100).toFixed(2) + '%';
  }
  w.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function closeMenu() {
    burger.setAttribute('aria-expanded', 'false');
    menu.classList.remove('open');
  }
  burger.addEventListener('click', function () {
    var open = burger.getAttribute('aria-expanded') !== 'true';
    burger.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  });
  links.forEach(function (a) { a.addEventListener('click', closeMenu); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); });
      }
    });
  }, { rootMargin: '-42% 0px -50% 0px' });
  ['home', 'work', 'about', 'craft', 'contact'].forEach(function (id) {
    var s = d.getElementById(id);
    if (s) spy.observe(s);
  });

  var reveal = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
    });
  }, { threshold: 0.1 });
  d.querySelectorAll('.rv').forEach(function (el) { reveal.observe(el); });

  /* ── magnetic buttons + artwork parallax ── */
  if (finePointer && !reduced) {
    d.querySelectorAll('.btn').forEach(function (btn) {
      btn.addEventListener('pointerenter', function () { btn.style.transition = 'transform .12s ease-out,background .35s,color .35s,border-color .35s'; });
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.16;
        var y = (e.clientY - r.top - r.height / 2) * 0.26;
        btn.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      }, { passive: true });
      btn.addEventListener('pointerleave', function () {
        btn.style.transition = '';
        btn.style.transform = '';
      });
    });
  }

  d.querySelectorAll('.shot').forEach(function (shot) {
    shot.addEventListener('pointermove', function (e) {
      var r = shot.getBoundingClientRect();
      shot.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      shot.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    }, { passive: true });
    shot.addEventListener('pointerleave', function () {
      shot.style.setProperty('--px', '0');
      shot.style.setProperty('--py', '0');
    });
  });

  /* ── Three.js centerpiece ── */
  var canvas = d.getElementById('stage');
  if (!w.THREE || !canvas) return;

  var T = w.THREE, scene, camera, renderer, root, sculpt, wires, glow;
  var mx = 0, my = 0, smx = 0, smy = 0, energy = 0, running = true;
  var compact = w.innerWidth < 760;

  var vertexShader = [
    'uniform float uTime; uniform float uAmp; uniform vec2 uMouse;',
    'varying vec3 vNormal; varying vec3 vView; varying float vDisp; varying vec3 vPos;',
    'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}',
    'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}',
    'float snoise(vec3 v){',
    '  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);',
    '  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);',
    '  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g;',
    '  vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);',
    '  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;',
    '  i=mod289(i);',
    '  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))',
    '    +i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));',
    '  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;',
    '  vec4 j=p-49.0*floor(p*ns.z*ns.z);',
    '  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);',
    '  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy;',
    '  vec4 h=1.0-abs(x)-abs(y);',
    '  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);',
    '  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0;',
    '  vec4 sh=-step(h,vec4(0.0));',
    '  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
    '  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y);',
    '  vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);',
    '  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));',
    '  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;',
    '  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);',
    '  m=m*m; return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));',
    '}',
    'float disp(vec3 dir){',
    '  float t=uTime*0.23;',
    '  float n1=snoise(dir*1.5+vec3(t,t*0.7,-t*0.5));',
    '  float n2=snoise(dir*3.1-vec3(t*0.8,-t*0.6,t*0.4))*0.34;',
    '  float n3=sin(dir.y*5.0+uTime*0.85)*0.07;',
    '  return (n1+n2+n3)*0.25*uAmp*(1.0+length(uMouse)*0.3);',
    '}',
    'void main(){',
    '  float R=length(position); vec3 dir=normalize(position);',
    '  float d=disp(dir); vec3 p=dir*(R+d);',
    '  vec3 up=abs(dir.y)<0.99?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0);',
    '  vec3 T=normalize(cross(dir,up)); vec3 B=cross(dir,T);',
    '  float e=0.02; vec3 dT=normalize(dir+T*e); vec3 dB=normalize(dir+B*e);',
    '  vec3 pT=dT*(R+disp(dT)); vec3 pB=dB*(R+disp(dB));',
    '  vec3 n=normalize(cross(pT-p,pB-p));',
    '  vec4 mv=modelViewMatrix*vec4(p,1.0);',
    '  vNormal=normalize(normalMatrix*n); vView=normalize(-mv.xyz);',
    '  vDisp=d; vPos=p; gl_Position=projectionMatrix*mv;',
    '}'
  ].join('\n');

  var fragmentShader = [
    'uniform float uTime;',
    'varying vec3 vNormal; varying vec3 vView; varying float vDisp; varying vec3 vPos;',
    'vec3 irid(float t){',
    '  return 0.55+0.45*cos(6.28318*(t+vec3(0.0,0.33,0.67)));',
    '}',
    'void main(){',
    '  vec3 N=normalize(vNormal); vec3 V=normalize(vView);',
    '  vec3 L=normalize(vec3(-0.55,0.8,0.75));',
    '  vec3 L2=normalize(vec3(0.85,-0.25,0.45));',
    '  float fres=pow(1.0-max(dot(N,V),0.0),2.3);',
    '  float diff=max(dot(N,L),0.0); float diff2=max(dot(N,L2),0.0);',
    '  float spec=pow(max(dot(reflect(-L,N),V),0.0),44.0);',
    '  float spec2=pow(max(dot(reflect(-L2,N),V),0.0),22.0);',
    '  vec3 base=mix(vec3(0.035,0.032,0.045),vec3(0.16,0.12,0.18),diff);',
    '  vec3 spectrum=irid(vDisp*1.7+fres*0.7+vPos.y*0.07+uTime*0.035);',
    '  spectrum=mix(spectrum,vec3(1.0,0.29,0.11),0.28);',
    '  vec3 col=base+spectrum*fres*1.2+vec3(0.55,0.36,1.0)*diff2*0.2',
    '    +vec3(1.0,0.93,0.84)*spec*0.75+vec3(1.0,0.29,0.11)*spec2*0.45;',
    '  col=col/(col+vec3(0.85)); col=pow(col,vec3(0.92));',
    '  gl_FragColor=vec4(col,1.0);',
    '}'
  ].join('\n');

  function radialTexture(stops) {
    var c = d.createElement('canvas');
    c.width = c.height = 256;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return new T.CanvasTexture(c);
  }

  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: !compact, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(w.devicePixelRatio || 1, compact ? 1.4 : 1.8));
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 8.4;
    root = new T.Group();
    scene.add(root);

    // soft aura behind sculpture
    glow = new T.Sprite(new T.SpriteMaterial({
      map: radialTexture([[0, 'rgba(255,74,28,.55)'], [0.38, 'rgba(139,92,255,.22)'], [1, 'rgba(0,0,0,0)']]),
      blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9
    }));
    glow.scale.set(8.5, 8.5, 1);
    glow.position.z = -2.2;
    root.add(glow);

    // morphing iridescent form
    var detail = compact ? 16 : 26;
    sculpt = new T.Mesh(
      new T.IcosahedronGeometry(1.72, detail),
      new T.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uAmp: { value: 1 }, uMouse: { value: new T.Vector2() } },
        vertexShader: vertexShader,
        fragmentShader: fragmentShader
      })
    );
    root.add(sculpt);

    // geometric cages & orbital rings
    wires = [];
    var cage1 = new T.Mesh(
      new T.IcosahedronGeometry(2.32, 1),
      new T.MeshBasicMaterial({ color: 0xF4F1EA, wireframe: true, transparent: true, opacity: 0.09, depthWrite: false })
    );
    var cage2 = new T.Mesh(
      new T.OctahedronGeometry(2.78, 1),
      new T.MeshBasicMaterial({ color: 0xFF4A1C, wireframe: true, transparent: true, opacity: 0.14, depthWrite: false })
    );
    var ring1 = new T.Mesh(
      new T.TorusGeometry(2.95, 0.008, 6, 140),
      new T.MeshBasicMaterial({ color: 0xFFC857, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false })
    );
    ring1.rotation.set(1.1, 0.35, 0.2);
    var ring2 = new T.Mesh(
      new T.TorusGeometry(3.45, 0.006, 6, 140),
      new T.MeshBasicMaterial({ color: 0x22D3EE, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false })
    );
    ring2.rotation.set(0.45, 1.1, -0.3);
    wires.push(cage1, cage2, ring1, ring2);
    wires.forEach(function (m) { root.add(m); });

    // stardust
    var pCount = compact ? 150 : 380;
    var pos = new Float32Array(pCount * 3), col = new Float32Array(pCount * 3);
    var pal = [0x8B5CFF, 0x22D3EE, 0xFF4A1C, 0xFFC857, 0xF4F1EA];
    var cc = new T.Color();
    for (var i = 0; i < pCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 22;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 3;
      cc.setHex(pal[i % pal.length]);
      col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    }
    var pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    pg.setAttribute('color', new T.BufferAttribute(col, 3));
    var dust = new T.Points(pg, new T.PointsMaterial({
      size: 0.085, vertexColors: true, transparent: true, opacity: 0.72,
      map: radialTexture([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]),
      blending: T.AdditiveBlending, depthWrite: false
    }));
    scene.add(dust);

    function layout() {
      compact = w.innerWidth < 760;
      renderer.setSize(w.innerWidth, w.innerHeight, false);
      camera.aspect = w.innerWidth / w.innerHeight;
      camera.updateProjectionMatrix();
      if (reduced) render(0);
    }
    w.addEventListener('resize', layout);
    layout();

    w.addEventListener('pointermove', function (e) {
      var nx = e.clientX / w.innerWidth - 0.5;
      var ny = e.clientY / w.innerHeight - 0.5;
      energy = Math.min(1.2, energy + Math.hypot(nx - mx, ny - my) * 3.5);
      mx = nx; my = ny;
    }, { passive: true });

    function render(t) {
      var p = (w.scrollY || 0) / Math.max(1, d.documentElement.scrollHeight - w.innerHeight);
      p = Math.min(1, Math.max(0, p));
      smx += (mx - smx) * 0.06;
      smy += (my - smy) * 0.06;
      energy *= 0.95;

      var mid = !compact && w.innerWidth < 1200;
      var baseX = compact ? 0 : (mid ? 3.25 : 2.9);
      var baseY = compact ? -0.6 : 0.12;
      root.position.x += (baseX + p * 2.1 + smx * 0.42 - root.position.x) * 0.08;
      root.position.y += (baseY + p * 1.7 - smy * 0.3 - root.position.y) * 0.08;
      var baseScale = compact ? 0.68 : (mid ? 0.9 : 1);
      var s = baseScale * (1 - p * 0.4);
      root.scale.setScalar(s);
      root.rotation.y = t * 0.11 + smx * 0.35;
      root.rotation.x = -smy * 0.22;

      sculpt.material.uniforms.uTime.value = t;
      sculpt.material.uniforms.uAmp.value = 1 + energy * 0.35;
      sculpt.material.uniforms.uMouse.value.set(smx, smy);
      sculpt.rotation.y = t * 0.16;
      sculpt.rotation.z = t * 0.06;

      cage1.rotation.x = t * 0.14; cage1.rotation.y = -t * 0.11;
      cage2.rotation.x = -t * 0.09; cage2.rotation.z = t * 0.13;
      ring1.rotation.z = 0.2 + t * 0.18;
      ring2.rotation.y = 1.1 - t * 0.14;

      dust.rotation.y = t * 0.018 + smx * 0.12;
      dust.rotation.x = smy * 0.08;
      dust.position.y = p * 2.4;

      camera.position.x += (smx * 0.35 - camera.position.x) * 0.05;
      camera.position.y += (-smy * 0.28 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    }

    if (reduced) {
      w.addEventListener('scroll', function () { render(0); }, { passive: true });
      render(0);
    } else {
      (function loop(now) {
        if (running) render(now * 0.001);
        requestAnimationFrame(loop);
      })(0);
      d.addEventListener('visibilitychange', function () { running = !d.hidden; });
    }
  } catch (err) {
    canvas.style.display = 'none';
  }
})();
