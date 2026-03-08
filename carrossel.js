/**
 * GERENCIAMENTO DE CARROSSEL — Boutique Diniz
 * Consome a API v3 Documentada
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    const listaCarrossel = $('lista-carrossel');
    let bannersAtuais = [];

    // --- Helpers de API Segura ---
    async function apiFetch(path, options = {}) {
        const headers = await window.authManager.getAuthHeaders();
        
        // Se for FormData, o navegador define o Content-Type com o boundary automaticamente
        if (options.body instanceof FormData) {
            delete headers['Content-Type'];
        }

        const res = await fetch(`${window.authManager.apiUrl}${path}`, {
            ...options,
            headers
        });
        return res.json();
    }

    // --- Renderização ---
    async function carregarBanners() {
        try {
            const data = await apiFetch('/api/carrossel?page_size=50'); // Busca todos
            if (data.success) {
                bannersAtuais = data.data.sort((a, b) => a.ordem - b.ordem);
                renderizarGrade();
            }
        } catch (error) {
            console.error('Erro ao carregar carrossel:', error);
            listaCarrossel.innerHTML = `<p class="text-red-400 text-sm">Falha ao comunicar com o servidor.</p>`;
        }
    }

    function renderizarGrade() {
        if (!bannersAtuais.length) {
            listaCarrossel.innerHTML = `
                <div class="col-span-full flex flex-col items-center justify-center py-20 text-gray-600 border border-dashed border-gray-800 rounded-2xl">
                    <span class="material-icons text-5xl mb-3">hide_image</span>
                    <p class="text-sm tracking-widest uppercase">Nenhum banner cadastrado</p>
                </div>`;
            return;
        }

        listaCarrossel.innerHTML = bannersAtuais.map((b, index) => {
            const isAtivo = b.ativo === 1;
            const badgeCls = isAtivo ? 'badge-ok' : 'badge-info text-gray-500';
            const badgeTxt = isAtivo ? 'Ativo' : 'Inativo';
            const imgSrc = b.imagem_base64 || b.imagem_caminho || 'placeholder.png'; // Fallback visual

            return `
            <div class="card-glow bg-brand-gray/50 backdrop-blur-sm border border-gray-800/80 rounded-2xl overflow-hidden flex flex-col relative group">
                
                <div class="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <button onclick="editarBanner(${b.id})" class="w-8 h-8 rounded-full bg-black/60 backdrop-blur text-white flex items-center justify-center hover:bg-white hover:text-black transition-colors" title="Editar">
                        <span class="material-icons text-sm">edit</span>
                    </button>
                    <button onclick="deletarBanner(${b.id})" class="w-8 h-8 rounded-full bg-red-500/80 backdrop-blur text-white flex items-center justify-center hover:bg-red-500 transition-colors" title="Excluir">
                        <span class="material-icons text-sm">delete_outline</span>
                    </button>
                </div>

                <div class="h-48 w-full bg-gray-900 relative overflow-hidden">
                    <img src="${imgSrc}" alt="${b.titulo}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ${!isAtivo ? 'grayscale opacity-50' : ''}">
                    <div class="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"></div>
                    <span class="absolute bottom-3 right-3 ${badgeCls} text-[9px] px-2.5 py-1 rounded-full font-medium tracking-wide shadow-lg uppercase">${badgeTxt}</span>
                </div>

                <div class="p-5 flex-1 flex flex-col justify-between border-t border-gray-800/60">
                    <div>
                        <h4 class="text-white font-medium text-lg truncate">${b.titulo || 'Sem Título'}</h4>
                        <p class="text-[10px] text-gray-500 tracking-widest uppercase mt-1 flex items-center gap-1">
                            <span class="material-icons text-[12px]">link</span> ${b.link || 'Sem link'}
                        </p>
                    </div>
                    
                    <div class="flex items-center justify-between mt-5 pt-4 border-t border-gray-900/50">
                        <span class="text-xs text-gray-600 font-mono">Posição: ${b.ordem}</span>
                        <div class="flex gap-1">
                            <button onclick="moverOrdem(${index}, -1)" ${index === 0 ? 'disabled' : ''} class="w-6 h-6 flex items-center justify-center rounded bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed">
                                <span class="material-icons text-[14px]">arrow_upward</span>
                            </button>
                            <button onclick="moverOrdem(${index}, 1)" ${index === bannersAtuais.length - 1 ? 'disabled' : ''} class="w-6 h-6 flex items-center justify-center rounded bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed">
                                <span class="material-icons text-[14px]">arrow_downward</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>`;
        }).join('');
    }

    // --- Lógica do Modal ---
    const modal = $('modal-banner');
    const modalContent = $('modal-content');
    
    function abrirModal(isEdit = false) {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.remove('opacity-0');
            modalContent.classList.remove('scale-95');
        }, 10);
        $('modal-title').textContent = isEdit ? 'Editar Banner' : 'Adicionar Novo Banner';
    }

    function fecharModal() {
        modal.classList.add('opacity-0');
        modalContent.classList.add('scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
            $('form-banner').reset();
            $('banner-id').value = '';
            $('nome-arquivo').classList.add('hidden');
            $('nome-arquivo').textContent = '';
        }, 300);
    }

    $('btn-novo-banner').onclick = () => {
        // Sugere a próxima ordem disponível
        $('ordem').value = bannersAtuais.length > 0 ? bannersAtuais[bannersAtuais.length - 1].ordem + 1 : 1;
        abrirModal(false);
    };
    
    $('btn-fechar-modal').onclick = fecharModal;
    $('btn-cancelar').onclick = fecharModal;

    // Feedback de arquivo selecionado
    $('imagem').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            $('nome-arquivo').textContent = `✓ Selecionado: ${file.name}`;
            $('nome-arquivo').classList.remove('hidden');
        }
    });

    // --- Salvar (Criar ou Atualizar) ---
    $('form-banner').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const id = $('banner-id').value;
        const fileInput = $('imagem').files[0];
        const titulo = $('titulo').value;
        const link = $('link').value;
        const ordem = $('ordem').value;
        const ativo = $('ativo').checked ? 1 : 0;

        try {
            if (id) {
                // UPDATE (PUT) - Não envia arquivo, atualiza apenas dados textuais conforme documentação
                await apiFetch(`/api/carrossel/${id}`, {
                    method: 'PUT',
                    body: JSON.stringify({ titulo, link, ordem: parseInt(ordem), ativo })
                });
            } else {
                // CREATE (POST) - Envia tudo via FormData
                if (!fileInput) return alert('Selecione uma imagem para o banner!');
                
                const formData = new FormData();
                formData.append('imagem', fileInput);
                if (titulo) formData.append('titulo', titulo);
                if (link) formData.append('link', link);
                if (ordem) formData.append('ordem', ordem);
                formData.append('ativo', ativo);

                await apiFetch('/api/carrossel', {
                    method: 'POST',
                    body: formData
                });
            }
            fecharModal();
            carregarBanners();
        } catch (error) {
            console.error('Erro ao salvar:', error);
            alert('Erro ao salvar banner.');
        }
    });

    // --- Funções Globais (Expostas para o HTML) ---
    window.deletarBanner = async (id) => {
        if (!confirm('Tem certeza que deseja remover este banner permanentemente?')) return;
        try {
            const res = await apiFetch(`/api/carrossel/${id}`, { method: 'DELETE' });
            if(res.success) carregarBanners();
        } catch (e) {
            alert('Erro ao excluir banner.');
        }
    };

    window.editarBanner = async (id) => {
        const res = await apiFetch(`/api/carrossel/${id}`);
        if (!res.success) return alert('Erro ao buscar dados do banner');
        
        const b = res.data;
        $('banner-id').value = b.id;
        $('titulo').value = b.titulo || '';
        $('link').value = b.link || '';
        $('ordem').value = b.ordem;
        $('ativo').checked = b.ativo === 1;
        
        // Exibe mensagem informando que a imagem não precisa ser upada novamente
        $('nome-arquivo').textContent = `Mantendo imagem atual.`;
        $('nome-arquivo').classList.remove('hidden');
        $('nome-arquivo').classList.replace('text-green-400', 'text-gray-400');

        abrirModal(true);
    };

    window.moverOrdem = async (indexAtual, direcao) => {
        const novaPosicao = indexAtual + direcao;
        if (novaPosicao < 0 || novaPosicao >= bannersAtuais.length) return;

        // Troca visualmente as posições no array
        const temp = bannersAtuais[indexAtual];
        bannersAtuais[indexAtual] = bannersAtuais[novaPosicao];
        bannersAtuais[novaPosicao] = temp;

        // Remapeia o campo "ordem" baseando-se no novo index do array
        const reordemPayload = bannersAtuais.map((b, index) => ({
            id: b.id,
            ordem: index + 1
        }));

        try {
            await apiFetch('/api/carrossel/reordenar', {
                method: 'PUT',
                body: JSON.stringify({ ordem: reordemPayload })
            });
            carregarBanners();
        } catch (e) {
            alert('Erro ao reordenar. A página será atualizada.');
            carregarBanners();
        }
    };

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            carregarBanners();
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});