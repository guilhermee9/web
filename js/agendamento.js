// js/agendamento.js

document.addEventListener('DOMContentLoaded', function () {
    // --- REFERÊNCIAS DO DOM E FIREBASE ---
    const db = firebase.firestore();
    const agendamentoForm = document.getElementById('agendamento-form');
    const toggleFormBtn = document.getElementById('toggle-form-btn');
    const formWrapper = document.getElementById('form-agendamento-wrapper');
    const agendamentosListContainer = document.getElementById('agendamentos-list-container');
    const addNewClientBtn = document.getElementById('add-new-client-btn'); // <-- Nova referência

    // Referências para o autocomplete
    const clienteSearchInput = document.getElementById('cliente-search-input');
    const selectedClienteIdInput = document.getElementById('selected-cliente-id');
    const clienteSuggestionsDiv = document.getElementById('cliente-suggestions');

    let todosClientes = [];

    // --- LÓGICA DO AUTOCOMPLETE ---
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

        // ▼▼▼ VALIDAÇÃO APRIMORADA ▼▼▼
        if (!clienteId) {
            alert('Cliente não encontrado. Por favor, selecione um cliente válido da lista de sugestões.');
            return;
        }
        if (!dataHora || !problema) {
            alert('Por favor, preencha a data, hora e o motivo do agendamento.');
            return;
        }
        // ▲▲▲ FIM DA VALIDAÇÃO ▲▲▲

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
            clienteSearchInput.value = ''; // Limpa o campo de busca de cliente
            selectedClienteIdInput.value = ''; // Limpa o ID oculto
            formWrapper.classList.add('lista-oculta');
        } catch (error) {
            console.error("Erro ao salvar agendamento: ", error);
            alert('Ocorreu um erro ao salvar. Tente novamente.');
        }
    };

    const carregarAgendamentos = () => {
        const agora = new Date();
        db.collection('agendamentos')
            .where('dataHora', '>=', agora)
            .orderBy('dataHora', 'asc')
            .onSnapshot(snapshot => {
                let html = '';
                if (snapshot.empty) {
                    html = '<p style="text-align: center; color: #777;">Nenhum agendamento futuro encontrado.</p>';
                } else {
                    snapshot.forEach(doc => {
                        const ag = doc.data();
                        const dataFormatada = ag.dataHora.toDate().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
                        const horaFormatada = ag.dataHora.toDate().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                        html += `
                            <div class="agendamento-card">
                                <div class="card-header"><h3 class="card-title">${ag.clienteNome}</h3></div>
                                <div class="card-details">
                                    <div><strong>Data:</strong><span>${dataFormatada}</span></div>
                                    <div><strong>Hora:</strong><span>${horaFormatada}</span></div>
                                    <div style="grid-column: 1 / -1;"><strong>Problema:</strong><span>${ag.problema}</span></div>
                                    <div><strong>Status:</strong><span class="card-status">${ag.status}</span></div>
                                </div>
                                <div class="card-actions">
                                     <button class="item-actions" style="background-color: #28a745;">Converter em Atendimento</button>
                                </div>
                            </div>
                        `;
                    });
                }
                agendamentosListContainer.innerHTML = html;
            }, error => console.error("Erro ao carregar agendamentos: ", error));
    };

    // --- EVENT LISTENERS ---
    toggleFormBtn.addEventListener('click', () => {
        formWrapper.classList.toggle('lista-oculta');
    });

    // Novo listener para o botão de adicionar cliente
    addNewClientBtn.addEventListener('click', () => {
        window.open('clientes.html', '_blank');
    });

    agendamentoForm.addEventListener('submit', salvarAgendamento);

    // --- INICIALIZAÇÃO ---
    carregarClientes();
    carregarAgendamentos();
});