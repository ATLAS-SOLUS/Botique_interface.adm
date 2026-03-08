/**
 * RELATÓRIO DE VENDAS FÍSICAS (LOJAS) — Boutique Diniz
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let dadosRelatorioPdf = null; 

    // --- Helpers ---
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

    // --- Carregar Filiais ---
    async function carregarFiliais() {
        try {
            const data = await apiFetch('/api/filiais');
            if (data.success && data.data) {
                const lista = Array.isArray(data.data) ? data.data : (data.data.itens || []);
                let html = '<option value="">Todas as Filiais (Consolidado)</option>';
                lista.forEach(f => { html += `<option value="${f.id}">${f.nome}</option>`; });
                setHtml('filtro-filial', html);
            }
        } catch (e) { console.warn('Não foi possível carregar as filiais.'); }
    }

    // --- Lógica Principal do Relatório ---
    async function carregarRelatorio() {
        const filialEl = $('filtro-filial');
        const filialId = filialEl ? filialEl.value : '';
        const filialNome = (filialEl && filialId) ? filialEl.options[filialEl.selectedIndex].text : 'Todas as Lojas';
        
        const dtInicio = $('filtro-data-inicio') ? $('filtro-data-inicio').value : '';
        const dtFim = $('filtro-data-fim') ? $('filtro-data-fim').value : '';

        if (!dtInicio || !dtFim) {
            return mostrarToast("Defina o período completo.", "erro");
        }

        setTxt('res-qtd', '...');
        setTxt('res-receita', '...');
        setTxt('res-ticket', '...');
        setHtml('tabela-vendas', `<tr><td colspan="5" class="p-8 text-center text-brand-gold text-xs animate-pulse uppercase tracking-widest">A buscar vendas...</td></tr>`);

        // Busca apenas as entradas de caixa (Receita)
        const params = new URLSearchParams({ 
            pageSize: 150,
            tipo: 'entrada' 
        }); 
        
        if (dtInicio) params.append('data_inicio', dtInicio);
        if (dtFim) params.append('data_fim', dtFim);
        if (filialId) params.append('filial_id', filialId);

        try {
            const data = await apiFetch(`/api/caixa/lancamentos?${params.toString()}`);
            
            if (data.success && data.data) {
                let vendas = Array.isArray(data.data) ? data.data : (data.data.itens || []);

                let receitaTotal = 0;
                let trs = '';

                if (vendas.length === 0) {
                    trs = `<tr><td colspan="5" class="p-6 text-center text-gray-500 text-xs">Nenhuma venda/entrada registada nos caixas neste período.</td></tr>`;
                } else {
                    vendas.forEach(v => {
                        const valor = parseFloat(v.valor) || 0;
                        receitaTotal += valor;

                        trs += `
                            <tr class="table-row-hover border-b border-gray-800/30 transition-colors">
                                <td class="p-4 align-middle text-gray-300 text-xs">${formatarDataHora(v.criado_em)}</td>
                                <td class="p-4 align-middle">
                                    <p class="font-mono text-white text-xs">Lanç #${v.id}</p>
                                    <p class="text-[9px] text-gray-500 mt-1 uppercase tracking-widest">Sessão: ${v.sessao_id || 'N/A'}</p>
                                </td>
                                <td class="p-4 align-middle text-gray-200 text-xs truncate max-w-[200px]" title="${v.descricao}">
                                    ${v.descricao || 'Venda Balcão'}
                                </td>
                                <td class="p-4 align-middle">
                                    <span class="text-[10px] text-gray-400 font-bold uppercase tracking-widest bg-gray-900/50 border border-gray-700 px-2 py-1 rounded">${v.forma_pagamento || 'N/A'}</span>
                                </td>
                                <td class="p-4 align-middle text-right">
                                    <span class="font-medium font-mono text-green-400 text-base">+ ${formatarMoeda(valor)}</span>
                                </td>
                            </tr>
                        `;
                    });
                }

                setHtml('tabela-vendas', trs);
                setTxt('res-qtd', vendas.length);
                setTxt('res-receita', formatarMoeda(receitaTotal));
                
                const ticketMedio = vendas.length > 0 ? (receitaTotal / vendas.length) : 0;
                setTxt('res-ticket', formatarMoeda(ticketMedio));

                dadosRelatorioPdf = {
                    periodo: `${formatarDataBR(dtInicio)} a ${formatarDataBR(dtFim)}`,
                    filialFiltro: filialNome,
                    qtd: vendas.length,
                    receita: receitaTotal,
                    ticket: ticketMedio,
                    listaVendas: vendas
                };

            } else {
                setHtml('tabela-vendas', `<tr><td colspan="5" class="p-6 text-center text-red-500 text-xs">Erro na API: ${data.message}</td></tr>`);
            }

        } catch (error) {
            console.error(error);
            mostrarToast("Falha de ligação com a API.", "erro");
            setHtml('tabela-vendas', `<tr><td colspan="5" class="p-6 text-center text-red-500 text-xs">Falha de rede.</td></tr>`);
        }
    }

    // =======================================================
    // GERADOR DE PDF NATIVO
    // =======================================================
    window.imprimirRelatorioLoja = () => {
        if (!dadosRelatorioPdf) {
            return alert("Por favor, aguarde o relatório carregar.");
        }
        
        const r = dadosRelatorioPdf;

        const linhasHtml = r.listaVendas.map(v => `
            <tr>
                <td>${formatarDataHora(v.criado_em)}</td>
                <td style="font-weight: bold;">#${v.id}</td>
                <td style="font-size: 10px; color: #555;">Sessão ${v.sessao_id || '-'}</td>
                <td>${v.descricao || 'Venda'}</td>
                <td style="text-transform: uppercase; font-size: 10px;">${v.forma_pagamento || '-'}</td>
                <td style="text-align: right; font-weight: bold; color: #166534;">+ ${formatarMoeda(v.valor)}</td>
            </tr>
        `).join('');

        const win = window.open('', '_blank');
        win.document.write(`
            <!DOCTYPE html>
            <html lang="pt-BR">
            <head>
                <title>Relatório de Vendas Loja - ${r.periodo}</title>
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
                <h1>Boutique Diniz - Faturação Lojas Físicas</h1>
                <p class="subtitle">Período: ${r.periodo} | Filial: ${r.filialFiltro}</p>

                <div class="resumo-box">
                    <div class="resumo-item"><div class="label">Operações de Venda</div><div class="valor">${r.qtd}</div></div>
                    <div class="resumo-item"><div class="label">Receita Bruta (Caixa)</div><div class="valor" style="color: #166534;">${formatarMoeda(r.receita)}</div></div>
                    <div class="resumo-item"><div class="label">Ticket Médio Presencial</div><div class="valor">${formatarMoeda(r.ticket)}</div></div>
                </div>

                <h3 style="font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 5px;">Detalhamento de Entradas no Caixa</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Data / Hora</th>
                            <th>Lanç.</th>
                            <th>Sessão</th>
                            <th>Descrição</th>
                            <th>Método</th>
                            <th style="text-align: right;">Valor</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${linhasHtml || '<tr><td colspan="6" align="center">Nenhuma venda listada.</td></tr>'}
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
    if ($('form-filtros')) {
        $('form-filtros').addEventListener('submit', (e) => {
            e.preventDefault();
            carregarRelatorio();
        });
    }

    if ($('btn-atualizar')) {
        $('btn-atualizar').addEventListener('click', () => {
            const icon = $('icon-atualizar');
            if (icon) icon.classList.add('animate-spin');
            
            carregarRelatorio().finally(() => {
                if (icon) setTimeout(() => icon.classList.remove('animate-spin'), 500);
            });
        });
    }

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { 
            await new Promise(r => setTimeout(r, 50)); 
            t++; 
        }
        
        if (typeof window.authManager !== 'undefined') {
            const hoje = new Date();
            const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
            
            if ($('filtro-data-inicio')) $('filtro-data-inicio').value = primeiroDia.toISOString().split('T')[0];
            if ($('filtro-data-fim')) $('filtro-data-fim').value = hoje.toISOString().split('T')[0];

            await carregarFiliais();
            carregarRelatorio();
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});