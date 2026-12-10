/* Alternador de tema: claro -> escuro -> claro */
(function () {
  'use strict';

  var root = document.documentElement;
  var ORDER = ['light', 'dark'];
  var LABELS = {
    light: 'Tema claro (clique para alternar para escuro)',
    dark: 'Tema escuro (clique para alternar para claro)'
  };
  var META_COLORS = { light: '#f7f5ef', dark: '#000000' };

  function getMode() {
    var mode = root.getAttribute('data-theme-mode');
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
    var theme = mode === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-theme-mode', theme);
    root.setAttribute('data-bs-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    updateMeta(theme);

    var buttons = document.querySelectorAll('.theme-toggle');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('data-mode', theme);
      buttons[i].setAttribute('aria-label', LABELS[theme]);
      buttons[i].setAttribute('title', LABELS[theme]);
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

    var buttons = document.querySelectorAll('.theme-toggle');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', cycle);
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
