/* Navigation, scroll animations and the interactive sections. */
(function () {
  "use strict";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- menu ---------- */
  /* every page is listed in a side bar that slides in from the right */
  var burger = $(".burger"), nav = $(".nav");
  if (burger && nav) {
    var shade = document.createElement("div");
    shade.className = "nav-shade";
    burger.parentNode.appendChild(shade);
    var shut = document.createElement("button");
    shut.type = "button";
    shut.className = "nav-close";
    shut.setAttribute("aria-label", "Close menu");
    shut.innerHTML = "&times;";
    nav.insertBefore(shut, nav.firstChild);

    var menu = function (open) {
      nav.classList.toggle("open", open);
      shade.classList.toggle("open", open);
      document.documentElement.classList.toggle("menu-open", open);
      burger.setAttribute("aria-expanded", open);
      $$("main, .footer").forEach(function (el) { el.inert = open; });
      /* wait a moment: the bar cannot take focus while still hidden */
      setTimeout(function () { (open ? shut : burger).focus({ preventScroll: true }); }, 60);
    };
    burger.addEventListener("click", function () { menu(!nav.classList.contains("open")); });
    shut.addEventListener("click", function () { menu(false); });
    shade.addEventListener("click", function () { menu(false); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) menu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) menu(false); });
  }

  /* ---------- reveal on scroll ---------- */
  $$("[data-stagger]").forEach(function (box) {
    Array.prototype.forEach.call(box.children, function (c, i) {
      c.setAttribute("data-reveal", box.dataset.stagger || "up");
      c.style.transitionDelay = (i % 6) * 90 + "ms";
    });
  });

  function countUp(el) {
    var end = parseFloat(el.dataset.count), start = parseFloat(el.dataset.from || 0), t0 = null;
    var comma = el.dataset.plain === undefined;
    function step(t) {
      if (!t0) t0 = t;
      var p = reduced ? 1 : Math.min(1, (t - t0) / 1600);
      var v = Math.round(start + (end - start) * (1 - Math.pow(1 - p, 3)));
      el.textContent = comma ? v.toLocaleString("en-IN") : String(v);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      el.classList.add("in");
      if (el.dataset.count) countUp(el);
      io.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
  $$("[data-reveal], [data-count]").forEach(function (el) { io.observe(el); });

  /* ---------- "how it's made": scroll builds the model ---------- */
  var make = $(".make");
  var makeVariant = 0;
  function makeList() { return $$(".make-steps", make)[makeVariant]; }
  function makeCount() { return makeList().children.length; }
  function makeGo(i) {
    var n = makeCount();
    i = clamp(i, 0, n - 1);
    var range = make.offsetHeight - window.innerHeight;
    var top = make.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + range * (i + 0.9) / n, behavior: reduced ? "auto" : "smooth" });
  }
  function makeDots() {
    var dots = $(".make-dots", make);
    dots.textContent = "";
    for (var i = 0; i < makeCount(); i++) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Step " + (i + 1));
      b.addEventListener("click", makeGo.bind(null, i));
      dots.appendChild(b);
    }
  }
  var makeStep = 0;
  function makeUpdate() {
    var n = makeCount(), p = pinned(make) * n;
    var stage = $(".make-stage", make);
    makeStep = Math.min(n - 1, Math.floor(p));
    if (stage.rajsan) stage.rajsan.progressTarget = Math.min(p, n - 0.001);
    $$(".make-step", makeList()).forEach(function (s, i) { s.classList.toggle("on", i === makeStep); });
    $$(".make-dots button", make).forEach(function (d, i) {
      d.classList.toggle("on", i === makeStep);
      d.classList.toggle("done", i < makeStep);
    });
  }
  if (make) {
    makeDots();
    $$("[data-make]", make).forEach(function (b) {
      b.addEventListener("click", function () { makeGo(makeStep + +b.dataset.make); });
    });
    $$(".make-tabs button", make).forEach(function (b, i) {
      b.addEventListener("click", function () {
        makeVariant = i;
        $$(".make-tabs button", make).forEach(function (x) { x.classList.toggle("on", x === b); });
        $$(".make-steps", make).forEach(function (l, n) { l.hidden = n !== i; });
        make.style.setProperty("--steps", makeCount());
        makeDots();
        var stage = $(".make-stage", make);
        if (stage.rajsan) { stage.rajsan.show(i); stage.rajsan.progress = 0; }
        makeGo(0);
      });
    });
  }

  /* ---------- "how it's used": controls talk to the 3D scene ---------- */
  var useStage = $(".use-stage");
  function useSet(key, value) { if (useStage && useStage.rajsan) useStage.rajsan.info.set(key, value); }
  $$("[data-use]").forEach(function (el) {
    var key = el.dataset.use;
    if (el.tagName === "INPUT") el.addEventListener("input", function () { useSet(key, el.value); });
    else if (el.tagName === "BUTTON") el.addEventListener("click", function () { useSet(key, el.dataset.val); });
    else el.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      $$("button", el).forEach(function (x) { x.classList.toggle("on", x === b); });
      useSet(key, b.dataset.val);
    });
  });

  /* ---------- highlight the section being read ---------- */
  var links = $$(".subnav a");
  function subnavUpdate() {
    var current = null;
    links.forEach(function (a) {
      var t = $(a.getAttribute("href"));
      if (t && t.getBoundingClientRect().top < window.innerHeight * 0.4) current = a;
    });
    links.forEach(function (a) { a.classList.toggle("on", a === current); });
  }

  /* ---------- scroll driven effects ---------- */
  var bar = $(".progress"), header = $(".header"), toTop = $(".to-top");
  var parallax = $$("[data-parallax]");
  var explode = $(".explode");
  var ticking = false;

  /* 0 → 1 while a tall section is pinned */
  function pinned(section) {
    var r = section.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
  }

  function onScroll() {
    ticking = false;
    var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";
    header.classList.toggle("solid", y > 30);
    var building = make && make.getBoundingClientRect().top <= 0 && make.getBoundingClientRect().bottom >= window.innerHeight;
    toTop.classList.toggle("show", y > 600 && !building);
    if (!reduced) parallax.forEach(function (el) {
      el.style.transform = "translate3d(0," + y * parseFloat(el.dataset.parallax) + "px,0)";
    });
    if (explode) {
      var p = pinned(explode), stage = $("[data-model]", explode);
      var f = clamp(p < 0.8 ? p / 0.65 : (1 - p) / 0.2, 0, 1);
      if (stage && stage.rajsan) stage.rajsan.target = f;
      var steps = $$(".explode-step", explode);
      var active = Math.min(steps.length - 1, Math.floor(p * steps.length));
      steps.forEach(function (s, i) { s.classList.toggle("on", i === active); });
    }
    if (make) makeUpdate();
    if (links.length) subnavUpdate();
  }
  function queue() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  onScroll();
  document.addEventListener("rj:ready", onScroll);
  window.addEventListener("load", queue);
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); });

  /* ---------- who we serve: follow the copper line ---------- */
  var flow = $(".flow");
  if (flow) {
    var flowTabs = $$(".flow-tab", flow), flowPanels = $$(".flow-panel", flow);
    var flowPlay = $(".flow-play", flow), flowStage = $(".flow-stage", flow);
    var flowAt = 0, flowAuto = !reduced;
    var flowShow = function (i) {
      flowAt = (i + flowTabs.length) % flowTabs.length;
      flowTabs.forEach(function (t, n) {
        t.classList.toggle("on", n === flowAt);
        t.setAttribute("aria-selected", n === flowAt);
        t.tabIndex = n === flowAt ? 0 : -1;
      });
      flowPanels.forEach(function (p, n) { p.classList.toggle("on", n === flowAt); });
      flow.style.setProperty("--at", flowAt / (flowTabs.length - 1));
    };
    var flowSetAuto = function (on) {
      flowAuto = on;
      flow.classList.toggle("auto", on);
      flowPlay.textContent = on ? "Pause" : "Play";
    };
    flowTabs.forEach(function (t, i) {
      t.addEventListener("click", function () { flowSetAuto(false); flowShow(i); });
      t.addEventListener("keydown", function (e) {
        var move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!move) return;
        e.preventDefault();
        flowSetAuto(false);
        flowShow(flowAt + move);
        flowTabs[flowAt].focus();
      });
    });
    /* the ring around the active circle is the clock */
    flow.addEventListener("animationend", function (e) { if (e.animationName === "flowTimer") flowShow(flowAt + 1); });
    flowPlay.addEventListener("click", function () { flowSetAuto(!flowAuto); });
    flowPlay.hidden = reduced;
    flowStage.addEventListener("mouseenter", function () { flow.classList.add("hold"); });
    flowStage.addEventListener("mouseleave", function () { flow.classList.remove("hold"); });
    flowStage.addEventListener("focusin", function () { flow.classList.add("hold"); });
    flowStage.addEventListener("focusout", function () { flow.classList.remove("hold"); });
    new IntersectionObserver(function (e) {
      flow.classList.toggle("live", e[0].isIntersecting);
      if (e[0].isIntersecting) flow.classList.add("seen");
    }, { threshold: 0.25 }).observe(flowStage);
    flowSetAuto(flowAuto);
    flowShow(0);
  }

  /* ---------- product list: point at a name to see the product ---------- */
  $$(".v-showcase").forEach(function (box) {
    var items = $$(".item", box);
    var show = function (it) { items.forEach(function (x) { x.classList.toggle("on", x === it); }); };
    items.forEach(function (it) {
      var h = $("h3", it), b;
      if (it.tagName !== "A") {
        b = document.createElement("button");
        b.type = "button";
        b.className = "pick";
        while (h.firstChild) b.appendChild(h.firstChild);
        h.appendChild(b);
      }
      it.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") show(it); });
      it.addEventListener("focusin", function () { show(it); });
      it.addEventListener("click", function () { show(it); });
    });
    box.classList.add("ready");
    show(items[0]);
  });

  /* ---------- filters (products, machinery) ---------- */
  $$("[data-filter-group]").forEach(function (bar) {
    var target = $(bar.dataset.filterGroup);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      $$("button", bar).forEach(function (x) { x.classList.toggle("on", x === b); });
      $$("[data-cat]", target).forEach(function (item) {
        item.hidden = b.dataset.filter !== "all" && item.dataset.cat.split(" ").indexOf(b.dataset.filter) < 0;
        item.classList.add("in");
      });
    });
  });

  /* ---------- transformer turns-ratio calculator ---------- */
  var turns = $("#turnsCalc");
  if (turns) {
    var tc = function () {
      var vp = +$("#vp").value, np = +$("#np").value, ns = +$("#ns").value;
      var vs = vp * ns / np;
      $("#vpOut").textContent = vp + " V";
      $("#npOut").textContent = np;
      $("#nsOut").textContent = ns;
      $("#vsOut").textContent = vs.toFixed(1) + " V";
      $("#ratioOut").textContent = (np / ns).toFixed(2) + " : 1 — " + (vs < vp ? "step-down" : vs > vp ? "step-up" : "isolation");
    };
    turns.addEventListener("input", tc);
    tc();
  }

  /* ---------- CT secondary current ---------- */
  var ct = $("#ctCalc");
  if (ct) {
    var cc = function () {
      var rated = +$("#ctRatio").value, sec = +$("#ctSec").value;
      var load = +$("#ctLoad").value / 100;
      $("#ctLoadOut").textContent = Math.round(load * 100) + " %";
      $("#ctPri").textContent = (rated * load).toFixed(1) + " A";
      $("#ctOut").textContent = (sec * load).toFixed(2) + " A";
      $("#ctMeter").style.width = clamp(load / 1.2 * 100, 0, 100) + "%";
    };
    ct.addEventListener("input", cc);
    cc();
  }

  /* ---------- canvas helpers ---------- */
  function scope(canvas, draw) {
    var ctx = canvas.getContext("2d"), visible = false, t = 0;
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(canvas);
    (function loop() {
      requestAnimationFrame(loop);
      if (!visible) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255,255,255,.08)";
      ctx.lineWidth = 1;
      for (var x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (var y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      if (!reduced) t += 0.016;
      draw(ctx, w, h, t);
    })();
  }
  function wave(ctx, w, color, fn) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (var x = 0; x <= w; x += 2) x ? ctx.lineTo(x, fn(x / w)) : ctx.moveTo(x, fn(0));
    ctx.stroke();
  }

  /* ---------- choke: ripple smoothing and reactance ---------- */
  var ripple = $("#rippleScope");
  if (ripple) {
    var lv = $("#inductance"), fv = $("#freq");
    var chokeCalc = function () {
      var L = +lv.value / 1000, f = +fv.value;
      $("#lOut").textContent = lv.value + " mH";
      $("#fOut").textContent = f + " Hz";
      $("#xlOut").textContent = (2 * Math.PI * f * L).toFixed(2) + " Ω";
    };
    lv.addEventListener("input", chokeCalc);
    fv.addEventListener("input", chokeCalc);
    chokeCalc();
    scope(ripple, function (ctx, w, h, t) {
      var smooth = 1 / (1 + (+lv.value) / 25);
      var noise = function (x) { return Math.sin(x * 90 + t * 9) * 0.55 + Math.sin(x * 147 - t * 13) * 0.45; };
      wave(ctx, w, "#ff6a5a", function (x) { return h * 0.3 + (Math.sin(x * 12 - t * 3) * 0.6 + noise(x) * 0.5) * h * 0.18; });
      wave(ctx, w, "#5be49b", function (x) { return h * 0.75 + (Math.sin(x * 12 - t * 3) * 0.6 + noise(x) * 0.5 * smooth) * h * 0.18; });
      ctx.fillStyle = "#cfc8e8";
      ctx.font = "13px Inter, sans-serif";
      ctx.fillText("Before the choke", 12, 20);
      ctx.fillText("After the choke", 12, h - 10);
    });
  }

  /* ---------- stabilizer simulation ---------- */
  var stab = $("#stabScope");
  if (stab) {
    var vin = $("#vin"), auto = $("#vAuto"), shown = +vin.value;
    vin.addEventListener("input", function () { auto.checked = false; });
    scope(stab, function (ctx, w, h, t) {
      if (auto.checked && !reduced) vin.value = Math.round(220 + Math.sin(t * 0.9) * 40 + Math.sin(t * 2.3) * 15);
      shown += (+vin.value - shown) * 0.15;
      var diff = 230 - shown;
      $("#vinOut").textContent = Math.round(shown) + " V";
      $("#voutOut").textContent = "230 V";
      $("#servoOut").textContent = Math.abs(diff) < 3 ? "Holding" : diff > 0 ? "Boosting +" + Math.round(diff) + " V" : "Bucking −" + Math.round(-diff) + " V";
      var amp = h * 0.2 / 270;
      wave(ctx, w, "#ff6a5a", function (x) { return h * 0.28 - Math.sin(x * 25 - t * 6) * shown * amp; });
      wave(ctx, w, "#5be49b", function (x) { return h * 0.74 - Math.sin(x * 25 - t * 6) * 230 * amp; });
      ctx.fillStyle = "#cfc8e8";
      ctx.font = "13px Inter, sans-serif";
      ctx.fillText("Incoming supply", 12, 20);
      ctx.fillText("Stabilized output", 12, h - 10);
    });
  }

  /* ---------- test sequence stepper ---------- */
  var seq = $("#testRun");
  if (seq) {
    var timer = null;
    seq.addEventListener("click", function () {
      var rows = $$("#testList li"), i = 0;
      clearTimeout(timer);
      rows.forEach(function (r) { r.className = ""; });
      $("#testState").textContent = "Running…";
      (function next() {
        if (i > 0) rows[i - 1].className = "done";
        if (i === rows.length) { $("#testState").textContent = "Demo sequence complete"; return; }
        rows[i++].className = "run";
        timer = setTimeout(next, 900);
      })();
    });
  }

  /* ---------- enquiry form → visitor's mail app ---------- */
  var form = $("#enquiry");
  if (form) {
    /* the questions that matter for each product: [key, label, choices or example] */
    var PHASE = ["phase", "Phase", ["Single phase", "Three phase"]], QTY = ["qty", "Quantity", "Number of pieces"];
    var SPEC = {
      "Transformer": [PHASE, ["cooling", "Cooling", ["Air cooled", "Oil cooled", "Not sure"]], ["vin", "Input voltage", "e.g. 415 V, 50 Hz"], ["vout", "Output voltage", "e.g. 110 V"], ["rating", "Rating", "VA, kVA or amps"], QTY],
      "Current/Potential Transformer": [["type", "Type", ["Current transformer", "Potential transformer, 1 phase", "Potential transformer, 3 phase"]], ["ratio", "Ratio", "e.g. 200/5 A"], ["burden", "Burden", "VA"], ["accuracy", "Accuracy class", "e.g. 1.0"], ["voltage", "System voltage", "V"], QTY],
      "Choke": [PHASE, ["inductance", "Inductance", "mH"], ["current", "Current", "A"], ["voltage", "Voltage", "V"], ["frequency", "Frequency", "Hz"], QTY],
      "Stabilizer/CVT": [["type", "Type", ["Servo stabilizer", "CVT", "Not sure"]], PHASE, ["load", "Load", "kVA"], ["range", "Supply voltage range", "e.g. 170 to 270 V"], ["vout", "Output voltage", "e.g. 230 V"], QTY],
      "H.V. Tester/Test Bench": [["unit", "Product to be tested", "e.g. transformers"], ["voltage", "Test voltage", "kV"], ["current", "Current range", "mA"], ["tests", "Tests to perform", "e.g. H.V., insulation"], ["stations", "Number of stations", "e.g. 1"], QTY]
    };
    var product = $("#product"), specBox = $("#specFields");
    var query = new URLSearchParams(location.search), extra = [];

    var specShow = function () {
      specBox.textContent = "";
      (SPEC[product.value] || []).forEach(function (f) {
        var wrap = document.createElement("div"), label = document.createElement("label"), input;
        wrap.className = "field";
        label.htmlFor = "spec-" + f[0];
        label.textContent = f[1];
        if (Array.isArray(f[2])) {
          input = document.createElement("select");
          [""].concat(f[2]).forEach(function (v) { input.add(new Option(v || "Choose…", v)); });
        } else {
          input = document.createElement("input");
          input.type = "text";
          input.placeholder = f[2];
        }
        input.id = "spec-" + f[0];
        input.dataset.label = f[1];
        wrap.appendChild(label);
        wrap.appendChild(input);
        specBox.appendChild(wrap);
      });
    };

    /* details filled in on the product, calculator and production line pages */
    $$("option", product).forEach(function (o) { if (o.value === query.get("product")) o.selected = true; });
    specShow();
    query.forEach(function (value, key) {
      if (key === "product" || key === "message") return;
      var input = $("#spec-" + key.replace(/[^a-z]/g, ""));
      if (input) input.value = value;
      else if (key === "qty" || key === "rating") extra.push((key === "qty" ? "Quantity: " : "Rating: ") + value);
    });
    $("#message").value = [query.get("message")].concat(extra).filter(Boolean).join("\n");
    product.addEventListener("change", specShow);

    var message = function () {
      var d = new FormData(form);
      var lines = ["Name: " + d.get("name"), "Company: " + (d.get("company") || "-"), "Phone: " + d.get("phone"), "Product: " + d.get("product")];
      $$("input, select", specBox).forEach(function (el) { if (el.value) lines.push(el.dataset.label + ": " + el.value); });
      return lines.join("\n") + (d.get("message") ? "\n\n" + d.get("message") : "");
    };
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      location.href = "mailto:rajsandigitronics@yahoo.com?subject=" +
        encodeURIComponent("Enquiry: " + product.value) + "&body=" + encodeURIComponent(message());
      $("#formNote").textContent = "Your email app should now open with the enquiry filled in. Press Send there to deliver it.";
    });
    $("#viaWhatsApp").addEventListener("click", function () {
      if (!form.reportValidity()) return;
      window.open("https://wa.me/919824298800?text=" + encodeURIComponent(message()), "_blank", "noopener");
    });
  }

  /* ---------- quick contact buttons ---------- */
  var dock = document.createElement("nav");
  dock.className = "dock";
  dock.setAttribute("aria-label", "Quick contact");
  dock.innerHTML = [
    ["https://wa.me/919824298800", "chat", "WhatsApp", ' target="_blank" rel="noopener"'],
    ["tel:+919824298800", "phone", "Call", ""],
    ["contact.html#enquiry", "requirement", "Get a quote", ""]
  ].map(function (b) {
    return '<a href="' + b[0] + '"' + b[3] + ' title="' + b[2] + '"><img src="images/icons/' + b[1] + '.svg" alt="" width="30" height="30"><span>' + b[2] + "</span></a>";
  }).join("");
  document.body.appendChild(dock);

  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
