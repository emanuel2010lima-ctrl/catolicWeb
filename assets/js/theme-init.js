/* Bloqueante: executado no <head>, antes do CSS, para evitar FOUC. */
(function () {
  'use strict';

  var root = document.documentElement;
  var mode = 'dark';

  try {
    var stored = window.localStorage.getItem('theme');
    if (stored === 'light' || stored === 'dark') {
      mode = stored;
    } else if (stored === 'auto') {
      /* Modo automático removido: limpa o valor legado e volta ao escuro. */
      window.localStorage.removeItem('theme');
    }
  } catch (e) {
    /* localStorage indisponível: mantém o padrão escuro */
  }

  var theme = mode === 'light' ? 'light' : 'dark';

  root.setAttribute('data-theme', theme);
  root.setAttribute('data-theme-mode', mode);
  root.setAttribute('data-bs-theme', theme);
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
})();
