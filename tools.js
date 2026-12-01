/* Color Design Tools — shared pure functions (no DOM here).
   UMD export: works in the browser as window.ColorTools and in Node via require(). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.ColorTools = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- parsing / formatting ---------- */

  // Normalise "#f00", "f00", "#FF0000" etc. to "#RRGGBB" uppercase, or null if invalid.
  function normalizeHex(input) {
    if (typeof input !== 'string') return null;
    var h = input.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(h)) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return '#' + h.toUpperCase();
  }

  function isValidHex(input) { return normalizeHex(input) !== null; }

  function hexToRgb(hex) {
    var n = normalizeHex(hex);
    if (!n) return null;
    return {
      r: parseInt(n.slice(1, 3), 16),
      g: parseInt(n.slice(3, 5), 16),
      b: parseInt(n.slice(5, 7), 16)
    };
  }

  function clampByte(v) {
    v = Math.round(Number(v));
    if (isNaN(v)) return 0;
    return Math.max(0, Math.min(255, v));
  }

  function rgbToHex(r, g, b) {
    function p(v) { return clampByte(v).toString(16).toUpperCase().padStart(2, '0'); }
    return '#' + p(r) + p(g) + p(b);
  }

  /* ---------- RGB <-> HSL ---------- */

  // Returns { h: 0-360, s: 0-100, l: 0-100 } (rounded to 1 decimal for s/l, integer h).
  function rgbToHsl(r, g, b) {
    r = clampByte(r) / 255; g = clampByte(g) / 255; b = clampByte(b) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 1000) / 10, l: Math.round(l * 1000) / 10 };
  }

  // h: 0-360, s/l: 0-100. Returns { r, g, b } 0-255.
  function hslToRgb(h, s, l) {
    h = ((Number(h) % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, Number(s))) / 100;
    l = Math.max(0, Math.min(100, Number(l))) / 100;
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = l - c / 2;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
  }

  function hexToHsl(hex) {
    var rgb = hexToRgb(hex);
    return rgb ? rgbToHsl(rgb.r, rgb.g, rgb.b) : null;
  }

  function hslToHex(h, s, l) {
    var rgb = hslToRgb(h, s, l);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  /* ---------- RGB -> CMYK ---------- */

  // Returns { c, m, y, k } as whole-number percentages 0-100.
  function rgbToCmyk(r, g, b) {
    r = clampByte(r) / 255; g = clampByte(g) / 255; b = clampByte(b) / 255;
    var k = 1 - Math.max(r, g, b);
    if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
    return {
      c: Math.round((1 - r - k) / (1 - k) * 100),
      m: Math.round((1 - g - k) / (1 - k) * 100),
      y: Math.round((1 - b - k) / (1 - k) * 100),
      k: Math.round(k * 100)
    };
  }

  function hexToCmyk(hex) {
    var rgb = hexToRgb(hex);
    return rgb ? rgbToCmyk(rgb.r, rgb.g, rgb.b) : null;
  }

  /* ---------- WCAG contrast ---------- */

  // Relative luminance of an sRGB colour, WCAG 2.1 definition.
  function relativeLuminance(r, g, b) {
    function lin(v) {
      v = clampByte(v) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  // Contrast ratio between two hex colours, 1 to 21. Formula: (L1 + 0.05) / (L2 + 0.05).
  function contrastRatio(hex1, hex2) {
    var a = hexToRgb(hex1), b = hexToRgb(hex2);
    if (!a || !b) return null;
    var l1 = relativeLuminance(a.r, a.g, a.b);
    var l2 = relativeLuminance(b.r, b.g, b.b);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  // WCAG 2.1 pass/fail for a ratio: AA normal 4.5, AA large 3, AAA normal 7, AAA large 4.5.
  function wcagVerdict(ratio) {
    return {
      aaNormal: ratio >= 4.5,
      aaLarge: ratio >= 3,
      aaaNormal: ratio >= 7,
      aaaLarge: ratio >= 4.5
    };
  }

  /* ---------- palettes ---------- */

  function shiftHue(hex, degrees) {
    var hsl = hexToHsl(hex);
    if (!hsl) return null;
    return hslToHex(hsl.h + degrees, hsl.s, hsl.l);
  }

  // type: 'complementary' | 'analogous' | 'triadic' | 'monochrome' | 'random'
  // Always returns 5 valid hex colours; the base colour is first (except random).
  function generatePalette(baseHex, type) {
    var base = normalizeHex(baseHex);
    if (!base) return null;
    var hsl = hexToHsl(base);
    if (type === 'random') {
      var out = [];
      for (var i = 0; i < 5; i++) {
        out.push(hslToHex(Math.floor(Math.random() * 360), 55 + Math.floor(Math.random() * 45), 35 + Math.floor(Math.random() * 30)));
      }
      return out;
    }
    if (type === 'complementary') {
      return [base, shiftHue(base, 180),
        hslToHex(hsl.h, hsl.s, Math.max(10, hsl.l - 20)),
        hslToHex((hsl.h + 180) % 360, hsl.s, Math.max(10, hsl.l - 20)),
        hslToHex(hsl.h, Math.max(10, hsl.s - 30), Math.min(90, hsl.l + 20))];
    }
    if (type === 'analogous') {
      return [shiftHue(base, -30), base, shiftHue(base, 30),
        hslToHex((hsl.h + 60) % 360, hsl.s, hsl.l),
        hslToHex((hsl.h - 60 + 360) % 360, hsl.s, Math.min(90, hsl.l + 15))];
    }
    if (type === 'triadic') {
      return [base, shiftHue(base, 120), shiftHue(base, 240),
        hslToHex(hsl.h, hsl.s, Math.max(10, hsl.l - 25)),
        hslToHex((hsl.h + 120) % 360, hsl.s, Math.min(90, hsl.l + 20))];
    }
    if (type === 'monochrome') {
      return [base,
        hslToHex(hsl.h, hsl.s, Math.max(8, hsl.l - 30)),
        hslToHex(hsl.h, hsl.s, Math.max(8, hsl.l - 15)),
        hslToHex(hsl.h, hsl.s, Math.min(92, hsl.l + 15)),
        hslToHex(hsl.h, hsl.s, Math.min(92, hsl.l + 30))];
    }
    return null;
  }

  /* ---------- gradients ---------- */

  // stops: [{ color: '#...', position: 0-100 }], angle in degrees.
  function gradientCss(stops, angle) {
    var parts = stops.map(function (s) {
      return normalizeHex(s.color) + ' ' + Math.max(0, Math.min(100, Number(s.position) || 0)) + '%';
    });
    return 'linear-gradient(' + (Number(angle) || 90) + 'deg, ' + parts.join(', ') + ')';
  }

  /* ---------- nearest colour ---------- */

  function rgbDistance(a, b) {
    var dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function nearestFromList(hex, list) {
    var rgb = hexToRgb(hex);
    if (!rgb) return null;
    var best = null, bestD = Infinity;
    list.forEach(function (entry) {
      var c = hexToRgb(entry.hex);
      var d = rgbDistance(rgb, c);
      if (d < bestD) { bestD = d; best = entry; }
    });
    return { name: best.name, hex: best.hex, distance: Math.round(bestD * 10) / 10 };
  }

  // The 148 CSS named colours (CSS Color Module Level 4).
  var CSS_NAMED_COLORS = [
    { name: 'aliceblue', hex: '#F0F8FF' }, { name: 'antiquewhite', hex: '#FAEBD7' },
    { name: 'aqua', hex: '#00FFFF' }, { name: 'aquamarine', hex: '#7FFFD4' },
    { name: 'azure', hex: '#F0FFFF' }, { name: 'beige', hex: '#F5F5DC' },
    { name: 'bisque', hex: '#FFE4C4' }, { name: 'black', hex: '#000000' },
    { name: 'blanchedalmond', hex: '#FFEBCD' }, { name: 'blue', hex: '#0000FF' },
    { name: 'blueviolet', hex: '#8A2BE2' }, { name: 'brown', hex: '#A52A2A' },
    { name: 'burlywood', hex: '#DEB887' }, { name: 'cadetblue', hex: '#5F9EA0' },
    { name: 'chartreuse', hex: '#7FFF00' }, { name: 'chocolate', hex: '#D2691E' },
    { name: 'coral', hex: '#FF7F50' }, { name: 'cornflowerblue', hex: '#6495ED' },
    { name: 'cornsilk', hex: '#FFF8DC' }, { name: 'crimson', hex: '#DC143C' },
    { name: 'cyan', hex: '#00FFFF' }, { name: 'darkblue', hex: '#00008B' },
    { name: 'darkcyan', hex: '#008B8B' }, { name: 'darkgoldenrod', hex: '#B8860B' },
    { name: 'darkgray', hex: '#A9A9A9' }, { name: 'darkgreen', hex: '#006400' },
    { name: 'darkgrey', hex: '#A9A9A9' }, { name: 'darkkhaki', hex: '#BDB76B' },
    { name: 'darkmagenta', hex: '#8B008B' }, { name: 'darkolivegreen', hex: '#556B2F' },
    { name: 'darkorange', hex: '#FF8C00' }, { name: 'darkorchid', hex: '#9932CC' },
    { name: 'darkred', hex: '#8B0000' }, { name: 'darksalmon', hex: '#E9967A' },
    { name: 'darkseagreen', hex: '#8FBC8F' }, { name: 'darkslateblue', hex: '#483D8B' },
    { name: 'darkslategray', hex: '#2F4F4F' }, { name: 'darkslategrey', hex: '#2F4F4F' },
    { name: 'darkturquoise', hex: '#00CED1' }, { name: 'darkviolet', hex: '#9400D3' },
    { name: 'deeppink', hex: '#FF1493' }, { name: 'deepskyblue', hex: '#00BFFF' },
    { name: 'dimgray', hex: '#696969' }, { name: 'dimgrey', hex: '#696969' },
    { name: 'dodgerblue', hex: '#1E90FF' }, { name: 'firebrick', hex: '#B22222' },
    { name: 'floralwhite', hex: '#FFFAF0' }, { name: 'forestgreen', hex: '#228B22' },
    { name: 'fuchsia', hex: '#FF00FF' }, { name: 'gainsboro', hex: '#DCDCDC' },
    { name: 'ghostwhite', hex: '#F8F8FF' }, { name: 'gold', hex: '#FFD700' },
    { name: 'goldenrod', hex: '#DAA520' }, { name: 'gray', hex: '#808080' },
    { name: 'green', hex: '#008000' }, { name: 'greenyellow', hex: '#ADFF2F' },
    { name: 'grey', hex: '#808080' }, { name: 'honeydew', hex: '#F0FFF0' },
    { name: 'hotpink', hex: '#FF69B4' }, { name: 'indianred', hex: '#CD5C5C' },
    { name: 'indigo', hex: '#4B0082' }, { name: 'ivory', hex: '#FFFFF0' },
    { name: 'khaki', hex: '#F0E68C' }, { name: 'lavender', hex: '#E6E6FA' },
    { name: 'lavenderblush', hex: '#FFF0F5' }, { name: 'lawngreen', hex: '#7CFC00' },
    { name: 'lemonchiffon', hex: '#FFFACD' }, { name: 'lightblue', hex: '#ADD8E6' },
    { name: 'lightcoral', hex: '#F08080' }, { name: 'lightcyan', hex: '#E0FFFF' },
    { name: 'lightgoldenrodyellow', hex: '#FAFAD2' }, { name: 'lightgray', hex: '#D3D3D3' },
    { name: 'lightgreen', hex: '#90EE90' }, { name: 'lightgrey', hex: '#D3D3D3' },
    { name: 'lightpink', hex: '#FFB6C1' }, { name: 'lightsalmon', hex: '#FFA07A' },
    { name: 'lightseagreen', hex: '#20B2AA' }, { name: 'lightskyblue', hex: '#87CEFA' },
    { name: 'lightslategray', hex: '#778899' }, { name: 'lightslategrey', hex: '#778899' },
    { name: 'lightsteelblue', hex: '#B0C4DE' }, { name: 'lightyellow', hex: '#FFFFE0' },
    { name: 'lime', hex: '#00FF00' }, { name: 'limegreen', hex: '#32CD32' },
    { name: 'linen', hex: '#FAF0E6' }, { name: 'magenta', hex: '#FF00FF' },
    { name: 'maroon', hex: '#800000' }, { name: 'mediumaquamarine', hex: '#66CDAA' },
    { name: 'mediumblue', hex: '#0000CD' }, { name: 'mediumorchid', hex: '#BA55D3' },
    { name: 'mediumpurple', hex: '#9370DB' }, { name: 'mediumseagreen', hex: '#3CB371' },
    { name: 'mediumslateblue', hex: '#7B68EE' }, { name: 'mediumspringgreen', hex: '#00FA9A' },
    { name: 'mediumturquoise', hex: '#48D1CC' }, { name: 'mediumvioletred', hex: '#C71585' },
    { name: 'midnightblue', hex: '#191970' }, { name: 'mintcream', hex: '#F5FFFA' },
    { name: 'mistyrose', hex: '#FFE4E1' }, { name: 'moccasin', hex: '#FFE4B5' },
    { name: 'navajowhite', hex: '#FFDEAD' }, { name: 'navy', hex: '#000080' },
    { name: 'oldlace', hex: '#FDF5E6' }, { name: 'olive', hex: '#808000' },
    { name: 'olivedrab', hex: '#6B8E23' }, { name: 'orange', hex: '#FFA500' },
    { name: 'orangered', hex: '#FF4500' }, { name: 'orchid', hex: '#DA70D6' },
    { name: 'palegoldenrod', hex: '#EEE8AA' }, { name: 'palegreen', hex: '#98FB98' },
    { name: 'paleturquoise', hex: '#AFEEEE' }, { name: 'palevioletred', hex: '#DB7093' },
    { name: 'papayawhip', hex: '#FFEFD5' }, { name: 'peachpuff', hex: '#FFDAB9' },
    { name: 'peru', hex: '#CD853F' }, { name: 'pink', hex: '#FFC0CB' },
    { name: 'plum', hex: '#DDA0DD' }, { name: 'powderblue', hex: '#B0E0E6' },
    { name: 'purple', hex: '#800080' }, { name: 'rebeccapurple', hex: '#663399' },
    { name: 'red', hex: '#FF0000' }, { name: 'rosybrown', hex: '#BC8F8F' },
    { name: 'royalblue', hex: '#4169E1' }, { name: 'saddlebrown', hex: '#8B4513' },
    { name: 'salmon', hex: '#FA8072' }, { name: 'sandybrown', hex: '#F4A460' },
    { name: 'seagreen', hex: '#2E8B57' }, { name: 'seashell', hex: '#FFF5EE' },
    { name: 'sienna', hex: '#A0522D' }, { name: 'silver', hex: '#C0C0C0' },
    { name: 'skyblue', hex: '#87CEEB' }, { name: 'slateblue', hex: '#6A5ACD' },
    { name: 'slategray', hex: '#708090' }, { name: 'slategrey', hex: '#708090' },
    { name: 'snow', hex: '#FFFAFA' }, { name: 'springgreen', hex: '#00FF7F' },
    { name: 'steelblue', hex: '#4682B4' }, { name: 'tan', hex: '#D2B48C' },
    { name: 'teal', hex: '#008080' }, { name: 'thistle', hex: '#D8BFD8' },
    { name: 'tomato', hex: '#FF6347' }, { name: 'turquoise', hex: '#40E0D0' },
    { name: 'violet', hex: '#EE82EE' }, { name: 'wheat', hex: '#F5DEB3' },
    { name: 'white', hex: '#FFFFFF' }, { name: 'whitesmoke', hex: '#F5F5F5' },
    { name: 'yellow', hex: '#FFFF00' }, { name: 'yellowgreen', hex: '#9ACD32' }
  ];

  function nearestNamedColor(hex) { return nearestFromList(hex, CSS_NAMED_COLORS); }

  function nearestNamedColors(hex, n) {
    var rgb = hexToRgb(hex);
    if (!rgb) return null;
    return CSS_NAMED_COLORS.map(function (entry) {
      return { name: entry.name, hex: entry.hex, distance: Math.round(rgbDistance(rgb, hexToRgb(entry.hex)) * 10) / 10 };
    }).sort(function (a, b) { return a.distance - b.distance; }).slice(0, n || 3);
  }

  // Tailwind CSS v3 default palette: 22 hues x shades 50-950.
  var TAILWIND_COLORS = (function () {
    var rows = {
      slate:   ['#F8FAFC', '#F1F5F9', '#E2E8F0', '#CBD5E1', '#94A3B8', '#64748B', '#475569', '#334155', '#1E293B', '#0F172A', '#020617'],
      gray:    ['#F9FAFB', '#F3F4F6', '#E5E7EB', '#D1D5DB', '#9CA3AF', '#6B7280', '#4B5563', '#374151', '#1F2937', '#111827', '#030712'],
      zinc:    ['#FAFAFA', '#F4F4F5', '#E4E4E7', '#D4D4D8', '#A1A1AA', '#71717A', '#52525B', '#3F3F46', '#27272A', '#18181B', '#09090B'],
      neutral: ['#FAFAFA', '#F5F5F5', '#E5E5E5', '#D4D4D4', '#A3A3A3', '#737373', '#525252', '#404040', '#262626', '#171717', '#0A0A0A'],
      stone:   ['#FAFAF9', '#F5F5F4', '#E7E5E4', '#D6D3D1', '#A8A29E', '#78716C', '#57534E', '#44403C', '#292524', '#1C1917', '#0C0A09'],
      red:     ['#FEF2F2', '#FEE2E2', '#FECACA', '#FCA5A5', '#F87171', '#EF4444', '#DC2626', '#B91C1C', '#991B1B', '#7F1D1D', '#450A0A'],
      orange:  ['#FFF7ED', '#FFEDD5', '#FED7AA', '#FDBA74', '#FB923C', '#F97316', '#EA580C', '#C2410C', '#9A3412', '#7C2D12', '#431407'],
      amber:   ['#FFFBEB', '#FEF3C7', '#FDE68A', '#FCD34D', '#FBBF24', '#F59E0B', '#D97706', '#B45309', '#92400E', '#78350F', '#451A03'],
      yellow:  ['#FEFCE8', '#FEF9C3', '#FEF08A', '#FDE047', '#FACC15', '#EAB308', '#CA8A04', '#A16207', '#854D0E', '#713F12', '#422006'],
      lime:    ['#F7FEE7', '#ECFCCB', '#D9F99D', '#BEF264', '#A3E635', '#84CC16', '#65A30D', '#4D7C0F', '#3F6212', '#365314', '#1A2E05'],
      green:   ['#F0FDF4', '#DCFCE7', '#BBF7D0', '#86EFAC', '#4ADE80', '#22C55E', '#16A34A', '#15803D', '#166534', '#14532D', '#052E16'],
      emerald: ['#ECFDF5', '#D1FAE5', '#A7F3D0', '#6EE7B7', '#34D399', '#10B981', '#059669', '#047857', '#065F46', '#064E3B', '#022C22'],
      teal:    ['#F0FDFA', '#CCFBF1', '#99F6E4', '#5EEAD4', '#2DD4BF', '#14B8A6', '#0D9488', '#0F766E', '#115E59', '#134E4A', '#042F2E'],
      cyan:    ['#ECFEFF', '#CFFAFE', '#A5F3FC', '#67E8F9', '#22D3EE', '#06B6D4', '#0891B2', '#0E7490', '#155E75', '#164E63', '#083344'],
      sky:     ['#F0F9FF', '#E0F2FE', '#BAE6FD', '#7DD3FC', '#38BDF8', '#0EA5E9', '#0284C7', '#0369A1', '#075985', '#0C4A6E', '#082F49'],
      blue:    ['#EFF6FF', '#DBEAFE', '#BFDBFE', '#93C5FD', '#60A5FA', '#3B82F6', '#2563EB', '#1D4ED8', '#1E40AF', '#1E3A8A', '#172554'],
      indigo:  ['#EEF2FF', '#E0E7FF', '#C7D2FE', '#A5B4FC', '#818CF8', '#6366F1', '#4F46E5', '#4338CA', '#3730A3', '#312E81', '#1E1B4B'],
      violet:  ['#F5F3FF', '#EDE9FE', '#DDD6FE', '#C4B5FD', '#A78BFA', '#8B5CF6', '#7C3AED', '#6D28D9', '#5B21B6', '#4C1D95', '#2E1065'],
      purple:  ['#FAF5FF', '#F3E8FF', '#E9D5FF', '#D8B4FE', '#C084FC', '#A855F7', '#9333EA', '#7E22CE', '#6B21A8', '#581C87', '#3B0764'],
      fuchsia: ['#FDF4FF', '#FAE8FF', '#F5D0FE', '#F0ABFC', '#E879F9', '#D946EF', '#C026D3', '#A21CAF', '#86198F', '#701A75', '#4A044E'],
      pink:    ['#FDF2F8', '#FCE7F3', '#FBCFE8', '#F9A8D4', '#F472B6', '#EC4899', '#DB2777', '#BE185D', '#9D174D', '#831843', '#500724'],
      rose:    ['#FFF1F2', '#FFE4E6', '#FECDD3', '#FDA4AF', '#FB7185', '#F43F5E', '#E11D48', '#BE123C', '#9F1239', '#881337', '#4C0519']
    };
    var shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
    var list = [];
    Object.keys(rows).forEach(function (hue) {
      rows[hue].forEach(function (hex, i) {
        list.push({ name: hue + '-' + shades[i], hex: hex });
      });
    });
    return list;
  }());

  function nearestTailwindColor(hex) { return nearestFromList(hex, TAILWIND_COLORS); }

  return {
    normalizeHex: normalizeHex,
    isValidHex: isValidHex,
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    rgbToHsl: rgbToHsl,
    hslToRgb: hslToRgb,
    hexToHsl: hexToHsl,
    hslToHex: hslToHex,
    rgbToCmyk: rgbToCmyk,
    hexToCmyk: hexToCmyk,
    relativeLuminance: relativeLuminance,
    contrastRatio: contrastRatio,
    wcagVerdict: wcagVerdict,
    generatePalette: generatePalette,
    gradientCss: gradientCss,
    nearestNamedColor: nearestNamedColor,
    nearestNamedColors: nearestNamedColors,
    nearestTailwindColor: nearestTailwindColor,
    cssNamedColors: CSS_NAMED_COLORS,
    tailwindColors: TAILWIND_COLORS
  };
}));
