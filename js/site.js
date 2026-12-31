(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const raiz = document.documentElement;
  let numero = '556195367979';

  /* quebras de linha: mede as palavras e escolhe a melhor divisão, sem palavra sozinha,
     sem linha terminando em artigo ou preposição e sem frase nova no fim da linha */
  const CURTA = /^\(?(a|o|e|as|os|ou|à|ao|às|aos|de|do|da|dos|das|em|no|na|nos|nas|um|uma|com|por|para|pelo|pela|pelos|pelas|que|se)$/i;
  const regua = document.createElement('canvas').getContext('2d'), original = new Map();
  function quebrar(e) {
    const texto = original.get(e), est = getComputedStyle(e), p = texto.split(/\s+/), n = p.length;
    const larg = e.clientWidth - parseFloat(est.paddingLeft) - parseFloat(est.paddingRight) - 2;
    regua.font = `${est.fontWeight} ${est.fontSize} ${est.fontFamily}`; regua.letterSpacing = est.letterSpacing === 'normal' ? '0px' : est.letterSpacing;
    const mede = (i, j) => regua.measureText(p.slice(i, j).join(' ')).width;
    if (larg < 60 || n < 3 || texto.includes('\n') || mede(0, n) <= larg) return e.textContent = texto;
    const titulo = /^H\d$/.test(e.tagName), custo = [0], volta = [];
    for (let j = 1; j <= n; j++) {
      custo[j] = Infinity;
      for (let i = j - 1; i >= 0; i--) {
        const w = mede(i, j); if (w > larg && j - i > 1) break;
        const fim = j === n, so = j - i === 1, vazio = Math.max(0, 1 - w / larg);
        let c = custo[i] + .12 + vazio * vazio * (fim ? titulo ? .8 : 0 : 2);
        if (so) c += e.tagName === 'H3' ? (i ? 1 : 1.4) : fim ? 2 : 1.4;
        if (!fim && CURTA.test(p[j - 1])) c += 1.6;
        if (!fim && !so && /[.!?]$/.test(p[j - 2])) c += 1.2;
        if (c < custo[j]) { custo[j] = c; volta[j] = i; }
      }
    }
    const linhas = []; for (let j = n; j > 0; j = volta[j]) linhas.unshift(p.slice(volta[j], j).join(' '));
    e.replaceChildren(...linhas.flatMap((l, k) => k ? [' ', document.createElement('br'), l] : [l]));
  }
  /* o filete da abertura tem a largura do título, como na marca */
  const filete = () => { const h = $('.hero h1'), r = document.createRange(); r.selectNodeContents(h); h.parentElement.style.setProperty('--titulo', Math.ceil(r.getBoundingClientRect().width) + 'px'); };
  const escrever = (e, t) => { original.set(e, t.trim()); quebrar(e); if (e.matches('.hero h1')) filete(); };
  const fontes = Promise.all(['500 1em "Cormorant Garamond"', '400 1em Inter'].map(f => document.fonts.load(f))).catch(() => {});
  const pronto = fontes.then(() => document.fonts.ready).then(() => {
    $$('main :is(h1,h2,h3,p,dt,dd):not(.aviso)').forEach(e => e.children.length || original.has(e) || escrever(e, e.textContent));
    original.forEach((_, e) => quebrar(e)); filete();
  });
  let antes = innerWidth, espera;
  addEventListener('resize', () => { if (innerWidth === antes) return; antes = innerWidth; clearTimeout(espera); espera = setTimeout(() => { original.forEach((_, e) => quebrar(e)); filete(); }, 80); });

  /* topo e menu */
  const topo = $('#topo'), abre = $('.abre-menu');
  const rolar = () => topo.classList.toggle('solto', scrollY > 40);
  addEventListener('scroll', rolar, { passive: true }); rolar();
  const menu = aberto => { document.body.classList.toggle('menu-aberto', aberto); abre.setAttribute('aria-expanded', aberto); abre.textContent = aberto ? 'Fechar' : 'Menu'; };
  abre.addEventListener('click', () => menu(!document.body.classList.contains('menu-aberto')));
  $('#menu').addEventListener('click', e => e.target.closest('a') && menu(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-aberto')) { menu(false); abre.focus(); } });
  matchMedia('(min-width:861px)').addEventListener('change', () => menu(false));
  $$('[data-ano]').forEach(e => e.textContent = new Date().getFullYear());

  /* movimento: os arcos se erguem e a linha do método acompanha a rolagem */
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches && 'IntersectionObserver' in window) {
    const arcada = $('.arcada');
    if (arcada.getBoundingClientRect().top > innerHeight) {
      arcada.classList.add('anima');
      new IntersectionObserver((v, o) => v.some(x => x.isIntersecting) && (arcada.classList.add('visto'), o.disconnect()), { rootMargin: '0px 0px -12% 0px' }).observe(arcada);
    }
    const passos = $('.passos');
    const linha = () => {
      const c = passos.getBoundingClientRect(), deitada = innerWidth > 1080;
      const v = deitada ? (innerHeight * .95 - c.top) / (innerHeight * .45) : (innerHeight * .75 - c.top) / c.height;
      passos.style.setProperty('--avanco', Math.max(0, Math.min(1, v)));
    };
    addEventListener('scroll', linha, { passive: true }); addEventListener('resize', linha); linha();
  }

  /* textos editados no painel */
  const linkWhats = texto => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
  function contatos(c = {}) {
    if (c.whatsapp) {
      numero = c.whatsapp.replace(/\D/g, '');
      if (numero.length <= 11) numero = '55' + numero;
      $$('[data-whats-texto]').forEach(e => e.textContent = c.whatsapp);
    }
    $$('[data-whats]').forEach(e => e.href = linkWhats('Olá, gostaria de falar com o escritório Almo Advogados.'));
    if (c.email) { const a = $('[data-email]'); a.href = 'mailto:' + c.email; a.textContent = c.email; $('[data-linha=email]').hidden = false; }
    if (/^https:\/\/([a-z]+\.)?linkedin\.com\//.test(c.linkedin || '')) { $('[data-linkedin]').href = c.linkedin; $('[data-linha=linkedin]').hidden = false; }
  }
  const assuntos = () => {
    const s = $('#assunto'), atual = s.value;
    s.replaceChildren(s.options[0], ...$$('.arco h3').map(h => new Option(original.get(h) || h.textContent)));
    s.value = atual;
  };
  contatos(); assuntos();
  Promise.all([dados.conteudo(), pronto]).then(([d]) => {
    if (!d) return;
    $$('[data-campo]').forEach(e => {
      const v = e.dataset.campo.split('.').reduce((o, k) => o?.[k], d);
      if (typeof v === 'string' && v.trim()) escrever(e, v);
    });
    contatos(d.contato); assuntos();
  }).catch(e => console.warn('Textos do painel indisponíveis; mantidos os originais.', e.message));

  /* formulário */
  const form = $('#form-contato'), aviso = $('.aviso', form), botao = $('button', form);
  if (dados.modo === 'demo') botao.textContent = 'Continuar no WhatsApp';
  const dizer = (t, erro) => { aviso.textContent = t; aviso.classList.toggle('erro', !!erro); };
  form.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.site.value) return;
    const m = Object.fromEntries(['nome', 'retorno', 'assunto', 'mensagem'].map(k => [k, form[k].value.trim()]));
    const falta = ['nome', 'retorno', 'mensagem'].filter(k => !m[k]);
    falta.forEach(k => form[k].setAttribute('aria-invalid', 'true'));
    if (falta.length) { form[falta[0]].focus(); return dizer('Preencha nome, telefone ou e-mail e a mensagem.', true); }
    const contatoValido = /^\S+@\S+\.\S{2,}$/.test(m.retorno) || m.retorno.replace(/\D/g, '').length >= 10;
    if (!contatoValido) { form.retorno.setAttribute('aria-invalid', 'true'); form.retorno.focus(); return dizer('Informe um e-mail válido ou um telefone com DDD.', true); }
    if (!form.aceite.checked) { form.aceite.focus(); return dizer('Marque a concordância com a política de privacidade.', true); }
    if (dados.modo === 'demo') {
      window.open(linkWhats(`Olá, sou ${m.nome}. Assunto: ${m.assunto}. ${m.mensagem} Contato: ${m.retorno}`), '_blank', 'noopener');
      dizer('A conversa foi aberta no WhatsApp. Confira o texto e toque em enviar.');
      dados.criarMensagem(m).catch(() => {});
      return;
    }
    botao.disabled = true; dizer('Enviando…');
    try { await dados.criarMensagem(m); form.reset(); dizer('Mensagem enviada. O escritório retornará pelo contato informado.'); }
    catch { dizer('A mensagem não foi enviada. Tente de novo ou fale pelo WhatsApp.', true); }
    botao.disabled = false;
  });
})();
