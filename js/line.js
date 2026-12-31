/* Production Line page: the conveyor, the fault-finding game and the enquiry sentence. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- conveyor ---------- */
  var line = $(".pl-line"), pin = $(".pl-pin"), track = $(".pl-track"), belt = $(".pl-belt");
  var stations = $$(".pl-station"), rail = $$(".pl-rail button"), parts = $$(".pl-unit g");
  var last = stations.length - 1, ticking = false;

  function pinned() { return getComputedStyle(pin).position === "sticky"; }
  function step() { return stations[1].offsetLeft - stations[0].offsetLeft; }
  function update() {
    ticking = false;
    if (!pinned()) { track.style.transform = ""; return; }
    var r = line.getBoundingClientRect();
    var p = clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
    var shift = p * last * step(), at = Math.round(p * last);
    track.style.transform = "translate3d(" + -shift + "px,0,0)";
    belt.style.setProperty("--roll", -shift + "px");
    stations.forEach(function (s, i) { s.classList.toggle("on", i === at); });
    rail.forEach(function (b, i) { b.classList.toggle("on", i === at); b.classList.toggle("done", i < at); });
    parts.forEach(function (g) {
      g.classList.toggle("show", at >= +g.dataset.from && at <= +(g.dataset.to || last));
    });
  }
  function queue() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  rail.forEach(function (b) {
    b.addEventListener("click", function () {
      var top = line.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + (line.offsetHeight - window.innerHeight) * b.dataset.go / last, behavior: "smooth" });
    });
  });
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  update();

  /* ---------- find the weak spot ---------- */
  var board = $(".pl-board"), spark = $(".pl-spark"), ohms = $("#ohms"), bar = $(".pl-bar i"), verdict = $("#verdict");
  var spots = [[27, 40], [33, 66], [47, 34], [52, 58], [67, 45], [70, 68]];
  var fault, x = 50, y = 50, found = false, tries = 0;

  /* distance as a share of the board width (the board is 3:2) */
  function distance() { return Math.hypot(x - fault[0], (y - fault[1]) / 1.5); }
  function probe(nx, ny) {
    x = clamp(nx, 0, 100); y = clamp(ny, 0, 100);
    board.style.setProperty("--x", x + "%");
    board.style.setProperty("--y", y + "%");
    if (found) return;
    var d = distance(), near = clamp(d / 35, 0, 1);
    var value = 0.5 + 499.5 * near * near;
    ohms.textContent = (value < 10 ? value.toFixed(1) : Math.round(value)) + " MΩ";
    ohms.classList.toggle("low", value < 50);
    bar.style.width = Math.max(3, near * 100) + "%";
    spark.style.opacity = d < 9 ? 1 - d / 12 : 0;
    verdict.textContent = d < 9 ? "Very low. You are right on it." : d < 20 ? "The reading is falling. Keep going." : "Healthy insulation here.";
  }
  function mark() {
    if (found) return;
    tries++;
    if (distance() < 7) {
      found = true;
      board.classList.add("found");
      spark.style.opacity = 1;
      verdict.textContent = "Found it in " + tries + (tries === 1 ? " try." : " tries.") + " This unit goes back for rework.";
    } else verdict.textContent = "Not there. Follow the falling reading.";
  }
  function reset() {
    var next;
    do { next = spots[Math.floor(Math.random() * spots.length)]; } while (next === fault);
    fault = next; found = false; tries = 0;
    board.classList.remove("found");
    spark.style.left = fault[0] + "%";
    spark.style.top = fault[1] + "%";
    probe(50, 12);
    verdict.textContent = "Start probing.";
  }
  function fromPointer(e) {
    var r = board.getBoundingClientRect();
    probe((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100);
  }
  board.addEventListener("pointermove", fromPointer);
  board.addEventListener("click", function (e) { fromPointer(e); mark(); });
  board.addEventListener("keydown", function (e) {
    var moves = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] };
    if (moves[e.key]) { e.preventDefault(); probe(x + moves[e.key][0], y + moves[e.key][1]); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mark(); }
  });
  $("#again").addEventListener("click", reset);
  reset();

  /* ---------- enquiry sentence -> contact form ---------- */
  $("#order-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var rating = $("#rating").value.trim();
    var text = "We need " + $("#qty").value + " pieces of " + $("#what").value + (rating ? ", rated " + rating : "") + ".";
    location.href = "contact.html?" + new URLSearchParams({ product: $("#what").value, message: text });
  });
})();
