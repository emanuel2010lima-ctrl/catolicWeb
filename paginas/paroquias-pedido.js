(function (root) {
  'use strict';

  function iniciar(opcoes) {
    opcoes = opcoes || {};
    var painel = document.getElementById('painel-pedido-paroquia');
    var form = document.getElementById('form-pedido-paroquia');
    if (!painel || !form) return null;

    var comunidade = opcoes.comunidade || null;
    var auth = opcoes.auth || null;
    var aoEnviar = typeof opcoes.aoEnviar === 'function' ? opcoes.aoEnviar : function () {};
    var aoAbrir = typeof opcoes.aoAbrir === 'function' ? opcoes.aoAbrir : function () {};

    var loginAviso = document.getElementById('pedido-login-aviso');
    var indisponivel = document.getElementById('pedido-indisponivel');
    var contexto = document.getElementById('pedido-contexto');
    var mensagem = document.getElementById('pedido-mensagem');
    var erroEl = document.getElementById('pedido-erro');
    var statusEl = document.getElementById('pedido-status');
    var btnEnviar = document.getElementById('btn-enviar-pedido');
    var btnCancelar = document.getElementById('btn-cancelar-pedido');
    var btnFechar = document.getElementById('btn-fechar-pedido');

    var igrejaAtual = null;
    var enviando = false;
    var origemFoco = null;

    function definirErro(texto) {
      if (!erroEl) return;
      if (texto) {
        erroEl.textContent = texto;
        erroEl.hidden = false;
      } else {
        erroEl.textContent = '';
        erroEl.hidden = true;
      }
    }

    function definirStatus(texto) {
      if (statusEl) statusEl.textContent = texto || '';
    }

    function mostrarApenas(secao) {
      if (loginAviso) loginAviso.hidden = secao !== 'login';
      if (indisponivel) indisponivel.hidden = secao !== 'indisponivel';
      form.hidden = secao !== 'form';
    }

    function texto(valor) {
      return typeof valor === 'string' ? valor.trim() : '';
    }

    function contextoPedido(igreja) {
      igreja = igreja || {};
      var partes = ['Local: ' + (texto(igreja.name) || 'Paróquia')];
      var endereco = texto(igreja.address);
      if (endereco) partes.push(endereco);
      var cidade = texto(igreja.city);
      var uf = texto(igreja.region);
      if (cidade && uf) partes.push(cidade + ' / ' + uf);
      else if (cidade) partes.push(cidade);
      else if (uf) partes.push(uf);
      return partes.join(' — ');
    }

    function limparFormulario() {
      definirErro('');
      definirStatus('');
      if (mensagem) mensagem.value = '';
    }

    function focarMensagem() {
      if (!mensagem) return;
      try {
        mensagem.focus({ preventScroll: true });
      } catch (e) {
        mensagem.focus();
      }
    }

    function abrir(igreja) {
      igrejaAtual = igreja || null;
      origemFoco = document.activeElement;
      painel.hidden = false;
      limparFormulario();
      if (contexto) contexto.textContent = contextoPedido(igrejaAtual);
      aoAbrir();
      if (!comunidade || !auth || !auth.auth || typeof auth.auth.getSession !== 'function') {
        mostrarApenas('indisponivel');
        return;
      }
      auth.auth.getSession().then(function (resultado) {
        if (painel.hidden) return;
        var sessao = resultado && resultado.data ? resultado.data.session : null;
        if (!sessao) {
          mostrarApenas('login');
          return;
        }
        mostrarApenas('form');
        focarMensagem();
      }, function () {
        if (painel.hidden) return;
        mostrarApenas('indisponivel');
      });
    }

    function fechar() {
      painel.hidden = true;
      limparFormulario();
      igrejaAtual = null;
      if (origemFoco && typeof origemFoco.focus === 'function' && document.contains(origemFoco)) {
        try {
          origemFoco.focus({ preventScroll: true });
        } catch (e) {
          origemFoco.focus();
        }
      }
    }

    if (btnFechar) btnFechar.addEventListener('click', fechar);
    if (btnCancelar) btnCancelar.addEventListener('click', fechar);

    form.addEventListener('submit', function (evento) {
      evento.preventDefault();
      if (enviando) return;
      definirErro('');
      if (!comunidade || typeof comunidade.enviarPedidoAtualizacao !== 'function') {
        definirErro('Envio de pedido indisponível neste momento. Tente novamente mais tarde.');
        return;
      }
      enviando = true;
      var textoOriginal = btnEnviar ? btnEnviar.textContent : 'Enviar pedido';
      if (btnEnviar) {
        btnEnviar.disabled = true;
        btnEnviar.textContent = 'Enviando…';
      }
      var promessa = comunidade.enviarPedidoAtualizacao(igrejaAtual, mensagem ? mensagem.value : '');
      promessa.then(function () {
        enviando = false;
        if (btnEnviar) {
          btnEnviar.disabled = false;
          btnEnviar.textContent = textoOriginal;
        }
        var igreja = igrejaAtual;
        fechar();
        aoEnviar(igreja);
      }, function (erro) {
        enviando = false;
        if (btnEnviar) {
          btnEnviar.disabled = false;
          btnEnviar.textContent = textoOriginal;
        }
        var textoErro = erro && Array.isArray(erro.mensagens) && erro.mensagens.length
          ? erro.mensagens.join(' ')
          : (erro && erro.message) || 'Não foi possível enviar agora. Tente novamente.';
        definirErro(textoErro);
      });
    });

    return { abrir: abrir, fechar: fechar };
  }

  root.ParoquiasPedido = { iniciar: iniciar };
})(typeof window !== 'undefined' ? window : this);
