/* Bloqueante: executado no <head>, antes do CSS, para evitar FOUC. */
(function () {
  'use strict';

  var root = document.documentElement;
  var mode = 'dark';

  try {
    var stored = window.localStorage.getItem('theme');
    if (stored === 'light' || stored === 'dark' || stored === 'auto') {
      mode = stored;
    }
  } catch (e) {
    /* localStorage indisponível: mantém o padrão escuro */
  }

  function resolved(m) {
    if (m === 'auto') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark';
    }
    return m === 'light' ? 'light' : 'dark';
  }

  var theme = resolved(mode);

  root.setAttribute('data-theme', theme);
  root.setAttribute('data-theme-mode', mode);
  root.setAttribute('data-bs-theme', theme);
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
})();
