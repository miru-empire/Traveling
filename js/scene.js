import * as THREE from "three";

const canvas = document.getElementById("scene");
if (canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b7c9d6");

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 0, 8);

  const texture = new THREE.TextureLoader().load("assets/bg/winter-knit.jpg");
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color: 0xffffff
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  scene.add(plane);

  function makeFlakeTexture() {
    const flake = document.createElement("canvas");
    flake.width = 64;
    flake.height = 64;
    const ctx = flake.getContext("2d");
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.45, "rgba(255,255,255,0.75)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(flake);
  }

  const flakeMap = makeFlakeTexture();

  function makeSnow(count, size) {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 1] = Math.random() * 10 - 2;
      positions[i * 3 + 2] = 1.2 + Math.random() * 5.2;
      speeds[i] = 0.01 + Math.random() * 0.018;
    }
    const points = new THREE.Points(
      new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(positions, 3)),
      new THREE.PointsMaterial({
        color: 0xffffff,
        size,
        map: flakeMap,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      })
    );
    points.userData.speeds = speeds;
    scene.add(points);
    return points;
  }

  const snowLayers = [makeSnow(180, 0.07), makeSnow(70, 0.12)];

  const pointer = { x: 0, y: 0 };
  const tilt = { x: 0, y: 0 };
  let scrollProgress = 0;
  const imgAspect = 576 / 1024;

  window.TravelScene = {
    setScroll(progress) {
      scrollProgress = progress;
    },
    setTilt(x, y) {
      tilt.x = x;
      tilt.y = y;
    }
  };

  function viewSize() {
    const dist = camera.position.z;
    const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * dist;
    return { viewW: viewH * camera.aspect, viewH };
  }

  function fitPlane() {
    const { viewW, viewH } = viewSize();
    const pad = 1.28;
    let planeW;
    let planeH;
    if (camera.aspect > imgAspect) {
      planeW = viewW * pad;
      planeH = planeW / imgAspect;
    } else {
      planeH = viewH * pad;
      planeW = planeH * imgAspect;
    }
    plane.scale.set(planeW, planeH, 1);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  window.addEventListener("pointermove", (event) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    fitPlane();
  });

  fitPlane();

  const clock = new THREE.Clock();

  function animate() {
    const night = THREE.MathUtils.smoothstep(scrollProgress, 0.58, 1);
    material.color.setRGB(1 - night * 0.28, 1 - night * 0.22, 1 - night * 0.12);
    scene.background.setRGB(0.72 - night * 0.28, 0.79 - night * 0.28, 0.84 - night * 0.22);

    const t = clock.getElapsedTime();
    snowLayers.forEach((layer, layerIndex) => {
      const positions = layer.geometry.attributes.position.array;
      const speeds = layer.userData.speeds;
      for (let i = 0; i < speeds.length; i += 1) {
        positions[i * 3] += Math.sin(t * 0.55 + i) * 0.0024;
        positions[i * 3 + 1] -= speeds[i] + layerIndex * 0.004;
        if (positions[i * 3 + 1] < -3.2) positions[i * 3 + 1] = 5.4;
      }
      layer.geometry.attributes.position.needsUpdate = true;
    });

    const { viewW, viewH } = viewSize();
    const maxX = Math.max((plane.scale.x - viewW) * 0.42, 0.08);
    const maxY = Math.max((plane.scale.y - viewH) * 0.42, 0.08);
    const camX = clamp(pointer.x * 0.28 + tilt.x * 0.18, -maxX, maxX);
    const camY = clamp(
      pointer.y * -0.16 + tilt.y * 0.1 + (0.18 - scrollProgress * 0.55),
      -maxY,
      maxY
    );

    camera.position.x += (camX - camera.position.x) * 0.08;
    camera.position.y += (camY - camera.position.y) * 0.08;
    camera.lookAt(camera.position.x * 0.18, camera.position.y * 0.18, 0);

    plane.rotation.y = pointer.x * 0.035 + tilt.x * 0.02;
    plane.rotation.x = pointer.y * -0.025 + tilt.y * 0.015;

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  animate();
}
