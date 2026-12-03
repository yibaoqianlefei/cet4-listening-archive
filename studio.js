(() => {
  'use strict';

  // The studio stays on the viewer's side of the turntable. Its corners and
  // floor still project through the cabinet camera when the viewer tilts or zooms.
  function create(T, floorY) {
    const room = new T.Group();
    const depth = -1.65, wallHeight = 8, backWidth = 18, floorSize = 40;

    function surface(width, height, paint) {
      const image = document.createElement('canvas');
      image.width = 768;
      image.height = 512;
      const ctx = image.getContext('2d');
      paint(ctx, image.width, image.height);
      const texture = new T.CanvasTexture(image);
      texture.colorSpace = T.SRGBColorSpace;
      const mesh = new T.Mesh(new T.PlaneGeometry(width, height),
        new T.MeshBasicMaterial({ map: texture, toneMapped: false }));
      room.add(mesh);
      return mesh;
    }

    function fill(ctx, width, height, gradient, stops) {
      for (const [position, color] of stops) gradient.addColorStop(position, color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }

    const back = surface(backWidth, wallHeight, (ctx, w, h) => {
      fill(ctx, w, h, ctx.createLinearGradient(0, 0, w, h * .25),
        [[0, '#f7f3e8'], [.77, '#f7f3e8'], [.96, '#eee9db'], [1, '#ded8c8']]);
      // Broad oblique daylight with a soft-edged window mullion.
      fill(ctx, w, h, ctx.createLinearGradient(w * .78, h * .68, w * 1.02, h),
        [[0, '#928d7a00'], [.25, '#928d7a00'], [.32, '#928d7a12'], [.36, '#928d7a15'],
         [.44, '#928d7a00'], [.72, '#928d7a00'], [.82, '#928d7a12'], [1, '#928d7a1b']]);
      fill(ctx, w, h, ctx.createLinearGradient(0, h * .89, 0, h),
        [[0, '#a68a6400'], [.86, '#a68a640a'], [1, '#776a5429']]);
    });
    const side = surface(22, wallHeight, (ctx, w, h) => {
      fill(ctx, w, h, ctx.createLinearGradient(0, 0, w * .30, 0),
        [[0, '#445f43'], [.06, '#4a6e48'], [.43, '#607f5a'], [1, '#718b68']]);
      fill(ctx, w, h, ctx.createLinearGradient(0, h * .52, 0, h),
        [[0, '#263a2c00'], [1, '#263a2c28']]);
    });
    side.rotation.y = -Math.PI / 2;
    const floor = surface(floorSize, floorSize, (ctx, w, h) => {
      fill(ctx, w, h, ctx.createLinearGradient(w * .36, h * .44, w * .61, h * .49),
        [[0, '#eee6d5'], [.38, '#e9deca'], [.67, '#dccdb3'], [1, '#cbb799']]);
      fill(ctx, w, h, ctx.createLinearGradient(0, h * .458, 0, h * .51),
        [[0, '#a68a6430'], [.22, '#a68a6410'], [1, '#a68a6400']]);
    });
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY - .003;

    return {
      room,
      fit(cameraRadius, aspect, tanVertical) {
        const sideX = Math.max(.94, .59 * (cameraRadius - depth) * tanVertical * aspect);
        back.position.set(sideX - backWidth / 2, floorY + wallHeight / 2, depth);
        side.position.set(sideX, floorY + wallHeight / 2, depth + 11);
      }
    };
  }
  window.CET_STUDIO = { create };
})();
