/**
 * VALIDAÇÃO DE CAIXAS (FINANCEIRO) — Boutique Diniz
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let currentPage = 1;
    let sessaoSelecionadaId = null;
    let usuarioLogadoId = null;

    // Obtém ID do usuário financeiro logado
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

    function formatarMoeda(v) {
        return (parseFloat(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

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

    // --- Inicialização ---
    async function carregarFiliaisFiltro() {
        try {
            const data = await apiFetch('/api/filiais');
            if (data.success) {
                let html = '<option value="">Todas as Filiais</option>';
                data.data.forEach(f => { html += `<option value="${f.id}">${f.nome}</option>`; });
                $('filtro-filial').innerHTML = html;
            }
        } catch (e) { console.error('Erro ao carregar filiais'); }
    }

    // --- Listagem Principal ---
    async function carregarCaixasPendentes(page = 1) {
        currentPage = page;
        const tbody = $('tabela-caixas');
        tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-brand-gold text-xs animate-pulse tracking-widest uppercase">Buscando caixas pendentes...</td></tr>`;

        const params = new URLSearchParams({ page: currentPage, page_size: 20 });
        const fFilial = $('filtro-filial').value;
        const dtInicio = $('filtro-data-inicio').value;
        const dtFim = $('filtro-data-fim').value;

        if (fFilial) params.append('filial_id', fFilial);
        if (dtInicio) params.append('data_inicio', dtInicio);
        if (dtFim) params.append('data_fim', dtFim);

        try {
            const data = await apiFetch(`/api/financeiro/caixas-pendentes?${params.toString()}`);
            if (data.success) {
                renderizarTabela(data.data);
            } else {
                tbody.innerHTML = `<tr><td colspan="6" class="p-5 text-center text-sm text-red-400">Erro: ${data.message}</td></tr>`;
            }
        } catch (error) {
            tbody.innerHTML = `<tr><td colspan="6" class="p-5 text-center text-sm text-red-400">Falha na conexão com o servidor.</td></tr>`;
        }
    }

    function renderizarTabela(sessoes) {
        const tbody = $('tabela-caixas');
        if (!sessoes || !sessoes.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Nenhum caixa aguardando aprovação.</td></tr>`;
            return;
        }

        tbody.innerHTML = sessoes.map(s => `
            <tr class="table-row-hover transition-colors">
                <td class="px-5 py-4">
                    <p class="font-mono text-white">#${s.id}</p>
                    <p class="text-[10px] text-gray-400">${s.filial_nome || 'Filial N/A'}</p>
                </td>
                <td class="px-5 py-4 text-gray-300 text-xs">${formatarData(s.fechado_em)}</td>
                <td class="px-5 py-4 text-right text-green-400 font-mono">${formatarMoeda(s.total_entradas)}</td>
                <td class="px-5 py-4 text-right text-red-400 font-mono">${formatarMoeda(s.total_saidas)}</td>
                <td class="px-5 py-4 text-right text-brand-gold font-bold">${formatarMoeda(s.saldo_calculado)}</td>
                <td class="px-5 py-4 text-center">
                    <button onclick="abrirRevisao(${s.id})" class="px-4 py-2 rounded text-xs font-semibold tracking-wide transition-colors border border-blue-500/50 text-blue-400 hover:bg-blue-900/30 flex items-center justify-center gap-1 mx-auto">
                        <span class="material-icons text-[16px]">fact_check</span> Revisar
                    </button>
                </td>
            </tr>
        `).join('');
    }

    $('form-filtros').addEventListener('submit', (e) => { e.preventDefault(); carregarCaixasPendentes(1); });
    $('btn-atualizar').addEventListener('click', () => {
        const icon = $('icon-atualizar');
        icon.classList.add('animate-spin');
        carregarCaixasPendentes(currentPage).finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
    });

    // --- Modal de Revisão ---
    window.abrirRevisao = async (id) => {
        sessaoSelecionadaId = id;
        
        // Limpa visual
        $('rev-id').textContent = `#${id}`;
        $('rev-filial').textContent = "Buscando...";
        $('rev-entradas').textContent = "R$ ...";
        $('rev-saidas').textContent = "R$ ...";
        $('rev-saldo').textContent = "R$ ...";
        $('rev-diferenca').textContent = "R$ ...";
        $('rev-pagamentos-lista').innerHTML = '';
        $('rev-lancamentos').innerHTML = '<tr><td colspan="4" class="p-4 text-center text-gray-500">Carregando...</td></tr>';
        
        try {
            const data = await apiFetch(`/api/financeiro/caixas/${id}`);
            if (!data.success) return mostrarToast('Erro ao buscar detalhes da sessão.', 'erro');
            
            const r = data.data;
            const rec = r.recalculo;
            
            $('rev-filial').textContent = `Filial: ${r.sessao.filial_nome || 'N/A'}`;
            $('rev-entradas').textContent = formatarMoeda(rec.total_entradas);
            $('rev-saidas').textContent = formatarMoeda(rec.total_saidas);
            $('rev-saldo').textContent = formatarMoeda(rec.saldo_recalculado);
            
            // Diferença visual
            const diff = parseFloat(rec.diferenca_vs_declarado) || 0;
            const boxDiff = $('box-diferenca');
            const txtDiff = $('rev-diferenca');
            txtDiff.textContent = formatarMoeda(diff);
            
            if (diff < 0) {
                // Furo
                boxDiff.className = "border border-red-900/50 rounded-xl p-4 bg-red-950/20 relative";
                txtDiff.className = "text-lg font-bold text-red-500";
            } else if (diff > 0) {
                // Sobra
                boxDiff.className = "border border-yellow-900/50 rounded-xl p-4 bg-yellow-950/20 relative";
                txtDiff.className = "text-lg font-bold text-yellow-500";
            } else {
                // Bateu exato
                boxDiff.className = "border border-green-900/50 rounded-xl p-4 bg-green-950/20 relative";
                txtDiff.className = "text-lg font-bold text-green-400";
            }

            // Pagamentos List
            if (rec.por_forma_pagamento) {
                $('rev-pagamentos-lista').innerHTML = Object.entries(rec.por_forma_pagamento).map(([forma, valor]) => `
                    <li class="flex justify-between items-center border-b border-gray-800/50 pb-1">
                        <span class="text-gray-400 capitalize">${forma}</span>
                        <span class="text-white font-mono">${formatarMoeda(valor)}</span>
                    </li>
                `).join('');
            }

            // Lançamentos Table
            const lancamentos = r.lancamentos || [];
            if (lancamentos.length === 0) {
                $('rev-lancamentos').innerHTML = '<tr><td colspan="4" class="p-4 text-center text-gray-500">Sem movimentações na sessão.</td></tr>';
            } else {
                $('rev-lancamentos').innerHTML = lancamentos.map(l => {
                    const isEntrada = l.tipo === 'entrada';
                    return `
                    <tr class="hover:bg-gray-800/30">
                        <td class="px-4 py-2 text-gray-500">${formatarData(l.criado_em)}</td>
                        <td class="px-4 py-2 text-gray-300 truncate max-w-[200px]">${l.descricao}</td>
                        <td class="px-4 py-2 text-gray-400 uppercase text-[10px] tracking-widest">${l.forma_pagamento}</td>
                        <td class="px-4 py-2 text-right font-medium font-mono ${isEntrada ? 'text-green-400' : 'text-red-400'}">
                            ${isEntrada ? '+' : '-'} ${formatarMoeda(l.valor)}
                        </td>
                    </tr>`;
                }).join('');
            }

            // Abre modal principal
            const modal = $('modal-revisao');
            modal.classList.remove('hidden');
            setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-revisao').classList.remove('scale-95'); }, 10);

        } catch(e) {
            mostrarToast('Falha na comunicação.', 'erro');
        }
    };

    window.fecharModalRevisao = () => {
        $('modal-revisao').classList.add('opacity-0');
        $('modal-content-revisao').classList.add('scale-95');
        setTimeout(() => $('modal-revisao').classList.add('hidden'), 300);
    };

    // --- Modais Secundários (Aprovar / Rejeitar) ---
    window.abrirModalAprovar = () => {
        $('apr-obs').value = '';
        $('modal-aprovar').classList.remove('hidden');
        setTimeout(() => $('modal-aprovar').classList.remove('opacity-0'), 10);
    };

    window.abrirModalRejeitar = () => {
        $('rej-motivo').value = '';
        $('modal-rejeitar').classList.remove('hidden');
        setTimeout(() => $('modal-rejeitar').classList.remove('opacity-0'), 10);
    };

    window.fecharModaisSecundarios = () => {
        $('modal-aprovar').classList.add('opacity-0');
        $('modal-rejeitar').classList.add('opacity-0');
        setTimeout(() => {
            $('modal-aprovar').classList.add('hidden');
            $('modal-rejeitar').classList.add('hidden');
        }, 300);
    };

    // Submit Aprovar
    $('form-aprovar').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('btn-submit-aprovar');
        btn.disabled = true; btn.textContent = "Aprovando...";

        try {
            const payload = {
                usuario_financeiro_id: usuarioLogadoId,
                observacoes: $('apr-obs').value.trim() || undefined
            };

            const res = await apiFetch(`/api/financeiro/caixas/${sessaoSelecionadaId}/aprovar`, {
                method: 'POST', body: JSON.stringify(payload)
            });

            if (res.success) {
                mostrarToast('Fechamento de caixa APROVADO!');
                fecharModaisSecundarios();
                fecharModalRevisao();
                carregarCaixasPendentes(currentPage);
            } else {
                mostrarToast(res.message, 'erro');
            }
        } catch (e) { mostrarToast('Erro na requisição.', 'erro'); }
        finally { btn.disabled = false; btn.textContent = "Confirmar Aprovação"; }
    });

    // Submit Rejeitar
    $('form-rejeitar').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('btn-submit-rejeitar');
        btn.disabled = true; btn.textContent = "Rejeitando...";

        try {
            const payload = {
                motivo: $('rej-motivo').value.trim(),
                usuario_financeiro_id: usuarioLogadoId
            };

            const res = await apiFetch(`/api/financeiro/caixas/${sessaoSelecionadaId}/rejeitar`, {
                method: 'POST', body: JSON.stringify(payload)
            });

            if (res.success) {
                mostrarToast('Fechamento REJEITADO. O caixa foi reaberto.', 'erro');
                fecharModaisSecundarios();
                fecharModalRevisao();
                carregarCaixasPendentes(currentPage);
            } else {
                mostrarToast(res.message, 'erro');
            }
        } catch (e) { mostrarToast('Erro na requisição.', 'erro'); }
        finally { btn.disabled = false; btn.textContent = "Rejeitar"; }
    });

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            carregarFiliaisFiltro();
            carregarCaixasPendentes(1);
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});