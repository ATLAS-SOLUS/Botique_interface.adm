/**
 * GESTÃO DE FILIAIS E LOJAS — Boutique Diniz
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let currentPage = 1;

    // --- Helpers Seguros ---
    async function apiFetch(path, options = {}) {
        const headers = await window.authManager.getAuthHeaders();
        if (options.body && typeof options.body === 'string') {
            headers['Content-Type'] = 'application/json';
        }
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { ...options, headers });
        return res.json();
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

    // --- Listagem Principal ---
    async function carregarFiliais(page = 1) {
        currentPage = page;
        const tbody = $('tabela-filiais');
        tbody.innerHTML = `<tr><td colspan="5" class="p-8 text-center text-brand-gold text-xs animate-pulse tracking-widest uppercase">Buscando filiais...</td></tr>`;

        const params = new URLSearchParams({ page: currentPage, page_size: 20 });
        const busca = $('filtro-busca').value;
        const tipo = $('filtro-tipo').value;
        const ativo = $('filtro-status').value;

        if (busca) params.append('q', busca);
        if (tipo) params.append('tipo', tipo);
        if (ativo !== "") params.append('ativo', ativo);

        try {
            const data = await apiFetch(`/api/filiais?${params.toString()}`);
            if (data.success) {
                renderizarTabela(data.data);
                atualizarPaginacao(data.meta);
            } else {
                tbody.innerHTML = `<tr><td colspan="5" class="p-5 text-center text-sm text-red-400">Erro: ${data.message}</td></tr>`;
            }
        } catch (error) {
            tbody.innerHTML = `<tr><td colspan="5" class="p-5 text-center text-sm text-red-400">Falha na conexão com o servidor.</td></tr>`;
        }
    }

    function renderizarTabela(filiais) {
        const tbody = $('tabela-filiais');
        if (!filiais || !filiais.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Nenhuma filial encontrada.</td></tr>`;
            return;
        }

        const tipoConfig = {
            'loja': { lbl: 'Loja Física', cls: 'badge-loja', icon: 'storefront' },
            'cd': { lbl: 'Centro Dist.', cls: 'badge-cd', icon: 'warehouse' },
            'online': { lbl: 'Loja Online', cls: 'badge-online', icon: 'language' }
        };

        tbody.innerHTML = filiais.map(f => {
            const conf = tipoConfig[f.tipo] || { lbl: f.tipo, cls: 'badge-loja', icon: 'domain' };
            const statusBadge = f.ativo === 1 
                ? '<span class="bg-green-900/30 text-green-400 border border-green-500/20 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">Ativa</span>'
                : '<span class="bg-red-900/30 text-red-400 border border-red-500/20 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">Inativa</span>';

            const local = (f.cidade && f.estado) ? `${f.cidade} - ${f.estado}` : 'Sem endereço';

            return `
            <tr class="table-row-hover transition-colors">
                <td class="px-5 py-4">
                    <p class="font-medium text-white">${f.nome}</p>
                    <p class="text-[10px] text-gray-500 font-mono mt-0.5">ID: #${f.id}</p>
                </td>
                <td class="px-5 py-4">
                    <span class="${conf.cls} flex items-center gap-1 w-fit text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                        <span class="material-icons text-[12px]">${conf.icon}</span> ${conf.lbl}
                    </span>
                </td>
                <td class="px-5 py-4 text-gray-300 text-sm">${local}</td>
                <td class="px-5 py-4">${statusBadge}</td>
                <td class="px-5 py-4 text-center">
                    <div class="flex items-center justify-center gap-2">
                        <button onclick="editarFilial(${f.id})" class="text-gray-400 hover:text-white transition-colors p-1.5 rounded-full hover:bg-gray-800" title="Editar">
                            <span class="material-icons text-[18px]">edit</span>
                        </button>
                        <button onclick="excluirFilial(${f.id})" class="text-gray-400 hover:text-red-500 transition-colors p-1.5 rounded-full hover:bg-red-900/30" title="Excluir">
                            <span class="material-icons text-[18px]">delete</span>
                        </button>
                    </div>
                </td>
            </tr>`;
        }).join('');
    }

    function atualizarPaginacao(meta) {
        if (!meta) return;
        $('info-paginacao').textContent = `Total: ${meta.total} filiais — Página ${meta.page}`;
        
        let btns = '';
        if (meta.page > 1) btns += `<button onclick="carregarPagina(${meta.page - 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Anterior</button>`;
        if (meta.has_next) btns += `<button onclick="carregarPagina(${meta.page + 1})" class="px-3 py-1 bg-gray-900 border border-gray-700 rounded text-gray-400 hover:text-white transition-colors">Próxima</button>`;
        $('controles-paginacao').innerHTML = btns;
    }

    window.carregarPagina = (p) => carregarFiliais(p);

    $('form-filtros').addEventListener('submit', (e) => { e.preventDefault(); carregarFiliais(1); });
    $('btn-atualizar').addEventListener('click', () => {
        const icon = $('icon-atualizar');
        icon.classList.add('animate-spin');
        carregarFiliais(currentPage).finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
    });

    // --- Interações do Modal ---
    $('fil-abre-sabado').addEventListener('change', (e) => {
        if(e.target.checked) $('box-horario-sabado').classList.remove('hidden');
        else $('box-horario-sabado').classList.add('hidden');
    });

    window.abrirModalFilial = () => {
        $('form-filial').reset();
        $('filial-id').value = '';
        $('modal-titulo').innerHTML = '<span class="material-icons text-brand-gold">add_business</span> Nova Filial';
        $('box-horario-sabado').classList.add('hidden');
        
        const modal = $('modal-filial');
        modal.classList.remove('hidden');
        setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-filial').classList.remove('scale-95'); }, 10);
    };

    window.fecharModalFilial = () => {
        $('modal-filial').classList.add('opacity-0');
        $('modal-content-filial').classList.add('scale-95');
        setTimeout(() => $('modal-filial').classList.add('hidden'), 300);
    };

    window.editarFilial = async (id) => {
        try {
            const data = await apiFetch(`/api/filiais/${id}`);
            if(!data.success) return mostrarToast("Erro ao buscar detalhes da filial", "erro");
            
            const f = data.data;
            $('filial-id').value = f.id;
            $('modal-titulo').innerHTML = '<span class="material-icons text-gray-400">edit</span> Editar Filial';
            
            $('fil-nome').value = f.nome || '';
            $('fil-tipo').value = f.tipo || 'loja';
            $('fil-cep').value = f.cep || '';
            $('fil-endereco').value = f.endereco || '';
            $('fil-cidade').value = f.cidade || '';
            $('fil-estado').value = f.estado || '';
            $('fil-contato').value = f.numero_contato || '';
            $('fil-horario-semana').value = f.horario_seg_sex || '';
            $('fil-ativo').checked = f.ativo === 1;

            if (f.abre_sabado === 1) {
                $('fil-abre-sabado').checked = true;
                $('box-horario-sabado').classList.remove('hidden');
                $('fil-horario-sabado').value = f.horario_sabado || '';
            } else {
                $('fil-abre-sabado').checked = false;
                $('box-horario-sabado').classList.add('hidden');
                $('fil-horario-sabado').value = '';
            }

            const modal = $('modal-filial');
            modal.classList.remove('hidden');
            setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-filial').classList.remove('scale-95'); }, 10);

        } catch (e) { mostrarToast("Erro de rede.", "erro"); }
    };

    window.excluirFilial = async (id) => {
        if(!confirm("Atenção! Tem certeza que deseja remover esta filial permanentemente? Operação permitida apenas se a loja não tiver pedidos ou caixa associado.")) return;
        
        try {
            const res = await apiFetch(`/api/filiais/${id}`, { method: 'DELETE' });
            if (res.success) {
                mostrarToast("Filial removida com sucesso!");
                carregarFiliais(currentPage);
            } else {
                mostrarToast(res.message || "Erro ao remover.", "erro");
            }
        } catch(e) { mostrarToast("Erro de rede.", "erro"); }
    };

    // --- Submissão do Formulário ---
    $('form-filial').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btn = $('btn-salvar-filial');
        const iconOriginal = $('icon-salvar-filial').textContent;
        btn.disabled = true; $('icon-salvar-filial').textContent = 'autorenew'; $('icon-salvar-filial').classList.add('animate-spin');

        const id = $('filial-id').value;
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/filiais/${id}` : `/api/filiais`;

        const payload = {
            nome: $('fil-nome').value.trim(),
            tipo: $('fil-tipo').value,
            ativo: $('fil-ativo').checked ? 1 : 0,
            cep: $('fil-cep').value.trim() || undefined,
            endereco: $('fil-endereco').value.trim() || undefined,
            cidade: $('fil-cidade').value.trim() || undefined,
            estado: $('fil-estado').value.trim().toUpperCase() || undefined,
            numero_contato: $('fil-contato').value.trim() || undefined,
            horario_seg_sex: $('fil-horario-semana').value.trim() || undefined,
            abre_sabado: $('fil-abre-sabado').checked ? 1 : 0,
            horario_sabado: $('fil-abre-sabado').checked ? ($('fil-horario-sabado').value.trim() || undefined) : undefined
        };

        try {
            const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
            if (res.success) {
                mostrarToast(id ? "Filial atualizada!" : "Filial criada com sucesso!");
                fecharModalFilial();
                carregarFiliais(currentPage);
            } else {
                mostrarToast(res.message || "Erro ao salvar.", 'erro');
            }
        } catch (error) { mostrarToast('Falha na comunicação com o servidor.', 'erro'); }
        finally { btn.disabled = false; $('icon-salvar-filial').textContent = iconOriginal; $('icon-salvar-filial').classList.remove('animate-spin'); }
    });

    // --- Busca de CEP Automática (ViaCEP) ---
    $('btn-buscar-cep').addEventListener('click', async () => {
        let cep = $('fil-cep').value.replace(/\D/g, '');
        if (cep.length !== 8) return mostrarToast("CEP Inválido", "erro");

        const icon = $('icon-cep');
        icon.textContent = 'autorenew'; icon.classList.add('animate-spin');

        try {
            const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
            const dados = await res.json();
            
            if (!dados.erro) {
                $('fil-endereco').value = dados.logradouro + (dados.bairro ? `, ${dados.bairro}` : '');
                $('fil-cidade').value = dados.localidade;
                $('fil-estado').value = dados.uf;
                $('fil-endereco').focus();
            } else { mostrarToast("CEP não encontrado", "erro"); }
        } catch (e) { mostrarToast("Erro ao buscar CEP", "erro"); } 
        finally { icon.textContent = 'search'; icon.classList.remove('animate-spin'); }
    });

    // Máscara CEP
    $('fil-cep').addEventListener('input', function (e) {
        let v = e.target.value.replace(/\D/g, '');
        v = v.replace(/^(\d{5})(\d)/, "$1-$2");
        e.target.value = v;
    });

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            carregarFiliais(1);
        } else { console.error('Falha ao carregar Autenticação.'); }
    })();

});