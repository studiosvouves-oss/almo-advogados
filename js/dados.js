// Camada de dados única do site e do painel. Mesmas funções nos dois modos.
(() => {
  const cfg = window.ALMO_CONFIG || {};
  const online = !!(cfg.url && cfg.chavePublica);
  const raiz = new URL('.', document.currentScript.src);
  const LIMITE = 25 * 1024 * 1024;
  const TIPOS = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  const tipoDe = nome => TIPOS[nome.split('.').pop().toLowerCase()];
  function conferir(arquivo) {
    if (!tipoDe(arquivo.name)) throw new Error('Formato não aceito. Use PDF, Word, Excel, JPG ou PNG.');
    if (!arquivo.size) throw new Error('O arquivo está vazio.');
    if (arquivo.size > LIMITE) throw new Error('O arquivo passa de 25 MB.');
  }

  /* ---------- demonstração: IndexedDB do navegador ---------- */
  function demo() {
    let aberto;
    const abrir = () => aberto ||= new Promise((ok, falha) => {
      const r = indexedDB.open('almo-demonstracao', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('conteudo');
        r.result.createObjectStore('mensagens', { keyPath: 'id' });
        r.result.createObjectStore('documentos', { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error);
    });
    const op = async (loja, modo, fn) => {
      const bd = await abrir();
      return new Promise((ok, falha) => {
        const t = bd.transaction(loja, modo), r = fn(t.objectStore(loja));
        t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => falha(t.error);
      });
    };
    const recentes = l => l.sort((a, b) => b.criado_em.localeCompare(a.criado_em));
    const novo = o => ({ id: crypto.randomUUID(), criado_em: new Date().toISOString(), ...o });
    return {
      modo: 'demo',
      sessao: async () => sessionStorage.getItem('almo-demo') === '1',
      entrar: async () => sessionStorage.setItem('almo-demo', '1'),
      sair: async () => sessionStorage.removeItem('almo-demo'),
      conteudo: async () => await op('conteudo', 'readonly', s => s.get('site')) || null,
      salvarConteudo: d => op('conteudo', 'readwrite', s => s.put(d, 'site')),
      criarMensagem: m => op('mensagens', 'readwrite', s => s.add(novo({ ...m, situacao: 'nova' }))),
      mensagens: async () => recentes(await op('mensagens', 'readonly', s => s.getAll())),
      mudarMensagem: async (id, situacao) => {
        const m = await op('mensagens', 'readonly', s => s.get(id));
        return op('mensagens', 'readwrite', s => s.put({ ...m, situacao }));
      },
      apagarMensagem: id => op('mensagens', 'readwrite', s => s.delete(id)),
      documentos: async () => recentes(await op('documentos', 'readonly', s => s.getAll())),
      enviarDocumento: async (arquivo, pasta) => {
        conferir(arquivo);
        return op('documentos', 'readwrite', s => s.add(novo({ nome: arquivo.name, pasta, tamanho: arquivo.size, arquivo: new Blob([arquivo], { type: tipoDe(arquivo.name) }) })));
      },
      enderecoDocumento: async d => { const u = URL.createObjectURL(d.arquivo); setTimeout(() => URL.revokeObjectURL(u), 60000); return u; },
      apagarDocumento: d => op('documentos', 'readwrite', s => s.delete(d.id)),
    };
  }

  /* ---------- online: Supabase ---------- */
  function supa() {
    let pronto;
    const cli = () => pronto ||= new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = new URL('vendor/supabase.js', raiz);
      s.onload = () => ok(window.supabase.createClient(cfg.url, cfg.chavePublica));
      s.onerror = () => { pronto = null; falha(new Error('Não foi possível carregar o banco de dados.')); };
      document.head.append(s);
    });
    const certo = ({ data, error }) => { if (error) throw error; return data; };
    const usar = async fn => certo(await fn(await cli()));
    return {
      modo: 'online',
      cliente: cli,
      sessao: async () => {
        const c = await cli();
        if (!(await c.auth.getSession()).data.session) return false;
        return certo(await c.rpc('eh_administrador')) === true;
      },
      entrar: async (email, senha) => {
        const c = await cli();
        const { error } = await c.auth.signInWithPassword({ email, password: senha });
        if (error) throw new Error(error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente de novo em instantes.');
        if (certo(await c.rpc('eh_administrador')) !== true) { await c.auth.signOut(); throw new Error('Esta conta não tem acesso ao painel.'); }
      },
      sair: async () => { await (await cli()).auth.signOut(); },
      pedirNovaSenha: email => usar(c => c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })),
      trocarSenha: senha => usar(c => c.auth.updateUser({ password: senha })),
      conteudo: async () => (await usar(c => c.from('conteudo').select('dados').eq('id', 1).maybeSingle()))?.dados || null,
      salvarConteudo: dados => usar(c => c.from('conteudo').upsert({ id: 1, dados }).select().single()),
      criarMensagem: m => usar(c => c.from('mensagens').insert(m)),
      mensagens: () => usar(c => c.from('mensagens').select('*').order('criado_em', { ascending: false }).limit(500)),
      mudarMensagem: (id, situacao) => usar(c => c.from('mensagens').update({ situacao }).eq('id', id).select().single()),
      apagarMensagem: id => usar(c => c.from('mensagens').delete().eq('id', id).select().single()),
      documentos: () => usar(c => c.from('documentos').select('*').order('criado_em', { ascending: false }).limit(1000)),
      enviarDocumento: async (arquivo, pasta) => {
        conferir(arquivo);
        const c = await cli();
        const caminho = crypto.randomUUID() + '.' + arquivo.name.split('.').pop().toLowerCase();
        certo(await c.storage.from('documentos').upload(caminho, new Blob([arquivo], { type: tipoDe(arquivo.name) }), { contentType: tipoDe(arquivo.name) }));
        const { error } = await c.from('documentos').insert({ nome: arquivo.name, pasta, tamanho: arquivo.size, caminho });
        if (error) { await c.storage.from('documentos').remove([caminho]); throw error; }
      },
      enderecoDocumento: async d => (await usar(c => c.storage.from('documentos').createSignedUrl(d.caminho, 60, { download: d.nome }))).signedUrl,
      apagarDocumento: async d => {
        await usar(c => c.storage.from('documentos').remove([d.caminho]));
        await usar(c => c.from('documentos').delete().eq('id', d.id).select().single());
      },
    };
  }
  window.dados = online ? supa() : demo();
})();
