/* Size calculator: transformer rating and stabilizer load sheet. */
(function () {
  "use strict";
  var $ = function (s) { return document.getElementById(s); };
  var SIZES = [25, 50, 100, 150, 200, 250, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500,
    10000, 15000, 20000, 25000, 30000, 40000, 50000, 63000, 75000, 100000, 125000, 150000,
    160000, 200000, 250000, 315000, 400000, 500000];
  var MAX = SIZES[SIZES.length - 1];

  function nextSize(va) {
    for (var i = 0; i < SIZES.length; i++) if (SIZES[i] >= va - 0.001) return SIZES[i];
    return null;
  }
  function round(n) { return Math.round(n * 100) / 100; }
  function va(n) { return n >= 1000 ? round(n / 1000) + " kVA" : round(n) + " VA"; }
  function enquiry(params) { return "contact.html?" + new URLSearchParams(params).toString() + "#enquiry"; }

  /* ---------- transformer ---------- */
  function transformer() {
    var three = $("sPhase").value === "3", by = $("sBy").value;
    var vin = +$("sVin").value, vout = +$("sVout").value, load = +$("sLoad").value;
    var pf = +$("sPf").value, margin = +$("sMargin").value;
    var k = three ? Math.sqrt(3) : 1;
    $("sUnit").textContent = by === "a" ? "A" : by === "va" ? "VA" : "W";
    $("sPfBox").hidden = by !== "w";
    $("sMarginOut").textContent = margin + " %";

    var loadVa = by === "a" ? k * vout * load : by === "va" ? load : load / pf;
    var ok = vin > 0 && vout > 0 && loadVa > 0 && isFinite(loadVa) && (by !== "w" || (pf > 0 && pf <= 1));
    var spare = loadVa * (1 + margin / 100);
    var size = ok ? nextSize(spare) : null;

    $("sSize").textContent = size ? va(size) : ok ? "Over 500 kVA" : "–";
    $("sVa").textContent = ok ? va(loadVa) : "–";
    $("sSpare").textContent = ok ? va(spare) : "–";
    $("sIout").textContent = size ? round(size / (k * vout)) + " A" : "–";
    $("sIin").textContent = size ? round(size / (k * vin)) + " A" : "–";
    $("sNote").textContent = !ok ? "Enter the voltages and the load to see a rating."
      : !size ? "This is above our certified range of " + va(MAX) + ". Please call us."
      : "Currents are approximate and leave out losses.";

    $("sSend").href = ok ? enquiry({
      product: "Transformer",
      phase: three ? "Three phase" : "Single phase",
      vin: vin + " V",
      vout: vout + " V",
      rating: size ? va(size) : va(spare)
    }) : "contact.html#enquiry";
  }
  $("sizeForm").addEventListener("input", transformer);
  $("sizeForm").addEventListener("submit", function (e) { e.preventDefault(); });
  transformer();

  /* ---------- stabilizer load sheet ---------- */
  var rows = $("loadRows");
  function addRow(name, each, qty, motor) {
    var row = document.createElement("div");
    row.className = "load-row";
    row.innerHTML = '<input type="text" class="l-name" aria-label="Equipment" placeholder="Equipment">' +
      '<input type="number" class="l-va" aria-label="VA each" min="0" inputmode="decimal" placeholder="VA">' +
      '<input type="number" class="l-qty" aria-label="Quantity" min="0" inputmode="numeric">' +
      '<label class="l-motor"><input type="checkbox"><span>Motor</span></label>' +
      '<button type="button" class="l-del" aria-label="Remove this line">&times;</button>';
    row.querySelector(".l-name").value = name;
    row.querySelector(".l-va").value = each;
    row.querySelector(".l-qty").value = qty;
    row.querySelector(".l-motor input").checked = motor;
    rows.appendChild(row);
  }
  function loads() {
    var factor = +$("startFactor").value, run = 0, biggest = 0, lines = [];
    $("startOut").textContent = factor + " ×";
    Array.prototype.forEach.call(rows.children, function (row) {
      var name = row.querySelector(".l-name").value.trim() || "Equipment";
      var each = +row.querySelector(".l-va").value, qty = +row.querySelector(".l-qty").value;
      var motor = row.querySelector(".l-motor input").checked;
      if (!(each > 0 && qty > 0)) return;
      run += each * qty;
      if (motor) biggest = Math.max(biggest, each);
      lines.push(qty + " x " + name + ", " + each + " VA" + (motor ? " (motor)" : ""));
    });
    var peak = run + biggest * (factor - 1);
    var size = run > 0 ? nextSize(peak * 1.2) : null;
    $("lRun").textContent = run ? va(run) : "–";
    $("lPeak").textContent = run ? va(peak) : "–";
    $("lSize").textContent = size ? va(size) : run ? "Call us" : "–";
    $("lSend").href = run ? enquiry({
      product: "Stabilizer/CVT",
      phase: $("lPhase").value,
      load: size ? va(size) : va(peak),
      message: "Load list:\n" + lines.join("\n") + "\nRunning load: " + va(run)
    }) : "contact.html#enquiry";
  }
  var sheet = rows.parentNode;
  sheet.addEventListener("input", loads);
  sheet.addEventListener("change", loads);
  sheet.addEventListener("click", function (e) {
    var del = e.target.closest(".l-del");
    if (!del) return;
    del.parentNode.remove();
    loads();
    $("loadAdd").focus();
  });
  $("loadAdd").addEventListener("click", function () {
    addRow("", "", 1, false);
    rows.lastChild.querySelector(".l-name").focus();
  });
  addRow("Motor", 1500, 1, true);
  addRow("Lights and controls", 100, 5, false);
  loads();
})();
