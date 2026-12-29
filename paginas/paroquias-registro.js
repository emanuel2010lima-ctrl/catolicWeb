(function (root) {
  'use strict';

  var OPCOES_TIPO_SERVICO = [['mass', 'Missa'], ['confession', 'Confissão'], ['adoration', 'Adoração']];
  var OPCOES_DIAS = [
    ['todos', 'Todos os dias'],
    ['seg-sex', 'Segunda a sexta'],
    ['seg-sab', 'Segunda a sábado'],
    ['SU', 'Domingo'],
    ['MO', 'Segunda'],
    ['TU', 'Terça'],
    ['WE', 'Quarta'],
    ['TH', 'Quinta'],
    ['FR', 'Sexta'],
    ['SA', 'Sábado']
  ];
  var TEXTO_LOCALIZACAO_PADRAO = 'Preencha o endereço e clique em "Localizar pelo endereço" ou marque o ponto no mapa.';

  function preencherSelect(select, opcoes, valorPadrao) {
    opcoes.forEach(function (par) {
      var option = document.createElement('option');
      option.value = par[0];
      option.textContent = par[1];
      select.appendChild(option);
    });
    select.value = valorPadrao;
  }

  function criarCampoHorario(texto, campo) {
    var label = document.createElement('label');
    var span = document.createElement('span');
    span.textContent = texto;
    label.appendChild(span);
    label.appendChild(campo);
    return label;
  }

  function iniciar(opcoes) {
    opcoes = opcoes || {};
    var painel = document.getElementById('painel-registro-paroquia');
    var form = document.getElementById('form-registro-paroquia');
    var botao = document.getElementById('btn-registrar-paroquia');
    if (!painel || !form || !botao) return null;

    var comunidade = opcoes.comunidade || null;
    var dados = opcoes.dados || null;
    var mapa = opcoes.mapa || null;
    var auth = opcoes.auth || null;
    var aoSalvar = typeof opcoes.aoSalvar === 'function' ? opcoes.aoSalvar : function () {};

    var btnFechar = document.getElementById('btn-fechar-registro');
    var loginAviso = document.getElementById('registro-login-aviso');
    var indisponivel = document.getElementById('registro-indisponivel');
    var campoTipo = document.getElementById('registro-tipo');
    var campoNome = document.getElementById('registro-nome');
    var campoEndereco = document.getElementById('registro-endereco');
    var campoCidade = document.getElementById('registro-cidade');
    var campoUf = document.getElementById('registro-uf');
    var campoLat = document.getElementById('registro-lat');
    var campoLng = document.getElementById('registro-lng');
    var campoTelefone = document.getElementById('registro-telefone');
    var campoSite = document.getElementById('registro-site');
    var campoObservacoes = document.getElementById('registro-observacoes');
    var horarios = document.getElementById('registro-horarios');
    var btnAdicionarHorario = document.getElementById('btn-adicionar-horario');
    var btnLocalizar = document.getElementById('btn-localizar-endereco');
    var btnEscolherMapa = document.getElementById('btn-escolher-mapa');
    var statusLocalizacao = document.getElementById('registro-localizacao-status');
    var erroEl = document.getElementById('registro-erro');
    var statusEl = document.getElementById('registro-status');
    var btnSalvar = document.getElementById('btn-salvar-registro');
    var btnCancelar = document.getElementById('btn-cancelar-registro');

    var lat = null;
    var lng = null;
    var escolhendoMapa = false;
    var salvando = false;
    var marcadorEscolha = null;
    var camadaEscolha = null;
    if (mapa && root.L) camadaEscolha = root.L.layerGroup().addTo(mapa);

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

    function definirStatusLocalizacao(texto) {
      if (statusLocalizacao) statusLocalizacao.textContent = texto || '';
    }

    function definirCoordenadas(novaLat, novaLng) {
      lat = typeof novaLat === 'number' && isFinite(novaLat) ? novaLat : null;
      lng = typeof novaLng === 'number' && isFinite(novaLng) ? novaLng : null;
      if (campoLat) campoLat.value = lat === null ? '' : String(lat);
      if (campoLng) campoLng.value = lng === null ? '' : String(lng);
    }

    function limparMarcadorEscolha() {
      if (marcadorEscolha && camadaEscolha) camadaEscolha.removeLayer(marcadorEscolha);
      marcadorEscolha = null;
    }

    function sairDoModoMapa() {
      escolhendoMapa = false;
      if (mapa) {
        mapa.off('click', aoClicarMapa);
        var container = mapa.getContainer ? mapa.getContainer() : null;
        if (container) container.classList.remove('paroquias-mapa-escolhendo');
      }
      if (btnEscolherMapa) btnEscolherMapa.setAttribute('aria-pressed', 'false');
    }

    function aoClicarMapa(evento) {
      if (!evento || !evento.latlng) return;
      definirCoordenadas(evento.latlng.lat, evento.latlng.lng);
      limparMarcadorEscolha();
      if (root.L && camadaEscolha) {
        var cor = '';
        try {
          cor = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
        } catch (e) {
          cor = '';
        }
        marcadorEscolha = root.L.circleMarker([lat, lng], {
          radius: 8,
          color: cor || '#efc200',
          weight: 2,
          fillOpacity: 0.9
        }).addTo(camadaEscolha);
      }
      definirStatusLocalizacao('Localização marcada no mapa.');
      sairDoModoMapa();
    }

    function entrarNoModoMapa() {
      if (!mapa || !root.L) {
        definirStatusLocalizacao('Mapa indisponível neste momento.');
        return;
      }
      escolhendoMapa = true;
      if (btnEscolherMapa) btnEscolherMapa.setAttribute('aria-pressed', 'true');
      var container = mapa.getContainer ? mapa.getContainer() : null;
      if (container) container.classList.add('paroquias-mapa-escolhendo');
      definirStatusLocalizacao('Clique no mapa para marcar o local.');
      mapa.on('click', aoClicarMapa);
    }

    function criarLinhaHorario() {
      var linha = document.createElement('div');
      linha.className = 'paroquias-horario-linha';

      var selKind = document.createElement('select');
      selKind.setAttribute('data-campo', 'kind');
      selKind.setAttribute('aria-label', 'Tipo de celebração');
      preencherSelect(selKind, OPCOES_TIPO_SERVICO, 'mass');

      var selDias = document.createElement('select');
      selDias.setAttribute('data-campo', 'dias');
      selDias.setAttribute('aria-label', 'Dias da semana');
      preencherSelect(selDias, OPCOES_DIAS, 'todos');

      var inputHora = document.createElement('input');
      inputHora.type = 'time';
      inputHora.setAttribute('data-campo', 'hora');
      inputHora.setAttribute('aria-label', 'Horário');

      var btnRemover = document.createElement('button');
      btnRemover.type = 'button';
      btnRemover.className = 'paroquias-acao';
      btnRemover.setAttribute('aria-label', 'Remover horário');
      var icone = document.createElement('i');
      icone.className = 'fa-solid fa-trash';
      icone.setAttribute('aria-hidden', 'true');
      btnRemover.appendChild(icone);
      btnRemover.addEventListener('click', function () {
        if (linha.parentNode) linha.parentNode.removeChild(linha);
        atualizarBotaoAdicionarHorario();
      });

      linha.appendChild(criarCampoHorario('Tipo', selKind));
      linha.appendChild(criarCampoHorario('Dias', selDias));
      linha.appendChild(criarCampoHorario('Horário', inputHora));
      linha.appendChild(btnRemover);
      return linha;
    }

    function atualizarBotaoAdicionarHorario() {
      if (!btnAdicionarHorario || !horarios) return;
      var total = horarios.querySelectorAll('.paroquias-horario-linha').length;
      btnAdicionarHorario.disabled = total >= 30;
    }

    function coletarHorarios() {
      if (!horarios) return [];
      return Array.prototype.map.call(horarios.querySelectorAll('.paroquias-horario-linha'), function (linha) {
        var kind = linha.querySelector('[data-campo="kind"]');
        var dias = linha.querySelector('[data-campo="dias"]');
        var hora = linha.querySelector('[data-campo="hora"]');
        return {
          kind: kind ? kind.value : '',
          dias: dias ? dias.value : '',
          hora: hora ? hora.value : ''
        };
      });
    }

    function limparFormulario() {
      form.reset();
      if (horarios) horarios.textContent = '';
      definirCoordenadas(null, null);
      limparMarcadorEscolha();
      definirStatusLocalizacao(TEXTO_LOCALIZACAO_PADRAO);
      definirErro('');
      definirStatus('');
      atualizarBotaoAdicionarHorario();
    }

    function mostrarApenas(secao) {
      if (loginAviso) loginAviso.hidden = secao !== 'login';
      if (indisponivel) indisponivel.hidden = secao !== 'indisponivel';
      form.hidden = secao !== 'form';
    }

    function focarPrimeiroCampo() {
      if (!campoNome) return;
      try {
        campoNome.focus({ preventScroll: true });
      } catch (e) {
        campoNome.focus();
      }
    }

    function abrir() {
      painel.hidden = false;
      botao.setAttribute('aria-expanded', 'true');
      definirErro('');
      definirStatus('');
      if (!comunidade || !dados || !mapa || !auth || !auth.auth || typeof auth.auth.getSession !== 'function') {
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
        focarPrimeiroCampo();
      }, function () {
        if (painel.hidden) return;
        mostrarApenas('indisponivel');
      });
    }

    function fechar() {
      sairDoModoMapa();
      painel.hidden = true;
      botao.setAttribute('aria-expanded', 'false');
      definirErro('');
      definirStatus('');
      try {
        botao.focus({ preventScroll: true });
      } catch (e) {
        botao.focus();
      }
    }

    botao.addEventListener('click', function () {
      if (painel.hidden) abrir();
      else fechar();
    });

    if (btnFechar) btnFechar.addEventListener('click', fechar);

    if (btnCancelar) {
      btnCancelar.addEventListener('click', function () {
        sairDoModoMapa();
        limparFormulario();
        fechar();
      });
    }

    if (btnAdicionarHorario && horarios) {
      btnAdicionarHorario.addEventListener('click', function () {
        if (horarios.querySelectorAll('.paroquias-horario-linha').length >= 30) return;
        horarios.appendChild(criarLinhaHorario());
        atualizarBotaoAdicionarHorario();
      });
    }

    if (btnLocalizar) {
      btnLocalizar.addEventListener('click', function () {
        if (btnLocalizar.disabled) return;
        var endereco = campoEndereco ? campoEndereco.value.trim() : '';
        var cidade = campoCidade ? campoCidade.value.trim() : '';
        var uf = campoUf ? campoUf.value.trim() : '';
        if (!endereco || !cidade) {
          definirStatusLocalizacao('Informe endereço e cidade para localizar.');
          return;
        }
        if (!dados || typeof dados.geocodificarEndereco !== 'function') {
          definirStatusLocalizacao('Não foi possível localizar o endereço agora. Escolha o ponto no mapa.');
          return;
        }
        btnLocalizar.disabled = true;
        definirStatusLocalizacao('Localizando endereço…');
        var consulta = [endereco, cidade, uf].filter(Boolean).join(', ');
        dados.geocodificarEndereco(consulta).then(function (resultado) {
          btnLocalizar.disabled = false;
          if (!resultado || typeof resultado.lat !== 'number' || typeof resultado.lng !== 'number') {
            definirStatusLocalizacao('Endereço não encontrado. Ajuste o endereço ou escolha o ponto no mapa.');
            return;
          }
          definirCoordenadas(resultado.lat, resultado.lng);
          definirStatusLocalizacao('Localização definida pelo endereço. Ajuste no mapa se precisar.');
        }, function () {
          btnLocalizar.disabled = false;
          definirStatusLocalizacao('Não foi possível localizar o endereço agora. Escolha o ponto no mapa.');
        });
      });
    }

    if (btnEscolherMapa) {
      btnEscolherMapa.addEventListener('click', function () {
        if (escolhendoMapa) {
          sairDoModoMapa();
          definirStatusLocalizacao('Seleção no mapa cancelada.');
          return;
        }
        entrarNoModoMapa();
      });
    }

    document.addEventListener('keydown', function (evento) {
      if (evento.key === 'Escape' && escolhendoMapa) {
        sairDoModoMapa();
        definirStatusLocalizacao('Seleção no mapa cancelada.');
      }
    });

    form.addEventListener('submit', function (evento) {
      evento.preventDefault();
      if (salvando) return;
      definirErro('');
      if (!comunidade || typeof comunidade.salvar !== 'function') {
        definirErro('Cadastro indisponível neste momento. Tente novamente mais tarde.');
        return;
      }
      var dadosFormulario = {
        kind: campoTipo ? campoTipo.value : '',
        name: campoNome ? campoNome.value.trim() : '',
        address: campoEndereco ? campoEndereco.value.trim() : '',
        city: campoCidade ? campoCidade.value.trim() : '',
        region: campoUf ? campoUf.value : '',
        phone: campoTelefone ? campoTelefone.value.trim() : '',
        url: campoSite ? campoSite.value.trim() : '',
        notes: campoObservacoes ? campoObservacoes.value.trim() : '',
        lat: lat,
        lng: lng,
        horarios: coletarHorarios()
      };
      salvando = true;
      var textoOriginal = btnSalvar ? btnSalvar.textContent : 'Registrar';
      if (btnSalvar) {
        btnSalvar.disabled = true;
        btnSalvar.textContent = 'Registrando…';
      }
      comunidade.salvar(dadosFormulario).then(function (igreja) {
        salvando = false;
        if (btnSalvar) {
          btnSalvar.disabled = false;
          btnSalvar.textContent = textoOriginal;
        }
        sairDoModoMapa();
        limparFormulario();
        fechar();
        aoSalvar(igreja);
      }, function (erro) {
        salvando = false;
        if (btnSalvar) {
          btnSalvar.disabled = false;
          btnSalvar.textContent = textoOriginal;
        }
        var mensagem = erro && Array.isArray(erro.mensagens) && erro.mensagens.length
          ? erro.mensagens.join(' ')
          : (erro && erro.message) || 'Não foi possível salvar agora. Tente novamente.';
        definirErro(mensagem);
      });
    });

    atualizarBotaoAdicionarHorario();
    return { abrir: abrir, fechar: fechar };
  }

  root.ParoquiasRegistro = { iniciar: iniciar };
})(typeof window !== 'undefined' ? window : this);
