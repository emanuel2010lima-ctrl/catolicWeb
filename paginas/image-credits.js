(() => {
  const imageCredits = {
    'bannerig.jpg': {
      label: 'Pietro Perugino, Cristo entregando as chaves a São Pedro (1481–1482)',
      rights: 'Afresco da Capela Sistina. A obra original é de domínio público; a origem desta reprodução local não foi identificada.',
      url: 'https://commons.wikimedia.org/wiki/File:Christ_Handing_the_Keys_to_St._Peter_by_Pietro_Perugino.jpg'
    },
    'batismo.jpg': {
      label: 'Pietro Perugino e oficina, Batismo de Cristo (c. 1482)',
      rights: 'Afresco da Capela Sistina, obra original em domínio público. Fonte/autoria desta reprodução não identificada.',
      url: 'https://commons.wikimedia.org/wiki/File:Perugino,_battesimo_di_cristo_03.jpg'
    },
    'uncaoenfermos.jpg': {
      label: 'Imagem de Unção dos Enfermos (uncaoEnfermos.jpg)',
      rights: 'A credencial C2PA incorporada indica composição com mídia gerada por Adobe Firefly. A autoria humana e a titularidade não estão informadas no arquivo.',
      url: 'https://www.adobe.com/ai/overview/firefly/gen-ai-approach.html'
    },
    'bannersf.png': {
      label: 'Imagem religiosa (bannerSf.png)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'bannersa.png': {
      label: 'Imagem de ordenação episcopal (bannersa.png)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'bibliabanner.webp': {
      label: 'Vitral com símbolos dos evangelistas (bibliabanner.webp)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'brev.jpg': {
      label: 'Ilustração litúrgica medieval (brev.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'confissaojesus.jpg': {
      label: 'Imagem religiosa de Jesus e uma pessoa ajoelhada (confissaojesus.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'familia.jpg': {
      label: 'Imagem da Sagrada Família (familia.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'jesusporta.jpg': {
      label: 'Imagem de Jesus junto a uma porta (jesusPorta.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'jspd.jpg': {
      label: 'Imagem de Cristo e São Pedro (jsPd.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'jbjc.avif': {
      label: 'Imagem de Jesus sendo batizado (jbJc.avif)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'matrivoc.jpg': {
      label: 'Vitral da Sagrada Família (matrivoc.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'pentecostes.jpg': {
      label: 'Vitral de Pentecostes (pentecostes.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'santaceia.jpg': {
      label: 'Imagem da Última Ceia (santaceia.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'santidade.jpg': {
      label: 'Pintura do teto da Igreja da Ordem Terceira do Carmo, João Pessoa (foto: Vkbelli, 2007)',
      rights: 'Licença CC BY-SA 4.0. O arquivo local foi redimensionado.',
      url: 'https://commons.wikimedia.org/wiki/File:Santidade.jpg',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
    },
    'uncao_enfermos.webp': {
      label: 'Imagem da Unção dos Enfermos (uncao_enfermos.webp)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    },
    'santoantonio.jpg': {
      label: 'Imagem de Santo António (santoAntonio.jpg)',
      rights: 'Fonte/autoria não identificada. Titularidade não identificada.'
    },
    'intro.jpg': {
      label: 'Brasão da Paróquia de Santo António de Lisboa (intro.jpg)',
      rights: 'Fonte/autoria não identificada. Titularidade não identificada.'
    },
    'bibliabanner.jpg': {
      label: 'Vitral com símbolos dos evangelistas (bibliabanner.jpg)',
      rights: 'Fonte/autoria não identificada. Licença também não identificada.'
    }
  };

  function filenameFromUrl(value) {
    try {
      const url = new URL(value, document.baseURI);
      if (url.origin !== window.location.origin) return '';
      return decodeURIComponent(url.pathname.split('/').pop()).toLowerCase();
    } catch {
      return '';
    }
  }

  function collectImageCredits() {
    const filenames = new Set();
    document.querySelectorAll('img[src], source[src], link[rel~="icon"]').forEach(element => {
      const filename = filenameFromUrl(element.currentSrc || element.src || element.href);
      if (imageCredits[filename]) filenames.add(filename);
    });
    const backgroundUrlPattern = /url\((?:['"])?([^'")]+)(?:['"])?\)/g;
    document.querySelectorAll('*').forEach(element => {
      const backgroundImage = getComputedStyle(element).backgroundImage;
      for (const match of backgroundImage.matchAll(backgroundUrlPattern)) {
        const filename = filenameFromUrl(match[1]);
        if (imageCredits[filename]) filenames.add(filename);
      }
    });
    return [...filenames].sort((a, b) => imageCredits[a].label.localeCompare(imageCredits[b].label, 'pt-BR'));
  }

  function renderImageCredits() {
    const filenames = collectImageCredits();
    if (!filenames.length) return;

    let section = document.getElementById('image-rights-credits');
    if (!section) {
      section = document.createElement('section');
      section.id = 'image-rights-credits';
      section.className = 'image-rights-credits';
      section.setAttribute('aria-labelledby', 'image-rights-heading');
      const heading = document.createElement('h2');
      heading.id = 'image-rights-heading';
      heading.textContent = 'Créditos e direitos das imagens';
      section.append(heading, document.createElement('ul'));
      const footer = document.querySelector('footer');
      if (footer) footer.before(section);
      else document.body.append(section);
    }

    const list = section.querySelector('ul');
    const currentCredits = filenames.map(filename => {
      const credit = imageCredits[filename];
      return `${filename}:${credit.label}:${credit.rights}:${credit.url || ''}:${credit.licenseUrl || ''}`;
    }).join('|');
    if (section.dataset.credits === currentCredits) return;
    section.dataset.credits = currentCredits;
    const imageItems = filenames.map(filename => {
      const credit = imageCredits[filename];
      const item = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = credit.label;
      const rights = document.createElement('span');
      rights.textContent = ` — ${credit.rights}`;
      item.append(title, rights);
      if (credit.url) {
        const link = document.createElement('a');
        link.href = credit.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Detalhes da imagem';
        item.append(document.createTextNode(' '), link);
      }
      if (credit.licenseUrl) {
        const link = document.createElement('a');
        link.href = credit.licenseUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Licença CC BY-SA 4.0';
        item.append(document.createTextNode(' '), link);
      }
      return item;
    });
    list.replaceChildren(...imageItems);
  }

  const style = document.createElement('style');
  style.textContent = `
    .image-rights-credits { max-width: 1320px; margin: 1.5rem auto; padding: 1rem 1.25rem; border: 1px solid var(--border, #333); border-radius: .5rem; background: var(--surface, #1a1a1a); color: var(--fg, #fff); font-size: .875rem; }
    .image-rights-credits h2 { margin: 0 0 .75rem; color: var(--accent, #efc200); font-size: 1rem; font-weight: 700; }
    .image-rights-credits ul { margin: .75rem 0 0; padding-left: 1.25rem; }
    .image-rights-credits li + li { margin-top: .5rem; }
    .image-rights-credits a { color: var(--link, #efc200); }
    [data-theme="light"] .image-rights-credits { --surface: #fff7f5; --fg: #382326; --border: #e4c3c0; --accent: #9b263d; --link: #9b263d; }
  `;
  document.head.append(style);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderImageCredits);
  else renderImageCredits();
})();
