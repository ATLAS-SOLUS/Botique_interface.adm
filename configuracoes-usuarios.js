/**
 * GESTÃO DE EQUIPE E GRUPOS DE ACESSO (MODO GLOBAL INFALÍVEL)
 * Boutique Diniz
 */

// Memória Global
window.listaGrupos = [];
window.listaFiliais = [];
window.listaUsuarios = [];

// =========================================================
// FUNÇÕES AUXILIARES GLOBAIS
// =========================================================
window.apiFetch = async function(path, options = {}) {
    const headers = await window.authManager.getAuthHeaders();
    headers['Content-Type'] = 'application/json';
    const res = await fetch(`${window.authManager.apiUrl}${path}`, { ...options, headers });
    if (!res.ok) {
        try { return await res.json(); } catch(e) { throw new Error(`HTTP ${res.status}`); }
    }
    return res.json();
};

window.mostrarToast = function(msg, tipo = 'sucesso') {
    const t = document.getElementById('toast');
    if(!t) return;
    document.getElementById('toast-msg').textContent = msg;
    document.getElementById('toast-icon').textContent = tipo === 'erro' ? 'error' : 'check_circle';
    document.getElementById('toast-icon').className = `material-icons ${tipo === 'erro' ? 'text-red-500' : 'text-green-500'}`;
    t.classList.remove('translate-y-20', 'opacity-0');
    setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 3500);
};

// =========================================================
// MÓDULO: GESTÃO DE USUÁRIOS
// =========================================================
window.carregarFiliais = async function() {
    try {
        const d = await window.apiFetch('/api/filiais');
        if (d.success) {
            window.listaFiliais = Array.isArray(d.data) ? d.data : (d.data.itens || []);
            const sel = document.getElementById('select-filial-id');
            if(sel) {
                sel.innerHTML = '<option value="">Matriz / Sem Filial (Acesso Global)</option>';
                window.listaFiliais.forEach(f => { sel.innerHTML += `<option value="${f.id}">${f.nome}</option>`; });
            }
        }
    } catch (e) { console.error("Erro filiais:", e); }
};

window.carregarUsuarios = async function() {
    const tabela = document.getElementById('tabela-usuarios');
    if(!tabela) return;
    tabela.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-gray-500 animate-pulse text-[10px] tracking-widest uppercase">Buscando Equipe...</td></tr>';
    
    try {
        const d = await window.apiFetch('/api/usuarios');
        if (d.success) {
            window.listaUsuarios = Array.isArray(d.data) ? d.data : (d.data.itens || []);
            
            if(window.listaUsuarios.length === 0) {
                tabela.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-gray-500 text-xs">Nenhum usuário cadastrado.</td></tr>';
                return;
            }

            tabela.innerHTML = '';
            window.listaUsuarios.forEach(u => {
                const gNome = window.listaGrupos.find(x => x.id == u.grupo_acesso_id)?.nome || `Grupo ${u.grupo_acesso_id || 'Indefinido'}`;
                const fNome = window.listaFiliais.find(x => x.id == u.filial_id)?.nome || 'Matriz (Geral)';
                const statusClass = u.ativo ? 'border-green-900 text-green-500 bg-green-950/20' : 'border-red-900 text-red-500 bg-red-950/20';
                
                const tr = document.createElement('tr');
                tr.className = "table-row-hover transition-colors";
                tr.innerHTML = `
                    <td class="p-4 pl-6 flex items-center gap-3">
                        <div class="w-9 h-9 rounded-full bg-brand-dark border border-gray-700 flex items-center justify-center text-[11px] text-gray-400 font-bold">${u.nome_completo.charAt(0).toUpperCase()}</div>
                        <div>
                            <p class="text-white font-medium text-sm">${u.nome_completo}</p>
                            <p class="text-[9px] text-brand-gold tracking-wider uppercase mt-0.5">@${u.login}</p>
                        </div>
                    </td>
                    <td class="p-4 text-[10px] text-gray-300 font-medium uppercase tracking-widest">${gNome}</td>
                    <td class="p-4 text-xs text-gray-400">${fNome}</td>
                    <td class="p-4"><span class="px-2 py-0.5 rounded-full text-[9px] uppercase border ${statusClass}">${u.ativo ? 'Ativo' : 'Inativo'}</span></td>
                    <td class="p-4 text-right pr-6">
                        <button onclick="window.abrirEdicaoUsuario(${u.id})" class="text-gray-500 hover:text-white transition-colors bg-gray-900 p-2 rounded hover:bg-gray-700" title="Editar Usuário">
                            <span class="material-icons text-sm">edit</span>
                        </button>
                    </td>
                `;
                tabela.appendChild(tr);
            });
        }
    } catch (e) { 
        tabela.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-red-500 text-xs">Erro de comunicação com servidor.</td></tr>';
    }
};

window.abrirNovoUsuario = function() {
    document.getElementById('form-usuario').reset();
    document.getElementById('usuario-id').value = "";
    document.getElementById('modal-usuario-titulo').textContent = "Novo Usuário";
    document.getElementById('usuario-senha').required = true;
    document.getElementById('aviso-senha').classList.add('hidden');
    
    document.getElementById('modal-usuario').classList.remove('hidden');
    document.getElementById('modal-usuario').classList.add('flex');
    setTimeout(() => {
        document.getElementById('modal-usuario').classList.remove('opacity-0');
        document.getElementById('modal-content-usuario').classList.remove('scale-95');
    }, 10);
};

window.abrirEdicaoUsuario = function(id) {
    const u = window.listaUsuarios.find(x => x.id == id);
    if (!u) return;

    document.getElementById('modal-usuario-titulo').textContent = "Editar Usuário";
    document.getElementById('usuario-id').value = u.id;
    document.getElementById('usuario-nome').value = u.nome_completo;
    document.getElementById('usuario-login').value = u.login;
    document.getElementById('usuario-ativo').value = u.ativo ? "true" : "false";
    document.getElementById('select-grupo-id').value = u.grupo_acesso_id || "";
    document.getElementById('select-filial-id').value = u.filial_id || "";
    
    document.getElementById('usuario-senha').value = "";
    document.getElementById('usuario-senha').required = false;
    document.getElementById('aviso-senha').classList.remove('hidden');

    document.getElementById('modal-usuario').classList.remove('hidden');
    document.getElementById('modal-usuario').classList.add('flex');
    setTimeout(() => {
        document.getElementById('modal-usuario').classList.remove('opacity-0');
        document.getElementById('modal-content-usuario').classList.remove('scale-95');
    }, 10);
};

window.fecharModalUsuario = function() {
    document.getElementById('modal-usuario').classList.add('opacity-0');
    document.getElementById('modal-content-usuario').classList.add('scale-95');
    setTimeout(() => { 
        document.getElementById('modal-usuario').classList.add('hidden'); 
        document.getElementById('modal-usuario').classList.remove('flex'); 
    }, 300);
};

window.salvarUsuario = async function() {
    const id = document.getElementById('usuario-id').value;
    const senha = document.getElementById('usuario-senha').value;
    
    const payload = {
        nome_completo: document.getElementById('usuario-nome').value,
        login: document.getElementById('usuario-login').value,
        grupo_acesso_id: parseInt(document.getElementById('select-grupo-id').value),
        filial_id: document.getElementById('select-filial-id').value ? parseInt(document.getElementById('select-filial-id').value) : null,
        ativo: document.getElementById('usuario-ativo').value === "true"
    };

    if (senha && senha.trim() !== "") {
        payload.senha = senha.trim();
    }

    try {
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/usuarios/${id}` : `/api/usuarios`;
        const d = await window.apiFetch(url, { method: method, body: JSON.stringify(payload) });

        if (d.success) {
            window.mostrarToast(id ? "Usuário atualizado com sucesso!" : "Usuário criado!");
            window.fecharModalUsuario();
            window.carregarUsuarios();
        } else {
            window.mostrarToast(d.message || "Erro ao salvar usuário.", 'erro');
        }
    } catch (e) {
        window.mostrarToast("Falha de rede ao salvar usuário.", 'erro');
    }
};

// =========================================================
// MÓDULO: GESTÃO DE GRUPOS E PERMISSÕES
// =========================================================
window.extrairDadosGrupo = function(descricaoBruta) {
    let descReal = descricaoBruta || "";
    let paginasArr = [];

    if (descReal.includes('[PAGES:')) {
        const parts = descReal.split('[PAGES:');
        descReal = parts[0].trim();
        const paginasStr = parts[1].replace(']', '').trim();
        if(paginasStr) paginasArr = paginasStr.split(',');
    }
    return { descricaoAparente: descReal, paginasHabilitadas: paginasArr };
};

window.carregarGrupos = async function() {
    try {
        const d = await window.apiFetch('/api/grupos');
        if (d.success) {
            window.listaGrupos = Array.isArray(d.data) ? d.data : (d.data.itens || []);
            
            // Popula os Selects nos forms
            const selGrupo = document.getElementById('select-grupo-id');
            if(selGrupo) {
                selGrupo.innerHTML = '<option value="" disabled selected>Escolha o Perfil de Acesso...</option>';
                window.listaGrupos.forEach(g => { selGrupo.innerHTML += `<option value="${g.id}">${g.nome}</option>`; });
            }

            // Popula a Tabela do Modal
            const tabelaGrupos = document.getElementById('tabela-grupos-detalhe');
            if(!tabelaGrupos) return;

            if(window.listaGrupos.length === 0) {
                tabelaGrupos.innerHTML = '<tr><td colspan="4" class="p-6 text-center text-gray-500 text-xs">Nenhum grupo configurado.</td></tr>';
            } else {
                tabelaGrupos.innerHTML = '';
                window.listaGrupos.forEach(g => {
                    const analise = window.extrairDadosGrupo(g.descricao);
                    const qtdTelas = analise.paginasHabilitadas.length;
                    
                    tabelaGrupos.innerHTML += `
                        <tr class="hover:bg-gray-900/30 transition-colors border-b border-gray-800/30">
                            <td class="p-4 pl-6 font-mono text-xs text-gray-500">#${g.id}</td>
                            <td class="p-4 font-medium text-white">${g.nome}</td>
                            <td class="p-4 text-xs text-gray-400">
                                ${analise.descricaoAparente || 'Sem descrição.'} 
                                <span class="block mt-1 text-[9px] text-brand-gold uppercase tracking-widest">${qtdTelas > 0 ? `${qtdTelas} Telas Liberadas` : 'Acesso Global Restrito'}</span>
                            </td>
                            <td class="p-4 text-right pr-6 flex justify-end gap-2">
                                <button onclick="window.editarFormGrupo(${g.id})" class="text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 p-2 rounded transition-colors" title="Configurar Permissões">
                                    <span class="material-icons text-[16px]">tune</span>
                                </button>
                                <button onclick="window.removerGrupo(${g.id})" class="text-gray-500 hover:text-red-500 bg-gray-900 hover:bg-red-950 p-2 rounded transition-colors" title="Excluir Grupo">
                                    <span class="material-icons text-[16px]">delete</span>
                                </button>
                            </td>
                        </tr>
                    `;
                });
            }
        }
    } catch (e) { console.error("Erro buscar grupos", e); }
};

window.abrirModalGrupos = function() {
    window.carregarGrupos();
    document.getElementById('modal-lista-grupos').classList.remove('hidden');
    document.getElementById('modal-lista-grupos').classList.add('flex');
    setTimeout(() => {
        document.getElementById('modal-lista-grupos').classList.remove('opacity-0');
        document.getElementById('modal-content-lista-grupos').classList.remove('scale-95');
    }, 10);
};

window.fecharModalGrupos = function() {
    document.getElementById('modal-lista-grupos').classList.add('opacity-0');
    document.getElementById('modal-content-lista-grupos').classList.add('scale-95');
    setTimeout(() => { 
        document.getElementById('modal-lista-grupos').classList.add('hidden'); 
        document.getElementById('modal-lista-grupos').classList.remove('flex'); 
    }, 300);
};

window.abrirFormGrupo = function() {
    document.getElementById('form-grupo').reset();
    document.getElementById('grupo-id').value = "";
    document.getElementById('modal-grupo-titulo').textContent = "Criar Novo Grupo de Acesso";
    document.querySelectorAll('.chk-pagina').forEach(c => c.checked = false);
    
    document.getElementById('modal-form-grupo').classList.remove('hidden');
    document.getElementById('modal-form-grupo').classList.add('flex');
    setTimeout(() => {
        document.getElementById('modal-form-grupo').classList.remove('opacity-0');
        document.getElementById('modal-content-form-grupo').classList.remove('scale-95');
    }, 10);
};

window.editarFormGrupo = function(id) {
    const g = window.listaGrupos.find(x => x.id == id);
    if (!g) return;

    const analise = window.extrairDadosGrupo(g.descricao);

    document.getElementById('grupo-id').value = g.id;
    document.getElementById('grupo-nome').value = g.nome;
    document.getElementById('grupo-descricao').value = analise.descricaoAparente;
    document.getElementById('modal-grupo-titulo').textContent = "Editar Regras do Grupo";

    document.querySelectorAll('.chk-pagina').forEach(chk => {
        chk.checked = analise.paginasHabilitadas.includes(chk.value);
    });

    document.getElementById('modal-form-grupo').classList.remove('hidden');
    document.getElementById('modal-form-grupo').classList.add('flex');
    setTimeout(() => {
        document.getElementById('modal-form-grupo').classList.remove('opacity-0');
        document.getElementById('modal-content-form-grupo').classList.remove('scale-95');
    }, 10);
};

window.fecharFormGrupo = function() {
    document.getElementById('modal-form-grupo').classList.add('opacity-0');
    document.getElementById('modal-content-form-grupo').classList.add('scale-95');
    setTimeout(() => { 
        document.getElementById('modal-form-grupo').classList.add('hidden'); 
        document.getElementById('modal-form-grupo').classList.remove('flex'); 
    }, 300);
};

window.salvarGrupo = async function() {
    const btn = document.getElementById('btn-salvar-grupo');
    const icon = document.getElementById('icon-salvar-grupo');
    if(btn) btn.disabled = true; 
    if(icon) { icon.classList.add('animate-spin'); icon.textContent = 'autorenew'; }

    const id = document.getElementById('grupo-id').value;
    const nome = document.getElementById('grupo-nome').value.trim();
    const descricaoUser = document.getElementById('grupo-descricao').value.trim();
    
    const marcados = document.querySelectorAll('.chk-pagina:checked');
    const paginasSelecionadas = marcados ? Array.from(marcados).map(c => c.value) : [];
    
    const descricaoPayload = paginasSelecionadas.length > 0 
        ? `${descricaoUser} [PAGES:${paginasSelecionadas.join(',')}]`
        : descricaoUser;

    const payload = { nome: nome, descricao: descricaoPayload };

    try {
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/grupos/${id}` : `/api/grupos`;
        
        const d = await window.apiFetch(url, { method: method, body: JSON.stringify(payload) });

        if (d.success) {
            window.mostrarToast(id ? "Permissões de grupo atualizadas!" : "Novo Grupo criado com sucesso!");
            window.fecharFormGrupo();
            await window.carregarGrupos(); 
            await window.carregarUsuarios(); 
        } else {
            window.mostrarToast(d.message || "Erro ao salvar as configurações.", 'erro');
        }
    } catch (error) {
        window.mostrarToast("Erro de rede ao salvar grupo.", 'erro');
    } finally {
        if(btn) btn.disabled = false; 
        if(icon) { icon.classList.remove('animate-spin'); icon.textContent = 'save'; }
    }
};

window.removerGrupo = async function(id) {
    if(!confirm("Atenção: Tem certeza que deseja apagar este grupo? Funcionários alocados nele poderão perder acesso.")) return;

    try {
        const d = await window.apiFetch(`/api/grupos/${id}`, { method: 'DELETE' });
        if (d.success) {
            window.mostrarToast("Grupo eliminado permanentemente.");
            await window.carregarGrupos();
        } else {
            window.mostrarToast(d.message || "Falha. Verifique se existem utilizadores neste grupo.", 'erro');
        }
    } catch(e) {
        window.mostrarToast("Erro ao eliminar grupo.", 'erro');
    }
};

// =========================================================
// INICIALIZAÇÃO
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
    async function iniciar() {
        if (!window.authManager) return setTimeout(iniciar, 100);
        
        const usuarioStr = sessionStorage.getItem('usuario');
        if (usuarioStr) {
            const u = JSON.parse(usuarioStr);
            const topName = document.getElementById('topbar-user-name');
            const topInit = document.getElementById('topbar-user-initial');
            const topRole = document.getElementById('topbar-user-role');
            
            if(topName) topName.textContent = u.nome_completo.split(' ')[0];
            if(topInit) topInit.textContent = u.nome_completo.charAt(0).toUpperCase();
            if(topRole) topRole.textContent = u.grupo_acesso_id === 1 ? "Admin" : "Equipe";
        }

        await window.carregarGrupos();
        await window.carregarFiliais();
        await window.carregarUsuarios();
    }
    iniciar();
});