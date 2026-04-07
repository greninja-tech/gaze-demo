// AGG Gaze Estimation — Frontend JS
// Three.js scenes + API integration

const API = '';  // empty = same origin

// ── Loader ───────────────────────────────────────────────────────────────────
window.addEventListener('load', () => {
  setTimeout(() => {
    const loader = document.getElementById('loader');
    loader.style.opacity = '0';
    setTimeout(() => loader.style.display = 'none', 500);
  }, 1200);
});

// ── Scroll Reveal ─────────────────────────────────────────────────────────────
const observer = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// ── Shared Three.js helpers ───────────────────────────────────────────────────

function createRenderer(canvas, alpha = true) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha });
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  r.setClearColor(0x000000, 0);
  return r;
}

function sphereMesh(radius, color, opacity = 1, wireframe = false) {
  const geo = new THREE.SphereGeometry(radius, 64, 64);
  const mat = new THREE.MeshPhongMaterial({
    color, opacity, transparent: opacity < 1, wireframe,
    depthWrite: opacity >= 1
  });
  return new THREE.Mesh(geo, mat);
}

function arrowMesh(dir, color, length = 1.0, headLen = 0.12) {
  const v = new THREE.Vector3(...dir).normalize();
  const origin = new THREE.Vector3(0, 0, 0);
  const arrow = new THREE.ArrowHelper(v, origin, length, color, headLen, 0.06);
  return arrow;
}

function addGlow(scene, color) {
  const light = new THREE.PointLight(color, 0.4, 3);
  scene.add(light);
  return light;
}

// ── 1. HERO CANVAS ────────────────────────────────────────────────────────────
(function() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;

  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 3.5);

  // Ambient + directional
  scene.add(new THREE.AmbientLight(0x222244, 1));
  const dLight = new THREE.DirectionalLight(0x00e5ff, 0.8);
  dLight.position.set(2, 3, 2);
  scene.add(dLight);

  // Unit sphere (wireframe)
  const sphere = sphereMesh(1.0, 0x0d1b2a, 0.6, false);
  scene.add(sphere);
  const wireframe = sphereMesh(1.01, 0x00e5ff, 0.07, true);
  scene.add(wireframe);

  // Axis rings
  function addRing(axis, color) {
    const geo = new THREE.TorusGeometry(1.0, 0.004, 8, 128);
    const mat = new THREE.MeshBasicMaterial({ color, opacity: 0.25, transparent: true });
    const ring = new THREE.Mesh(geo, mat);
    if (axis === 'x') ring.rotation.x = Math.PI / 2;
    if (axis === 'z') ring.rotation.y = Math.PI / 2;
    scene.add(ring);
  }
  addRing('x', 0x00e5ff);
  addRing('y', 0x39ff14);
  addRing('z', 0xff6b35);

  // Many gaze sample dots on sphere
  const dotGeo = new THREE.BufferGeometry();
  const dotCount = 120;
  const positions = new Float32Array(dotCount * 3);
  const colors = new Float32Array(dotCount * 3);
  for (let i = 0; i < dotCount; i++) {
    const yaw = (Math.random() - 0.5) * Math.PI * 0.7;
    const pitch = (Math.random() - 0.5) * Math.PI * 0.5;
    const x = Math.cos(pitch) * Math.sin(yaw);
    const y = Math.sin(pitch);
    const z = Math.cos(pitch) * Math.cos(yaw);
    positions[i*3]=x; positions[i*3+1]=y; positions[i*3+2]=z;
    const t = (yaw + Math.PI/2) / Math.PI; // 0..1
    colors[i*3]   = t * 0.2;
    colors[i*3+1] = 0.8 + t * 0.2;
    colors[i*3+2] = 1.0 - t * 0.5;
  }
  dotGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dotGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dotMat = new THREE.PointsMaterial({ size: 0.025, vertexColors: true, sizeAttenuation: true });
  scene.add(new THREE.Points(dotGeo, dotMat));

  // Center gaze arrow
  const arrow = arrowMesh([0, 0, 1], 0x00e5ff, 1.05, 0.14);
  scene.add(arrow);

  let isDragging = false, lastMouse = { x: 0, y: 0 };
  let rotX = 0.3, rotY = 0.0;
  const group = new THREE.Group();
  scene.add(group);
  group.add(sphere); group.add(wireframe);
  scene.children.forEach(c => { if (c.isArrowHelper) group.add(c); });

  canvas.addEventListener('mousedown', e => { isDragging = true; lastMouse = {x:e.clientX,y:e.clientY}; });
  canvas.addEventListener('mousemove', e => {
    if (!isDragging) return;
    rotY += (e.clientX - lastMouse.x) * 0.005;
    rotX += (e.clientY - lastMouse.y) * 0.005;
    lastMouse = {x:e.clientX, y:e.clientY};
  });
  canvas.addEventListener('mouseup', () => isDragging = false);

  function resize() {
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  let t = 0;
  function animate() {
    requestAnimationFrame(animate);
    t += 0.005;
    if (!isDragging) { rotY += 0.003; }
    const autoYaw   = Math.sin(t * 0.7) * 0.8;
    const autoPitch = Math.sin(t * 0.5) * 0.4;
    const dir = [
      Math.cos(autoPitch) * Math.sin(autoYaw),
      Math.sin(autoPitch),
      Math.cos(autoPitch) * Math.cos(autoYaw)
    ];
    arrow.setDirection(new THREE.Vector3(...dir).normalize());
    scene.rotation.x = rotX;
    scene.rotation.y = rotY;
    renderer.render(scene, camera);
  }
  animate();
})();


// ── 2. MAIN DEMO CANVAS ───────────────────────────────────────────────────────
const MainScene = (function() {
  const canvas = document.getElementById('main-canvas');
  if (!canvas) return {};

  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0.5, 3.2);

  scene.add(new THREE.AmbientLight(0x111133, 1.5));
  const dLight = new THREE.DirectionalLight(0xffffff, 0.5);
  dLight.position.set(3, 4, 3);
  scene.add(dLight);
  addGlow(scene, 0x00e5ff);

  // Sphere
  const sphereMesh_ = sphereMesh(1.0, 0x06090f, 0.85);
  scene.add(sphereMesh_);
  const wf = sphereMesh(1.01, 0x00e5ff, 0.06, true);
  scene.add(wf);

  // Equator rings
  function makeRing(color, opacity, rotX = 0, rotY = 0) {
    const geo = new THREE.TorusGeometry(1.0, 0.003, 8, 128);
    const mat = new THREE.MeshBasicMaterial({ color, opacity, transparent: true });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = rotX; m.rotation.y = rotY;
    scene.add(m);
  }
  makeRing(0x00e5ff, 0.2, Math.PI/2);
  makeRing(0x00e5ff, 0.1, 0, Math.PI/2);
  makeRing(0x00e5ff, 0.1);

  // Arrows
  let gtArrow  = arrowMesh([0,0,1], 0x00e5ff, 1.08, 0.14);
  let gpmArrow = arrowMesh([0.1,0,0.99], 0x39ff14, 1.08, 0.14);
  let fcArrow  = arrowMesh([-0.1,0,0.99], 0xff6b35, 1.08, 0.14);
  scene.add(gtArrow, gpmArrow, fcArrow);

  // End dots
  function makeDot(color, size = 0.055) {
    const geo = new THREE.SphereGeometry(size, 16, 16);
    const mat = new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.6 });
    return new THREE.Mesh(geo, mat);
  }
  const gtDot  = makeDot(0x00e5ff);
  const gpmDot = makeDot(0x39ff14);
  const fcDot  = makeDot(0xff6b35, 0.045);
  scene.add(gtDot, gpmDot, fcDot);

  // Arc between GT and GPM
  let arcGPM = null, arcFC = null;

  function makeArc(v1, v2, color) {
    const pts = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const s = new THREE.Vector3().lerpVectors(
        new THREE.Vector3(...v1),
        new THREE.Vector3(...v2), t
      ).normalize().multiplyScalar(1.02);
      pts.push(s);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, opacity: 0.5, transparent: true });
    return new THREE.Line(geo, mat);
  }

  let showSphere = true, showArrows = true;

  // Orbit controls (manual)
  let isDragging = false, lastMouse = {x:0,y:0};
  let rotX = 0.25, rotY = 0.0, zoom = 3.2;
  canvas.addEventListener('mousedown', e => { isDragging=true; lastMouse={x:e.clientX,y:e.clientY}; });
  canvas.addEventListener('mousemove', e => {
    if (!isDragging) return;
    rotY += (e.clientX - lastMouse.x) * 0.006;
    rotX += (e.clientY - lastMouse.y) * 0.006;
    rotX = Math.max(-Math.PI/2, Math.min(Math.PI/2, rotX));
    lastMouse = {x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('mouseup', () => isDragging = false);
  canvas.addEventListener('wheel', e => {
    zoom += e.deltaY * 0.005;
    zoom = Math.max(2.0, Math.min(5.0, zoom));
  });

  // Touch support
  canvas.addEventListener('touchstart', e => {
    isDragging=true;
    lastMouse={x:e.touches[0].clientX,y:e.touches[0].clientY};
  });
  canvas.addEventListener('touchmove', e => {
    if (!isDragging) return;
    rotY += (e.touches[0].clientX - lastMouse.x) * 0.006;
    rotX += (e.touches[0].clientY - lastMouse.y) * 0.006;
    lastMouse={x:e.touches[0].clientX,y:e.touches[0].clientY};
  });
  canvas.addEventListener('touchend', () => isDragging = false);

  function updateArrows(gt, gpm, fc) {
    scene.remove(gtArrow, gpmArrow, fcArrow);
    scene.remove(gtDot, gpmDot, fcDot);
    if (arcGPM) scene.remove(arcGPM);
    if (arcFC)  scene.remove(arcFC);

    const v = (arr) => new THREE.Vector3(...arr).normalize();

    gtArrow  = arrowMesh(gt,  0x00e5ff, 1.08, 0.14);
    gpmArrow = arrowMesh(gpm, 0x39ff14, 1.08, 0.14);
    fcArrow  = arrowMesh(fc,  0xff6b35, 1.08, 0.14);

    gtDot.position.copy(v(gt));
    gpmDot.position.copy(v(gpm));
    fcDot.position.copy(v(fc));

    arcGPM = makeArc(gt, gpm, 0x39ff14);
    arcFC  = makeArc(gt, fc,  0xff6b35);

    if (showArrows) {
      scene.add(gtArrow, gpmArrow, fcArrow);
      scene.add(arcGPM, arcFC);
    }
    scene.add(gtDot, gpmDot, fcDot);

    sphereMesh_.visible = showSphere;
    wf.visible = showSphere;
  }

  function resize() {
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  let autoRot = false;
  function animate() {
    requestAnimationFrame(animate);
    if (autoRot && !isDragging) rotY += 0.004;
    camera.position.set(
      zoom * Math.sin(rotY) * Math.cos(rotX),
      zoom * Math.sin(rotX),
      zoom * Math.cos(rotY) * Math.cos(rotX)
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  animate();

  // View buttons
  document.querySelectorAll('.vp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.vp-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const v = btn.dataset.view;
      showSphere = v === 'sphere' || v === 'both';
      showArrows = v === 'arrows' || v === 'both';
    });
  });

  return { updateArrows, setAutoRot: (v) => autoRot = v };
})();


// ── 3. FEATURE VIZ CANVASES ───────────────────────────────────────────────────
async function initFeatureViz() {
  let pgfData = null;
  try {
    const res = await fetch(`${API}/api/pgf_points`);
    pgfData = await res.json();
  } catch(e) {
    console.warn('Using fallback PGF data');
    pgfData = generateFallbackPGF();
  }

  // Scattered (before Isomap)
  initPointCloud('scattered-canvas', pgfData.scattered, 'fc');
  // Sphere (after Isomap)
  initPointCloud('sphere-canvas', pgfData.sphere, 'gpm');
}

function generateFallbackPGF() {
  const sphere = [], scattered = [];
  for (let i = 0; i < 80; i++) {
    const yaw   = (Math.random()-0.5)*1.7;
    const pitch = (Math.random()-0.5)*1.2;
    const x = Math.cos(pitch)*Math.sin(yaw);
    const y = Math.sin(pitch);
    const z = Math.cos(pitch)*Math.cos(yaw);
    const r = 0.9 + Math.random()*0.2;
    sphere.push({x:x*r, y:y*r, z:z*r, yaw: yaw*180/Math.PI});
    scattered.push({
      x: x*( 0.3+Math.random()*1.5)+( Math.random()-0.5)*0.5,
      y: y*( 0.3+Math.random()*1.5)+( Math.random()-0.5)*0.5,
      z: z*( 0.3+Math.random()*1.5)+( Math.random()-0.5)*0.5,
      yaw: yaw*180/Math.PI
    });
  }
  return { sphere, scattered };
}

function initPointCloud(canvasId, points, type) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0.3, 3.0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.5));

  if (type === 'gpm') {
    const wf = sphereMesh(1.0, 0x001a1a, 0.3, true);
    scene.add(wf);
  }

  // Points
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(points.length * 3);
  const cols = new Float32Array(points.length * 3);

  points.forEach((p, i) => {
    pos[i*3]=p.x; pos[i*3+1]=p.y; pos[i*3+2]=p.z;
    const t = (p.yaw + 50) / 100; // normalize yaw to 0..1
    if (type === 'gpm') {
      // Cyan to green gradient
      cols[i*3]   = 0;
      cols[i*3+1] = 0.5 + t * 0.5;
      cols[i*3+2] = 1.0 - t * 0.8;
    } else {
      // Orange to red gradient (scattered / wrong)
      cols[i*3]   = 0.8 + t * 0.2;
      cols[i*3+1] = 0.2 + t * 0.3;
      cols[i*3+2] = 0.1;
    }
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mat = new THREE.PointsMaterial({ size: 0.06, vertexColors: true, sizeAttenuation: true });
  scene.add(new THREE.Points(geo, mat));

  let isDragging = false, lastMouse = {x:0,y:0};
  let rotX = 0.2, rotY = 0.0;
  canvas.addEventListener('mousedown', e => { isDragging=true; lastMouse={x:e.clientX,y:e.clientY}; });
  canvas.addEventListener('mousemove', e => {
    if (!isDragging) return;
    rotY += (e.clientX - lastMouse.x) * 0.006;
    rotX += (e.clientY - lastMouse.y) * 0.006;
    lastMouse={x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('mouseup', () => isDragging = false);

  function resize() {
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  const baseRot = type === 'gpm' ? 0 : 0.5;
  function animate() {
    requestAnimationFrame(animate);
    if (!isDragging) rotY += 0.004;
    camera.position.set(
      3.0 * Math.sin(rotY + baseRot) * Math.cos(rotX),
      3.0 * Math.sin(rotX),
      3.0 * Math.cos(rotY + baseRot) * Math.cos(rotX)
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  animate();
}

// ── 4. SCATTER PLOT (2D Canvas) ───────────────────────────────────────────────
async function initScatterPlot() {
  const canvas = document.getElementById('scatter-canvas');
  if (!canvas) return;

  let samples = null;
  try {
    const res = await fetch(`${API}/api/results/samples`);
    const data = await res.json();
    samples = data.samples;
  } catch(e) {
    samples = generateFakeSamples();
  }

  const ctx = canvas.getContext('2d');

  function draw() {
    const W = canvas.offsetWidth;
    const H = 250;
    canvas.width = W;
    canvas.height = H;

    // Background
    ctx.fillStyle = '#060810';
    ctx.fillRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = '#1e2d4a';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += W/10) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += H/5) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const maxErr = 25;
    const pad = 40;

    // Axes labels
    ctx.font = '10px Space Mono, monospace';
    ctx.fillStyle = '#4a5578';
    ctx.fillText('0°', pad-20, H-8);
    ctx.fillText(maxErr+'°', W-30, H-8);
    ctx.save();
    ctx.translate(14, H/2);
    ctx.rotate(-Math.PI/2);
    ctx.fillText('count', -20, 0);
    ctx.restore();

    // Histogram
    const bins = 20;
    const binSize = maxErr / bins;
    const fcBins  = new Array(bins).fill(0);
    const gpmBins = new Array(bins).fill(0);

    samples.forEach(s => {
      const fi = Math.min(Math.floor(s.fc_err  / binSize), bins-1);
      const gi = Math.min(Math.floor(s.gpm_err / binSize), bins-1);
      fcBins[fi]++;
      gpmBins[gi]++;
    });

    const maxCount = Math.max(...fcBins, ...gpmBins, 1);
    const bw = (W - pad*2) / bins;

    for (let i = 0; i < bins; i++) {
      const x = pad + i * bw;
      const fcH  = (fcBins[i]  / maxCount) * (H - pad*2);
      const gpmH = (gpmBins[i] / maxCount) * (H - pad*2);

      // FC bars
      ctx.fillStyle = 'rgba(255,107,53,0.35)';
      ctx.fillRect(x, H - pad - fcH, bw*0.45, fcH);
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, H - pad - fcH, bw*0.45, fcH);

      // GPM bars
      ctx.fillStyle = 'rgba(57,255,20,0.35)';
      ctx.fillRect(x + bw*0.5, H - pad - gpmH, bw*0.45, gpmH);
      ctx.strokeStyle = '#39ff14';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + bw*0.5, H - pad - gpmH, bw*0.45, gpmH);
    }

    // Axis lines
    ctx.strokeStyle = '#1e2d4a';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad, 10); ctx.lineTo(pad, H-pad); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pad, H-pad); ctx.lineTo(W-10, H-pad); ctx.stroke();

    // Mean lines
    const fcMean  = samples.reduce((a,s) => a+s.fc_err,  0) / samples.length;
    const gpmMean = samples.reduce((a,s) => a+s.gpm_err, 0) / samples.length;

    function drawMeanLine(mean, color, label) {
      const x = pad + (mean / maxErr) * (W - pad*2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4,3]);
      ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, H-pad); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = '10px Space Mono, monospace';
      ctx.fillText(label+' '+mean.toFixed(1)+'°', x+4, 22);
    }

    drawMeanLine(fcMean,  '#ff6b35', 'FC');
    drawMeanLine(gpmMean, '#39ff14', 'GPM');

    // Legend
    ctx.fillStyle = 'rgba(255,107,53,0.8)'; ctx.fillRect(W-160, 14, 14, 10);
    ctx.fillStyle = '#ff6b35'; ctx.font='10px Space Mono,monospace'; ctx.fillText('FC Layer', W-142, 23);
    ctx.fillStyle = 'rgba(57,255,20,0.8)'; ctx.fillRect(W-160, 30, 14, 10);
    ctx.fillStyle = '#39ff14'; ctx.fillText('GPM (AGG)', W-142, 39);
  }

  draw();
  window.addEventListener('resize', draw);
}

function generateFakeSamples() {
  const s = [];
  for (let i = 0; i < 200; i++) {
    const fc_err  = Math.abs(normRand(8.8, 3.2));
    const gpm_err = Math.abs(normRand(7.5, 2.6));
    s.push({ fc_err, gpm_err });
  }
  return s;
}

function normRand(mean, std) {
  let u = 0, v = 0;
  while(u === 0) u = Math.random();
  while(v === 0) v = Math.random();
  return mean + std * Math.sqrt(-2*Math.log(u)) * Math.cos(2*Math.PI*v);
}

// ── 5. CONTROLS + API CALLS ───────────────────────────────────────────────────

const state = {
  yaw: 0, pitch: 0,
  fcSigma: 8.5, gpmSigma: 7.2,
  animating: false,
  animT: 0
};

async function fetchPrediction() {
  try {
    const res = await fetch(`${API}/api/predict`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        yaw: state.yaw, pitch: state.pitch,
        fc_sigma: state.fcSigma, gpm_sigma: state.gpmSigma
      })
    });
    return await res.json();
  } catch(e) {
    // Fallback: compute locally
    return localPredict(state.yaw, state.pitch, state.fcSigma, state.gpmSigma);
  }
}

function localPredict(yaw, pitch, fcSig, gpmSig) {
  const y = yaw*Math.PI/180, p = pitch*Math.PI/180;
  const gt = [Math.cos(p)*Math.sin(y), Math.sin(p), Math.cos(p)*Math.cos(y)];
  function addNoise(v, sigma) {
    const sig = sigma * Math.PI/180;
    const perp = [v[1]-v[2], v[2]-v[0], v[0]-v[1]];
    const pn = Math.sqrt(perp.reduce((a,x)=>a+x*x,0))||1;
    const pp = perp.map(x=>x/pn);
    const angle = (Math.random()-0.5) * sig * 2;
    const c=Math.cos(angle), s=Math.sin(angle);
    const dot = v.reduce((a,x,i)=>a+x*pp[i],0);
    const cross=[v[1]*pp[2]-v[2]*pp[1], v[2]*pp[0]-v[0]*pp[2], v[0]*pp[1]-v[1]*pp[0]];
    const r = v.map((_,i)=>c*v[i]+s*cross[i]+(1-c)*dot*pp[i]);
    const rn=Math.sqrt(r.reduce((a,x)=>a+x*x,0));
    return r.map(x=>x/rn);
  }
  function angErr(a,b){
    const d=Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0)));
    return (Math.acos(d)*180/Math.PI);
  }
  const gpm=addNoise(gt,gpmSig), fc=addNoise(gt,fcSig);
  return {
    gt, gpm_pred:gpm, fc_pred:fc,
    gpm_err:+angErr(gt,gpm).toFixed(2),
    fc_err:+angErr(gt,fc).toFixed(2),
    improvement:+((angErr(gt,fc)-angErr(gt,gpm))/angErr(gt,fc)*100).toFixed(1)
  };
}

function updateUI(data) {
  document.getElementById('gpm-err-val').textContent = data.gpm_err + '°';
  document.getElementById('fc-err-val').textContent  = data.fc_err  + '°';

  const badge = document.getElementById('improvement-badge');
  badge.style.display = 'inline-block';
  if (data.improvement > 0) {
    badge.className = 'improvement-badge good';
    badge.textContent = `▼ ${data.improvement.toFixed(1)}% GPM BETTER`;
  } else {
    badge.className = 'improvement-badge bad';
    badge.textContent = `▲ ${Math.abs(data.improvement).toFixed(1)}% FC BETTER`;
  }

  function fmt(v) { return '[' + v.map(x=>x.toFixed(3)).join(', ') + ']'; }
  document.getElementById('gt-vec').textContent  = fmt(data.gt);
  document.getElementById('gpm-vec').textContent = fmt(data.gpm_pred);
  document.getElementById('fc-vec').textContent  = fmt(data.fc_pred);

  if (MainScene.updateArrows) {
    MainScene.updateArrows(data.gt, data.gpm_pred, data.fc_pred);
  }
}

async function update() {
  const data = await fetchPrediction();
  updateUI(data);
}

// Sliders
function bindSlider(id, valId, suffix, key, decimals=1) {
  const slider = document.getElementById(id);
  const display = document.getElementById(valId);
  slider.addEventListener('input', () => {
    const v = parseFloat(slider.value);
    state[key] = v;
    display.textContent = v.toFixed(decimals) + suffix;
    update();
  });
}
bindSlider('yaw',       'yaw-val',      '°', 'yaw',      1);
bindSlider('pitch',     'pitch-val',    '°', 'pitch',    1);
bindSlider('fc-sigma',  'fc-sigma-val', '°', 'fcSigma',  1);
bindSlider('gpm-sigma', 'gpm-sigma-val','°', 'gpmSigma', 1);

// Animation toggle
document.getElementById('btn-static').addEventListener('click', () => {
  state.animating = false;
  document.getElementById('btn-static').classList.add('active');
  document.getElementById('btn-animate').classList.remove('active');
  if (MainScene.setAutoRot) MainScene.setAutoRot(false);
});

document.getElementById('btn-animate').addEventListener('click', () => {
  state.animating = true;
  document.getElementById('btn-static').classList.remove('active');
  document.getElementById('btn-animate').classList.add('active');
  if (MainScene.setAutoRot) MainScene.setAutoRot(true);
  animateGaze();
});

function animateGaze() {
  if (!state.animating) return;
  state.animT += 0.018;
  state.yaw   = Math.sin(state.animT * 0.8) * 45;
  state.pitch = Math.sin(state.animT * 0.55) * 28;
  document.getElementById('yaw').value   = state.yaw;
  document.getElementById('pitch').value = state.pitch;
  document.getElementById('yaw-val').textContent   = state.yaw.toFixed(1)+'°';
  document.getElementById('pitch-val').textContent = state.pitch.toFixed(1)+'°';
  update();
  requestAnimationFrame(animateGaze);
}

// ── 6. LOAD REAL RESULTS ──────────────────────────────────────────────────────
async function loadResults() {
  try {
    const res = await fetch(`${API}/api/results/summary`);
    const data = await res.json();

    document.getElementById('res-gpm-val').textContent = data.gpm_mean.toFixed(2) + '°';
    document.getElementById('res-fc-val').textContent  = data.fc_mean.toFixed(2)  + '°';

    const sign  = data.improvement_pct > 0 ? '▼' : '▲';
    const src   = data.source === 'real' ? 'Real model results' : 'Paper reference values';
    document.getElementById('res-improvement').textContent =
      `${src}\n${sign}${Math.abs(data.improvement_pct).toFixed(2)}% improvement`;

    const lrt = document.getElementById('live-results-text');
    if (data.source === 'real') {
      lrt.innerHTML = `
        <span style="color:var(--gpm-col)">✓ Real model loaded</span><br>
        GPM: ${data.gpm_mean}° ± ${data.gpm_std}°<br>
        FC:  ${data.fc_mean}° ± ${data.fc_std}°<br>
        Δ = <span style="color:var(--gpm-col)">${sign}${Math.abs(data.improvement_pct)}%</span>
      `;
    } else {
      lrt.innerHTML = `
        <span style="color:var(--text3)">⊙ Paper reference values</span><br>
        Drop <code>gaze_results.json</code> to show real results.<br>
        GPM: ${data.gpm_mean}° | FC: ${data.fc_mean}°
      `;
    }
  } catch(e) {
    console.warn('Could not load results summary');
  }
}

// ── INIT ──────────────────────────────────────────────────────────────────────
update();
loadResults();
initFeatureViz();
initScatterPlot();
