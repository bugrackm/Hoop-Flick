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

  global.HoopFlickShared = Object.freeze({ WORLD_W, WALL_INSET, SHOT_CLOCK_SCORE, CONTACT_IMPACT_SPEED, parseHex, mixColor });
})(typeof globalThis !== "undefined" ? globalThis : this);
