/**
 * RELATÓRIO DE VENDAS (PEDIDOS SITE) — Boutique Diniz
 * Baseado na Documentação Vol 2 - Endpoint: GET /api/pedidos
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let dadosRelatorioPdf = null; // Armazena dados para impressão limpa

    // --- Helpers Seguros ---
    const setTxt = (id, text) => { const el = $(id); if(el) el.textContent = text; };
    const setHtml = (id, html) => { const el = $(id); if(el) el.innerHTML = html; };

    async function apiFetch(path) {
        const headers = await window.authManager.getAuthHeaders();
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { headers });
        if (!res.ok) {
            try { return await res.json(); } catch(e) { throw new Error(`Erro HTTP: ${res.status}`); }
        }
        return res.json();
    }

    function formatarMoeda(v) { return (parseFloat(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
    
    function formatarDataHora(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
    }

    function formatarDataBR(isoStr) {
        if(!isoStr) return '';
        const [a, m, d] = isoStr.split('-'); return `${d}/${m}/${a}`;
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

    // --- Lógica Principal do Relatório ---
    async function carregarRelatorio() {
        const dtInicio = $('filtro-data-inicio') ? $('filtro-data-inicio').value : '';
        const dtFim = $('filtro-data-fim') ? $('filtro-data-fim').value : '';
        const stPedido = $('filtro-status-pedido') ? $('filtro-status-pedido').value : '';
        const stPagto = $('filtro-status-pagamento') ? $('filtro-status-pagamento').value : '';

        if (!dtInicio || !dtFim) return mostrarToast("Defina o período.", "erro");

        setTxt('res-qtd', '...');
        setTxt('res-receita', '...');
        setTxt('res-ticket', '...');
        setTxt('res-frete', '...');
        setHtml('tabela-pedidos', `<tr><td colspan="5" class="p-8 text-center text-brand-gold text-xs animate-pulse uppercase tracking-widest">Buscando pedidos...</td></tr>`);

        // Constrói Query Params
        const params = new URLSearchParams({ pageSize: 300 }); 
        if (dtInicio) params.append('data_inicio', dtInicio);
        if (dtFim) params.append('data_fim', dtFim);
        if (stPedido) params.append('status_pedido', stPedido);
        if (stPagto) params.append('status_pagamento', stPagto);

        try {
            const data = await apiFetch(`/api/pedidos?${params.toString()}`);
            
            if (data.success && data.data) {
                const pedidos = Array.isArray(data.data) ? data.data : (data.data.itens || []);

                let receitaAprovada = 0;
                let freteTotal = 0;
                let qtdAprovados = 0;

                const dictPedido = {
                    'novo': '<span class="text-blue-400">Novo</span>',
                    'confirmado': '<span class="text-purple-400">Confirmado</span>',
                    'em_preparacao': '<span class="text-yellow-400">Em Preparação</span>',
                    'enviado': '<span class="text-indigo-400">Enviado</span>',
                    'entregue': '<span class="text-green-400">Entregue</span>',
                    'cancelado': '<span class="text-red-400 line-through">Cancelado</span>'
                };

                const dictPagto = {
                    'aguardando': '<span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase border border-yellow-500/30 text-yellow-500 bg-yellow-900/20">Aguardando</span>',
                    'aprovado': '<span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase border border-green-500/30 text-green-500 bg-green-900/20">Aprovado</span>',
                    'recusado': '<span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase border border-red-500/30 text-red-500 bg-red-900/20">Recusado</span>',
                    'reembolsado': '<span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase border border-gray-500/30 text-gray-400 bg-gray-900/20">Reembolsado</span>'
                };

                let trs = '';

                if (pedidos.length === 0) {
                    trs = `<tr><td colspan="5" class="p-6 text-center text-gray-500 text-xs">Nenhum pedido encontrado neste período.</td></tr>`;
                } else {
                    pedidos.forEach(p => {
                        const total = parseFloat(p.total) || 0;
                        const frete = parseFloat(p.frete) || 0;

                        if (p.status_pagamento === 'aprovado') {
                            receitaAprovada += total;
                            qtdAprovados++;
                        }
                        
                        freteTotal += frete;

                        const visPedido = dictPedido[p.status_pedido] || `<span class="text-gray-400">${p.status_pedido || 'N/A'}</span>`;
                        const visPagto = dictPagto[p.status_pagamento] || `<span class="text-gray-400">${p.status_pagamento || 'N/A'}</span>`;

                        trs += `
                            <tr class="table-row-hover border-b border-gray-800/30 transition-colors">
                                <td class="p-4 align-middle">
                                    <p class="font-mono text-white text-sm">#${p.id}</p>
                                    <p class="text-[10px] text-gray-500 mt-1">${formatarDataHora(p.criado_em)}</p>
                                </td>
                                <td class="p-4 align-middle text-gray-300 text-xs">ID Cliente: <span class="font-mono">${p.cliente_id || 'N/A'}</span></td>
                                <td class="p-4 align-middle text-xs font-semibold tracking-wider uppercase">${visPedido}</td>
                                <td class="p-4 align-middle">${visPagto}</td>
                                <td class="p-4 align-middle text-right">
                                    <span class="font-medium font-mono text-white text-base">${formatarMoeda(total)}</span>
                                </td>
                            </tr>
                        `;
                    });
                }

                setHtml('tabela-pedidos', trs);
                setTxt('res-qtd', pedidos.length);
                setTxt('res-receita', formatarMoeda(receitaAprovada));
                setTxt('res-frete', formatarMoeda(freteTotal));
                
                const ticketMedio = qtdAprovados > 0 ? (receitaAprovada / qtdAprovados) : 0;
                setTxt('res-ticket', formatarMoeda(ticketMedio));

                dadosRelatorioPdf = {
                    periodo: `${formatarDataBR(dtInicio)} a ${formatarDataBR(dtFim)}`,
                    statusFiltro: stPedido ? stPedido.toUpperCase() : 'TODOS',
                    pagtoFiltro: stPagto ? stPagto.toUpperCase() : 'TODOS',
                    qtd: pedidos.length,
                    receita: receitaAprovada,
                    ticket: ticketMedio,
                    frete: freteTotal,
                    listaPedidos: pedidos
                };

            } else {
                setHtml('tabela-pedidos', `<tr><td colspan="5" class="p-6 text-center text-red-500 text-xs">Erro na API: ${data.message}</td></tr>`);
            }

        } catch (error) {
            console.error("Erro Relatório:", error);
            mostrarToast("Falha de conexão com a API.", "erro");
            setHtml('tabela-pedidos', `<tr><td colspan="5" class="p-6 text-center text-red-500 text-xs">Falha de rede. Verifique a conexão.</td></tr>`);
        }
    }

    // =======================================================
    // GERADOR DE PDF NATIVO LIMPO (PREVINE CORTES)
    // =======================================================
    window.imprimirRelatorioVendas = () => {
        if (!dadosRelatorioPdf) return alert("Por favor, atualize o relatório primeiro.");
        
        const r = dadosRelatorioPdf;

        const linhasHtml = r.listaPedidos.map(p => `
            <tr>
                <td style="font-weight: bold;">#${p.id}</td>
                <td>${formatarDataHora(p.criado_em)}</td>
                <td>Cliente #${p.cliente_id || 'N/A'}</td>
                <td style="text-transform: uppercase; font-size: 9px;">${(p.status_pedido || '').replace('_', ' ')}</td>
                <td style="text-transform: uppercase; font-size: 9px;">${p.status_pagamento || 'N/A'}</td>
                <td style="text-align: right; font-weight: bold;">${formatarMoeda(p.total)}</td>
            </tr>
        `).join('');

        const win = window.open('', '_blank');
        win.document.write(`
            <!DOCTYPE html>
            <html lang="pt-BR">
            <head>
                <title>Relatório de Vendas - ${r.periodo}</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 12px; color: #000; padding: 30px; }
                    h1 { font-size: 18px; margin: 0 0 5px 0; text-transform: uppercase; text-align: center; }
                    p.subtitle { text-align: center; color: #555; margin: 0 0 20px 0; font-size: 11px; }
                    
                    .resumo-box { display: flex; justify-content: space-between; margin-bottom: 30px; border: 1px solid #000; border-radius: 6px; padding: 15px; }
                    .resumo-item { text-align: center; flex: 1; border-right: 1px solid #ccc; }
                    .resumo-item:last-child { border-right: none; }
                    .label { font-size: 10px; text-transform: uppercase; color: #666; }
                    .valor { font-size: 16px; font-weight: bold; margin-top: 5px; }
                    
                    table { width: 100%; border-collapse: collapse; font-size: 11px; }
                    th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
                    th { background-color: #f0f0f0; text-transform: uppercase; border-bottom: 2px solid #000; }
                    tr { page-break-inside: avoid; }
                </style>
            </head>
            <body>
                <h1>Boutique Diniz - Relatório de Vendas e Pedidos</h1>
                <p class="subtitle">Período: ${r.periodo} | Filtros: Pedido(${r.statusFiltro}) Pagto(${r.pagtoFiltro})</p>

                <div class="resumo-box">
                    <div class="resumo-item"><div class="label">Total de Pedidos</div><div class="valor">${r.qtd}</div></div>
                    <div class="resumo-item"><div class="label">Receita (Pagos)</div><div class="valor" style="color: #166534;">${formatarMoeda(r.receita)}</div></div>
                    <div class="resumo-item"><div class="label">Ticket Médio</div><div class="valor">${formatarMoeda(r.ticket)}</div></div>
                    <div class="resumo-item"><div class="label">Total Frete</div><div class="valor">${formatarMoeda(r.frete)}</div></div>
                </div>

                <h3 style="font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 5px;">Detalhamento de Pedidos</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Pedido</th>
                            <th>Data</th>
                            <th>Cliente</th>
                            <th>Logística</th>
                            <th>Pagamento</th>
                            <th style="text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${linhasHtml || '<tr><td colspan="6" align="center">Nenhum pedido listado.</td></tr>'}
                    </tbody>
                </table>
                <p style="text-align: center; margin-top: 40px; font-size: 10px; color: #888;">Emitido em ${new Date().toLocaleString('pt-BR')}</p>
            </body>
            </html>
        `);
        win.document.close(); 
        win.focus();
        setTimeout(() => win.print(), 500);
    };

    // --- Listeners Principais ---
    if($('form-filtros')) {
        $('form-filtros').addEventListener('submit', (e) => {
            e.preventDefault();
            carregarRelatorio();
        });
    }

    if($('btn-atualizar')) {
        $('btn-atualizar').addEventListener('click', () => {
            const icon = $('icon-atualizar');
            if(icon) icon.classList.add('animate-spin');
            carregarRelatorio().finally(() => {
                if(icon) setTimeout(() => icon.classList.remove('animate-spin'), 500);
            });
        });
    }

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        
        if (typeof window.authManager !== 'undefined') {
            const hoje = new Date();
            // Volta 15 dias como padrão inicial para garantir que pega algo
            const dataInicial = new Date();
            dataInicial.setDate(hoje.getDate() - 15);
            
            if($('filtro-data-inicio')) $('filtro-data-inicio').value = dataInicial.toISOString().split('T')[0];
            if($('filtro-data-fim')) $('filtro-data-fim').value = hoje.toISOString().split('T')[0];

            carregarRelatorio();
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});