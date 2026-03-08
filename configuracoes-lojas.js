/**
 * GESTÃO DE FILIAIS (MODELO SIMPLIFICADO)
 * Baseado estritamente nos dados que a API retorna: ID, Nome, Tipo, Ativo.
 */

document.addEventListener("DOMContentLoaded", () => {

    const $ = id => document.getElementById(id);
    let listaFiliaisGlobal = [];

    const setTxt = (id, txt) => { const el = $(id); if(el) el.textContent = txt; };
    const setHtml = (id, html) => { const el = $(id); if(el) el.innerHTML = html; };
    const getVal = (id) => { const el = $(id); return el ? el.value : ''; };
    const setVal = (id, val) => { const el = $(id); if(el) el.value = val; };

    function mostrarToast(msg, tipo = 'sucesso') {
        const t = $('toast');
        if(!t) return;
        setTxt('toast-msg', msg);
        setTxt('toast-icon', tipo === 'erro' ? 'error' : 'check_circle');
        $('toast-icon').className = `material-icons ${tipo === 'erro' ? 'text-red-500' : 'text-green-500'}`;
        t.classList.remove('translate-y-20', 'opacity-0');
        setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 4500);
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
                    errorMsg = errData.errors.map(e => e.issue || e.message).join(" | ");
                } else if (errData.message) {
                    errorMsg = errData.message;
                }
            } catch(e) { } 
            throw new Error(errorMsg);
        }
        return res.json();
    }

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

    // =========================================================
    // LISTAGEM DE FILIAIS (GET)
    // =========================================================
    window.carregarFiliais = async function() {
        setHtml('tabela-filiais', '<tr><td colspan="4" class="p-8 text-center text-brand-gold animate-pulse tracking-widest text-[10px] uppercase">Conectando ao banco de dados...</td></tr>');
        
        try {
            const data = await apiFetch(`/api/filiais`);
            
            if (data.success && data.data) {
                listaFiliaisGlobal = Array.isArray(data.data) ? data.data : (data.data.itens || []);
                
                if (listaFiliaisGlobal.length === 0) {
                    setHtml('tabela-filiais', '<tr><td colspan="4" class="p-8 text-center text-gray-500 text-xs">Nenhuma filial cadastrada.</td></tr>');
                    return;
                }

                setHtml('tabela-filiais', '');
                const tabelaEl = $('tabela-filiais');

                listaFiliaisGlobal.forEach(f => {
                    const isAtiva = (f.ativo === 1 || f.ativo === true);
                    const statusBadge = isAtiva
                        ? `<span class="px-2 py-0.5 rounded-full text-[9px] uppercase border border-green-900 text-green-500 bg-green-950/20">Ativa</span>` 
                        : `<span class="px-2 py-0.5 rounded-full text-[9px] uppercase border border-red-900 text-red-500 bg-red-950/20">Inativa</span>`;

                    let tipoVisual = f.tipo || 'loja';
                    let iconeTipo = 'storefront';
                    if(tipoVisual === 'site') iconeTipo = 'language';
                    if(tipoVisual === 'estoque' || tipoVisual === 'cd') iconeTipo = 'inventory_2';
                    if(tipoVisual === 'adm') iconeTipo = 'business';

                    const tr = document.createElement('tr');
                    tr.className = "table-row-hover transition-colors group";
                    tr.innerHTML = `
                        <td class="p-4 align-middle">
                            <p class="font-mono text-white text-sm">#${f.id}</p>
                            <p class="text-[11px] text-brand-gold mt-1 font-medium uppercase tracking-wider">${f.nome}</p>
                        </td>
                        <td class="p-4 align-middle text-[10px] text-gray-400 uppercase tracking-widest">
                            <span class="flex items-center gap-1"><span class="material-icons text-[12px]">${iconeTipo}</span> ${tipoVisual}</span>
                        </td>
                        <td class="p-4 align-middle text-center">${statusBadge}</td>
                        <td class="p-4 align-middle text-right pr-6">
                            <button onclick="window.abrirModalEdicao(${f.id})" class="text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 p-2 rounded transition-colors mr-2" title="Editar Filial">
                                <span class="material-icons text-[16px]">edit</span>
                            </button>
                            <button onclick="window.abrirModalDelete(${f.id})" class="text-gray-500 hover:text-red-500 bg-gray-900 hover:bg-red-950 p-2 rounded transition-colors" title="Remover Filial">
                                <span class="material-icons text-[16px]">delete</span>
                            </button>
                        </td>
                    `;
                    tabelaEl.appendChild(tr);
                });
            } else {
                setHtml('tabela-filiais', `<tr><td colspan="4" class="p-8 text-center text-red-500 text-xs">Erro na API: ${data.message}</td></tr>`);
            }
        } catch (error) {
            setHtml('tabela-filiais', `<tr><td colspan="4" class="p-8 text-center text-red-500 text-xs">Falha de rede ao buscar filiais.</td></tr>`);
        }
    };

    // =========================================================
    // CRIAR / EDITAR FILIAL (POST / PUT)
    // =========================================================
    window.abrirModalFilial = function() {
        if($('form-filial')) $('form-filial').reset();
        setVal('filial-id', '');
        
        const chkAtivo = $('filial-ativo');
        if(chkAtivo) chkAtivo.value = "1";
        
        setVal('filial-tipo', 'loja');

        setTxt('modal-titulo', 'Nova Filial');
        window.openModal('modal-filial', 'modal-content-filial');
    };

    window.abrirModalEdicao = function(id) {
        // Agora usamos apenas a lista global (já tem tudo o que precisamos: id, nome, tipo, ativo)
        const filial = listaFiliaisGlobal.find(f => f.id == id);
        if(!filial) return;

        setTxt('modal-titulo', 'Editar Filial');
        setVal('filial-id', filial.id);
        setVal('filial-nome', filial.nome || "");
        setVal('filial-tipo', filial.tipo || "loja");
        
        const chkAtivo = $('filial-ativo');
        if(chkAtivo) chkAtivo.value = (filial.ativo === 1 || filial.ativo === true) ? "1" : "0";

        window.openModal('modal-filial', 'modal-content-filial');
    };

    window.fecharModalFilial = function() {
        window.closeModal('modal-filial', 'modal-content-filial', 'form-filial');
    };

    window.salvarFilial = async function() {
        const id = getVal('filial-id');
        const nome = getVal('filial-nome').trim();
        const tipo = getVal('filial-tipo');
        
        if (!nome) return mostrarToast("O Nome da Filial é obrigatório.", "erro");

        // Payload limpo e enxuto
        const payload = { 
            nome: nome,
            tipo: tipo,
            ativo: parseInt(getVal('filial-ativo')) === 1 ? 1 : 0
        };

        const btnSalvar = $('btn-salvar-filial');
        const iconSalvar = $('icon-salvar-filial');
        if(btnSalvar) btnSalvar.disabled = true;
        if(iconSalvar) { iconSalvar.textContent = 'autorenew'; iconSalvar.classList.add('animate-spin'); }

        try {
            const method = id ? 'PUT' : 'POST';
            const url = id ? `/api/filiais/${id}` : `/api/filiais`;

            const data = await apiFetch(url, { method: method, body: JSON.stringify(payload) });

            if (data.success) {
                mostrarToast(id ? "Filial atualizada!" : "Nova filial criada!");
                window.fecharModalFilial();
                window.carregarFiliais();
            } else {
                mostrarToast(data.message || "Erro ao salvar filial.", "erro");
            }
        } catch (error) {
            mostrarToast(`Recusado pela API: ${error.message}`, "erro");
        } finally {
            if(btnSalvar) btnSalvar.disabled = false;
            if(iconSalvar) { iconSalvar.textContent = 'save'; iconSalvar.classList.remove('animate-spin'); }
        }
    };

    // =========================================================
    // EXCLUIR FILIAL (DELETE)
    // =========================================================
    window.abrirModalDelete = function(id) {
        setVal('delete-id', id);
        window.openModal('modal-delete', 'modal-content-delete');
    };

    window.fecharModalDelete = function() {
        window.closeModal('modal-delete', 'modal-content-delete');
    };

    window.confirmarDelete = async function() {
        const id = getVal('delete-id');
        if (!id) return;

        const btn = $('btn-confirmar-delete');
        const icon = $('icon-exec-delete');
        if(btn) btn.disabled = true;
        if(icon) { icon.textContent = 'autorenew'; icon.classList.add('animate-spin'); }

        try {
            const data = await apiFetch(`/api/filiais/${id}`, { method: 'DELETE' });

            if (data.success) {
                mostrarToast("Filial removida permanentemente.");
                window.fecharModalDelete();
                window.carregarFiliais();
            } else {
                mostrarToast(data.message || "Não foi possível remover a filial.", "erro");
            }
        } catch (error) {
            mostrarToast(`Falha ao excluir: ${error.message}`, "erro");
        } finally {
            if(btn) btn.disabled = false;
            if(icon) { icon.textContent = 'delete'; icon.classList.remove('animate-spin'); }
        }
    };

    async function iniciar(tentativas = 0) {
        if (!window.authManager) {
            if (tentativas > 20) {
                setHtml('tabela-filiais', '<tr><td colspan="4" class="p-8 text-center text-red-500 font-bold uppercase tracking-widest text-[10px]">Falha de Segurança.</td></tr>');
                return;
            }
            return setTimeout(() => iniciar(tentativas + 1), 100);
        }
        window.carregarFiliais();
    }
    
    iniciar();
});