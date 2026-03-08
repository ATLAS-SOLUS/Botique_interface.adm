/**
 * GESTÃO DE PEDIDOS E VENDAS — Boutique Diniz
 * Integra Lógica de Logística e Validação Direta com API de Pagamentos (Asaas)
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let currentPage = 1;
    let pedidoSelecionadoId = null; 
    let pedidoAtualData = null; 
    let clienteAtualData = null;
    let enderecoAtualData = null;

    // Configurações do Gateway de Pagamento
    const ASAAS_WORKER_URL = 'https://round-union-6fef.vitortullijoao.workers.dev';
    const ASAAS_SECRET_KEY = '1526105';

    // --- Helpers Seguros ---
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

    // --- Dicionários Visuais ---
    const dictStatusPedido = {
        'novo':         { lbl: 'Novo', cls: 'badge-info' },
        'em_separacao': { lbl: 'Em Separação', cls: 'badge-warn' },
        'enviado':      { lbl: 'Enviado', cls: 'badge-ok' },
        'entregue':     { lbl: 'Entregue', cls: 'badge-ok' },
        'cancelado':    { lbl: 'Cancelado', cls: 'badge-alert' }
    };

    const dictStatusPgto = {
        'aguardando': { lbl: 'Aguardando', cls: 'badge-warn' },
        'pago':       { lbl: 'Pago', cls: 'badge-ok' },
        'estornado':  { lbl: 'Estornado', cls: 'badge-alert' },
        'falhou':     { lbl: 'Falhou', cls: 'badge-alert' }
    };

    // --- Listagem de Pedidos ---
    async function carregarPedidos(page = 1) {
        currentPage = page;
        
        const params = new URLSearchParams({ page: currentPage, page_size: 20 });
        const stPedido = $('filtro-status-pedido').value;
        const stPgto = $('filtro-status-pagamento').value;
        const dtInicio = $('filtro-data-inicio').value;
        const dtFim = $('filtro-data-fim').value;
        const tipoEntrega = $('filtro-entrega').value; 

        if (stPedido) params.append('status_pedido', stPedido);
        if (stPgto) params.append('status_pagamento', stPgto);
        if (dtInicio) params.append('data_inicio', dtInicio);
        if (dtFim) params.append('data_fim', dtFim);
        if (tipoEntrega) params.append('tipo_entrega', tipoEntrega); 

        try {
            const data = await apiFetch(`/api/pedidos?${params.toString()}`);
            if (data.success) {
                renderizarTabela(data.data);
                atualizarPaginacao(data.meta);
            } else {
                $('tabela-pedidos').innerHTML = `<tr><td colspan="7" class="p-5 text-center text-sm text-red-400">Erro: ${data.message}</td></tr>`;
            }
        } catch (error) {
            console.error('Erro ao buscar pedidos', error);
            $('tabela-pedidos').innerHTML = `<tr><td colspan="7" class="p-5 text-center text-sm text-red-400">Falha na conexão com o servidor.</td></tr>`;
        }
    }

    function renderizarTabela(pedidos) {
        const tbody = $('tabela-pedidos');
        if (!pedidos || !pedidos.length) {
            tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Nenhum pedido encontrado.</td></tr>`;
            return;
        }

        tbody.innerHTML = pedidos.map(p => {
            const sp = dictStatusPedido[p.status_pedido] || { lbl: p.status_pedido, cls: 'badge-gray' };
            const sg = dictStatusPgto[p.status_pagamento] || { lbl: p.status_pagamento, cls: 'badge-gray' };

            return `
            <tr class="table-row-hover transition-colors">
                <td class="px-5 py-4 font-mono text-gray-300">#${p.id}</td>
                <td class="px-5 py-4 text-gray-400">${formatarData(p.criado_em).split(' ')[0]}</td>
                <td class="px-5 py-4 text-white">${p.cliente_nome || 'Cliente não id.'}</td>
                <td class="px-5 py-4">
                    <span class="${sg.cls} text-[9px] px-2 py-0.5 rounded-full font-medium uppercase tracking-widest">${sg.lbl}</span>
                </td>
                <td class="px-5 py-4">
                    <span class="${sp.cls} text-[9px] px-2 py-0.5 rounded-full font-medium uppercase tracking-widest">${sp.lbl}</span>
                </td>
                <td class="px-5 py-4 text-right font-medium text-brand-gold">${formatarMoeda(p.total)}</td>
                <td class="px-5 py-4 text-center">
                    <button onclick="abrirDetalhes(${p.id})" class="text-xs text-gray-400 hover:text-white transition-colors border border-gray-700 px-3 py-1.5 rounded bg-gray-900/50 hover:bg-gray-800">Detalhes</button>
                </td>
            </tr>`;
        }).join('');
    }

    function atualizarPaginacao(meta) {
        if (!meta) return;
        $('info-paginacao').textContent = `Total: ${meta.total} pedido(s) — Página ${meta.page}`;
        
        let btns = '';
        if (meta.page > 1) {
            btns += `<button onclick="carregarPagina(${meta.page - 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Anterior</button>`;
        }
        if (meta.has_next) {
            btns += `<button onclick="carregarPagina(${meta.page + 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Próxima</button>`;
        }
        $('controles-paginacao').innerHTML = btns;
    }

    window.carregarPagina = (p) => carregarPedidos(p);

    $('form-filtros').addEventListener('submit', (e) => { e.preventDefault(); carregarPedidos(1); });
    $('btn-atualizar').addEventListener('click', () => {
        const icon = $('icon-atualizar');
        icon.classList.add('animate-spin');
        carregarPedidos(currentPage).finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
    });

    // --- Modal Detalhes com Lógica de Clientes, Endereço e Botão Pagamento ---
    window.abrirDetalhes = async (id) => {
        pedidoSelecionadoId = id;
        pedidoAtualData = null;
        clienteAtualData = null;
        enderecoAtualData = null;
        
        $('det-endereco-completo').innerHTML = '<span class="animate-pulse">Buscando dados logísticos...</span>';
        $('det-metodo-envio').textContent = '---';
        $('det-metodo-envio').className = 'px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase bg-gray-900 border border-gray-700 text-white';
    
        try {
            // 1. Busca Pedido
            const data = await apiFetch(`/api/pedidos/${id}`);
            if (!data.success) return alert('Erro ao buscar detalhes do pedido.');
            const p = data.data;
            pedidoAtualData = p;
    
            // 2. Preenche Pedido Básico
            const sp = dictStatusPedido[p.status_pedido] || { lbl: p.status_pedido, cls: 'badge-gray' };
            const sg = dictStatusPgto[p.status_pagamento] || { lbl: p.status_pagamento, cls: 'badge-gray' };
    
            $('det-id').textContent = `#${p.id}`;
            $('det-data').textContent = formatarData(p.criado_em);
            $('det-cliente').textContent = p.cliente_nome;
            
            $('det-badge-pgto').className = `mt-1 inline-block text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-widest ${sg.cls}`;
            $('det-badge-pgto').textContent = sg.lbl;
            $('det-tipo-pgto').textContent = `Meio: ${p.pagamento_tipo?.toUpperCase() || '---'}`;
            $('det-id-ext').textContent = p.pagamento_id_externo ? `ID: ${p.pagamento_id_externo}` : 'Sem ID GateWay';
    
            $('det-badge-status').className = `mt-1 inline-block text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-widest ${sp.cls}`;
            $('det-badge-status').textContent = sp.lbl;
    
            $('det-subtotal').textContent = formatarMoeda(p.subtotal);
            $('det-desconto').textContent = `- ${formatarMoeda(p.desconto_total)}`;
            $('det-frete').textContent = formatarMoeda(p.frete);
            $('det-total').textContent = formatarMoeda(p.total);

            // Controle do Botão "Validar Pagamento"
            const btnVerificar = $('btn-verificar-pgto');
            if (p.status_pagamento === 'aguardando' && p.pagamento_id_externo) {
                btnVerificar.classList.remove('hidden');
            } else {
                btnVerificar.classList.add('hidden');
            }
    
            // Itens
            const itensHtml = (p.itens || []).map(i => `
                <tr class="hover:bg-gray-800/30">
                    <td class="px-4 py-3">
                        <p class="font-medium text-white">${i.produto_nome}</p>
                        <p class="text-[10px] text-gray-500 uppercase tracking-widest mt-0.5">Tam: ${i.tamanho} | Cor: ${i.cor}</p>
                    </td>
                    <td class="px-4 py-3 text-center">${i.quantidade}x</td>
                    <td class="px-4 py-3 text-right font-medium">${formatarMoeda(i.total_item)}</td>
                </tr>
            `).join('');
            $('det-itens').innerHTML = itensHtml || `<tr><td colspan="3" class="px-4 py-3 text-center text-gray-500">Sem itens</td></tr>`;
    
            // 3. Busca Dados do Cliente e Endereço Simultaneamente
            if (p.cliente_id) {
                const [resCliente, resEnderecos] = await Promise.all([
                    apiFetch(`/api/clientes/${p.cliente_id}`),
                    apiFetch(`/api/clientes/${p.cliente_id}/enderecos`)
                ]);
    
                if (resCliente.success) {
                    clienteAtualData = resCliente.data;
                    $('det-cliente-contato').textContent = `${clienteAtualData.email} | Cel: ${clienteAtualData.celular || 'Não inf.'}`;
                }
    
                if (resEnderecos.success && resEnderecos.data && resEnderecos.data.length > 0) {
                    let endereco = resEnderecos.data.find(e => e.id === p.endereco_entrega_id);
                    if (!endereco) endereco = resEnderecos.data.find(e => e.principal === 1) || resEnderecos.data[0];
                    
                    enderecoAtualData = endereco;
    
                    $('det-endereco-completo').innerHTML = `
                        <span class="text-white">${endereco.rua}, ${endereco.numero}</span> ${endereco.complemento ? '- ' + endereco.complemento : ''}<br>
                        <span class="text-gray-400">${endereco.bairro} - ${endereco.cidade}/${endereco.estado}</span><br>
                        <span class="text-gray-500 font-mono text-xs mt-1 inline-block">CEP: ${endereco.cep}</span>
                    `;
    
                    // REGRA LOGÍSTICA: Cachoeiro de Itapemirim = MOTOBOY
                    const cidadeNorm = endereco.cidade.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
                    const metodoLabel = $('det-metodo-envio');
    
                    if (cidadeNorm === 'cachoeiro de itapemirim') {
                        metodoLabel.textContent = "🛵 MOTOBOY";
                        metodoLabel.className = "px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase bg-green-900/40 border border-green-500/50 text-green-400 shadow-[0_0_10px_rgba(74,222,128,0.2)]";
                    } else {
                        metodoLabel.textContent = "📦 CORREIOS";
                        metodoLabel.className = "px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase bg-blue-900/40 border border-blue-500/50 text-blue-400";
                    }
                } else {
                    $('det-endereco-completo').textContent = 'Endereço não localizado no cadastro do cliente.';
                }
            }
    
            // Exibir Modal
            const modal = $('modal-detalhes');
            const content = $('modal-content-detalhes');
            modal.classList.remove('hidden');
            setTimeout(() => { modal.classList.remove('opacity-0'); content.classList.remove('scale-95'); }, 10);
    
            // Carrega campos do status e rastreio para possível edição
            $('update-status-pedido').value = p.status_pedido;
            $('update-status-pagamento').value = p.status_pagamento;
            $('update-codigo-rastreio').value = p.codigo_rastreio || '';
            $('update-link-rastreio').value = p.link_acompanhamento || '';
            
            if (p.codigo_rastreio) {
                $('det-rastreio').innerHTML = `Rastreio: <span class="text-white font-mono">${p.codigo_rastreio}</span>`;
            } else {
                $('det-rastreio').innerHTML = `Rastreio: Não informado`;
            }
    
        } catch(e) { console.error(e); alert('Erro ao abrir pedido.'); }
    };
    
    window.fecharModalDetalhes = () => {
        $('modal-detalhes').classList.add('opacity-0');
        $('modal-content-detalhes').classList.add('scale-95');
        setTimeout(() => $('modal-detalhes').classList.add('hidden'), 300);
    };

    // --- NOVA LÓGICA: VERIFICAR PAGAMENTO NO ASAAS ---
    window.verificarPagamentoExterno = async () => {
        if (!pedidoAtualData || !pedidoAtualData.pagamento_id_externo) {
            return alert("ID de pagamento externo não encontrado neste pedido.");
        }

        const btn = $('btn-verificar-pgto');
        const iconOriginal = btn.innerHTML;
        btn.innerHTML = `<span class="material-icons animate-spin text-[16px]">autorenew</span> Consultando API...`;
        btn.disabled = true;

        try {
            // 1. Consulta o Gateway Externo (Worker Asaas)
            const extRes = await fetch(`${ASAAS_WORKER_URL}/payment/status/${pedidoAtualData.pagamento_id_externo}`, {
                headers: { 'X-Security-Key': ASAAS_SECRET_KEY }
            });
            
            const extData = await extRes.json();

            if (!extData.success) {
                alert("Erro retornado pelo Gateway de Pagamento: " + (extData.error || "Desconhecido"));
                return;
            }

            // 2. Analisa o Status Retornado
            if (extData.paid === true || extData.status === 'RECEIVED' || extData.status === 'CONFIRMED') {
                
                // 3. Atualiza na nossa Base de Dados
                const resLocal = await apiFetch(`/api/pedidos/${pedidoAtualData.id}/status-pagamento`, {
                    method: 'PATCH',
                    body: JSON.stringify({ 
                        status_pagamento: 'pago',
                        pagamento_status_detalhado: extData.status
                    })
                });

                if (resLocal.success) {
                    alert("✅ O cliente já efetuou o pagamento!\nStatus atualizado para PAGO com sucesso.");
                    abrirDetalhes(pedidoAtualData.id); // Recarrega para sumir botão e atualizar label
                    carregarPedidos(currentPage); // Atualiza fundo
                } else {
                    alert("Aviso: O pagamento foi confirmado no banco, mas houve falha ao salvar no nosso sistema.");
                }

            } else if (extData.status === 'OVERDUE') {
                alert("❌ Este Boleto/Pix está VENCIDO no banco. O cliente precisa gerar outro pedido.");
            } else {
                alert(`⏳ Status atual no banco: ${extData.status}\nO pagamento ainda não foi compensado.`);
            }

        } catch (error) {
            console.error("Erro ao verificar pagamento", error);
            alert("Falha na comunicação com o servidor bancário.");
        } finally {
            btn.innerHTML = iconOriginal;
            btn.disabled = false;
        }
    };

    // --- GERAÇÃO DO PDF DE ENVIO ---
    window.gerarPDFEnvio = () => {
        if (!pedidoAtualData || !clienteAtualData || !enderecoAtualData) {
            return alert("Aguarde o carregamento completo dos dados do cliente e endereço.");
        }
    
        const p = pedidoAtualData;
        const c = clienteAtualData;
        const e = enderecoAtualData;
        
        const cidadeNorm = e.cidade.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        const isMotoboy = (cidadeNorm === 'cachoeiro de itapemirim');
        const transportadora = isMotoboy ? 'MOTOBOY (ENTREGA LOCAL)' : 'CORREIOS / TRANSPORTADORA';
    
        const win = window.open('', '_blank');
        win.document.write(`
            <!DOCTYPE html>
            <html lang="pt-BR">
            <head>
                <title>Ordem de Envio #${p.id}</title>
                <style>
                    body { font-family: 'Arial', sans-serif; padding: 40px; color: #000; background: #fff; line-height: 1.5; }
                    .container { max-width: 800px; margin: 0 auto; border: 2px solid #000; padding: 30px; border-radius: 8px; }
                    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 20px; margin-bottom: 20px; }
                    .logo { font-size: 24px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase; }
                    .title { font-size: 18px; font-weight: bold; }
                    .badge { display: inline-block; padding: 5px 15px; background: #000; color: #fff; font-weight: bold; border-radius: 4px; font-size: 14px; margin-top: 5px;}
                    .box { border: 1px solid #ccc; padding: 15px; margin-bottom: 20px; border-radius: 4px; }
                    .box-title { font-size: 12px; font-weight: bold; text-transform: uppercase; color: #666; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px; }
                    .row { display: flex; gap: 20px; }
                    .col { flex: 1; }
                    table { border-collapse: collapse; margin-top: 10px; width: 100%; }
                    th, td { border: 1px solid #ccc; padding: 10px; text-align: left; font-size: 14px; }
                    th { background: #f9f9f9; }
                    .text-right { text-align: right; }
                    .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #666; border-top: 1px dotted #ccc; padding-top: 20px; }
                    @media print { body { padding: 0; } .container { border: none; } }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <div>
                            <div class="logo">BOUTIQUE DINIZ</div>
                            <div style="font-size: 12px; margin-top: 5px; color: #555;">CNPJ: 00.000.000/0001-00</div>
                        </div>
                        <div class="text-right">
                            <div class="title">ORDEM DE ENVIO #${p.id}</div>
                            <div style="font-size: 12px; margin-top: 5px;">Data da Emissão: ${new Date().toLocaleDateString('pt-BR')}</div>
                            <div class="badge">${transportadora}</div>
                        </div>
                    </div>
    
                    <div class="row">
                        <div class="col box">
                            <div class="box-title">Destinatário</div>
                            <strong>${c.nome_completo.toUpperCase()}</strong><br>
                            CPF: ${c.cpf || 'Não informado'}<br>
                            Tel: ${c.celular || 'Não informado'}<br>
                            E-mail: ${c.email}
                        </div>
                        <div class="col box">
                            <div class="box-title">Endereço de Entrega</div>
                            ${e.rua}, ${e.numero} ${e.complemento ? ' - ' + e.complemento : ''}<br>
                            Bairro: ${e.bairro}<br>
                            <strong>${e.cidade} - ${e.estado}</strong><br>
                            CEP: <strong>${e.cep}</strong>
                        </div>
                    </div>
    
                    <div class="box">
                        <div class="box-title">Itens do Pedido (Conferência de Separação)</div>
                        <table>
                            <thead>
                                <tr>
                                    <th>Produto</th>
                                    <th>Variante</th>
                                    <th style="width: 50px; text-align: center;">Qtd</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${(p.itens || []).map(i => `
                                    <tr>
                                        <td><strong>${i.produto_nome}</strong></td>
                                        <td>Cor: ${i.cor} | Tam: ${i.tamanho}</td>
                                        <td style="text-align: center; font-weight: bold; font-size: 16px;">${i.quantidade}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
    
                    <div class="footer">
                        Documento auxiliar de logística. Assinatura do recebedor: _________________________________________
                    </div>
                </div>
            </body>
            </html>
        `);
        
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 500);
    };

    // --- Modal Status Atualização ---
    window.abrirModalStatus = () => {
        if(!pedidoSelecionadoId) return;
        $('lbl-status-id').textContent = `#${pedidoSelecionadoId}`;
        const modal = $('modal-status');
        modal.classList.remove('hidden');
        setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-status').classList.remove('scale-95'); }, 10);
    };
    window.fecharModalStatus = () => {
        $('modal-status').classList.add('opacity-0');
        $('modal-content-status').classList.add('scale-95');
        setTimeout(() => $('modal-status').classList.add('hidden'), 300);
    };

    $('form-status').addEventListener('submit', async (e) => {
        e.preventDefault();
        const stPedido = $('update-status-pedido').value;
        const stPgto = $('update-status-pagamento').value;

        try {
            await apiFetch(`/api/pedidos/${pedidoSelecionadoId}/status-pedido`, { method: 'PATCH', body: JSON.stringify({ status_pedido: stPedido }) });
            await apiFetch(`/api/pedidos/${pedidoSelecionadoId}/status-pagamento`, { method: 'PATCH', body: JSON.stringify({ status_pagamento: stPgto }) });
            
            fecharModalStatus();
            abrirDetalhes(pedidoSelecionadoId); 
            carregarPedidos(currentPage); 
        } catch (error) { alert('Erro ao atualizar status.'); }
    });

    // --- Modal Rastreio ---
    window.abrirModalRastreio = () => {
        if(!pedidoSelecionadoId) return;
        $('lbl-rastreio-id').textContent = `#${pedidoSelecionadoId}`;
        const modal = $('modal-rastreio');
        modal.classList.remove('hidden');
        setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-rastreio').classList.remove('scale-95'); }, 10);
    };
    window.fecharModalRastreio = () => {
        $('modal-rastreio').classList.add('opacity-0');
        $('modal-content-rastreio').classList.add('scale-95');
        setTimeout(() => $('modal-rastreio').classList.add('hidden'), 300);
    };

    $('form-rastreio').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            codigo_rastreio: $('update-codigo-rastreio').value,
            link_acompanhamento: $('update-link-rastreio').value,
            data_prevista_entrega: $('update-data-entrega').value
        };
        try {
            await apiFetch(`/api/pedidos/${pedidoSelecionadoId}/rastreio`, { method: 'PATCH', body: JSON.stringify(payload) });
            fecharModalRastreio();
            abrirDetalhes(pedidoSelecionadoId);
        } catch(error) { alert('Erro ao atualizar rastreio.'); }
    });

    // --- Início ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            const hoje = new Date().toISOString().split('T')[0];
            const mesPassado = new Date(); mesPassado.setMonth(mesPassado.getMonth() - 1);
            $('filtro-data-inicio').value = mesPassado.toISOString().split('T')[0];
            $('filtro-data-fim').value = hoje;
            carregarPedidos(1);
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});