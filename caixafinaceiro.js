/**
 * CAIXA E FINANCEIRO DA LOJA
 * Documentação Oficial API (Volume 3).
 * Rotas: Caixa, Contas a Pagar e Contas a Receber.
 */

document.addEventListener("DOMContentLoaded", () => {

    const $ = id => document.getElementById(id);
    
    let usuarioLogado = null;
    let filialIdAtual = null;
    let sessaoCaixaId = null;

    // Helpers UI
    const setTxt = (id, txt) => { const el = $(id); if(el) el.textContent = txt; };
    const setHtml = (id, html) => { const el = $(id); if(el) el.innerHTML = html; };
    const getVal = (id) => { const el = $(id); return el ? el.value : ''; };
    const setVal = (id, val) => { const el = $(id); if(el) el.value = val; };

    window.mostrarToast = function(msg, tipo = 'sucesso') {
        const t = $('toast');
        if(!t) return;
        setTxt('toast-msg', msg);
        setTxt('toast-icon', tipo === 'erro' ? 'error' : 'check_circle');
        $('toast-icon').className = `material-icons ${tipo === 'erro' ? 'text-red-500' : 'text-green-500'}`;
        t.classList.remove('translate-y-20', 'opacity-0');
        setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 4000);
    }

    async function apiFetch(path, options = {}) {
        const headers = await window.authManager.getAuthHeaders();
        headers['Content-Type'] = 'application/json';
        
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { ...options, headers });
        
        if (!res.ok) {
            let errorMsg = `Erro HTTP ${res.status}`;
            try { 
                const errData = await res.json();
                if (errData.errors && Array.isArray(errData.errors)) {
                    errorMsg = errData.errors.map(e => e.message || e.issue).join(", ");
                } else if (errData.message) {
                    errorMsg = errData.message;
                }
            } catch(e) {} 
            throw new Error(errorMsg);
        }
        
        const text = await res.text();
        return text ? JSON.parse(text) : { success: true };
    }

    // Modais
    window.openModal = function(modalId, contentId) {
        const m = $(modalId); const c = $(contentId);
        if (!m || !c) return;
        m.classList.remove('hidden'); m.classList.add('flex');
        setTimeout(() => { m.classList.remove('opacity-0'); c.classList.remove('scale-95'); }, 10);
    };

    window.closeModal = function(modalId, contentId, resetFormId = null) {
        const m = $(modalId); const c = $(contentId);
        if (!m || !c) return;
        m.classList.add('opacity-0'); c.classList.add('scale-95');
        setTimeout(() => { 
            m.classList.add('hidden'); m.classList.remove('flex'); 
            if(resetFormId && $(resetFormId)) $(resetFormId).reset();
        }, 300);
    };

    // Navegação de Abas (Tabs)
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => { t.classList.remove('tab-active'); t.classList.add('tab-inactive'); });
            tab.classList.remove('tab-inactive'); tab.classList.add('tab-active');
            
            document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));
            $(tab.dataset.target).classList.remove('hidden');

            [span_0](start_span)// Carrega os dados sob demanda quando clica na aba[span_0](end_span)
            if (tab.dataset.target === 'view-caixa') verificarStatusCaixa();
            if (tab.dataset.target === 'view-pagar') window.carregarContasPagar();
            if (tab.dataset.target === 'view-receber') window.carregarContasReceber();
        });
    });

    // =========================================================
    // DADOS DA SESSÃO 
    // =========================================================
    async function iniciar() {
        if (!window.authManager) return setTimeout(() => iniciar(), 100);
        
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) return;
        
        usuarioLogado = JSON.parse(userStr);
        filialIdAtual = usuarioLogado.filial_id;

        if (filialIdAtual) {
            try {
                const fData = await apiFetch(`/api/filiais/${filialIdAtual}`);
                if (fData.success && fData.data) setTxt('header-unidade-nome', `Unidade: ${fData.data.nome}`);
            } catch(e) { setTxt('header-unidade-nome', `Unidade ID: ${filialIdAtual}`); }
        } else {
            setTxt('header-unidade-nome', `Acesso Global (Matriz/Admin)`);
        }

        verificarStatusCaixa(); // Carrega aba default
    }

    // =========================================================
    // MÓDULO: CAIXA (PDV)
    // =========================================================
    async function verificarStatusCaixa() {
        try {
            [span_1](start_span)// Busca as sessões de caixa (Vol 3: GET /api/caixa/sessoes?filial_id=X&status=aberto)[span_1](end_span)
            let url = `/api/caixa/sessoes?status=aberto`;
            if (filialIdAtual) url += `&filial_id=${filialIdAtual}`;

            const data = await apiFetch(url);
            
            const sessoes = Array.isArray(data.data) ? data.data : (data.data.itens || []);
            const sessaoAberta = sessoes.length > 0 ? sessoes[0] : null;

            const badge = $('status-caixa-badge');
            badge.classList.remove('hidden');

            if (sessaoAberta) {
                sessaoCaixaId = sessaoAberta.id;
                badge.className = "px-4 py-1.5 rounded-full border text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 border-green-900 text-green-500 bg-green-950/20";
                setTxt('status-caixa-texto', `Caixa Aberto`);
                
                $('card-abrir-caixa').style.display = 'none'; 
                $('card-fechar-caixa').style.display = 'flex';
                
                window.carregarLancamentosCaixa(sessaoCaixaId);
            } else {
                sessaoCaixaId = null;
                badge.className = "px-4 py-1.5 rounded-full border text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 border-red-900 text-red-500 bg-red-950/20";
                setTxt('status-caixa-texto', "Caixa Fechado");
                
                $('card-abrir-caixa').style.display = 'flex'; 
                $('card-fechar-caixa').style.display = 'none';
                setHtml('tabela-caixa-lancamentos', '<tr><td colspan="4" class="p-6 text-center text-gray-500 text-xs">Abra o caixa para ver os lançamentos.</td></tr>');
            }
        } catch(error) {
            console.warn("Erro ao buscar sessoes de caixa:", error);
        }
    }

    window.carregarLancamentosCaixa = async function(idSessao = sessaoCaixaId) {
        if (!idSessao) return;
        setHtml('tabela-caixa-lancamentos', '<tr><td colspan="4" class="p-6 text-center text-gray-500 text-xs animate-pulse">Carregando lançamentos...</td></tr>');
        try {
            [span_2](start_span)// Vol 3: GET /api/caixa/lancamentos?sessao_id=X[span_2](end_span)
            const data = await apiFetch(`/api/caixa/lancamentos?sessao_id=${idSessao}`);
            if (data.success && data.data) {
                const lancs = Array.isArray(data.data) ? data.data : (data.data.itens || []);
                if(lancs.length === 0) {
                    setHtml('tabela-caixa-lancamentos', '<tr><td colspan="4" class="p-6 text-center text-gray-500 text-xs">Nenhum lançamento no turno atual.</td></tr>');
                    return;
                }
                
                let html = '';
                lancs.forEach(l => {
                    const corValor = l.tipo === 'entrada' ? 'text-emerald-400' : 'text-red-400';
                    const sinal = l.tipo === 'entrada' ? '+' : '-';
                    html += `
                        <tr class="table-row-hover">
                            <td class="p-4 text-xs text-gray-400">${new Date(l.criado_em).toLocaleTimeString('pt-BR')}</td>
                            <td class="p-4 text-white text-sm">${l.descricao}</td>
                            <td class="p-4 text-xs text-gray-500 uppercase tracking-widest">${l.forma_pagamento || 'N/A'}</td>
                            <td class="p-4 text-right font-mono ${corValor}">${sinal} R$ ${parseFloat(l.valor).toFixed(2)}</td>
                        </tr>
                    `;
                });
                setHtml('tabela-caixa-lancamentos', html);
            }
        } catch (e) {
            setHtml('tabela-caixa-lancamentos', '<tr><td colspan="4" class="p-6 text-center text-red-500 text-xs">Erro ao carregar lançamentos.</td></tr>');
        }
    }

    window.abrirModalCaixa = function() {
        if(!filialIdAtual && usuarioLogado.grupo_acesso_id !== 1) {
            return window.mostrarToast("Erro: É necessário estar vinculado a uma Filial.", "erro");
        }
        setVal('caixa-valor-abertura', '0.00');
        setVal('caixa-obs-abertura', '');
        window.openModal('modal-abrir-caixa', 'modal-content-abrir-caixa');
    }

    window.executarAberturaCaixa = async function() {
        [span_3](start_span)// Vol 3: POST /api/caixa/abrir (filial_id, usuario_id, valor_abertura, observacoes)[span_3](end_span)
        const payload = {
            filial_id: filialIdAtual || 1,
            usuario_id: usuarioLogado.id,
            valor_abertura: parseFloat(getVal('caixa-valor-abertura')) || 0,
            observacoes: getVal('caixa-obs-abertura') || "Abertura manual"
        };

        try {
            const data = await apiFetch(`/api/caixa/abrir`, { method: 'POST', body: JSON.stringify(payload) });
            window.mostrarToast("Sessão de Caixa Aberta!");
            window.closeModal('modal-abrir-caixa', 'modal-content-abrir-caixa', 'form-abrir-caixa');
            verificarStatusCaixa(); 
        } catch(error) {
            window.mostrarToast(`Erro: ${error.message}`, "erro");
        }
    }

    // =========================================================
    [span_4](start_span)[span_5](start_span)// MÓDULO: CONTAS A PAGAR[span_4](end_span)[span_5](end_span)
    // =========================================================
    window.carregarContasPagar = async function() {
        setHtml('tabela-contas-pagar', '<tr><td colspan="6" class="p-6 text-center text-gray-500 text-xs animate-pulse">Carregando...</td></tr>');
        try {
            const data = await apiFetch(`/api/financeiro/contas-pagar`);
            const itens = Array.isArray(data.data) ? data.data : (data.data.itens || []);
            
            if(itens.length === 0) return setHtml('tabela-contas-pagar', '<tr><td colspan="6" class="p-6 text-center text-gray-500 text-xs">Sem despesas registradas.</td></tr>');
            
            let html = '';
            itens.forEach(i => {
                const isPago = i.status === 'pago';
                const badge = isPago ? `<span class="text-green-500 bg-green-900/30 px-2 py-1 rounded text-[9px] uppercase border border-green-900">Pago</span>` : `<span class="text-yellow-500 bg-yellow-900/30 px-2 py-1 rounded text-[9px] uppercase border border-yellow-900">Pendente</span>`;
                const btnAcao = !isPago ? `<button onclick="window.abrirBaixa(${i.id}, 'pagar', ${i.valor})" class="text-xs text-white bg-green-600 hover:bg-green-500 px-3 py-1.5 rounded">Dar Baixa</button>` : `<span class="text-gray-600 text-xs">OK</span>`;
                
                html += `
                    <tr class="table-row-hover">
                        <td class="p-4 text-xs text-gray-400">${i.data_vencimento || 'N/A'}</td>
                        <td class="p-4 text-white text-sm">${i.descricao}</td>
                        <td class="p-4 text-xs text-gray-500">${i.categoria || '-'}</td>
                        <td class="p-4 text-right text-red-400 font-mono text-sm">R$ ${parseFloat(i.valor).toFixed(2)}</td>
                        <td class="p-4 text-center">${badge}</td>
                        <td class="p-4 text-right">${btnAcao}</td>
                    </tr>`;
            });
            setHtml('tabela-contas-pagar', html);
        } catch (e) {
            setHtml('tabela-contas-pagar', `<tr><td colspan="6" class="p-6 text-center text-red-500 text-xs">${e.message}</td></tr>`);
        }
    }

    // =========================================================
    [span_6](start_span)[span_7](start_span)// MÓDULO: CONTAS A RECEBER[span_6](end_span)[span_7](end_span)
    // =========================================================
    window.carregarContasReceber = async function() {
        setHtml('tabela-contas-receber', '<tr><td colspan="5" class="p-6 text-center text-gray-500 text-xs animate-pulse">Carregando...</td></tr>');
        try {
            const data = await apiFetch(`/api/financeiro/contas-receber`);
            const itens = Array.isArray(data.data) ? data.data : (data.data.itens || []);
            
            if(itens.length === 0) return setHtml('tabela-contas-receber', '<tr><td colspan="5" class="p-6 text-center text-gray-500 text-xs">Sem receitas registradas.</td></tr>');
            
            let html = '';
            itens.forEach(i => {
                const isPago = i.status === 'recebido' || i.status === 'pago';
                const badge = isPago ? `<span class="text-green-500 bg-green-900/30 px-2 py-1 rounded text-[9px] uppercase border border-green-900">Recebido</span>` : `<span class="text-yellow-500 bg-yellow-900/30 px-2 py-1 rounded text-[9px] uppercase border border-yellow-900">A Receber</span>`;
                const btnAcao = !isPago ? `<button onclick="window.abrirBaixa(${i.id}, 'receber', ${i.valor})" class="text-xs text-white bg-green-600 hover:bg-green-500 px-3 py-1.5 rounded">Dar Baixa</button>` : `<span class="text-gray-600 text-xs">OK</span>`;
                
                html += `
                    <tr class="table-row-hover">
                        <td class="p-4 text-xs text-gray-400">${i.data_vencimento || 'N/A'}</td>
                        <td class="p-4 text-white text-sm">${i.descricao}</td>
                        <td class="p-4 text-right text-emerald-400 font-mono text-sm">R$ ${parseFloat(i.valor).toFixed(2)}</td>
                        <td class="p-4 text-center">${badge}</td>
                        <td class="p-4 text-right">${btnAcao}</td>
                    </tr>`;
            });
            setHtml('tabela-contas-receber', html);
        } catch (e) {
            setHtml('tabela-contas-receber', `<tr><td colspan="5" class="p-6 text-center text-red-500 text-xs">${e.message}</td></tr>`);
        }
    }

    // =========================================================
    [span_8](start_span)[span_9](start_span)// CRIAR NOVAS CONTAS (Modal Unificado)[span_8](end_span)[span_9](end_span)
    // =========================================================
    window.abrirModalConta = function(tipo) {
        if($('form-conta')) $('form-conta').reset();
        setVal('conta-tipo', tipo);
        
        $('conta-data').valueAsDate = new Date(); // Data de hoje default

        if (tipo === 'pagar') {
            setTxt('modal-conta-titulo', 'Nova Conta a Pagar');
            $('bloco-pagar-extras').classList.remove('hidden');
        } else {
            setTxt('modal-conta-titulo', 'Nova Conta a Receber');
            $('bloco-pagar-extras').classList.add('hidden'); // Receita não tem Fornecedor/Categoria
        }
        window.openModal('modal-conta', 'modal-content-conta');
    }

    window.salvarConta = async function() {
        const tipo = getVal('conta-tipo');
        const isPagar = tipo === 'pagar';
        
        const payload = {
            descricao: getVal('conta-descricao').trim(),
            valor: parseFloat(getVal('conta-valor')),
            data_vencimento: getVal('conta-data')
        };

        if(isPagar) {
            payload.fornecedor = getVal('conta-fornecedor').trim() || null;
            payload.categoria = getVal('conta-categoria').trim() || null;
            if(filialIdAtual) payload.filial_id = filialIdAtual;
        }

        const url = isPagar ? `/api/financeiro/contas-pagar` : `/api/financeiro/contas-receber`;

        try {
            await apiFetch(url, { method: 'POST', body: JSON.stringify(payload) });
            window.mostrarToast(isPagar ? "Despesa Registrada!" : "Receita Registrada!");
            window.closeModal('modal-conta', 'modal-content-conta', 'form-conta');
            if(isPagar) window.carregarContasPagar(); else window.carregarContasReceber();
        } catch(error) {
            window.mostrarToast(`Erro: ${error.message}`, "erro");
        }
    }

    // =========================================================
    [span_10](start_span)[span_11](start_span)// DAR BAIXA NAS CONTAS[span_10](end_span)[span_11](end_span)
    // =========================================================
    window.abrirBaixa = function(id, tipo, valorSugerido) {
        setVal('baixar-id', id);
        setVal('baixar-tipo', tipo);
        setVal('baixar-valor', valorSugerido.toFixed(2));
        $('baixar-data').valueAsDate = new Date();
        window.openModal('modal-baixar', 'modal-content-baixar');
    }

    window.executarBaixa = async function() {
        const id = getVal('baixar-id');
        const tipo = getVal('baixar-tipo');
        const valor = parseFloat(getVal('baixar-valor'));
        const data = getVal('baixar-data');
        const metodo = getVal('baixar-metodo');

        const isPagar = tipo === 'pagar';
        const url = isPagar ? `/api/financeiro/contas-pagar/${id}/baixar` : `/api/financeiro/contas-receber/${id}/baixar`;
        
        // Payload exige os nomes precisos da API!
        const payload = isPagar 
            ? { data_pagamento: data, valor_pago: valor, metodo_pagamento: metodo } 
            : { data_recebimento: data, valor_recebido: valor, metodo_pagamento: metodo };

        try {
            await apiFetch(url, { method: 'PATCH', body: JSON.stringify(payload) });
            window.mostrarToast("Liquidação concluída com sucesso!");
            window.closeModal('modal-baixar', 'modal-content-baixar', 'form-baixar');
            
            if(isPagar) window.carregarContasPagar(); else window.carregarContasReceber();
        } catch(error) {
            window.mostrarToast(`Erro ao baixar: ${error.message}`, "erro");
        }
    }

    iniciar();
});
