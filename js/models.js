/* 3D engine and product models (Three.js r128).
   <div class="stage" data-model="transformer"></div>            one model
   <div class="stage" data-showcase="transformer,choke"></div>   switchable models
   Optional attributes: data-labels (part names), data-pedestal (glowing base).
   make.js and use.js add more models through RJ.register(). */
(function () {
  "use strict";
  var T = window.THREE;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var registry = {};
  var RJ = window.RJ = {
    reduced: reduced,
    register: function (name, fn) { registry[name] = fn; }
  };

  function noWebGL(el) {
    el.classList.add("no-webgl");
    el.textContent = "3D preview is not available on this device.";
  }
  if (!T) {
    document.addEventListener("DOMContentLoaded", function () {
      document.querySelectorAll("[data-model], [data-showcase]").forEach(noWebGL);
    });
    return;
  }

  /* ---------- materials ---------- */
  function mat(color, metal, rough, extra) {
    var o = { color: color, metalness: metal, roughness: rough };
    for (var k in extra) o[k] = extra[k];
    var m = new T.MeshStandardMaterial(o);
    /* hex values are sRGB; convert so they display true with sRGB output */
    m.color.convertSRGBToLinear();
    m.emissive.convertSRGBToLinear();
    return m;
  }
  var M = {
    steel: mat(0x9aa4b5, 0.8, 0.36),
    steelDark: mat(0x626a7a, 0.8, 0.42),
    copper: mat(0xe08038, 0.9, 0.28),
    brass: mat(0xddb24c, 0.9, 0.28),
    black: mat(0x1b1d24, 0.35, 0.5),
    red: mat(0xc8202f, 0.25, 0.4),
    white: mat(0xf1f2f5, 0.05, 0.55),
    cream: mat(0xd9d4c5, 0.25, 0.5),
    blue: mat(0x2b4fa8, 0.35, 0.4),
    yellow: mat(0xf2b705, 0.2, 0.45),
    green: mat(0x23a566, 0.25, 0.45),
    ceramic: mat(0x8a3b22, 0.1, 0.22),
    floor: mat(0x241b3d, 0.2, 0.8),
    lamp: mat(0x39ff88, 0, 0.4, { emissive: 0x1fbf5f }),
    lampRed: mat(0xff4455, 0, 0.4, { emissive: 0xc8202f }),
    lampOff: mat(0x454255, 0.1, 0.5)
  };

  /* ---------- primitives ---------- */
  function mesh(geo, m, x, y, z, parent) {
    var o = new T.Mesh(geo, m);
    o.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(o);
    return o;
  }
  function box(p, w, h, d, m, x, y, z) { return mesh(new T.BoxGeometry(w, h, d), m, x, y, z, p); }
  function cyl(p, r, h, m, x, y, z, seg) { return mesh(new T.CylinderGeometry(r, r, h, seg || 32), m, x, y, z, p); }
  function torus(p, r, tube, m, x, y, z) { return mesh(new T.TorusGeometry(r, tube, 16, 72), m, x, y, z, p); }
  function sphere(p, r, m, x, y, z) { return mesh(new T.SphereGeometry(r, 20, 14), m, x, y, z, p); }
  function group(p, x, y, z) {
    var g = new T.Group();
    g.position.set(x || 0, y || 0, z || 0);
    if (p) p.add(g);
    return g;
  }
  function tube(p, pts, r, m) {
    var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    return mesh(new T.TubeGeometry(curve, 60, r, 10, false), m, 0, 0, 0, p);
  }
  /* stretch a unit-height cylinder between two points (wires that move) */
  var UP = new T.Vector3(0, 1, 0), tmpDir = new T.Vector3();
  function stretch(o, a, b) {
    tmpDir.subVectors(b, a);
    var len = tmpDir.length() || 0.001;
    o.position.copy(a).addScaledVector(tmpDir, 0.5);
    o.scale.set(1, len, 1);
    o.quaternion.setFromUnitVectors(UP, tmpDir.multiplyScalar(1 / len));
  }
  function rod(p, r, m) { return mesh(new T.CylinderGeometry(r, r, 1, 8), m, 0, 0, 0, p); }

  /* Winding around a vertical axis, with rounded-rectangle turns */
  function coil(p, w, d, h, turns, wire, m, x, y, z) {
    var g = group(p, x, y, z);
    var pts = [], steps = turns * 40;
    for (var i = 0; i <= steps; i++) {
      var a = (i / 40) * Math.PI * 2;
      var c = Math.cos(a), s = Math.sin(a);
      pts.push(new T.Vector3(
        Math.sign(c) * Math.pow(Math.abs(c), 0.45) * w / 2,
        -h / 2 + (h * i) / steps,
        Math.sign(s) * Math.pow(Math.abs(s), 0.45) * d / 2
      ));
    }
    var curve = new T.CatmullRomCurve3(pts);
    g.userData.tube = mesh(new T.TubeGeometry(curve, steps, wire, 7, false), m, 0, 0, 0, g);
    return g;
  }

  /* Winding wrapped around a toroid core lying in the XY plane */
  function toroidWinding(p, R, rw, turns, wire, m, from, to) {
    var pts = [], steps = turns * 24;
    var span = to - from;
    for (var i = 0; i <= steps; i++) {
      var u = from + (span * i) / steps;
      var v = (i / 24) * Math.PI * 2;
      var rr = R + Math.cos(v) * rw;
      pts.push(new T.Vector3(Math.cos(u) * rr, Math.sin(u) * rr, Math.sin(v) * rw));
    }
    return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), steps, wire, 7, false), m, 0, 0, 0, p);
  }

  function terminal(p, x, y, z, m) {
    var g = group(p, x, y, z);
    cyl(g, 0.09, 0.14, m || M.brass, 0, 0, 0, 16);
    cyl(g, 0.045, 0.14, M.steel, 0, 0.12, 0, 12);
    return g;
  }

  function dial(p, x, y, z, r) {
    var g = group(p, x, y, z);
    cyl(g, r, 0.08, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    cyl(g, r * 0.84, 0.1, M.white, 0, 0, 0).rotation.x = Math.PI / 2;
    for (var i = 0; i <= 8; i++) {
      var a = Math.PI * (0.15 + 0.7 * i / 8);
      var t = box(g, 0.02, r * 0.14, 0.02, M.black, Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65 - r * 0.15, 0.06);
      t.rotation.z = a - Math.PI / 2;
    }
    var pivot = group(g, 0, -r * 0.15, 0.08);
    box(pivot, 0.025, r * 0.7, 0.02, M.red, 0, r * 0.35, 0);
    pivot.userData.face = g;
    return pivot;
  }

  /* flat plate with text drawn on a canvas */
  function textPlate(p, text, w, h, x, y, z, opt) {
    opt = opt || {};
    var c = document.createElement("canvas");
    c.width = 512; c.height = Math.round(512 * h / w);
    var g = c.getContext("2d");
    g.fillStyle = opt.bg || "#f1f2f5";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = opt.color || "#2e1f4f";
    g.textAlign = "center"; g.textBaseline = "middle";
    var lines = String(text).split("\n"), size = Math.min(c.height / (lines.length + 0.6), 90);
    lines.forEach(function (l, i) {
      var s = size;
      do { g.font = "700 " + s + "px Space Grotesk, Segoe UI, sans-serif"; s -= 2; } while (g.measureText(l).width > c.width * 0.9 && s > 10);
      g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.1);
    });
    var tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    return mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }), x, y, z, p);
  }

  /* EI laminated core + bobbin + windings, returns explodable parts */
  function transformerUnit(p) {
    var g = group(p);
    var lamA = group(g), lamB = group(g);
    var n = 16, depth = 1.2, step = depth / n;
    for (var i = 0; i < n; i++) {
      var z = -depth / 2 + step * (i + 0.5);
      var m = i % 2 ? M.steel : M.steelDark;
      var half = i < n / 2 ? lamA : lamB;
      box(half, 2.8, 0.42, step * 0.86, m, 0, 0.99, z);
      box(half, 2.8, 0.42, step * 0.86, m, 0, -0.99, z);
      box(half, 0.42, 1.56, step * 0.86, m, -1.19, 0, z);
      box(half, 0.42, 1.56, step * 0.86, m, 1.19, 0, z);
      box(half, 0.62, 1.56, step * 0.86, m, 0, 0, z);
    }
    var bobbin = group(g);
    box(bobbin, 1.86, 0.08, 1.9, M.black, 0, 0.73, 0);
    box(bobbin, 1.86, 0.08, 1.9, M.black, 0, -0.73, 0);
    var primary = coil(g, 1.15, 1.6, 1.3, 17, 0.038, M.copper, 0, 0, 0);
    var insul = group(g);
    var sleeve = mesh(new T.CylinderGeometry(0.7, 0.7, 1.15, 4, 1, true), mat(0xf2b705, 0.1, 0.5, { side: T.DoubleSide, transparent: true, opacity: 0.55 }), 0, 0, 0, insul);
    sleeve.rotation.y = Math.PI / 4;
    sleeve.scale.set(1.38, 1, 1.8);
    var secondary = coil(g, 1.62, 2.0, 1.1, 12, 0.05, M.brass, 0, 0, 0);
    var frame = group(g);
    [-0.68, 0.68].forEach(function (z) {
      box(frame, 3.0, 0.16, 0.1, M.black, 0, 1.16, z);
      box(frame, 3.0, 0.16, 0.1, M.black, 0, -1.16, z);
    });
    box(frame, 0.5, 0.1, 1.9, M.black, -1.3, -1.28, 0);
    box(frame, 0.5, 0.1, 1.9, M.black, 1.3, -1.28, 0);
    var term = group(g);
    box(term, 1.6, 0.14, 0.34, M.black, 0, 1.34, 0.45);
    [-0.6, -0.2, 0.2, 0.6].forEach(function (x) { terminal(term, x, 1.45, 0.45); });

    return {
      group: g,
      explode: function (f) {
        lamA.position.z = -f * 2.0;
        lamB.position.z = f * 2.0;
        bobbin.scale.y = 1 + f * 1.1;
        primary.position.y = f * 0.25;
        insul.position.y = f * 1.15;
        secondary.position.y = f * 2.2;
        frame.position.y = -f * 1.0;
        term.position.y = f * 2.55;
      }
    };
  }

  RJ.T = T;
  RJ.M = M;
  RJ.h = {
    mat: mat, mesh: mesh, box: box, cyl: cyl, torus: torus, sphere: sphere, group: group, tube: tube,
    rod: rod, stretch: stretch, coil: coil, toroidWinding: toroidWinding, terminal: terminal,
    dial: dial, textPlate: textPlate, transformerUnit: transformerUnit
  };

  /* ---------- hero models ----------
     Each returns { fit:[width,height], floor, labels, tick, explode, sway } */
  var R = RJ.register;

  R("transformer", function (root) {
    var u = transformerUnit(root);
    return {
      explode: u.explode, fit: [4.6, 4], floor: -1.35,
      labels: [
        { text: "Terminals", at: [-0.6, 1.5, 0.45], side: -1 },
        { text: "Laminated core", at: [-1.25, 0.2, 0.62], side: -1 },
        { text: "Copper winding", at: [0.62, 0.1, 0.95], side: 1 },
        { text: "Mounting clamp", at: [1.35, -1.22, 0.7], side: 1 }
      ]
    };
  });

  R("threePhase", function (root) {
    var x = [-1.35, 0, 1.35];
    box(root, 3.9, 0.45, 0.85, M.steelDark, 0, 1.15, 0);
    box(root, 3.9, 0.45, 0.85, M.steelDark, 0, -1.15, 0);
    x.forEach(function (px, i) {
      box(root, 0.5, 1.9, 0.8, M.steel, px, 0, 0);
      coil(root, 0.82, 1.15, 1.6, 20, 0.033, M.copper, px, 0, 0);
      coil(root, 1.12, 1.5, 1.3, 12, 0.042, M.brass, px, 0, 0);
      terminal(root, px, 1.5, 0.2, [M.red, M.yellow, M.blue][i]);
    });
    [-0.5, 0.5].forEach(function (z) {
      box(root, 4.1, 0.14, 0.1, M.black, 0, 1.32, z);
      box(root, 4.1, 0.14, 0.1, M.black, 0, -1.32, z);
    });
    box(root, 0.4, 0.12, 1.8, M.black, -1.9, -1.45, 0);
    box(root, 0.4, 0.12, 1.8, M.black, 1.9, -1.45, 0);
    return {
      fit: [5, 4], floor: -1.52,
      labels: [
        { text: "R · Y · B terminals", at: [-1.35, 1.6, 0.2], side: -1 },
        { text: "Core yoke", at: [-1.8, -1.15, 0.45], side: -1 },
        { text: "Three windings", at: [1.6, 0.2, 0.75], side: 1 },
        { text: "Base channel", at: [1.9, -1.45, 0.8], side: 1 }
      ]
    };
  });

  R("instrument", function (root) {
    /* current transformer: toroid with a primary bus bar through it */
    var ct = group(root, -1.25, 0, 0);
    torus(ct, 0.95, 0.34, M.black, 0, 0, 0);
    toroidWinding(ct, 0.95, 0.38, 34, 0.028, M.copper, 0.35, Math.PI * 2 - 0.35);
    box(ct, 0.55, 0.22, 2.6, M.brass, 0, 0, 0);
    cyl(ct, 0.08, 0.24, M.steelDark, 0, 0, 1.0, 16);
    box(ct, 1.3, 0.2, 0.9, M.black, 0, -1.35, 0);
    terminal(ct, -0.3, -1.18, 0.3);
    terminal(ct, 0.3, -1.18, 0.3);
    /* potential transformer: cast resin body with bushings */
    var pt = group(root, 1.35, -0.25, 0);
    box(pt, 1.3, 1.45, 1.2, M.red, 0, -0.2, 0);
    box(pt, 1.55, 0.15, 1.4, M.steelDark, 0, -1.0, 0);
    [-0.35, 0.35].forEach(function (x) {
      for (var i = 0; i < 4; i++) cyl(pt, 0.24 - i * 0.025, 0.09, M.ceramic, x, 0.62 + i * 0.17, 0);
      cyl(pt, 0.07, 0.95, M.steel, x, 0.95, 0, 12);
      terminal(pt, x, 1.42, 0);
    });
    textPlate(pt, "PT", 0.8, 0.4, 0, -0.2, 0.62);
    return {
      fit: [5, 3.8], floor: -1.45,
      labels: [
        { text: "CT winding", at: [-2.1, 0.6, 0.2], side: -1 },
        { text: "Primary bus bar", at: [-1.25, 0, 1.3], side: -1 },
        { text: "PT bushings", at: [1.7, 1.0, 0], side: 1 },
        { text: "Resin body", at: [1.95, -0.6, 0.6], side: 1 }
      ]
    };
  });

  R("choke", function (root) {
    var g = group(root, 0, 0.15, 0);
    torus(g, 1.25, 0.4, M.steelDark, 0, 0, 0);
    toroidWinding(g, 1.25, 0.47, 26, 0.065, M.copper, 0.3, Math.PI - 0.3);
    toroidWinding(g, 1.25, 0.47, 26, 0.065, M.copper, Math.PI + 0.3, Math.PI * 2 - 0.3);
    tube(g, [[1.6, 0.4, 0], [2.0, 0, 0.3], [1.9, -1.4, 0.4], [1.2, -1.75, 0.3]], 0.065, M.copper);
    tube(g, [[-1.6, 0.4, 0], [-2.0, 0, 0.3], [-1.9, -1.4, 0.4], [-1.2, -1.75, 0.3]], 0.065, M.copper);
    box(root, 2.9, 0.2, 1.4, M.black, 0, -1.7, 0);
    terminal(root, -1.2, -1.52, 0.3);
    terminal(root, 1.2, -1.52, 0.3);
    return {
      fit: [4.8, 4.2], floor: -1.82,
      labels: [
        { text: "Copper turns", at: [-0.9, 1.45, 0.45], side: -1 },
        { text: "Ring core", at: [-1.25, 0.15, 0.4], side: -1 },
        { text: "Lead wire", at: [2.0, 0.1, 0.3], side: 1 },
        { text: "Terminal base", at: [1.2, -1.55, 0.35], side: 1 }
      ]
    };
  });

  R("stabilizer", function (root) {
    box(root, 2.3, 2.9, 1.5, M.cream, 0, 0, 0);
    box(root, 2.1, 2.7, 0.06, M.white, 0, 0, 0.76);
    var needles = [dial(root, -0.5, 0.75, 0.84, 0.42), dial(root, 0.5, 0.75, 0.84, 0.42)];
    [M.lamp, M.yellow, M.lampRed].forEach(function (m, i) {
      cyl(root, 0.08, 0.08, m, -0.35 + i * 0.35, 0.05, 0.82, 16).rotation.x = Math.PI / 2;
    });
    var knob = group(root, 0, -0.55, 0.85);
    cyl(knob, 0.3, 0.18, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    box(knob, 0.06, 0.26, 0.04, M.white, 0, 0.12, 0.11);
    for (var i = 0; i < 5; i++) box(root, 1.5, 0.05, 0.04, M.black, 0, -1.05 - i * 0.07, 0.8);
    box(root, 2.4, 0.15, 1.6, M.red, 0, 1.52, 0);
    var v = group(root, 1.85, -0.4, 0);
    torus(v, 0.52, 0.22, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    var w = group(v);
    toroidWinding(w, 0.52, 0.25, 40, 0.022, M.copper, 0.2, Math.PI * 2 - 0.2);
    w.rotation.x = Math.PI / 2;
    var arm = group(v, 0, 0.34, 0);
    box(arm, 0.7, 0.08, 0.14, M.brass, 0.3, 0, 0);
    box(arm, 0.14, 0.14, 0.18, M.black, 0.6, -0.04, 0);
    cyl(v, 0.2, 0.45, M.steel, 0, 0.62, 0);
    [[-0.9, -0.55], [0.9, -0.55], [-0.9, 0.55], [0.9, 0.55]].forEach(function (a) { cyl(root, 0.14, 0.2, M.black, a[0], -1.55, a[1], 16); });
    return {
      fit: [5, 4.1], floor: -1.66,
      labels: [
        { text: "Voltmeters", at: [-0.6, 0.95, 0.9], side: -1 },
        { text: "Control knob", at: [-0.25, -0.55, 0.95], side: -1 },
        { text: "Servo motor", at: [1.85, 0.4, 0.2], side: 1 },
        { text: "Variac winding", at: [2.55, -0.4, 0.2], side: 1 }
      ],
      tick: function (t) {
        needles[0].rotation.z = Math.sin(t * 2.3) * 0.7;
        needles[1].rotation.z = Math.sin(t * 9) * 0.03;
        arm.rotation.y = Math.sin(t * 0.9) * 2.4;
        knob.rotation.z = Math.sin(t * 0.9) * 1.6;
      }
    };
  });

  R("tester", function (root) {
    var unit = group(root, -0.9, -0.35, 0);
    box(unit, 2.4, 1.7, 1.4, M.blue, 0, 0, 0);
    box(unit, 2.2, 1.5, 0.05, M.white, 0, 0, 0.71);
    var needle = dial(unit, -0.5, 0.2, 0.78, 0.45);
    cyl(unit, 0.22, 0.2, M.black, 0.55, 0.3, 0.82).rotation.x = Math.PI / 2;
    cyl(unit, 0.09, 0.08, M.lampRed, 0.4, -0.25, 0.75, 16).rotation.x = Math.PI / 2;
    cyl(unit, 0.09, 0.08, M.lamp, 0.72, -0.25, 0.75, 16).rotation.x = Math.PI / 2;
    textPlate(unit, "H.V. TESTER", 1.3, 0.24, 0, 0.66, 0.75);
    terminal(unit, -0.6, -0.55, 0.8, M.red);
    terminal(unit, 0.1, -0.55, 0.8, M.black);
    var gap = group(root, 1.4, -0.3, 0);
    [-0.45, 0.45].forEach(function (x) {
      for (var i = 0; i < 4; i++) cyl(gap, 0.24 - i * 0.02, 0.09, M.ceramic, x, -0.5 + i * 0.18, 0);
      cyl(gap, 0.05, 1.1, M.steel, x, 0.1, 0, 12);
      sphere(gap, 0.14, M.brass, x, 0.72, 0);
    });
    box(gap, 1.5, 0.18, 0.8, M.black, 0, -0.7, 0);
    var arcMat = new T.LineBasicMaterial({ color: 0x9fd8ff });
    var arcs = [0, 1, 2].map(function () {
      var geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(36), 3));
      var l = new T.Line(geo, arcMat);
      l.frustumCulled = false;
      gap.add(l);
      return l;
    });
    var glow = new T.PointLight(0x7cc4ff, 1, 5);
    glow.position.set(0, 0.8, 0.3);
    gap.add(glow);
    tube(root, [[-1.5, -0.9, 0.85], [-1.0, -1.45, 1.2], [0.5, -1.4, 0.8], [0.95, -0.9, 0]], 0.045, M.red);
    return {
      fit: [5, 3.6], floor: -1.45,
      labels: [
        { text: "kV meter", at: [-1.4, -0.05, 0.85], side: -1 },
        { text: "Test lead", at: [-1.0, -1.4, 1.2], side: -1 },
        { text: "Test arc", at: [1.4, 0.65, 0], side: 1 },
        { text: "Insulators", at: [1.9, -0.6, 0], side: 1 }
      ],
      tick: function (t) {
        needle.rotation.z = -0.4 + Math.sin(t * 1.4) * 0.45;
        var on = Math.sin(t * 2.2) > -0.35;
        arcs.forEach(function (l) {
          l.visible = on;
          var a = l.geometry.attributes.position;
          for (var i = 0; i < 12; i++) {
            var f = i / 11, j = (i === 0 || i === 11) ? 0 : 0.16;
            a.setXYZ(i, -0.32 + 0.64 * f, 0.72 + Math.sin(f * Math.PI) * 0.18 + (Math.random() - 0.5) * j, (Math.random() - 0.5) * j);
          }
          a.needsUpdate = true;
        });
        glow.intensity = on ? 0.8 + Math.random() * 1.2 : 0;
      }
    };
  });

  R("bench", function (root) {
    box(root, 4.4, 0.18, 1.8, M.cream, 0, -0.6, 0);
    [[-2, -0.75], [2, -0.75], [-2, 0.75], [2, 0.75]].forEach(function (a) { box(root, 0.16, 1.2, 0.16, M.steelDark, a[0], -1.25, a[1]); });
    box(root, 4.2, 0.08, 1.5, M.steelDark, 0, -1.4, 0);
    box(root, 4.4, 1.55, 0.3, M.blue, 0, 0.35, -0.75);
    var needles = [-1.55, -0.55, 0.45].map(function (x) { return dial(root, x, 0.65, -0.55, 0.4); });
    var screen = box(root, 0.9, 0.55, 0.06, mat(0x062b16, 0, 0.3, { emissive: 0x0d5c30 }), 1.5, 0.65, -0.57);
    for (var i = 0; i < 9; i++) terminal(root, -1.8 + i * 0.45, -0.05, -0.52, [M.red, M.yellow, M.blue][i % 3]);
    var u = transformerUnit(root);
    u.group.scale.set(0.3, 0.3, 0.3);
    u.group.position.set(0.9, -0.1, 0.2);
    var v = group(root, -1.1, -0.28, 0.2);
    cyl(v, 0.42, 0.42, M.black, 0, 0, 0);
    var knob = group(v, 0, 0.3, 0);
    cyl(knob, 0.18, 0.18, M.red, 0, 0, 0);
    box(knob, 0.06, 0.03, 0.2, M.white, 0, 0.1, 0.07);
    tube(root, [[-1.35, -0.05, -0.5], [-0.6, -0.45, 0.1], [0.55, -0.15, 0.2]], 0.03, M.red);
    tube(root, [[0.9, -0.05, -0.5], [1.7, -0.45, 0], [1.3, -0.15, 0.2]], 0.03, M.black);
    return {
      fit: [5.4, 3.6], floor: -1.85,
      labels: [
        { text: "Meter panel", at: [-1.55, 0.9, -0.5], side: -1 },
        { text: "Dimmer", at: [-1.1, -0.05, 0.4], side: -1 },
        { text: "Indicator screen", at: [1.5, 0.75, -0.5], side: 1 },
        { text: "Unit under test", at: [0.9, -0.1, 0.4], side: 1 }
      ],
      tick: function (t) {
        needles.forEach(function (n, i) { n.rotation.z = Math.sin(t * 1.3 + i * 1.7) * 0.6; });
        knob.rotation.y = Math.sin(t * 0.7) * 2;
        screen.material.emissiveIntensity = 0.8 + Math.sin(t * 6) * 0.2;
      }
    };
  });

  R("winder", function (root) {
    box(root, 4.2, 0.35, 1.7, M.green, 0, -1.3, 0);
    box(root, 0.9, 1.8, 1.2, M.green, -1.55, -0.25, 0);
    box(root, 0.5, 1.4, 0.8, M.green, 1.7, -0.45, 0);
    var spin = group(root, 0, 0.1, 0);
    cyl(spin, 0.07, 3.0, M.steel, 0, 0, 0, 16).rotation.z = Math.PI / 2;
    var bob = group(spin);
    bob.rotation.z = Math.PI / 2;
    coil(bob, 0.85, 0.85, 1.25, 26, 0.035, M.copper, 0, 0, 0);
    cyl(bob, 0.62, 0.06, M.black, 0, 0.68, 0);
    cyl(bob, 0.62, 0.06, M.black, 0, -0.68, 0);
    var spool = group(root, 0, 0.75, -1.35);
    var reel = group(spool);
    reel.rotation.z = Math.PI / 2;
    cyl(reel, 0.36, 0.55, M.copper, 0, 0, 0);
    cyl(reel, 0.55, 0.07, M.black, 0, 0.31, 0);
    cyl(reel, 0.55, 0.07, M.black, 0, -0.31, 0);
    box(root, 0.12, 2.1, 0.12, M.steelDark, 0, -0.25, -1.35);
    var feed = tube(root, [[0, 1.1, -1.35], [0, 0.95, -0.7], [0, 0.55, -0.1]], 0.018, M.copper);
    cyl(root, 0.3, 0.1, M.white, -1.55, 0.25, 0.64).rotation.x = Math.PI / 2;
    return {
      fit: [5, 3.8], floor: -1.5,
      labels: [
        { text: "Turn counter", at: [-1.55, 0.25, 0.72], side: -1 },
        { text: "Machine bed", at: [-1.8, -1.3, 0.85], side: -1 },
        { text: "Wire spool", at: [0, 1.3, -1.35], side: 1 },
        { text: "Coil being wound", at: [0.5, 0.1, 0.45], side: 1 }
      ],
      tick: function (t) {
        spin.rotation.x = t * 4;
        reel.rotation.x = -t * 3;
        feed.position.x = Math.sin(t * 1.2) * 0.45;
      }
    };
  });

  R("seal", function (root) {
    var g = group(root);
    cyl(g, 1.6, 0.25, M.blue, 0, 0, 0, 64).rotation.x = Math.PI / 2;
    torus(g, 1.6, 0.13, M.brass, 0, 0, 0);
    torus(g, 1.25, 0.04, M.brass, 0, 0, 0.14);
    torus(g, 1.25, 0.04, M.brass, 0, 0, -0.14);
    [0.15, -0.15].forEach(function (z) {
      var a = box(g, 0.28, 0.8, 0.08, M.white, -0.42, -0.2, z); a.rotation.z = Math.PI / 4;
      var b = box(g, 0.28, 1.6, 0.08, M.white, 0.27, 0.08, z); b.rotation.z = -Math.PI / 5;
    });
    var stars = group(root);
    for (var i = 0; i < 12; i++) {
      var an = (i / 12) * Math.PI * 2;
      mesh(new T.OctahedronGeometry(0.13), M.brass, Math.cos(an) * 2.15, Math.sin(an) * 2.15, 0, stars);
    }
    return {
      fit: [5, 4.8], floor: -2.4,
      tick: function (t) {
        stars.rotation.z = t * 0.3;
        stars.children.forEach(function (s) { s.rotation.y = t * 2; });
      }
    };
  });

  R("globe", function (root) {
    var g = group(root);
    sphere(g, 1.45, mat(0x2e1f4f, 0.4, 0.5), 0, 0, 0);
    g.add(new T.LineSegments(new T.WireframeGeometry(new T.SphereGeometry(1.47, 20, 14)),
      new T.LineBasicMaterial({ color: 0x8c7cc9, transparent: true, opacity: 0.45 })));
    /* marker at Vadodara, 22.3 N 73.2 E */
    var lat = 22.3 * Math.PI / 180, lon = 73.2 * Math.PI / 180;
    var dir = new T.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
    var pin = group(g);
    pin.position.copy(dir.clone().multiplyScalar(1.47));
    pin.quaternion.setFromUnitVectors(UP, dir);
    cyl(pin, 0.035, 0.6, M.steel, 0, 0.3, 0, 10);
    sphere(pin, 0.17, M.lampRed, 0, 0.66, 0);
    var ring = torus(pin, 0.2, 0.02, M.lampRed, 0, 0.02, 0);
    ring.rotation.x = Math.PI / 2;
    var orbit = torus(root, 2.1, 0.015, M.brass, 0, 0, 0);
    orbit.rotation.x = Math.PI / 2.4;
    return {
      fit: [4.8, 4.2], floor: -2, still: true,
      labels: [{ text: "Vadodara", obj: pin, at: [0, 0.66, 0], side: 1 }],
      tick: function (t) {
        g.rotation.y = -lon + Math.sin(t * 0.5) * 0.35;
        var s = 1 + (t % 1.4) * 1.2;
        ring.scale.set(s, s, 1);
      }
    };
  });

  /* ---------- lighting, shadow, pedestal ---------- */
  function makeEnv(renderer) {
    var s = new T.Scene();
    s.background = new T.Color(0x18181a);
    function panel(color, power, x, y, z, w, h) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    }
    panel(0xffffff, 2.2, 0, 9, 1, 8, 8);
    panel(0xffe6cc, 1.4, 8, 2, 4, 4, 9);
    panel(0xd8e0ff, 0.9, -8, 1, -3, 4, 9);
    panel(0xffffff, 0.6, 0, 1, 10, 12, 3);
    var pm = new T.PMREMGenerator(renderer);
    var tex = pm.fromScene(s, 0.04).texture;
    pm.dispose();
    return tex;
  }

  function shadowTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, "rgba(0,0,0,.55)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  function pedestal(scene) {
    var g = group(scene);
    function ring(r0, r1, color, opacity, start, len) {
      var m = new T.Mesh(new T.RingGeometry(r0, r1, 96, 1, start || 0, len || Math.PI * 2),
        new T.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2;
      g.add(m);
      return m;
    }
    ring(2.25, 2.29, 0xff6a5a, 0.8);
    ring(0, 2.25, 0x6a48c8, 0.12);
    ring(2.55, 2.57, 0x8c7cc9, 0.45);
    var arcs = [ring(2.38, 2.48, 0xff6a5a, 0.7, 0, 1.2), ring(2.38, 2.48, 0xf2a14a, 0.7, Math.PI, 0.7), ring(2.68, 2.72, 0x5be49b, 0.6, 2, 0.9)];
    var n = 46, pos = new Float32Array(n * 3), seed = [];
    for (var i = 0; i < n; i++) seed.push([Math.random() * Math.PI * 2, 1.6 + Math.random() * 1.1, Math.random(), 0.25 + Math.random() * 0.5]);
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    var dots = new T.Points(geo, new T.PointsMaterial({ color: 0xffb38a, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }));
    dots.frustumCulled = false;
    g.add(dots);
    return {
      group: g,
      tick: function (t) {
        arcs[0].rotation.z = t * 0.7;
        arcs[1].rotation.z = t * 0.45;
        arcs[2].rotation.z = -t * 0.3;
        for (var i = 0; i < n; i++) {
          var s = seed[i], up = (s[2] + t * s[3] * 0.25) % 1;
          pos[i * 3] = Math.cos(s[0] + t * 0.1) * s[1];
          pos[i * 3 + 1] = up * 2.6;
          pos[i * 3 + 2] = Math.sin(s[0] + t * 0.1) * s[1];
        }
        geo.attributes.position.needsUpdate = true;
      }
    };
  }

  /* ---------- part name labels drawn over the canvas ---------- */
  var SVGNS = "http://www.w3.org/2000/svg";
  function makeTags(el) {
    var wrap = document.createElement("div");
    wrap.className = "tags";
    var svg = document.createElementNS(SVGNS, "svg");
    wrap.appendChild(svg);
    el.appendChild(wrap);
    var list = [], v = new T.Vector3();
    return {
      set: function (labels, holder) {
        wrap.querySelectorAll(".tag").forEach(function (n) { n.remove(); });
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        list = (labels || []).map(function (l) {
          var span = document.createElement("span");
          span.className = "tag";
          span.textContent = l.text;
          wrap.appendChild(span);
          var line = document.createElementNS(SVGNS, "polyline");
          var dot = document.createElementNS(SVGNS, "circle");
          dot.setAttribute("r", "4");
          svg.appendChild(line);
          svg.appendChild(dot);
          return { cfg: l, span: span, line: line, dot: dot, obj: l.obj || holder };
        });
      },
      update: function (camera, w, h) {
        var sides = { "-1": [], "1": [] };
        list.forEach(function (it) {
          var show = !it.cfg.show || it.cfg.show();
          it.span.style.display = it.line.style.display = it.dot.style.display = show ? "" : "none";
          if (!show) return;
          v.fromArray(it.cfg.at);
          it.obj.localToWorld(v);
          v.project(camera);
          it.x = (v.x + 1) / 2 * w;
          it.y = (1 - v.y) / 2 * h;
          sides[it.cfg.side || (it.x < w / 2 ? -1 : 1)].push(it);
        });
        [-1, 1].forEach(function (side) {
          var last = -100;
          sides[side].sort(function (a, b) { return a.y - b.y; }).forEach(function (it) {
            var ly = Math.max(14, Math.min(h - 26, Math.max(it.y, last + 32)));
            last = ly;
            var tw = it.span.offsetWidth;
            var lx = side < 0 ? 2 : w - tw - 2;
            var edge = side < 0 ? lx + tw : lx;
            it.span.style.transform = "translate(" + lx + "px," + (ly - 12) + "px)";
            var elbow = edge - side * 14;
            var bend = side < 0 ? Math.min(elbow, it.x) : Math.max(elbow, it.x);
            it.line.setAttribute("points", edge + "," + ly + " " + bend + "," + ly + " " + it.x + "," + it.y);
            it.dot.setAttribute("cx", it.x);
            it.dot.setAttribute("cy", it.y);
          });
        });
      }
    };
  }

  /* ---------- stage setup ---------- */
  var live = [];
  var FOV = 32, TAN = Math.tan(FOV * Math.PI / 360);
  var easeOut = function (x) { return 1 - Math.pow(1 - x, 3); };

  function createStage(el) {
    var names = (el.dataset.showcase || el.dataset.model || "").split(",").filter(function (n) { return registry[n]; });
    if (!names.length) return;
    var renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); }
    catch (e) { noWebGL(el); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", el.dataset.label || "Interactive 3D model");
    renderer.domElement.setAttribute("role", "img");

    var scene = new T.Scene();
    scene.environment = makeEnv(renderer);
    var camera = new T.PerspectiveCamera(FOV, 1, 0.1, 200);
    scene.add(new T.HemisphereLight(0xffffff, 0x403c48, 0.3));
    var key = new T.DirectionalLight(0xffffff, 0.6);
    key.position.set(4, 6, 5);
    scene.add(key);
    var rim = new T.DirectionalLight(0xff6a5a, 0.3);
    rim.position.set(-6, 1, -4);
    scene.add(rim);

    var tilt = group(scene), spin = group(tilt);
    var item = {
      el: el, renderer: renderer, scene: scene, camera: camera, tilt: tilt, spin: spin,
      visible: false, dragX: 0, dragY: 0, auto: 0, dragging: false,
      explode: 0, target: 0, progress: 0, progressTarget: 0, index: 0, w: 1, h: 1, dist: 12
    };

    var ctxCache = {};
    var ctx = {
      el: el,
      /* write a live value into [data-out="name"] in the same section */
      out: function (name, text) {
        var box = el.closest("section") || document;
        var n = ctxCache[name] || (ctxCache[name] = box.querySelector('[data-out="' + name + '"]'));
        if (n && n.textContent !== text) n.textContent = text;
      }
    };

    var models = names.map(function (name) {
      var holder = group(spin);
      var info = registry[name](holder, ctx);
      info.fit = info.fit || [4.6, 4.2];
      holder.visible = false;
      return { holder: holder, info: info };
    });

    var shadow = mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }), 0, 0, 0, tilt);
    shadow.rotation.x = -Math.PI / 2;
    var base = el.hasAttribute("data-pedestal") ? pedestal(tilt) : null;
    var tags = el.hasAttribute("data-labels") ? makeTags(el) : null;

    function distanceFor(info) {
      var h = info.fit[1], w = info.fit[0];
      if (base) { h += 0.6; w += 0.4; }
      return Math.max(h / 2 / TAN, w / 2 / TAN / camera.aspect) + (info.depth || 1.4);
    }

    var cur, swap = 1;
    function activate(i) {
      if (cur) cur.holder.visible = false;
      cur = models[i];
      cur.holder.visible = true;
      item.index = i;
      item.info = cur.info;
      var floor = cur.info.floor === undefined ? -1.6 : cur.info.floor;
      shadow.position.y = floor - 0.01;
      shadow.scale.set(cur.info.fit[0] * 1.15, cur.info.fit[0] * 0.75, 1);
      shadow.visible = !cur.info.noShadow;
      if (base) {
        base.group.position.y = floor - 0.02;
        base.group.scale.setScalar(Math.max(0.8, cur.info.fit[0] / 5.2));
      }
      if (tags) tags.set(cur.info.labels, cur.holder);
      item.dist = distanceFor(cur.info);
    }

    item.show = function (i) {
      if (i === item.index || !models[i]) return;
      activate(i);
      item.auto = 0;
      item.dragX = 0;
      swap = reduced ? 1 : 0;
    };

    function resize() {
      var w = el.clientWidth || 1, h = el.clientHeight || 1;
      item.w = w; item.h = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (cur) item.dist = distanceFor(cur.info);
    }
    resize();
    activate(0);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(el);
    else window.addEventListener("resize", resize);

    item.render = function (time, dt) {
      var info = cur.info;
      if (!item.dragging && !reduced) item.auto += dt * 0.28;
      var rect = el.getBoundingClientRect();
      var scroll = (window.innerHeight / 2 - (rect.top + rect.height / 2)) / window.innerHeight;
      var yaw;
      if (info.still) yaw = (info.yaw || 0) + (reduced ? 0 : scroll * 0.25 + Math.sin(time * 0.25) * (info.sway || 0));
      else if (info.labels && tags) yaw = -0.35 + Math.sin(time * 0.35) * 0.55;
      else yaw = -0.5 + item.auto + (reduced ? 0 : scroll * 1.4);

      if (swap < 1) swap = Math.min(1, swap + dt * 1.5);
      var k = easeOut(swap);
      cur.holder.scale.setScalar(0.55 + 0.45 * k);
      cur.holder.rotation.y = (1 - k) * -2.6;

      spin.rotation.y = yaw + item.dragX;
      tilt.rotation.x = (info.pitch === undefined ? 0.27 : info.pitch) + item.dragY;

      var zoom = 1;
      if (info.explode) {
        item.explode += (item.target - item.explode) * Math.min(1, dt * 8);
        info.explode(item.explode);
        zoom = 1 + item.explode * 0.5;
      }
      tilt.position.y = (info.lift || 0) - item.explode * 0.55;
      camera.position.z += (item.dist * zoom - camera.position.z) * (swap < 1 ? Math.min(1, dt * 6) : 1);

      if (info.build) {
        item.progress += (item.progressTarget - item.progress) * (reduced ? 1 : Math.min(1, dt * 7));
        info.build(item.progress, time, dt);
      }
      if (info.tick) info.tick(time, dt);
      if (base) base.tick(time);
      renderer.render(scene, camera);
      if (tags) tags.update(camera, item.w, item.h);
    };
    camera.position.z = item.dist;

    var lastX = 0, lastY = 0;
    el.addEventListener("pointerdown", function (e) {
      item.dragging = true; lastX = e.clientX; lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", function (e) {
      if (!item.dragging) return;
      item.dragX += (e.clientX - lastX) * 0.01;
      item.dragY = Math.max(-0.6, Math.min(0.8, item.dragY + (e.clientY - lastY) * 0.008));
      lastX = e.clientX; lastY = e.clientY;
    });
    ["pointerup", "pointercancel"].forEach(function (n) {
      el.addEventListener(n, function () { item.dragging = false; });
    });

    new IntersectionObserver(function (es) { item.visible = es[es.length - 1].isIntersecting; }).observe(el);
    live.push(item);
    el.rajsan = item;
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-model], [data-showcase]").forEach(createStage);
    var clock = new T.Clock(), time = 0;
    (function frame() {
      requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), 0.05);
      if (!reduced) time += dt;
      for (var i = 0; i < live.length; i++) if (live[i].visible) live[i].render(time, dt);
    })();
    document.dispatchEvent(new Event("rj:ready"));
  });
})();
