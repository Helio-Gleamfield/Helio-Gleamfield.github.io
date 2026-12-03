/* Archived evidence explorer; no model inference, synthetic runs, or interpolation. */
(() => {
  'use strict';
  const isChinese = document.documentElement.lang.toLowerCase().startsWith('zh');
  const tr = (english, chinese) => isChinese ? chinese : english;
  const storageKey = 'research-portfolio.robomaster.protocol';
  // Transcribed from docs/VALIDATION.md in the supplied project archive.
  // All three groups below use the local QF-patched simulator.
  // The strings preserve the precision reported by the author.
  const protocols = {
    cold15: {
      values: ['94.0', '92.0', '92.7', '88.7'],
      title: tr('15 s × 2 · Cold start', '15 秒 × 2 轮 · 冷启动'),
      note: tr('The program is restarted for each run. These values are archived under the 15 s × 2 reporting protocol.', '每次运行前重新启动程序。这组数值在归档中采用 15 秒 × 2 轮的报告口径。')
    },
    warm15: {
      values: ['97.3', '95.3', '97.3', '94.7'],
      title: tr('15 s × 2 · Warm-start proxy', '15 秒 × 2 轮 · 热启动代理'),
      note: tr('The program remains running between evaluations. The archive labels this condition a warm-start proxy.', '评估之间保持程序持续运行。归档将这一条件标记为“热启动代理”。')
    },
    median30: {
      values: ['97.0', '94.75', '97.25', '93.25'],
      title: tr('30 s · Reported medians', '30 秒 · 归档中位值'),
      note: tr('Median values transcribed from the 30 s report. This window differs from the 15 s × 2 protocol.', '从 30 秒报告转录的中位值。这一计分窗口与 15 秒 × 2 轮口径不同。')
    }
  };
  const scenarios = isChinese
    ? ['近距静止', '远距静止', '平移', '旋转']
    : ['Near stationary', 'Far stationary', 'Translation', 'Rotation'];

  document.querySelectorAll('[data-rm-demo]').forEach(host => {
    const controls = host.querySelector('[data-rm-controls]');
    const buttons = [...host.querySelectorAll('[data-rm-protocol]')];
    const title = host.querySelector('[data-rm-protocol-title]');
    const note = host.querySelector('[data-rm-protocol-note]');
    const announcement = host.querySelector('[data-rm-announcement]');
    let selected = 'cold15';
    try {
      const remembered = sessionStorage.getItem(storageKey);
      if (Object.prototype.hasOwnProperty.call(protocols, remembered)) selected = remembered;
    } catch (_) { /* The page also works when browser storage is unavailable. */ }

    const render = (key, announce = true) => {
      if (!Object.prototype.hasOwnProperty.call(protocols, key)) return;
      const protocol = protocols[key];
      selected = key;
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.rmProtocol === key)));
      title.textContent = protocol.title;
      note.textContent = protocol.note;
      protocol.values.forEach((value, index) => {
        host.querySelector(`[data-rm-value="${index}"]`).textContent = value;
        host.querySelector(`[data-rm-bar="${index}"]`).style.width = `${Number(value)}%`;
      });
      if (announce) {
        announcement.textContent = `${protocol.title}. ${protocol.values.map((value, index) => `${scenarios[index]}: ${value} DPS`).join('; ')}.`;
      }
      try { sessionStorage.setItem(storageKey, key); } catch (_) { /* Optional persistence. */ }
    };

    buttons.forEach((button, index) => {
      button.addEventListener('click', () => render(button.dataset.rmProtocol));
      button.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % buttons.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + buttons.length - 1) % buttons.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length - 1;
        else return;
        event.preventDefault();
        buttons[next].focus();
        render(buttons[next].dataset.rmProtocol);
      });
    });
    render(selected, false);
    controls.hidden = false;
  });
})();
