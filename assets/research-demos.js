/* Research illustrations for Xicheng Zeng's academic portfolio.
 * All data below are synthetic. No model API, external data or tracking is used.
 * This file intentionally remains dependency-free and can be opened offline.
 */
(function () {
  'use strict';

  var chinese = typeof document !== 'undefined' && /^zh(?:-|$)/i.test(document.documentElement.lang || '');
  function loc(en, zh) { return chinese ? zh : en; }
  function phr(en, zh, values) {
    return loc(en, zh).replace(/\{(\w+)\}/g, function (_, key) { return String(values[key]); });
  }
  function readState(kind) {
    try { return JSON.parse(sessionStorage.getItem('xicheng-research-demo-v1:' + kind) || 'null'); } catch (_) { return null; }
  }
  function writeState(kind, state) {
    try { sessionStorage.setItem('xicheng-research-demo-v1:' + kind, JSON.stringify(state)); } catch (_) { /* Storage can be disabled. The demos still work. */ }
  }
  var sequence = 0;
  var svgNS = 'http://www.w3.org/2000/svg';
  var palette = { ink: '#162c35', muted: '#596c72', green: '#286450', blue: '#52748c', rust: '#a04b3a', line: '#dce4e1', band: '#e1eee6' };
  var number = function (value, digits) { return Number(value).toFixed(digits === undefined ? 2 : digits); };
  var signed = function (value, digits) { return (value > 0 ? '+' : value < 0 ? '−' : '') + number(Math.abs(value), digits); };
  var percent = function (value) { return number(value * 100, 1) + '%'; };

  function gaussianData() {
    var seed = 92817;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return (seed + 0.5) / 4294967296;
    }
    function normal() { return Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random()); }
    var offsets = { 8: 3.1, 21: -3.5, 39: 3.4, 52: -3.5, 64: 3.2, 77: -3.7, 92: 3.0, 106: -3.5, 120: 3.6, 132: -3.1, 148: 3.5, 163: -3.8, 174: 3.1 };
    return Array.from({ length: 300 }, function (_, i) {
      var context = Math.floor(i / 15) % 2;
      var testIndex = i - 120;
      var anomaly = i >= 120 && Object.prototype.hasOwnProperty.call(offsets, testIndex) ? 1 : 0;
      return { t: i, context: context, anomaly: anomaly, value: (context ? 7 : 2) + (context ? 0.85 : 0.55) * normal() + (anomaly ? offsets[testIndex] : 0) };
    });
  }

  function normalFit(rows) {
    var mean = rows.reduce(function (sum, row) { return sum + row.value; }, 0) / rows.length;
    var sd = Math.sqrt(rows.reduce(function (sum, row) { return sum + Math.pow(row.value - mean, 2); }, 0) / rows.length);
    return { mean: mean, sd: sd };
  }

  function makeContextExperiment() {
    var data = gaussianData();
    var train = data.slice(0, 120);
    var test = data.slice(120);
    var pooled = normalFit(train);
    var contexts = [0, 1].map(function (c) { return normalFit(train.filter(function (row) { return row.context === c; })); });
    function reference(mode, row) { return mode === 'pooled' ? pooled : contexts[row.context]; }
    function score(mode, row) { var r = reference(mode, row); return Math.abs(row.value - r.mean) / r.sd; }
    var ranking = {};
    ['pooled', 'contextual'].forEach(function (mode) {
      ranking[mode] = test.map(function (row, i) { return { i: i, score: score(mode, row), anomaly: row.anomaly }; }).sort(function (a, b) { return b.score - a.score || a.i - b.i; });
    });
    var positiveCount = test.reduce(function (sum, row) { return sum + row.anomaly; }, 0);
    function evaluate(mode, budget) {
      var hits = 0;
      var ap = 0;
      ranking[mode].forEach(function (row, i) { if (row.anomaly) { hits += 1; ap += hits / (i + 1); } });
      var selected = ranking[mode].slice(0, budget);
      var truePositives = selected.reduce(function (sum, row) { return sum + row.anomaly; }, 0);
      return { ap: ap / positiveCount, precision: truePositives / budget, recall: truePositives / positiveCount, falseAlarms: budget - truePositives, truePositives: truePositives, selected: new Set(selected.map(function (row) { return row.i; })) };
    }
    return { data: data, train: train, test: test, pooled: pooled, contexts: contexts, reference: reference, score: score, ranking: ranking, positiveCount: positiveCount, evaluate: evaluate };
  }

  var auditMatrix = [
    [0.88, 0.35, 0.50],
    [0.82, 0.42, 0.45],
    [0.31, 0.87, 0.48],
    [0.40, 0.83, 0.55],
    [0.35, 0.45, 0.90],
    [0.42, 0.53, 0.86]
  ];
  var initialChoices = [0, 1, 2, 0, 1, 2];
  function assignmentCounts(choices) { return [0, 1, 2].map(function (c) { return choices.filter(function (x) { return x === c; }).length; }); }
  function assignmentScore(choices) { return choices.reduce(function (sum, detector, i) { return sum + auditMatrix[i][detector]; }, 0) / auditMatrix.length; }
  function countPreservingAssignments(counts) {
    var result = [];
    function visit(path, remaining) {
      if (path.length === auditMatrix.length) { result.push({ choices: path.slice(), score: assignmentScore(path) }); return; }
      remaining.forEach(function (count, detector) {
        if (!count) return;
        var next = remaining.slice(); next[detector] -= 1;
        visit(path.concat(detector), next);
      });
    }
    visit([], counts.slice());
    return result;
  }
  function auditEvaluation(choices) {
    var counts = assignmentCounts(choices);
    var permutations = countPreservingAssignments(counts);
    var expectation = permutations.reduce(function (sum, row) { return sum + row.score; }, 0) / permutations.length;
    var best = permutations.reduce(function (a, b) { return a.score >= b.score ? a : b; });
    return { score: assignmentScore(choices), counts: counts, expectation: expectation, permutations: permutations, best: best };
  }

  function element(tag, attributes, text) {
    var node = document.createElement(tag);
    Object.keys(attributes || {}).forEach(function (key) {
      if (key === 'className') node.className = attributes[key];
      else node.setAttribute(key, attributes[key]);
    });
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function svgElement(tag, attributes, text) {
    var node = document.createElementNS(svgNS, tag);
    Object.keys(attributes || {}).forEach(function (key) { node.setAttribute(key, attributes[key]); });
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function svgAdd(svg, tag, attributes, text) { var node = svgElement(tag, attributes, text); svg.appendChild(node); return node; }
  function chartWidth(container, fallback) { return Math.max(280, Math.round(container.getBoundingClientRect().width || fallback || 640) - 2); }
  function observedResize(container, callback) {
    if (typeof ResizeObserver !== 'undefined') {
      var oldWidth = 0;
      var observer = new ResizeObserver(function (entries) {
        var width = Math.round(entries[0].contentRect.width);
        if (width !== oldWidth) { oldWidth = width; callback(); }
      });
      observer.observe(container);
    }
  }
  function download(name, text) {
    var objectURL = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
    var anchor = element('a', { href: objectURL, download: name });
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(objectURL); }, 1000);
  }
  function mountHeader(root, label, title, description) {
    root.classList.add('research-demo');
    var header = element('div', { className: 'rd-head' });
    header.appendChild(element('p', { className: 'rd-kicker' }, label));
    header.appendChild(element('h3', {}, title));
    header.appendChild(element('p', { className: 'rd-intro' }, description));
    root.appendChild(header);
  }
  function controlRange(id, text, min, max, step, value) {
    var group = element('div', { className: 'rd-range' });
    var row = element('div', { className: 'rd-range-label' });
    row.appendChild(element('label', { for: id }, text));
    var output = element('output', { for: id, id: id + '-value' }, String(value));
    row.appendChild(output);
    var slider = element('input', { id: id, type: 'range', min: min, max: max, step: step, value: value });
    group.appendChild(row); group.appendChild(slider);
    return { group: group, input: slider, output: output };
  }
  function legend(items) {
    var list = element('ul', { className: 'rd-legend', 'aria-label': loc("Chart legend", "图例") });
    items.forEach(function (item) {
      var li = element('li');
      var swatch = element('span', { className: 'rd-key ' + (item[0] || ''), 'aria-hidden': 'true' });
      li.appendChild(swatch); li.appendChild(document.createTextNode(item[1])); list.appendChild(li);
    });
    return list;
  }

  function mountCEA(root, id) {
    mountHeader(root, loc("Interactive illustration · simulated indices", "交互演示 · 模拟指标"), loc("When the narrative runs ahead of the evidence", "当企业叙事走在现实证据前面"), loc("Explore how two standardized indices form a narrative–behavior discrepancy. These fictional cases illustrate the measurement idea; no language model is running here.", "调整两项标准化指标，观察“叙事—行为偏差”如何形成。以下虚构案例用于解释测度思路，演示不会调用语言模型。"));
    var scenarios = [
      { name: loc("Ambitious narrative", "叙事超前"), gn: 1.4, ag: -0.3, quote: loc("“We are committed to becoming a leader in sustainable operations.”", "“我们致力于成为可持续运营的行业引领者。”"), evidence: loc("In this fictional example, the environmental-behavior proxy is below its comparison-group mean.", "在这个虚构案例中，企业环保行为的代理指标低于参照组均值。") },
      { name: loc("Action ahead of narrative", "行动超前"), gn: -0.4, ag: 1.2, quote: loc("“This report briefly summarizes our environmental activities.”", "“本报告简要介绍我们的环保活动。”"), evidence: loc("The fictional firm’s behavior proxy is relatively high, despite modest narrative intensity.", "这家虚构企业的叙事强度较低，但环保行为代理指标相对较高。") },
      { name: loc("Closer agreement", "较为一致"), gn: 0.8, ag: 0.7, quote: loc("“We report specific environmental actions together with quantitative outcomes.”", "“我们披露具体环保行动及其量化结果。”"), evidence: loc("The two fictional composite indices sit at similar standardized levels.", "这两个虚构综合指标的标准化水平较为接近。") }
    ];
    var controls = element('div', { className: 'rd-controls' });
    var switcher = element('div', { className: 'rd-scenarios', role: 'group', 'aria-label': loc("Choose a fictional scenario", "选择一个虚构案例") });
    var buttons = scenarios.map(function (scenario, i) {
      var button = element('button', { type: 'button', 'aria-pressed': i === 0 ? 'true' : 'false' }, scenario.name);
      switcher.appendChild(button); return button;
    });
    controls.appendChild(switcher);
    var inputs = element('div', { className: 'rd-two-controls' });
    var gn = controlRange(id + '-gn', loc("Narrative index · z(GN)", "叙事指数 · z(GN)"), -2, 2, 0.1, 1.4);
    var ag = controlRange(id + '-ag', loc("Behavior proxy · z(AG)", "行为代理指标 · z(AG)"), -2, 2, 0.1, -0.3);
    inputs.appendChild(gn.group); inputs.appendChild(ag.group); controls.appendChild(inputs); root.appendChild(controls);
    var examples = element('div', { className: 'rd-evidence' });
    var quote = element('p', { className: 'rd-example-quote' });
    var evidence = element('p', { className: 'rd-evidence-copy' });
    examples.appendChild(quote); examples.appendChild(evidence); root.appendChild(examples);
    var graph = element('div', { className: 'rd-chart rd-cea-chart' }); root.appendChild(graph);
    var result = element('div', { className: 'rd-result', 'aria-live': 'polite', 'aria-atomic': 'true' });
    var formula = element('p', { className: 'rd-formula' });
    var meaning = element('p', { className: 'rd-result-meaning' });
    result.appendChild(formula); result.appendChild(meaning); root.appendChild(result);
    root.appendChild(element('p', { className: 'rd-caveat' }, loc("A positive difference is a proxy-based signal to examine, not a verified greenwashing label, a probability, or proof of intent. Slider values are illustrative composite z-scores; they do not reproduce the study’s estimated weights.", "正向偏差是有待进一步核查的代理信号，不能直接认定企业漂绿，也不是漂绿概率或主观意图的证据。滑块使用示意性的综合 z 分数，不复现原研究的估计权重。")));
    var active = 0;
    var savedCEA = readState('cea');
    if (savedCEA && Number.isFinite(savedCEA.gn) && Number.isFinite(savedCEA.ag) && savedCEA.gn >= -2 && savedCEA.gn <= 2 && savedCEA.ag >= -2 && savedCEA.ag <= 2) {
      gn.input.value = savedCEA.gn; ag.input.value = savedCEA.ag;
      active = Number.isInteger(savedCEA.active) && savedCEA.active >= 0 && savedCEA.active < scenarios.length && scenarios[savedCEA.active].gn === savedCEA.gn && scenarios[savedCEA.active].ag === savedCEA.ag ? savedCEA.active : null;
    }
    function draw() {
      var n = Number(gn.input.value), b = Number(ag.input.value), gap = Number((n - b).toFixed(10));
      gn.output.textContent = signed(n, 1); ag.output.textContent = signed(b, 1);
      buttons.forEach(function (button, i) { button.setAttribute('aria-pressed', String(active === i)); });
      writeState('cea', { gn: n, ag: b, active: active });
      if (active !== null) {
        quote.textContent = scenarios[active].quote;
        evidence.textContent = scenarios[active].evidence;
      } else {
        quote.textContent = loc("Custom index comparison", "自定义指标比较");
        evidence.textContent = phr('These manually chosen composite z-scores are not inferred from a disclosure. The behavior proxy is currently {relation} its comparison-group mean.', '这些综合 z 分数由你手动设定，并非根据企业披露推断。当前行为代理指标{relation}参照组均值。', { relation: b > 0 ? loc('above', '高于') : b < 0 ? loc('below', '低于') : loc('at', '等于') });
      }
      formula.textContent = 'GW = ' + signed(n, 1) + ' − (' + signed(b, 1) + ') = ' + signed(gap, 1);
      meaning.textContent = gap > 0 ? loc("The narrative index exceeds the behavior proxy.", "叙事指数高于行为代理指标。") : gap < 0 ? loc("The behavior proxy exceeds the narrative index.", "行为代理指标高于叙事指数。") : loc("The two standardized indices are aligned.", "两项标准化指标一致。");
      var width = chartWidth(graph), height = 205, left = 26, right = width - 25, center = (left + right) / 2, x = function (v) { return center + v / 2 * ((right - left) / 2); };
      var svg = svgElement('svg', { viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-labelledby': id + '-chart-title ' + id + '-chart-desc' });
      svgAdd(svg, 'title', { id: id + '-chart-title' }, loc("Fictional standardized narrative and behavior indices", "虚构的标准化叙事指数与行为代理指标"));
      svgAdd(svg, 'desc', { id: id + '-chart-desc' }, phr('Narrative: {n}. Behavior: {b}. Their difference is {gap}.', '叙事指数为 {n}，行为代理指标为 {b}，两者之差为 {gap}。', { n: number(n, 1), b: number(b, 1), gap: number(gap, 1) }));
      [-2, -1, 0, 1, 2].forEach(function (v) {
        svgAdd(svg, 'line', { x1: x(v), x2: x(v), y1: 38, y2: 159, stroke: v === 0 ? '#9bafa6' : palette.line, 'stroke-dasharray': v === 0 ? '0' : '3 5' });
        svgAdd(svg, 'text', { x: x(v), y: 184, 'text-anchor': 'middle', fill: palette.muted, 'font-size': 14 }, String(v));
      });
      [{ label: loc("Narrative", "叙事指数"), value: n, y: 54, fill: palette.green }, { label: loc("Behavior", "行为代理指标"), value: b, y: 119, fill: palette.blue }].forEach(function (row) {
        svgAdd(svg, 'text', { x: left, y: row.y - 10, fill: palette.ink, 'font-size': 14 }, row.label);
        svgAdd(svg, 'rect', { x: Math.min(center, x(row.value)), y: row.y, width: Math.max(2, Math.abs(x(row.value) - center)), height: 21, rx: 2, fill: row.fill });
        svgAdd(svg, 'circle', { cx: x(row.value), cy: row.y + 10.5, r: 4, fill: row.fill });
      });
      graph.replaceChildren(svg);
    }
    buttons.forEach(function (button, index) {
      button.addEventListener('click', function () {
        active = index; gn.input.value = scenarios[index].gn; ag.input.value = scenarios[index].ag;
        buttons.forEach(function (item, i) { item.setAttribute('aria-pressed', String(i === index)); }); draw();
      });
    });
    [gn.input, ag.input].forEach(function (input) {
      input.addEventListener('input', function () { active = null; buttons.forEach(function (button) { button.setAttribute('aria-pressed', 'false'); }); draw(); });
    });
    draw(); observedResize(graph, draw);
  }

  function mountCoCo(root, id) {
    mountHeader(root, loc("Interactive illustration · seeded synthetic data", "交互演示 · 固定随机种子的模拟数据"), loc("A different context. A different reference.", "上下文改变，正常性的参照也改变"), loc("Compare a pooled z-score with a context-specific z-score. Both are fitted on the same normal training data and receive exactly the same number of alarms.", "比较全局 z 分数与依赖上下文的 z 分数。两种方法使用相同的正常训练数据，并分配完全相同的报警数量。"));
    var experiment = makeContextExperiment();
    var savedCoCo = readState('coco');
    var mode = savedCoCo && ['pooled', 'contextual'].indexOf(savedCoCo.mode) !== -1 ? savedCoCo.mode : 'contextual';
    var top = element('div', { className: 'rd-controls rd-coco-controls' });
    var toggle = element('div', { className: 'rd-scenarios', role: 'group', 'aria-label': loc("Select reference to inspect", "选择要查看的正常性参照") });
    var modeButtons = ['pooled', 'contextual'].map(function (m) {
      var button = element('button', { type: 'button', 'aria-pressed': String(m === mode) }, m === 'pooled' ? loc("Pooled reference", "全局参照") : loc("Contextual reference", "上下文参照"));
      toggle.appendChild(button); return button;
    });
    var budget = controlRange(id + '-budget', loc("Shared alarm budget", "共同报警预算"), 4, 36, 1, 14);
    if (savedCoCo && Number.isInteger(savedCoCo.budget) && savedCoCo.budget >= 4 && savedCoCo.budget <= 36) budget.input.value = savedCoCo.budget;
    top.appendChild(toggle); top.appendChild(budget.group); root.appendChild(top);
    root.appendChild(element('p', { className: 'rd-data-note' }, loc("120 normal training readings · 180 test readings · 13 injected anomalies", "120 个正常训练观测 · 180 个测试观测 · 13 个注入异常")));
    var graph = element('div', { className: 'rd-chart rd-coco-chart' }); root.appendChild(graph);
    root.appendChild(legend([['rd-key-blue', loc("Observed value", "实际观测值")], ['rd-key-band', loc("Reference ± 1 SD", "参照均值 ± 1 个标准差")], ['rd-key-cross', loc("Injected anomaly", "注入的异常")], ['rd-key-circle', loc("Selected alarm", "选中的报警")]]));
    var tableWrap = element('div', { className: 'rd-table-wrap', tabindex: '0', role: 'region', 'aria-label': loc("Detector results", "检测器评估结果") });
    var table = element('table', { className: 'rd-table' });
    var caption = element('caption', { className: 'rd-visually-hidden' }, loc("Computed performance of both detectors at the shared alarm budget", "相同报警预算下两种检测器的计算结果")); table.appendChild(caption);
    var head = element('thead'), tr = element('tr');
    [loc("Reference", "参照方法"), 'AP', loc("Precision", "精确率"), loc("Recall", "召回率"), loc("False alarms", "误报数")].forEach(function (label) { tr.appendChild(element('th', { scope: 'col' }, label)); });
    head.appendChild(tr); table.appendChild(head);
    var body = element('tbody'); table.appendChild(body); tableWrap.appendChild(table); root.appendChild(tableWrap);
    var summary = element('p', { className: 'rd-result-meaning', 'aria-live': 'polite', 'aria-atomic': 'true' }); root.appendChild(summary);
    var actions = element('div', { className: 'rd-actions' });
    var reset = element('button', { type: 'button', className: 'rd-text-button' }, loc("Reset example", "重置演示"));
    var csv = element('button', { type: 'button', className: 'rd-text-button' }, loc("Download synthetic data", "下载模拟数据"));
    actions.appendChild(reset); actions.appendChild(csv); root.appendChild(actions);
    var details = element('details', { className: 'rd-method' });
    details.appendChild(element('summary', {}, loc("How this illustration is computed", "这个演示如何计算")));
    details.appendChild(element('p', {}, loc("The pooled detector uses |x − μ| / σ. The contextual detector uses |x − μc| / σc, with separate means and population standard deviations for the two simulated regimes. Only the first 120 normal readings are used for fitting.", "全局检测器使用 |x − μ| / σ。上下文检测器使用 |x − μc| / σc，为两个模拟运行状态分别估计均值与总体标准差。拟合过程只使用最初的 120 个正常观测。")));
    details.appendChild(element('p', {}, loc("AP averages precision at the ranks of all 13 injected anomalies. Precision, recall and false alarms are computed from the top k scores. Ties use time-index order. The shaded ±1 SD band is a visual reference, not an alarm threshold or a calibrated confidence interval.", "AP 对 13 个注入异常所在排序位置的精确率取平均。精确率、召回率与误报数依据分数最高的 k 个观测计算；同分时按时间顺序排序。阴影中的均值 ±1 个标准差仅用于展示参照范围，不是报警阈值或经过校准的置信区间。")));
    root.appendChild(details);
    root.appendChild(element('p', { className: 'rd-caveat' }, loc("The true simulated regime is supplied to the contextual detector. This favorable assumption makes the concept visible; it is not a CoCo reproduction or a benchmark claim. The illustration does not implement prototype mixtures, evidence fusion, or score calibration.", "演示直接向上下文检测器提供真实的模拟运行状态。这一有利假设便于理解研究动机，但不能视为 CoCo 复现或基准性能结论。这里没有实现多原型混合、证据融合或分数校准。")));
    function draw() {
      var k = Number(budget.input.value); budget.output.textContent = String(k);
      writeState('coco', { mode: mode, budget: k });
      var scores = { pooled: experiment.evaluate('pooled', k), contextual: experiment.evaluate('contextual', k) };
      var selected = scores[mode];
      modeButtons.forEach(function (button, i) { button.setAttribute('aria-pressed', String((i === 0 ? 'pooled' : 'contextual') === mode)); });
      body.replaceChildren();
      ['pooled', 'contextual'].forEach(function (m) {
        var row = element('tr', { className: m === mode ? 'rd-active-row' : '' });
        row.appendChild(element('th', { scope: 'row' }, m === 'pooled' ? loc("Pooled", "全局") : loc("Contextual", "上下文")));
        [number(scores[m].ap, 3), percent(scores[m].precision), percent(scores[m].recall), String(scores[m].falseAlarms)].forEach(function (v) { row.appendChild(element('td', {}, v)); });
        body.appendChild(row);
      });
      summary.textContent = phr('{reference} reference: {tp} of 13 injected anomalies found, with {fp} false alarms among {k} selected alarms.', '{reference}参照：在 {k} 次报警中发现了 13 个注入异常中的 {tp} 个，同时产生 {fp} 次误报。', { reference: mode === 'pooled' ? loc('Pooled', '全局') : loc('Contextual', '上下文'), tp: selected.truePositives, fp: selected.falseAlarms, k: k });
      var width = chartWidth(graph), height = 295, left = 36, right = width - 15, topY = 18, bottom = height - 44;
      var yMin = Math.min(-2, Math.min.apply(null, experiment.test.map(function (d) { return d.value; }))) - 0.3;
      var yMax = Math.max(12, Math.max.apply(null, experiment.test.map(function (d) { return d.value; }))) + 0.3;
      var x = function (i) { return left + i * (right - left) / 179; };
      var y = function (v) { return bottom - (v - yMin) / (yMax - yMin) * (bottom - topY); };
      var path = function (points, start) { return points.map(function (p, i) { return (i || start === 'L' ? 'L' : 'M') + number(p[0], 2) + ',' + number(p[1], 2); }).join(' '); };
      var refs = experiment.test.map(function (row) { return experiment.reference(mode, row); });
      var svg = svgElement('svg', { viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-labelledby': id + '-chart-title ' + id + '-chart-desc' });
      svgAdd(svg, 'title', { id: id + '-chart-title' }, phr('Synthetic time series with {reference} reference', '采用{reference}参照的模拟时间序列', { reference: mode === 'pooled' ? loc('pooled', '全局') : loc('contextual', '上下文') }));
      svgAdd(svg, 'desc', { id: id + '-chart-desc' }, summary.textContent + loc(' Full computed metrics follow in the table.', '完整计算指标见下方表格。'));
      [-2, 2, 6, 10].forEach(function (value) {
        svgAdd(svg, 'line', { x1: left, x2: right, y1: y(value), y2: y(value), stroke: palette.line });
        svgAdd(svg, 'text', { x: left - 8, y: y(value) + 4, 'text-anchor': 'end', fill: palette.muted, 'font-size': 13 }, String(value));
      });
      var band = path(refs.map(function (r, i) { return [x(i), y(r.mean + r.sd)]; })) + ' ' + path(refs.map(function (r, i) { return [x(i), y(r.mean - r.sd)]; }).reverse(), 'L') + ' Z';
      svgAdd(svg, 'path', { d: band, fill: palette.band });
      svgAdd(svg, 'path', { d: path(refs.map(function (r, i) { return [x(i), y(r.mean)]; })), fill: 'none', stroke: palette.green, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' });
      svgAdd(svg, 'path', { d: path(experiment.test.map(function (r, i) { return [x(i), y(r.value)]; })), fill: 'none', stroke: palette.blue, 'stroke-width': 1.35, 'stroke-linejoin': 'round' });
      experiment.test.forEach(function (row, i) {
        if (selected.selected.has(i)) svgAdd(svg, 'circle', { cx: x(i), cy: y(row.value), r: 4.1, fill: '#ffffff', 'fill-opacity': 0.5, stroke: palette.ink, 'stroke-width': 1.15 });
        if (row.anomaly) svgAdd(svg, 'path', { d: 'M' + (x(i) - 3.1) + ',' + (y(row.value) - 3.1) + ' l6.2,6.2 m-6.2,0 l6.2,-6.2', stroke: palette.rust, 'stroke-width': 1.7 });
      });
      [0, 60, 120, 179].forEach(function (i) { svgAdd(svg, 'text', { x: x(i), y: bottom + 21, 'text-anchor': 'middle', fill: palette.muted, 'font-size': 13 }, String(i)); });
      svgAdd(svg, 'text', { x: right, y: height - 3, 'text-anchor': 'end', fill: palette.muted, 'font-size': 13 }, loc("Test time index", "测试时间索引"));
      graph.replaceChildren(svg);
    }
    modeButtons.forEach(function (button, i) { button.addEventListener('click', function () { mode = i === 0 ? 'pooled' : 'contextual'; draw(); }); });
    budget.input.addEventListener('input', draw);
    reset.addEventListener('click', function () { mode = 'contextual'; budget.input.value = '14'; draw(); });
    csv.addEventListener('click', function () {
      var rows = [loc('time,split,known_regime,value,injected_anomaly,pooled_z_score,contextual_z_score', '时间索引,数据划分,已知运行状态,观测值,注入异常标签,全局z分数,上下文z分数')];
      experiment.data.forEach(function (d) { rows.push([d.t, d.t < 120 ? loc('train', '训练') : loc('test', '测试'), d.context, number(d.value, 8), d.anomaly, number(experiment.score('pooled', d), 8), number(experiment.score('contextual', d), 8)].join(',')); });
      download(loc('synthetic-contextual-normality.csv', '上下文正常性_模拟数据.csv'), rows.join('\n'));
    });
    draw(); observedResize(graph, draw);
  }

  function mountAudit(root, id) {
    mountHeader(root, loc("Interactive illustration · frozen synthetic outcomes", "交互演示 · 固定的模拟检测结果"), loc("A good detector is not always the right detector", "优秀的检测器，也要分配给合适的序列"), loc("Select one detector for each time series. Then rearrange the same choices while preserving their frequencies to test how much the assignment matters.", "为每条时间序列选择一个检测器，再保持各检测器的选择次数不变，重新分配它们，观察“分配给谁”如何影响结果。"));
    var savedAudit = readState('audit');
    var choices = savedAudit && Array.isArray(savedAudit.choices) && savedAudit.choices.length === 6 && savedAudit.choices.every(function (value) { return Number.isInteger(value) && value >= 0 && value <= 2; }) ? savedAudit.choices.slice() : initialChoices.slice();
    var shuffleStep = 0;
    var counts = element('p', { className: 'rd-data-note' }); root.appendChild(counts);
    var tableWrap = element('div', { className: 'rd-table-wrap rd-audit-table-wrap', role: 'region', 'aria-label': loc("Choose detector for each synthetic series", "为每条模拟时间序列选择检测器") });
    var table = element('table', { className: 'rd-table rd-audit-table' });
    table.appendChild(element('caption', {}, loc("Click an AP value to assign that detector. Outcomes stay fixed.", "点击 AP 数值即可选择对应检测器；矩阵中的检测结果保持不变。")));
    var head = element('thead'), hrow = element('tr');
    [loc("Test series", "测试序列"), loc("Detector A", "检测器 A"), loc("Detector B", "检测器 B"), loc("Detector C", "检测器 C")].forEach(function (label) { hrow.appendChild(element('th', { scope: 'col' }, label)); });
    head.appendChild(hrow); table.appendChild(head); var body = element('tbody'); table.appendChild(body);
    var cells = [];
    auditMatrix.forEach(function (row, i) {
      var tr = element('tr'); tr.appendChild(element('th', { scope: 'row' }, phr('Series {i}', '序列 {i}', { i: i + 1 })));
      cells[i] = [];
      row.forEach(function (value, detector) {
        var td = element('td');
        var button = element('button', { type: 'button', 'aria-pressed': String(choices[i] === detector), 'aria-label': phr('Series {i}, detector {detector}, average precision {ap}', '序列 {i}，检测器 {detector}，平均精度 AP 为 {ap}', { i: i + 1, detector: 'ABC'[detector], ap: number(value, 2) }) }, number(value, 2));
        button.addEventListener('click', function () { choices[i] = detector; draw(); });
        cells[i][detector] = button; td.appendChild(button); tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    tableWrap.appendChild(table); root.appendChild(tableWrap);
    var actions = element('div', { className: 'rd-actions rd-audit-actions' });
    var shuffle = element('button', { type: 'button', className: 'rd-action-button' }, loc("Reassign same counts", "保持次数，重新分配"));
    var best = element('button', { type: 'button', className: 'rd-action-button' }, loc("Best with these counts", "查看同次数下的最优分配"));
    var reset = element('button', { type: 'button', className: 'rd-text-button' }, loc("Reset", "重置"));
    actions.appendChild(shuffle); actions.appendChild(best); actions.appendChild(reset); root.appendChild(actions);
    var metricGrid = element('div', { className: 'rd-metrics' });
    var metricValues = [loc("Selected mean AP", "当前平均 AP"), loc("Permutation expectation", "置换期望"), loc("Assignment contrast", "分配效用差")].map(function (label) {
      var metric = element('div', { className: 'rd-metric' }), value = element('strong');
      metric.appendChild(element('span', {}, label)); metric.appendChild(value); metricGrid.appendChild(metric); return value;
    });
    root.appendChild(metricGrid);
    var graph = element('div', { className: 'rd-chart rd-audit-chart' }); root.appendChild(graph);
    root.appendChild(legend([['rd-key-band', loc("All count-preserving assignments", "所有保持次数的分配")], ['rd-key-blue', loc("Expectation", "期望值")], ['', loc("Selected assignment", "当前分配")]]));
    var summary = element('p', { className: 'rd-result-meaning', 'aria-live': 'polite', 'aria-atomic': 'true' }); root.appendChild(summary);
    var details = element('details', { className: 'rd-method' }); details.appendChild(element('summary', {}, loc("What the comparison controls for", "这项比较控制了什么")));
    details.appendChild(element('p', {}, loc("Each cell is a fixed, fictional per-series average precision. The selected score is the unweighted mean across six series, not AP recomputed from concatenated anomaly rankings. Every permutation retains the same numbers of A, B and C selections. Its expectation therefore controls for aggregate detector preference.", "每个单元格都是固定的虚构单序列 AP。当前得分是六条序列 AP 的等权平均，不是将全部异常排序拼接后重新计算的 AP。每次置换均保留检测器 A、B、C 的选择次数，因此置换期望控制了总体检测器偏好的影响。")));
    details.appendChild(element('p', {}, loc("The “best” assignment uses the displayed outcomes as an oracle. It quantifies available allocation opportunity; it is not a deployable selector and not the measured performance of an LLM. The contrast is descriptive and is not a statistical significance claim.", "“最优分配”提前知道表格中的全部结果，用于衡量当前选择次数下的可用分配空间。它不是可直接部署的选择策略，也不是语言模型的实际性能。这里的效用差仅作描述，不代表统计显著性。")));
    root.appendChild(details);
    root.appendChild(element('p', { className: 'rd-caveat' }, loc("No LLM is called. All 18 outcomes are synthetic and held fixed. This illustration isolates preference versus assignment; the manuscript’s separate completion and fallback analysis is not reproduced here.", "演示不调用语言模型。全部 18 个结果均为固定的模拟值。这里区分检测器偏好与实例分配的作用，不复现稿件中另行开展的回答完成情况与回退机制分析。")));
    function draw() {
      var evaluation = auditEvaluation(choices);
      writeState('audit', { choices: choices });
      counts.textContent = phr('Selection counts held during reassignment: A × {a} · B × {b} · C × {c}', '重新分配时保持的选择次数：A × {a} · B × {b} · C × {c}', { a: evaluation.counts[0], b: evaluation.counts[1], c: evaluation.counts[2] });
      cells.forEach(function (row, i) { row.forEach(function (cell, detector) { cell.setAttribute('aria-pressed', String(choices[i] === detector)); }); });
      metricValues[0].textContent = number(evaluation.score, 3);
      metricValues[1].textContent = number(evaluation.expectation, 3);
      metricValues[2].textContent = signed(evaluation.score - evaluation.expectation, 3);
      shuffle.disabled = evaluation.permutations.length === 1;
      best.disabled = evaluation.permutations.length === 1;
      summary.textContent = phr('{count} distinct count-preserving assignments. The selected assignment scores {score}, versus an expectation of {expected}. The best attainable mean with these counts is {best}.', '共有 {count} 种保持选择次数不变的分配。当前分配得分为 {score}，置换期望为 {expected}。在这些选择次数下，可达到的最高平均 AP 为 {best}。', { count: evaluation.permutations.length, score: number(evaluation.score, 3), expected: number(evaluation.expectation, 3), best: number(evaluation.best.score, 3) });
      var width = chartWidth(graph), height = 220, left = 27, right = width - 20, baseline = 166;
      var minimum = 0.3, maximum = 0.9, bins = 12, bucket = (maximum - minimum) / bins;
      var frequency = Array(bins).fill(0);
      evaluation.permutations.forEach(function (row) { var b = Math.max(0, Math.min(bins - 1, Math.floor((row.score - minimum) / bucket))); frequency[b] += 1; });
      var maxCount = Math.max.apply(null, frequency);
      var x = function (value) { return left + (value - minimum) / (maximum - minimum) * (right - left); };
      var svg = svgElement('svg', { viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-labelledby': id + '-chart-title ' + id + '-chart-desc' });
      svgAdd(svg, 'title', { id: id + '-chart-title' }, loc("Distribution of all count-preserving assignment scores", "所有保持检测器选择次数的分配得分分布"));
      svgAdd(svg, 'desc', { id: id + '-chart-desc' }, summary.textContent);
      svgAdd(svg, 'text', { x: left, y: 17, fill: palette.muted, 'font-size': 13 }, loc("Number of assignments", "分配方案数"));
      frequency.forEach(function (count, i) {
        var barHeight = count / maxCount * 109;
        svgAdd(svg, 'rect', { x: x(minimum + i * bucket) + 1.5, y: baseline - barHeight, width: Math.max(2, (right - left) / bins - 3), height: barHeight, fill: '#c7ddcf', rx: 1.5 });
        if (count && width > 420) svgAdd(svg, 'text', { x: x(minimum + (i + 0.5) * bucket), y: baseline - barHeight - 5, 'text-anchor': 'middle', fill: palette.muted, 'font-size': 12 }, String(count));
      });
      svgAdd(svg, 'line', { x1: x(evaluation.expectation), x2: x(evaluation.expectation), y1: 34, y2: baseline, stroke: palette.blue, 'stroke-width': 1.7, 'stroke-dasharray': '4 4' });
      svgAdd(svg, 'line', { x1: x(evaluation.score), x2: x(evaluation.score), y1: 27, y2: baseline, stroke: palette.green, 'stroke-width': 2.5 });
      svgAdd(svg, 'circle', { cx: x(evaluation.score), cy: 28, r: 4, fill: palette.green });
      svgAdd(svg, 'line', { x1: left, x2: right, y1: baseline, y2: baseline, stroke: palette.line });
      [0.3, 0.5, 0.7, 0.9].forEach(function (value) { svgAdd(svg, 'text', { x: x(value), y: 188, 'text-anchor': 'middle', fill: palette.muted, 'font-size': 13 }, number(value, 1)); });
      svgAdd(svg, 'text', { x: right, y: 212, 'text-anchor': 'end', fill: palette.muted, 'font-size': 13 }, loc("Mean per-series AP", "单序列 AP 的平均值"));
      graph.replaceChildren(svg);
    }
    shuffle.addEventListener('click', function () {
      var permutations = auditEvaluation(choices).permutations;
      var current = choices.join(',');
      shuffleStep = (shuffleStep + 37) % permutations.length;
      var next = permutations[shuffleStep];
      if (next.choices.join(',') === current) next = permutations[(shuffleStep + 1) % permutations.length];
      choices = next.choices.slice(); draw();
    });
    best.addEventListener('click', function () { choices = auditEvaluation(choices).best.choices.slice(); draw(); });
    reset.addEventListener('click', function () { choices = initialChoices.slice(); shuffleStep = 0; draw(); });
    draw(); observedResize(graph, draw);
  }

  function init() {
    document.querySelectorAll('[data-research-demo]').forEach(function (root) {
      if (root.getAttribute('data-demo-mounted') === 'true') return;
      var kind = root.getAttribute('data-research-demo');
      var initializer = { cea: mountCEA, coco: mountCoCo, audit: mountAudit }[kind];
      if (!initializer) return;
      sequence += 1; root.setAttribute('data-demo-mounted', 'true'); initializer(root, 'research-demo-' + sequence);
    });
  }

  // Pure numeric functions are exportable for local, deterministic verification.
  if (typeof module !== 'undefined' && module.exports) module.exports = { makeContextExperiment: makeContextExperiment, auditMatrix: auditMatrix, initialChoices: initialChoices, assignmentCounts: assignmentCounts, assignmentScore: assignmentScore, countPreservingAssignments: countPreservingAssignments, auditEvaluation: auditEvaluation };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})();
