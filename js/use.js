/* "How it's used": small working circuits with flowing current.
   Controls in the page call info.set(key, value); live values go to [data-out]. */
(function () {
  "use strict";
  if (!window.THREE) return;
  var RJ = window.RJ, T = RJ.T, M = RJ.M, h = RJ.h;
  var box = h.box, cyl = h.cyl, group = h.group, mat = h.mat;

  var HOT = 0xff6a5a, SAFE = 0x5be49b, SIGNAL = 0xffc94a;
  var V = function (a) { return new T.Vector3(a[0], a[1], a[2]); };
  var concrete = mat(0x8b8798, 0.1, 0.85);
  var cable = mat(0x35304a, 0.3, 0.6);
  var pcb = mat(0x12653a, 0.2, 0.5);

  function platform(root, w, d) {
    box(root, w, 0.2, d, M.floor, 0, -1.7, 0);
    box(root, w + 0.06, 0.05, d + 0.06, mat(0x4a3a78, 0.3, 0.6), 0, -1.82, 0);
  }

  /* a wire along straight segments with glowing charges moving on it */
  function flow(root, points, color, count) {
    var pts = points.map(V), path = new T.CurvePath();
    for (var i = 1; i < pts.length; i++) {
      path.add(new T.LineCurve3(pts[i - 1], pts[i]));
      var seg = h.rod(root, 0.035, cable);
      h.stretch(seg, pts[i - 1], pts[i]);
      h.sphere(root, 0.05, cable, pts[i].x, pts[i].y, pts[i].z);
    }
    var m = new T.MeshBasicMaterial({ color: color });
    var n = count || Math.max(3, Math.round(path.getLength() * 2));
    var dots = [], phase = 0;
    for (var k = 0; k < n; k++) dots.push(h.sphere(root, 0.075, m, 0, 0, 0));
    var f = {
      color: function (c) { m.color.set(c); },
      run: function (dt, speed) {
        var len = path.getLength();
        phase = (phase + dt * speed / len) % 1;
        dots.forEach(function (d, i) {
          d.visible = speed > 0;
          d.position.copy(path.getPointAt((i / n + phase) % 1));
        });
      }
    };
    f.run(0, 1);
    return f;
  }

  /* utility pole that brings the mains supply */
  function pole(root, x, z) {
    var g = group(root, x, -1.6, z);
    cyl(g, 0.11, 3.4, concrete, 0, 1.7, 0, 12);
    box(g, 1.0, 0.1, 0.12, M.steelDark, 0, 3.2, 0);
    [-0.4, 0.4].forEach(function (px) { cyl(g, 0.07, 0.2, M.ceramic, px, 3.33, 0, 10); });
    return g;
  }

  function motor(root, x, z) {
    var g = group(root, x, -1.05, z);
    var body = cyl(g, 0.5, 1.1, M.blue, 0, 0, 0);
    body.rotation.z = Math.PI / 2;
    for (var i = 0; i < 6; i++) h.torus(g, 0.52, 0.025, M.blue, -0.4 + i * 0.16, 0, 0).rotation.y = Math.PI / 2;
    box(g, 1.0, 0.12, 0.9, M.black, 0, -0.52, 0);
    cyl(g, 0.09, 0.5, M.steel, 0.75, 0, 0, 12).rotation.z = Math.PI / 2;
    var fan = group(g, 1.02, 0, 0);
    cyl(fan, 0.16, 0.12, M.black, 0, 0, 0).rotation.z = Math.PI / 2;
    for (var b = 0; b < 5; b++) {
      var blade = group(fan);
      blade.rotation.x = b * Math.PI * 2 / 5;
      box(blade, 0.04, 0.46, 0.18, M.brass, 0, 0.33, 0).rotation.y = 0.4;
    }
    return { group: g, spin: function (dt, speed) { fan.rotation.x += dt * speed; } };
  }

  function lampPost(root, x, z) {
    var g = group(root, x, -1.6, z);
    cyl(g, 0.3, 0.12, M.black, 0, 0.06, 0);
    cyl(g, 0.05, 0.8, M.steel, 0, 0.5, 0, 10);
    var bulbMat = mat(0x55506a, 0, 0.3, { emissive: 0x000000 });
    h.sphere(g, 0.27, bulbMat, 0, 1.1, 0);
    var light = new T.PointLight(0xffd37a, 0, 4);
    light.position.set(0, 1.2, 0.3);
    g.add(light);
    return function (level) {
      bulbMat.emissive.setRGB(level, level * 0.62, level * 0.15);
      light.intensity = level * 1.4;
    };
  }

  function sceneInfo(extra) {
    var o = { still: true, sway: 0.12, pitch: 0.42, fit: [10.4, 5.2], floor: -1.82, noShadow: true, depth: 1.8 };
    for (var k in extra) o[k] = extra[k];
    return o;
  }

  /* ---------- transformer in a control panel ---------- */
  RJ.register("use-transformer", function (root, ctx) {
    var on = true;
    platform(root, 10.4, 4.2);
    pole(root, -4.6, -0.6);
    /* open control panel cabinet */
    var panel = group(root, -1.2, -0.1, -0.3);
    box(panel, 2.5, 3.0, 0.12, M.cream, 0, 0, -0.55);
    box(panel, 0.1, 3.0, 1.1, M.cream, -1.25, 0, 0);
    box(panel, 0.1, 3.0, 1.1, M.cream, 1.25, 0, 0);
    box(panel, 2.6, 0.1, 1.1, M.cream, 0, 1.5, 0);
    box(panel, 2.6, 0.1, 1.1, M.cream, 0, -1.5, 0);
    box(panel, 2.3, 0.1, 0.9, M.steelDark, 0, -0.65, -0.05);
    var tr = h.transformerUnit(panel);
    tr.group.scale.setScalar(0.5);
    tr.group.position.set(0, -0.0, 0);
    [-0.7, -0.35, 0, 0.35, 0.7].forEach(function (x, i) { box(panel, 0.24, 0.42, 0.2, i % 2 ? M.black : M.white, x, 0.95, -0.4); });
    var led = h.sphere(panel, 0.09, M.lamp, 0.95, 1.2, 0.5);

    var mot = motor(root, 2.7, -0.8);
    var lamp = lampPost(root, 3.9, 0.9);
    var card = group(root, 1.7, -1.55, 1.2);
    box(card, 1.3, 0.08, 0.9, pcb, 0, 0, 0);
    [[-0.35, -0.2], [0.05, 0.1], [0.35, -0.15]].forEach(function (a) { box(card, 0.25, 0.14, 0.2, M.black, a[0], 0.1, a[1]); });
    var cardLed = h.sphere(card, 0.07, M.lamp, -0.3, 0.1, 0.25);

    var inA = flow(root, [[-4.2, 1.73, -0.6], [-3.2, 1.73, -0.6], [-3.2, -0.1, -0.3], [-1.75, -0.1, -0.3]], HOT);
    var out = [
      flow(root, [[-0.65, 0.2, -0.3], [0.6, 0.2, -0.3], [0.6, -0.55, -0.8], [2.15, -0.9, -0.8]], SAFE),
      flow(root, [[-0.65, -0.2, -0.3], [0.5, -0.2, 0.4], [0.5, -1.55, 0.9], [1.05, -1.55, 1.2]], SAFE),
      flow(root, [[-0.65, -0.45, -0.3], [0.2, -0.45, 0.6], [0.2, -1.55, 1.8], [3.9, -1.55, 1.8], [3.9, -1.5, 0.9]], SAFE)
    ];

    return sceneInfo({
      labels: [
        { text: "① Mains 230 V", at: [-4.2, 1.73, -0.6], side: -1 },
        { text: "② Transformer in panel", at: [-1.2, -0.1, 0.2], side: -1 },
        { text: "③ Motor / machine", at: [2.7, -0.6, -0.4], side: 1 },
        { text: "③ Indicator lamp", at: [3.9, -0.5, 0.9], side: 1 },
        { text: "③ Control electronics", at: [1.7, -1.4, 1.2], side: 1 }
      ],
      set: function (key, value) { if (key === "power") on = value === "on"; },
      tick: function (t, dt) {
        inA.run(dt, on ? 1.7 : 0);
        out.forEach(function (f) { f.run(dt, on ? 1.4 : 0); });
        mot.spin(dt, on ? 9 : 0);
        lamp(on ? 1 : 0);
        led.material = cardLed.material = on ? M.lamp : M.lampOff;
        ctx.out("vin", on ? "230 V" : "0 V");
        ctx.out("vout", on ? "24 V" : "0 V");
        ctx.out("state", on ? "Running" : "Stopped");
      }
    });
  });

  /* ---------- CT and PT measuring a feeder, with a trip relay ---------- */
  RJ.register("use-instrument", function (root, ctx) {
    var load = 70, tripped = false, over = 0;
    platform(root, 10.4, 4.2);
    /* source switchgear */
    var src = group(root, -4.3, -0.5, -0.7);
    box(src, 1.0, 2.2, 1.2, M.cream, 0, 0, 0);
    h.textPlate(src, "SUPPLY", 0.8, 0.26, 0, 0.7, 0.61);
    /* breaker */
    var br = group(root, -2.8, 0.2, -0.7);
    box(br, 0.8, 1.4, 0.7, M.black, 0, -0.1, 0);
    var lever = group(br, 0, 0.35, 0.4);
    box(lever, 0.16, 0.5, 0.14, M.red, 0, 0.22, 0);
    /* feeder: three bus bars on insulators */
    var bars = [-1.1, -0.7, -0.3].map(function (z, i) {
      var y = 0.55 - i * 0.28;
      return flow(root, [[-3.8, y, z], [2.9, y, z]], [HOT, SIGNAL, 0x6aa8ff][i], 11);
    });
    [-1.6, 1.9].forEach(function (x) {
      box(root, 0.18, 2.3, 0.18, M.steelDark, x, -0.55, -0.7);
      [-1.1, -0.7, -0.3].forEach(function (z, i) { cyl(root, 0.1, 0.18, M.ceramic, x, 0.42 - i * 0.28, z, 10); });
    });
    var mot = motor(root, 3.7, -0.7);
    box(root, 0.1, 0.9, 1.0, M.steelDark, 2.9, 0.2, -0.7);
    /* CT around the front bar */
    var ct = group(root, -0.5, -0.01, -0.3);
    var ring = group(ct);
    ring.rotation.y = Math.PI / 2;
    h.torus(ring, 0.27, 0.11, M.black, 0, 0, 0);
    h.toroidWinding(ring, 0.27, 0.13, 30, 0.012, M.copper, 0.3, Math.PI * 2 - 0.3);
    /* PT under the bars */
    var pt = group(root, 1.0, -0.95, -0.7);
    box(pt, 0.7, 0.8, 0.7, M.red, 0, 0, 0);
    [-0.18, 0.18].forEach(function (x) { cyl(pt, 0.1, 0.3, M.ceramic, x, 0.52, 0, 10); });
    h.textPlate(pt, "PT", 0.45, 0.3, 0, 0, 0.36);
    var tapA = flow(root, [[0.82, 0.55, -1.1], [0.82, -0.3, -0.7]], HOT, 3);
    var tapB = flow(root, [[1.18, 0.27, -0.7], [1.18, -0.3, -0.7]], SIGNAL, 2);
    /* meter and relay desk */
    var desk = group(root, 0.2, -0.95, 1.35);
    box(desk, 3.4, 1.2, 0.35, M.blue, 0, 0, 0);
    var amps = h.dial(desk, -1.05, 0.05, 0.22, 0.42);
    var volts = h.dial(desk, 0.05, 0.05, 0.22, 0.42);
    h.textPlate(desk, "AMMETER", 0.7, 0.18, -1.05, -0.46, 0.19);
    h.textPlate(desk, "VOLTMETER", 0.8, 0.18, 0.05, -0.46, 0.19);
    h.textPlate(desk, "RELAY", 0.6, 0.18, 1.15, -0.46, 0.19);
    var good = h.sphere(desk, 0.13, M.lamp, 0.95, 0.12, 0.2), bad = h.sphere(desk, 0.13, M.lampOff, 1.35, 0.12, 0.2);
    var sigI = flow(root, [[-0.5, -0.3, -0.3], [-0.5, -1.5, 0.3], [-0.85, -1.5, 1.2]], SAFE);
    var sigV = flow(root, [[1.0, -1.45, -0.35], [1.0, -1.55, 0.5], [0.25, -1.55, 1.2]], SAFE);
    var trip = flow(root, [[1.4, -0.4, 1.35], [1.4, -0.2, 1.9], [-2.8, -0.2, 1.9], [-2.8, -0.4, -0.3]], SIGNAL);

    return sceneInfo({
      labels: [
        { text: "① Circuit breaker", at: [-2.8, 0.9, -0.4], side: -1 },
        { text: "② CT on the line", at: [-0.5, 0.27, -0.3], side: -1 },
        { text: "③ PT across lines", at: [1.0, -0.9, -0.3], side: 1 },
        { text: "④ Meters & relay", at: [1.4, -0.7, 1.55], side: 1 },
        { text: "Load", at: [3.7, -0.6, -0.4], side: 1 }
      ],
      set: function (key, value) {
        if (key === "load") load = +value;
        if (key === "reset") { tripped = false; over = 0; if (load > 100) load = 70; }
      },
      tick: function (t, dt) {
        over = !tripped && load > 100 ? over + dt : 0;
        if (over > 1.1) tripped = true;
        var i = tripped ? 0 : load;
        var speed = i / 40;
        bars.forEach(function (b) { b.run(dt, speed); });
        tapA.run(dt, tripped ? 0 : 0.6);
        tapB.run(dt, tripped ? 0 : 0.6);
        sigI.run(dt, speed * 0.8);
        sigV.run(dt, tripped ? 0 : 1);
        trip.run(dt, over > 0.3 || tripped ? 3 : 0);
        mot.spin(dt, tripped ? 0 : 4 + load / 14);
        amps.rotation.z += ((0.9 - i / 130 * 1.8) - amps.rotation.z) * Math.min(1, dt * 6);
        volts.rotation.z += ((tripped ? 0.9 : -0.15) - volts.rotation.z) * Math.min(1, dt * 6);
        lever.rotation.x += ((tripped ? 1.5 : 0) - lever.rotation.x) * Math.min(1, dt * 12);
        good.material = tripped || over ? M.lampOff : M.lamp;
        bad.material = tripped || over ? M.lampRed : M.lampOff;
        ctx.out("load", load + " %");
        ctx.out("ct", (5 * i / 100).toFixed(2) + " A");
        ctx.out("pt", tripped ? "0 V" : "110 V");
        ctx.out("state", tripped ? "Tripped" : over ? "Overload!" : "Healthy");
      }
    });
  });

  /* ---------- choke smoothing a DC supply ---------- */
  RJ.register("use-choke", function (root, ctx) {
    var inCircuit = true;
    platform(root, 10.4, 4.2);
    var plug = group(root, -4.2, -0.8, 0);
    box(plug, 0.9, 1.3, 0.8, M.white, 0, -0.15, 0);
    h.textPlate(plug, "AC", 0.6, 0.35, 0, 0.1, 0.41);
    var rect = group(root, -2.3, -1.15, 0);
    box(rect, 1.0, 0.8, 0.9, M.black, 0, 0, 0);
    h.textPlate(rect, "RECTIFIER", 0.9, 0.24, 0, 0, 0.46);
    var choke = group(root, -0.2, -0.75, 0);
    h.torus(choke, 0.6, 0.2, M.steelDark, 0, 0, 0);
    h.toroidWinding(choke, 0.6, 0.24, 30, 0.035, M.copper, 0.3, Math.PI - 0.3);
    h.toroidWinding(choke, 0.6, 0.24, 30, 0.035, M.copper, Math.PI + 0.3, Math.PI * 2 - 0.3);
    box(choke, 1.6, 0.14, 0.8, M.black, 0, -0.82, 0);
    var cap = group(root, 1.8, -1.0, 0);
    cyl(cap, 0.38, 1.1, M.blue, 0, 0, 0);
    cyl(cap, 0.3, 0.06, M.steel, 0, 0.57, 0);
    var load = group(root, 3.9, -1.3, 0);
    box(load, 1.5, 0.1, 1.3, pcb, 0, -0.2, 0);
    box(load, 0.5, 0.2, 0.5, M.black, 0, -0.05, 0);
    var led = h.sphere(load, 0.12, M.lamp, 0.5, -0.02, 0.4);
    var glow = new T.PointLight(0x5be49b, 0.8, 3);
    glow.position.set(0.5, 0.3, 0.4);
    load.add(glow);

    var a = flow(root, [[-3.75, -0.8, 0], [-2.8, -1.1, 0]], HOT);
    var b = flow(root, [[-1.8, -1.1, 0], [-1.35, -1.1, 0], [-1.35, -0.75, 0], [-0.8, -0.75, 0]], HOT);
    var c = flow(root, [[0.4, -0.75, 0], [1.1, -0.75, 0], [1.1, -0.35, 0], [1.8, -0.35, 0]], SAFE);
    var d = flow(root, [[1.8, -0.35, 0], [3.0, -0.35, 0], [3.0, -1.4, 0], [3.3, -1.45, 0]], SAFE);
    var bypass = flow(root, [[-1.35, -0.75, 0], [-1.35, 0.35, 0.3], [1.1, 0.35, 0.3], [1.1, -0.35, 0]], HOT);

    /* two 3D oscilloscope screens */
    function screen(x, color, title) {
      var g = group(root, x, 1.15, -1.3);
      box(g, 2.9, 1.5, 0.16, M.black, 0, 0, 0);
      box(g, 2.7, 1.3, 0.04, mat(0x071a12, 0, 0.6), 0, 0, 0.09);
      box(g, 0.14, 1.9, 0.14, M.steelDark, 0, -1.6, 0);
      h.textPlate(g, title, 1.9, 0.28, 0, 0.93, 0.05, { bg: "#1b1d24", color: "#ffffff" });
      var n = 120, pos = new Float32Array(n * 3), geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(pos, 3));
      var lines = [0, 0.012, -0.012].map(function (off) {
        var l = new T.Line(geo, new T.LineBasicMaterial({ color: color }));
        l.position.set(0, off, 0.13);
        l.frustumCulled = false;
        g.add(l);
        return l;
      });
      return function (fn) {
        for (var i = 0; i < n; i++) {
          var u = i / (n - 1);
          pos[i * 3] = -1.25 + u * 2.5;
          pos[i * 3 + 1] = fn(u);
          pos[i * 3 + 2] = 0;
        }
        geo.attributes.position.needsUpdate = true;
        return lines;
      };
    }
    var before = screen(-2.2, HOT, "BEFORE CHOKE");
    var after = screen(1.9, SAFE, "AT THE LOAD");

    function ripple(u, t, amount) {
      return Math.abs(Math.sin(u * 12 - t * 4)) * 0.75 * amount - 0.35 * amount + 0.1 * (1 - amount) +
        Math.sin(u * 95 + t * 20) * 0.11 * amount;
    }

    return sceneInfo({
      labels: [
        { text: "① AC supply", at: [-4.2, -0.3, 0.4], side: -1 },
        { text: "② Rectifier", at: [-2.3, -0.75, 0.45], side: -1 },
        { text: "③ Choke", at: [-0.2, -0.1, 0.2], side: -1 },
        { text: "④ Capacitor", at: [1.8, -0.5, 0.38], side: 1 },
        { text: "⑤ Electronic load", at: [3.9, -1.4, 0.6], side: 1 }
      ],
      set: function (key, value) { if (key === "choke") inCircuit = value === "on"; },
      tick: function (t, dt) {
        a.run(dt, 1.6);
        b.run(dt, inCircuit ? 1.6 : 0);
        c.run(dt, inCircuit ? 1.3 : 0);
        d.run(dt, 1.3);
        bypass.run(dt, inCircuit ? 0 : 1.6);
        c.color(SAFE);
        d.color(inCircuit ? SAFE : HOT);
        var amount = inCircuit ? 0.12 : 1;
        before(function (u) { return ripple(u, t, 1); });
        after(function (u) { return ripple(u, t, amount); });
        var flick = inCircuit ? 0.9 : 0.35 + Math.abs(Math.sin(t * 13) * Math.sin(t * 7));
        glow.intensity = flick;
        led.scale.setScalar(0.8 + flick * 0.25);
        ctx.out("ripple", inCircuit ? "Low" : "High");
        ctx.out("state", inCircuit ? "Smooth DC" : "Noisy supply");
      }
    });
  });

  /* ---------- servo stabilizer between mains and equipment ---------- */
  RJ.register("use-stabilizer", function (root, ctx) {
    var on = true, supply = 200, auto = true, shown = 200;
    platform(root, 10.4, 4.2);
    pole(root, -4.6, -0.6);
    var st = group(root, -1.2, -0.55, 0);
    box(st, 1.7, 2.1, 1.2, M.cream, 0, 0, 0);
    box(st, 1.8, 0.12, 1.3, M.red, 0, 1.1, 0);
    var n1 = h.dial(st, -0.4, 0.5, 0.63, 0.34), n2 = h.dial(st, 0.4, 0.5, 0.63, 0.34);
    var lamp = h.sphere(st, 0.09, M.lamp, 0, -0.05, 0.62);
    for (var i = 0; i < 5; i++) box(st, 1.1, 0.05, 0.04, M.black, 0, -0.45 - i * 0.1, 0.61);

    /* production machine with a spinning spindle */
    var mc = group(root, 2.2, -0.75, -0.5);
    box(mc, 2.0, 1.7, 1.3, M.green, 0, 0, 0);
    box(mc, 1.3, 0.8, 0.06, mat(0x122033, 0.4, 0.15), -0.2, 0.2, 0.66);
    var spindle = group(mc, -0.2, 0.2, 0.75);
    box(spindle, 0.55, 0.09, 0.09, M.brass, 0, 0, 0);
    box(spindle, 0.09, 0.55, 0.09, M.brass, 0, 0, 0);
    var mcLamp = h.sphere(mc, 0.11, M.lamp, 0.7, 1.0, 0.3);
    /* refrigerator */
    var fr = group(root, 4.2, -0.55, 0.5);
    box(fr, 1.0, 2.1, 0.9, M.white, 0, 0, 0);
    box(fr, 0.94, 0.03, 0.02, M.black, 0, 0.4, 0.46);
    box(fr, 0.06, 0.45, 0.08, M.steel, -0.34, 0.7, 0.47);
    box(fr, 0.06, 0.7, 0.08, M.steel, -0.34, -0.1, 0.47);
    var frLamp = h.sphere(fr, 0.06, M.lamp, 0.3, 0.8, 0.46);

    var inF = flow(root, [[-4.2, 1.73, -0.6], [-3.1, 1.73, -0.6], [-3.1, -0.9, 0], [-2.05, -0.9, 0]], HOT);
    var outA = flow(root, [[-0.35, -0.9, 0], [0.4, -0.9, 0], [0.4, -1.4, -0.5], [1.2, -1.4, -0.5]], SAFE);
    var outB = flow(root, [[-0.35, -1.2, 0.3], [0.2, -1.2, 1.3], [3.4, -1.5, 1.3], [3.7, -1.5, 0.9]], SAFE);

    return sceneInfo({
      labels: [
        { text: "① Unsteady mains", at: [-4.2, 1.73, -0.6], side: -1 },
        { text: "② Servo stabilizer", at: [-1.9, -0.3, 0.6], side: -1 },
        { text: "③ Production machine", at: [2.2, 0.1, 0.2], side: 1 },
        { text: "③ Appliances", at: [4.2, 0.4, 0.95], side: 1 }
      ],
      set: function (key, value) {
        if (key === "stab") on = value === "on";
        if (key === "supply") { supply = +value; auto = false; }
        if (key === "auto") auto = true;
      },
      tick: function (t, dt) {
        if (auto) supply = Math.round(218 + Math.sin(t * 0.7) * 42 + Math.sin(t * 1.9) * 12);
        shown += (supply - shown) * Math.min(1, dt * 5);
        var out = on ? 230 : shown;
        var safe = Math.abs(out - 230) <= 12;
        inF.run(dt, shown / 140);
        outA.run(dt, out / 160);
        outB.run(dt, out / 160);
        outA.color(safe ? SAFE : HOT);
        outB.color(safe ? SAFE : HOT);
        spindle.rotation.z -= dt * (on ? 5 : Math.max(0.5, (shown - 160) / 12));
        mc.position.x = 2.2 + (safe ? 0 : Math.sin(t * 60) * 0.025);
        var flicker = safe || Math.sin(t * 18) > 0;
        mcLamp.material = safe ? M.lamp : flicker ? M.lampRed : M.lampOff;
        frLamp.material = safe ? M.lamp : flicker ? M.lampRed : M.lampOff;
        lamp.material = on ? M.lamp : M.lampOff;
        n1.rotation.z = (230 - shown) / 60;
        n2.rotation.z = (230 - out) / 60;
        ctx.out("vin", Math.round(shown) + " V");
        ctx.out("vout", Math.round(out) + " V");
        ctx.out("state", safe ? "Equipment safe" : "Equipment at risk");
      }
    });
  });

  /* ---------- H.V. tester checking a finished transformer ---------- */
  RJ.register("use-tester", function (root, ctx) {
    var phase = "ready", clock = 0, faulty = false, kv = 0;
    platform(root, 10.4, 4.2);
    var unit = group(root, -2.6, -0.65, 0);
    box(unit, 2.4, 1.8, 1.3, M.blue, 0, -0.05, 0);
    box(unit, 2.2, 1.6, 0.05, M.white, 0, -0.05, 0.66);
    var needle = h.dial(unit, -0.5, 0.1, 0.72, 0.46);
    var knob = group(unit, 0.6, 0.25, 0.75);
    cyl(knob, 0.22, 0.2, M.black, 0, 0, 0).rotation.x = Math.PI / 2;
    box(knob, 0.05, 0.2, 0.03, M.white, 0, 0.08, 0.11);
    var red = h.sphere(unit, 0.1, M.lampOff, 0.42, -0.35, 0.7), green = h.sphere(unit, 0.1, M.lampOff, 0.8, -0.35, 0.7);
    h.textPlate(unit, "H.V. TESTER", 1.3, 0.24, 0, 0.62, 0.69);
    box(root, 3.2, 0.14, 2.2, mat(0x7a1f2a, 0, 0.9), 2.2, -1.53, 0);
    var dut = group(root, 2.2, -0.68, 0);
    var u = h.transformerUnit(dut);
    u.group.scale.setScalar(0.6);

    var lead = flow(root, [[-1.8, -0.9, 0.7], [-0.6, -0.9, 1.0], [0.6, 0.35, 0.8], [1.86, 0.2, 0.27]], HOT);
    var earth = flow(root, [[-1.8, -1.35, 0.7], [-0.6, -1.5, 1.5], [2.2, -1.45, 1.5], [2.9, -1.3, 0.45]], SIGNAL);

    var arcGeo = new T.BufferGeometry(), arcPos = new Float32Array(16 * 3);
    arcGeo.setAttribute("position", new T.BufferAttribute(arcPos, 3));
    var arcs = [0, 1, 2].map(function () {
      var g = arcGeo.clone();
      var l = new T.Line(g, new T.LineBasicMaterial({ color: 0x9fd8ff }));
      l.frustumCulled = false;
      root.add(l);
      return l;
    });
    var spark = new T.PointLight(0x7cc4ff, 0, 6);
    spark.position.set(2.6, -0.3, 0.9);
    root.add(spark);

    return sceneInfo({
      labels: [
        { text: "① H.V. tester", at: [-3.6, 0.2, 0.6], side: -1 },
        { text: "② Live probe on winding", at: [1.86, 0.2, 0.27], side: -1 },
        { text: "③ Earth lead on core", at: [2.9, -1.3, 0.45], side: 1 },
        { text: "Unit under test", at: [2.9, -0.2, 0.2], side: 1 }
      ],
      set: function (key, value) {
        if (key === "run") { faulty = value === "faulty"; phase = "ramp"; clock = 0; }
      },
      tick: function (t, dt) {
        clock += dt;
        if (RJ.reduced && phase !== "ready") clock += 1;
        if (phase === "ramp") {
          kv = Math.min(2, clock * 0.8);
          if (faulty && kv >= 1.3) { phase = "fail"; clock = 0; }
          else if (kv >= 2) { phase = "hold"; clock = 0; }
        } else if (phase === "hold" && clock > 1.8) { phase = "pass"; clock = 0; }
        var live = phase === "ramp" || phase === "hold";
        var breaking = phase === "fail" && (clock < 2.2 || RJ.reduced);
        lead.run(dt, live ? 0.6 + kv : 0);
        earth.run(dt, breaking ? 3 : 0);
        arcs.forEach(function (l) {
          l.visible = breaking;
          if (!breaking) return;
          var p = l.geometry.attributes.position;
          for (var i = 0; i < 16; i++) {
            var f = i / 15, j = i && i < 15 ? 0.22 : 0;
            p.setXYZ(i, 1.9 + f * 0.95 + (Math.random() - 0.5) * j, 0.15 - f * 1.35 + (Math.random() - 0.5) * j, 0.3 + f * 0.2 + (Math.random() - 0.5) * j);
          }
          p.needsUpdate = true;
        });
        spark.intensity = breaking ? 1 + Math.random() * 2 : 0;
        var shownKv = phase === "ready" || phase === "fail" ? 0 : kv;
        needle.rotation.z += ((0.9 - shownKv / 2.5 * 1.8) - needle.rotation.z) * Math.min(1, dt * 7);
        knob.rotation.z = -shownKv * 1.3;
        red.material = live || phase === "fail" ? M.lampRed : M.lampOff;
        green.material = phase === "pass" ? M.lamp : M.lampOff;
        ctx.out("kv", shownKv.toFixed(1) + " kV");
        ctx.out("state", { ready: "Ready", ramp: "Raising voltage", hold: "Holding", pass: "PASS", fail: "FAIL: breakdown" }[phase]);
      }
    });
  });
})();
