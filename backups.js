/**
 * GESTÃO DE SEGURANÇA E BACKUPS — Boutique Diniz
 * Alinhado com a Documentação Oficial Volume 3
 * GET /api/backups | POST /api/backup | GET /api/backups/:arquivo/download
 */

document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);
    let listaArquivos = [];

    // --- Helpers Seguros ---
    async function apiFetch(path, options = {}) {
        const headers = await window.authManager.getAuthHeaders();
        
        if (options.body && options.body instanceof FormData) {
            delete headers['Content-Type'];
        } else if (options.body && typeof options.body === 'string') {
            headers['Content-Type'] = 'application/json';
        }
        
        const res = await fetch(`${window.authManager.apiUrl}${path}`, { ...options, headers });
        return res.json();
    }

    function formatarData(iso) {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('pt-BR', { 
            day:'2-digit', month:'2-digit', year:'numeric', 
            hour:'2-digit', minute:'2-digit', second:'2-digit' 
        });
    }

    window.mostrarToast = function(msg, tipo = 'sucesso') {
        const t = $('toast');
        if(!t) return;
        $('toast-msg').textContent = msg;
        $('toast-icon').textContent = tipo === 'erro' ? 'error' : 'check_circle';
        $('toast-icon').className = `material-icons ${tipo === 'erro' ? 'text-red-500' : 'text-green-600'}`;
        t.classList.remove('translate-y-20', 'opacity-0');
        setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 4500);
    }

    // --- 1. Listar Backups (GET /api/backups) ---
    async function carregarBackups() {
        const tbody = $('tabela-backups');
        tbody.innerHTML = `<tr><td colspan="4" class="p-8 text-center text-brand-gold text-xs animate-pulse tracking-widest uppercase">Buscando backups no servidor...</td></tr>`;

        try {
            const data = await apiFetch(`/api/backups`);
            
            if (data.success) {
                listaArquivos = data.data || [];
                renderizarTabela(listaArquivos);
            } else {
                tbody.innerHTML = `<tr><td colspan="4" class="p-5 text-center text-sm text-red-400">Erro: ${data.message}</td></tr>`;
            }
        } catch (error) {
            tbody.innerHTML = `<tr><td colspan="4" class="p-5 text-center text-sm text-red-400">Falha na conexão com o servidor.</td></tr>`;
        }
    }

    function renderizarTabela(backups) {
        const tbody = $('tabela-backups');
        if (!backups.length) {
            tbody.innerHTML = `<tr><td colspan="4" class="p-8 text-center text-gray-500 uppercase tracking-widest text-xs">Nenhum backup encontrado.</td></tr>`;
            return;
        }

        // Ordena do mais recente para o mais antigo (A API usa o campo "data")
        backups.sort((a, b) => new Date(b.data || b.criado_em) - new Date(a.data || a.criado_em));

        tbody.innerHTML = backups.map(b => {
            let tamanho = b.tamanho_mb ? `${b.tamanho_mb} MB` : 'N/A';
            let dataCriacao = b.data || b.criado_em;

            return `
            <tr class="table-row-hover transition-colors">
                <td class="px-5 py-4">
                    <p class="font-mono text-white text-xs flex items-center gap-2">
                        <span class="material-icons text-brand-gold text-[16px]">folder_zip</span> ${b.arquivo}
                    </p>
                </td>
                <td class="px-5 py-4 text-gray-400 font-mono text-xs">${tamanho}</td>
                <td class="px-5 py-4 text-gray-300 text-xs">${formatarData(dataCriacao)}</td>
                <td class="px-5 py-4 text-center flex items-center justify-center gap-2">
                    <button onclick="window.baixarBackup('${b.arquivo}')" class="text-brand-gold hover:text-white transition-colors p-2 rounded-full hover:bg-brand-gold/20" title="Baixar Backup">
                        <span class="material-icons text-[18px]">download</span>
                    </button>

                    <button onclick="window.excluirBackup('${b.arquivo}')" class="text-gray-500 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-500/10" title="Excluir Backup">
                        <span class="material-icons text-[18px]">delete</span>
                    </button>
                </td>
            </tr>`;
        }).join('');
    }

    // --- 2. Gerar Novo Backup (POST /api/backup) ---
    window.gerarBackup = async () => {
        const btn = $('btn-gerar-backup');
        const icon = $('icon-gerar-backup');
        
        btn.disabled = true;
        btn.classList.add('opacity-70', 'cursor-wait');
        icon.textContent = 'autorenew';
        icon.classList.add('animate-spin');

        window.mostrarToast("Iniciando compactação dos bancos de dados...", "sucesso");

        try {
            const data = await apiFetch(`/api/backup`, { method: 'POST' });
            if (data.success) {
                window.mostrarToast(`Backup gerado com sucesso!`, "sucesso");
                carregarBackups();
            } else {
                window.mostrarToast(data.message || "Erro ao gerar backup.", "erro");
            }
        } catch (error) {
            window.mostrarToast("Falha na comunicação ao tentar gerar backup.", "erro");
        } finally {
            btn.disabled = false;
            btn.classList.remove('opacity-70', 'cursor-wait');
            icon.textContent = 'cloud_download';
            icon.classList.remove('animate-spin');
        }
    };

    // --- 3. FUNÇÃO OFICIAL DE DOWNLOAD (GET /api/backups/:arquivo/download) ---
    window.baixarBackup = async (arquivo) => {
        window.mostrarToast("Preparando download do arquivo...", "sucesso");
        
        try {
            // Prepara os headers com Token de segurança
            const headers = await window.authManager.getAuthHeaders();
            delete headers['Content-Type']; // Necessário deletar para receber ficheiros binários puros

            // Requisição exata da documentação
            const res = await fetch(`${window.authManager.apiUrl}/api/backups/${arquivo}/download`, { 
                method: 'GET',
                headers: headers 
            });
            
            if (!res.ok) {
                if (res.status === 404) throw new Error("Arquivo de backup não encontrado no servidor.");
                throw new Error(`Falha de comunicação: HTTP ${res.status}`);
            }

            // Converte a resposta do servidor num ficheiro físico no navegador
            const blob = await res.blob();
            
            // Força o download no PC do utilizador
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = arquivo;
            document.body.appendChild(a);
            a.click();
            
            // Limpa a memória
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            window.mostrarToast("Download concluído com sucesso!", "sucesso");

        } catch (error) {
            console.error(error);
            window.mostrarToast(error.message, "erro");
        }
    };

    // --- 4. Excluir Backup (DELETE) ---
    window.excluirBackup = async (arquivo) => {
        if (!confirm(`Tem certeza que deseja excluir permanentemente o arquivo ${arquivo}?`)) return;

        try {
            const data = await apiFetch(`/api/backups/${arquivo}`, { method: 'DELETE' });
            
            if (data.success) {
                window.mostrarToast(`Arquivo removido com sucesso.`);
                carregarBackups();
            } else {
                window.mostrarToast(data.message || "Erro ao remover arquivo.", "erro");
            }
        } catch (error) {
            window.mostrarToast("Falha na requisição de exclusão.", "erro");
        }
    };

    // --- 5. Restauração de Sistema (POST FormData /api/restore) ---
    const inputZip = $('arquivo-zip');
    const btnPreRestore = $('btn-pre-restore');

    if(inputZip) {
        inputZip.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                if (!file.name.toLowerCase().endsWith('.zip')) {
                    window.mostrarToast("O arquivo deve ser um .ZIP", "erro");
                    inputZip.value = '';
                    btnPreRestore.disabled = true;
                    btnPreRestore.classList.add('opacity-50', 'cursor-not-allowed');
                    $('nome-arquivo-selecionado').classList.add('hidden');
                    return;
                }
                $('txt-upload').textContent = "Arquivo carregado:";
                $('nome-arquivo-selecionado').textContent = file.name;
                $('nome-arquivo-selecionado').classList.remove('hidden');
                $('icon-upload').textContent = "check_circle";
                $('icon-upload').classList.replace('text-red-500/50', 'text-green-500');
                
                btnPreRestore.disabled = false;
                btnPreRestore.classList.remove('opacity-50', 'cursor-not-allowed');
            }
        });
    }

    window.confirmarRestauracao = () => {
        const file = inputZip.files[0];
        if (!file) return;
        
        const modal = $('modal-confirmacao');
        modal.classList.remove('hidden');
        setTimeout(() => { modal.classList.remove('opacity-0'); $('modal-content-confirmacao').classList.remove('scale-95'); }, 10);
    };

    window.fecharModalConfirmacao = () => {
        const modal = $('modal-confirmacao');
        modal.classList.add('opacity-0');
        $('modal-content-confirmacao').classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
    };

    window.executarRestauracao = async () => {
        const file = inputZip.files[0];
        if (!file) return;

        const btnConf = $('btn-confirmar-restore');
        const iconConf = $('icon-exec-restore');
        btnConf.disabled = true;
        iconConf.textContent = 'autorenew';
        iconConf.classList.add('animate-spin');

        const formData = new FormData();
        formData.append('arquivo', file);

        try {
            const data = await apiFetch(`/api/restore`, { 
                method: 'POST',
                body: formData 
            });

            if (data.success) {
                window.fecharModalConfirmacao();
                
                inputZip.value = '';
                $('nome-arquivo-selecionado').classList.add('hidden');
                $('txt-upload').textContent = "Clique ou arraste o backup (.zip)";
                $('icon-upload').textContent = "upload_file";
                $('icon-upload').classList.replace('text-green-500', 'text-red-500/50');
                btnPreRestore.disabled = true;
                btnPreRestore.classList.add('opacity-50', 'cursor-not-allowed');
                
                alert("🎉 SISTEMA RESTAURADO COM SUCESSO!\nA página será recarregada para aplicar os dados recuperados.");
                window.location.reload();
            } else {
                window.mostrarToast(data.message || "Arquivo inválido ou corrompido.", "erro");
                window.fecharModalConfirmacao();
            }
        } catch (error) {
            window.mostrarToast("Falha crítica ao tentar enviar arquivo de restauração.", "erro");
            window.fecharModalConfirmacao();
        } finally {
            btnConf.disabled = false;
            iconConf.textContent = 'done';
            iconConf.classList.remove('animate-spin');
        }
    };

    if($('btn-atualizar')) {
        $('btn-atualizar').addEventListener('click', () => {
            const icon = $('icon-atualizar');
            icon.classList.add('animate-spin');
            carregarBackups().finally(() => setTimeout(() => icon.classList.remove('animate-spin'), 500));
        });
    }

    // --- Init ---
    (async () => {
        let t = 0;
        while (typeof window.authManager === 'undefined' && t < 100) { await new Promise(r => setTimeout(r, 50)); t++; }
        if (typeof window.authManager !== 'undefined') {
            carregarBackups();
        } else {
            console.error('Falha ao carregar Autenticação.');
        }
    })();

});