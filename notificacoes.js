/**
 * NOTIFICAÇÕES — Boutique Diniz
 * Consome a API v3 para listar e disparar notificações.
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    const listaNotificacoes = $('lista-notificacoes');
    
    // Obter dados do usuário logado do sessionStorage (criado no index.html/seguranca.js)
    let usuarioLogado = null;
    const userDataStr = sessionStorage.getItem('usuario');
    if (userDataStr) {
        usuarioLogado = JSON.parse(userDataStr);
    }

    // --- Helpers de API ---
    async function apiFetch(path, options = {}) {
        const headers = await window.authManager.getAuthHeaders();
        // Se houver body e não for FormData, garante o Content-Type JSON
        if (options.body && typeof options.body === 'string') {
            headers['Content-Type'] = 'application/json';
        }
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { ...options, headers });
        return res.json();
    }

    function formatarData(isoString) {
        if (!isoString) return '';
        const data = new Date(isoString);
        return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(' de ', '/');
    }

    // --- Mapeamento de Cores e Ícones ---
    const tipoConfig = {
        'sucesso': { icon: 'check_circle', cls: 'noti-sucesso' },
        'alerta':  { icon: 'warning', cls: 'noti-alerta' },
        'erro':    { icon: 'error', cls: 'noti-erro' },
        'info':    { icon: 'info', cls: 'noti-info' },
    };

    // --- Renderização da Lista (Notificações do Usuário Logado) ---
    async function carregarMinhasNotificacoes() {
        if (!usuarioLogado || !usuarioLogado.id) {
            listaNotificacoes.innerHTML = `<p class="p-6 text-gray-500 text-sm">Erro: Usuário não identificado na sessão.</p>`;
            return;
        }

        try {
            const data = await apiFetch(`/api/notificacoes/usuario/${usuarioLogado.id}`);
            
            if (data.success && data.data) {
                renderizarLista(data.data);
            } else {
                listaNotificacoes.innerHTML = `<p class="p-6 text-gray-500 text-sm">Nenhuma notificação encontrada.</p>`;
            }
        } catch (error) {
            console.error('Erro ao carregar notificações:', error);
            listaNotificacoes.innerHTML = `<p class="p-6 text-red-400 text-sm">Falha ao comunicar com o servidor.</p>`;
        }
    }

    function renderizarLista(notificacoes) {
        if (!notificacoes.length) {
            listaNotificacoes.innerHTML = `
                <div class="flex flex-col items-center justify-center py-16 text-gray-600">
                    <span class="material-icons text-4xl mb-3 opacity-50">notifications_off</span>
                    <p class="text-sm tracking-widest uppercase">Caixa de entrada vazia</p>
                </div>`;
            return;
        }

        listaNotificacoes.innerHTML = notificacoes.map(n => {
            const isLida = n.lida === 1;
            const config = tipoConfig[n.tipo?.toLowerCase()] || tipoConfig['info'];
            
            return `
            <div class="p-5 flex gap-4 transition-colors hover:bg-white/[0.02] ${isLida ? 'lida-opacity' : ''}" id="noti-${n.id}">
                
                <div class="shrink-0 mt-1">
                    <div class="w-10 h-10 rounded-full flex items-center justify-center ${config.cls}">
                        <span class="material-icons text-xl">${config.icon}</span>
                    </div>
                </div>

                <div class="flex-1 min-w-0">
                    <div class="flex justify-between items-start gap-2">
                        <h4 class="text-white text-sm font-medium ${!isLida ? 'font-semibold' : ''}">
                            ${n.titulo}
                            ${!isLida ? '<span class="inline-block w-2 h-2 bg-blue-500 rounded-full ml-2 align-middle"></span>' : ''}
                        </h4>
                        <span class="text-[10px] text-gray-500 whitespace-nowrap">${formatarData(n.criado_em)}</span>
                    </div>
                    
                    <p class="text-gray-400 text-xs mt-1 leading-relaxed">${n.mensagem}</p>
                    
                    ${n.link ? `
                        <a href="${n.link}" class="inline-flex items-center gap-1 text-[10px] text-gray-300 uppercase tracking-widest mt-3 hover:text-white transition-colors">
                            Acessar Link <span class="material-icons text-[12px]">arrow_forward</span>
                        </a>
                    ` : ''}
                </div>

                ${!isLida ? `
                    <div class="shrink-0 pl-2">
                        <button onclick="marcarComoLida(${n.id})" class="text-[10px] border border-gray-700 hover:border-white text-gray-400 hover:text-white px-3 py-1.5 rounded transition-colors" title="Marcar como lida">
                            <span class="material-icons text-[14px] align-middle -mt-0.5">done</span> Lida
                        </button>
                    </div>
                ` : ''}
            </div>`;
        }).join('');
    }

    // --- Ações ---
    window.marcarComoLida = async (id) => {
        try {
            const res = await apiFetch(`/api/notificacoes/${id}/lida`, { method: 'PUT' });
            if (res.success) {
                // Atualiza a interface diretamente sem recarregar tudo para ficar suave
                const el = $(`noti-${id}`);
                if(el) {
                    el.classList.add('lida-opacity');
                    // Remove o botão e o "dot" azul
                    const btn = el.querySelector('button');
                    if (btn) btn.remove();
                    const dot = el.querySelector('.bg-blue-500');
                    if (dot) dot.remove();
                }
            }
        } catch (error) {
            console.error('Erro ao marcar como lida', error);
        }
    };

    // --- Botão de Atualizar Manual ---
    $('btn-atualizar').addEventListener('click', () => {
        const icon = $('icon-atualizar');
        icon.classList.add('animate-spin');
        carregarMinhasNotificacoes().finally(() => {
            setTimeout(() => icon.classList.remove('animate-spin'), 500);
        });
    });

    // --- Lógica do Modal de Disparo ---
    const modal = $('modal-nova');
    const modalContent = $('modal-content');

    function abrirModal() {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.remove('opacity-0');
            modalContent.classList.remove('scale-95');
        }, 10);
    }

    function fecharModal() {
        modal.classList.add('opacity-0');
        modalContent.classList.add('scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
            $('form-notificacao').reset();
        }, 300);
    }

    $('btn-nova-notificacao').onclick = abrirModal;
    $('btn-fechar-modal').onclick = fecharModal;
    $('btn-cancelar').onclick = fecharModal;

    // --- Submissão do Formulário de Envio ---
    $('form-notificacao').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const payload = {
            destinatario_tipo: $('destinatario_tipo').value,
            destinatario_id: parseInt($('destinatario_id').value),
            titulo: $('titulo').value,
            mensagem: $('mensagem').value,
            tipo: $('tipo').value,
            link: $('link').value || undefined
        };

        const btn = $('btn-enviar');
        btn.disabled = true;
        btn.innerHTML = `<span class="material-icons animate-spin text-sm">autorenew</span> Enviando...`;

        try {
            const res = await apiFetch('/api/notificacoes', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            if (res.success) {
                fecharModal();
                // Se eu acabei de enviar uma notificação para mim mesmo (usuario atual), atualizo a lista:
                if (payload.destinatario_tipo === 'usuario' && payload.destinatario_id === usuarioLogado.id) {
                    carregarMinhasNotificacoes();
                } else {
                    alert('Notificação disparada com sucesso!');
                }
            } else {
                alert('Erro ao enviar notificação: ' + (res.message || 'Verifique os dados.'));
            }
        } catch (error) {
            console.error('Erro no disparo:', error);
            alert('Falha na conexão com o servidor.');
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<span class="material-icons text-sm">send</span> Disparar`;
        }
    });

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            carregarMinhasNotificacoes();
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});