/**
 * IMPRESSÃO DETALHADA E SELEÇÃO DE CAIXAS (SAFE MODE) — Boutique Diniz
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    
    // Funções Seguras: Impedem "Cannot set properties of null"
    const setTxt = (id, text) => { const el = $(id); if(el) el.textContent = text; };
    const setHtml = (id, html) => { const el = $(id); if(el) el.innerHTML = html; };
    const setClass = (id, cls) => { const el = $(id); if(el) el.className = cls; };

    const urlParams = new URLSearchParams(window.location.search);
    const sessaoId = urlParams.get('id');
    let caixaAtualData = null; 

    // --- Helpers ---
    async function apiFetch(path) {
        const headers = await window.authManager.getAuthHeaders();
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { headers });
        
        if (!res.ok) {
            try { return await res.json(); } 
            catch (e) { throw new Error(`Erro HTTP: ${res.status}`); }
        }
        return res.json();
    }

    function formatarMoeda(v) { return (parseFloat(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
    
    function formatarDataHora(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('pt-BR', { 
            day:'2-digit', month:'2-digit', year:'numeric', 
            hour:'2-digit', minute:'2-digit' 
        });
    }

    // ========================================================
    // MODO 1: LISTAR CAIXAS 
    // ========================================================
    async function carregarFiliais() {
        try {
            const data = await apiFetch('/api/filiais');
            if (data.success && data.data) {
                const lista = Array.isArray(data.data) ? data.data : (data.data.itens || []);
                let html = '<option value="">Todas as Filiais</option>';
                lista.forEach(f => { html += `<option value="${f.id}">${f.nome}</option>`; });
                setHtml('filtro-filial', html);
            }
        } catch (e) { console.warn('Não foi possível carregar as filiais.'); }
    }

    async function carregarListaDeCaixas() {
        setTxt('header-title', "Seleção de Caixa");
        if($('header-actions')) $('header-actions').style.display = 'none';

        setHtml('tabela-lista-caixas', `<tr><td colspan="6" class="p-6 text-center text-brand-gold animate-pulse uppercase tracking-widest text-[10px]">A procurar caixas...</td></tr>`);

        const params = new URLSearchParams({ pageSize: 50 });
        if ($('filtro-filial') && $('filtro-filial').value) params.append('filial_id', $('filtro-filial').value);
        if ($('filtro-data-inicio') && $('filtro-data-inicio').value) params.append('data_inicio', $('filtro-data-inicio').value);
        if ($('filtro-data-fim') && $('filtro-data-fim').value) params.append('data_fim', $('filtro-data-fim').value);

        try {
            const data = await apiFetch(`/api/caixa/sessoes?${params.toString()}`);
            
            if($('loading-state')) $('loading-state').classList.add('hidden');
            if($('lista-view')) $('lista-view').classList.remove('hidden');

            if (data.success && data.data) {
                const sessoes = Array.isArray(data.data) ? data.data : (data.data.itens || []);
                if (sessoes.length === 0) {
                    setHtml('tabela-lista-caixas', `<tr><td colspan="6" class="p-6 text-center text-gray-500 uppercase tracking-widest text-[10px]">Nenhum caixa encontrado neste período.</td></tr>`);
                    return;
                }

                const configStatus = {
                    'aberto': 'text-green-400 bg-green-900/20 border border-green-500/30',
                    'pendente_aprovacao': 'text-yellow-400 bg-yellow-900/20 border border-yellow-500/30',
                    'aprovado': 'text-blue-400 bg-blue-900/20 border border-blue-500/30',
                    'rejeitado': 'text-red-400 bg-red-900/20 border border-red-500/30'
                };

                const tabelaHtml = sessoes.map(s => {
                    const statusVisual = configStatus[s.status] || 'text-gray-400 border border-gray-500';
                    const dataAbertura = formatarDataHora(s.aberto_em).split(' ')[0];
                    const dataFec = s.fechado_em ? formatarDataHora(s.fechado_em) : 'Em aberto';

                    return `
                        <tr class="hover:bg-gray-800/40 transition-colors border-b border-gray-800/30">
                            <td class="p-4 font-mono text-white text-sm">#${s.id}</td>
                            <td class="p-4 text-gray-300 text-sm">${s.filial_nome || 'N/A'}</td>
                            <td class="p-4"><p class="text-gray-400 text-xs">Ab: ${dataAbertura}</p><p class="text-gray-500 text-[10px]">Fc: ${dataFec}</p></td>
                            <td class="p-4"><span class="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-widest font-bold ${statusVisual}">${s.status.replace('_', ' ')}</span></td>
                            <td class="p-4 text-right font-mono text-brand-gold font-medium">${formatarMoeda(s.saldo_calculado)}</td>
                            <td class="p-4 text-center">
                                <a href="?id=${s.id}" class="inline-flex items-center justify-center gap-1 bg-white text-black px-4 py-2 rounded text-[11px] font-bold hover:bg-gray-200 transition-colors shadow-lg">
                                    <span class="material-icons text-[14px]">fact_check</span> Preparar PDF
                                </a>
                            </td>
                        </tr>
                    `;
                }).join('');
                
                setHtml('tabela-lista-caixas', tabelaHtml);

            } else {
                setHtml('tabela-lista-caixas', `<tr><td colspan="6" class="p-6 text-center text-red-500">Erro: ${data.message || 'Falha ao buscar as sessões.'}</td></tr>`);
            }
        } catch (error) { 
            setHtml('loading-state', `<p class="text-red-500 uppercase tracking-widest text-sm">Erro de conexão com a API.</p>`); 
        }
    }

    if($('form-filtros')) {
        $('form-filtros').addEventListener('submit', (e) => { e.preventDefault(); carregarListaDeCaixas(); });
    }

    // ========================================================
    // MODO 2: VISUALIZAR E PREPARAR O PDF (COM ID NA URL)
    // ========================================================
    async function carregarDetalhesCaixa() {
        setTxt('header-title', `Preparar Impressão #${sessaoId}`);
        if($('header-actions')) $('header-actions').style.display = 'flex'; 
        if($('lista-view')) $('lista-view').classList.add('hidden'); 

        try {
            const data = await apiFetch(`/api/financeiro/caixas/${sessaoId}`);
            
            if (data.success && data.data) {
                caixaAtualData = data.data; 
                
                const info = data.data;
                const sessao = info.sessao || {};
                const rec = info.recalculo || {};
                const lancamentos = info.lancamentos || [];

                setTxt('rel-sessao-id', String(sessao.id || sessaoId).padStart(5, '0'));
                setTxt('rel-filial', sessao.filial_nome || 'N/A');
                
                let statusTraduzido = sessao.status || 'Desconhecido';
                if(statusTraduzido === 'pendente_aprovacao') statusTraduzido = 'Pendente de Aprovação';
                setTxt('rel-status', statusTraduzido);

                setTxt('rel-abertura', formatarDataHora(sessao.aberto_em));
                setTxt('rel-fechamento', formatarDataHora(sessao.fechado_em));

                setTxt('rel-fundo', formatarMoeda(sessao.valor_abertura));
                setTxt('rel-entradas', formatarMoeda(rec.total_entradas || rec.entradas));
                setTxt('rel-saidas', formatarMoeda(rec.total_saidas || rec.saidas));
                setTxt('rel-saldo-calc', formatarMoeda(rec.saldo_recalculado || rec.saldo));
                setTxt('rel-declarado', formatarMoeda(sessao.valor_fechamento_declarado));

                const diff = parseFloat(rec.diferenca_vs_declarado || 0);
                setTxt('rel-diferenca', formatarMoeda(diff));
                
                if (diff < 0) {
                    setClass('box-diferenca', "mt-2 p-3 rounded-lg border text-center border-red-900/50 bg-red-950/20 text-red-500");
                } else if (diff > 0) {
                    setClass('box-diferenca', "mt-2 p-3 rounded-lg border text-center border-yellow-900/50 bg-yellow-950/20 text-yellow-500");
                } else { 
                    setClass('box-diferenca', "mt-2 p-3 rounded-lg border text-center border-green-900/50 bg-green-950/20 text-green-400"); 
                    setTxt('rel-diferenca', "EXATO"); 
                }

                const formas = rec.por_forma_pagamento || {};
                if(Object.keys(formas).length > 0) {
                    const formasHtml = Object.keys(formas).map(forma => `
                        <div class="bg-gray-900/50 border border-gray-800 rounded p-2 text-center">
                            <p class="text-[9px] text-gray-500 uppercase tracking-widest mb-1">${forma}</p>
                            <p class="text-sm font-mono text-white">${formatarMoeda(formas[forma])}</p>
                        </div>
                    `).join('');
                    setHtml('rel-formas-pgto', formasHtml);
                } else {
                    setHtml('rel-formas-pgto', '<p class="text-xs text-gray-500 col-span-full">Nenhuma movimentação registada.</p>');
                }

                if(lancamentos.length > 0) {
                    const lancHtml = lancamentos.map(l => {
                        const isEntrada = l.tipo === 'entrada';
                        const corValor = isEntrada ? 'text-green-400' : 'text-red-400';
                        const sinal = isEntrada ? '+' : '-';
                        return `
                        <tr>
                            <td class="py-2 px-2 text-gray-400">${formatarDataHora(l.criado_em)}</td>
                            <td class="py-2 px-2 text-gray-200">${l.descricao || '-'}</td>
                            <td class="py-2 px-2 text-gray-400 uppercase text-[9px]">${l.forma_pagamento || '-'}</td>
                            <td class="py-2 px-2 text-right font-mono font-bold ${corValor}">${sinal} ${formatarMoeda(l.valor)}</td>
                        </tr>
                        `;
                    }).join('');
                    setHtml('rel-lancamentos', lancHtml);
                } else {
                    setHtml('rel-lancamentos', '<tr><td colspan="4" class="py-4 text-center text-gray-500 italic">Sem lançamentos.</td></tr>');
                }

                setTxt('rel-emitido-em', `Emitido em ${new Date().toLocaleString('pt-BR')}`);

                if($('loading-state')) $('loading-state').classList.add('hidden');
                if($('report-content')) $('report-content').classList.remove('hidden');

            } else {
                throw new Error(data.message || "Sessão não encontrada.");
            }

        } catch (error) {
            console.error(error);
            setHtml('loading-state', `
                <div class="flex flex-col items-center justify-center">
                    <span class="material-icons text-red-500 text-4xl mb-4">error_outline</span>
                    <p class="text-sm text-red-400 tracking-widest mb-6">Falha ao carregar: ${error.message}</p>
                    <button onclick="window.location.href='imprimir-caixas.html'" class="border border-gray-700 px-6 py-2.5 rounded-full text-xs hover:bg-gray-800 transition-colors text-white">Tentar Novamente</button>
                </div>
            `);
        }
    }


    // =======================================================
    // GERADOR DE PDF NATIVO LIMPO
    // =======================================================
    window.imprimirCaixaAtual = () => {
        if (!caixaAtualData) return alert("Aguarde o carregamento do caixa.");
        
        const sessao = caixaAtualData.sessao || {};
        const rec = caixaAtualData.recalculo || {};
        const lanc = caixaAtualData.lancamentos || [];
        const diff = parseFloat(rec.diferenca_vs_declarado || 0);
        
        let diffLabel = "EXATO";
        let diffColor = "#166534"; // Verde escuro
        if (diff < 0) { diffLabel = "FURO (FALTA CAIXA)"; diffColor = "#991b1b"; } // Vermelho
        else if (diff > 0) { diffLabel = "SOBRA DE CAIXA"; diffColor = "#b45309"; } // Amarelo/Laranja

        const formas = rec.por_forma_pagamento || {};
        const formasHtml = Object.keys(formas).map(f => `
            <div style="flex: 1; border: 1px solid #ccc; padding: 10px; margin-right: 10px; text-align: center;">
                <div style="font-size: 10px; text-transform: uppercase; color: #555;">${f}</div>
                <div style="font-weight: bold; font-size: 14px;">${formatarMoeda(formas[f])}</div>
            </div>
        `).join('');

        const lancHtml = lanc.map(l => {
            const isEntrada = l.tipo === 'entrada';
            const sinal = isEntrada ? '+' : '-';
            return `
            <tr>
                <td>${formatarDataHora(l.criado_em)}</td>
                <td>#${l.id}</td>
                <td>${l.descricao || '-'}</td>
                <td style="text-transform: uppercase;">${l.forma_pagamento || '-'}</td>
                <td style="text-align: right; font-weight: bold; color: ${isEntrada ? '#166534' : '#991b1b'}">
                    ${sinal} ${formatarMoeda(l.valor)}
                </td>
            </tr>`;
        }).join('');

        const win = window.open('', '_blank');
        win.document.write(`
            <!DOCTYPE html>
            <html lang="pt-BR">
            <head>
                <title>Fechamento Caixa #${sessao.id || sessaoId}</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 12px; color: #000; padding: 20px; line-height: 1.4; }
                    .header { border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; display: flex; justify-content: space-between; }
                    .title { font-size: 18px; font-weight: bold; text-transform: uppercase; }
                    
                    .box-container { display: flex; gap: 15px; margin-bottom: 20px; }
                    .box { flex: 1; border: 1px solid #000; padding: 15px; border-radius: 4px; }
                    .box-title { font-size: 10px; text-transform: uppercase; color: #555; border-bottom: 1px solid #ccc; padding-bottom: 5px; margin-bottom: 10px; font-weight: bold; }
                    
                    .linha { display: flex; justify-content: space-between; margin-bottom: 5px; }
                    .destaque { font-weight: bold; font-size: 14px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #ccc; }
                    
                    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
                    th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
                    th { background-color: #f0f0f0; text-transform: uppercase; border-bottom: 2px solid #000; }
                    tr { page-break-inside: avoid; }
                    
                    .assinaturas { margin-top: 50px; display: flex; justify-content: space-around; text-align: center; page-break-inside: avoid; }
                    .linha-ass { border-top: 1px solid #000; width: 250px; padding-top: 5px; font-size: 11px; color: #555; text-transform: uppercase; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div>
                        <div class="title">Boutique Diniz</div>
                        <div style="color: #666; font-size: 11px;">Relatório de Fechamento de Caixa</div>
                    </div>
                    <div style="text-align: right;">
                        <div class="title">Sessão #${sessao.id || sessaoId}</div>
                        <div>Filial: <strong>${sessao.filial_nome || 'Matriz'}</strong></div>
                        <div style="text-transform: uppercase; font-size: 10px; margin-top: 3px; border: 1px solid #000; padding: 2px 5px; display: inline-block;">${(sessao.status || 'Desconhecido').replace('_', ' ')}</div>
                    </div>
                </div>

                <div style="margin-bottom: 20px; font-size: 11px;">
                    <strong>Abertura:</strong> ${formatarDataHora(sessao.aberto_em)} &nbsp;&nbsp;|&nbsp;&nbsp; 
                    <strong>Fechamento:</strong> ${formatarDataHora(sessao.fechado_em)}
                </div>

                <div class="box-container">
                    <div class="box">
                        <div class="box-title">Recálculo do Sistema</div>
                        <div class="linha"><span>Fundo Inicial:</span> <span>${formatarMoeda(sessao.valor_abertura)}</span></div>
                        <div class="linha"><span>Entradas (+):</span> <span>${formatarMoeda(rec.total_entradas || rec.entradas)}</span></div>
                        <div class="linha"><span>Saídas (-):</span> <span>${formatarMoeda(rec.total_saidas || rec.saidas)}</span></div>
                        <div class="linha destaque"><span>Saldo Calculado:</span> <span>${formatarMoeda(rec.saldo_recalculado || rec.saldo)}</span></div>
                    </div>
                    
                    <div class="box">
                        <div class="box-title">Conferência do Operador</div>
                        <div class="linha"><span>Valor Declarado Físico:</span> <span style="font-weight: bold;">${formatarMoeda(sessao.valor_fechamento_declarado || 0)}</span></div>
                        <div class="linha destaque" style="color: ${diffColor}; margin-top: 20px;">
                            <span>Diferença (${diffLabel}):</span> 
                            <span>${formatarMoeda(diff)}</span>
                        </div>
                    </div>
                </div>

                <div style="margin-bottom: 20px;">
                    <div class="box-title" style="margin-bottom: 10px;">Composição de Pagamentos</div>
                    <div style="display: flex;">
                        ${formasHtml || '<p style="font-style: italic; font-size: 11px;">Sem pagamentos.</p>'}
                    </div>
                </div>

                <div class="box-title">Histórico de Movimentações</div>
                <table>
                    <thead>
                        <tr>
                            <th>Data/Hora</th>
                            <th>Lanç.</th>
                            <th>Descrição</th>
                            <th>Meio</th>
                            <th style="text-align: right;">Valor</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${lancHtml || '<tr><td colspan="5" align="center">Nenhum lançamento encontrado.</td></tr>'}
                    </tbody>
                </table>

                <div class="assinaturas">
                    <div class="linha-ass">Assinatura do Operador de Caixa</div>
                    <div class="linha-ass">Conferência / Visto Financeiro</div>
                </div>

                <p style="text-align: center; margin-top: 40px; font-size: 9px; color: #888;">Impresso via Sistema Boutique Diniz em ${new Date().toLocaleString('pt-BR')}</p>
            </body>
            </html>
        `);
        
        win.document.close();
        win.focus();
        
        setTimeout(() => win.print(), 500);
    };

    // --- Início Seguro ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        
        if (typeof window.authManager !== 'undefined') {
            if (sessaoId) {
                carregarDetalhesCaixa();
            } else {
                const hoje = new Date();
                const dezDiasAtras = new Date();
                dezDiasAtras.setDate(hoje.getDate() - 10);
                
                if($('filtro-data-inicio')) $('filtro-data-inicio').value = dezDiasAtras.toISOString().split('T')[0];
                if($('filtro-data-fim')) $('filtro-data-fim').value = hoje.toISOString().split('T')[0];

                await carregarFiliais();
                carregarListaDeCaixas();
            }
        } else {
            setHtml('loading-state', `<p class="text-red-500">Erro de Segurança. Autenticação não carregada.</p>`);
        }
    })();

});