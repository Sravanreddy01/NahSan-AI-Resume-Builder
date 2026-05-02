// ============================================================
// Nahsan — Auth Page Logic
// ============================================================

const authForm = document.getElementById("auth-form");
const authTitle = document.getElementById("auth-title");
const btnText = document.getElementById("btn-text");
const btnLoader = document.getElementById("btn-loader");
const toggleBtn = document.getElementById("toggle-auth");
const googleBtn = document.getElementById("google-auth-btn");
const authMsg = document.getElementById("auth-msg");
const nameGroup = document.getElementById("name-group");
const nameInput = document.getElementById("full-name");
const passwordInput = document.getElementById("password");

let isLogin = true;

// ── Toggle Function ────────────────────────────────────────
function toggleAuthMode(forceType = null) {
  if (forceType === "login") isLogin = true;
  else if (forceType === "signup") isLogin = false;
  else isLogin = !isLogin;

  // Update text content
  authTitle.textContent = isLogin ? "Welcome Back" : "Join the Future";
  btnText.textContent = isLogin ? "Log In" : "Sign Up";
  toggleBtn.textContent = isLogin
    ? "Don't have an account? Sign Up"
    : "Already have an account? Log In";
  
  // Update visual tabs in HTML
  const visualTabs = document.querySelectorAll('.auth-tab');
  if (visualTabs.length === 2) {
    visualTabs[0].classList.toggle('active', isLogin);
    visualTabs[1].classList.toggle('active', !isLogin);
  }

  // Update subtitles
  const subtitle = document.querySelector('.auth-card p');
  if (subtitle) {
    subtitle.textContent = isLogin 
      ? "Please enter your details to continue"
      : "Start your career journey with Nahsan";
  }

  if (nameGroup && nameInput) {
    nameGroup.classList.toggle("hidden", isLogin);
    nameInput.required = !isLogin;
    if (isLogin) nameInput.value = "";
  }

  if (passwordInput) {
    passwordInput.autocomplete = isLogin ? "current-password" : "new-password";
  }

  authMsg.textContent = "";
  authMsg.style.color = "";
}

// ── Event Listeners ────────────────────────────────────────
toggleBtn.addEventListener("click", () => toggleAuthMode());

// Also bind to the visual tabs (Sign Up / Log In)
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('auth-tab')) {
    const type = e.target.getAttribute('data-type');
    toggleAuthMode(type);
  }
});

// ── Form Submit ─────────────────────────────────────────────
authForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const fullName = nameInput?.value.trim() || "";

  if (!email || !password) return;
  if (!isLogin && !fullName) {
    authMsg.style.color = "#f87171";
    authMsg.textContent = "Please enter your user name.";
    return;
  }

  authMsg.textContent = "";
  btnText.classList.add("hidden");
  btnLoader.classList.remove("hidden");

  try {
    if (isLogin) {
      const result = await NahsanRuntime.authSignIn(email, password);
      if (result.notice) {
        authMsg.style.color = "var(--primary-light)";
        authMsg.textContent = result.notice;
      }
      window.location.href = "index.html";
    } else {
      const result = await NahsanRuntime.authSignUp(email, password, fullName);
      authMsg.style.color = "var(--primary-light)";
      authMsg.textContent = result.mode === "remote"
        ? "✓ Account created! Check your email to confirm, then log in."
        : "✓ Local workspace account created. You're ready to continue.";

      if (result.mode === "remote" && !result.session) {
        toggleAuthMode("login");
      } else {
        setTimeout(() => {
          window.location.href = "index.html";
        }, 700);
      }
    }
  } catch (error) {
    authMsg.style.color = "#f87171";
    authMsg.textContent = error.message;
  } finally {
    btnText.classList.remove("hidden");
    btnLoader.classList.add("hidden");
  }
});

// ── Google OAuth Submit ─────────────────────────────────────
if (googleBtn) {
  googleBtn.addEventListener("click", async () => {
    try {
      authMsg.style.color = "var(--primary-light)";
      authMsg.textContent = "Redirecting to Google...";
      await NahsanRuntime.authSignInWithGoogle();
    } catch (error) {
      authMsg.style.color = "#f87171";
      authMsg.textContent = error.message;
    }
  });
}

// ── 3D Neural Background for Auth ───────────────────────────
function initAuthVisuals() {
  const canvas = document.getElementById("auth-canvas");
  if (!canvas || !window.THREE) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 1.2, 12);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));

  const room = new THREE.Group();
  const slabGroup = new THREE.Group();
  scene.add(room);
  room.add(slabGroup);

  scene.add(new THREE.AmbientLight(0xffffff, 0.28));
  const cyanLight = new THREE.PointLight(0x22d3ee, 42, 42);
  cyanLight.position.set(-5, 3.5, 5);
  scene.add(cyanLight);
  const magentaLight = new THREE.PointLight(0xec4899, 54, 46);
  magentaLight.position.set(5, -1.5, 4);
  scene.add(magentaLight);

  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let running = true;

  function makeLineGrid() {
    const points = [];
    const span = 18;
    const step = 1.2;
    for (let i = -span; i <= span; i += step) {
      points.push(-span, -3.1, i, span, -3.1, i);
      points.push(i, -3.1, -span, i, -3.1, span);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const material = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
    });
    const grid = new THREE.LineSegments(geometry, material);
    grid.rotation.x = -0.08;
    room.add(grid);
  }

  function makeWallLines(side = 1) {
    const points = [];
    for (let y = -3; y <= 5; y += 0.7) {
      points.push(side * 8.6, y, -12, side * 8.6, y + 0.18, 8);
    }
    for (let z = -12; z <= 8; z += 1.8) {
      points.push(side * 8.6, -3, z, side * 8.6, 5, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const material = new THREE.LineBasicMaterial({
      color: side > 0 ? 0xec4899 : 0x22d3ee,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
    });
    const wall = new THREE.LineSegments(geometry, material);
    room.add(wall);
  }

  function makeSlab(index) {
    const colors = [0x22d3ee, 0xec4899, 0x8b5cf6, 0xf59e0b];
    const material = new THREE.MeshPhysicalMaterial({
      color: colors[index % colors.length],
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0,
      transmission: 0.38,
      thickness: 1.2,
      ior: 1.5,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      side: THREE.DoubleSide,
      depthWrite: false,
      emissive: colors[index % colors.length],
      emissiveIntensity: 0.08,
    });
    const width = 2.3 + (index % 3) * 0.48;
    const height = 0.72 + (index % 2) * 0.36;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.035), material);
    const side = index % 2 === 0 ? -1 : 1;
    mesh.position.set(side * (1.6 + index * 0.38), -2 + index * 0.58, -5.8 + index * 0.62);
    mesh.rotation.set(0.36 + index * 0.08, side * (0.42 + index * 0.07), side * 0.1);
    mesh.userData.baseY = mesh.position.y;
    mesh.userData.speed = 0.45 + index * 0.05;
    slabGroup.add(mesh);

    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({
        color: colors[index % colors.length],
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.add(edge);
  }

  function makeNeonFrame(index) {
    const geometry = new THREE.TorusGeometry(1.2 + index * 0.34, 0.01, 8, 96);
    const material = new THREE.MeshBasicMaterial({
      color: index % 2 ? 0xec4899 : 0x22d3ee,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geometry, material);
    ring.position.set(0, 0.42, -2.8 - index * 0.8);
    ring.rotation.set(Math.PI / 2.1, index * 0.42, index * 0.16);
    room.add(ring);
  }

  function makeParticles() {
    const count = 650;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = (Math.random() - 0.35) * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.024,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(geometry, material);
    room.add(particles);
  }

  makeLineGrid();
  makeWallLines(-1);
  makeWallLines(1);
  for (let i = 0; i < 10; i += 1) makeSlab(i);
  for (let i = 0; i < 4; i += 1) makeNeonFrame(i);
  makeParticles();

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.position.z = window.innerWidth < 700 ? 14 : 12;
    room.scale.setScalar(window.innerWidth < 700 ? 0.82 : 1);
    camera.updateProjectionMatrix();
  }

  function animate(ms) {
    if (!running || reduceMotion) return;
    const time = ms * 0.001;
    eased.x += (pointer.x - eased.x) * 0.055;
    eased.y += (pointer.y - eased.y) * 0.055;

    room.rotation.y = eased.x * 0.32 + Math.sin(time * 0.18) * 0.08;
    room.rotation.x = -0.08 - eased.y * 0.16 + Math.cos(time * 0.15) * 0.04;
    room.position.x = eased.x * 0.55;
    room.position.y = eased.y * 0.25;
    slabGroup.children.forEach((slab, index) => {
      slab.position.y = slab.userData.baseY + Math.sin(time * slab.userData.speed + index) * 0.2;
      slab.rotation.z += 0.0015 * (index % 2 === 0 ? 1 : -1);
    });
    cyanLight.intensity = 36 + Math.sin(time * 1.4) * 8;
    magentaLight.intensity = 46 + Math.cos(time * 1.1) * 10;

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", (event) => {
    pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;

    const card = document.querySelector(".auth-card");
    if (card && event.pointerType !== "touch") {
      card.style.setProperty("--auth-tilt-y", `${(pointer.x * 4.5).toFixed(2)}deg`);
      card.style.setProperty("--auth-tilt-x", `${(-pointer.y * 3.5).toFixed(2)}deg`);
    }
  }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    running = document.visibilityState !== "hidden";
    if (running && !reduceMotion) requestAnimationFrame(animate);
  });

  resize();
  renderer.render(scene, camera);
  if (!reduceMotion) requestAnimationFrame(animate);

  if (window.gsap) {
    gsap.from(".auth-stage", {
      opacity: 0,
      y: 22,
      duration: 1,
      ease: "expo.out",
    });
    gsap.from(".auth-card", {
      opacity: 0,
      y: 38,
      scale: 0.94,
      duration: 1.05,
      ease: "expo.out",
      delay: 0.15,
    });
  }
}

initAuthVisuals();

// ── If already logged in, redirect ──────────────────────────
(async () => {
  try {
    const user = await NahsanRuntime.getCurrentUser();
    if (user && !user.is_guest) window.location.href = "index.html";
  } catch (_) {
    // Not logged in — stay on auth page
  }
})();
