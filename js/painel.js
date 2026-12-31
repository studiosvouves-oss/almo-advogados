(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const no = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
  const demo = dados.modo === 'demo';
  const quando = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const peso = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB';

  let relogio;
  function recado(t, erro) { const r = $('#recado'); r.textContent = t; r.className = 'mostra' + (erro ? ' erro' : ''); clearTimeout(relogio); relogio = setTimeout(() => r.className = '', erro ? 7000 : 3500); }
  const tentar = async (fn, falha) => { try { return await fn(); } catch (e) { console.error(e); recado(falha, true); } };
  function confirmar(texto) {
    const d = $('#confirma'); $('#confirma-texto').textContent = texto; d.showModal();
    return new Promise(ok => {
      let resposta = false;
      $$('button', d).forEach(b => b.onclick = () => { resposta = b.value === 'sim'; d.close(); });
      d.onclose = () => ok(resposta);
    });
  }

  /* entrada */
  function porta(qual) {
    $('#painel').hidden = true; $('#porta').hidden = false;
    ['demo', 'login', 'nova'].forEach(q => $('#porta-' + q).hidden = q !== qual);
  }
  async function entrar() {
    $('#porta').hidden = true; $('#painel').hidden = false; $('#faixa').hidden = !demo;
    tela(); await contar();
  }
  $('#abrir-demo').onclick = async () => { await dados.entrar(); entrar(); };
  $('#sair').onclick = async () => { $('#painel').hidden = true; await tentar(() => dados.sair(), 'Não foi possível sair.'); location.replace(location.pathname); location.reload(); };
  $('#porta-login').onsubmit = async e => {
    e.preventDefault(); const f = e.target, a = $('.aviso', f), b = $('.botao', f);
    b.disabled = true; a.textContent = 'Entrando…'; a.classList.remove('erro');
    try { await dados.entrar($('#email').value.trim(), $('#senha').value); a.textContent = ''; f.reset(); entrar(); }
    catch (x) { a.textContent = x.message; a.classList.add('erro'); }
    b.disabled = false;
  };
  $('#esqueci').onclick = async () => {
    const a = $('#porta-login .aviso'), email = $('#email').value.trim(); a.classList.remove('erro');
    if (!email) { a.textContent = 'Digite o e-mail acima e toque de novo.'; return $('#email').focus(); }
    try { await dados.pedirNovaSenha(email); a.textContent = 'Se o e-mail tiver acesso, o link para trocar a senha chegará em instantes.'; }
    catch { a.textContent = 'Não foi possível enviar agora. Tente mais tarde.'; a.classList.add('erro'); }
  };
  $('#porta-nova').onsubmit = async e => {
    e.preventDefault(); const a = $('.aviso', e.target);
    try { await dados.trocarSenha($('#nova').value); await dados.sair(); porta('login'); recado('Senha trocada. Entre com a nova senha.'); }
    catch { a.textContent = 'A senha não foi trocada. Peça um novo link.'; a.classList.add('erro'); }
  };

  /* telas */
  const telas = { mensagens: verMensagens, documentos: verDocumentos, textos: verTextos, contatos: verContatos };
  function tela() {
    if ($('#painel').hidden) return;
    const nome = telas[location.hash.slice(1)] ? location.hash.slice(1) : 'mensagens';
    $$('[data-tela]').forEach(s => s.hidden = s.dataset.tela !== nome);
    $$('.lado nav a').forEach(a => a.hash === '#' + nome ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    scrollTo(0, 0);
    tentar(telas[nome], 'Não foi possível carregar. Atualize a página.');
  }
  addEventListener('hashchange', tela);
  async function contar() {
    const l = await tentar(() => dados.mensagens(), 'Não foi possível carregar as mensagens.') || [];
    const n = l.filter(m => m.situacao === 'nova').length;
    $('#novas').textContent = n; $('#novas').hidden = !n;
  }

  /* mensagens */
  let filtro = 'abertas';
  $$('[data-filtro]').forEach(b => b.onclick = () => { filtro = b.dataset.filtro; $$('[data-filtro]').forEach(x => x.setAttribute('aria-pressed', x === b)); tentar(verMensagens, 'Não foi possível carregar.'); });
  async function verMensagens() {
    const todas = await dados.mensagens();
    const lista = todas.filter(m => (m.situacao === 'arquivada') === (filtro === 'arquivada'));
    const muda = (m, s, t) => () => tentar(async () => { await dados.mudarMensagem(m.id, s); await verMensagens(); await contar(); recado(t); }, 'A alteração não foi salva.');
    $('#lista-mensagens').replaceChildren(...(lista.length ? lista.map(m => {
      const email = m.retorno.includes('@');
      let fone = m.retorno.replace(/\D/g, ''); if (fone.length <= 11) fone = '55' + fone;
      const acoes = no('div', { className: 'acoes' },
        no('a', { textContent: 'Responder', target: '_blank', rel: 'noopener', href: email ? 'mailto:' + encodeURIComponent(m.retorno).replace('%40', '@') : 'https://wa.me/' + fone }));
      if (m.situacao === 'nova') acoes.append(no('button', { type: 'button', textContent: 'Marcar como lida', onclick: muda(m, 'lida', 'Mensagem marcada como lida.') }));
      acoes.append(m.situacao === 'arquivada'
        ? no('button', { type: 'button', textContent: 'Voltar para em aberto', onclick: muda(m, 'lida', 'Mensagem de volta em aberto.') })
        : no('button', { type: 'button', textContent: 'Arquivar', onclick: muda(m, 'arquivada', 'Mensagem arquivada.') }),
        no('button', { type: 'button', className: 'apaga', textContent: 'Excluir', onclick: async () => {
          if (await confirmar(`Excluir a mensagem de ${m.nome}? Não dá para desfazer.`)) tentar(async () => { await dados.apagarMensagem(m.id); await verMensagens(); await contar(); recado('Mensagem excluída.'); }, 'A mensagem não foi excluída.');
        } }));
      return no('article', { className: 'item ' + (m.situacao === 'nova' ? 'nova' : '') },
        no('div', { className: 'item__alto' }, no('h2', { textContent: m.nome }), no('small', { textContent: quando(m.criado_em) })),
        no('small', { textContent: `${m.retorno} | ${m.assunto}` }), no('p', { textContent: m.mensagem }), acoes);
    }) : [no('p', { className: 'vazio', textContent: filtro === 'arquivada' ? 'Nenhuma mensagem arquivada.' : 'Nenhuma mensagem em aberto. Os contatos enviados pelo site aparecem aqui.' })]));
  }

  /* documentos */
  let docs = [];
  async function verDocumentos() {
    docs = await dados.documentos();
    $('#pastas').replaceChildren(...[...new Set(docs.map(d => d.pasta))].sort().map(p => new Option(p, p)));
    listar();
  }
  const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function listar() {
    const q = semAcento($('#procura').value.trim());
    const l = docs.filter(d => semAcento(d.nome + ' ' + d.pasta).includes(q));
    $('#lista-documentos').replaceChildren(...(l.length ? l.map(d => no('article', { className: 'item doc' },
      no('div', {}, no('h2', { textContent: d.nome }), no('small', { textContent: `${d.pasta} | ${peso(d.tamanho)} | ${quando(d.criado_em)}` })),
      no('div', { className: 'acoes' },
        no('button', { type: 'button', textContent: 'Baixar', onclick: () => tentar(async () => { const a = no('a', { href: await dados.enderecoDocumento(d), download: d.nome }); document.body.append(a); a.click(); a.remove(); }, 'Não foi possível baixar o documento.') }),
        no('button', { type: 'button', className: 'apaga', textContent: 'Excluir', onclick: async () => {
          if (await confirmar(`Excluir o documento ${d.nome}? Não dá para desfazer.`)) tentar(async () => { await dados.apagarDocumento(d); await verDocumentos(); recado('Documento excluído.'); }, 'O documento não foi excluído.');
        } }))))
      : [no('p', { className: 'vazio', textContent: q ? 'Nenhum documento com esse nome ou pasta.' : 'Nenhum documento guardado. Escolha um arquivo acima para começar.' })]));
  }
  $('#procura').oninput = listar;
  async function enviar(arquivos) {
    const pasta = $('#pasta').value.trim() || 'Geral', erros = []; let certos = 0;
    const campo = $('#arquivos'); campo.disabled = true;
    for (const a of arquivos) {
      recado(`Enviando ${a.name}…`);
      try { await dados.enviarDocumento(a, pasta); certos++; } catch (e) { console.error(e); erros.push(`${a.name}: ${/^(Formato|O arquivo)/.test(e.message) ? e.message : 'não foi enviado.'}`); }
    }
    campo.disabled = false; campo.value = '';
    await tentar(verDocumentos, 'Não foi possível atualizar a lista.');
    if (erros.length) recado(erros.join(' '), true); else if (certos) recado(certos === 1 ? 'Documento guardado.' : `${certos} documentos guardados.`);
  }
  $('#envio').onsubmit = e => e.preventDefault();
  $('#arquivos').onchange = e => enviar([...e.target.files]);
  const solta = $('#solta');
  ['dragover', 'dragleave', 'drop'].forEach(t => solta.addEventListener(t, e => { e.preventDefault(); solta.classList.toggle('sobre', t === 'dragover'); if (t === 'drop') enviar([...e.dataTransfer.files]); }));

  /* textos e contatos: os originais são lidos da própria página do site */
  let originais;
  const lerOriginais = async () => originais ||= Object.fromEntries($$('[data-campo]', new DOMParser().parseFromString(await (await fetch('../index.html')).text(), 'text/html')).map(e => [e.dataset.campo, e.textContent.trim()]));
  const pegar = (o, c) => c.split('.').reduce((x, k) => x?.[k], o);
  const por = (o, c, v) => { const p = c.split('.'), fim = p.pop(); p.reduce((x, k) => x[k] ||= {}, o)[fim] = v; };
  function editor(form, grupos, atual, base, dica) {
    form.replaceChildren(...grupos.map(([titulo, campos]) => no('fieldset', {}, no('legend', { textContent: titulo }), ...campos.map(([c, rotulo, longo, tipo]) => {
      const id = 'c-' + c.replaceAll('.', '-');
      const x = no(longo ? 'textarea' : 'input', { id, name: c, value: pegar(atual, c) || '', placeholder: base[c] || dica?.[c] || '', maxLength: longo ? 600 : 160 });
      if (longo) x.rows = 3; else x.type = tipo || 'text';
      return no('div', { className: 'campo' }, no('label', { htmlFor: id, textContent: rotulo }), x);
    }))), no('div', { className: 'salvar' }, no('button', { className: 'botao botao--azul', textContent: 'Salvar alterações' })));
    form.onsubmit = e => {
      e.preventDefault();
      const b = $('.botao', form); b.disabled = true;
      tentar(async () => {
        const novo = structuredClone(await dados.conteudo() || {});
        $$('input,textarea', form).forEach(x => por(novo, x.name, x.value.trim()));
        await dados.salvarConteudo(novo); recado('Alterações salvas. O site já mostra os novos dados.');
      }, 'As alterações não foram salvas.').finally(() => b.disabled = false);
    };
  }
  async function verTextos() {
    const [base, atual] = await Promise.all([lerOriginais(), dados.conteudo()]);
    editor($('#form-textos'), [
      ['Abertura', [['hero.titulo', 'Título'], ['hero.detalhe', 'Detalhe', true]]],
      ['Apresentação', [['manifesto.titulo', 'Frase principal'], ['manifesto.texto', 'Texto', true]]],
      ['Áreas de atuação', [['atuacao.apoio', 'Frase ao lado do título', true]]],
      ...[0, 1, 2, 3, 4].map(i => ['Área: ' + base[`areas.${i}.titulo`], [[`areas.${i}.titulo`, 'Nome da área'], [`areas.${i}.texto`, 'Descrição', true]]]),
      ['Escritório', [['escritorio.titulo', 'Título'], ['escritorio.texto', 'Texto', true]]],
    ], atual || {}, base);
  }
  async function verContatos() {
    const [base, atual] = await Promise.all([lerOriginais(), dados.conteudo()]);
    editor($('#form-contatos'), [['Como falar com o escritório', [
      ['contato.nome', 'Nome para contato'], ['contato.whatsapp', 'WhatsApp com DDD', false, 'tel'], ['contato.email', 'E-mail', false, 'email'],
      ['contato.endereco', 'Endereço', true], ['contato.linkedin', 'Link do LinkedIn', false, 'url']]]],
      atual || {}, base, { 'contato.whatsapp': '+55 61 9536-7979', 'contato.email': 'contato@seudominio.adv.br', 'contato.linkedin': 'https://www.linkedin.com/company/…' });
  }

  /* começo */
  (async () => {
    if (!demo) {
      const recuperar = location.hash.includes('type=recovery');
      try {
        const c = await dados.cliente();
        let trocando = recuperar;
        c.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { trocando = true; porta('nova'); } });
        if (trocando) return porta('nova');
        const dentro = await dados.sessao();
        if (trocando) return;
        return dentro ? entrar() : porta('login');
      } catch (e) { console.error(e); porta('login'); return recado('Sem conexão com o banco de dados. Tente de novo em instantes.', true); }
    }
    await dados.sessao() ? entrar() : porta('demo');
  })();
})();
