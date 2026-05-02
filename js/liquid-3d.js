// ============================================================
// Nahsan - Full screen Three.js liquid glass scene
// Loaded by js/supabase.js. Falls back quietly if WebGL/CDN fails.
// ============================================================

(function initNahsanLiquid3D() {
  if (window.NahsanLiquid3DReady || !document.body) return;
  window.NahsanLiquid3DReady = true;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "liquid-3d-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.state = "loading";
  document.body.prepend(canvas);

  if (reduceMotion) {
    canvas.dataset.state = "reduced-motion";
    return;
  }

  import("https://unpkg.com/three@0.164.1/build/three.module.js")
    .then((THREE) => startScene(THREE, canvas))
    .catch(() => {
      canvas.dataset.state = "fallback";
    });
})();

function startScene(THREE, canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 8.6);

  const rig = new THREE.Group();
  scene.add(rig);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xdbeafe, 1.5);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 5, 7);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x7dd3fc, 1.2);
  rim.position.set(-5, -2, 4);
  scene.add(rim);

  const cursorLens = new THREE.Group();
  cursorLens.position.set(0, 0, 1.4);
  scene.add(cursorLens);

  const cursor = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const lensTarget = new THREE.Vector3(0, 0, 1.4);
  let width = 1;
  let height = 1;
  let running = true;
  let pointerEnergy = 0.28;
  let lastPointerAt = 0;
  const ribbons = [];
  const panels = [];
  const lensMaterials = [];

  function cssColor(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function readPalette() {
    return [
      cssColor("--primary", "#0d9488"),
      cssColor("--liquid-b", "#3b82f6"),
      cssColor("--liquid-c", "#f43f5e"),
      cssColor("--liquid-d", "#f59e0b"),
    ];
  }

  function makeRibbon(index, color) {
    const geometry = new THREE.PlaneGeometry(13.6, 0.58, 150, 5);
    const position = geometry.attributes.position;
    const base = Float32Array.from(position.array);
    geometry.userData.base = base;

    const material = new THREE.MeshPhysicalMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0,
      transmission: 0.32,
      thickness: 1.25,
      ior: 1.36,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(0, -2.3 + index * 1.15, -1.9 + index * 0.38);
    mesh.rotation.set(-0.48 + index * 0.09, 0.08 - index * 0.04, -0.18 + index * 0.11);
    mesh.userData.speed = 0.55 + index * 0.11;
    mesh.userData.phase = index * 1.7;
    rig.add(mesh);
    ribbons.push(mesh);
  }

  function makePanel(index, color) {
    const geometry = new THREE.BoxGeometry(1.3 + (index % 3) * 0.35, 0.035, 0.78 + (index % 2) * 0.28, 1, 1, 1);
    const material = new THREE.MeshPhysicalMaterial({
      color,
      transparent: true,
      opacity: 0.29,
      roughness: 0.05,
      metalness: 0,
      transmission: 0.38,
      thickness: 1.2,
      ior: 1.42,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.035,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const side = index % 2 === 0 ? -1 : 1;
    mesh.position.set(side * (2.2 + (index % 4) * 0.7), -2.1 + index * 0.55, -2.7 + (index % 5) * 0.5);
    mesh.rotation.set(0.7 + index * 0.13, side * (0.5 + index * 0.05), -0.18 + index * 0.08);
    mesh.userData.baseY = mesh.position.y;
    mesh.userData.float = 0.5 + index * 0.07;
    mesh.userData.edge = edge;
    mesh.add(edge);
    rig.add(mesh);
    panels.push(mesh);
  }

  function rememberLensMaterial(material, baseOpacity) {
    material.userData.baseOpacity = baseOpacity;
    lensMaterials.push(material);
    return material;
  }

  function makeCursorLens() {
    const palette = readPalette();
    const prismMaterial = rememberLensMaterial(
      new THREE.MeshPhysicalMaterial({
        color: palette[0],
        transparent: true,
        opacity: 0.44,
        roughness: 0.03,
        metalness: 0,
        transmission: 0.54,
        thickness: 1.4,
        ior: 1.52,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        emissive: new THREE.Color(palette[1]),
        emissiveIntensity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      0.44
    );
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 1), prismMaterial);
    prism.userData.paletteIndex = 0;
    cursorLens.add(prism);

    const ringGeometry = new THREE.TorusGeometry(0.78, 0.012, 10, 120);
    for (let i = 0; i < 3; i += 1) {
      const ringMaterial = rememberLensMaterial(
        new THREE.MeshBasicMaterial({
          color: palette[(i + 1) % palette.length],
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
        0.58
      );
      ringMaterial.userData.paletteIndex = (i + 1) % palette.length;
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.set(Math.PI / 2.25 + i * 0.46, i * 0.72, i * 0.3);
      ring.scale.set(1 + i * 0.08, 1 - i * 0.04, 1);
      cursorLens.add(ring);
    }

    const shardGeometry = new THREE.PlaneGeometry(1.65, 0.025);
    for (let i = 0; i < 4; i += 1) {
      const shardMaterial = rememberLensMaterial(
        new THREE.MeshBasicMaterial({
          color: palette[i % palette.length],
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
        0.34
      );
      shardMaterial.userData.paletteIndex = i % palette.length;
      const shard = new THREE.Mesh(shardGeometry, shardMaterial);
      shard.rotation.z = (Math.PI / 4) * i;
      shard.position.z = -0.08 + i * 0.025;
      cursorLens.add(shard);
    }
  }

  function rebuildMaterials() {
    const palette = readPalette();
    ribbons.forEach((mesh, index) => {
      const color = palette[index % palette.length];
      mesh.material.color.set(color);
      mesh.material.emissive.set(color);
    });
    panels.forEach((mesh, index) => {
      const color = palette[(index + 1) % palette.length];
      mesh.material.color.set(color);
      mesh.material.emissive.set(color);
      mesh.userData.edge?.material.color.set(color);
    });
    lensMaterials.forEach((material) => {
      const color = palette[material.userData.paletteIndex || 0];
      material.color.set(color);
      material.emissive?.set(color);
    });
  }

  readPalette().forEach((color, index) => makeRibbon(index, color));
  for (let i = 0; i < 10; i += 1) {
    makePanel(i, readPalette()[(i + 1) % 4]);
  }
  makeCursorLens();

  function resize() {
    width = window.innerWidth || 1;
    height = window.innerHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = width < 700 ? 8.9 : 8.2;
    camera.updateProjectionMatrix();
    rig.scale.setScalar(width < 700 ? 0.9 : 1.08);
    cursorLens.scale.setScalar(width < 700 ? 0.76 : 0.96);
  }

  function updateRibbon(mesh, time) {
    const position = mesh.geometry.attributes.position;
    const base = mesh.geometry.userData.base;
    const phase = mesh.userData.phase;
    const speed = mesh.userData.speed;

    for (let i = 0; i < position.array.length; i += 3) {
      const x = base[i];
      const y = base[i + 1];
      position.array[i + 1] = y + Math.sin(x * 1.12 + time * speed + phase) * 0.16;
      position.array[i + 2] = base[i + 2] + Math.cos(x * 0.68 + time * (speed * 0.7) + phase) * 0.36;
    }
    position.needsUpdate = true;
  }

  function animate(ms) {
    if (!running) return;
    const time = ms * 0.001;
    cursor.x += (target.x - cursor.x) * 0.075;
    cursor.y += (target.y - cursor.y) * 0.075;

    const pointerAge = lastPointerAt ? Math.min(1, (performance.now() - lastPointerAt) / 1600) : 1;
    pointerEnergy += ((1 - pointerAge) - pointerEnergy) * 0.055;

    rig.rotation.y = cursor.x * 0.36 + Math.sin(time * 0.16) * 0.07;
    rig.rotation.x = -cursor.y * 0.24 + Math.cos(time * 0.14) * 0.045;
    rig.position.x = cursor.x * 0.62;
    rig.position.y = cursor.y * 0.42;

    lensTarget.set(
      cursor.x * (width < 700 ? 2.35 : 3.35),
      -cursor.y * (width < 700 ? 1.75 : 2.25),
      1.25 + pointerEnergy * 0.9
    );
    cursorLens.position.lerp(lensTarget, 0.14);
    cursorLens.rotation.x = -cursor.y * 0.95 + time * 0.25;
    cursorLens.rotation.y = cursor.x * 1.15 + time * 0.38;
    cursorLens.rotation.z = time * 0.34;
    const lensScale = (width < 700 ? 0.72 : 0.94) * (0.82 + pointerEnergy * 0.28 + Math.sin(time * 5) * 0.018);
    cursorLens.scale.setScalar(lensScale);
    lensMaterials.forEach((material) => {
      material.opacity = material.userData.baseOpacity * (0.42 + pointerEnergy * 0.9);
    });

    ribbons.forEach((mesh) => updateRibbon(mesh, time));
    panels.forEach((mesh, index) => {
      mesh.position.y = mesh.userData.baseY + Math.sin(time * mesh.userData.float + index) * (0.18 + pointerEnergy * 0.08);
      mesh.rotation.x += cursor.y * 0.0008;
      mesh.rotation.y += cursor.x * 0.0009;
      mesh.rotation.z += 0.0015 * (index % 2 === 0 ? 1 : -1);
    });

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("pointermove", (event) => {
    target.x = (event.clientX / width - 0.5) * 2;
    target.y = (event.clientY / height - 0.5) * 2;
    lastPointerAt = performance.now();
  }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    running = document.visibilityState !== "hidden";
    if (running) requestAnimationFrame(animate);
  });

  new MutationObserver(rebuildMaterials).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-ui-theme"],
  });

  resize();
  rebuildMaterials();
  canvas.dataset.state = "ready";
  requestAnimationFrame(animate);
}
