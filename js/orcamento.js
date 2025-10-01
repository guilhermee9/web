document.addEventListener('DOMContentLoaded', function () {

    // --- REFERÊNCIAS DO DOM E FIREBASE ---
    const db = firebase.firestore();
    const orcamentoForm = document.getElementById('orcamento-form');
    const clienteSearchInput = document.getElementById('cliente-search-input');
    const selectedClienteIdInput = document.getElementById('selected-cliente-id');
    const clienteSuggestionsDiv = document.getElementById('cliente-suggestions');
    const addNewClientBtn = document.getElementById('add-new-client-btn');
    const selectCatalogo = document.getElementById('select-catalogo');
    const addItemBtn = document.getElementById('add-item-btn');
    const dataOrcamentoInput = document.getElementById('dataOrcamento');
    const horasMoInput = document.getElementById('horas-mo');
    const valorMoInput = document.getElementById('valor-mo');
    const valorTotalSpan = document.getElementById('valorTotal');
    const itensOrcamentoBody = document.getElementById('itens-orcamento-body');
    const sortByDateBtn = document.getElementById('sort-by-date');
    const sortByNameBtn = document.getElementById('sort-by-name');
    const orcamentoListContainer = document.getElementById('orcamento-list-container');
    const campoBusca = document.getElementById('campo-busca-orcamento');
    const toggleListBtn = document.getElementById('toggle-list-btn');
    const listaWrapper = document.getElementById('lista-orcamentos-wrapper');

    let itensDoOrcamento = [];
    let todosOrcamentos = [];
    let catalogoItens = [];
    let todosClientes = [];
    let sortOrder = 'data';

    // --- LÓGICA DO AUTOCOMPLETE DE CLIENTES ---

    const carregarClientes = () => {
        db.collection('clientes').orderBy('nome')
            .onSnapshot(snapshot => {
                todosClientes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                console.log("Cache de clientes atualizado para autocomplete.");
            }, error => {
                console.error("Erro ao carregar clientes para autocomplete: ", error);
            });
    };

    clienteSearchInput.addEventListener('input', () => {
        const query = clienteSearchInput.value.toLowerCase();
        selectedClienteIdInput.value = '';

        if (query.length < 2) {
            clienteSuggestionsDiv.style.display = 'none';
            return;
        }

        const sugestoes = todosClientes
            .filter(cliente => cliente.nome.toLowerCase().includes(query))
            .slice(0, 5);

        if (sugestoes.length > 0) {
            let html = '';
            sugestoes.forEach(cliente => {
                html += `<div class="suggestion-item" data-id="${cliente.id}" data-nome="${cliente.nome}">${cliente.nome}</div>`;
            });
            clienteSuggestionsDiv.innerHTML = html;
            clienteSuggestionsDiv.style.display = 'block';
        } else {
            clienteSuggestionsDiv.style.display = 'none';
        }
    });

    clienteSuggestionsDiv.addEventListener('click', (event) => {
        if (event.target.classList.contains('suggestion-item')) {
            const clienteId = event.target.dataset.id;
            const clienteNome = event.target.dataset.nome;
            clienteSearchInput.value = clienteNome;
            selectedClienteIdInput.value = clienteId;
            clienteSuggestionsDiv.style.display = 'none';
        }
    });

    document.addEventListener('click', (event) => {
        if (!event.target.closest('.autocomplete-wrapper')) {
            clienteSuggestionsDiv.style.display = 'none';
        }
    });

    // --- CARREGAMENTO DO CATÁLOGO ---

    const carregarCatalogo = async () => {
        try {
            const snapshot = await db.collection('catalogo').orderBy('descricao').get();
            selectCatalogo.innerHTML = '<option value="">Selecione um item</option>';
            catalogoItens = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            catalogoItens.forEach(item => {
                const preco = item.precoSugerido ? parseFloat(item.precoSugerido).toFixed(2) : '0.00';
                selectCatalogo.innerHTML += `<option value="${item.id}">${item.descricao} - R$ ${preco}</option>`;
            });
        } catch (error) {
            console.error("Erro ao carregar catálogo: ", error);
            selectCatalogo.innerHTML = '<option value="">Erro ao carregar</option>';
        }
    };

    // --- LÓGICA DO ORÇAMENTO ATUAL ---

    const setDataAtual = () => {
        const hoje = new Date().toISOString().split('T')[0];
        dataOrcamentoInput.value = hoje;
    };

    const atualizarTotal = () => {
        const totalItens = itensDoOrcamento.reduce((sum, item) => sum + (item.qtd * item.valorUnitario), 0);
        const valorMaoDeObra = parseFloat(valorMoInput.value) || 0;
        const totalGeral = totalItens + valorMaoDeObra;
        valorTotalSpan.innerText = totalGeral.toFixed(2);
    };

    const renderizarTabelaItens = () => {
        itensOrcamentoBody.innerHTML = '';
        itensDoOrcamento.forEach((item, index) => {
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
            itensOrcamentoBody.innerHTML += tr;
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
        itensDoOrcamento.push(item);
        renderizarTabelaItens();
    };

    window.removerItem = (index) => {
        itensDoOrcamento.splice(index, 1);
        renderizarTabelaItens();
    };

    // --- SALVAR E LISTAR ORÇAMENTOS ---

    const salvarOrcamento = async (event) => {
        event.preventDefault();
        const clienteId = selectedClienteIdInput.value;
        const clienteNome = clienteSearchInput.value;
        const dataOrcamento = dataOrcamentoInput.value;
        const maoDeObraHoras = parseFloat(horasMoInput.value) || 0;
        const maoDeObraValor = parseFloat(valorMoInput.value) || 0;
        const valorTotal = parseFloat(valorTotalSpan.innerText);

        if (!clienteId || !clienteNome || !dataOrcamento || (itensDoOrcamento.length === 0 && maoDeObraValor === 0)) {
            alert('Selecione um cliente válido da lista, preencha a data e adicione itens ou mão de obra.');
            return;
        }

        try {
            await db.collection('orcamentos').add({
                clienteId,
                clienteNome,
                dataOrcamento: new Date(dataOrcamento),
                dataEmissao: firebase.firestore.FieldValue.serverTimestamp(),
                valorTotal,
                status: 'Pendente',
                itens: itensDoOrcamento,
                maoDeObraHoras,
                maoDeObraValor
            });
            alert('Orçamento gerado com sucesso!');
            orcamentoForm.reset();
            clienteSearchInput.value = '';
            selectedClienteIdInput.value = '';
            setDataAtual();
            itensDoOrcamento = [];
            renderizarTabelaItens();
            await carregarOrcamentos();
        } catch (error) {
            console.error("Erro ao salvar orçamento: ", error);
        }
    };

    const carregarOrcamentos = async () => {
        try {
            const snapshot = await db.collection('orcamentos').get();
            todosOrcamentos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            renderizarListaOrcamentos();
        } catch (error) {
            console.error("Erro ao carregar orçamentos: ", error);
        }
    };

    const renderizarListaOrcamentos = () => {
        if (sortOrder === 'data') {
            todosOrcamentos.sort((a, b) => {
                const dateA = a.dataEmissao ? a.dataEmissao.toMillis() : 0;
                const dateB = b.dataEmissao ? b.dataEmissao.toMillis() : 0;
                return dateB - dateA;
            });
        } else if (sortOrder === 'nome') {
            todosOrcamentos.sort((a, b) => a.clienteNome.localeCompare(b.clienteNome));
        }

        const termoBusca = campoBusca.value.toLowerCase();
        const orcamentosFiltrados = todosOrcamentos.filter(orc =>
            orc.clienteNome.toLowerCase().includes(termoBusca) || orc.status.toLowerCase().includes(termoBusca)
        );

        let html = '';
        if (orcamentosFiltrados.length > 0) {
            orcamentosFiltrados.forEach(orc => {
                const data = orc.dataOrcamento ? orc.dataOrcamento.toDate().toLocaleDateString('pt-BR') : 'N/A';
                const valorTotal = (orc.valorTotal || 0).toFixed(2);
                const valorMO = (orc.maoDeObraValor || 0).toFixed(2);

                html += `
                <div class="orcamento-card">
                    <div class="card-header">
                        <h3 class="card-title">${orc.clienteNome}</h3>
                    </div>

                    <div class="card-details">
                        <div>
                            <strong>Data:</strong>
                            <span>${data}</span>
                        </div>
                        <div>
                            <strong>Status:</strong>
                            <span class="card-status">${orc.status}</span>
                        </div>
                        <div>
                            <strong>Mão de Obra:</strong>
                            <span>R$ ${valorMO}</span>
                        </div>
                        <div>
                            <strong>Valor Total:</strong>
                            <span>R$ ${valorTotal}</span>
                        </div>
                    </div>

                    <div class="card-actions">
                         <a href="visualizar_orcamento.html?id=${orc.id}" target="_blank" class="item-actions" style="background-color: #17a2b8; text-decoration: none;">Ver</a>
                    </div>
                </div>
            `;
            });
        } else {
            html = '<p style="text-align: center; color: #777;">Nenhum orçamento encontrado.</p>';
        }

        orcamentoListContainer.innerHTML = html;
    };

    // --- EVENT LISTENERS ---
    addNewClientBtn.addEventListener('click', () => { window.open('clientes.html', '_blank'); });
    addItemBtn.addEventListener('click', adicionarItem);
    orcamentoForm.addEventListener('submit', salvarOrcamento);
    horasMoInput.addEventListener('input', atualizarTotal);
    valorMoInput.addEventListener('input', atualizarTotal);
    toggleListBtn.addEventListener('click', () => listaWrapper.classList.toggle('lista-oculta'));
    campoBusca.addEventListener('input', renderizarListaOrcamentos);
    sortByDateBtn.addEventListener('click', () => { sortOrder = 'data'; sortByDateBtn.classList.add('active'); sortByNameBtn.classList.remove('active'); renderizarListaOrcamentos(); });
    sortByNameBtn.addEventListener('click', () => { sortOrder = 'nome'; sortByNameBtn.classList.add('active'); sortByDateBtn.classList.remove('active'); renderizarListaOrcamentos(); });

    // --- INICIALIZAÇÃO ---
    setDataAtual();
    carregarClientes();
    carregarCatalogo();
    carregarOrcamentos();
});