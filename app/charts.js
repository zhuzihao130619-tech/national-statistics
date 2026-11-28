/* Japan in Numbers — charts.
 * Small hand-drawn canvas charts (donut, bars, grouped bars, line).
 * No chart library, no network. Every number that matters also appears as
 * HTML next to the canvas, so the page reads even if the canvas is ignored.
 */
'use strict';

(function () {
  var INK = '#1f2937';
  var MUTED = '#6b7280';
  var GRID = '#e5e0d5';

  function setupCanvas(canvas, cssWidth, cssHeight) {
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    /* No inline size: the stylesheet decides the displayed size, so a wide
     * chart shrinks to its card instead of forcing the page wider. */
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* slices: [{label, value, color}]. Donut with a hole and a centre label. */
  function drawDonut(canvas, slices, centerLabel, centerSub) {
    var W = 220, H = 220;
    var ctx = setupCanvas(canvas, W, H);
    var total = slices.reduce(function (sum, s) { return sum + s.value; }, 0);
    var cx = W / 2, cy = H / 2, rOuter = 100, rInner = 62;
    ctx.clearRect(0, 0, W, H);
    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.fillStyle = GRID;
      ctx.fill();
    } else {
      var start = -Math.PI / 2;
      slices.forEach(function (s) {
        if (s.value <= 0) return;
        var angle = (s.value / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rOuter, start, start + angle);
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.fill();
        start += angle;
      });
    }
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(centerLabel, cx, cy - 10);
    ctx.fillStyle = MUTED;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(centerSub, cx, cy + 11);
  }

  /* bars: [{label, value, color?}]. One bar per entry, value labels on top. */
  function drawBars(canvas, bars, unit) {
    var W = 640, H = 300;
    var ctx = setupCanvas(canvas, W, H);
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 14, padT = 30, padB = 34;
    var maxVal = 0;
    bars.forEach(function (b) { maxVal = Math.max(maxVal, b.value); });
    if (maxVal <= 0) maxVal = 1;
    var step = Math.pow(10, Math.floor(Math.log10(maxVal)));
    maxVal = Math.ceil(maxVal / step) * step;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    ctx.strokeStyle = GRID;
    ctx.fillStyle = MUTED;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var i = 0; i <= 4; i++) {
      var y = padT + (plotH * i) / 4;
      var val = maxVal * (1 - i / 4);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText(unit + Math.round(val).toLocaleString('en-US'), padL - 8, y);
    }

    var slotW = plotW / bars.length;
    var barW = Math.min(64, slotW * 0.6);
    bars.forEach(function (b, bi) {
      var h = (b.value / maxVal) * plotH;
      var x = padL + slotW * bi + (slotW - barW) / 2;
      var y = padT + plotH - h;
      ctx.fillStyle = b.color || '#1e4e79';
      ctx.fillRect(x, y, barW, h);
      ctx.fillStyle = INK;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(unit + b.value.toFixed(1), x + barW / 2, y - 4);
      ctx.fillStyle = INK;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(b.label, x + barW / 2, padT + plotH + 8);
    });
  }

  /* groups: [{label, a, b}] with a/b the two series. Two bars per group. */
  function drawGroupedBars(canvas, groups, unit, labelA, labelB, colorA, colorB) {
    var W = 640, H = 300;
    var ctx = setupCanvas(canvas, W, H);
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 14, padT = 30, padB = 34;
    var maxVal = 0;
    groups.forEach(function (g) { maxVal = Math.max(maxVal, g.a, g.b); });
    if (maxVal <= 0) maxVal = 1;
    var step = Math.pow(10, Math.floor(Math.log10(maxVal)));
    maxVal = Math.ceil(maxVal / step) * step;
    var plotW = W - padL - padR, plotH = H - padT - padB;

    ctx.strokeStyle = GRID;
    ctx.fillStyle = MUTED;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var i = 0; i <= 4; i++) {
      var y = padT + (plotH * i) / 4;
      var val = maxVal * (1 - i / 4);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText(unit + Math.round(val).toLocaleString('en-US'), padL - 8, y);
    }

    var groupW = plotW / groups.length;
    var barW = Math.min(40, groupW / 3.2);
    groups.forEach(function (g, gi) {
      var gx = padL + groupW * gi + groupW / 2;
      var bars = [
        { value: g.a, color: colorA },
        { value: g.b, color: colorB }
      ];
      bars.forEach(function (b, bi) {
        var h = (b.value / maxVal) * plotH;
        var x = gx - barW - 3 + bi * (barW + 6);
        var y = padT + plotH - h;
        ctx.fillStyle = b.color;
        ctx.fillRect(x, y, barW, h);
      });
      ctx.fillStyle = INK;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(g.label, gx, padT + plotH + 8);
    });

    /* legend */
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = colorA;
    ctx.fillRect(padL, 8, 12, 12);
    ctx.fillStyle = INK;
    ctx.fillText(labelA, padL + 18, 14);
    ctx.fillStyle = colorB;
    ctx.fillRect(padL + 92, 8, 12, 12);
    ctx.fillStyle = INK;
    ctx.fillText(labelB, padL + 110, 14);
  }

  /* points: [{label, value}]. Line with dots; the point at highlightIndex
   * is drawn larger and in the accent colour. */
  function drawLine(canvas, points, unit, highlightIndex, color) {
    var W = 640, H = 300;
    var ctx = setupCanvas(canvas, W, H);
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 20, padT = 30, padB = 34;
    var vals = points.map(function (p) { return p.value; });
    var minVal = Math.min.apply(null, vals);
    var maxVal = Math.max.apply(null, vals);
    if (maxVal - minVal < 1e-9) { maxVal = minVal + 1; }
    var pad = (maxVal - minVal) * 0.15;
    minVal -= pad;
    maxVal += pad;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var xAt = function (i) { return padL + (plotW * i) / (points.length - 1); };
    var yAt = function (v) { return padT + plotH - ((v - minVal) / (maxVal - minVal)) * plotH; };

    ctx.strokeStyle = GRID;
    ctx.fillStyle = MUTED;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var i = 0; i <= 4; i++) {
      var y = padT + (plotH * i) / 4;
      var val = maxVal - (maxVal - minVal) * (i / 4);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillText(unit + Number(val.toFixed(1)).toLocaleString('en-US'), padL - 8, y);
    }

    ctx.strokeStyle = color || '#1e4e79';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    points.forEach(function (p, pi) {
      if (pi === 0) ctx.moveTo(xAt(pi), yAt(p.value));
      else ctx.lineTo(xAt(pi), yAt(p.value));
    });
    ctx.stroke();
    ctx.lineWidth = 1;

    points.forEach(function (p, pi) {
      var hot = pi === highlightIndex;
      ctx.beginPath();
      ctx.arc(xAt(pi), yAt(p.value), hot ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = hot ? '#b42318' : (color || '#1e4e79');
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = (hot ? '700 ' : '') + '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(unit + Number(p.value.toFixed(1)).toLocaleString('en-US'), xAt(pi), yAt(p.value) - 8);
      ctx.fillStyle = INK;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(p.label, xAt(pi), padT + plotH + 8);
    });
  }

  window.JapanCharts = {
    drawDonut: drawDonut,
    drawBars: drawBars,
    drawGroupedBars: drawGroupedBars,
    drawLine: drawLine
  };
})();
