/* Alternador de tema: light -> dark -> auto -> light */
(function () {
  'use strict';

  var root = document.documentElement;
  var ORDER = ['light', 'dark', 'auto'];
  var LABELS = {
    light: 'Tema claro (clique para alternar)',
    dark: 'Tema escuro (clique para alternar)',
    auto: 'Tema automático (clique para alternar)'
  };
  var META_COLORS = { light: '#f7f5ef', dark: '#000000' };

  function getMode() {
    return root.getAttribute('data-theme-mode') || 'dark';
  }

  function resolved(mode) {
    if (mode === 'auto') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark';
    }
    return mode === 'light' ? 'light' : 'dark';
  }

  function updateMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', META_COLORS[theme]);
  }

  function apply(mode) {
    var theme = resolved(mode);
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-theme-mode', mode);
    root.setAttribute('data-bs-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    updateMeta(theme);

    var buttons = document.querySelectorAll('#theme-toggle');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('data-mode', mode);
      buttons[i].setAttribute('aria-label', LABELS[mode]);
      buttons[i].setAttribute('title', LABELS[mode]);
    }
  }

  function save(mode) {
    try {
      window.localStorage.setItem('theme', mode);
    } catch (e) {
      /* modo ainda funciona nesta sessão */
    }
  }

  function setMode(mode) {
    if (ORDER.indexOf(mode) === -1) {
      return;
    }
    apply(mode);
    save(mode);
    window.dispatchEvent(new CustomEvent('themechange', { detail: { mode: mode } }));
  }

  function cycle() {
    var next = ORDER[(ORDER.indexOf(getMode()) + 1) % ORDER.length];
    setMode(next);
  }

  function init() {
    apply(getMode());

    var buttons = document.querySelectorAll('#theme-toggle');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', cycle);
    }

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: light)');
      var onChange = function () {
        if (getMode() === 'auto') {
          apply('auto');
        }
      };
      if (mq.addEventListener) {
        mq.addEventListener('change', onChange);
      } else if (mq.addListener) {
        mq.addListener(onChange);
      }
    }

    window.addEventListener('storage', function (event) {
      if (event.key === 'theme') {
        apply(getMode());
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.catolicWebTheme = {
    getMode: getMode,
    setMode: setMode,
    cycle: cycle
  };
})();
