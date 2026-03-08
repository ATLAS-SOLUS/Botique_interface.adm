/**
 * GESTÃO DE RASTREIOS E LOGÍSTICA — Boutique Diniz
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let currentPage = 1;
    let pedidoSelecionadoId = null;

    // --- Helpers Seguros ---
    async function apiFetch(path, options = {}) {
        const headers = await window.authManager.getAuthHeaders();
        if (options.body && typeof options.body === 'string') {
            headers['Content-Type'] = 'application/json';
        }
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { ...options, headers });
        return res.json();
    }

    function formatarData(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleDateString('pt-BR');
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

    // --- Dicionários Visuais ---
    const dictStatusPgto = {
        'aguardando': { lbl: 'Aguardando', cls: 'badge-warn' },
        'pago':       { lbl: 'Pago', cls: 'badge-ok' },
        'estornado':  { lbl: 'Estornado', cls: 'badge-alert' },
        'falhou':     { lbl: 'Falhou', cls: 'badge-alert' }
    };

    // --- Listagem de Rastreios ---
    async function carregarListaExpedicao(page = 1) {
        currentPage = page;
        
        const params = new URLSearchParams({ page: currentPage, page_size: 20 });
        
        const stPedido = $('filtro-status').value;
        const stPgto = $('filtro-pagamento').value;
        const tipoEntrega = $('filtro-entrega').value;
        const idPedido = $('filtro-pedido-id').value;

        // Anexa os parâmetros apenas se o usuário tiver selecionado alguma coisa.
        // Como o padrão agora é "Todos" (value=""), ele vai baixar tudo sem travas.
        if (stPedido) params.append('status_pedido', stPedido);
        if (stPgto) params.append('status_pagamento', stPgto);
        if (tipoEntrega) params.append('tipo_entrega', tipoEntrega);

        // Se houver idPedido digitado, vamos interceptar e buscar direto o ID.
        if (idPedido) {
            buscarPedidoUnico(idPedido);
            return;
        }

        try {
            const data = await apiFetch(`/api/pedidos?${params.toString()}`);
            if (data.success) {
                renderizarTabela(data.data);
                atualizarPaginacao(data.meta);
            } else {
                $('tabela-rastreios').innerHTML = `<tr><td colspan="6" class="p-5 text-center text-sm text-red-400">Erro: ${data.message}</td></tr>`;
            }
        } catch (error) {
            $('tabela-rastreios').innerHTML = `<tr><td colspan="6" class="p-5 text-center text-sm text-red-400">Falha na conexão com o servidor.</td></tr>`;
        }
    }

    async function buscarPedidoUnico(id) {
        try {
            const data = await apiFetch(`/api/pedidos/${id}`);
            if (data.success && data.data) {
                renderizarTabela([data.data]);
                $('controles-paginacao').innerHTML = '';
                $('info-paginacao').textContent = `1 resultado encontrado.`;
            } else {
                $('tabela-rastreios').innerHTML = `<tr><td colspan="6" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Pedido #${id} não encontrado.</td></tr>`;
                $('controles-paginacao').innerHTML = '';
                $('info-paginacao').textContent = ``;
            }
        } catch (e) {
            $('tabela-rastreios').innerHTML = `<tr><td colspan="6" class="p-5 text-center text-sm text-red-400">Falha ao buscar pedido.</td></tr>`;
        }
    }

    function renderizarTabela(pedidos) {
        const tbody = $('tabela-rastreios');
        if (!pedidos || !pedidos.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Nenhum pedido atende aos filtros atuais.</td></tr>`;
            return;
        }

        tbody.innerHTML = pedidos.map(p => {
            
            // Lógica Rastreio e Botão
            let rastreioDisplay = '';
            let btnClass = '';
            let btnText = '';
            let btnIcon = '';

            if (p.codigo_rastreio) {
                rastreioDisplay = `<span class="font-mono text-brand-gold tracking-widest">${p.codigo_rastreio}</span>`;
                btnClass = 'border border-gray-700 text-gray-400 hover:text-white bg-gray-900/50 hover:bg-gray-800';
                btnText = 'Editar';
                btnIcon = 'edit';
            } else {
                rastreioDisplay = `<span class="badge-pendente text-[9px] px-2 py-0.5 rounded-full font-medium uppercase tracking-widest">Aguardando Código</span>`;
                btnClass = 'bg-white text-black hover:bg-gray-200 shadow-[0_0_10px_rgba(255,255,255,0.1)]';
                btnText = 'Despachar';
                btnIcon = 'local_shipping';
            }

            // Status Logística Visual (Tratando o status "novo" também)
            let statusVisual = '';
            if (p.status_pedido === 'enviado') {
                statusVisual = '<span class="text-green-400 flex items-center gap-1"><span class="material-icons text-[14px]">check_circle</span> Enviado</span>';
            } else if (p.status_pedido === 'em_separacao') {
                statusVisual = '<span class="text-yellow-400 flex items-center gap-1"><span class="material-icons text-[14px]">inventory_2</span> Em Separação</span>';
            } else {
                statusVisual = '<span class="text-blue-400 flex items-center gap-1"><span class="material-icons text-[14px]">new_releases</span> Novo</span>';
            }

            // Status Pagamento Visual
            const sg = dictStatusPgto[p.status_pagamento] || { lbl: p.status_pagamento, cls: 'badge-gray' };
            const badgePgto = `<span class="${sg.cls} text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">${sg.lbl}</span>`;

            return `
            <tr class="table-row-hover transition-colors">
                <td class="px-5 py-4">
                    <p class="font-mono text-white">#${p.id}</p>
                    <p class="text-[10px] text-gray-500">${formatarData(p.criado_em)}</p>
                </td>
                <td class="px-5 py-4 text-gray-300 truncate max-w-[200px]">${p.cliente_nome || 'Não identificado'}</td>
                <td class="px-5 py-4">${badgePgto}</td>
                <td class="px-5 py-4 text-xs font-medium uppercase tracking-widest">${statusVisual}</td>
                <td class="px-5 py-4">${rastreioDisplay}</td>
                <td class="px-5 py-4 text-center">
                    <button onclick="abrirModalLogistica(${p.id})" class="px-4 py-2 rounded text-xs font-semibold tracking-wide transition-colors flex items-center justify-center gap-1 mx-auto ${btnClass}">
                        <span class="material-icons text-[16px]">${btnIcon}</span> ${btnText}
                    </button>
                </td>
            </tr>`;
        }).join('');
    }

    function atualizarPaginacao(meta) {
        if (!meta) return;
        $('info-paginacao').textContent = `Total listado: ${meta.total} pedido(s) — Página ${meta.page}`;
        
        let btns = '';
        if (meta.page > 1) {
            btns += `<button onclick="carregarPagina(${meta.page - 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Anterior</button>`;
        }
        if (meta.has_next) {
            btns += `<button onclick="carregarPagina(${meta.page + 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Próxima</button>`;
        }
        $('controles-paginacao').innerHTML = btns;
    }

    window.carregarPagina = (p) => carregarListaExpedicao(p);

    $('form-filtros').addEventListener('submit', (e) => { e.preventDefault(); carregarListaExpedicao(1); });
    
    $('btn-atualizar').addEventListener('click', () => {
        const icon = $('icon-atualizar');
        icon.classList.add('animate-spin');
        $('filtro-pedido-id').value = ''; 
        carregarListaExpedicao(currentPage).finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
    });

    // --- Modal de Atualização ---
    window.abrirModalLogistica = async (id) => {
        pedidoSelecionadoId = id;
        $('lbl-rastreio-id').textContent = `#${id}`;
        $('lbl-rastreio-cliente').textContent = 'Buscando...';

        try {
            const data = await apiFetch(`/api/pedidos/${id}`);
            if (!data.success) return mostrarToast('Erro ao buscar dados.', 'erro');
            
            const p = data.data;
            
            // ALERTA DE SEGURANÇA NA EXPEDIÇÃO
            if (p.status_pagamento !== 'pago') {
                alert(`⚠️ ATENÇÃO: O pagamento deste pedido consta como "${p.status_pagamento.toUpperCase()}". Confirme se a liberação manual foi autorizada antes de despachar.`);
            }

            $('lbl-rastreio-cliente').textContent = p.cliente_nome;
            $('update-codigo-rastreio').value = p.codigo_rastreio || '';
            $('update-link-rastreio').value = p.link_acompanhamento || '';
            
            // Sugere status inteligente baseado no status atual do pedido
            if (p.status_pedido === 'novo') {
                $('update-status-pedido').value = 'em_separacao';
            } else if (p.status_pedido === 'em_separacao') {
                $('update-status-pedido').value = 'enviado';
            } else {
                $('update-status-pedido').value = p.status_pedido;
            }

            const modal = $('modal-rastreio');
            modal.classList.remove('hidden');
            setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-rastreio').classList.remove('scale-95'); }, 10);
            
            // Foca direto no input para uso de leitor de código de barras
            setTimeout(() => $('update-codigo-rastreio').focus(), 300);

        } catch(e) {
            mostrarToast('Erro ao abrir pedido.', 'erro');
        }
    };

    window.fecharModalRastreio = () => {
        $('modal-rastreio').classList.add('opacity-0');
        $('modal-content-rastreio').classList.add('scale-95');
        setTimeout(() => {
            $('modal-rastreio').classList.add('hidden');
            $('form-rastreio').reset();
        }, 300);
    };

    $('form-rastreio').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btn = $('btn-salvar-rastreio');
        const iconOriginal = $('icon-salvar-rastreio').textContent;
        btn.disabled = true;
        $('icon-salvar-rastreio').textContent = 'autorenew';
        $('icon-salvar-rastreio').classList.add('animate-spin');

        const payloadRastreio = {
            codigo_rastreio: $('update-codigo-rastreio').value.trim(),
            link_acompanhamento: $('update-link-rastreio').value.trim() || undefined,
            data_prevista_entrega: $('update-data-entrega').value || undefined
        };

        const novoStatus = $('update-status-pedido').value;

        try {
            await apiFetch(`/api/pedidos/${pedidoSelecionadoId}/rastreio`, { 
                method: 'PATCH', body: JSON.stringify(payloadRastreio) 
            });

            await apiFetch(`/api/pedidos/${pedidoSelecionadoId}/status-pedido`, { 
                method: 'PATCH', body: JSON.stringify({ status_pedido: novoStatus }) 
            });

            mostrarToast('Despacho atualizado com sucesso!');
            fecharModalRastreio();
            carregarListaExpedicao(currentPage);

        } catch(error) { 
            mostrarToast('Erro ao salvar informações logísticas.', 'erro'); 
        } finally {
            btn.disabled = false;
            $('icon-salvar-rastreio').textContent = iconOriginal;
            $('icon-salvar-rastreio').classList.remove('animate-spin');
        }
    });

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            carregarListaExpedicao(1);
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});