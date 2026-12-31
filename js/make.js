/* "How it's made": each model builds itself step by step.
   build(p) receives p = step number + fraction of that step (0 … steps). */
(function () {
  "use strict";
  if (!window.THREE) return;
  var RJ = window.RJ, T = RJ.T, M = RJ.M, h = RJ.h;
  var box = h.box, cyl = h.cyl, group = h.group, mat = h.mat;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var ease = function (x) { return 1 - Math.pow(1 - clamp(x), 3); };

  var tape = mat(0xe9dfb8, 0.05, 0.6);
  var heat = mat(0xff7a2a, 0, 0.4, { emissive: 0xff5a10 });
  var pcb = mat(0x12653a, 0.2, 0.5);

  /* ---------- sequencer ---------- */
  function Sequence() {
    var parts = [], windings = [], extras = [];
    return {
      /* part flies in from offset "from" during step s */
      add: function (s, obj, from, delay, len, until) {
        parts.push({ o: obj, base: obj.position.clone(), from: from || [0, 1.6, 0], s: s + (delay || 0), len: len || 0.6, until: until });
        return obj;
      },
      /* visible only while step a … b is active */
      during: function (a, b, obj) {
        extras.push(function (p) { obj.visible = p >= a && p < b; });
        return obj;
      },
      /* wire is laid turn by turn during step s */
      wind: function (s, tubeMesh, span) {
        windings.push({ m: tubeMesh, s: s, span: span || 0.85 });
        return tubeMesh;
      },
      run: function (fn) { extras.push(fn); },
      apply: function (p, t) {
        var i, k, e, it;
        for (i = 0; i < parts.length; i++) {
          it = parts[i];
          k = (p - it.s) / it.len;
          if (it.s === 0) k = Math.max(k, 0.35);
          it.o.visible = k > 0 && (it.until === undefined || p < it.until);
          e = 1 - ease(k);
          it.o.position.set(it.base.x + it.from[0] * e, it.base.y + it.from[1] * e, it.base.z + it.from[2] * e);
        }
        for (i = 0; i < windings.length; i++) {
          it = windings[i];
          k = clamp((p - it.s) / it.span);
          var g = it.m.geometry.parameters;
          it.m.visible = k > 0;
          it.m.geometry.setDrawRange(0, Math.floor(k * g.tubularSegments) * g.radialSegments * 6);
        }
        for (i = 0; i < extras.length; i++) extras[i](p, t);
      }
    };
  }

  /* wire spool that feeds the winding in progress */
  function spool(root, seq, x, y, z, windings) {
    var g = group(root, x, y, z);
    var reel = group(g);
    reel.rotation.z = Math.PI / 2;
    cyl(reel, 0.3, 0.5, M.copper, 0, 0, 0);
    cyl(reel, 0.48, 0.06, M.black, 0, 0.28, 0);
    cyl(reel, 0.48, 0.06, M.black, 0, -0.28, 0);
    box(g, 0.1, y + 1.4, 0.1, M.steelDark, 0.34, -(y + 1.4) / 2, 0);
    var wire = h.rod(root, 0.016, M.copper);
    var from = new T.Vector3(x, y + 0.3, z), to = new T.Vector3();
    seq.run(function (p, t) {
      var active = null;
      windings.forEach(function (w) { if (p > w.s && p < w.s + 0.85) active = w; });
      g.visible = windings.some(function (w) { return p >= w.s - 0.5 && p < w.s + 1; });
      wire.visible = !!active;
      if (!active) return;
      reel.rotation.x = t * 5;
      active.mesh.geometry.parameters.path.getPointAt(clamp((p - active.s) / 0.85), to);
      to.add(active.offset || new T.Vector3());
      h.stretch(wire, from, to);
    });
  }

  /* oil-filled transformer tank: radiator fins, sealed cover, porcelain
     bushings, conservator, valves and base channels. It stays on the unit
     from step s to the end. o = { l, d, hh, floor, hv, lv } */
  var paint = mat(0x93a0b8, 0.7, 0.4), paintDark = mat(0x6d7890, 0.7, 0.45);
  var porcelain = mat(0x7a2a1c, 0.15, 0.18);

  function tank(root, seq, s, o) {
    var l = o.l, d = o.d, hh = o.hh, floor = o.floor, i;
    var g = seq.during(s, 99, group(root, 0, floor, 0));
    var body = group(g), cover = group(g), top = hh + 0.12;
    function across(p, r, len, m, x, y, z, seg) { var c = cyl(p, r, len, m, x, y, z, seg); c.rotation.z = Math.PI / 2; return c; }
    function toward(p, r, len, m, x, y, z, seg) { var c = cyl(p, r, len, m, x, y, z, seg); c.rotation.x = Math.PI / 2; return c; }

    /* base channels */
    [-1, 1].forEach(function (k) {
      box(body, 0.42, 0.2, d + 1.2, paint, k * l * 0.31, -0.13, 0);
      box(body, 0.6, 0.05, d + 1.3, paintDark, k * l * 0.31, -0.25, 0);
    });

    /* tank walls and radiator fins */
    box(body, l, hh, d, paint, 0, hh / 2, 0);
    box(body, l + 0.08, 0.1, d + 0.08, paintDark, 0, hh - 0.22, 0);
    var finH = hh * 0.74, finY = hh * 0.44, deep = 0.42;
    var n = Math.floor((l - 0.3) / 0.13), step = (l - 0.3) / n;
    [-1, 1].forEach(function (k) {
      var z = k * (d / 2 + deep / 2);
      for (var i = 0; i <= n; i++) box(body, 0.035, finH, deep, paint, -(l - 0.3) / 2 + i * step, finY, z);
      [-1, 1].forEach(function (v) {
        box(body, l - 0.26, 0.06, 0.05, paintDark, 0, finY + v * finH / 2, k * (d / 2 + deep));
      });
    });
    var m = Math.max(3, Math.floor((d - 0.3) / 0.13)), gap = (d - 0.3) / m;
    [-1, 1].forEach(function (k) {
      var h2 = k > 0 ? finH * 0.78 : finH, y2 = finY - (finH - h2) / 2, x = k * (l / 2 + deep / 2);
      for (var i = 0; i <= m; i++) box(body, deep, h2, 0.035, paint, x, y2, -(d - 0.3) / 2 + i * gap);
      [-1, 1].forEach(function (v) {
        box(body, 0.05, 0.06, d - 0.26, paintDark, k * (l / 2 + deep), y2 + v * h2 / 2, 0);
      });
    });

    /* terminal box with a round window on the right end */
    var kx = l / 2 + 0.24, ky = hh * 0.77;
    box(body, 0.48, 0.66, 0.66, paint, kx, ky, 0.05);
    box(body, 0.66, 0.07, 0.82, paintDark, kx + 0.05, ky + 0.38, 0.05).rotation.z = -0.16;
    box(body, 0.3, 0.34, 0.02, M.black, kx, ky, 0.39);
    toward(body, 0.09, 0.03, M.white, kx, ky, 0.41, 24);

    /* cover with gasket, bolts and lifting lugs */
    box(cover, l + 0.26, 0.05, d + 0.26, M.black, 0, hh + 0.02, 0);
    box(cover, l + 0.34, 0.09, d + 0.34, paint, 0, hh + 0.085, 0);
    var nx = Math.round((l + 0.2) / 0.22), nz = Math.round((d + 0.2) / 0.22);
    for (i = 0; i <= nx; i++) [-1, 1].forEach(function (k) {
      cyl(cover, 0.032, 0.06, M.steel, -(l + 0.2) / 2 + i * (l + 0.2) / nx, top + 0.03, k * (d + 0.2) / 2, 8);
    });
    for (i = 1; i < nz; i++) [-1, 1].forEach(function (k) {
      cyl(cover, 0.032, 0.06, M.steel, k * (l + 0.2) / 2, top + 0.03, -(d + 0.2) / 2 + i * (d + 0.2) / nz, 8);
    });
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (a) {
      h.torus(cover, 0.09, 0.04, paintDark, a[0] * (l / 2 - 0.22), top + 0.12, a[1] * (d / 2 - 0.08));
    });

    /* porcelain bushings: high voltage at the back, low voltage in front */
    function bushing(x, z, size, horn) {
      var b = group(cover, x, top, z);
      b.scale.setScalar(size);
      cyl(b, 0.2, 0.1, paintDark, 0, 0.05, 0, 24);
      cyl(b, 0.1, 0.62, porcelain, 0, 0.4, 0, 20);
      [[0.2, 0.19], [0.19, 0.39], [0.17, 0.58]].forEach(function (a) {
        h.mesh(new T.CylinderGeometry(a[0] * 0.55, a[0], 0.11, 24), porcelain, 0, a[1], 0, b);
        cyl(b, a[0], 0.035, porcelain, 0, a[1] - 0.07, 0, 24);
      });
      cyl(b, 0.04, 0.26, M.brass, 0, 0.82, 0, 10);
      cyl(b, 0.065, 0.07, M.brass, 0, 0.74, 0, 10);
      if (horn) h.stretch(h.rod(b, 0.016, M.white), new T.Vector3(-0.04, 0.99, 0), new T.Vector3(0.36, 0.72, 0));
      return [x, floor + top + 0.93 * size, z];
    }
    var hv = [], lv = [];
    for (i = 0; i < o.hv; i++) hv.push(bushing(-l * 0.3 + i * Math.min(0.66, l * 0.4 / Math.max(1, o.hv - 1)), -d * 0.2, 1, true));
    for (i = 0; i < o.lv; i++) lv.push(bushing(-l * 0.34 + i * 0.32, d * 0.3, 0.55, false));

    /* oil conservator with level indicator */
    var len = l * 0.44, cx = l / 2 - len / 2 + 0.18, cy = top + 1.22, cz = -d * 0.12, r = 0.36, end = cx + len / 2;
    across(cover, r, len, paint, cx, cy, cz, 40);
    across(cover, r + 0.03, 0.07, paintDark, cx - len / 2, cy, cz, 40);
    across(cover, r + 0.04, 0.08, paint, end + 0.03, cy, cz, 40);
    for (i = 0; i < 14; i++) {
      var a = i / 14 * Math.PI * 2;
      across(cover, 0.028, 0.04, M.steel, end + 0.085, cy + Math.sin(a) * (r - 0.03), cz + Math.cos(a) * (r - 0.03), 8);
    }
    box(cover, 0.02, 0.44, 0.09, M.white, end + 0.08, cy, cz);
    box(cover, 0.025, 0.04, 0.07, M.red, end + 0.085, cy - 0.04, cz);
    cyl(cover, 0.07, 0.09, paintDark, cx, cy + r + 0.03, cz, 12);
    [-0.3, 0.3].forEach(function (k) {
      box(cover, 0.2, cy - top - r * 0.6, 0.26, paint, cx + k * len, top + (cy - top - r * 0.6) / 2, cz);
      box(cover, 0.34, 0.05, 0.4, paintDark, cx + k * len, top + 0.03, cz);
    });
    cyl(cover, 0.06, cy - top, M.steel, cx, (cy + top) / 2, cz, 12);
    box(cover, 0.2, 0.2, 0.2, paintDark, cx, top + 0.42, cz);

    /* oil valves with red hand wheels on the left */
    [-0.22, 0.28].forEach(function (k, j) {
      var v = group(cover, -l / 2 + 0.08, top, d * k);
      cyl(v, 0.06, 0.2, M.steel, 0, 0.1, 0, 12);
      across(v, 0.09, 0.3, paintDark, -0.1 - j * 0.08, 0.2, 0, 16);
      cyl(v, 0.025, 0.22, M.steel, 0, 0.34, 0, 8);
      h.torus(v, 0.13, 0.028, M.red, 0, 0.45, 0).rotation.x = Math.PI / 2;
      box(v, 0.24, 0.02, 0.028, M.red, 0, 0.45, 0);
      box(v, 0.028, 0.02, 0.24, M.red, 0, 0.45, 0);
    });

    /* welding torch that seals the cover, with its bead and sparks */
    var seamY = hh + 0.045, seamZ = d / 2 + 0.18;
    var bead = box(g, 1, 0.04, 0.04, M.brass, 0, seamY, seamZ);
    var torch = group(g);
    h.tube(torch, [[-0.45, -0.75, 0.55], [-0.5, 0.1, 0.45], [-0.3, 0.42, 0.28], [-0.14, 0.24, 0.13]], 0.035, M.black);
    h.stretch(h.rod(torch, 0.06, M.black), new T.Vector3(-0.16, 0.27, 0.15), new T.Vector3(-0.06, 0.11, 0.06));
    h.stretch(h.rod(torch, 0.042, M.copper), new T.Vector3(-0.07, 0.13, 0.07), new T.Vector3(-0.015, 0.03, 0.015));
    h.sphere(torch, 0.04, new T.MeshBasicMaterial({ color: 0xd8f0ff }), 0, 0, 0);
    var glow = new T.PointLight(0x9fd0ff, 0, 3);
    torch.add(glow);
    var geo = new T.BufferGeometry(), pos = new Float32Array(14 * 6);
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    var sparks = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xffc46a }));
    sparks.frustumCulled = false;
    torch.add(sparks);

    seq.run(function (p) {
      if (!g.visible) { root.position.y = 0; return; }
      var f = p - s;
      /* pull the view back so the whole tank fits the stage */
      var out = ease(f / 0.15), k = Math.min(0.8, 4.35 / (hh + 2.15));
      root.scale.multiplyScalar(1 - (1 - k) * out);
      root.position.y = (floor * (1 - k) + 0.1) * out;

      body.scale.y = Math.max(0.01, ease((f - 0.02) / 0.3));
      cover.visible = f > 0.3;
      cover.position.y = (1 - ease((f - 0.3) / 0.28)) * 0.7;

      var w = clamp((f - 0.6) / 0.25), x = -l / 2 - 0.1 + w * (l + 0.2);
      bead.visible = w > 0;
      bead.scale.x = Math.max(0.001, x + l / 2 + 0.1);
      bead.position.x = (x - l / 2 - 0.1) / 2;
      torch.visible = f > 0.6 && f < 0.95;
      torch.position.set(x, seamY, seamZ);
      if (!torch.visible) return;
      glow.intensity = 0.6 + Math.random() * 1.4;
      for (var i = 0; i < 14; i++) {
        var vx = Math.random() - 0.5, vy = Math.random() - 0.7, vz = Math.random() * 0.6, a = Math.random() * 0.5;
        pos.set([vx * a, vy * a, vz * a, vx * (a + 0.14), vy * (a + 0.14), vz * (a + 0.14)], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    });

    var z = d / 2 + deep, edge = floor + top;
    return {
      g: g, hv: hv, lv: lv,
      plate: [0, floor + hh * 0.45, z + 0.05],
      /* hides the inner part names once the tank covers them */
      labels: function (inner) {
        var closed = function () { return g.visible; };
        inner.forEach(function (it) {
          var was = it.show;
          it.show = function () { return !closed() && (!was || was()); };
        });
        return inner.concat([
          { text: "H.V. bushings", at: [hv[0][0], hv[0][1] - 0.35, hv[0][2]], side: -1, show: function () { return closed() && cover.visible; } },
          { text: "Radiator fins", at: [-l * 0.36, floor + hh * 0.35, z], side: -1, show: closed },
          { text: "Oil conservator", at: [cx, floor + cy, cz + r], side: 1, show: function () { return closed() && cover.visible; } },
          { text: "Tank cover", at: [l / 2, edge, d / 2], side: 1, show: function () { return closed() && cover.visible; } }
        ]);
      }
    };
  }

  /* curing oven */
  function oven(root, seq, s, w, hh, d, floor, sign) {
    var g = seq.during(s, s + 1, group(root, 0, floor, 0));
    box(g, w, hh, 0.14, M.steelDark, 0, hh / 2, -d / 2);
    box(g, 0.14, hh, d, M.steelDark, -w / 2, hh / 2, 0);
    box(g, 0.14, hh, d, M.steelDark, w / 2, hh / 2, 0);
    box(g, w + 0.14, 0.16, d, M.steelDark, 0, hh, 0);
    box(g, w + 0.14, 0.16, d, M.steelDark, 0, -0.08, 0);
    for (var i = 0; i < 4; i++) {
      var bar = cyl(g, 0.05, w - 0.5, heat, 0, 0.35 + i * (hh - 0.7) / 3, -d / 2 + 0.16, 10);
      bar.rotation.z = Math.PI / 2;
    }
    h.textPlate(g, sign || "CURING OVEN", w * 0.5, 0.3, 0, hh + 0.28, d / 2 - 0.2);
    var glow = new T.PointLight(0xff6a20, 0, 8);
    glow.position.set(0, hh / 2, d / 2);
    g.add(glow);
    seq.run(function (p, t) {
      if (!g.visible) return;
      var on = ease((p - s) / 0.4) * (0.85 + Math.sin(t * 5) * 0.15);
      glow.intensity = on * 1.6;
      heat.emissiveIntensity = 0.2 + on;
    });
  }

  /* electrical test: meter box, two probes, lamp turns green */
  function testRig(root, seq, s, at, probeA, probeB, arch) {
    var g = seq.during(s, s + 1, group(root));
    var unit = group(g, at[0], at[1], at[2]);
    box(unit, 1.2, 0.95, 0.8, M.blue, 0, 0, 0);
    var needle = h.dial(unit, -0.22, 0.08, 0.44, 0.3);
    var lamp = h.sphere(unit, 0.11, M.lampOff, 0.34, 0.14, 0.42);
    h.textPlate(unit, "TEST", 0.5, 0.18, 0.32, -0.24, 0.41);
    [[probeA, M.red, -0.3], [probeB, M.black, 0.1]].forEach(function (a) {
      var mid = arch ? [(at[0] + a[0][0]) / 2, a[0][1] + 0.35, a[0][2] + 1.1] : [(at[0] + a[0][0]) / 2, Math.min(at[1], a[0][1]) - 0.5, at[2] + 0.8];
      h.tube(g, [[at[0] + a[2], at[1] + (arch ? 0.45 : -0.45), at[2] + (arch ? 0 : 0.4)], mid, a[0]], 0.035, a[1]);
      h.sphere(g, 0.08, a[1], a[0][0], a[0][1], a[0][2]);
    });
    seq.run(function (p) {
      var f = p - s;
      if (!g.visible) return;
      needle.rotation.z = 0.8 - ease(f / 0.6) * 1.3;
      lamp.material = f > 0.55 ? M.lamp : M.lampOff;
    });
  }

  /* laser marking of the name plate */
  function laser(root, seq, s, x, y, z, w) {
    var plate = h.textPlate(root, "RAJSAN\nELECTROMECH", w, w * 0.45, x, y, z);
    var cover = box(root, w, w * 0.45, 0.01, mat(0x9aa4b5, 0.8, 0.35), x, y, z + 0.012);
    var head = group(root, x, y, z + 1.3);
    cyl(head, 0.2, 0.5, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    cyl(head, 0.08, 0.14, M.red, 0, 0, -0.3).rotation.x = Math.PI / 2;
    var beam = h.rod(root, 0.012, new T.MeshBasicMaterial({ color: 0xff3344 }));
    var spot = h.sphere(root, 0.035, new T.MeshBasicMaterial({ color: 0xffd0a0 }), x, y, z);
    var a = new T.Vector3(), b = new T.Vector3();
    seq.run(function (p, t) {
      var k = clamp((p - s) / 0.8), busy = p >= s && k < 1;
      plate.visible = p >= s - 0.0001;
      cover.visible = plate.visible && k < 1;
      cover.scale.x = Math.max(0.001, 1 - k);
      cover.position.x = x + (w * k) / 2;
      head.visible = busy;
      beam.visible = spot.visible = busy;
      if (!head.visible) return;
      head.position.x = x - w / 2 + w * k;
      if (!busy) return;
      spot.position.set(head.position.x, y + Math.sin(t * 40) * w * 0.17, z + 0.03);
      a.set(head.position.x, y, z + 1.0);
      b.copy(spot.position);
      h.stretch(beam, a, b);
    });
  }

  function info(seq, extra) {
    var o = { build: function (p, t) { seq.apply(p, t); }, still: true, sway: 0.4, yaw: -0.35 };
    for (var k in extra) o[k] = extra[k];
    return o;
  }

  /* ---------- transformer ----------
     0 bobbin · 1 primary · 2 insulation · 3 secondary · 4 core
     5 clamps · 6 oven drying · 7 tank · 8 test · 9 marking */
  RJ.register("make-transformer", function (root) {
    var seq = Sequence(), unit = group(root);

    var bobbin = group(unit);
    box(bobbin, 1.86, 0.08, 1.9, M.black, 0, 0.73, 0);
    box(bobbin, 1.86, 0.08, 1.9, M.black, 0, -0.73, 0);
    box(bobbin, 0.7, 1.46, 1.26, M.black, 0, 0, 0);
    seq.add(0, bobbin, [0, 1.8, 0]);
    seq.during(0, 4, cyl(unit, 0.09, 3.4, M.steel, 0, 0, 0, 12));

    var primary = h.coil(unit, 1.15, 1.6, 1.3, 17, 0.038, M.copper, 0, 0, 0).userData.tube;
    seq.wind(1, primary);

    var insul = group(unit);
    var sleeve = h.mesh(new T.CylinderGeometry(0.7, 0.7, 1.18, 4, 1, true), mat(0xf2b705, 0.1, 0.45, { side: T.DoubleSide, transparent: true, opacity: 0.7 }), 0, 0, 0, insul);
    sleeve.rotation.y = Math.PI / 4;
    sleeve.scale.set(1.4, 1, 1.82);
    seq.add(2, insul, [0, 2.2, 0], 0, 0.8);

    var secondary = h.coil(unit, 1.62, 2.0, 1.1, 12, 0.05, M.brass, 0, 0, 0).userData.tube;
    seq.wind(3, secondary);

    /* E + I laminations, inserted alternately from below and above */
    var n = 14, depth = 1.2, step = depth / n;
    for (var i = 0; i < n; i++) {
      var z = -depth / 2 + step * (i + 0.5), dir = i % 2 ? 1 : -1, m = i % 2 ? M.steel : M.steelDark;
      var e = group(unit, 0, 0, z), bar = group(unit, 0, 0, z);
      box(e, 2.8, 0.42, step * 0.86, m, 0, 0.99 * dir, 0);
      [-1.19, 0, 1.19].forEach(function (x) { box(e, x ? 0.42 : 0.62, 1.56, step * 0.86, m, x, 0, 0); });
      box(bar, 2.8, 0.42, step * 0.86, m, 0, -0.99 * dir, 0);
      seq.add(4, e, [0, 3.2 * dir, 0], (i / n) * 0.65, 0.22);
      seq.add(4, bar, [0, -1.8 * dir, 0], (i / n) * 0.65 + 0.08, 0.22);
    }

    var frame = group(unit);
    [-0.68, 0.68].forEach(function (z) {
      box(frame, 3.0, 0.16, 0.1, M.black, 0, 1.16, z);
      box(frame, 3.0, 0.16, 0.1, M.black, 0, -1.16, z);
    });
    box(frame, 0.5, 0.1, 1.9, M.black, -1.3, -1.28, 0);
    box(frame, 0.5, 0.1, 1.9, M.black, 1.3, -1.28, 0);
    seq.add(5, frame, [0, 0, 2.5]);
    var term = group(unit);
    box(term, 1.6, 0.14, 0.34, M.black, 0, 1.34, 0.45);
    [-0.6, -0.2, 0.2, 0.6].forEach(function (x) { h.terminal(term, x, 1.45, 0.45); });
    seq.add(5, term, [0, 1.6, 0], 0.25);

    var wires = [{ mesh: primary, s: 1 }, { mesh: secondary, s: 3 }];
    spool(root, seq, 2.5, 0.5, 0, wires);
    oven(root, seq, 6, 4.3, 3.3, 2.6, -1.4, "DRYING OVEN");
    var tk = tank(root, seq, 7, { l: 3.4, d: 2.2, hh: 3.1, floor: -1.4, hv: 3, lv: 4 });
    testRig(root, seq, 8, [3.2, -0.9, 1.3], tk.lv[0], tk.lv[3], true);
    laser(root, seq, 9, tk.plate[0], tk.plate[1], tk.plate[2], 1.5);

    return info(seq, {
      fit: [6.4, 4.6], floor: -1.45,
      labels: tk.labels([
        { text: "Bobbin", at: [-0.9, 0.73, 0.95], side: -1, show: function () { return bobbin.visible && !frame.visible && primary.visible === false; } },
        { text: "Primary winding", at: [-0.6, 0, 0.8], side: -1, show: function () { return primary.visible && !insul.visible; } },
        { text: "Insulation", at: [-0.8, 0.3, 0.9], side: -1, show: function () { return insul.visible && !secondary.visible; } },
        { text: "Secondary winding", at: [0.8, 0, 1.0], side: 1, show: function () { return secondary.visible && !frame.visible; } },
        { text: "Terminals", at: [0.6, 1.5, 0.45], side: 1, show: function () { return term.visible; } }
      ])
    });
  });

  /* ---------- current transformer ----------
     0 core · 1 tape · 2 winding · 3 terminals · 4 oven drying · 5 tank · 6 test · 7 marking */
  RJ.register("make-ct", function (root) {
    var seq = Sequence();
    var core = group(root);
    for (var i = 0; i < 7; i++) {
      var ring = h.torus(core, 0.8 + i * 0.05, 0.026, i % 2 ? M.steel : M.steelDark, 0, 0, 0);
      ring.scale.z = 9;
      seq.add(0, ring, [0, 0, 2.4], i * 0.1, 0.25);
    }
    var wrap = h.toroidWinding(root, 0.95, 0.3, 46, 0.055, tape, 0, Math.PI * 2);
    seq.wind(1, wrap);
    var winding = h.toroidWinding(root, 0.95, 0.4, 36, 0.028, M.copper, 0.45, Math.PI * 2 - 0.45);
    seq.wind(2, winding);
    /* toroidal winding machine shuttle ring passing through the core */
    var carrier = group(root);
    var shuttle = group(carrier, 0.95, 0, 0);
    var sr = h.torus(shuttle, 0.62, 0.05, M.steel, 0, 0, 0);
    sr.rotation.x = Math.PI / 2;
    var bead = group(shuttle);
    box(bead, 0.18, 0.18, 0.18, M.red, 0.62, 0, 0);
    seq.run(function (p, t) {
      var k = (p - 2) / 0.85;
      carrier.visible = p >= 1.8 && p < 3;
      carrier.rotation.z = 0.45 + clamp(k) * (Math.PI * 2 - 0.9);
      bead.rotation.y = t * 9;
    });
    var base = group(root);
    box(base, 1.5, 0.22, 1.0, M.black, 0, -1.45, 0);
    h.terminal(base, -0.35, -1.27, 0.32);
    h.terminal(base, 0.35, -1.27, 0.32);
    h.tube(base, [[-0.45, -1.0, 0.25], [-0.55, -1.2, 0.45], [-0.35, -1.3, 0.35]], 0.03, M.copper);
    h.tube(base, [[0.45, -1.0, 0.25], [0.55, -1.2, 0.45], [0.35, -1.3, 0.35]], 0.03, M.copper);
    seq.add(3, base, [0, -1.4, 0]);
    var bar = group(root);
    box(bar, 0.45, 0.18, 2.6, M.brass, 0, 0, 0);
    seq.add(6, bar, [0, 0, 3]);

    oven(root, seq, 4, 3.8, 3.3, 2.4, -1.56, "DRYING OVEN");
    var tk = tank(root, seq, 5, { l: 3.2, d: 1.5, hh: 3.05, floor: -1.56, hv: 2, lv: 2 });
    /* inside the tank the primary comes out through the bushings */
    seq.run(function () { if (tk.g.visible) bar.visible = false; });
    testRig(root, seq, 6, [3.0, -1.0, 1.0], tk.lv[0], tk.lv[1], true);
    laser(root, seq, 7, tk.plate[0], tk.plate[1], tk.plate[2], 1.4);

    return info(seq, {
      fit: [5.8, 4.2], floor: -1.6,
      labels: tk.labels([
        { text: "Strip-wound core", at: [-1.1, 0.2, 0.25], side: -1, show: function () { return !wrap.visible; } },
        { text: "Insulating tape", at: [-0.9, 0.6, 0.35], side: -1, show: function () { return wrap.visible && !winding.visible; } },
        { text: "Secondary winding", at: [-1.2, 0.4, 0.3], side: -1, show: function () { return winding.visible; } },
        { text: "Winding shuttle", obj: shuttle, at: [0, 0, 0.62], side: 1, show: function () { return carrier.visible; } },
        { text: "Primary bus bar", at: [0, 0.1, 1.25], side: 1, show: function () { return bar.visible; } }
      ])
    });
  });

  /* ---------- potential transformer ----------
     0 primary · 1 secondary · 2 core · 3 resin body · 4 bushings · 5 curing · 6 H.V. test · 7 marking */
  RJ.register("make-pt", function (root) {
    var seq = Sequence(), unit = group(root);
    var bob = group(unit);
    box(bob, 1.2, 0.07, 1.2, M.black, 0, 0.55, 0);
    box(bob, 1.2, 0.07, 1.2, M.black, 0, -0.55, 0);
    seq.add(0, bob, [0, 1.4, 0]);
    var primary = h.coil(unit, 0.8, 0.95, 1.0, 26, 0.018, M.copper, 0, 0, 0).userData.tube;
    seq.wind(0, primary);
    var secondary = h.coil(unit, 1.05, 1.2, 0.9, 12, 0.035, M.brass, 0, 0, 0).userData.tube;
    seq.wind(1, secondary);
    var core = group(unit);
    for (var i = 0; i < 8; i++) {
      var lam = group(core, 0, 0, -0.35 + i * 0.1), m = i % 2 ? M.steel : M.steelDark;
      [0.78, -0.78].forEach(function (y) { box(lam, 1.9, 0.28, 0.085, m, 0, y, 0); });
      [-0.81, 0.81].forEach(function (x) { box(lam, 0.28, 1.28, 0.085, m, x, 0, 0); });
      seq.add(2, lam, [0, 0, i < 4 ? -2.5 : 2.5], (i % 4) * 0.12, 0.35);
    }
    var resin = mat(0xc8202f, 0.2, 0.35, { transparent: true, opacity: 1 });
    var body = group(root);
    box(body, 2.1, 2.0, 1.55, resin, 0, 0, 0);
    seq.add(3, body, [0, 0, 0]);
    seq.run(function (p) {
      resin.opacity = 0.15 + ease((p - 3) / 0.85) * 0.85;
      resin.depthWrite = resin.opacity > 0.98;
      body.scale.y = Math.max(0.01, ease((p - 3) / 0.7));
      body.position.y = -1 + body.scale.y;
    });
    var plate = group(root);
    box(plate, 2.4, 0.18, 1.8, M.steelDark, 0, -1.1, 0);
    seq.add(4, plate, [0, -1.2, 0]);
    [-0.55, 0.55].forEach(function (x, j) {
      var b = group(root, x, 0, 0);
      for (var i = 0; i < 4; i++) cyl(b, 0.27 - i * 0.03, 0.09, M.ceramic, 0, 1.12 + i * 0.17, 0);
      cyl(b, 0.07, 0.95, M.steel, 0, 1.45, 0, 12);
      h.terminal(b, 0, 1.92, 0);
      seq.add(4, b, [0, 1.6, 0], j * 0.2);
    });
    var wires = [{ mesh: primary, s: 0 }, { mesh: secondary, s: 1 }];
    spool(root, seq, 2.2, 0.5, 0, wires);
    oven(root, seq, 5, 3.6, 3.7, 2.4, -1.2);
    testRig(root, seq, 6, [2.45, -0.6, 0.5], [-0.55, 2.05, 0], [0.55, 2.05, 0]);
    laser(root, seq, 7, 0, 0, 0.8, 1.3);

    return info(seq, {
      fit: [5.8, 4.4], floor: -1.22, lift: -0.3,
      labels: [
        { text: "Fine primary winding", at: [-0.4, 0.2, 0.5], side: -1, show: function () { return primary.visible && !body.visible; } },
        { text: "Secondary winding", at: [0.5, -0.1, 0.62], side: 1, show: function () { return secondary.visible && !body.visible; } },
        { text: "Resin body", at: [-1.05, 0.2, 0.78], side: -1, show: function () { return body.visible; } },
        { text: "H.V. bushings", at: [0.55, 1.5, 0.2], side: 1, show: function () { return plate.visible; } }
      ]
    });
  });

  /* ---------- choke ----------
     0 core · 1 tape · 2 winding A · 3 winding B · 4 base · 5 oven drying · 6 tank · 7 test · 8 marking */
  RJ.register("make-choke", function (root) {
    var seq = Sequence(), unit = group(root, 0, 0.1, 0);
    var core = group(unit);
    h.torus(core, 1.15, 0.36, M.steelDark, 0, 0, 0);
    seq.add(0, core, [0, 2, 0]);
    var wrap = h.toroidWinding(unit, 1.15, 0.38, 52, 0.06, tape, 0, Math.PI * 2);
    seq.wind(1, wrap);
    var a = h.toroidWinding(unit, 1.15, 0.47, 24, 0.062, M.copper, 0.3, Math.PI - 0.3);
    var b = h.toroidWinding(unit, 1.15, 0.47, 24, 0.062, M.copper, Math.PI + 0.3, Math.PI * 2 - 0.3);
    seq.wind(2, a);
    seq.wind(3, b);
    var base = group(root);
    box(base, 2.9, 0.2, 1.4, M.black, 0, -1.62, 0);
    h.terminal(base, -1.2, -1.45, 0.3);
    h.terminal(base, 1.2, -1.45, 0.3);
    h.tube(base, [[1.45, 0.45, 0], [1.95, 0, 0.3], [1.8, -1.3, 0.4], [1.2, -1.4, 0.3]], 0.062, M.copper);
    h.tube(base, [[-1.45, 0.45, 0], [-1.95, 0, 0.3], [-1.8, -1.3, 0.4], [-1.2, -1.4, 0.3]], 0.062, M.copper);
    seq.add(4, base, [0, -1.6, 0]);

    var wires = [
      { mesh: a, s: 2, offset: new T.Vector3(0, 0.1, 0) },
      { mesh: b, s: 3, offset: new T.Vector3(0, 0.1, 0) }
    ];
    spool(root, seq, 2.7, 0.7, 0, wires);
    oven(root, seq, 5, 4.8, 3.7, 2.4, -1.75, "DRYING OVEN");
    var tk = tank(root, seq, 6, { l: 4.4, d: 1.8, hh: 3.65, floor: -1.75, hv: 2, lv: 0 });
    testRig(root, seq, 7, [3.6, -1.15, 1.2], tk.hv[0], tk.hv[1], true);
    laser(root, seq, 8, tk.plate[0], tk.plate[1], tk.plate[2], 1.7);

    return info(seq, {
      fit: [6.6, 4.4], floor: -1.76,
      labels: tk.labels([
        { text: "Ring core", at: [-1.2, 0.2, 0.36], side: -1, show: function () { return !wrap.visible; } },
        { text: "Core insulation", at: [-1.2, 0.4, 0.4], side: -1, show: function () { return wrap.visible && !a.visible; } },
        { text: "Winding turns", at: [-0.8, 1.35, 0.4], side: -1, show: function () { return a.visible; } },
        { text: "Terminals", at: [1.2, -1.35, 0.3], side: 1, show: function () { return base.visible; } }
      ])
    });
  });

  /* ---------- servo stabilizer ----------
     0 chassis · 1 variac · 2 servo · 3 transformer · 4 control card · 5 front panel
     6 wiring · 7 cover · 8 test · 9 marking */
  RJ.register("make-stabilizer", function (root) {
    var seq = Sequence();
    var chassis = group(root);
    box(chassis, 3.2, 0.16, 1.9, M.cream, 0, -1.55, 0);
    box(chassis, 3.2, 3.0, 0.1, M.cream, 0, -0.05, -0.95);
    [[-1.55, 0.9], [1.55, 0.9]].forEach(function (a) { box(chassis, 0.1, 3.0, 0.1, M.steelDark, a[0], -0.05, a[1]); });
    box(chassis, 3.1, 0.08, 1.2, M.steelDark, 0, 0.05, -0.35);
    seq.add(0, chassis, [0, -2, 0]);

    var variac = group(root, -0.7, 0.45, -0.25);
    h.torus(variac, 0.55, 0.2, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    var vw = group(variac);
    vw.rotation.x = Math.PI / 2;
    var vwire = h.toroidWinding(vw, 0.55, 0.23, 40, 0.022, M.copper, 0.2, Math.PI * 2 - 0.2);
    seq.add(1, variac, [-2.2, 0.8, 0.6], 0, 0.4);
    seq.wind(1, vwire);

    var servo = group(root, -0.7, 0.45, -0.25);
    cyl(servo, 0.2, 0.45, M.steel, 0, 0.6, 0);
    var arm = group(servo, 0, 0.34, 0);
    box(arm, 0.72, 0.08, 0.14, M.brass, 0.3, 0, 0);
    box(arm, 0.14, 0.14, 0.18, M.black, 0.62, -0.04, 0);
    seq.add(2, servo, [0, 2, 0]);

    var tr = group(root, 0.7, -0.95, -0.3);
    var u = h.transformerUnit(tr);
    u.group.scale.setScalar(0.4);
    seq.add(3, tr, [2.6, 0, 0.6]);

    var card = group(root, 0.75, 0.6, -0.8);
    box(card, 1.2, 0.9, 0.06, pcb, 0, 0, 0);
    [[-0.3, 0.2], [0.1, 0.2], [-0.3, -0.2]].forEach(function (a) { box(card, 0.22, 0.22, 0.12, M.black, a[0], a[1], 0.08); });
    [0.35, 0.45].forEach(function (x, i) { cyl(card, 0.07, 0.24, i ? M.blue : M.yellow, x, -0.18, 0.16, 12).rotation.x = Math.PI / 2; });
    var led = h.sphere(card, 0.05, M.lampOff, 0.42, 0.26, 0.08);
    seq.add(4, card, [0, 0, 2.6]);

    var front = group(root, 0, 0, 0.98);
    box(front, 3.05, 1.3, 0.08, M.white, 0, 0.78, 0);
    var needles = [h.dial(front, -0.75, 0.82, 0.08, 0.42), h.dial(front, 0.75, 0.82, 0.08, 0.42)];
    h.textPlate(front, "INPUT", 0.6, 0.18, -0.75, 0.28, 0.05);
    h.textPlate(front, "OUTPUT", 0.6, 0.18, 0.75, 0.28, 0.05);
    var lamp = h.sphere(front, 0.09, M.lampOff, 0, 0.8, 0.08);
    seq.add(5, front, [0, 2.4, 1]);

    var wiring = group(root);
    [
      [[-0.15, 0.45, -0.2], [0.2, 0.9, 0], [0.4, 0.7, -0.7], M.red],
      [[-1.2, 0.4, -0.2], [-1.4, -0.8, 0.3], [0.2, -1.2, -0.2], M.yellow],
      [[0.75, 0.15, -0.75], [1.4, -0.3, -0.2], [1.1, -0.7, -0.2], M.blue],
      [[0.3, -0.5, -0.1], [0, 0.0, 0.6], [-0.75, 0.3, 0.9], M.black]
    ].forEach(function (w) { seq.wind(6, h.tube(wiring, [w[0], w[1], w[2]], 0.035, w[3]), 0.8); });

    var cover = group(root);
    box(cover, 3.25, 1.6, 0.08, M.white, 0, -0.68, 0.98);
    for (var i = 0; i < 6; i++) box(cover, 1.9, 0.06, 0.05, M.black, 0, -0.4 - i * 0.14, 1.04);
    box(cover, 0.08, 3.0, 1.95, M.cream, -1.62, -0.05, 0);
    box(cover, 0.08, 3.0, 1.95, M.cream, 1.62, -0.05, 0);
    box(cover, 3.35, 0.14, 2.05, M.red, 0, 1.52, 0);
    seq.add(7, cover, [0, 2.6, 0], 0, 0.75);

    testRig(root, seq, 8, [2.75, -0.95, 1.1], [1.62, 0.2, 0.8], [1.62, -0.5, 0.8]);
    laser(root, seq, 9, 0, -1.25, 1.07, 1.0);
    seq.run(function (p, t) {
      var testing = p > 8.3;
      arm.rotation.y = p > 2.5 ? Math.sin(t * 1.4) * 1.6 : 0;
      led.material = p > 6.6 ? M.lamp : M.lampOff;
      lamp.material = testing ? M.lamp : M.lampOff;
      needles[0].rotation.z = testing && p < 9 ? Math.sin(t * 2.4) * 0.6 : 0.5;
      needles[1].rotation.z = testing ? 0 : 0.5;
    });

    return info(seq, {
      fit: [6.4, 4.4], floor: -1.65, yaw: -0.4,
      labels: [
        { text: "Sheet metal chassis", at: [-1.55, -1.5, 0.9], side: -1, show: function () { return !cover.visible; } },
        { text: "Variac", at: [-1.4, 0.45, 0], side: -1, show: function () { return variac.visible && !cover.visible; } },
        { text: "Servo motor", at: [-0.7, 1.25, -0.25], side: -1, show: function () { return servo.visible && !cover.visible; } },
        { text: "Buck-boost transformer", at: [1.25, -0.9, 0], side: 1, show: function () { return tr.visible && !cover.visible; } },
        { text: "Control card", at: [1.3, 0.9, -0.75], side: 1, show: function () { return card.visible && !front.visible; } },
        { text: "Meter panel", at: [1.2, 1.1, 1.05], side: 1, show: function () { return front.visible; } }
      ]
    });
  });

  /* ---------- H.V. tester ----------
     0 cabinet · 1 H.V. transformer · 2 dimmer · 3 front panel · 4 wiring · 5 probes · 6 test · 7 marking */
  RJ.register("make-tester", function (root) {
    var seq = Sequence();
    var cab = group(root);
    box(cab, 3.2, 0.16, 1.8, M.blue, 0, -1.3, 0);
    box(cab, 3.2, 2.2, 0.1, M.blue, 0, -0.2, -0.9);
    box(cab, 0.1, 2.2, 1.8, M.blue, -1.55, -0.2, 0);
    seq.add(0, cab, [0, -2, 0]);

    var hv = group(root, -0.65, -0.62, -0.15);
    var u = h.transformerUnit(hv);
    u.group.scale.setScalar(0.46);
    seq.add(1, hv, [-2.8, 0.6, 0.4]);

    var dim = group(root, 0.75, -0.75, -0.2);
    h.torus(dim, 0.45, 0.19, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    var dw = group(dim);
    dw.rotation.x = Math.PI / 2;
    seq.wind(2, h.toroidWinding(dw, 0.45, 0.22, 36, 0.02, M.copper, 0.2, Math.PI * 2 - 0.2));
    cyl(dim, 0.07, 0.6, M.steel, 0, 0.3, 0, 10);
    seq.add(2, dim, [2.6, 0.4, 0.3], 0, 0.4);

    var front = group(root, 0, 0, 0.92);
    box(front, 3.2, 2.2, 0.08, M.white, 0, -0.2, 0);
    var needle = h.dial(front, -0.75, 0.15, 0.09, 0.48);
    var knob = group(front, 0.55, 0.2, 0.14);
    cyl(knob, 0.24, 0.2, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    box(knob, 0.05, 0.22, 0.03, M.white, 0, 0.09, 0.11);
    var red = h.sphere(front, 0.09, M.lampOff, 0.45, -0.4, 0.07), green = h.sphere(front, 0.09, M.lampOff, 0.85, -0.4, 0.07);
    h.textPlate(front, "H.V. TESTER", 1.6, 0.26, 0, 0.68, 0.05);
    h.terminal(front, -0.8, -0.95, 0.12, M.red);
    h.terminal(front, -0.1, -0.95, 0.12, M.black);
    seq.add(3, front, [0, 0, 3.2]);

    var wiring = group(root);
    [
      [[-0.6, -0.05, -0.1], [0, 0.3, 0.3], [0.55, 0.2, 0.85], M.red],
      [[0.75, -0.4, -0.2], [0, -0.2, 0.1], [-0.55, 0, -0.1], M.yellow],
      [[-1.1, -0.7, 0.1], [-1.3, -1.1, 0.6], [-0.8, -0.95, 0.85], M.black]
    ].forEach(function (w) { seq.wind(4, h.tube(wiring, [w[0], w[1], w[2]], 0.035, w[3]), 0.8); });
    var lid = group(root);
    box(lid, 3.3, 0.12, 1.95, M.blue, 0, 0.95, 0);
    box(lid, 0.1, 2.2, 1.8, M.blue, 1.55, -0.2, 0);
    seq.add(5, lid, [0, 2, 0]);
    var probes = group(root);
    [[-0.8, M.red, -2.2], [-0.1, M.black, 2.2]].forEach(function (a) {
      h.tube(probes, [[a[0], -0.95, 1.1], [a[0] * 1.6, -1.35, 1.7], [a[2], -1.0, 1.3], [a[2], -0.35, 1.1]], 0.04, a[1]);
      cyl(probes, 0.09, 0.45, a[1], a[2], -0.15, 1.1, 14);
      cyl(probes, 0.025, 0.3, M.steel, a[2], 0.2, 1.1, 8);
    });
    seq.add(5, probes, [0, 0, 2.5], 0.3);

    var sample = seq.during(6, 7, group(root, 2.55, -0.85, 0));
    var su = h.transformerUnit(sample);
    su.group.scale.setScalar(0.34);
    h.textPlate(sample, "SAMPLE", 0.7, 0.2, 0, 0.75, 0.2);
    laser(root, seq, 7, 0.55, -0.95, 0.98, 1.1);
    seq.run(function (p, t) {
      var testing = p >= 6 && p < 7, f = p - 6;
      red.material = testing && f < 0.55 ? M.lampRed : M.lampOff;
      green.material = p >= 6.55 ? M.lamp : M.lampOff;
      needle.rotation.z = p >= 6 ? 0.8 - ease(f / 0.5) * 1.5 : 0.8;
      knob.rotation.z = p >= 6 ? -ease(f / 0.5) * 2.4 : Math.sin(t) * 0.1;
    });

    return info(seq, {
      fit: [6.6, 4], floor: -1.45, yaw: -0.3,
      labels: [
        { text: "H.V. transformer", at: [-1.2, -0.4, 0.1], side: -1, show: function () { return hv.visible && !front.visible; } },
        { text: "Dimmer (voltage control)", at: [1.3, -0.75, 0], side: 1, show: function () { return dim.visible && !front.visible; } },
        { text: "kV meter", at: [-1.1, 0.35, 1.05], side: -1, show: function () { return front.visible; } },
        { text: "Voltage knob", at: [0.55, 0.4, 1.1], side: 1, show: function () { return front.visible; } },
        { text: "Test probes", at: [2.2, 0.2, 1.1], side: 1, show: function () { return probes.visible; } }
      ]
    });
  });
})();
