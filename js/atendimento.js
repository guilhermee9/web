// js/atendimento.js (Versão HUB + Edição + Validação Avançada + Máscara + Referência Dinâmica por clienteId)

document.addEventListener('DOMContentLoaded', function () {
    const db = firebase.firestore();

    // --- REFERÊNCIAS GERAIS ---
    const atendimentoForm = document.getElementById('atendimento-form');
    const selectCatalogo = document.getElementById('select-catalogo');
    const addItemBtn = document.getElementById('add-item-btn');
    const itensAtendimentoBody = document.getElementById('itens-atendimento-body');
    const valorTotalSpan = document.getElementById('valorTotal');
    const horasMoInput = document.getElementById('horas-mo');
    const valorMoInput = document.getElementById('valor-mo');
    const submitButton = atendimentoForm.querySelector('button[type="submit"]');

    const toggleFormBtn = document.getElementById('toggle-form-btn');
    const formWrapper = document.getElementById('form-atendimento-wrapper');
    const toggleHistoryBtn = document.getElementById('toggle-history-btn');
    const historyWrapper = document.getElementById('history-wrapper');
    const historyListContainer = document.getElementById('history-list-container');
    const historySearchInput = document.getElementById('history-search-input');

    const infoAgendamentoCard = document.getElementById('info-agendamento');
    const clienteSearchWrapper = document.getElementById('cliente-search-wrapper');
    const problemaDiretoWrapper = document.getElementById('problema-direto-wrapper');
    const clienteSearchInput = document.getElementById('cliente-search-input');
    const selectedClienteIdInput = document.getElementById('selected-cliente-id');
    const clienteSuggestionsDiv = document.getElementById('cliente-suggestions');
    const addNewClientBtn = document.getElementById('add-new-client-btn');
    const newClientFields = document.getElementById('new-client-fields');
    const clienteTelefoneInput = document.getElementById('cliente-telefone-input');
    const clienteEnderecoInput = document.getElementById('cliente-endereco-input');

    let catalogoItens = [];
    let itensDoAtendimento = [];
    let todosClientes = [];
    let todosAtendimentos = [];
    let agendamentoOriginal = null;
    let editAtendimentoId = null;

    // --- HELPER: BUSCA NOME ATUALIZADO PELO CLIENTE ID ---
    const obterNomeCliente = (clienteId, fallbackNome) => {
        if (clienteId) {
            const cliente = todosClientes.find(c => c.id === clienteId);
            if (cliente && cliente.nome) return cliente.nome;
        }
        return fallbackNome || 'Cliente não encontrado';
    };

    // --- FUNÇÃO DE MÁSCARA (REUTILIZADA PARA O ADMIN) ---
    const aplicarMascaraTelefone = (valor) => {
        let v = valor.replace(/\D/g, "").substring(0, 11);
        if (v.length > 10) v = v.replace(/^(\d\d)(\d{5})(\d{4}).*/, "($1) $2-$3");
        else if (v.length > 5) v = v.replace(/^(\d\d)(\d{4})(\d{0,4}).*/, "($1) $2-$3");
        else if (v.length > 2) v = v.replace(/^(\d\d)(\d{0,5}).*/, "($1) $2");
        else v = v.replace(/^(\d*)/, "($1");
        return v;
    };

    if (clienteTelefoneInput) {
        clienteTelefoneInput.addEventListener('input', (e) => {
            e.target.value = aplicarMascaraTelefone(e.target.value);
        });
    }

    // --- FUNÇÕES DE INICIALIZAÇÃO E LÓGICA ---
    const getUrlParams = () => {
        const params = new URLSearchParams(window.location.search);
        return {
            agendamentoId: params.get('agendamentoId'),
            atendimentoId: params.get('atendimentoId')
        };
    };

    const inicializarPagina = () => {
        const { agendamentoId, atendimentoId } = getUrlParams();

        if (atendimentoId) {
            editAtendimentoId = atendimentoId;
            prepararFormularioParaEdicao(atendimentoId);
        } else if (agendamentoId) {
            prepararFormularioParaConversao(agendamentoId);
        } else {
            prepararFormularioParaAtendimentoDireto();
        }

        carregarClientesAutocomplete();
        carregarCatalogo();
        carregarHistoricoAtendimentos();
    };

    async function prepararFormularioParaConversao(id) {
        try {
            const doc = await db.collection('agendamentos').doc(id).get();
            if (!doc.exists) { throw new Error("Agendamento não encontrado"); }

            agendamentoOriginal = { id: doc.id, ...doc.data() };

            // Tenta buscar os dados mais atuais do cliente pelo clienteId
            let nomeAtual = agendamentoOriginal.clienteNome || '';
            let telefoneAtual = agendamentoOriginal.clienteTelefone || '';
            let enderecoAtual = agendamentoOriginal.clienteEndereco || '';

            if (agendamentoOriginal.clienteId) {
                const clienteDoc = await db.collection('clientes').doc(agendamentoOriginal.clienteId).get();
                if (clienteDoc.exists) {
                    const dadosCliente = clienteDoc.data();
                    nomeAtual = dadosCliente.nome || nomeAtual;
                    telefoneAtual = dadosCliente.telefone || telefoneAtual;
                    enderecoAtual = dadosCliente.endereco || enderecoAtual;
                }
                selectedClienteIdInput.value = agendamentoOriginal.clienteId;
                newClientFields.style.display = 'none';
            } else {
                selectedClienteIdInput.value = '';
                newClientFields.style.display = 'block';
            }

            document.getElementById('cliente-nome-ref').innerText = nomeAtual;
            document.getElementById('cliente-telefone-ref').innerText = telefoneAtual || 'N/A';
            document.getElementById('cliente-endereco-ref').innerText = enderecoAtual || 'N/A';
            document.getElementById('problema-reportado').innerText = agendamentoOriginal.problema;
            document.getElementById('agendamentoId').value = agendamentoOriginal.id;

            // Preenche os campos editáveis com os dados atualizados
            clienteSearchInput.value = nomeAtual;
            clienteTelefoneInput.value = telefoneAtual;
            clienteEnderecoInput.value = enderecoAtual;

            infoAgendamentoCard.style.display = 'block';
            problemaDiretoWrapper.style.display = 'none';
            clienteSearchWrapper.style.display = 'block';

            formWrapper.classList.remove('lista-oculta');

        } catch (error) {
            console.error("Erro ao carregar dados do agendamento: ", error);
            document.querySelector('.container').innerHTML = `<h1>Erro: ${error.message}</h1>`;
        }
    }

    function prepararFormularioParaAtendimentoDireto() {
        infoAgendamentoCard.style.display = 'none';
        clienteSearchWrapper.style.display = 'block';
        problemaDiretoWrapper.style.display = 'block';
        newClientFields.style.display = 'block';
    }

    async function prepararFormularioParaEdicao(id) {
        try {
            const doc = await db.collection('atendimentos').doc(id).get();
            if (!doc.exists) { throw new Error("Atendimento não encontrado"); }
            const atendimento = doc.data();

            clienteSearchWrapper.style.display = 'none';
            problemaDiretoWrapper.style.display = 'none';
            infoAgendamentoCard.style.display = 'none';

            document.getElementById('atendimentoId').value = id;
            document.getElementById('selected-cliente-id').value = atendimento.clienteId || '';
            document.getElementById('agendamentoId').value = atendimento.agendamentoId || '';
            document.getElementById('solucao').value = atendimento.solucao || '';
            document.getElementById('observacoes').value = atendimento.observacoes || '';
            document.getElementById('status-atendimento').value = atendimento.status;
            horasMoInput.value = atendimento.maoDeObraHoras || '';
            valorMoInput.value = atendimento.maoDeObraValor || '';

            itensDoAtendimento = atendimento.itens || [];
            renderizarTabelaItens();

            if (submitButton) submitButton.innerText = 'Atualizar Atendimento';
            if (toggleFormBtn) toggleFormBtn.innerText = 'Editando Atendimento';

            formWrapper.classList.remove('lista-oculta');
        } catch (error) {
            console.error("Erro ao carregar atendimento para edição: ", error);
            document.querySelector('.container').innerHTML = `<h1>Erro: ${error.message}</h1>`;
        }
    }

    const carregarClientesAutocomplete = () => {
        db.collection('clientes').orderBy('nome').onSnapshot(snapshot => {
            todosClientes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            // Re-renderiza o histórico sempre que os clientes carregam ou sofrem edição
            renderizarHistorico();
        }, error => console.error("Erro ao carregar clientes: ", error));
    };

    const carregarCatalogo = async () => {
        try {
            const snapshot = await db.collection('catalogo').orderBy('descricao').get();
            selectCatalogo.innerHTML = '<option value="">Selecione um item</option>';
            catalogoItens = [];
            snapshot.forEach(doc => {
                const item = doc.data();
                item.id = doc.id;
                catalogoItens.push(item);
                const preco = item.precoSugerido ? parseFloat(item.precoSugerido).toFixed(2) : '0.00';
                selectCatalogo.innerHTML += `<option value="${doc.id}">${item.descricao} - R$ ${preco}</option>`;
            });
        } catch (error) {
            console.error("Erro ao carregar catálogo: ", error);
            selectCatalogo.innerHTML = '<option value="">Erro ao carregar</option>';
        }
    };

    const atualizarTotal = () => {
        const totalItens = itensDoAtendimento.reduce((sum, item) => sum + (item.qtd * item.valorUnitario), 0);
        const valorMaoDeObra = parseFloat(valorMoInput.value) || 0;
        const totalGeral = totalItens + valorMaoDeObra;
        valorTotalSpan.innerText = totalGeral.toFixed(2);
    };

    const renderizarTabelaItens = () => {
        itensAtendimentoBody.innerHTML = '';
        itensDoAtendimento.forEach((item, index) => {
            const subtotal = item.qtd * item.valorUnitario;
            const tr = `
                <tr>
                    <td>${item.descricao}</td>
                    <td>${item.qtd}</td>
                    <td>${item.valorUnitario.toFixed(2)}</td>
                    <td>${subtotal.toFixed(2)}</td>
                    <td><button type="button" onclick="removerItem(${index})" class="item-actions" style="background-color: #dc3545;">Remover</button></td>
                </tr>
            `;
            itensAtendimentoBody.innerHTML += tr;
        });
        atualizarTotal();
    };

    const adicionarItem = () => {
        const itemId = selectCatalogo.value;
        const quantidade = parseFloat(document.getElementById('quantidade').value);
        if (!itemId || !quantidade || quantidade <= 0) {
            alert('Selecione um item e especifique a quantidade.');
            return;
        }
        const itemDoCatalogo = catalogoItens.find(item => item.id === itemId);
        const item = {
            id: itemDoCatalogo.id,
            descricao: itemDoCatalogo.descricao,
            qtd: quantidade,
            valorUnitario: parseFloat(itemDoCatalogo.precoSugerido) || 0
        };
        itensDoAtendimento.push(item);
        renderizarTabelaItens();
    };

    window.removerItem = (index) => {
        itensDoAtendimento.splice(index, 1);
        renderizarTabelaItens();
    };

    // --- LÓGICA DE SALVAR ATUALIZADA (SEM DUPLICAR clienteNome) ---
    const salvarAtendimento = async (event) => {
        event.preventDefault();

        let clienteId = selectedClienteIdInput.value;
        const nomeDigitado = clienteSearchInput.value.trim();
        let problema;

        const idParaEditar = document.getElementById('atendimentoId').value;

        if (idParaEditar) {
            clienteId = document.getElementById('selected-cliente-id').value;
        } else if (agendamentoOriginal) {
            problema = agendamentoOriginal.problema;
        } else {
            problema = document.getElementById('problema').value;
        }

        // LÓGICA DE NOVO CLIENTE (Só cria se não tiver clienteId vinculado)
        if (!clienteId && !idParaEditar) {
            if (!nomeDigitado) { alert('O nome do cliente é obrigatório.'); return; }

            const tel = clienteTelefoneInput.value.replace(/\D/g, "");
            if (tel.length < 10) { alert('Por favor, insira um telefone válido para o novo cliente.'); return; }

            try {
                const telefoneFormatado = aplicarMascaraTelefone(clienteTelefoneInput.value);

                const novoCliente = {
                    nome: nomeDigitado,
                    telefone: telefoneFormatado,
                    endereco: clienteEnderecoInput.value,
                    observacao: 'Cliente cadastrado via atendimento.'
                };
                const docRef = await db.collection('clientes').add(novoCliente);
                clienteId = docRef.id;
            } catch (error) {
                console.error("Erro ao criar novo cliente: ", error);
                alert("Erro ao salvar os dados do novo cliente.");
                return;
            }
        }

        // Salva apenas o clienteId como referência (fonte única da verdade)
        const atendimentoData = {
            clienteId,
            ...(problema !== undefined && { problema }),
            solucao: document.getElementById('solucao').value,
            observacoes: document.getElementById('observacoes').value,
            status: document.getElementById('status-atendimento').value,
            maoDeObraHoras: parseFloat(horasMoInput.value) || 0,
            maoDeObraValor: parseFloat(valorMoInput.value) || 0,
            valorTotal: parseFloat(valorTotalSpan.innerText) || 0,
            itens: itensDoAtendimento,
            dataConclusao: firebase.firestore.FieldValue.serverTimestamp(),
            agendamentoId: agendamentoOriginal ? agendamentoOriginal.id : (document.getElementById('agendamentoId').value || null)
        };

        try {
            if (idParaEditar) {
                await db.collection('atendimentos').doc(idParaEditar).update(atendimentoData);
                alert('Atendimento atualizado com sucesso!');
            } else {
                await db.collection('atendimentos').add(atendimentoData);
                if (agendamentoOriginal) {
                    await db.collection('agendamentos').doc(agendamentoOriginal.id).update({
                        status: atendimentoData.status,
                        clienteId: clienteId
                    });
                }
                alert('Atendimento salvo com sucesso!');
            }

            // Reset
            atendimentoForm.reset();
            clienteSearchInput.value = '';
            selectedClienteIdInput.value = '';
            document.getElementById('atendimentoId').value = '';
            document.getElementById('agendamentoId').value = '';
            itensDoAtendimento = [];
            renderizarTabelaItens();
            formWrapper.classList.add('lista-oculta');
            if (submitButton) submitButton.innerText = 'Salvar Atendimento';
            if (toggleFormBtn) toggleFormBtn.innerText = 'Novo Atendimento';
            agendamentoOriginal = null;

        } catch (error) {
            console.error("Erro ao salvar/atualizar atendimento: ", error);
            alert('Ocorreu um erro ao salvar.');
        }
    };

    // --- HISTÓRICO DE ATENDIMENTOS (PUXANDO NOME DINÂMICO POR clienteId) ---
    const carregarHistoricoAtendimentos = () => {
        db.collection('atendimentos').orderBy('dataConclusao', 'desc').onSnapshot(snapshot => {
            todosAtendimentos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            renderizarHistorico();
        }, error => console.error("Erro ao carregar histórico: ", error));
    };

    const renderizarHistorico = () => {
        if (!historyListContainer) return;

        const termoBusca = (historySearchInput?.value || '').toLowerCase();
        const filtrados = todosAtendimentos.filter(at => {
            const nomeAtual = obterNomeCliente(at.clienteId, at.clienteNome).toLowerCase();
            return nomeAtual.includes(termoBusca) || (at.status || '').toLowerCase().includes(termoBusca);
        });

        let html = '';
        if (filtrados.length === 0) {
            html = '<p style="text-align: center; color: #777;">Nenhum atendimento encontrado.</p>';
        } else {
            filtrados.forEach(at => {
                const nomeAtual = obterNomeCliente(at.clienteId, at.clienteNome);
                const data = at.dataConclusao ? at.dataConclusao.toDate().toLocaleDateString('pt-BR') : 'N/A';
                const solucao = (at.solucao || '').substring(0, 50);
                const valorTotal = (at.valorTotal || 0).toFixed(2);

                html += `
                    <div class="orcamento-card">
                        <div class="card-header">
                            <h3 class="card-title">${nomeAtual}</h3>
                        </div>
                        <div class="card-details">
                            <div><strong>Data:</strong><span>${data}</span></div>
                            <div><strong>Status:</strong><span class="card-status">${at.status}</span></div>
                            <div style="grid-column: 1 / -1;"><strong>Solução:</strong><span>${solucao}...</span></div>
                            <div><strong>Total:</strong><span>R$ ${valorTotal}</span></div>
                        </div>
                        <div class="card-actions">
                            <a href="visualizar_atendimento.html?id=${at.id}" target="_blank" class="item-actions" style="background-color: #17a2b8; text-decoration: none;">Ver / PDF</a>
                        </div>
                    </div>
                `;
            });
        }
        historyListContainer.innerHTML = html;
    };

    // --- EVENT LISTENERS (SEM DUPLICIDADE) ---
    if (atendimentoForm) atendimentoForm.addEventListener('submit', salvarAtendimento);
    if (addItemBtn) addItemBtn.addEventListener('click', adicionarItem);
    if (horasMoInput) horasMoInput.addEventListener('input', atualizarTotal);
    if (valorMoInput) valorMoInput.addEventListener('input', atualizarTotal);
    if (historySearchInput) historySearchInput.addEventListener('input', renderizarHistorico);

    if (toggleFormBtn) {
        toggleFormBtn.addEventListener('click', () => {
            formWrapper.classList.toggle('lista-oculta');
            prepararFormularioParaAtendimentoDireto();
        });
    }

    if (toggleHistoryBtn) {
        toggleHistoryBtn.addEventListener('click', () => historyWrapper.classList.toggle('lista-oculta'));
    }

    if (clienteSearchInput) {
        clienteSearchInput.addEventListener('input', () => {
            const query = clienteSearchInput.value.toLowerCase();
            selectedClienteIdInput.value = '';
            newClientFields.style.display = 'block';

            if (query.length < 2) {
                clienteSuggestionsDiv.style.display = 'none';
                return;
            }
            const sugestoes = todosClientes.filter(c => c.nome.toLowerCase().includes(query)).slice(0, 5);
            if (sugestoes.length > 0) {
                clienteSuggestionsDiv.innerHTML = sugestoes.map(c => `<div class="suggestion-item" data-id="${c.id}" data-nome="${c.nome}">${c.nome}</div>`).join('');
                clienteSuggestionsDiv.style.display = 'block';
            } else {
                clienteSuggestionsDiv.style.display = 'none';
            }
        });
    }

    if (clienteSuggestionsDiv) {
        clienteSuggestionsDiv.addEventListener('click', (event) => {
            if (event.target.classList.contains('suggestion-item')) {
                clienteSearchInput.value = event.target.dataset.nome;
                selectedClienteIdInput.value = event.target.dataset.id;
                clienteSuggestionsDiv.style.display = 'none';
                newClientFields.style.display = 'none';
            }
        });
    }

    document.addEventListener('click', (event) => {
        if (!event.target.closest('.autocomplete-wrapper')) {
            if (clienteSuggestionsDiv) clienteSuggestionsDiv.style.display = 'none';
        }
    });

    if (addNewClientBtn) {
        addNewClientBtn.addEventListener('click', () => window.open('clientes.html', '_blank'));
    }

    inicializarPagina();
});