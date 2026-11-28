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
    /* Soft area fill under the line, so the shape reads at a glance. */
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = color || '#1e4e79';
    ctx.beginPath();
    points.forEach(function (p, pi) {
      if (pi === 0) ctx.moveTo(xAt(pi), yAt(p.value));
      else ctx.lineTo(xAt(pi), yAt(p.value));
    });
    ctx.lineTo(xAt(points.length - 1), padT + plotH);
    ctx.lineTo(xAt(0), padT + plotH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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

  /* Sparkline: a small line chart for KPI cards. values are the yearly
   * figures; the last point is drawn in the accent colour. Reads the
   * canvas's displayed size so it fits the card it sits in. */
  function drawSparkline(canvas, values, color) {
    var W = canvas.clientWidth || 240;
    var H = canvas.clientHeight || 36;
    if (W < 40 || H < 10) { W = 240; H = 36; }
    var ctx = setupCanvas(canvas, W, H);
    ctx.clearRect(0, 0, W, H);
    var minVal = Math.min.apply(null, values);
    var maxVal = Math.max.apply(null, values);
    if (maxVal - minVal < 1e-9) { maxVal = minVal + 1; }
    var pad = (maxVal - minVal) * 0.15;
    minVal -= pad;
    maxVal += pad;
    var padL = 3, padR = 3, padT = 4, padB = 4;
    var xAt = function (i) { return padL + ((W - padL - padR) * i) / (values.length - 1); };
    var yAt = function (v) { return padT + (H - padT - padB) - ((v - minVal) / (maxVal - minVal)) * (H - padT - padB); };
    ctx.strokeStyle = color || '#1e4e79';
    ctx.lineWidth = 1.8;
    /* Soft area fill under the sparkline, matching the big line charts. */
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = color || '#1e4e79';
    ctx.beginPath();
    values.forEach(function (v, i) {
      if (i === 0) ctx.moveTo(xAt(i), yAt(v));
      else ctx.lineTo(xAt(i), yAt(v));
    });
    ctx.lineTo(xAt(values.length - 1), H - padB);
    ctx.lineTo(xAt(0), H - padB);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    values.forEach(function (v, i) {
      if (i === 0) ctx.moveTo(xAt(i), yAt(v));
      else ctx.lineTo(xAt(i), yAt(v));
    });
    ctx.stroke();
    ctx.lineWidth = 1;
    var li = values.length - 1;
    ctx.beginPath();
    ctx.arc(xAt(li), yAt(values[li]), 3, 0, Math.PI * 2);
    ctx.fillStyle = '#b42318';
    ctx.fill();
  }

  /* Combo chart: bars for one series, a line for another, on one shared
   * % axis. bars: [{label, value}] (negative bars are drawn red);
   * line: [{label, value}] with the same labels. */
  function drawCombo(canvas, bars, line, unit, barLabel, lineLabel) {
    var W = 640, H = 300;
    var ctx = setupCanvas(canvas, W, H);
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 20, padT = 34, padB = 34;
    var allVals = bars.map(function (b) { return b.value; }).concat(line.map(function (p) { return p.value; }));
    var minVal = Math.min.apply(null, allVals.concat([0]));
    var maxVal = Math.max.apply(null, allVals.concat([0]));
    var pad = (maxVal - minVal) * 0.12 || 1;
    minVal -= pad;
    maxVal += pad;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var slotW = plotW / bars.length;
    var xAt = function (i) { return padL + slotW * i + slotW / 2; };
    var yAt = function (v) { return padT + plotH - ((v - minVal) / (maxVal - minVal)) * plotH; };
    var yZero = yAt(0);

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
      /* Percent is a suffix ("6.8%"), not a prefix. */
      ctx.fillText(Number(val.toFixed(1)).toLocaleString('en-US') + unit, padL - 8, y);
    }
    /* zero line, darker so negative bars read clearly */
    ctx.strokeStyle = '#b6ad99';
    ctx.beginPath();
    ctx.moveTo(padL, yZero);
    ctx.lineTo(W - padR, yZero);
    ctx.stroke();

    var barW = Math.min(56, slotW * 0.55);
    bars.forEach(function (b, bi) {
      var y = b.value >= 0 ? yAt(b.value) : yZero;
      var h = Math.abs(yAt(b.value) - yZero);
      ctx.fillStyle = b.value < 0 ? '#b42318' : '#1e4e79';
      ctx.fillRect(xAt(bi) - barW / 2, y, barW, h);
      ctx.fillStyle = INK;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = b.value >= 0 ? 'bottom' : 'top';
      ctx.fillText((b.value > 0 ? '+' : '') + b.value.toFixed(1) + unit, xAt(bi), b.value >= 0 ? y - 4 : y + h + 4);
      ctx.fillStyle = INK;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(b.label, xAt(bi), padT + plotH + 8);
    });

    ctx.strokeStyle = '#b42318';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    line.forEach(function (p, pi) {
      if (pi === 0) ctx.moveTo(xAt(pi), yAt(p.value));
      else ctx.lineTo(xAt(pi), yAt(p.value));
    });
    ctx.stroke();
    ctx.lineWidth = 1;
    line.forEach(function (p, pi) {
      ctx.beginPath();
      ctx.arc(xAt(pi), yAt(p.value), 4, 0, Math.PI * 2);
      ctx.fillStyle = '#b42318';
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(xAt(pi), yAt(p.value), 1.6, 0, Math.PI * 2);
      ctx.fill();
    });

    /* legend */
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#1e4e79';
    ctx.fillRect(padL, 8, 12, 12);
    ctx.fillStyle = INK;
    ctx.fillText(barLabel, padL + 18, 14);
    ctx.strokeStyle = '#b42318';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padL + 190, 14);
    ctx.lineTo(padL + 214, 14);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(padL + 202, 14, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#b42318';
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(lineLabel, padL + 220, 14);
  }

  /* Multi-series line chart: several series on one shared axis, with a
   * legend on top. series: [{label, values, color}]; every series has one
   * value per x label. Dots are drawn for every point; value labels only
   * at highlightIndex, so three close lines stay readable. */
  function drawMultiLine(canvas, labels, series, unit, highlightIndex) {
    var W = 640, H = 300;
    var ctx = setupCanvas(canvas, W, H);
    ctx.clearRect(0, 0, W, H);
    var padL = 58, padR = 20, padT = 34, padB = 34;
    var vals = [];
    series.forEach(function (s) { vals = vals.concat(s.values); });
    var minVal = Math.min.apply(null, vals);
    var maxVal = Math.max.apply(null, vals);
    if (maxVal - minVal < 1e-9) { maxVal = minVal + 1; }
    var pad = (maxVal - minVal) * 0.15;
    minVal -= pad;
    maxVal += pad;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var xAt = function (i) { return padL + (plotW * i) / (labels.length - 1); };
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

    /* legend, top left */
    var lx = padL;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '13px system-ui, sans-serif';
    series.forEach(function (s) {
      ctx.fillStyle = s.color;
      ctx.fillRect(lx, 8, 12, 12);
      ctx.fillStyle = INK;
      ctx.fillText(s.label, lx + 18, 14);
      lx += 18 + ctx.measureText(s.label).width + 22;
    });

    series.forEach(function (s) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      s.values.forEach(function (v, pi) {
        if (pi === 0) ctx.moveTo(xAt(pi), yAt(v));
        else ctx.lineTo(xAt(pi), yAt(v));
      });
      ctx.stroke();
      ctx.lineWidth = 1;
      s.values.forEach(function (v, pi) {
        var hot = pi === highlightIndex;
        ctx.beginPath();
        ctx.arc(xAt(pi), yAt(v), hot ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = hot ? '#b42318' : s.color;
        ctx.fill();
      });
    });

    /* Value labels only at the highlighted year, one per series, stacked
     * above their dots so they cannot collide. */
    if (highlightIndex >= 0 && highlightIndex < labels.length) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.font = '700 12px system-ui, sans-serif';
      series.forEach(function (s) {
        var v = s.values[highlightIndex];
        ctx.fillStyle = INK;
        ctx.fillText(unit + Number(v.toFixed(1)).toLocaleString('en-US'), xAt(highlightIndex), yAt(v) - 8);
      });
    }
    ctx.fillStyle = INK;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    labels.forEach(function (label, i) {
      ctx.fillText(label, xAt(i), padT + plotH + 8);
    });
  }

  window.JapanCharts = {
    drawDonut: drawDonut,
    drawBars: drawBars,
    drawGroupedBars: drawGroupedBars,
    drawLine: drawLine,
    drawMultiLine: drawMultiLine,
    drawSparkline: drawSparkline,
    drawCombo: drawCombo
  };
})();
