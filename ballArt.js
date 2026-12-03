(function (global) {
  "use strict";

  const TAU = Math.PI * 2;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  const mixColor = global.HoopFlickShared.mixColor;
  const roundRectPath = global.HoopFlickShared.roundRectPath;

  function circlePath(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
  }

  function fillCircle(ctx, x, y, radius, color) {
    ctx.fillStyle = color;
    circlePath(ctx, x, y, radius);
    ctx.fill();
  }

  function strokeCircle(ctx, x, y, radius, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    circlePath(ctx, x, y, radius);
    ctx.stroke();
  }

  function strokePolyline(ctx, points, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
  }

  function drawTeardrop(ctx, x, y, length, width, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -length * 0.58);
    ctx.bezierCurveTo(width * 0.62, -length * 0.18, width * 0.55, length * 0.4, 0, length * 0.5);
    ctx.bezierCurveTo(-width * 0.55, length * 0.4, -width * 0.62, -length * 0.18, 0, -length * 0.58);
    ctx.fill();
    ctx.restore();
  }

  function drawSparkle(ctx, x, y, radius, color, alpha) {
    if (radius <= 0.001) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius * 0.16, y - radius * 0.16);
    ctx.lineTo(x + radius, y);
    ctx.lineTo(x + radius * 0.16, y + radius * 0.16);
    ctx.lineTo(x, y + radius);
    ctx.lineTo(x - radius * 0.16, y + radius * 0.16);
    ctx.lineTo(x - radius, y);
    ctx.lineTo(x - radius * 0.16, y - radius * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSeams(ctx, r, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * r;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-0.58 * r, -0.84 * r);
    ctx.quadraticCurveTo(0.22 * r, 0, -0.58 * r, 0.84 * r);
    ctx.moveTo(0.58 * r, -0.84 * r);
    ctx.quadraticCurveTo(-0.22 * r, 0, 0.58 * r, 0.84 * r);
    ctx.stroke();
  }

  function drawAnnularWedge(ctx, inner, outer, start, end, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, outer, start, end);
    ctx.arc(0, 0, inner, end, start, true);
    ctx.closePath();
    ctx.fill();
  }

  function drawCapsule(ctx, x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function classicBase(ctx, r, art) {
    drawSeams(ctx, r, art.seams, 0.11);
  }

  function invertedBase(ctx, r, art) {
    drawSeams(ctx, r, art.seams, 0.1);
  }

  function watermelonBase(ctx, r, art) {
    const seeds = [
      [-0.38, -0.35, -0.72], [0, -0.47, 0], [0.4, -0.28, 0.72],
      [-0.5, 0.1, -1.18], [-0.16, 0.2, -2.7], [0.23, 0.19, 2.7], [0.5, 0.2, 1.18]
    ];
    for (const seed of seeds) {
      drawTeardrop(ctx, seed[0] * r, seed[1] * r, 0.23 * r, 0.13 * r, seed[2], art.seed);
      fillCircle(ctx, (seed[0] - Math.sin(seed[2]) * 0.045) * r, (seed[1] - Math.cos(seed[2]) * 0.045) * r, 0.025 * r, "#ffffff");
    }
    strokeCircle(ctx, 0, 0, r * 0.82, art.innerRind, 0.06 * r);
  }

  const MAGMA_CRACKS = [
    [[-0.92, -0.24], [-0.46, -0.12], [-0.18, -0.34], [0.08, -0.12]],
    [[0.08, -0.12], [0.35, -0.02], [0.62, -0.22], [0.92, -0.12]],
    [[-0.2, -0.98], [-0.12, -0.58], [0.08, -0.35], [0.08, -0.12]],
    [[0.08, -0.12], [0.2, 0.2], [0.06, 0.5], [0.24, 0.94]],
    [[-0.72, 0.64], [-0.42, 0.38], [-0.18, 0.48], [0.06, 0.5]]
  ];

  function magmaBase(ctx, r, art) {
    ctx.fillStyle = art.plate;
    const plates = [[-0.5, -0.5, 0.32], [0.42, -0.46, 0.29], [-0.48, 0.42, 0.27], [0.48, 0.48, 0.25]];
    for (const plate of plates) {
      ctx.beginPath();
      ctx.arc(plate[0] * r, plate[1] * r, plate[2] * r, 0.2, Math.PI * 1.7);
      ctx.lineTo(plate[0] * r, plate[1] * r);
      ctx.fill();
    }
  }

  function magmaGlow(ctx, r, art, time, heat) {
    const pulse = 1 + 0.15 * Math.sin(time * 4);
    const boost = 1 + heat * 0.4;
    for (const crack of MAGMA_CRACKS) {
      const points = crack.map((point) => [point[0] * r, point[1] * r]);
      strokePolyline(ctx, points, art.crackOuter, 0.16 * r * pulse * boost);
      strokePolyline(ctx, points, heat > 0 ? mixColor(art.crackInner, "#fff7cf", heat) : art.crackInner, 0.06 * r * pulse * boost);
    }
  }

  function toxicBase(ctx, r, art) {
    fillCircle(ctx, 0, 0, 0.14 * r, art.symbol);
    for (let i = 0; i < 3; i += 1) {
      const center = -Math.PI * 0.5 + i * TAU / 3;
      drawAnnularWedge(ctx, 0.24 * r, 0.72 * r, center - 0.48, center + 0.48, art.symbol);
    }
  }

  function toxicGlow(ctx, r, art, time, heat) {
    const bubbles = [[-0.55, -0.42, 0.1, 0], [0.54, 0.12, 0.13, 1.8], [-0.2, 0.58, 0.08, 3.4]];
    ctx.globalAlpha *= 0.7 + 0.3 * heat;
    for (const bubble of bubbles) {
      const pulse = 1 + 0.16 * Math.sin(time * 4.5 + bubble[3]);
      strokeCircle(ctx, bubble[0] * r, bubble[1] * r, bubble[2] * r * pulse, mixColor(art.bubble, "#ffffff", heat * 0.55), 0.055 * r);
    }
  }

  function bloodMoonBase(ctx, r, art) {
    const craters = [[-0.42, -0.32, 0.25], [0.38, -0.42, 0.16], [0.4, 0.3, 0.23], [-0.35, 0.48, 0.14]];
    for (const crater of craters) {
      fillCircle(ctx, crater[0] * r, crater[1] * r, crater[2] * r, art.crater);
      ctx.strokeStyle = art.craterLip;
      ctx.lineWidth = 0.055 * r;
      ctx.beginPath();
      ctx.arc(crater[0] * r, crater[1] * r, crater[2] * r * 0.78, 0.15, Math.PI * 0.92);
      ctx.stroke();
    }
  }

  // [centre y, start x, end x, wave phase]; bands taper at both ends and alternate sides.
  const ZEBRA_STRIPES = [
    [-0.74, -0.85, 0.55, 0.4], [-0.38, -0.25, 1.1, 1.6], [0, -1.1, 0.6, 3.1],
    [0.38, -0.45, 1.1, 4.2], [0.74, -0.95, 0.45, 5.3]
  ];

  function zebraBase(ctx, r, art) {
    ctx.fillStyle = art.stripe;
    for (const stripe of ZEBRA_STRIPES) {
      const top = [];
      const bottom = [];
      for (let i = 0; i <= 10; i += 1) {
        const u = i / 10;
        const x = stripe[1] + (stripe[2] - stripe[1]) * u;
        const y = stripe[0] + 0.1 * Math.sin(x * 2.4 + stripe[3]);
        const half = 0.1 * Math.pow(Math.sin(Math.PI * u), 0.6);
        top.push([x * r, (y - half) * r]);
        bottom.push([x * r, (y + half) * r]);
      }
      ctx.beginPath();
      ctx.moveTo(top[0][0], top[0][1]);
      for (const point of top) ctx.lineTo(point[0], point[1]);
      for (let i = bottom.length - 1; i >= 0; i -= 1) ctx.lineTo(bottom[i][0], bottom[i][1]);
      ctx.closePath();
      ctx.fill();
    }
  }

  function continent(ctx, r, points, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.05 * r;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(points[0][0] * r, points[0][1] * r);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0] * r, points[i][1] * r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function earthBase(ctx, r, art, time, heat, options) {
    continent(ctx, r, [[-0.86, -0.4], [-0.52, -0.66], [-0.18, -0.48], [-0.3, -0.08], [-0.62, 0.02]], art.land, art.coast);
    continent(ctx, r, [[0.12, -0.62], [0.6, -0.52], [0.78, -0.16], [0.42, 0.02], [0.08, -0.22]], art.land, art.coast);
    continent(ctx, r, [[-0.1, 0.12], [0.3, 0.1], [0.5, 0.48], [0.12, 0.78], [-0.28, 0.52]], art.land, art.coast);
    ctx.save();
    ctx.rotate((options.rotation || 0) * 0.15 + time * 0.15);
    ctx.globalAlpha = 0.9;
    drawCapsule(ctx, -0.74 * r, -0.25 * r, -0.1 * r, -0.35 * r, 0.12 * r, art.cloud);
    drawCapsule(ctx, 0.12 * r, 0.43 * r, 0.7 * r, 0.28 * r, 0.1 * r, art.cloud);
    ctx.restore();
  }

  function cyberpunkBase(ctx, r, art) {
    ctx.save();
    ctx.rotate(-0.62);
    drawCapsule(ctx, -1.2 * r, 0, 1.2 * r, 0, 0.28 * r, art.band);
    ctx.restore();
  }

  function cyberpunkGlow(ctx, r, art, time, heat) {
    const traces = [
      [[-0.72, -0.5], [-0.36, -0.5], [-0.36, -0.2], [-0.08, -0.2]],
      [[0.14, -0.7], [0.14, -0.36], [0.48, -0.36], [0.48, -0.1]],
      [[-0.62, 0.14], [-0.22, 0.14], [-0.22, 0.52], [0.08, 0.52]],
      [[0.26, 0.1], [0.58, 0.1], [0.58, 0.52], [0.74, 0.52]]
    ];
    const lit = Math.floor(time / 0.25) % traces.length;
    for (let i = 0; i < traces.length; i += 1) {
      const points = traces[i].map((point) => [point[0] * r, point[1] * r]);
      const bright = i === lit;
      const color = bright ? mixColor(art.circuit, "#ffffff", 0.72) : mixColor(art.circuit, "#ffffff", heat * 0.4);
      strokePolyline(ctx, points, color, (bright ? 0.105 : 0.08) * r);
      const end = points[points.length - 1];
      fillCircle(ctx, end[0], end[1], (bright ? 0.115 : 0.085) * r, color);
    }
  }

  function neonGlow(ctx, r, art, time, heat) {
    const phase = time % 3.4;
    const flicker = phase > 3.18 && phase < 3.28 ? 0.42 : 1;
    ctx.globalAlpha *= flicker;
    const core = mixColor(art.tubeCore, "#ffffff", heat * 0.6);
    const drawTube = (path) => {
      ctx.beginPath();
      path();
      ctx.strokeStyle = art.tubeHalo;
      ctx.lineWidth = 0.24 * r;
      ctx.globalAlpha *= 0.35;
      ctx.stroke();
      ctx.globalAlpha /= 0.35;
      ctx.strokeStyle = art.tube;
      ctx.lineWidth = 0.12 * r;
      ctx.stroke();
      ctx.strokeStyle = core;
      ctx.lineWidth = 0.045 * r;
      ctx.stroke();
    };
    ctx.lineCap = "round";
    drawTube(() => { ctx.moveTo(-r, 0); ctx.lineTo(r, 0); });
    drawTube(() => { ctx.moveTo(0.52 * r, -0.84 * r); ctx.quadraticCurveTo(-0.25 * r, 0, 0.52 * r, 0.84 * r); });
  }

  function goldBase(ctx, r, art) {
    drawSeams(ctx, r, art.engraving, 0.08);
  }

  function goldGlow(ctx, r, art, time) {
    const phase = time % 1.8;
    const u = phase < 0.4 ? phase / 0.4 : 0;
    const size = u > 0 ? Math.sin(u * Math.PI) * 0.35 * r : 0;
    drawSparkle(ctx, -0.34 * r, -0.43 * r, size, art.sparkle, 0.95);
  }

  function ghostBase(ctx, r, art, time, heat, options) {
    const blinkPhase = time % 3.2;
    const blink = blinkPhase > 2.98 && blinkPhase < 3.1 ? 0.12 : 1;
    const look = options.look || { x: 0, y: 0 };
    const shiftX = clamp(look.x || 0, -1, 1) * 0.08 * r;
    const shiftY = clamp(look.y || 0, -1, 1) * 0.08 * r;
    for (const side of [-1, 1]) {
      ctx.fillStyle = art.face;
      ctx.beginPath();
      ctx.ellipse(side * 0.3 * r + shiftX, -0.08 * r + shiftY, 0.12 * r, 0.19 * r * blink, 0, 0, TAU);
      ctx.fill();
      if (blink > 0.5) fillCircle(ctx, side * 0.3 * r + shiftX - 0.035 * r, -0.13 * r + shiftY, 0.025 * r, "#ffffff");
    }
    const baseAlpha = ctx.globalAlpha;
    ctx.globalAlpha = baseAlpha * 0.6;
    fillCircle(ctx, -0.58 * r, 0.24 * r, 0.12 * r, art.cheek);
    fillCircle(ctx, 0.58 * r, 0.24 * r, 0.12 * r, art.cheek);
    ctx.globalAlpha = baseAlpha;
    ctx.fillStyle = art.face;
    ctx.beginPath();
    ctx.ellipse(0, 0.3 * r, 0.1 * r, 0.07 * r, 0, 0, TAU);
    ctx.fill();
  }

  function matrixGlow(ctx, r, art, time, heat) {
    const columns = [-0.68, -0.34, 0, 0.34, 0.68];
    const baseAlpha = ctx.globalAlpha;
    ctx.lineCap = "round";
    for (let c = 0; c < columns.length; c += 1) {
      const speed = 0.42 + c * 0.08;
      const offset = ((time * speed + c * 0.19) % 1.45) * 2.0 - 1.15;
      for (let i = 0; i < 7; i += 1) {
        let y = offset - i * 0.24;
        while (y < -1.15) y += 2.3;
        while (y > 1.15) y -= 2.3;
        const head = i === 0;
        ctx.globalAlpha = baseAlpha * (head ? 1 : 0.36 + (6 - i) * 0.07);
        drawCapsule(ctx, columns[c] * r, y * r, columns[c] * r, (y + 0.16) * r, 0.1 * r, head ? mixColor(art.rainHead, "#ffffff", heat * 0.45) : art.rain);
      }
    }
  }

  function sunUnder(ctx, r, art, time, heat) {
    ctx.save();
    ctx.rotate(time * 0.6);
    const drawRays = (color, inner, long, short) => {
      ctx.fillStyle = color;
      for (let i = 0; i < 10; i += 1) {
        const angle = i * TAU / 10;
        const tip = (i % 2 ? short : long) * (1 + heat * 0.2) * r;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle - 0.14) * inner * r, Math.sin(angle - 0.14) * inner * r);
        ctx.lineTo(Math.cos(angle) * tip, Math.sin(angle) * tip);
        ctx.lineTo(Math.cos(angle + 0.14) * inner * r, Math.sin(angle + 0.14) * inner * r);
        ctx.closePath();
        ctx.fill();
      }
    };
    drawRays(art.coronaEdge, 0.96, 1.39, 1.27);
    drawRays(art.corona, 0.98, 1.32, 1.2);
    ctx.restore();
  }

  function sunBase(ctx, r, art) {
    fillCircle(ctx, 0, 0, 0.55 * r, art.core);
    ctx.strokeStyle = art.flare;
    ctx.lineWidth = 0.1 * r;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-0.1 * r, -0.08 * r, 0.7 * r, -2.75, -1.18);
    ctx.moveTo(-0.58 * r, 0.42 * r);
    ctx.arc(0.06 * r, 0.12 * r, 0.7 * r, 2.7, 1.22, true);
    ctx.stroke();
  }

  // Deterministic per-tile/per-beat choice (the draw path never uses Math.random).
  function hashCell(a, b, c) {
    return (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0;
  }

  function fillTriangle(ctx, r, a, b, c, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(a[0] * r, a[1] * r);
    ctx.lineTo(b[0] * r, b[1] * r);
    ctx.lineTo(c[0] * r, c[1] * r);
    ctx.closePath();
    ctx.fill();
  }

  // A brilliant-cut gem: a hexagonal table, a ring of star facets and a ring of girdle facets.
  const CRYSTAL_INNER = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * TAU / 6 + 0.3) * 0.48, Math.sin(i * TAU / 6 + 0.3) * 0.48]);
  const CRYSTAL_OUTER = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i + 0.5) * TAU / 6 + 0.3) * 1.3, Math.sin((i + 0.5) * TAU / 6 + 0.3) * 1.3]);

  function crystalBase(ctx, r, art) {
    for (let i = 0; i < 6; i += 1) {
      const next = (i + 1) % 6;
      fillTriangle(ctx, r, CRYSTAL_INNER[i], CRYSTAL_INNER[next], CRYSTAL_OUTER[i], i % 2 ? art.body : art.facetDark);
      fillTriangle(ctx, r, CRYSTAL_INNER[next], CRYSTAL_OUTER[i], CRYSTAL_OUTER[next], i % 2 ? art.facetLight : art.body);
    }
    ctx.fillStyle = art.facetLight;
    ctx.beginPath();
    CRYSTAL_INNER.forEach((point, i) => (i ? ctx.lineTo(point[0] * r, point[1] * r) : ctx.moveTo(point[0] * r, point[1] * r)));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = art.edge;
    ctx.lineWidth = 0.04 * r;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const next = (i + 1) % 6;
      ctx.moveTo(CRYSTAL_INNER[i][0] * r, CRYSTAL_INNER[i][1] * r);
      ctx.lineTo(CRYSTAL_OUTER[i][0] * r, CRYSTAL_OUTER[i][1] * r);
      ctx.lineTo(CRYSTAL_INNER[next][0] * r, CRYSTAL_INNER[next][1] * r);
    }
    ctx.stroke();
  }

  function crystalGlow(ctx, r, art, time, heat) {
    const twinkle = (offset, x, y, size) => {
      const phase = (time + offset) % 2.2;
      const u = phase < 0.45 ? phase / 0.45 : 0;
      drawSparkle(ctx, x * r, y * r, Math.sin(u * Math.PI) * size * (1 + heat * 0.3) * r, art.sparkle, 0.95);
    };
    twinkle(0, -0.3, -0.42, 0.36);
    twinkle(1.1, 0.4, 0.32, 0.24);
  }

  // Three layers of flame feathers fanning out from below the centre.
  const PHOENIX_LAYERS = [
    ["feather", 1.3, 0.36, 7, 1.2],
    ["featherInner", 0.96, 0.3, 6, 0.98],
    ["featherTip", 0.58, 0.22, 5, 0.76]
  ];

  function phoenixBase(ctx, r, art, time, heat) {
    const originY = 0.66;
    for (const [key, length, width, count, spread] of PHOENIX_LAYERS) {
      const color = key === "featherTip" ? mixColor(art.featherTip, "#ffffff", heat * 0.6) : art[key];
      const sway = key === "feather" ? 0 : 0.05 * Math.sin(time * 5 + length * 4);
      for (let i = 0; i < count; i += 1) {
        const angle = -spread + (2 * spread * i) / (count - 1) + sway;
        const x = Math.sin(angle) * length * 0.5;
        const y = originY - Math.cos(angle) * length * 0.5;
        drawTeardrop(ctx, x * r, y * r, length * r, width * r, angle, color);
      }
    }
  }

  // Overlapping scales, top rows first so each row tucks under the next.
  function dragonBase(ctx, r, art) {
    const size = 0.34;
    ctx.lineWidth = 0.05 * r;
    ctx.strokeStyle = art.scaleEdge;
    for (let row = 0; row < 9; row += 1) {
      const y = -1.3 + row * 0.29;
      const shift = row % 2 ? size : 0;
      for (let x = -1.4 + shift; x <= 1.4; x += size * 2) {
        ctx.fillStyle = row % 2 ? art.scale : mixColor(art.scale, art.body, 0.45);
        ctx.beginPath();
        ctx.arc(x * r, y * r, size * r, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x * r, y * r, size * r * 0.92, 0.25, Math.PI - 0.25);
        ctx.stroke();
      }
    }
  }

  // A slit-pupil eye that stays upright, blinks and looks where the ball is heading.
  function dragonGlow(ctx, r, art, time, heat, options) {
    const blinkPhase = time % 4.1;
    const open = blinkPhase > 3.86 && blinkPhase < 4.0 ? 0.12 : 1;
    const look = options.look || { x: 0, y: 0 };
    const eyeW = 0.64 * r;
    const eyeH = 0.3 * r * open;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-eyeW, 0);
    ctx.quadraticCurveTo(0, -eyeH * 2, eyeW, 0);
    ctx.quadraticCurveTo(0, eyeH * 2, -eyeW, 0);
    ctx.closePath();
    ctx.fillStyle = mixColor(art.eye, "#fff6c8", heat * 0.5);
    ctx.fill();
    ctx.save();
    ctx.clip();
    fillCircle(ctx, 0, 0, 0.3 * r, mixColor(art.eye, "#ff7a1f", 0.45));
    fillCircle(ctx, 0, 0, 0.21 * r, mixColor(art.eye, "#fff6c8", heat * 0.5));
    const pupilX = clamp(look.x || 0, -1, 1) * 0.16 * r;
    ctx.fillStyle = art.pupil;
    ctx.beginPath();
    ctx.ellipse(pupilX, 0, 0.065 * r, 0.27 * r, 0, 0, TAU);
    ctx.fill();
    fillCircle(ctx, pupilX - 0.13 * r, -0.1 * r, 0.05 * r, "#ffffff");
    ctx.restore();
    ctx.strokeStyle = art.outline;
    ctx.lineWidth = 0.075 * r;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  function stormBase(ctx, r, art) {
    drawCapsule(ctx, -0.95 * r, -0.45 * r, 0.25 * r, -0.62 * r, 0.34 * r, art.cloud);
    drawCapsule(ctx, -0.2 * r, 0.05 * r, 0.95 * r, -0.12 * r, 0.3 * r, art.cloud);
    drawCapsule(ctx, -0.85 * r, 0.55 * r, 0.35 * r, 0.42 * r, 0.32 * r, art.cloud);
    drawCapsule(ctx, -0.7 * r, -0.5 * r, -0.05 * r, -0.6 * r, 0.12 * r, art.cloudLight);
    drawCapsule(ctx, 0.05 * r, -0.02 * r, 0.65 * r, -0.12 * r, 0.1 * r, art.cloudLight);
    drawCapsule(ctx, -0.6 * r, 0.5 * r, 0.05 * r, 0.42 * r, 0.1 * r, art.cloudLight);
  }

  const STORM_BOLT = [[0.18, -0.92], [-0.16, -0.18], [0.12, -0.12], [-0.22, 0.86]];

  // The bolt idles dim and strikes in a double flicker; on fire it stays lit.
  function stormGlow(ctx, r, art, time, heat) {
    const phase = time % 2.6;
    const strike = (phase < 0.1 || (phase > 0.18 && phase < 0.26)) ? 1 : 0;
    const lit = Math.max(strike, heat);
    if (strike) {
      ctx.save();
      ctx.globalAlpha *= 0.28;
      fillCircle(ctx, 0, 0, r, art.cloudLight);
      ctx.restore();
    }
    const points = STORM_BOLT.map((point) => [point[0] * r, point[1] * r]);
    ctx.save();
    ctx.globalAlpha *= 0.9 + 0.1 * lit;
    strokePolyline(ctx, points, art.bolt, (0.14 + 0.06 * lit) * r);
    strokePolyline(ctx, points, lit ? art.boltCore : mixColor(art.bolt, "#ffffff", 0.5), (0.04 + 0.02 * lit) * r);
    ctx.restore();
  }

  // Mirror tiles on a latitude/longitude grid projected onto the sphere: tiles narrow toward
  // the edges and poles, and the longitudes turn with the ball like a spinning disco ball.
  const DISCO_ROWS = 10;
  const DISCO_COLUMNS = 20;

  function forEachDiscoTile(r, rotation, visit) {
    const step = TAU / DISCO_COLUMNS;
    const spin = rotation * 0.5;
    const turns = Math.floor(spin / step);
    const offset = spin - turns * step;
    for (let row = 0; row < DISCO_ROWS; row += 1) {
      const top = -Math.PI / 2 + (row * Math.PI) / DISCO_ROWS;
      const bottom = top + Math.PI / DISCO_ROWS;
      const half = Math.cos((top + bottom) / 2);
      const y0 = Math.sin(top) * r;
      const y1 = Math.sin(bottom) * r;
      for (let column = -DISCO_COLUMNS / 4 - 1; column <= DISCO_COLUMNS / 4; column += 1) {
        const start = column * step + offset;
        const left = Math.max(-Math.PI / 2, start);
        const right = Math.min(Math.PI / 2, start + step);
        if (right <= left) continue;
        const x0 = Math.sin(left) * half * r;
        const x1 = Math.sin(right) * half * r;
        visit(x0, y0, x1 - x0, y1 - y0, row, column - turns);
      }
    }
  }

  function discoBase(ctx, r, art, time, heat, options) {
    const shades = [art.body, art.tileLight, mixColor(art.body, art.shadow, 0.3), art.tileLight, art.body];
    forEachDiscoTile(r, options.rotation || 0, (x, y, w, h, row, id) => {
      ctx.fillStyle = shades[hashCell(row, id, 7) % shades.length];
      ctx.fillRect(x, y, w, h);
    });
    ctx.strokeStyle = art.tileLine;
    ctx.lineWidth = 0.035 * r;
    forEachDiscoTile(r, options.rotation || 0, (x, y, w, h) => ctx.strokeRect(x, y, w, h));
  }

  function discoGlow(ctx, r, art, time, heat, options) {
    const beat = Math.floor(time * 3);
    const odds = heat > 0.5 ? 4 : 7;
    ctx.save();
    ctx.globalAlpha *= 0.85;
    forEachDiscoTile(r, options.rotation || 0, (x, y, w, h, row, id) => {
      const pick = hashCell(row, id, beat);
      if (pick % odds) return;
      ctx.fillStyle = art.tileColors[(pick >>> 4) % art.tileColors.length];
      const inset = Math.min(0.02 * r, w * 0.2);
      ctx.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
    });
    ctx.restore();
    const phase = time % 1.4;
    const u = phase < 0.35 ? phase / 0.35 : 0;
    drawSparkle(ctx, 0.36 * r, -0.4 * r, Math.sin(u * Math.PI) * 0.36 * r, art.sparkle, 1);
  }

  const GALAXY_STARS = [
    [-0.62, -0.38, 0.05], [0.55, -0.58, 0.04], [0.7, 0.2, 0.05], [-0.4, 0.62, 0.04],
    [0.18, 0.72, 0.035], [-0.78, 0.12, 0.035], [0.32, -0.2, 0.03], [-0.12, -0.74, 0.04]
  ];

  function galaxyBase(ctx, r, art) {
    for (const arm of [0, Math.PI]) {
      const points = [];
      for (let step = 0; step <= 12; step += 1) {
        const u = step / 12;
        const radius = 0.1 + u * 0.95;
        const angle = arm + u * 3.1;
        points.push([Math.cos(angle) * radius * r, Math.sin(angle) * radius * r]);
      }
      strokePolyline(ctx, points, art.nebula, 0.34 * r);
      strokePolyline(ctx, points.slice(0, 9), art.nebulaHot, 0.13 * r);
    }
    ctx.fillStyle = art.core;
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.2 * r, 0.15 * r, 0.5, 0, TAU);
    ctx.fill();
  }

  function galaxyGlow(ctx, r, art, time, heat) {
    for (let i = 0; i < GALAXY_STARS.length; i += 1) {
      const star = GALAXY_STARS[i];
      const twinkle = 0.55 + 0.45 * Math.sin(time * (2 + i * 0.37) + i * 1.7);
      if (i % 3 === 0) {
        drawSparkle(ctx, star[0] * r, star[1] * r, star[2] * 3.2 * twinkle * (1 + heat * 0.3) * r, art.star, 1);
      } else {
        ctx.save();
        ctx.globalAlpha *= twinkle;
        fillCircle(ctx, star[0] * r, star[1] * r, star[2] * r, art.star);
        ctx.restore();
      }
    }
  }

  const WARM_WHITE = "#FFF6DD";

  function heatPulse(time, heat, period)
  {
    return (heat * (1 - Math.cos(TAU * time / period)) * 0.5);
  }

  function fillOval(ctx, x, y, rx, ry, color, angle = 0)
  {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
    ctx.fill();
  }

  function fillPolygon(ctx, points, color)
  {
    let point;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (point = 1; point < points.length; point += 1)
      ctx.lineTo(points[point][0], points[point][1]);
    ctx.closePath();
    ctx.fill();
  }

  function orbitHalf(ctx, height, start)
  {
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.78, height, 0, start, start + Math.PI);
    ctx.stroke();
  }

  function ringPlanetBase(ctx, r, art, time, heat)
  {
    let tilt;
    let front;
    let back;

    ctx.scale(r, r);
    ctx.rotate(-22 * Math.PI / 180);
    tilt = 0.27 - 0.54 * heatPulse(time, heat, 1.4);
    front = 0;
    back = Math.PI;
    if (tilt < 0)
    {
      front = Math.PI;
      back = 0;
    }
    ctx.strokeStyle = "#FFD14F";
    ctx.lineWidth = 0.17;
    ctx.lineCap = "round";
    if (Math.abs(tilt) > 0.001)
      orbitHalf(ctx, Math.abs(tilt), back);
    fillCircle(ctx, 0, 0, 0.48, "#A875FA");
    if (Math.abs(tilt) > 0.001)
      orbitHalf(ctx, Math.abs(tilt), front);
    else
      drawCapsule(ctx, -0.78, 0, 0.78, 0, 0.17, "#FFD14F");
  }

  function finRocketBase(ctx, r, art, time, heat)
  {
    let exhaust;

    ctx.scale(r, r);
    ctx.rotate(-28 * Math.PI / 180);
    exhaust = 0.16 + 0.32 * heatPulse(time, heat, 1);
    fillPolygon(ctx, [[-0.19, 0.29], [0, 0.32 + exhaust], [0.19, 0.29]], "#FF982E");
    fillPolygon(ctx, [[-0.06, 0.30], [0, 0.32 + exhaust * 0.72], [0.06, 0.30]], WARM_WHITE);
    fillPolygon(ctx, [[-0.17, -0.11], [-0.58, 0.52], [-0.14, 0.29]], "#F24452");
    fillPolygon(ctx, [[0.17, -0.11], [0.58, 0.52], [0.14, 0.29]], "#F24452");
    ctx.beginPath();
    ctx.moveTo(0, -0.78);
    ctx.quadraticCurveTo(0.34, -0.41, 0.23, 0.32);
    ctx.lineTo(-0.23, 0.32);
    ctx.quadraticCurveTo(-0.34, -0.41, 0, -0.78);
    ctx.fillStyle = WARM_WHITE;
    ctx.fill();
    fillCircle(ctx, 0, -0.24, 0.16, art.outline);
  }

  function cometTailBase(ctx, r, art, time, heat)
  {
    let whip;

    ctx.scale(r, r);
    whip = 0.22 * heatPulse(time, heat, 1 / 1.5);
    fillPolygon(ctx, [[-0.61, 0.16], [0.32, -0.66], [-0.26, 0.41]], "#8CF2F5");
    fillPolygon(ctx, [[-0.45, 0.22], [0.72 + whip, -0.33], [-0.19, 0.51]], "#8CF2F5");
    fillCircle(ctx, -0.34, 0.26, 0.31, WARM_WHITE);
  }

  function spaceHelmetBase(ctx, r, art, time, heat)
  {
    let lift;

    ctx.scale(r, r);
    lift = 0.24 * heatPulse(time, heat, 1);
    fillCircle(ctx, 0, 0, 0.77, WARM_WHITE);
    ctx.clip();
    ctx.beginPath();
    roundRectPath(ctx, -0.60, -0.38, 1.20, 0.70, 0.24);
    ctx.fillStyle = "#F0AC6B";
    ctx.fill();
    drawCapsule(ctx, -0.21, 0.13, -0.21, 0.21, 0.15, WARM_WHITE);
    drawCapsule(ctx, 0.21, 0.13, 0.21, 0.21, 0.15, WARM_WHITE);
    ctx.beginPath();
    roundRectPath(ctx, -0.60, -0.66 - lift, 1.20, 0.70, 0.24);
    ctx.fillStyle = "#272950";
    ctx.fill();
  }

  function saucerBeamBase(ctx, r, art, time, heat)
  {
    let foot;

    ctx.scale(r, r);
    foot = 0.30 + 0.23 * heatPulse(time, heat, 1);
    fillPolygon(ctx, [[0, 0.04], [foot, 0.69], [-foot, 0.69]], "#FFE264");
    ctx.beginPath();
    ctx.arc(0, -0.04, 0.35, Math.PI, TAU);
    ctx.fillStyle = "#86F4DF";
    ctx.fill();
    fillOval(ctx, 0, 0.04, 0.775, 0.17, "#FF9D51");
  }

  function jellyBellBase(ctx, r, art, time, heat)
  {
    let hem;
    let dome_control;
    let swing;
    let root;
    let i;

    ctx.scale(r, r);
    hem = 0.03 - 0.18 * heatPulse(time, heat, 0.85);
    swing = 0.16 * heat * Math.sin(TAU * time / 0.85);
    ctx.strokeStyle = "#FC9BD1";
    ctx.lineWidth = 0.17;
    ctx.lineCap = "round";
    for (i = -1; i <= 1; i += 1)
    {
      root = 0.38 * i;
      ctx.beginPath();
      ctx.moveTo(root, hem);
      ctx.bezierCurveTo(root - 0.14, hem + 0.25, root + 0.17, hem + 0.40, root + swing, hem + 0.64);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-0.70, hem);
    dome_control = (-0.65 - hem * 0.25) / 0.75;
    ctx.bezierCurveTo(-0.70, dome_control, 0.70, dome_control, 0.70, hem);
    ctx.fillStyle = "#FF69AD";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.70, hem - 0.07);
    ctx.lineTo(0.70, hem - 0.07);
    for (i = 0; i < 3; i += 1)
    {
      root = 0.70 - i * 1.40 / 3;
      ctx.quadraticCurveTo(root - 0.23, hem + 0.22, root - 1.40 / 3, hem - 0.07);
    }
    ctx.fillStyle = WARM_WHITE;
    ctx.fill();
  }

  function turtleShellBase(ctx, r, art, time, heat)
  {
    let size;
    let corners;
    let angle;
    let i;

    ctx.scale(r, r);
    size = 0.37 + 0.11 * heatPulse(time, heat, 1);
    corners = [];
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.735, 0.81, 0, 0, TAU);
    ctx.strokeStyle = art.outline;
    ctx.lineWidth = 0.12;
    ctx.stroke();
    ctx.clip();
    for (i = 0; i < 6; i += 1)
    {
      angle = -Math.PI / 2 + TAU * i / 6;
      corners.push([size * Math.cos(angle), size * Math.sin(angle)]);
      drawCapsule(ctx, corners[i][0], corners[i][1], Math.cos(angle), Math.sin(angle), 0.12, art.outline);
    }
    fillPolygon(ctx, corners, "#F8D860");
    ctx.stroke();
  }

  function clownFinBase(ctx, r, art, time, heat)
  {
    ctx.scale(r, r);
    ctx.beginPath();
    ctx.moveTo(-0.42, -0.84);
    ctx.quadraticCurveTo(0.08, 0, -0.10, 0.84);
    ctx.lineWidth = 0.56;
    ctx.strokeStyle = art.outline;
    ctx.stroke();
    ctx.lineWidth = 0.40;
    ctx.strokeStyle = WARM_WHITE;
    ctx.stroke();
    fillCircle(ctx, 0.47, -0.25, 0.16, art.outline);
    ctx.translate(0.05, 0.08);
    ctx.rotate(32 * Math.PI / 180 * heatPulse(time, heat, 1));
    fillPolygon(ctx, [[0, 0], [-0.53, -0.26], [-0.47, 0.26]], "#D84729");
  }

  function mantaWingBase(ctx, r, art, time, heat)
  {
    let tip;

    ctx.scale(r, r);
    tip = -0.27 + 0.30 * heatPulse(time, heat, 1.25);
    ctx.fillStyle = "#3C3B88";
    ctx.beginPath();
    ctx.moveTo(-0.07, 0.26);
    ctx.bezierCurveTo(-0.03, 0.63, 0.13, 0.72, 0.27, 0.76);
    ctx.quadraticCurveTo(0.09, 0.54, 0.07, 0.26);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.81, tip);
    ctx.quadraticCurveTo(-0.25, -0.37, -0.13, -0.46);
    ctx.quadraticCurveTo(0, -0.53, 0.13, -0.46);
    ctx.quadraticCurveTo(0.25, -0.37, 0.81, tip);
    ctx.quadraticCurveTo(0.59, 0.04, 0, 0.32);
    ctx.quadraticCurveTo(-0.59, 0.04, -0.81, tip);
    ctx.fill();
  }

  function seaStarBase(ctx, r, art, time, heat)
  {
    let i;
    let angle;
    let reach;

    ctx.scale(r, r);
    ctx.beginPath();
    for (i = 0; i < 5; i += 1)
    {
      angle = TAU * i / 5;
      reach = 0.76 + 0.12 * heatPulse(time - i / 5, heat, 1);
      ctx.save();
      ctx.rotate(angle);
      if (i === 0)
        ctx.moveTo(-0.20, -0.275);
      ctx.lineTo(-0.10, -reach + 0.10);
      ctx.quadraticCurveTo(0, -reach - 0.10, 0.10, -reach + 0.10);
      ctx.lineTo(0.20, -0.275);
      ctx.restore();
    }
    ctx.closePath();
    ctx.fillStyle = "#FE7750";
    ctx.fill();
    fillCircle(ctx, 0, 0, 0.16, "#A74936");
  }

  function icingRingBase(ctx, r, art, time, heat)
  {
    let i;
    let angle;
    let reach;
    let drip;

    ctx.scale(r, r);
    drip = 0.17 * heatPulse(time, heat, 1);
    ctx.beginPath();
    for (i = 0; i <= 48; i += 1)
    {
      angle = TAU * i / 48;
      reach = 0.70 + 0.06 * Math.cos(3 * angle);
      ctx.lineTo(reach * Math.cos(angle), reach * Math.sin(angle));
    }
    ctx.closePath();
    ctx.fillStyle = "#F75886";
    ctx.fill();
    fillCircle(ctx, 0, 0, 0.29, art.outline);
    if (drip > 0.001)
      fillOval(ctx, 0, -0.29, 0.17, drip, "#F75886");
    drawCapsule(ctx, -0.50, -0.20, -0.39, -0.33, 0.11, WARM_WHITE);
    drawCapsule(ctx, 0.36, 0.38, 0.50, 0.28, 0.11, "#55DBC7");
  }

  function mintBladePath(ctx, start, twist)
  {
    let step;
    let rho;

    ctx.moveTo(0, 0);
    for (step = 1; step <= 8; step += 1)
    {
      rho = step / 8;
      ctx.lineTo(1.05 * rho * Math.cos(start + twist * rho), 1.05 * rho * Math.sin(start + twist * rho));
    }
    ctx.arc(0, 0, 1.05, start + twist, start + twist + Math.PI / 2);
    for (step = 8; step >= 1; step -= 1)
    {
      rho = step / 8;
      ctx.lineTo(1.05 * rho * Math.cos(start + Math.PI / 2 + twist * rho), 1.05 * rho * Math.sin(start + Math.PI / 2 + twist * rho));
    }
    ctx.closePath();
  }

  function mintTwistBase(ctx, r, art, time, heat)
  {
    let twist;

    ctx.scale(r, r);
    twist = 1.65 + 0.85 * heatPulse(time, heat, 1);
    ctx.beginPath();
    mintBladePath(ctx, 0, twist);
    mintBladePath(ctx, Math.PI, twist);
    ctx.fillStyle = "#EB3752";
    ctx.fill();
  }

  function chocChunk(ctx, x, y, width, height, angle)
  {
    let half_w;
    let half_h;
    let cut;

    half_w = width / 2;
    half_h = height / 2;
    cut = Math.min(width, height) * 0.32;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    fillPolygon(ctx, [[-half_w, -half_h], [half_w - cut, -half_h], [half_w, -half_h + cut], [half_w, half_h], [-half_w, half_h]], "#673536");
    ctx.restore();
  }

  function chocChunkBase(ctx, r, art, time, heat)
  {
    let melt;
    let width;
    let height;

    ctx.scale(r, r);
    melt = heatPulse(time, heat, 1);
    width = 0.34 + 0.24 * melt;
    height = 0.34 - 0.09 * melt;
    chocChunk(ctx, -0.28, -0.32, 0.50, 0.50, -0.18);
    chocChunk(ctx, 0.43, -0.03, 0.40, 0.40, 0.22);
    chocChunk(ctx, -0.08, 0.45 + (0.34 - height) / 2, width, height, 0.10 * (1 - melt));
  }

  function icePopBase(ctx, r, art, time, heat)
  {
    let cycle;
    let stretch;

    ctx.scale(r, r);
    cycle = (time / 0.9) % 1;
    stretch = 0.22 * heat * Math.min(1, cycle * 2);
    ctx.fillStyle = "#ECA961";
    ctx.beginPath();
    roundRectPath(ctx, -0.11, 0.30, 0.22, 0.54, 0.11);
    ctx.fill();
    if (heat > 0 && cycle >= 0.5 && cycle < 0.85)
    {
      ctx.save();
      ctx.globalAlpha *= heat;
      fillCircle(ctx, -0.25, 0.62 + (cycle - 0.5) * 0.6, 0.08, "#FFD849");
      ctx.restore();
      stretch = 0;
    }
    drawTeardrop(ctx, -0.25, 0.42 + stretch * 0.5, 0.18 + stretch, 0.16, 0, "#FFD849");
    ctx.save();
    ctx.beginPath();
    roundRectPath(ctx, -0.435, -0.74, 0.87, 1.14, [0.40, 0.40, 0.16, 0.16]);
    ctx.clip();
    ctx.fillStyle = "#FFD849";
    ctx.fillRect(-0.5, -0.8, 1, 1.3);
    ctx.fillStyle = "#FF5868";
    ctx.fillRect(-0.5, -0.8, 1, 0.7);
    ctx.restore();
  }

  function jellyMoldPath(ctx)
  {
    let i;
    let x;

    ctx.beginPath();
    ctx.moveTo(-0.36, -0.52);
    ctx.lineTo(0.36, -0.52);
    ctx.quadraticCurveTo(0.46, -0.05, 0.64, 0.40);
    for (i = 0; i < 4; i += 1)
    {
      x = 0.64 - i * 0.32;
      ctx.quadraticCurveTo(x - 0.16, 0.30, x - 0.32, 0.40);
    }
    ctx.quadraticCurveTo(-0.46, -0.05, -0.36, -0.52);
    ctx.closePath();
  }

  function jellyMoldBase(ctx, r, art, time, heat)
  {
    let shear;

    ctx.scale(r, r);
    shear = 0.19 * heat * Math.sin(TAU * 1.6 * time);
    fillOval(ctx, 0, 0.49, 0.75, 0.12, WARM_WHITE);
    ctx.save();
    ctx.transform(1, 0, -shear / 0.92, 1, shear * 0.40 / 0.92, 0);
    jellyMoldPath(ctx);
    ctx.fillStyle = "#C5245C";
    ctx.fill();
    ctx.clip();
    fillPolygon(ctx, [[-0.31, -0.52], [-0.13, -0.52], [-0.20, 0.42], [-0.40, 0.42]], "#FA5582");
    fillPolygon(ctx, [[0.13, -0.52], [0.31, -0.52], [0.40, 0.42], [0.20, 0.42]], "#FA5582");
    ctx.restore();
  }

  function pandaPatchBase(ctx, r, art, time, heat)
  {
    let blink;
    let side;

    ctx.scale(r, r);
    blink = heatPulse(time, heat, 1.1);
    for (side = -1; side <= 1; side += 2)
      fillOval(ctx, side * 0.38, -0.12, 0.27, 0.35, art.outline, -side * 26 * Math.PI / 180);
    fillCircle(ctx, -0.36, -0.10, 0.10, WARM_WHITE);
    if (blink < 0.6)
      fillOval(ctx, 0.36, -0.10, 0.10, 0.10 * (1 - blink), WARM_WHITE);
    else
    {
      ctx.strokeStyle = WARM_WHITE;
      ctx.lineWidth = 0.07;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0.36, -0.16, 0.10, 0.35 * Math.PI, 0.65 * Math.PI);
      ctx.stroke();
    }
    fillOval(ctx, 0, 0.30, 0.145, 0.10, art.outline);
  }

  function frogCroakBase(ctx, r, art, time, heat)
  {
    let puff;
    let side;

    ctx.scale(r, r);
    puff = heatPulse(time, heat, 1);
    fillOval(ctx, 0, 0.20 + 0.14 + 0.105 * puff, 0.36 + 0.15 * puff, 0.14 + 0.105 * puff, "#D6F56D");
    ctx.beginPath();
    ctx.moveTo(-0.58, 0.04);
    ctx.quadraticCurveTo(0, 0.42, 0.58, 0.04);
    ctx.strokeStyle = art.outline;
    ctx.lineWidth = 0.10;
    ctx.lineCap = "round";
    ctx.stroke();
    for (side = -1; side <= 1; side += 2)
    {
      fillCircle(ctx, side * 0.40, -0.39, 0.24, WARM_WHITE);
      fillCircle(ctx, side * 0.40, -0.37, 0.10, art.outline);
    }
  }

  function foxMaskBase(ctx, r, art, time, heat)
  {
    let flick;
    let side;

    ctx.scale(r, r);
    flick = 0.16 * heatPulse(time, heat, 1);
    for (side = -1; side <= 1; side += 2)
    {
      ctx.beginPath();
      ctx.moveTo(side * (0.79 + flick), -0.20 - flick);
      ctx.quadraticCurveTo(side * 0.80, 0.30, side * 0.61, 0.50);
      ctx.lineTo(0, 0.65);
      ctx.quadraticCurveTo(side * 0.24, 0.12, side * (0.79 + flick), -0.20 - flick);
      ctx.fillStyle = WARM_WHITE;
      ctx.fill();
      fillCircle(ctx, side * 0.28, -0.16, 0.09, art.outline);
    }
    fillPolygon(ctx, [[-0.15, 0.38], [0.15, 0.38], [0, 0.60]], art.outline);
  }

  function penguinBibBase(ctx, r, art, time, heat)
  {
    let drop;

    ctx.scale(r, r);
    drop = 0.17 * heatPulse(time, heat, 1);
    ctx.beginPath();
    ctx.moveTo(0, -0.64);
    ctx.bezierCurveTo(0.36, -0.64, 0.30, -0.20, 0.53, 0.20);
    ctx.bezierCurveTo(0.70, 0.52, 0.30, 0.64, 0, 0.64);
    ctx.bezierCurveTo(-0.30, 0.64, -0.70, 0.52, -0.53, 0.20);
    ctx.bezierCurveTo(-0.30, -0.20, -0.36, -0.64, 0, -0.64);
    ctx.fillStyle = WARM_WHITE;
    ctx.fill();
    fillCircle(ctx, -0.17, -0.24, 0.07, art.outline);
    fillCircle(ctx, 0.17, -0.24, 0.07, art.outline);
    if (drop > 0.001)
      fillPolygon(ctx, [[-0.24, 0.04], [0.24, 0.04], [0.20, 0.04 + drop], [-0.20, 0.04 + drop]], art.outline);
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.05;
    ctx.strokeStyle = "#FF982E";
    fillPolygon(ctx, [[-0.31, 0.04], [0, -0.155], [0.31, 0.04]], "#FF982E");
    ctx.stroke();
    fillPolygon(ctx, [[-0.31, 0.04 + drop], [0.31, 0.04 + drop], [0, 0.235 + drop]], "#FF982E");
    ctx.stroke();
  }

  function lionManeBase(ctx, r, art, time, heat)
  {
    let i;
    let angle;
    let bulge;
    let lean;

    ctx.scale(r, r);
    bulge = TAU * 0.8 * time - Math.PI / 2;
    fillCircle(ctx, 0, 0, 0.67, "#C6562F");
    for (i = 0; i < 8; i += 1)
    {
      angle = TAU * i / 8 - Math.PI / 2;
      lean = Math.max(0, Math.cos(angle - bulge));
      lean = 0.10 * heat * lean * lean * lean;
      fillCircle(ctx, (0.66 + lean) * Math.cos(angle), (0.66 + lean) * Math.sin(angle), 0.19, "#C6562F");
    }
    fillCircle(ctx, 0, 0, 0.47, "#FFD56A");
    fillCircle(ctx, -0.17, -0.13, 0.06, art.outline);
    fillCircle(ctx, 0.17, -0.13, 0.06, art.outline);
    fillOval(ctx, 0, 0.17, 0.16, 0.11, WARM_WHITE);
    fillPolygon(ctx, [[-0.07, 0.08], [0.07, 0.08], [0, 0.16]], art.outline);
  }

  function rainbowArchBase(ctx, r, art, time, heat)
  {
    let colors;
    let i;
    let travel;
    let angle;

    ctx.scale(r, r);
    colors = ["#E94A67", "#FFE15A", "#267C76"];
    ctx.lineWidth = 0.20;
    ctx.lineCap = "butt";
    for (i = 0; i < 3; i += 1)
    {
      ctx.strokeStyle = colors[i];
      ctx.beginPath();
      ctx.arc(0, 0.33, 0.71 - 0.20 * i, Math.PI, TAU);
      ctx.stroke();
    }
    if (heat <= 0)
      return;
    travel = (time / 0.85) % 1;
    angle = Math.PI + travel * Math.PI;
    ctx.save();
    ctx.globalAlpha *= heat * Math.sin(travel * Math.PI);
    ctx.strokeStyle = WARM_WHITE;
    ctx.lineWidth = 0.10;
    ctx.beginPath();
    ctx.arc(0, 0.33, 0.71, Math.max(Math.PI, angle - 0.21), Math.min(TAU, angle + 0.21));
    ctx.stroke();
    ctx.restore();
  }

  function frostBranchBase(ctx, r, art, time, heat)
  {
    let reach;
    let i;
    let side;
    let angle;
    let x;
    let y;

    ctx.scale(r, r);
    reach = 0.22 + 0.14 * heatPulse(time, heat, 1.3);
    for (i = 0; i < 6; i += 1)
    {
      angle = TAU * i / 6 - Math.PI / 2;
      x = 0.38 * Math.cos(angle);
      y = 0.38 * Math.sin(angle);
      drawCapsule(ctx, 0.07 * Math.cos(angle), 0.07 * Math.sin(angle), 0.74 * Math.cos(angle), 0.74 * Math.sin(angle), 0.17, WARM_WHITE);
      for (side = -1; side <= 1; side += 2)
        drawCapsule(ctx, x, y, x + reach * Math.cos(angle + side * 0.80), y + reach * Math.sin(angle + side * 0.80), 0.15, WARM_WHITE);
    }
  }

  function twistFunnelBase(ctx, r, art, time, heat)
  {
    let centres;
    let widths;
    let heights;
    let amplitudes;
    let sway;
    let i;
    let top;
    let bottom;
    let next_x;
    let base_width;

    ctx.scale(r, r);
    centres = [-0.34, 0.03, 0.32];
    widths = [1.43, 0.95, 0.56];
    heights = [0.44, 0.40, 0.34];
    amplitudes = [0.04, 0.11, 0.18];
    sway = [];
    for (i = 0; i < 3; i += 1)
      sway.push(amplitudes[i] * heat * Math.sin(TAU * 1.2 * time - i * 35 * Math.PI / 180));
    sway.push(sway[2] * 1.25);
    bottom = centres[2] + heights[2] / 2;
    ctx.beginPath();
    ctx.moveTo(sway[3] - 0.10, bottom - 0.04);
    ctx.quadraticCurveTo(sway[3] - 0.04, 0.66, 0.21 + sway[3] * 0.6, 0.74);
    ctx.quadraticCurveTo(sway[3] + 0.06, 0.62, sway[3] + 0.10, bottom - 0.04);
    ctx.fillStyle = "#65449D";
    ctx.fill();
    for (i = 0; i < 3; i += 1)
    {
      top = centres[i] - heights[i] / 2;
      bottom = centres[i] + heights[i] / 2;
      next_x = sway[i + 1];
      base_width = i < 2 ? widths[i + 1] * 0.8 : 0.22;
      fillPolygon(ctx, [[sway[i] - widths[i] / 2, top], [sway[i] + widths[i] / 2, top], [next_x + base_width / 2, bottom], [next_x - base_width / 2, bottom]], "#65449D");
      ctx.beginPath();
      roundRectPath(ctx, sway[i] - widths[i] / 2, top, widths[i], 0.14, 0.07);
      ctx.fillStyle = "#A7EFDF";
      ctx.fill();
    }
  }

  function rainPearlBase(ctx, r, art, time, heat)
  {
    let fall;
    let squash;
    let bottom;

    ctx.scale(r, r);
    fall = heatPulse(time, heat, 1);
    squash = Math.max(0, (fall - 0.7) / 0.3);
    bottom = 0.46 + 0.22 * fall;
    ctx.save();
    ctx.translate(0, bottom);
    ctx.scale(1 + 0.20 * squash, 1 - 0.32 * squash);
    ctx.translate(0, -0.46);
    ctx.beginPath();
    ctx.moveTo(0, -0.75);
    ctx.bezierCurveTo(0.10, -0.52, 0.42, -0.30, 0.42, 0.04);
    ctx.arc(0, 0.04, 0.42, 0, Math.PI);
    ctx.bezierCurveTo(-0.42, -0.30, -0.10, -0.52, 0, -0.75);
    ctx.fillStyle = "#61DEFF";
    ctx.fill();
    ctx.restore();
    fillOval(ctx, 0, 0.58, 0.365 + 0.225 * squash, 0.075, "#B1ECFF");
  }

  function sleevePoint(edge, u)
  {
    return ([edge[0][0] + (edge[1][0] - edge[0][0]) * u, edge[0][1] + (edge[1][1] - edge[0][1]) * u]);
  }

  function windSockBase(ctx, r, art, time, heat)
  {
    let tail_y;
    let top;
    let bottom;
    let band;
    let start;

    ctx.scale(r, r);
    tail_y = 0.20 - 0.63 * heatPulse(time, heat, 1);
    top = [[-0.49, -0.48], [0.74, tail_y - 0.08]];
    bottom = [[-0.49, 0.06], [0.74, tail_y + 0.08]];
    drawCapsule(ctx, -0.55, -0.48, -0.55, 0.70, 0.12, art.outline);
    fillPolygon(ctx, [top[0], top[1], bottom[1], bottom[0]], "#ED593C");
    for (band = 0; band < 2; band += 1)
    {
      start = 0.22 + band * 0.40;
      fillPolygon(ctx, [sleevePoint(top, start), sleevePoint(top, start + 0.20), sleevePoint(bottom, start + 0.20), sleevePoint(bottom, start)], WARM_WHITE);
    }
  }

  function feltSeam(ctx, side, bow)
  {
    ctx.beginPath();
    ctx.moveTo(side * 0.69, -0.81);
    ctx.quadraticCurveTo(side * (2 * (0.33 - bow) - 0.69), 0, side * 0.69, 0.81);
    ctx.stroke();
  }

  function feltServeBase(ctx, r, art, time, heat)
  {
    ctx.scale(r, r);
    ctx.strokeStyle = WARM_WHITE;
    ctx.lineWidth = 0.20;
    ctx.lineCap = "round";
    feltSeam(ctx, -1, 0.16 * heatPulse(time, heat, 1));
    feltSeam(ctx, 1, 0.16 * heatPulse(time - 0.5, heat, 1));
  }

  function eightSpotBase(ctx, r, art, time, heat)
  {
    ctx.scale(r, r);
    ctx.rotate(16 * Math.PI / 180 * heat * Math.sin(TAU * 1.4 * time));
    fillCircle(ctx, 0, 0, 0.60, WARM_WHITE);
    fillCircle(ctx, 0, -0.18, 0.22, art.outline);
    fillCircle(ctx, 0, 0.17, 0.27, art.outline);
    fillCircle(ctx, 0, -0.18, 0.10, WARM_WHITE);
    fillCircle(ctx, 0, 0.17, 0.13, WARM_WHITE);
  }

  function shuttleFeather(ctx, art, tip_x, tip_y, splay)
  {
    ctx.save();
    ctx.translate(0, 0.23);
    ctx.rotate(splay);
    drawCapsule(ctx, 0, 0, tip_x, tip_y - 0.23, 0.34, art.outline);
    drawCapsule(ctx, 0, 0, tip_x, tip_y - 0.23, 0.26, WARM_WHITE);
    ctx.restore();
  }

  function corkShuttleBase(ctx, r, art, time, heat)
  {
    let splay;

    ctx.scale(r, r);
    ctx.rotate(18 * Math.PI / 180);
    splay = 14 * Math.PI / 180 * heatPulse(time, heat, 1);
    shuttleFeather(ctx, art, -0.52, -0.53, -splay);
    shuttleFeather(ctx, art, 0.52, -0.53, splay);
    shuttleFeather(ctx, art, 0, -0.73, 0);
    fillOval(ctx, 0, 0.32, 0.28, 0.225, "#E3A253");
  }

  function scrumLaceBase(ctx, r, art, time, heat)
  {
    let cinch;
    let length;
    let side;
    let i;

    ctx.scale(r, r);
    ctx.rotate(-32 * Math.PI / 180);
    cinch = heatPulse(time, heat, 1);
    ctx.beginPath();
    ctx.moveTo(-0.80, 0);
    ctx.quadraticCurveTo(0, -1.04, 0.80, 0);
    ctx.quadraticCurveTo(0, 1.04, -0.80, 0);
    ctx.fillStyle = "#B95632";
    ctx.fill();
    drawCapsule(ctx, -0.45, 0, 0.45, 0, 0.14, WARM_WHITE);
    for (i = -1; i <= 1; i += 1)
    {
      length = i === 0 ? 0.41 - 0.15 * cinch : 0.41;
      drawCapsule(ctx, 0.26 * i, -length / 2 + 0.085, 0.26 * i, length / 2 - 0.085, 0.17, WARM_WHITE);
    }
    if (cinch <= 0.05)
      return;
    ctx.strokeStyle = art.outline;
    ctx.lineWidth = 0.06;
    for (side = -1; side <= 1; side += 2)
    {
      ctx.beginPath();
      ctx.arc(side * 0.24, 0, 0.12, side > 0 ? Math.PI - cinch : -cinch, side > 0 ? Math.PI + cinch : cinch);
      ctx.stroke();
    }
  }

  function beachPanelCurve(ctx, pole, angle, reverse)
  {
    let end_x;
    let end_y;
    let control_x;
    let control_y;

    end_x = 1.12 * Math.cos(angle);
    end_y = 1.12 * Math.sin(angle);
    control_x = (pole[0] + end_x) / 2 - 0.27 * Math.sin(angle);
    control_y = (pole[1] + end_y) / 2 + 0.27 * Math.cos(angle);
    if (reverse)
      ctx.quadraticCurveTo(control_x, control_y, pole[0], pole[1]);
    else
      ctx.quadraticCurveTo(control_x, control_y, end_x, end_y);
  }

  function beachPanelsBase(ctx, r, art, time, heat)
  {
    let colors;
    let pole;
    let turn;
    let angle;
    let next;
    let i;

    ctx.scale(r, r);
    colors = ["#FFCA45", "#F05E63", "#52D6C0", "#FFF2C5", "#5283D9"];
    pole = [-0.23 + 0.18 * heat * Math.sin(TAU * time / 1.2), -0.37];
    turn = 0.65 * heatPulse(time, heat, 1.2);
    for (i = 0; i < 5; i += 1)
    {
      angle = turn + TAU * i / 5;
      next = turn + TAU * (i + 1) / 5;
      ctx.beginPath();
      ctx.moveTo(pole[0], pole[1]);
      beachPanelCurve(ctx, pole, angle, false);
      ctx.arc(0, 0, 1.12, angle, next);
      beachPanelCurve(ctx, pole, next, true);
      ctx.closePath();
      ctx.fillStyle = colors[i];
      ctx.fill();
    }
    fillCircle(ctx, pole[0], pole[1], 0.18, WARM_WHITE);
  }

  const PAINTERS = {
    ringPlanet: { base: ringPlanetBase },
    finRocket: { base: finRocketBase },
    cometTail: { base: cometTailBase },
    spaceHelmet: { base: spaceHelmetBase },
    saucerBeam: { base: saucerBeamBase },
    jellyBell: { base: jellyBellBase },
    turtleShell: { base: turtleShellBase },
    clownFin: { base: clownFinBase },
    mantaWing: { base: mantaWingBase },
    seaStar: { base: seaStarBase },
    icingRing: { base: icingRingBase },
    mintTwist: { base: mintTwistBase },
    chocChunk: { base: chocChunkBase },
    icePop: { base: icePopBase },
    jellyMold: { base: jellyMoldBase },
    pandaPatch: { base: pandaPatchBase, worldUpright: true },
    frogCroak: { base: frogCroakBase, worldUpright: true },
    foxMask: { base: foxMaskBase, worldUpright: true },
    penguinBib: { base: penguinBibBase, worldUpright: true },
    lionMane: { base: lionManeBase, worldUpright: true },
    rainbowArch: { base: rainbowArchBase },
    frostBranch: { base: frostBranchBase },
    twistFunnel: { base: twistFunnelBase },
    rainPearl: { base: rainPearlBase },
    windSock: { base: windSockBase },
    feltServe: { base: feltServeBase },
    eightSpot: { base: eightSpotBase },
    corkShuttle: { base: corkShuttleBase },
    scrumLace: { base: scrumLaceBase },
    beachPanels: { base: beachPanelsBase },
    classic: { base: classicBase }, inverted: { base: invertedBase }, watermelon: { base: watermelonBase },
    magma: { base: magmaBase, glow: magmaGlow }, toxic: { base: toxicBase, glow: toxicGlow },
    bloodMoon: { base: bloodMoonBase }, zebra: { base: zebraBase }, earth: { base: earthBase },
    cyberpunk: { base: cyberpunkBase, glow: cyberpunkGlow }, neon: { glow: neonGlow },
    gold: { base: goldBase, glow: goldGlow, worldGlow: true }, ghost: { base: ghostBase, worldUpright: true },
    matrix: { glow: matrixGlow, worldGlow: true }, sun: { under: sunUnder, base: sunBase },
    crystal: { base: crystalBase, glow: crystalGlow, worldGlow: true }, phoenix: { base: phoenixBase },
    dragon: { base: dragonBase, glow: dragonGlow, worldGlow: true }, storm: { base: stormBase, glow: stormGlow, worldGlow: true },
    disco: { base: discoBase, glow: discoGlow, worldUpright: true, worldGlow: true },
    galaxy: { base: galaxyBase, glow: galaxyGlow }
  };

  const SKIN_IDS = Object.freeze(Object.keys(PAINTERS));

  function fillCrescent(ctx, r, cutX, cutY, cutRadius, color, alpha, mode) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (mode) ctx.globalCompositeOperation = mode;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.arc(cutX * r, cutY * r, cutRadius * r, 0, TAU, true);
    ctx.fill("evenodd");
    ctx.restore();
  }

  function drawWorldLighting(ctx, r, art, heat, heatColors) {
    if (art.emissive) return;
    const outer = heatColors ? heatColors[2] : art.shadow;
    const core = heatColors ? heatColors[0] : art.rim;
    const shadow = heatColors ? mixColor(art.shadow, outer, 0.55 * heat) : art.shadow;
    const rim = heatColors ? mixColor(art.rim, core, heat) : art.rim;
    fillCrescent(ctx, r, -0.24, -0.28, 1, shadow, art.shadowAlpha === undefined ? 0.55 : art.shadowAlpha, art.shadowMode === "multiply" ? "multiply" : null);
    const rimAlpha = art.rimAlpha === undefined ? 0.5 : art.rimAlpha;
    // On fire the lit edge widens and takes the flame's core colour.
    fillCrescent(ctx, r, -0.09 - 0.1 * heat, -0.1 - 0.12 * heat, 0.98, rim, rimAlpha + heat * (0.95 - rimAlpha));
  }

  function drawSpecular(ctx, r, art) {
    const alpha = art.highlightAlpha === undefined ? 0.8 : art.highlightAlpha;
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = art.highlight || "#ffffff";
    ctx.beginPath();
    ctx.ellipse(-0.36 * r, -0.44 * r, 0.3 * r, 0.15 * r, -0.72, 0, TAU);
    ctx.fill();
    fillCircle(ctx, -0.07 * r, -0.66 * r, 0.07 * r, art.highlight || "#ffffff");
    ctx.restore();
  }

  function drawGoldLightBand(ctx, r, art) {
    if (art.id !== "gold") return;
    ctx.save();
    ctx.globalAlpha *= 0.7;
    ctx.fillStyle = art.metalBand;
    ctx.translate(-0.28 * r, -0.38 * r);
    ctx.rotate(-0.62);
    ctx.fillRect(-1.1 * r, -0.12 * r, 2.2 * r, 0.24 * r);
    ctx.restore();
  }

  function drawBall(ctx, art, options) {
    if (!ctx || !art || !PAINTERS[art.id]) return;
    const config = options || {};
    const r = Math.max(0.01, Number(config.radius) || 1);
    const rotation = Number(config.rotation) || 0;
    const time = Number(config.time) || 0;
    const heat = clamp(Number(config.heat) || 0, 0, 1);
    const flash = clamp(Number(config.flash) || 0, 0, 1);
    const heatColors = Array.isArray(config.heatColors) && config.heatColors.length >= 3 ? config.heatColors : null;
    const painter = PAINTERS[art.id];

    ctx.save();
    ctx.globalAlpha *= art.alpha === undefined ? 1 : art.alpha;
    if (painter.under) painter.under(ctx, r, art, time, heat, config);

    ctx.save();
    circlePath(ctx, 0, 0, r);
    ctx.clip();
    fillCircle(ctx, 0, 0, r, art.body);

    if (painter.base) {
      ctx.save();
      if (!painter.worldUpright) ctx.rotate(rotation);
      painter.base(ctx, r, art, time, heat, config);
      ctx.restore();
    }

    drawWorldLighting(ctx, r, art, heat, heatColors);
    drawGoldLightBand(ctx, r, art);
    drawSpecular(ctx, r, art);

    if (painter.glow) {
      ctx.save();
      if (!painter.worldGlow) ctx.rotate(rotation);
      painter.glow(ctx, r, art, time, heat, config);
      ctx.restore();
    }
    ctx.restore();

    const outlineWidth = (art.outlineWidth === undefined ? 0.13 : art.outlineWidth) * r;
    // The ink outline only warms a little: it keeps the ball readable against its own flame.
    const outline = heatColors ? mixColor(art.outline, heatColors[2], heat * 0.35) : art.outline;
    if (heat > 0 && heatColors) {
      ctx.save();
      ctx.globalAlpha *= heat;
      strokeCircle(ctx, 0, 0, r - outlineWidth - 0.035 * r, heatColors[0], 0.08 * r);
      ctx.restore();
    }
    strokeCircle(ctx, 0, 0, r - outlineWidth * 0.5, outline, outlineWidth);
    if (art.darkBody && config.darkBackground) {
      ctx.save();
      ctx.globalAlpha *= 0.35;
      strokeCircle(ctx, 0, 0, r + 0.5, "#ffffff", 1);
      ctx.restore();
    }
    if (flash > 0) {
      ctx.save();
      ctx.globalAlpha *= flash;
      fillCircle(ctx, 0, 0, r, "#ffffff");
      ctx.restore();
    }
    ctx.restore();
  }

  global.HoopFlickBallArt = Object.freeze({ drawBall, SKIN_IDS });
})(typeof globalThis !== "undefined" ? globalThis : this);
