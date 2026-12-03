(function (global) {
  "use strict";

  const WORLD_W = 420;
  const WALL_INSET = 30;
  const SHOT_CLOCK_SCORE = 100;
  // Approach speed that separates a real contact impact from resting/sliding contact.
  const CONTACT_IMPACT_SPEED = 40;

  function parseHex(color) {
    const match = /^#([0-9a-f]{6})$/i.exec(color || "");
    if (!match) return null;
    const value = parseInt(match[1], 16);
    return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
  }

  function mixColor(color, target, amount, clampAmount = true) {
    const a = parseHex(color);
    const b = parseHex(target);
    if (!a || !b) return color;
    const t = clampAmount ? Math.max(0, Math.min(1, amount)) : amount;
    return "#" + ["r", "g", "b"].map((key) => {
      return Math.round(a[key] + (b[key] - a[key]) * t).toString(16).padStart(2, "0");
    }).join("");
  }

  function palette(sky, accent, wall, wall_shade, wall_light, ink, ui_tint)
  {
    return (Object.freeze({
      sky: Object.freeze(sky.slice()), accent, wall, wallShade: wall_shade,
      wallLight: wall_light, ink, uiTint: ui_tint
    }));
  }

  const COURT_SCENES = Object.freeze({
    snowPass: Object.freeze({
      motif: "skiTracks",
      light: palette(["#EFFAFF", "#DDF3FF", "#C9E9F7"], "#CC354D", "#5685C3", "#34558C", "#A9E7F2", "#1C3856", "#E2F4FF"),
      dark: palette(["#172D50", "#20395A", "#294562"], "#FB685F", "#426DAB", "#314B80", "#8FCBE6", "#D0EEFF", "#233958")
    }),
    pipeReef: Object.freeze({
      motif: "airPearls",
      light: palette(["#DBFFEF", "#BCF4E8", "#A5E6E1"], "#F56E5D", "#258783", "#205E72", "#FFB475", "#174A56", "#D1F9EB"),
      dark: palette(["#123A48", "#144653", "#1B505D"], "#F57A71", "#277471", "#225361", "#F6AC75", "#A9E9D8", "#194452")
    }),
    spaceDock: Object.freeze({
      motif: "dockBeacons",
      light: palette(["#EFE8FF", "#E4DDFB", "#DAD2F6"], "#D9961E", "#6470B2", "#42497F", "#F5CC65", "#333350", "#E8E1FA"),
      dark: palette(["#2B2447", "#352E53", "#42375A"], "#F3BD48", "#626C9E", "#434870", "#F5D47A", "#D9D1F5", "#352E50")
    })
  });

  function paintCourtMotif(ctx, motif, art, height)
  {
    let i;
    let x;
    let y;
    let radii;
    let colors;

    ctx.save();
    if (motif === "skiTracks")
    {
      ctx.translate(346, height * 0.27);
      ctx.rotate(-Math.PI / 9);
      ctx.fillStyle = art.wallShade;
      ctx.globalAlpha *= 0.36;
      ctx.fillRect(-12, -5, 24, 3);
      ctx.fillRect(-12, 2, 24, 3);
    }
    else if (motif === "airPearls")
    {
      x = [62, 72, 68];
      radii = [5, 8, 4];
      ctx.strokeStyle = art.wallLight;
      ctx.lineWidth = 3;
      ctx.globalAlpha *= 0.46;
      for (i = 0; i < x.length; i += 1)
      {
        ctx.beginPath();
        ctx.arc(x[i], height * 0.34 - i * 21, radii[i], 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    else if (motif === "dockBeacons")
    {
      colors = [art.accent, art.wallLight, art.wallShade];
      y = height * 0.24;
      ctx.globalAlpha *= 0.50;
      for (i = 0; i < colors.length; i += 1)
      {
        ctx.fillStyle = colors[i];
        ctx.fillRect(331 + i * 13 - 3.5, y - 3.5, 7, 7);
      }
    }
    ctx.restore();
  }

  global.HoopFlickShared = Object.freeze({ WORLD_W, WALL_INSET, SHOT_CLOCK_SCORE, CONTACT_IMPACT_SPEED, parseHex, mixColor,
    palette, COURT_SCENES, paintCourtMotif });
})(typeof globalThis !== "undefined" ? globalThis : this);
