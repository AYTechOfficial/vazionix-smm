// Immersive 3D background: rotating crystal + particle field (Three.js via CDN).
(async () => {
  try {
    const THREE = await import('https://unpkg.com/three@0.160.0/build/three.module.js');
    const canvas = document.getElementById('bg3d');
    if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.z = 7;

    // Crystal core
    const geo = new THREE.IcosahedronGeometry(2.1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0x7c5cff, wireframe: true, transparent: true, opacity: 0.35 });
    const crystal = new THREE.Mesh(geo, mat);
    scene.add(crystal);

    const innerGeo = new THREE.IcosahedronGeometry(1.25, 0);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.45 });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    scene.add(inner);

    // Particle field
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 3 + Math.random() * 8;
      const t = Math.random() * Math.PI * 2;
      const p = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(p) * Math.cos(t);
      pos[i * 3 + 1] = r * Math.sin(p) * Math.sin(t);
      pos[i * 3 + 2] = r * Math.cos(p);
    }
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pmat = new THREE.PointsMaterial({ color: 0x9db4ff, size: 0.035, transparent: true, opacity: 0.75 });
    const points = new THREE.Points(pgeo, pmat);
    scene.add(points);

    let mx = 0, my = 0;
    window.addEventListener('pointermove', (e) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    });
    window.addEventListener('resize', () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    });
    renderer.setSize(window.innerWidth, window.innerHeight);

    const clock = new THREE.Clock();
    function tick() {
      const t = clock.getElapsedTime();
      crystal.rotation.x = t * 0.12;
      crystal.rotation.y = t * 0.18;
      inner.rotation.x = -t * 0.22;
      inner.rotation.y = -t * 0.16;
      points.rotation.y = t * 0.03;
      crystal.position.y = Math.sin(t * 0.7) * 0.25;
      inner.position.y = crystal.position.y;
      camera.position.x += (mx * 0.8 - camera.position.x) * 0.03;
      camera.position.y += (-my * 0.6 - camera.position.y) * 0.03;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    }
    tick();
  } catch (e) {
    // CSS background stays as fallback if CDN/WebGL is unavailable.
    console.warn('3D scene unavailable:', e && e.message);
  }
})();
