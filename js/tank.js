/* Oil-cooled transformers page: 3D tank with pickable parts, the oil flow
   drawing and the "seven things" photo. Load after models.js, before main.js. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* ---------- 3D: the picked part lights up ---------- */
  if (window.THREE && window.RJ) (function () {
    var RJ = window.RJ, T = RJ.T, M = RJ.M, h = RJ.h;
    var box = h.box, cyl = h.cyl, group = h.group, mat = h.mat;

    RJ.register("oil-tank", function (root) {
      var grey = mat(0x9aa4b8, 0.65, 0.42), dark = mat(0x6b7489, 0.65, 0.48);
      var porcelain = mat(0x6e2a1e, 0.15, 0.2);
      var hot = mat(0xe4701f, 0.35, 0.42), hot2 = mat(0xf59a45, 0.35, 0.42);
      var L = 3.4, D = 1.9, H = 2.5, floor = -1.55, top = H + 0.1;
      var unit = group(root, 0, floor, 0);
      var parts = {};
      ["fins", "body", "cover", "conservator", "bushings", "valves", "base"].forEach(function (k) { parts[k] = group(unit); });
      var i;

      box(parts.body, L, H, D, grey, 0, H / 2, 0);
      box(parts.body, L + 0.07, 0.1, D + 0.07, dark, 0, H - 0.2, 0);
      box(parts.body, 0.9, 0.42, 0.03, M.white, 0, H - 0.5, D / 2 + 0.02);

      var finH = H * 0.66, finY = H * 0.4, deep = 0.44;
      [[L, D / 2, false], [D, L / 2, true]].forEach(function (side) {
        var len = side[0] - 0.3, n = Math.floor(len / 0.13);
        [-1, 1].forEach(function (k) {
          var off = k * (side[1] + deep / 2);
          for (var i = 0; i <= n; i++) {
            var at = -len / 2 + i * len / n;
            if (side[2]) box(parts.fins, deep, finH, 0.035, grey, off, finY, at);
            else box(parts.fins, 0.035, finH, deep, grey, at, finY, off);
          }
          [-1, 1].forEach(function (v) {
            var y = finY + v * finH / 2, edge = k * (side[1] + deep);
            if (side[2]) box(parts.fins, 0.05, 0.06, len + 0.05, dark, edge, y, 0);
            else box(parts.fins, len + 0.05, 0.06, 0.05, dark, 0, y, edge);
          });
        });
      });

      box(parts.cover, L + 0.3, 0.1, D + 0.3, grey, 0, H + 0.06, 0);
      var nx = Math.round(L / 0.24);
      for (i = 0; i <= nx; i++) [-1, 1].forEach(function (k) {
        cyl(parts.cover, 0.035, 0.07, M.steel, -L / 2 + i * L / nx, top + 0.03, k * (D / 2 + 0.07), 8);
      });
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (a) {
        h.torus(parts.cover, 0.09, 0.04, dark, a[0] * (L / 2 - 0.2), top + 0.12, a[1] * (D / 2 - 0.1));
      });

      function bushing(x, z, size) {
        var b = group(parts.bushings, x, top, z);
        b.scale.setScalar(size);
        cyl(b, 0.2, 0.1, dark, 0, 0.05, 0, 24);
        cyl(b, 0.1, 0.62, porcelain, 0, 0.4, 0, 20);
        [0.19, 0.39, 0.58].forEach(function (y) { h.mesh(new T.CylinderGeometry(0.11, 0.2, 0.11, 24), porcelain, 0, y, 0, b); });
        cyl(b, 0.04, 0.26, M.brass, 0, 0.82, 0, 10);
      }
      [0, 1, 2].forEach(function (n) { bushing(-1.15 + n * 0.55, -0.35, 1); });
      [0, 1, 2, 3].forEach(function (n) { bushing(-1.25 + n * 0.35, 0.5, 0.55); });

      var len = 1.45, cx = L / 2 - len / 2 + 0.2, cy = top + 1.05, cz = -0.2, r = 0.34;
      var drum = parts.conservator;
      [[r, len, cx], [r + 0.04, 0.08, cx - len / 2], [r + 0.04, 0.08, cx + len / 2]].forEach(function (c) {
        cyl(drum, c[0], c[1], grey, c[2], cy, cz, 36).rotation.z = Math.PI / 2;
      });
      [-0.3, 0.3].forEach(function (k) { box(drum, 0.18, cy - top - r * 0.6, 0.24, dark, cx + k * len, top + (cy - top - r * 0.6) / 2, cz); });
      cyl(drum, 0.06, cy - top, grey, cx, (cy + top) / 2, cz, 12);

      [-0.3, 0.35].forEach(function (z) {
        var v = group(parts.valves, -L / 2 + 0.12, top, z);
        cyl(v, 0.07, 0.22, M.steel, 0, 0.1, 0, 12);
        cyl(v, 0.09, 0.32, dark, -0.12, 0.22, 0, 16).rotation.z = Math.PI / 2;
        cyl(v, 0.025, 0.22, M.steel, 0, 0.36, 0, 8);
        h.torus(v, 0.14, 0.032, M.red, 0, 0.48, 0).rotation.x = Math.PI / 2;
      });
      /* drain valve low on the right end */
      cyl(parts.valves, 0.09, 0.34, dark, L / 2 + 0.16, 0.16, 0.55, 16).rotation.z = Math.PI / 2;
      h.torus(parts.valves, 0.12, 0.03, M.red, L / 2 + 0.34, 0.16, 0.55).rotation.y = Math.PI / 2;

      [-1, 1].forEach(function (k) {
        box(parts.base, 0.42, 0.2, D + 1.25, dark, k * L * 0.31, -0.12, 0);
        box(parts.base, 0.6, 0.06, D + 1.35, dark, k * L * 0.31, -0.25, 0);
      });

      Object.keys(parts).forEach(function (k) {
        parts[k].traverse(function (o) { if (o.isMesh) o.userData.base = o.material; });
      });

      /* yaw that shows each part best */
      var view = { fins: -0.45, body: -0.2, cover: -0.5, conservator: -0.8, bushings: -0.15, valves: 0.65, base: -0.6 };
      var info = { labels: [
        { text: "Bushings", at: [-1.15, 1.9, -0.35], side: -1 },
        { text: "Fin walls", at: [-1.2, -0.5, 1.39], side: -1 },
        { text: "Conservator", at: [1.4, 2.35, -0.2], side: 1 },
        { text: "Base channels", at: [1.05, -1.7, 1.55], side: 1 }
      ], fit: [5.2, 4.6], floor: floor - 0.3, still: true, sway: 0.25, yaw: view.fins, pitch: 0.3, depth: 1.6 };
      var want = view.fins;
      info.set = function (key, value) {
        if (!parts[value]) return;
        want = view[value];
        Object.keys(parts).forEach(function (k) {
          parts[k].traverse(function (o) {
            if (!o.isMesh) return;
            var metal = o.userData.base === grey || o.userData.base === dark;
            o.material = k !== value ? o.userData.base : metal ? (o.userData.base === grey ? hot : hot2) : o.userData.base;
          });
        });
      };
      info.tick = function (t, dt) { info.yaw += (want - info.yaw) * (reduced ? 1 : Math.min(1, dt * 4)); };
      info.set("part", "fins");
      return info;
    });
  })();

  /* ---------- the text beside the model ---------- */
  var partBox = $("#partPick"), partText = $("#partText");
  if (partBox) partBox.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    partText.textContent = b.dataset.text;
    $$("#partPick button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
  });

  /* ---------- oil circulation drawing (600 × 500 units) ---------- */
  var canvas = $("#oilCanvas");
  if (canvas) (function () {
    var ctx = canvas.getContext("2d"), slider = $("#load"), visible = false, last = 0, phase = 0, air = 0;
    var seed = 11, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var oil = [], breeze = [], i;
    for (i = 0; i < 150; i++) oil.push({ side: i % 2 ? 1 : -1, lane: rnd(), u: rnd(), pace: 0.8 + rnd() * 0.4 });
    for (i = 0; i < 40; i++) breeze.push({ x: (i % 2 ? 530 : 22) + rnd() * 48, y: rnd(), pace: 0.7 + rnd() * 0.6 });

    /* point at fraction u of a rounded rectangle: up at x0, across, down at x1, back */
    function loop(u, x0, x1, y0, y1) {
      var r = 22, w = x1 - x0 - 2 * r, hh = y1 - y0 - 2 * r, q = Math.PI * r / 2;
      var d = u * (2 * w + 2 * hh + 4 * q);
      function arc(cx, cy, from) { var a = from + d / r; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }
      if (d < hh) return [x0, y1 - r - d];
      d -= hh; if (d < q) return arc(x0 + r, y0 + r, Math.PI);
      d -= q; if (d < w) return [x0 + r + d, y0];
      d -= w; if (d < q) return arc(x1 - r, y0 + r, Math.PI * 1.5);
      d -= q; if (d < hh) return [x1, y0 + r + d];
      d -= hh; if (d < q) return arc(x1 - r, y1 - r, 0);
      d -= q; if (d < w) return [x1 - r - d, y1];
      d -= w; return arc(x0 + r, y1 - r, Math.PI / 2);
    }
    function mix(a, b, k) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * k); }); }
    function colour(temp) {
      var c = temp < 0.55 ? mix([79, 184, 255], [255, 208, 138], temp / 0.55) : mix([255, 208, 138], [255, 106, 42], (temp - 0.55) / 0.45);
      return "rgb(" + c.join(",") + ")";
    }
    function shape(points) {
      ctx.beginPath();
      points.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.closePath();
    }
    function line(x0, y0, x1, y1, c, w) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    function label(text, x, y) { ctx.fillStyle = "#fff"; ctx.fillText(text, x, y); }

    function draw() {
      var load = slider.value / 100, warm = Math.min(1, load / 0.7);
      var dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth;
      if (!w) return;
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr * 5 / 6); }
      var k = canvas.width / 600;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, 600, 500);
      ctx.lineCap = "round";

      /* air rising past the fins */
      ctx.globalAlpha = 0.55;
      breeze.forEach(function (a) {
        var f = (a.y + air * a.pace) % 1, y = 470 - f * 400;
        line(a.x, y, a.x, y - 14, colour(f * warm * 0.9), 3);
      });
      ctx.globalAlpha = 1;

      /* bushings, cover, tank, feet */
      [230, 300, 370].forEach(function (x) {
        line(x, 16, x, 72, "#e8a04a", 7);
        [32, 46].forEach(function (y) { line(x - 9, y, x + 9, y, "#a8481f", 9); });
      });
      shape([[170, 86], [430, 86], [430, 112], [520, 112], [520, 420], [430, 420], [430, 446], [170, 446], [170, 420], [80, 420], [80, 112], [170, 112]]);
      ctx.fillStyle = "#153276"; ctx.fill();
      ctx.strokeStyle = "#e7ebf4"; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = "#e7ebf4";
      ctx.fillRect(130, 70, 340, 14); ctx.fillRect(200, 448, 40, 15); ctx.fillRect(360, 448, 40, 15);

      /* core and windings */
      var glow = ctx.createRadialGradient(300, 265, 20, 300, 265, 170);
      glow.addColorStop(0, "rgba(255,106,42," + (0.45 * load) + ")");
      glow.addColorStop(1, "rgba(255,106,42,0)");
      ctx.fillStyle = glow; ctx.fillRect(130, 95, 340, 340);
      ctx.fillStyle = "#6a799c";
      ctx.fillRect(200, 142, 200, 24); ctx.fillRect(200, 366, 200, 24);
      [235, 300, 365].forEach(function (x) {
        ctx.fillRect(x - 9, 160, 18, 210);
        for (var y = 176; y <= 356; y += 12) line(x - 23, y, x + 23, y, "#e0782f", 7);
      });

      /* oil */
      oil.forEach(function (p) {
        var u = (p.u + phase * p.pace) % 1;
        var x0 = 396 + p.lane * 44, x1 = 507 - p.lane * 42, y0 = 122 + p.lane * 40, y1 = 408 - p.lane * 40;
        var a = loop((u + 0.982) % 1, x0, x1, y0, y1), b = loop(u, x0, x1, y0, y1);
        if (p.side < 0) { a[0] = 600 - a[0]; b[0] = 600 - b[0]; }
        var height = (y1 - b[1]) / (y1 - y0);
        var rising = (p.side < 0 ? 600 - b[0] : b[0]) < (x0 + x1) / 2;
        var temp = rising ? 0.2 + 0.8 * height : 0.08 + 0.8 * height * height;
        line(a[0], a[1], b[0], b[1], colour(temp * warm), 3.5);
      });

      ctx.font = "700 15px Inter, sans-serif"; ctx.textAlign = "center";
      label("Air", 40, 488); label("Fins", 106, 440); label("Windings", 300, 420); label("Fins", 494, 440); label("Air", 560, 488);
    }

    function state() {
      var v = +slider.value;
      $("#loadOut").textContent = v + "%";
      $("#loadState").textContent = v === 0 ? "No load: no extra heat, so the oil stays still."
        : v < 40 ? "Light load: the oil is circulating slowly."
        : v < 90 ? "The oil is circulating and the fins are working."
        : "Heavy load: the oil is moving fast.";
    }
    slider.addEventListener("input", function () { state(); draw(); });
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(canvas);
    window.addEventListener("resize", draw);
    state();
    draw();
    if (!reduced) requestAnimationFrame(function frame(t) {
      requestAnimationFrame(frame);
      var dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      if (!visible) return;
      var load = slider.value / 100;
      phase += dt * load * 0.17;
      air += dt * load * 0.22;
      draw();
    });
  })();

  /* ---------- seven things: the frame moves to the part being read ---------- */
  var items = $$(".tk-list li"), focus = $(".tk-focus");
  if (items.length) (function () {
    var at = -1;
    function show(i) {
      if (i === at) return;
      at = i;
      items.forEach(function (li, n) { li.classList.toggle("on", n === i); });
      var b = items[i].dataset.box.split(",");
      ["left", "top", "width", "height"].forEach(function (side, n) { focus.style[side] = b[n] + "%"; });
    }
    function pick() {
      /* on phones the photo covers the top, so read lower down */
      var line = window.innerHeight * (window.innerWidth > 900 ? 0.5 : 0.75), best = 0, gap = Infinity;
      items.forEach(function (li, i) {
        var r = li.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - line);
        if (d < gap) { gap = d; best = i; }
      });
      show(best);
    }
    items.forEach(function (li, i) { li.addEventListener("click", function () { show(i); }); });
    window.addEventListener("scroll", pick, { passive: true });
    pick();
  })();
})();
