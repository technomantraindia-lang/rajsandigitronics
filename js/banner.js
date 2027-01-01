/* Banner effects: live circuit-board background, waveform edge and the home product showcase. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- circuit board with travelling current ---------- */
  function circuit(hero) {
    var canvas = document.createElement("canvas");
    canvas.className = "circuit";
    canvas.setAttribute("aria-hidden", "true");
    hero.insertBefore(canvas, hero.firstChild);
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, traces = [], pulses = [], visible = true, mouse = { x: -999, y: -999 };
    var board = document.createElement("canvas");

    function build() {
      var w = hero.clientWidth, h = hero.clientHeight;
      if (!w || !h || (w === W && Math.abs(h - H) < 60)) return;
      W = w; H = h;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = board.width = W * dpr;
      canvas.height = board.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var b = board.getContext("2d");
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      b.clearRect(0, 0, W, H);

      var G = 40, seed = 7;
      var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      var dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
      traces = [];
      var count = Math.round(W * H / 26000);
      for (var i = 0; i < count; i++) {
        var x = Math.round(rnd() * W / G) * G, y = Math.round(rnd() * H / G) * G;
        var d = Math.floor(rnd() * 4) * 2, pts = [[x, y]], len = 0;
        for (var s = 0; s < 4; s++) {
          var run = (1 + Math.floor(rnd() * 3)) * G;
          x += dirs[d][0] * run; y += dirs[d][1] * run;
          len += Math.hypot(dirs[d][0] * run, dirs[d][1] * run);
          pts.push([x, y]);
          d = (d + (rnd() < 0.5 ? 1 : 7)) % 8;
        }
        traces.push({ pts: pts, len: len });
      }
      b.strokeStyle = "rgba(140,167,230,.14)";
      b.lineWidth = 1.2;
      traces.forEach(function (t) {
        b.beginPath();
        t.pts.forEach(function (p, i) { i ? b.lineTo(p[0], p[1]) : b.moveTo(p[0], p[1]); });
        b.stroke();
        [t.pts[0], t.pts[t.pts.length - 1]].forEach(function (p) {
          b.beginPath(); b.arc(p[0], p[1], 3, 0, Math.PI * 2); b.stroke();
        });
      });
      pulses = [];
      var n = Math.min(26, Math.max(8, Math.round(W / 60)));
      for (var j = 0; j < n; j++) pulses.push({ t: traces[j % traces.length], d: Math.random() * 300, v: 70 + Math.random() * 130, c: j % 3 === 0 ? "143,224,255" : "94,162,255" });
    }

    function at(trace, d) {
      var pts = trace.pts;
      for (var i = 1; i < pts.length; i++) {
        var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (d <= l) return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * d / l, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * d / l];
        d -= l;
      }
      return pts[pts.length - 1];
    }

    var last = 0, time = 0;
    function draw(now) {
      var dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (!reduced) time += dt;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(board, 0, 0, W, H);
      pulses.forEach(function (p) {
        p.d += p.v * (reduced ? 0 : dt);
        if (p.d > p.t.len + 70) { p.d = 0; p.t = traces[Math.floor(Math.random() * traces.length)]; }
        for (var k = 0; k < 9; k++) {
          var d = p.d - k * 7;
          if (d < 0 || d > p.t.len) continue;
          var q = at(p.t, d);
          var near = Math.max(0, 1 - Math.hypot(q[0] - mouse.x, q[1] - mouse.y) / 160);
          ctx.fillStyle = "rgba(" + p.c + "," + (1 - k / 9) * (0.75 + near * 0.25) + ")";
          ctx.beginPath(); ctx.arc(q[0], q[1], (k ? 1.8 : 3) + near * 2.5, 0, Math.PI * 2); ctx.fill();
        }
      });
      /* oscilloscope trace along the bottom edge */
      [["94,162,255", 0.55, 0.021, 2.4], ["143,224,255", 0.3, 0.034, -1.7]].forEach(function (w, i) {
        ctx.strokeStyle = "rgba(" + w[0] + "," + w[1] + ")";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (var x = 0; x <= W; x += 6) {
          var bump = 1 + Math.max(0, 1 - Math.abs(x - mouse.x) / 180) * 1.6;
          var y = H - 26 - i * 6 + Math.sin(x * w[2] + time * w[3]) * 11 * bump * (0.6 + 0.4 * Math.sin(x * 0.004 + time));
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
    }

    build();
    (function loop(now) {
      requestAnimationFrame(loop);
      if (visible) draw(now || 0);
    })();
    new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; }).observe(hero);
    if (window.ResizeObserver) new ResizeObserver(build).observe(hero);
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      if (!reduced) {
        hero.style.setProperty("--mx", ((mouse.x / r.width) - 0.5).toFixed(3));
        hero.style.setProperty("--my", ((mouse.y / r.height) - 0.5).toFixed(3));
      }
    });
    hero.addEventListener("pointerleave", function () { mouse.x = mouse.y = -999; });
  }
  Array.prototype.forEach.call(document.querySelectorAll(".hero"), circuit);

  /* ---------- home: rotating product showcase ---------- */
  var show = document.querySelector(".showcase");
  if (!show) return;
  var slides = show.querySelectorAll(".slide");
  var tabs = show.querySelectorAll(".slide-tab");
  var mark = show.querySelector(".hero-mark");
  var stage = show.querySelector("[data-showcase]");
  var DURATION = 7, index = 0, elapsed = 0, paused = false, prev = 0;

  function go(i) {
    index = (i + slides.length) % slides.length;
    elapsed = 0;
    Array.prototype.forEach.call(slides, function (s, n) {
      s.classList.toggle("on", n === index);
      s.setAttribute("aria-hidden", n !== index);
    });
    Array.prototype.forEach.call(tabs, function (t, n) {
      t.classList.toggle("on", n === index);
      t.setAttribute("aria-selected", n === index);
      t.style.setProperty("--fill", 0);
    });
    /* phones: keep the active tab in view */
    var row = tabs[index].parentNode;
    if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: tabs[index].offsetLeft - row.offsetLeft - 20, behavior: "smooth" });
    mark.textContent = slides[index].dataset.mark;
    mark.classList.remove("swap");
    void mark.offsetWidth;
    mark.classList.add("swap");
    if (stage.rajsan) stage.rajsan.show(index);
  }
  Array.prototype.forEach.call(tabs, function (t, n) { t.addEventListener("click", function () { go(n); }); });
  show.querySelector("[data-prev]").addEventListener("click", function () { go(index - 1); });
  show.querySelector("[data-next]").addEventListener("click", function () { go(index + 1); });

  /* wait while the visitor is reading a button or turning the model */
  var content = show.querySelector(".slides");
  [content, stage].forEach(function (el) {
    el.addEventListener("pointerenter", function () { paused = true; });
    el.addEventListener("pointerleave", function () { paused = false; });
  });
  show.addEventListener("focusin", function () { paused = true; });
  show.addEventListener("focusout", function () { paused = false; });

  go(0);
  if (!reduced) (function tick(now) {
    requestAnimationFrame(tick);
    var dt = Math.min(0.1, (now - prev) / 1000 || 0);
    prev = now || 0;
    if (paused || window.scrollY > window.innerHeight * 0.8) return;
    elapsed += dt;
    tabs[index].style.setProperty("--fill", Math.min(1, elapsed / DURATION));
    if (elapsed >= DURATION) go(index + 1);
  })();
})();
