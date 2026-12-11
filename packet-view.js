(() => {
  'use strict';

  function create(host) {
    const THREE = window.THREE;
    if (!THREE || !window.CET_BOX_MODEL) return null;
    const landscape=window.CET_MOBILE_LANDSCAPE;
    const rect=node=>landscape?.rect(node) ?? node.getBoundingClientRect();

    const canvas = document.createElement('canvas');
    canvas.className = 'packet-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch { return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, .02, 5);
    camera.up.set(0, 1, 0);
    const projectionCamera = camera.clone();
    scene.add(new THREE.HemisphereLight(0xfffaf4, 0xc5b09b, 2.0));
    const key = new THREE.DirectionalLight(0xfff6e6, 2.12);
    key.position.set(-1.2, 2.5, 3.2);
    const fill = new THREE.DirectionalLight(0xfff0dd, 1.16);
    fill.position.set(2.2, 1.3, -2.8);
    scene.add(key, fill);

    const pitchLimit = 10;
    const damping = .18;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const hinge = new THREE.Vector3();
    let model = null;
    let modelFor = null;
    let size = null;
    let radius = 1;
    let slide = 0;
    let width = 0;
    let height = 0;
    let fraction = 0;
    let pitch = 0;
    let yaw = 0;
    let targetPitch = 0;
    let targetYaw = 0;
    let orbitFrame = 0;
    let animation = 0;
    let active = false;
    let opening = false;
    let finishUnavailable = null;

    function gripPoint() {
      const point = model.grip ? model.grip.getWorldPosition(hinge) : model.group.getWorldPosition(hinge);
      return point.project(camera);
    }

    function draw() {
      if (!active) return;
      try {
        renderer.render(scene, camera);
      } catch {
        recoverFromLoss();
        return;
      }
      if (opening) return;
      const ndc = gripPoint();
      const x = canvas.offsetLeft + (ndc.x + 1) * width / 2;
      const y = canvas.offsetTop + (1 - ndc.y) * height / 2;
      host.style.setProperty('--packet-grip-x', `${x}px`);
      host.style.setProperty('--packet-grip-y', `${y}px`);
    }

    function setCamera(target, vertical, horizontalAngle, centerX) {
      const elevation = -THREE.MathUtils.degToRad(vertical);
      const azimuth = -THREE.MathUtils.degToRad(horizontalAngle);
      const horizontal = radius * Math.cos(elevation);
      target.position.set(centerX + horizontal * Math.sin(azimuth), radius * Math.sin(elevation), horizontal * Math.cos(azimuth));
      target.lookAt(centerX, 0, 0);
      target.updateMatrixWorld(true);
    }

    function panCenter(amount) {
      // Keep the sleeve centered until the right edge approaches the available viewport margin.
      const room = Math.max(0, (radius - (size.thickness ?? size.depth)) * tanHalfFov * camera.aspect - size.width / 2 - .009);
      const overflow = amount * slide - room;
      const feather = .008;
      return overflow <= -feather ? 0 : overflow >= feather ? overflow : (overflow + feather) ** 2 / (4 * feather);
    }

    function placeCamera() {
      if (!active) return;
      setCamera(camera, pitch, yaw, panCenter(fraction));
      draw();
    }

    function setProjection(nextWidth, nextHeight) {
      if (nextWidth !== width || nextHeight !== height) {
        width = nextWidth;
        height = nextHeight;
        renderer.setSize(width, height, false);
      }
      camera.aspect = width / height;
      const thickness = size.thickness ?? size.depth;
      const closedRadius = (Math.hypot(size.width, size.height, thickness) / 2 + .004)
        / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
      const openRadius = ((size.width + slide) / 2 + .009) / (tanHalfFov * camera.aspect) + thickness;
      radius = Math.max(closedRadius, openRadius);
      camera.updateProjectionMatrix();
    }

    function resize() {
      if (!active || !canvas.clientWidth || !canvas.clientHeight) return;
      setProjection(canvas.clientWidth, canvas.clientHeight);
      placeCamera();
    }

    function settleOrbit() {
      orbitFrame = 0;
      const resting = Math.hypot(targetPitch - pitch, targetYaw - yaw) < .03;
      const blend = resting ? 1 : damping;
      pitch += (targetPitch - pitch) * blend;
      yaw += (targetYaw - yaw) * blend;
      placeCamera();
      if (active && !resting) orbitFrame = requestAnimationFrame(settleOrbit);
    }

    function rotate(nextPitch, nextYaw, immediate = false) {
      if (!active) return;
      // Advance the rendered pose and its damping target together, so resuming
      // on release doesn't snap a still-settling hand drag to its destination.
      if (immediate === 'auto') {
        yaw += nextYaw - targetYaw;
        targetYaw = nextYaw;
        placeCamera();
        return;
      }
      targetPitch = THREE.MathUtils.clamp(nextPitch, -pitchLimit, pitchLimit);
      targetYaw = nextYaw;
      if (!immediate) {
        if (!orbitFrame) orbitFrame = requestAnimationFrame(settleOrbit);
        return;
      }
      cancelAnimationFrame(orbitFrame);
      orbitFrame = 0;
      if (pitch === targetPitch && yaw === targetYaw) return;
      pitch = targetPitch;
      yaw = targetYaw;
      placeCamera();
    }

    function load(paper, dimensions) {
      if (modelFor === paper.id && model) return true;
      clear();
      if (renderer.getContext().isContextLost()) return false;
      try {
        size = dimensions;
        model = window.CET_BOX_MODEL.create(THREE, renderer, paper, size, { detail: true });
        if (!model?.group || !model.grip || !model.setPull) {
          clear();
          return false;
        }
        modelFor = paper.id;
        model.group.position.set(0, -size.height / 2, 0);
        model.group.rotation.y = -Math.PI / 2;
        scene.add(model.group);
        const closed = model.grip.getWorldPosition(new THREE.Vector3());
        model.setPull(1);
        slide = closed.distanceTo(model.grip.getWorldPosition(new THREE.Vector3()));
        model.setPull(0);
        return true;
      } catch {
        clear();
        return false;
      }
    }

    function prepare(paper, dimensions) {
      if (active || !load(paper, dimensions)) return false;
      try {
        // Match the visible buffer before rendering. Resizing a painted WebGL canvas can block on the GPU.
        const viewport = getComputedStyle(host);
        const preparedWidth = Math.round(parseFloat(viewport.width)) || 360;
        const preparedHeight = Math.round(parseFloat(viewport.height)) || 460;
        setProjection(preparedWidth, preparedHeight);
        setCamera(camera, 0, 0, 0);
        const pending = model;
        const upload = () => {
          if (!active && model === pending) renderer.render(scene, camera);
        };
        if (renderer.compileAsync) renderer.compileAsync(scene, camera).then(upload).catch(() => {});
        else upload();
        return true;
      } catch {
        clear();
        return false;
      }
    }

    function show(paper, dimensions) {
      if (!load(paper, dimensions)) return false;
      pitch = 0;
      yaw = 0;
      targetPitch = 0;
      targetYaw = 0;
      active = true;
      host.classList.add('using-webgl');
      if (!canvas.clientWidth || !canvas.clientHeight) {
        clear();
        return false;
      }
      resize();
      return active;
    }

    function pullLength() {
      const surface = rect(host);
      const gripX = parseFloat(host.style.getPropertyValue('--packet-grip-x')) || surface.width * .75;
      const visibleTravel = slide * height / (2 * tanHalfFov * radius);
      const available = (landscape?.width ?? document.documentElement.clientWidth) - surface.left - gripX - 8;
      return Math.max(38, Math.min(visibleTravel, available));
    }

    function bounds(atPitch, atYaw) {
      if (!active || !width || !height) return null;
      let pose = camera;
      if (Number.isFinite(atPitch) && Number.isFinite(atYaw)) {
        pose = projectionCamera.copy(camera);
        setCamera(pose, atPitch, atYaw, 0);
      }
      const thickness = size.thickness ?? size.depth;
      const points = [];
      for (const x of [-thickness / 2, thickness / 2]) {
        for (const y of [0, size.height]) for (const z of [-size.width / 2, size.width / 2]) {
          const projection = model.group.localToWorld(new THREE.Vector3(x, y, z)).project(pose);
          points.push([
            canvas.offsetLeft + (projection.x + 1) * width / 2,
            canvas.offsetTop + (1 - projection.y) * height / 2,
          ]);
        }
      }
      const xs = points.map(point => point[0]);
      const ys = points.map(point => point[1]);
      const left = Math.min(...xs);
      const top = Math.min(...ys);
      return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
    }

    function applyPull(amount) {
      if (!active) return;
      fraction = amount;
      model.setPull(amount);
      placeCamera();
    }

    function pull(amount) {
      cancelAnimationFrame(animation);
      applyPull(amount);
    }

    function returnTray(reduced) {
      if (!active) return;
      cancelAnimationFrame(animation);
      if (reduced || fraction === 0) {
        applyPull(0);
        return;
      }
      const start = fraction;
      let begun;
      function tick(now) {
        if (!active || opening) return;
        begun ??= now;
        const remaining = Math.max(0, 1 - (now - begun) / 230);
        applyPull(start * remaining ** 3);
        if (remaining && active) animation = requestAnimationFrame(tick);
      }
      animation = requestAnimationFrame(tick);
    }

    function paperProjection() {
      const surface = rect(canvas);
      const quad = model.sheetCorners.map(corner => {
        const local = Array.isArray(corner) ? new THREE.Vector3(...corner) : corner.clone();
        const ndc = model.sheet.localToWorld(local).project(camera);
        return {
          x: surface.left + (ndc.x + 1) * surface.width / 2,
          y: surface.top + (1 - ndc.y) * surface.height / 2,
        };
      });
      const xs = quad.map(point => point.x);
      const ys = quad.map(point => point.y);
      const left = Math.min(...xs);
      const top = Math.min(...ys);
      return { quad, rect: { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top },
        faceImage: model.faceImage };
    }

    function playOpen(reduced, onComplete, onUnavailable, onLift) {
      if (!active || !model.sheet || model.sheetCorners?.length !== 4 || !model.clearances || !model.deformSheet) return false;
      const clearances = model.clearances;
      const rest = model.sheet.position.clone();
      const halfWidth = clearances.sheet.width / 2;
      const lipClearance = rest.z - halfWidth - clearances.trayLipEndZ;
      const openingClearance = clearances.sleeveOpeningZ - (rest.z + halfWidth - slide);
      if (!(lipClearance > .0005 && openingClearance > .0005)) return false;
      cancelAnimationFrame(animation);
      cancelAnimationFrame(orbitFrame);
      orbitFrame = 0;
      opening = true;
      finishUnavailable = onUnavailable;
      model.sheet.visible = true;
      const start = fraction;
      const initialPitch = pitch;
      const initialYaw = yaw;
      const frontYaw = 360 * Math.round(yaw / 360);
      const nudge = Math.min(.0012, lipClearance * .43);
      const liftedX = Math.max(clearances.sleeveFrontX, clearances.trayFrontX) + .025;
      const goalX = liftedX + .017;
      const goalZ = slide - panCenter(1);
      const trayTime = start >= .995 ? 0 : Math.max(160, (1 - start) * 1120);
      const settleTime = trayTime + 88;
      const liftTime = settleTime + 465;
      const duration = liftTime + 512;
      const liftHeight = liftedX - rest.x;
      const paperHeight = clearances.sheet.height;
      const paperWidth = clearances.sheet.width;
      const mix = THREE.MathUtils.lerp;
      function ease(elapsed, begin, end) {
        if (end === begin) return Number(elapsed >= end);
        const t = THREE.MathUtils.clamp((elapsed - begin) / (end - begin), 0, 1);
        return t * t * (3 - 2 * t);
      }
      let begun;

      function tick(now) {
        if (!active || !opening) return;
        begun ??= now;
        const elapsed = reduced ? duration : Math.min(duration, now - begun);
        fraction = mix(start, 1, ease(elapsed, 0, trayTime));
        model.setPull(fraction);
        const releasedZ = rest.z - nudge * ease(elapsed, trayTime, settleTime);
        const lift = THREE.MathUtils.clamp((elapsed - settleTime) / (liftTime - settleTime), 0, 1);
        if (lift > 0) onLift?.();
        const present = ease(elapsed, liftTime, duration);
        const advance = liftHeight * ease(lift, .24, 1);
        // Peel the upper-left corner from the stack. Keep the paper inside its clear planar footprint while peeling.
        if (lift > 0 && present < 1) {
          model.deformSheet(point => {
            const { x, y, z } = point;
            const left = z / paperWidth + .5;
            const top = y / paperHeight + .5;
            const away = Math.hypot(1 - left, 1 - top) / Math.SQRT2;
            const delay = .53 * away;
            const flex = ease(lift, delay, .75 + .25 * away);
            const roll = .010 * (1 - away) ** 2 * ease(lift, .05, .67) * (1 - present);
            const tuck = .008 * Math.sin(Math.PI * lift) * flex;
            point.set(x + liftHeight * flex - advance + roll, y * (1 - tuck), z * (1 - tuck));
          });
        }
        if (present === 1) model.deformSheet();
        // Only translate and rotate the sheet across the sleeve after the farthest corner has also cleared.
        model.sheet.position.set(
          rest.x + advance + (goalX - liftedX) * present,
          rest.y + .008 * present,
          mix(releasedZ, goalZ, present),
        );
        model.sheet.rotation.set(present === 1 ? 0 : -.076 * Math.sin(Math.PI * present), 0, 0);
        pitch = mix(initialPitch, 0, present);
        yaw = mix(initialYaw, frontYaw, present);
        placeCamera();
        if (!active) return;
        if (elapsed < duration) animation = requestAnimationFrame(tick);
        else animation = requestAnimationFrame(() => {
          if (!active || !opening) return;
          finishUnavailable = null;
          onComplete(paperProjection());
        });
      }
      animation = requestAnimationFrame(tick);
      return true;
    }

    function clear() {
      cancelAnimationFrame(orbitFrame);
      cancelAnimationFrame(animation);
      orbitFrame = 0;
      active = false;
      opening = false;
      finishUnavailable = null;
      fraction = 0;
      host.classList.remove('using-webgl');
      if (model?.group) {
        scene.remove(model.group);
        model.dispose?.();
      }
      model = null;
      modelFor = null;
    }

    function recoverFromLoss() {
      const recover = finishUnavailable;
      clear();
      recover?.();
    }

    host.prepend(canvas);
    new ResizeObserver(resize).observe(canvas);
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      recoverFromLoss();
    });
    return { prepare, show, rotate, pull, pullLength, returnTray, playOpen, bounds, clear, isActive: () => active };
  }

  window.CET_PACKET_VIEW = { create };
})();
