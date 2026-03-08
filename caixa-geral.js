/**
 * RELATÓRIO DE CAIXA GERAL — Boutique Diniz
 * Corrigido sintaxe e leitura de dados baseada na doc
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);

    // --- Helpers Seguros ---
    async function apiFetch(path) {
        const headers = await window.authManager.getAuthHeaders();
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { headers });
        return res.json();
    }

    function formatarMoeda(v) {
        return (parseFloat(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function formatarDataHora(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('pt-BR', { 
            day:'2-digit', month:'2-digit', year:'numeric', 
            hour:'2-digit', minute:'2-digit' 
        });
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

    // --- Carregar Filiais para o Filtro ---
    async function carregarFiliais() {
        try {
            const data = await apiFetch('/api/filiais');
            if (data.success && data.data) {
                const lista = Array.isArray(data.data) ? data.data : (data.data.itens || []);
                let html = '<option value="">Todas as Filiais (Consolidado)</option>';
                lista.forEach(f => { html += `<option value="${f.id}">${f.nome}</option>`; });
                $('filtro-filial').innerHTML = html;
            }
        } catch (e) { console.warn('Aviso: Não foi possível carregar lista de filiais.', e); }
    }

    // --- Lógica Principal de Relatório ---
    async function gerarRelatorio() {
        const filialId = $('filtro-filial').value;
        const dataInicio = $('filtro-data-inicio').value;
        const dataFim = $('filtro-data-fim').value;

        if (!dataInicio || !dataFim) {
            mostrarToast("Selecione o período completo.", "erro");
            return;
        }

        // Feedback Visual Loading
        $('res-entradas').innerHTML = '<span class="animate-pulse text-gray-500 text-lg">Calculando...</span>';
        $('res-saidas').innerHTML = '<span class="animate-pulse text-gray-500 text-lg">Calculando...</span>';
        $('res-saldo').innerHTML = '<span class="animate-pulse text-brand-gold/50 text-2xl">Buscando...</span>';
        $('res-qtd-sessoes').textContent = '...';
        $('lista-formas-pagamento').innerHTML = '<li><div class="skeleton h-6 w-full mb-2"></div></li>';
        $('tabela-sessoes').innerHTML = '<tr><td colspan="4" class="p-4"><div class="skeleton h-8 w-full"></div></td></tr>';

        // Constrói Query Params
        let paramsResumo = new URLSearchParams({ data_inicio: dataInicio, data_fim: dataFim });
        let paramsSessoes = new URLSearchParams({ data_inicio: dataInicio, data_fim: dataFim, status: 'aprovado', pageSize: 100 });
        
        if (filialId) {
            paramsResumo.append('filial_id', filialId);
            paramsSessoes.append('filial_id', filialId);
        }

        try {
            // Executa as consultas em paralelo
            const [resumoData, sessoesData] = await Promise.all([
                apiFetch(`/api/caixa/resumo?${paramsResumo.toString()}`),
                apiFetch(`/api/caixa/sessoes?${paramsSessoes.toString()}`)
            ]);

            // 1. Processar e Renderizar Resumo
            if (resumoData && resumoData.success && resumoData.data) {
                const r = resumoData.data;
                
                $('res-entradas').textContent = formatarMoeda(r.entradas || r.total_entradas || 0);
                $('res-saidas').textContent = formatarMoeda(r.saidas || r.total_saidas || 0);
                $('res-saldo').textContent = formatarMoeda(r.saldo || r.saldo_calculado || 0);
                
                // Formas de Pagamento
                const formas = r.por_forma_pagamento || {};
                const keys = Object.keys(formas);
                
                if (keys.length === 0) {
                    $('lista-formas-pagamento').innerHTML = '<li class="text-xs text-gray-500 italic">Sem transações no período.</li>';
                } else {
                    $('lista-formas-pagamento').innerHTML = keys.map(forma => {
                        return `
                        <li class="flex justify-between items-center border-b border-gray-800/40 pb-2">
                            <span class="text-gray-300 text-xs capitalize flex items-center gap-2">
                                <span class="w-1.5 h-1.5 rounded-full bg-brand-gold inline-block print-marker"></span>
                                ${forma}
                            </span>
                            <span class="text-white font-mono text-sm">${formatarMoeda(formas[forma])}</span>
                        </li>`;
                    }).join('');
                }
            } else {
                mostrarToast(resumoData?.message || "Nenhum valor encontrado pro período.", "erro");
                $('res-entradas').textContent = "R$ 0,00";
                $('res-saidas').textContent = "R$ 0,00";
                $('res-saldo').textContent = "R$ 0,00";
                $('lista-formas-pagamento').innerHTML = '<li class="text-xs text-gray-500">Sem dados de pagamento.</li>';
            }

            // 2. Processar e Renderizar Sessões
            if (sessoesData && sessoesData.success && sessoesData.data) {
                const sessoes = Array.isArray(sessoesData.data) ? sessoesData.data : (sessoesData.data.itens || []);
                
                $('res-qtd-sessoes').textContent = sessoes.length; 

                if (sessoes.length === 0) {
                    $('tabela-sessoes').innerHTML = `<tr><td colspan="4" class="p-6 text-center text-gray-500 uppercase tracking-widest text-[10px]">Nenhum caixa aprovado neste período.</td></tr>`;
                } else {
                    $('tabela-sessoes').innerHTML = sessoes.map(s => {
                        // Busca o campo de observações (pode vir como observacao, observacoes_abertura, etc)
                        const obs = s.observacoes_abertura || s.observacao || s.observacoes || '<span class="italic text-gray-600">Sem observações</span>';

                        return `
                        <tr class="table-row-hover transition-colors">
                            <td class="px-4 py-3 align-top">
                                <p class="font-mono text-white text-xs">#${s.id}</p>
                                <p class="text-[9px] text-gray-500 uppercase mt-0.5">${s.filial_nome || 'Filial N/A'}</p>
                            </td>
                            <td class="px-4 py-3 align-top">
                                <p class="text-gray-400 text-[11px] mb-1"><span class="font-semibold text-gray-300">Abe:</span> ${formatarDataHora(s.aberto_em)}</p>
                                <p class="text-gray-400 text-[11px]"><span class="font-semibold text-gray-300">Fec:</span> ${formatarDataHora(s.fechado_em)}</p>
                            </td>
                            <td class="px-4 py-3 align-top text-xs text-gray-400 max-w-[200px]">
                                ${obs}
                            </td>
                            <td class="px-4 py-3 align-top text-right">
                                <span class="font-medium font-mono text-brand-gold">${formatarMoeda(s.saldo_calculado)}</span>
                            </td>
                        </tr>`;
                    }).join('');
                }
            } else {
                $('tabela-sessoes').innerHTML = `<tr><td colspan="4" class="p-4 text-center text-red-400 text-xs">Erro ao carregar lista de sessões.</td></tr>`;
                $('res-qtd-sessoes').textContent = "0";
            }

        } catch (error) {
            console.error("Falha ao gerar relatório:", error);
            mostrarToast("Falha crítica de comunicação com a API.", "erro");
            $('res-entradas').textContent = "Erro";
            $('res-saidas').textContent = "Erro";
            $('res-saldo').textContent = "Erro";
            $('lista-formas-pagamento').innerHTML = '<li class="text-xs text-red-500">Falha de rede.</li>';
            $('tabela-sessoes').innerHTML = `<tr><td colspan="4" class="p-4 text-center text-red-400 text-xs">Falha de rede. Verifique a conexão.</td></tr>`;
        }
    }

    // --- Eventos ---
    $('form-filtros').addEventListener('submit', (e) => {
        e.preventDefault();
        gerarRelatorio();
    });

    $('btn-atualizar').addEventListener('click', () => {
        const icon = $('icon-atualizar');
        icon.classList.add('animate-spin');
        gerarRelatorio().finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
    });

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        
        if (typeof window.authManager !== 'undefined') {
            const hoje = new Date();
            const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
            
            $('filtro-data-inicio').value = primeiroDia.toISOString().split('T')[0];
            $('filtro-data-fim').value = hoje.toISOString().split('T')[0];

            await carregarFiliais();
            gerarRelatorio(); 
            
        } else {
            console.error('Falha ao carregar Autenticação do sistema.');
        }
    })();

});