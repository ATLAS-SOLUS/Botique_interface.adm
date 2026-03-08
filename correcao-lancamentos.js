/**
 * CONTROLE DE CAIXAS E LANÇAMENTOS — Boutique Diniz
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let currentPageLanc = 1;
    let sessaoSelecionadaId = null;
    let usuarioLogadoId = null;

    try {
        const u = JSON.parse(sessionStorage.getItem('usuario'));
        if (u && u.id) usuarioLogadoId = u.id;
    } catch (e) { console.warn("Usuário não encontrado na sessão."); }

    // --- Helpers ---
    async function apiFetch(path, options = {}) {
        const headers = await window.authManager.getAuthHeaders();
        if (options.body && typeof options.body === 'string') {
            headers['Content-Type'] = 'application/json';
        }
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { ...options, headers });
        return res.json();
    }

    function formatarMoeda(v) { return (parseFloat(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
    function formatarData(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
    }

    function mostrarToast(msg, tipo = 'sucesso') {
        const t = $('toast');
        if(!t) return;
        $('toast-msg').textContent = msg;
        $('toast-icon').textContent = tipo === 'erro' ? 'error' : 'check_circle';
        $('toast-icon').className = `material-icons ${tipo === 'erro' ? 'text-red-500' : 'text-green-600'}`;
        t.classList.remove('translate-y-20', 'opacity-0');
        setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 4500);
    }

    // --- NAVEGAÇÃO DE ABAS ---
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            // Remove active classes
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active', 'border-brand-gold', 'text-brand-gold'));
            document.querySelectorAll('.tab-content').forEach(c => { c.classList.remove('block'); c.classList.add('hidden'); });
            
            // Ativa selecionada
            btn.classList.add('active');
            const targetId = btn.getAttribute('data-target');
            const targetEl = $(targetId);
            if(targetEl) {
                targetEl.classList.remove('hidden');
                targetEl.classList.add('block');
            }

            // Atualiza dados conforme aba
            if (targetId === 'aba-sessoes') carregarSessoesCaixa();
            if (targetId === 'aba-lancamentos') carregarLancamentos(1);
        });
    });

    // --- Inicialização Listas Genéricas ---
    async function carregarFiliais() {
        try {
            const data = await apiFetch('/api/filiais');
            if (data.success) {
                let htmlFiltro = '<option value="">Todas as Filiais</option>';
                let htmlForm = '<option value="" disabled selected>Selecione a Filial...</option>';
                
                data.data.forEach(f => { 
                    htmlFiltro += `<option value="${f.id}">${f.nome}</option>`; 
                    htmlForm += `<option value="${f.id}">${f.nome}</option>`; 
                });
                
                $('fs-filial').innerHTML = htmlFiltro;
                $('fl-filial').innerHTML = htmlFiltro;
                $('ajuste-filial').innerHTML = htmlForm;
                $('sessao-filial').innerHTML = htmlForm;
            }
        } catch (e) { console.error('Erro ao carregar filiais'); }
    }


    // ==========================================
    // ABA 1: SESSÕES DE CAIXA
    // ==========================================
    async function carregarSessoesCaixa() {
        const tbody = $('tabela-sessoes');
        tbody.innerHTML = `<tr><td colspan="5" class="p-8 text-center text-brand-gold text-xs animate-pulse tracking-widest uppercase">Buscando caixas...</td></tr>`;

        const params = new URLSearchParams({ page_size: 50 }); // Sem paginação complexa aqui por simplicidade
        if ($('fs-filial').value) params.append('filial_id', $('fs-filial').value);
        if ($('fs-status').value) params.append('status', $('fs-status').value);
        if ($('fs-data').value) {
            params.append('data_inicio', $('fs-data').value);
            params.append('data_fim', $('fs-data').value);
        }

        try {
            const data = await apiFetch(`/api/caixa/sessoes?${params.toString()}`);
            if (data.success) renderizarTabelaSessoes(data.data);
            else tbody.innerHTML = `<tr><td colspan="5" class="p-5 text-center text-sm text-red-400">Erro: ${data.message}</td></tr>`;
        } catch (error) {
            tbody.innerHTML = `<tr><td colspan="5" class="p-5 text-center text-sm text-red-400">Falha de conexão.</td></tr>`;
        }
    }

    function renderizarTabelaSessoes(sessoes) {
        const tbody = $('tabela-sessoes');
        if (!sessoes || !sessoes.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Nenhuma sessão encontrada.</td></tr>`;
            return;
        }

        const dicionarioStatus = {
            'aberto': { lbl: 'Aberto', cls: 'badge-aberto' },
            'pendente_aprovacao': { lbl: 'Pendente Aprovação', cls: 'badge-pendente' },
            'aprovado': { lbl: 'Fechado/Aprovado', cls: 'badge-aprovado' },
            'rejeitado': { lbl: 'Rejeitado (Reaberto)', cls: 'badge-rejeitado' }
        };

        tbody.innerHTML = sessoes.map(s => {
            const statusConfig = dicionarioStatus[s.status] || { lbl: s.status, cls: 'badge-rejeitado' };
            
            // Ações Inteligentes Baseadas no Status
            let acoesHtml = '';
            
            // Se estiver pendente ou fechado/aprovado, o Financeiro pode forçar a REABERTURA.
            if (s.status === 'pendente_aprovacao' || s.status === 'aprovado') {
                acoesHtml += `
                    <button onclick="prepararReabertura(${s.id})" class="text-[10px] px-3 py-1.5 rounded border border-red-500/50 text-red-400 hover:bg-red-900/30 transition-colors flex items-center gap-1 mx-auto">
                        <span class="material-icons text-[14px]">lock_open</span> Reabrir
                    </button>`;
            } 
            // Se estiver aberto, permite lançar diretamente nele (preenche modal)
            else if (s.status === 'aberto' || s.status === 'rejeitado') {
                acoesHtml += `
                    <button onclick="prepararLancamentoDireto(${s.filial_id})" class="text-[10px] px-3 py-1.5 rounded bg-brand-gold/10 border border-brand-gold/30 text-brand-gold hover:bg-brand-gold hover:text-black transition-colors flex items-center gap-1 mx-auto font-medium">
                        <span class="material-icons text-[14px]">add</span> Lançar Ajuste
                    </button>`;
            }

            return `
            <tr class="table-row-hover transition-colors">
                <td class="px-5 py-4">
                    <p class="font-mono text-white">#${s.id}</p>
                    <p class="text-[10px] text-gray-400">${s.filial_nome || 'Filial N/A'}</p>
                </td>
                <td class="px-5 py-4">
                    <span class="${statusConfig.cls} text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">${statusConfig.lbl}</span>
                </td>
                <td class="px-5 py-4 text-right text-green-400 font-mono">${formatarMoeda(s.total_entradas)}</td>
                <td class="px-5 py-4 text-right text-red-400 font-mono">${formatarMoeda(s.total_saidas)}</td>
                <td class="px-5 py-4 text-center align-middle">${acoesHtml}</td>
            </tr>`;
        }).join('');
    }

    $('form-filtros-sessoes').addEventListener('submit', (e) => { e.preventDefault(); carregarSessoesCaixa(); });


    // ==========================================
    // ABA 2: HISTÓRICO DE LANÇAMENTOS
    // ==========================================
    async function carregarLancamentos(page = 1) {
        currentPageLanc = page;
        const tbody = $('tabela-lancamentos');
        tbody.innerHTML = `<tr><td colspan="5" class="p-8 text-center text-brand-gold text-xs animate-pulse tracking-widest uppercase">Buscando movimentos...</td></tr>`;

        const params = new URLSearchParams({ page: currentPageLanc, page_size: 20 });
        if ($('fl-filial').value) params.append('filial_id', $('fl-filial').value);
        if ($('fl-tipo').value) params.append('tipo', $('fl-tipo').value);
        if ($('fl-data-inicio').value) params.append('data_inicio', $('fl-data-inicio').value);
        if ($('fl-data-fim').value) params.append('data_fim', $('fl-data-fim').value);

        try {
            const data = await apiFetch(`/api/caixa/lancamentos?${params.toString()}`);
            if (data.success) {
                renderizarTabelaLanc(data.data);
                atualizarPaginacaoLanc(data.meta);
            } else { tbody.innerHTML = `<tr><td colspan="5" class="p-5 text-center text-sm text-red-400">Erro: ${data.message}</td></tr>`; }
        } catch (error) { tbody.innerHTML = `<tr><td colspan="5" class="p-5 text-center text-sm text-red-400">Falha de rede.</td></tr>`; }
    }

    function renderizarTabelaLanc(lancamentos) {
        const tbody = $('tabela-lancamentos');
        if (!lancamentos || !lancamentos.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Nenhum lançamento encontrado.</td></tr>`;
            return;
        }

        tbody.innerHTML = lancamentos.map(l => {
            const isEntrada = l.tipo === 'entrada';
            const tipoBadge = isEntrada 
                ? `<span class="bg-green-900/30 text-green-400 border border-green-500/20 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">+ Entrada</span>`
                : `<span class="bg-red-900/30 text-red-400 border border-red-500/20 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">- Saída</span>`;
            const valorColor = isEntrada ? 'text-green-400' : 'text-red-400';

            return `
            <tr class="table-row-hover transition-colors">
                <td class="px-5 py-4"><p class="font-mono text-white text-xs">${formatarData(l.criado_em)}</p><p class="text-[10px] text-gray-500 mt-1">ID: #${l.id}</p></td>
                <td class="px-5 py-4 text-gray-300 max-w-sm truncate" title="${l.descricao}">${l.descricao}</td>
                <td class="px-5 py-4">${tipoBadge}</td>
                <td class="px-5 py-4 text-xs text-gray-400 uppercase tracking-widest">${l.forma_pagamento}</td>
                <td class="px-5 py-4 text-right font-medium font-mono ${valorColor}">${formatarMoeda(l.valor)}</td>
            </tr>`;
        }).join('');
    }

    function atualizarPaginacaoLanc(meta) {
        if (!meta) return;
        $('info-paginacao-lanc').textContent = `Total: ${meta.total} — Página ${meta.page}`;
        let btns = '';
        if (meta.page > 1) btns += `<button onclick="carregarLancamentos(${meta.page - 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Anterior</button>`;
        if (meta.has_next) btns += `<button onclick="carregarLancamentos(${meta.page + 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Próxima</button>`;
        $('controles-paginacao-lanc').innerHTML = btns;
    }

    $('form-filtros-lanc').addEventListener('submit', (e) => { e.preventDefault(); carregarLancamentos(1); });

    // Refresh Global
    $('btn-atualizar').addEventListener('click', () => {
        const icon = $('icon-atualizar');
        icon.classList.add('animate-spin');
        
        // Verifica qual aba está ativa para atualizar
        if($('aba-sessoes').classList.contains('block')) carregarSessoesCaixa().finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
        else carregarLancamentos(currentPageLanc).finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
    });


    // ==========================================
    // AÇÕES DE REABERTURA E LANÇAMENTO (MODAIS)
    // ==========================================

    // REABRIR SESSÃO
    window.prepararReabertura = (id) => {
        sessaoSelecionadaId = id;
        $('lbl-reabrir-id').textContent = `#${id}`;
        $('form-reabrir').reset();
        
        const modal = $('modal-reabrir');
        modal.classList.remove('hidden');
        setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-reabrir').classList.remove('scale-95'); }, 10);
    };

    window.fecharModalReabrir = () => {
        $('modal-reabrir').classList.add('opacity-0');
        $('modal-content-reabrir').classList.add('scale-95');
        setTimeout(() => $('modal-reabrir').classList.add('hidden'), 300);
    };

    $('form-reabrir').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('btn-submit-reabrir');
        btn.disabled = true; btn.textContent = "Reabrindo...";

        try {
            const payload = {
                motivo: $('reabrir-motivo').value.trim(),
                usuario_financeiro_id: usuarioLogadoId
            };
            const res = await apiFetch(`/api/financeiro/caixas/${sessaoSelecionadaId}/rejeitar`, {
                method: 'POST', body: JSON.stringify(payload)
            });

            if (res.success) {
                mostrarToast('O Caixa foi reaberto com sucesso!');
                fecharModalReabrir();
                carregarSessoesCaixa(); // Atualiza a tabela de sessões
            } else {
                mostrarToast(res.message, 'erro');
            }
        } catch (e) { mostrarToast('Erro na requisição.', 'erro'); }
        finally { btn.disabled = false; btn.textContent = "Confirmar Reabertura"; }
    });

    // LANÇAMENTO DE AJUSTE
    window.prepararLancamentoDireto = (filialId) => {
        // Pré-preenche e abre o modal de ajuste direto na filial do caixa
        abrirModalAjuste();
        setTimeout(() => {
            if ($('ajuste-filial')) $('ajuste-filial').value = filialId;
        }, 100);
    };

    window.abrirModalAjuste = () => {
        $('form-ajuste').reset();
        if(usuarioLogadoId) $('ajuste-usuario').placeholder = `Seu ID atual é ${usuarioLogadoId}`;
        
        const modal = $('modal-ajuste');
        modal.classList.remove('hidden');
        setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-ajuste').classList.remove('scale-95'); }, 10);
    };

    window.fecharModalAjuste = () => {
        $('modal-ajuste').classList.add('opacity-0');
        $('modal-content-ajuste').classList.add('scale-95');
        setTimeout(() => $('modal-ajuste').classList.add('hidden'), 300);
    };

    $('form-ajuste').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('btn-salvar-ajuste');
        const iconOriginal = $('icon-salvar-ajuste').textContent;
        btn.disabled = true;
        $('icon-salvar-ajuste').textContent = 'autorenew';
        $('icon-salvar-ajuste').classList.add('animate-spin');

        const inputUsuario = $('ajuste-usuario').value.trim();
        const vendedorId = inputUsuario ? parseInt(inputUsuario) : parseInt(usuarioLogadoId);

        if(!vendedorId) {
            mostrarToast("Erro: ID de usuário não identificado.", "erro");
            btn.disabled = false; return;
        }

        const payload = {
            filial_id: parseInt($('ajuste-filial').value),
            tipo: $('ajuste-tipo').value,
            descricao: $('ajuste-descricao').value.trim() + " (Ajuste Gerencial)",
            valor: parseFloat($('ajuste-valor').value),
            forma_pagamento: $('ajuste-forma').value,
            usuario_vendedor_id: vendedorId
        };

        try {
            const res = await apiFetch('/api/caixa/lancamentos', { 
                method: 'POST', body: JSON.stringify(payload) 
            });

            if(res.success) {
                mostrarToast('Lançamento efetuado! Caixa atualizado.');
                fecharModalAjuste();
                // Se estiver na aba de lançamentos, atualiza ela
                if($('aba-lancamentos').classList.contains('block')) carregarLancamentos(1);
                // Se estiver na aba de sessões, atualiza ela
                else carregarSessoesCaixa();
            } else {
                mostrarToast(res.message || "Erro ao efetuar o lançamento.", 'erro');
            }
        } catch(error) { mostrarToast('Falha na conexão.', 'erro'); } 
        finally { btn.disabled = false; $('icon-salvar-ajuste').textContent = iconOriginal; $('icon-salvar-ajuste').classList.remove('animate-spin'); }
    });

    // ABRIR SESSÃO REMOTAMENTE
    window.abrirModalNovaSessao = () => {
        $('form-nova-sessao').reset();
        if(usuarioLogadoId) $('sessao-usuario').value = usuarioLogadoId;
        const modal = $('modal-nova-sessao');
        modal.classList.remove('hidden');
        setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-sessao').classList.remove('scale-95'); }, 10);
    };

    window.fecharModalNovaSessao = () => {
        $('modal-nova-sessao').classList.add('opacity-0');
        $('modal-content-sessao').classList.add('scale-95');
        setTimeout(() => $('modal-nova-sessao').classList.add('hidden'), 300);
    };

    $('form-nova-sessao').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('btn-salvar-sessao');
        const iconOriginal = $('icon-salvar-sessao').textContent;
        btn.disabled = true; $('icon-salvar-sessao').textContent = 'autorenew'; $('icon-salvar-sessao').classList.add('animate-spin');

        const payload = {
            filial_id: parseInt($('sessao-filial').value),
            usuario_id: parseInt($('sessao-usuario').value),
            valor_abertura: parseFloat($('sessao-valor').value || 0)
        };

        try {
            const res = await apiFetch('/api/caixa/sessoes/abrir', { method: 'POST', body: JSON.stringify(payload) });
            if(res.success) {
                mostrarToast(`Sessão aberta com sucesso!`);
                fecharModalNovaSessao();
                if($('aba-sessoes').classList.contains('block')) carregarSessoesCaixa();
            } else { mostrarToast(res.message || "A filial já tem um caixa aberto.", 'erro'); }
        } catch(error) { mostrarToast('Falha de conexão.', 'erro'); } 
        finally { btn.disabled = false; $('icon-salvar-sessao').textContent = iconOriginal; $('icon-salvar-sessao').classList.remove('animate-spin'); }
    });

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            const hoje = new Date().toISOString().split('T')[0];
            $('fs-data').value = hoje;
            $('fl-data-inicio').value = hoje;
            $('fl-data-fim').value = hoje;

            await carregarFiliais();
            carregarSessoesCaixa(); // Carrega a aba padrão que está visível primeiro
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});