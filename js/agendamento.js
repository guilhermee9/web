// js/agendamento.js

document.addEventListener('DOMContentLoaded', function () {
    // --- REFERÊNCIAS DO DOM E FIREBASE ---
    const db = firebase.firestore();
    const agendamentoForm = document.getElementById('agendamento-form');
    const toggleFormBtn = document.getElementById('toggle-form-btn');
    const formWrapper = document.getElementById('form-agendamento-wrapper');
    const agendamentosListContainer = document.getElementById('agendamentos-list-container');
    const addNewClientBtn = document.getElementById('add-new-client-btn');
    const clienteSearchInput = document.getElementById('cliente-search-input');
    const selectedClienteIdInput = document.getElementById('selected-cliente-id');
    const clienteSuggestionsDiv = document.getElementById('cliente-suggestions');

    // Novas referências para o histórico
    const toggleHistoryBtn = document.getElementById('toggle-history-btn');
    const historyWrapper = document.getElementById('history-wrapper');
    const historySearchInput = document.getElementById('history-search-input');
    const historyFilterContainer = document.querySelector('#history-wrapper .sort-options');
    const historyListContainer = document.getElementById('history-list-container');

    let todosClientes = [];
    let todosAgendamentosHistorico = []; // Cache para o histórico
    let filtroPeriodo = 'all'; // Filtro de período padrão

    // --- LÓGICA DO AUTOCOMPLETE (sem alterações) ---
    const carregarClientes = () => {
        db.collection('clientes').orderBy('nome')
            .onSnapshot(snapshot => {
                todosClientes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                console.log("Cache de clientes atualizado para autocomplete.");
            }, error => console.error("Erro ao carregar clientes: ", error));
    };

    clienteSearchInput.addEventListener('input', () => {
        const query = clienteSearchInput.value.toLowerCase();
        selectedClienteIdInput.value = '';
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

    clienteSuggestionsDiv.addEventListener('click', (event) => {
        if (event.target.classList.contains('suggestion-item')) {
            clienteSearchInput.value = event.target.dataset.nome;
            selectedClienteIdInput.value = event.target.dataset.id;
            clienteSuggestionsDiv.style.display = 'none';
        }
    });

    document.addEventListener('click', (event) => {
        if (!event.target.closest('.autocomplete-wrapper')) {
            clienteSuggestionsDiv.style.display = 'none';
        }
    });

    // --- SALVAR E LISTAR AGENDAMENTOS ---
    const salvarAgendamento = async (event) => {
        event.preventDefault();

        const clienteId = selectedClienteIdInput.value;
        const clienteNome = clienteSearchInput.value;
        const dataHora = document.getElementById('dataHora').value;
        const problema = document.getElementById('problema').value;
        const status = document.getElementById('status').value;

        if (!clienteId) {
            alert('Cliente não encontrado. Por favor, selecione um cliente válido da lista de sugestões.');
            return;
        }
        if (!dataHora || !problema) {
            alert('Por favor, preencha a data, hora e o motivo do agendamento.');
            return;
        }

        try {
            await db.collection('agendamentos').add({
                clienteId,
                clienteNome,
                dataHora: new Date(dataHora),
                problema,
                status,
                criadoEm: firebase.firestore.FieldValue.serverTimestamp()
            });
            alert('Agendamento salvo com sucesso!');
            agendamentoForm.reset();
            clienteSearchInput.value = '';
            selectedClienteIdInput.value = '';
            formWrapper.classList.add('lista-oculta');
            // Como usamos listeners em tempo real, a lista se atualizará sozinha.
        } catch (error) {
            console.error("Erro ao salvar agendamento: ", error);
            alert('Ocorreu um erro ao salvar. Tente novamente.');
        }
    };

    // Carrega apenas os agendamentos FUTUROS
    const carregarProximosAgendamentos = () => {
        const agora = new Date();
        db.collection('agendamentos').where('dataHora', '>=', agora).orderBy('dataHora', 'asc')
            .onSnapshot(snapshot => {
                let html = '';
                if (snapshot.empty) {
                    html = '<p style="text-align: center; color: #777;">Nenhum agendamento futuro encontrado.</p>';
                } else {
                    snapshot.forEach(doc => {
                        html += criarCardAgendamento(doc.id, doc.data());
                    });
                }
                agendamentosListContainer.innerHTML = html;
            }, error => console.error("Erro ao carregar próximos agendamentos: ", error));
    };

    // --- LÓGICA DO HISTÓRICO ---

    // Carrega TODOS os agendamentos para o cache do histórico em tempo real
    const carregarHistorico = () => {
        db.collection('agendamentos').orderBy('dataHora', 'desc')
            .onSnapshot(snapshot => {
                todosAgendamentosHistorico = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                renderizarHistorico(); // Re-renderiza o histórico sempre que houver uma mudança
                console.log("Histórico de agendamentos atualizado.");
            }, error => {
                console.error("Erro ao carregar histórico: ", error);
            });
    };

    // Renderiza a lista do histórico com base nos filtros aplicados
    const renderizarHistorico = () => {
        const termoBusca = historySearchInput.value.toLowerCase();

        const agendamentosFiltrados = todosAgendamentosHistorico.filter(ag => {
            const correspondeBusca = ag.clienteNome.toLowerCase().includes(termoBusca);
            let correspondePeriodo = false;
            if (filtroPeriodo === 'all') {
                correspondePeriodo = true;
            } else {
                const diasAtras = parseInt(filtroPeriodo);
                const dataLimite = new Date();
                dataLimite.setDate(dataLimite.getDate() - diasAtras);
                dataLimite.setHours(0, 0, 0, 0); // Zera a hora para pegar o dia todo
                correspondePeriodo = ag.dataHora.toDate() >= dataLimite;
            }
            return correspondeBusca && correspondePeriodo;
        });

        let html = '';
        if (agendamentosFiltrados.length === 0) {
            html = '<p style="text-align: center; color: #777;">Nenhum agendamento encontrado com esses filtros.</p>';
        } else {
            agendamentosFiltrados.forEach(ag => {
                html += criarCardAgendamento(ag.id, ag);
            });
        }
        historyListContainer.innerHTML = html;
    };

    // --- FUNÇÃO AUXILIAR PARA CRIAR CARDS ---
    const criarCardAgendamento = (id, ag) => {
        const dataFormatada = ag.dataHora.toDate().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const horaFormatada = ag.dataHora.toDate().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        return `
            <div class="agendamento-card" data-id="${id}">
                <div class="card-header"><h3 class="card-title">${ag.clienteNome}</h3></div>
                <div class="card-details">
                    <div><strong>Data:</strong><span>${dataFormatada}</span></div>
                    <div><strong>Hora:</strong><span>${horaFormatada}</span></div>
                    <div style="grid-column: 1 / -1;"><strong>Problema:</strong><span>${ag.problema}</span></div>
                    <div><strong>Status:</strong><span class="card-status">${ag.status}</span></div>
                </div>
                <div class="card-actions">
                    <a href="atendimento.html?agendamentoId=${id}" class="item-actions" style="background-color: #28a745; text-decoration: none;">Converter em Atendimento</a>
                </div>
            </div>
        `;
    };

    // --- EVENT LISTENERS ---
    toggleFormBtn.addEventListener('click', () => formWrapper.classList.toggle('lista-oculta'));
    agendamentoForm.addEventListener('submit', salvarAgendamento);
    addNewClientBtn.addEventListener('click', () => window.open('clientes.html', '_blank'));

    // Novos listeners do histórico
    toggleHistoryBtn.addEventListener('click', () => historyWrapper.classList.toggle('lista-oculta'));
    historySearchInput.addEventListener('input', renderizarHistorico);
    historyFilterContainer.addEventListener('click', (event) => {
        if (event.target.tagName === 'BUTTON') {
            historyFilterContainer.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
            event.target.classList.add('active');
            filtroPeriodo = event.target.dataset.period;
            renderizarHistorico();
        }
    });

    // --- INICIALIZAÇÃO ---
    carregarClientes();
    carregarProximosAgendamentos();
    carregarHistorico();
});