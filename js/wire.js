/* The scroll line as a copper wire: it unwinds from a reel, snakes down past each
   stage and plugs into a lamp. Connected: current flows and the lamp is on.
   Scroll back up and the wire pulls out again. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var narrow = window.matchMedia("(max-width: 900px)");
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var NS = "http://www.w3.org/2000/svg";

  var REEL =
    '<svg viewBox="0 0 100 100" aria-hidden="true"><g class="reel-turn">' +
    '<circle cx="50" cy="50" r="48" fill="#2e1f4f"/>' +
    '<circle cx="50" cy="50" r="39" fill="#b8621f"/>' +
    '<g fill="none" stroke="#f0a866" stroke-width="2"><circle cx="50" cy="50" r="35"/><circle cx="50" cy="50" r="29"/><circle cx="50" cy="50" r="23"/></g>' +
    '<circle cx="50" cy="50" r="17" fill="#d8d3e6"/>' +
    '<g fill="#2e1f4f"><circle cx="50" cy="40" r="4"/><circle cx="41" cy="55" r="4"/><circle cx="59" cy="55" r="4"/></g>' +
    '</g></svg>';

  var LAMP =
    '<svg viewBox="0 0 180 190" aria-hidden="true">' +
    '<circle class="lamp-back" cx="90" cy="100" r="86"/>' +
    '<circle class="lamp-halo" cx="90" cy="108" r="82"/>' +
    '<g class="lamp-rays" stroke="#ffd34d" stroke-width="5" stroke-linecap="round">' +
    '<path d="M32 108H14M148 108h18M49 149l-13 13M131 149l13 13M90 166v17M49 67L36 54M131 67l13-13"/></g>' +
    '<path class="lamp-glass" d="M74 50C74 68 50 80 50 110a40 40 0 0 0 80 0c0-30-24-42-24-60z"/>' +
    '<path class="lamp-filament" d="M82 52v40l-8 20 8-7 8 9 8-9 8 7-8-20V52" fill="none" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<rect x="70" y="14" width="40" height="38" rx="5" fill="#9a93ad"/>' +
    '<path d="M70 25h40M70 34h40M70 43h40" stroke="#5c5478" stroke-width="3"/>' +
    '<rect x="78" y="0" width="24" height="16" rx="4" fill="#2e1f4f"/>' +
    '</svg>';

  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    e.className = cls;
    parent.appendChild(e);
    return e;
  }

  function path(svg, cls) {
    var p = document.createElementNS(NS, "path");
    p.setAttribute("class", cls);
    svg.appendChild(p);
    return p;
  }

  function build(box) {
    var zig = box.classList.contains("v-zigzag");
    var stops = Array.prototype.slice.call(box.querySelectorAll(zig ? ".item" : ".node"));
    if (!stops.length) return;
    box.classList.add("wired");

    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "wire");
    svg.setAttribute("aria-hidden", "true");
    box.appendChild(svg);
    var strands = ["wire-edge", "wire-copper", "wire-twist", "wire-shine", "wire-current"].map(function (c) { return path(svg, c); });
    var plug = document.createElementNS(NS, "g");
    plug.innerHTML = '<rect x="-8" y="-20" width="16" height="16" rx="4" fill="#2e1f4f"/><path d="M-4 -4v10M4 -4v10" stroke="#c9963f" stroke-width="3.5" stroke-linecap="round"/>';
    svg.appendChild(plug);

    var reel = el("figure", "wire-reel", box);
    reel.innerHTML = REEL;
    var lamp = el("figure", "wire-lamp", box);
    lamp.innerHTML = LAMP;
    var label = el("figcaption", "wire-label", lamp);
    label.setAttribute("aria-live", "polite");
    var turn = reel.querySelector(".reel-turn");

    var visible = false, frame = 0, tip = -1, live = null, last = 0;

    function draw(now) {
      var W = box.clientWidth, H = box.offsetHeight;
      var cx = zig && !narrow.matches ? W / 2 : parseFloat(getComputedStyle(box).getPropertyValue("--wire-x"));
      var amp = parseFloat(getComputedStyle(box).getPropertyValue("--wire-amp"));
      var start = reel.offsetTop + reel.offsetHeight - 4;
      var end = lamp.offsetTop + 4;

      /* the points the wire must pass through: reel, every number, lamp */
      var marks = stops.map(function (s) {
        if (!zig) return s.offsetTop + s.querySelector("i").offsetHeight / 2;
        return s.offsetTop + (narrow.matches ? 29 : s.offsetHeight / 2);
      });
      var anchors = [start].concat(marks, [end]);

      /* the wire end follows a line about two thirds down the screen */
      var goal = clamp(window.innerHeight * 0.65 - box.getBoundingClientRect().top, start, end);
      var dt = last ? Math.min(64, now - last) : 16;
      last = now;
      if (tip < 0 || reduced) tip = goal;
      else tip += (goal - tip) * (1 - Math.exp(-dt / 140));
      if (Math.abs(goal - tip) < 0.6) tip = goal;
      var on = tip >= end - 1;
      var time = reduced ? 0 : now / 1000;

      function x(y) {
        var i = 1;
        while (i < anchors.length - 1 && y > anchors[i]) i++;
        var a = anchors[i - 1], b = anchors[i];
        var f = clamp((y - a) / Math.max(1, b - a), 0, 1);
        /* pinned at each anchor, slithering like a snake in between */
        return cx + amp * Math.sin(Math.PI * f) * Math.sin(y / 34 - time * 3.2);
      }

      var d = "M" + x(start).toFixed(1) + " " + start.toFixed(1);
      for (var y = start + 6; y < tip; y += 6) d += "L" + x(y).toFixed(1) + " " + y.toFixed(1);
      d += "L" + x(tip).toFixed(1) + " " + tip.toFixed(1);
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      strands.forEach(function (p) { p.setAttribute("d", d); });
      strands[4].style.strokeDashoffset = -(time * 90);

      var lean = Math.atan2(x(tip) - x(tip - 8), 8) * -180 / Math.PI;
      plug.setAttribute("transform", "translate(" + x(tip) + " " + tip + ") rotate(" + (on ? 0 : lean) + ")");
      plug.style.display = on ? "none" : "";
      turn.style.transform = "rotate(" + (tip - start) * 0.8 + "deg)";
      reel.style.left = lamp.style.left = cx + "px";
      stops.forEach(function (s, i) { s.classList.toggle("on", tip >= marks[i] - 1); });

      if (on !== live) {
        live = on;
        box.classList.toggle("powered", on);
        label.textContent = on ? "Connected: light on" : "Scroll down to connect";
      }
    }

    function loop(now) {
      draw(now);
      frame = visible ? requestAnimationFrame(loop) : 0;
    }

    /* reduced motion: no slithering, redraw only when the page moves */
    function still() { requestAnimationFrame(draw); }

    if (reduced) {
      window.addEventListener("scroll", still, { passive: true });
      window.addEventListener("resize", still);
      window.addEventListener("load", still);
      still();
      return;
    }
    new IntersectionObserver(function (e) {
      visible = e[e.length - 1].isIntersecting;
      if (visible && !frame) { last = 0; frame = requestAnimationFrame(loop); }
    }, { rootMargin: "200px 0px" }).observe(box);
    draw(performance.now());
  }

  Array.prototype.forEach.call(document.querySelectorAll(".timeline, .v-zigzag"), build);
})();
