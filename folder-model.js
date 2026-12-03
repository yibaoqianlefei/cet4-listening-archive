(() => {
  'use strict';

  const ink = '#3a271b';
  const sans = '"Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", sans-serif';
  const serif = '"Songti SC", SimSun, serif';
  const stockTiles = new Map();

  function dateOf(paper) {
    const session = paper.session || String(paper.id || '').split('-')[0];
    return session ? session.slice(0, 4) + ' 年 ' + Number(session.slice(4)) + ' 月' : '';
  }

  function makeCanvas(width, height) {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    return image;
  }

  function stockTile(tone, paper) {
    const key = tone.join(',') + ':' + paper;
    if (stockTiles.has(key)) return stockTiles.get(key);
    const width = 256, height = 256;
    const image = makeCanvas(width, height);
    const ctx = image.getContext('2d'), pixels = ctx.createImageData(width, height);
    let seed = 913;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const mottle = Float32Array.from({ length: 256 }, () => random() - .5);
    for (let y = 0; y < height; y += 1) {
      const gy = y / 16, iy = Math.floor(gy), fy = gy - iy;
      for (let x = 0; x < width; x += 1) {
        const gx = x / 16, ix = Math.floor(gx), fx = gx - ix;
        const upper = mottle[iy * 16 + ix] * (1 - fx) + mottle[iy * 16 + (ix + 1) % 16] * fx;
        const lower = mottle[((iy + 1) % 16) * 16 + ix] * (1 - fx) + mottle[((iy + 1) % 16) * 16 + (ix + 1) % 16] * fx;
        const grain = (random() - .5) * (paper ? 3.0 : 5.3) +
          (upper * (1 - fy) + lower * fy) * (paper ? 2.7 : 4.8);
        const i = (y * width + x) * 4;
        pixels.data[i] = tone[0] + grain;
        pixels.data[i + 1] = tone[1] + grain;
        pixels.data[i + 2] = tone[2] + grain;
        pixels.data[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    ctx.lineCap = 'round';
    for (let i = 0; i < (paper ? 140 : 265); i += 1) {
      const x = random() * width, y = random() * height;
      const angle = (random() - .5) * Math.PI;
      const length = .65 + random() * (paper ? 1.65 : 3.4);
      const a = (paper ? .014 : .028) + random() * (paper ? .013 : .025);
      ctx.strokeStyle = random() > .56 ? `rgba(255,255,255,${a})` : `rgba(66,47,29,${a})`;
      ctx.lineWidth = .42 + random() * .44;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(angle) * length / 2, y + Math.sin(angle) * length / 2 - .35,
        x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      ctx.stroke();
    }
    stockTiles.set(key, image);
    return image;
  }

  function mappedPaper(T, renderer, image) {
    const map = new T.CanvasTexture(image);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy() || 1);
    return new T.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
  }

  function surface(T, renderer, width, height, print, tone, paper = false) {
    const image = makeCanvas(width, height);
    const ctx = image.getContext('2d');
    ctx.fillStyle = ctx.createPattern(stockTile(tone, paper), 'repeat');
    ctx.fillRect(0, 0, width, height);
    print?.(ctx, width, height);
    const material = mappedPaper(T, renderer, image);
    if (paper) {
      // A weak neutral fill compensates the warm cabinet illumination. Using the
      // print map here as well keeps dark ink dark under that fill.
      material.emissive.setRGB(.012, .055, .137);
      material.emissiveMap = material.map;
    }
    return material;
  }

  function cutBoard(T, renderer) {
    return surface(T, renderer, 192, 32, (ctx, w, h) => {
      // Thin skin layers enclose the slightly softer pulp at the exposed cut.
      const layers = [[0, 2, '#79512c99'], [2, 2, '#b8976666'], [5, 1, '#72533044'],
        [24, 1, '#7b5b3555'], [28, 2, '#d0ad7777'], [30, 2, '#89643e99']];
      for (const [y, height, color] of layers) {
        ctx.fillStyle = color;
        ctx.fillRect(0, y, w, height);
      }
      ctx.fillStyle = '#87694355';
      for (let i = 0; i < 88; i += 1) ctx.fillRect((i * 43) % w, 5 + (i * 13) % (h - 10), .8, .42);
    }, [173, 143, 100]);
  }

  function writeChoice(ctx, text, x, y, width) {
    ctx.font = '600 13.2px ' + sans;
    if (ctx.measureText(text).width <= width) {
      ctx.fillText(text, x, y);
      return;
    }
    let split = 1;
    while (split < text.length && ctx.measureText(text.slice(0, split + 1)).width <= width) split += 1;
    ctx.fillText(text.slice(0, split), x, y - 7.5, width);
    ctx.fillText(text.slice(split), x, y + 7.5, width);
  }

  function printCover(ctx, paper) {
    const x = 38, right = 450, top = 304, header = 36, row = 44;
    const cell = (right - x) / 2, end = top + header + 4 * row;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = '650 20px ' + sans;
    ctx.fillText('大学英语' + paper.format.name + '听力真题', 256, 96);
    ctx.font = '900 58px ' + serif;
    ctx.fillText(paper.format.name + '听力档案', 256, 170, 432);
    ctx.font = '700 32px ' + sans;
    ctx.fillText(dateOf(paper), 256, 225, 434);
    ctx.font = '800 40px ' + sans;
    ctx.fillText(paper.shortLabel || '', 256, 275, 434);

    ctx.lineWidth = 1.7;
    ctx.strokeStyle = ink;
    ctx.strokeRect(x, top, right - x, end - top);
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const y = top + header + i * row;
      ctx.moveTo(x, y);
      ctx.lineTo(right, y);
    }
    ctx.moveTo(x + cell, top + header);
    ctx.lineTo(x + cell, end);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '700 18px ' + serif;
    ctx.fillText('材料目录', x + 11, top + 24);
    ctx.textBaseline = 'middle';
    for (const [i, title] of (paper.contents || []).slice(0, 8).entries()) {
      const itemX = x + (i < 4 ? 0 : cell);
      const y = top + header + (i % 4 + .5) * row;
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText(String(i + 1).padStart(2, '0'), itemX + 9, y);
      writeChoice(ctx, String(title), itemX + 27, y, cell - 36);
    }
    ctx.font = '650 15px Consolas, monospace';
    ctx.fillText('CET-' + paper.format.level + '  /  ' + paper.track, x, 650);
  }

  function printSpine(ctx, paper) {
    const session = paper.session;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 42px ' + sans;
    ctx.fillText(paper.format.name, 80, 280);
    ctx.font = '600 43px ' + sans;
    ctx.fillText(session.slice(0, 4), 80, 374);
    ctx.font = '600 40px ' + sans;
    ctx.fillText(Number(session.slice(4)) + '月', 80, 431);
    ctx.fillRect(44, 483, 72, 2);
    ctx.font = '650 48px ' + sans;
    Array.from(paper.shortLabel).forEach((character, index) => ctx.fillText(character, 80, 551 + index * 65));
  }

  function printSheet(ctx, paper) {
    const x = 36, right = 348;
    ctx.fillStyle = '#242424';
    ctx.font = '600 12px Consolas, monospace';
    ctx.fillText('COLLEGE ENGLISH TEST · ' + paper.format.band.toUpperCase(), x, 47, 312);
    ctx.font = '800 39px ' + serif;
    ctx.fillText('听力理解', x, 104);
    ctx.font = '600 17px ' + sans;
    ctx.fillText(paper.label || dateOf(paper), x, 142, 312);
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 161);
    ctx.lineTo(right, 161);
    ctx.stroke();
    ctx.font = '16px ' + sans;
    ctx.fillText('Part II  Listening Comprehension', x, 193, 312);
    ctx.font = '650 14px ' + sans;
    paper.format.english.forEach((name,i) => ctx.fillText('Section ' + 'ABC'[i] + '  ·  ' + name, x, 226 + 27*i));
    ctx.strokeStyle = '#adaba4';
    ctx.beginPath();
    for (let y = 332; y <= 476; y += 24) {
      ctx.moveTo(x, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();
  }

  function panelShape(T, width, height, slot, onRight) {
    const c = height / 2;
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(width, 0);
    if (onRight) {
      shape.lineTo(width, c - slot);
      shape.absarc(width, c, slot, -Math.PI / 2, Math.PI / 2, true);
    }
    shape.lineTo(width, height);
    shape.lineTo(0, height);
    if (!onRight) {
      shape.lineTo(0, c + slot);
      shape.absarc(0, c, slot, Math.PI / 2, -Math.PI / 2, true);
    }
    shape.closePath();
    return shape;
  }

  function faceBoard(T, width, height, slot, wall, onRight, detail) {
    const shape = panelShape(T, width, height - 2 * wall, slot, onRight);
    const board = new T.ExtrudeGeometry(shape, { depth: wall, bevelEnabled: false, curveSegments: detail ? 20 : 12 });
    const normal = board.attributes.normal;
    const pos = board.attributes.position;
    const uv = board.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      if (Math.abs(normal.getZ(i)) > .75) {
        uv.setXY(i, pos.getX(i) / width, (pos.getY(i) + wall) / height);
      } else {
        uv.setXY(i, (pos.getX(i) * .62 + pos.getY(i) * .26) / width, pos.getZ(i) / wall);
      }
    }

    // The outside carries the kraft artwork, the inside is dark, and the cut exposes the board edge.
    const surfaceIndex = (i) => normal.getZ(i) > .75 ? 0 : normal.getZ(i) < -.75 ? 1 : 2;
    board.clearGroups();
    let start = 0, last = surfaceIndex(0);
    for (let i = 3; i < normal.count; i += 3) {
      const index = surfaceIndex(i);
      if (index === last) continue;
      board.addGroup(start, i - start, last);
      start = i;
      last = index;
    }
    board.addGroup(start, normal.count - start, last);
    return board;
  }

  function sheetRim(T, width, height, thickness, columns, rows) {
    const positions = [], indices = [];
    const outline = [[height / 2, width / 2], [height / 2, -width / 2],
      [-height / 2, -width / 2], [-height / 2, width / 2]];
    for (const [side, a] of outline.entries()) {
      const b = outline[(side + 1) % outline.length];
      const count = side % 2 ? rows : columns;
      const base = positions.length / 3;
      for (let i = 0; i <= count; i += 1) {
        const t = i / count;
        const y = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        positions.push(thickness / 2, y, z, -thickness / 2, y, z);
        if (i < count) {
          const p = base + i * 2;
          indices.push(p, p + 2, p + 1, p + 2, p + 3, p + 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function create(T, renderer, paper, dimensions, options = {}) {
    const { width, height, thickness } = dimensions;
    const detail = Boolean(options.detail);
    const halfDepth = width / 2;
    const halfThickness = thickness / 2;
    const wall = .00185;
    const gap = .0011;
    const slot = .0235;
    const group = new T.Group(), sleeve = new T.Group(), tray = new T.Group(), sheet = new T.Group(), stack = new T.Group();
    group.name = 'archive-box-' + (paper.id || 'blank');
    if (paper.id) group.userData.paperId = paper.id;
    sleeve.name = 'archive-sleeve';
    tray.name = 'archive-inner-tray';
    sheet.name = 'archive-test-paper';
    stack.name = 'archive-paper-stack';
    group.add(sleeve, tray);
    tray.add(stack, sheet);

    const geometries = new Set();
    const materials = new Set();
    function register(geometry, material) {
      geometries.add(geometry);
      if (Array.isArray(material)) {
        for (const item of material) materials.add(item);
      } else {
        materials.add(material);
      }
    }
    function mesh(parent, geometry, material, x, y, z) {
      register(geometry, material);
      const object = new T.Mesh(geometry, material);
      object.position.set(x, y, z);
      parent.add(object);
      return object;
    }
    function board(parent, size, pos, material, layerAxis) {
      const geometry = new T.BoxGeometry(...size);
      if (layerAxis !== undefined && Array.isArray(material)) {
        const p = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
        const get = ['getX', 'getY', 'getZ'][layerAxis];
        for (const part of geometry.groups) {
          if (material[part.materialIndex] !== exposed) continue;
          for (let i = part.start; i < part.start + part.count; i += 1) {
            const vertex = geometry.index.getX(i);
            uv.setY(vertex, .5 + p[get](vertex) / size[layerAxis]);
          }
        }
      }
      return mesh(parent, geometry, material, ...pos);
    }

    const kraft = [210, 179, 136];
    const copierPaper = [240, 246, 253];
    const fine = detail ? 2 : 1;
    const cover = surface(T, renderer, 512 * fine, 710 * fine, (ctx) => {
      ctx.scale(fine, fine);
      printCover(ctx, paper);
    }, kraft);
    const outside = surface(T, renderer, 80, 160, null, kraft);
    const spine = surface(T, renderer, 160 * fine, 1220 * fine, (ctx) => {
      ctx.scale(fine, fine);
      printSpine(ctx, paper);
    }, kraft);
    spine.name = 'archive-spine-' + paper.id;
    const interior = surface(T, renderer, 96, 128, null, [111, 87, 60]);
    const exposed = cutBoard(T, renderer);
    const trayBoard = surface(T, renderer, 128, 192, null, [196, 166, 121]);
    const trayInside = surface(T, renderer, 128, 192, null, [177, 149, 109]);
    const pageEdge = new T.MeshStandardMaterial({ color: 0xe3e7ee, roughness: 1 });
    const pageSurface = surface(T, renderer, 128, 192, null, copierPaper, true);

    const front = mesh(sleeve, faceBoard(T, width, height, slot, wall, true, detail),
      [cover, interior, exposed], halfThickness - wall, wall, halfDepth);
    front.rotation.y = Math.PI / 2;
    const back = mesh(sleeve, faceBoard(T, width, height, slot, wall, false, detail),
      [outside, interior, exposed], -halfThickness + wall, wall, -halfDepth);
    back.rotation.y = -Math.PI / 2;

    // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z.
    board(sleeve, [thickness, wall, width], [0, height - wall / 2, 0],
      [outside, outside, outside, interior, outside, exposed], 1);
    board(sleeve, [thickness, wall, width], [0, wall / 2, 0],
      [outside, outside, interior, outside, outside, exposed], 1);
    board(sleeve, [thickness - 2 * wall, height - 2 * wall, wall],
      [0, height / 2, halfDepth - wall / 2],
      [exposed, exposed, exposed, exposed, spine, interior], 2);

    const trayThickness = thickness - 2 * wall - 2 * gap;
    const trayHeight = height - 2 * wall - 2 * gap;
    const openEdge = -halfDepth + gap;
    const closedEdge = halfDepth - wall - gap;
    const trayWidth = closedEdge - openEdge;
    const centerZ = (openEdge + closedEdge) / 2;
    const shellEdge = trayThickness / 2;
    const wallInTray = .0016;
    const apron = .0064;
    board(tray, [wallInTray, trayHeight, trayWidth], [-shellEdge + wallInTray / 2, height / 2, centerZ],
      [trayInside, trayBoard, exposed, exposed, exposed, exposed], 0);
    for (const sign of [-1, 1]) {
      board(tray, [trayThickness - wallInTray, wallInTray, trayWidth],
        [wallInTray / 2, height / 2 + sign * (trayHeight - wallInTray) / 2, centerZ],
        trayBoard);
    }
    board(tray, [trayThickness - wallInTray, trayHeight - 2 * wallInTray, wallInTray],
      [wallInTray / 2, height / 2, openEdge + wallInTray / 2], trayBoard);
    board(tray, [trayThickness - wallInTray, trayHeight - 2 * wallInTray, wallInTray],
      [wallInTray / 2, height / 2, closedEdge - wallInTray / 2], trayInside);
    // The opening edge folds back into a rigid lip for a thumb to grip.
    board(tray, [wallInTray, trayHeight - 2 * wallInTray, apron],
      [shellEdge - wallInTray / 2, height / 2, openEdge + apron / 2],
      [trayBoard, trayInside, exposed, exposed, exposed, exposed], 0);

    const grip = new T.Object3D();
    grip.name = 'archive-tray-grip';
    grip.position.set(shellEdge + .001, height / 2, openEdge + apron * .73);
    tray.add(grip);

    const sheetHeight = trayHeight - .034;
    const sheetNearZ = openEdge + apron + .002;
    const sheetFarZ = closedEdge - .0105;
    const sheetWidth = sheetFarZ - sheetNearZ;
    const sheetCenterZ = (sheetFarZ + sheetNearZ) / 2;
    const sheetThickness = .00016, layerGap = .000021, sheetsInStack = 8;
    const stackBase = -shellEdge + wallInTray + .00028;
    const layerPitch = sheetThickness + layerGap;
    const stackTop = stackBase + sheetsInStack * layerPitch - layerGap;
    const stackGeometry = new T.BoxGeometry(sheetThickness, sheetHeight - .0004, sheetWidth - .0004);
    const stackMaterials = [pageSurface, pageSurface, pageEdge, pageEdge, pageEdge, pageEdge];
    register(stackGeometry, stackMaterials);
    const paperLayers = new T.InstancedMesh(stackGeometry, stackMaterials, sheetsInStack);
    paperLayers.name = 'archive-remaining-sheets';
    const place = new T.Matrix4();
    for (let i = 0; i < sheetsInStack; i += 1) {
      place.makeTranslation(stackBase + sheetThickness / 2 + i * layerPitch,
        height / 2 + (i % 3 - 1) * .00010, sheetCenterZ + (i % 4 - 1.5) * .00008);
      paperLayers.setMatrixAt(i, place);
    }
    paperLayers.computeBoundingBox();
    stack.add(paperLayers);

    sheet.position.set(stackTop + .000045 + sheetThickness / 2, height / 2, sheetCenterZ);
    const printedPaper = detail ? surface(T, renderer, 576, 816, (ctx) => {
      ctx.scale(1.5, 1.5);
      printSheet(ctx, paper);
    }, copierPaper, true) : pageSurface;
    const deformable = [];
    function sheetFace(geometry, material) {
      geometry.attributes.position.setUsage(T.DynamicDrawUsage);
      geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
      const face = mesh(sheet, geometry, material, 0, 0, 0);
      deformable.push({ geometry, rest: Float32Array.from(geometry.attributes.position.array) });
      return face;
    }
    if (detail) {
      const columns = 24, rows = 34;
      const frontPage = new T.PlaneGeometry(sheetWidth, sheetHeight, columns, rows)
        .rotateY(Math.PI / 2).translate(sheetThickness / 2, 0, 0);
      const backPage = new T.PlaneGeometry(sheetWidth, sheetHeight, columns, rows)
        .rotateY(-Math.PI / 2).translate(-sheetThickness / 2, 0, 0);
      sheetFace(frontPage, printedPaper).name = 'archive-page-print';
      sheetFace(backPage, pageSurface).name = 'archive-page-reverse';
      sheetFace(sheetRim(T, sheetWidth, sheetHeight, sheetThickness, columns, rows), pageEdge).name = 'archive-page-cut';
    } else {
      sheetFace(new T.BoxGeometry(sheetThickness, sheetHeight, sheetWidth),
        [printedPaper, pageSurface, pageEdge, pageEdge, pageEdge, pageEdge]).name = 'archive-page-print';
    }
    // The four +X corners read left-to-right, top-to-bottom, with winding around the page.
    const sheetCorners = [[1, 1], [1, -1], [-1, -1], [-1, 1]]
      .map(([y, z]) => [sheetThickness / 2, y * sheetHeight / 2, z * sheetWidth / 2]);
    let currentCorners = sheetCorners;
    const bendPoint = new T.Vector3();
    function deformSheet(transform) {
      const point = (x, y, z) => {
        bendPoint.set(x, y, z);
        const result = transform?.(bendPoint) ?? bendPoint;
        return Array.isArray(result) ? bendPoint.fromArray(result) : result;
      };
      for (const { geometry, rest } of deformable) {
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i += 1) {
          const at = i * 3;
          const next = point(rest[at], rest[at + 1], rest[at + 2]);
          positions.setXYZ(i, next.x, next.y, next.z);
        }
        positions.needsUpdate = true;
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
      }
      currentCorners = transform ? sheetCorners.map(([x, y, z]) => {
        const next = point(x, y, z);
        return [next.x, next.y, next.z];
      }) : sheetCorners;
    }

    const travel = Math.max(width - .017, sheetFarZ + halfDepth + .00245);
    function setPull(value) {
      const fraction = Math.max(0, Math.min(1, Number(value) || 0));
      tray.position.z = -travel * fraction;
    }

    let disposed = false;
    function dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      paperLayers.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
      geometries.clear();
      materials.clear();
      group.clear();
    }

    const clearances = { width, height, thickness, travel,
      slotRadius: slot, gripWidth: apron, sleeveFrontX: halfThickness, sleeveOpeningZ: -halfDepth,
      trayFrontX: shellEdge, trayLipEndZ: openEdge + apron,
      sheet: { width: sheetWidth, height: sheetHeight, thickness: sheetThickness, rest: sheet.position.toArray() },
      stackTop };
    return { group, sleeve, tray, sheet, stack, grip, sheetCorners, clearances, setPull, deformSheet,
      getSheetCorners: () => currentCorners, faceImage: printedPaper.map.image, dispose };
  }

  // The sleeve opens toward -Z. Its printed face is +X and the base is y = 0.
  function createCollection(T,renderer) {
    const group = new T.Group();
    group.name = 'collection-box';
    group.userData.collection = true;
    const cloth = surface(T,renderer,192,192,null,[88,101,80]);
    const rim = surface(T,renderer,96,64,null,[182,159,122]);
    const lid = surface(T,renderer,640,448,(ctx)=>{
      ctx.strokeStyle='#b9c1a5'; ctx.lineWidth=2; ctx.strokeRect(19,19,602,410);
      ctx.fillStyle='#f3edd7'; ctx.fillRect(149,132,342,183);
      ctx.strokeStyle='#6d735b'; ctx.strokeRect(156,139,328,169);
      ctx.textAlign='center'; ctx.fillStyle='#30392d'; ctx.font='700 56px '+serif;
      ctx.fillText('收藏档案',320,220);
      ctx.font='25px '+sans; ctx.fillText('词汇　·　句子',320,273);
    },[93,110,86]);
    function slab(w,h,z,y,material) {
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,z),material);
      mesh.position.y=y; mesh.castShadow=mesh.receiveShadow=true; group.add(mesh);
    }
    slab(.304,.031,.219,.0155,cloth);
    slab(.302,.004,.217,.033,rim);
    slab(.307,.009,.222,.0395,[cloth,cloth,lid,cloth,cloth,cloth]);
    return group;
  }
  window.CET_BOX_MODEL = Object.freeze({ create, createCollection });
})();
