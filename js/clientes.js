// js/clientes.js (versão aprimorada com busca e filtro)

document.addEventListener('DOMContentLoaded', function () {

    // --- REFERÊNCIAS DO DOM E FIREBASE ---
    const db = firebase.firestore();
    const clientesCollection = db.collection('clientes');
    const clienteForm = document.getElementById('cliente-form');
    const clientListContainer = document.getElementById('client-list-container');
    const toggleListBtn = document.getElementById('toggle-list-btn');
    const listaWrapper = document.getElementById('lista-clientes-wrapper');
    const campoBusca = document.getElementById('campo-busca');
    const filtroAlfabetoContainer = document.getElementById('filtro-alfabeto');

    let todosClientes = []; // Array para guardar os clientes em cache
    let filtroLetraAtiva = '';

    // --- FUNÇÕES PRINCIPAIS ---

    // Função para renderizar a lista de clientes na tela
    const renderizarClientes = () => {
        const termoBusca = campoBusca.value.toLowerCase();

        // 1. Filtra os clientes
        const clientesFiltrados = todosClientes.filter(cliente => {
            const correspondeLetra = filtroLetraAtiva ? cliente.nome.toLowerCase().startsWith(filtroLetraAtiva) : true;
            const correspondeBusca = termoBusca ?
                cliente.nome.toLowerCase().includes(termoBusca) || (cliente.telefone && cliente.telefone.includes(termoBusca))
                : true;
            return correspondeLetra && correspondeBusca;
        });

        // 2. Gera o HTML
        let html = '';
        if (clientesFiltrados.length === 0) {
            html = '<p>Nenhum cliente encontrado.</p>';
        } else {
            clientesFiltrados.forEach(cliente => {
                html += `
                    <div class="client-item" data-id="${cliente.id}">
                        <span>${cliente.nome} - ${cliente.telefone || ''}</span>
                        <div>
                            <button onclick="editarCliente('${cliente.id}')" class="item-actions" style="background-color: #28a745;">Editar</button>
                            <button onclick="excluirCliente('${cliente.id}')" class="item-actions" style="background-color: #dc3545;">Excluir</button>
                        </div>
                    </div>
                `;
            });
        }
        clientListContainer.innerHTML = html;
    };

    // Função para carregar os clientes do Firestore
    const carregarClientes = async () => {
        try {
            const snapshot = await clientesCollection.orderBy('nome').get();
            todosClientes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            renderizarClientes(); // Renderiza a lista inicial
        } catch (error) {
            console.error("Erro ao carregar clientes: ", error);
        }
    };

    // Função para salvar (criar ou atualizar)
    const salvarCliente = async (event) => {
        event.preventDefault();
        const id = document.getElementById('idCliente').value;
        const nome = document.getElementById('nome').value;
        // ... outros campos ...
        try {
            if (id) {
                await clientesCollection.doc(id).update({ nome, /* ... */ });
            } else {
                await clientesCollection.add({ nome, /* ... */ });
            }
            alert('Cliente salvo com sucesso!');
            clienteForm.reset();
            document.getElementById('idCliente').value = '';
            await carregarClientes(); // Recarrega os dados do banco
        } catch (error) {
            console.error("Erro ao salvar cliente: ", error);
        }
    };

    // --- FUNÇÕES GLOBAIS (para onclick) ---
    window.editarCliente = (id) => {
        const cliente = todosClientes.find(c => c.id === id);
        if (cliente) {
            document.getElementById('idCliente').value = cliente.id;
            document.getElementById('nome').value = cliente.nome;
            document.getElementById('telefone').value = cliente.telefone;
            document.getElementById('endereco').value = cliente.endereco;
            document.getElementById('observacao').value = cliente.observacao;
            window.scrollTo(0, 0);
        }
    };

    window.excluirCliente = async (id) => {
        if (confirm('Tem certeza que deseja excluir este cliente?')) {
            try {
                await clientesCollection.doc(id).delete();
                alert('Cliente excluído com sucesso!');
                await carregarClientes(); // Recarrega os dados do banco
            } catch (error) {
                console.error("Erro ao excluir cliente: ", error);
            }
        }
    };

    // --- FILTRO DE ALFABETO ---
    const gerarFiltroAlfabeto = () => {
        let html = '<span id="filtro-todos" class="active">Todos</span>';
        for (let i = 65; i <= 90; i++) { // A-Z
            const letra = String.fromCharCode(i);
            html += `<span data-letra="${letra.toLowerCase()}">${letra}</span>`;
        }
        filtroAlfabetoContainer.innerHTML = html;
    };

    // --- EVENT LISTENERS ---

    // Botão de expandir/recolher
    toggleListBtn.addEventListener('click', () => {
        listaWrapper.classList.toggle('lista-oculta');
    });

    // Campo de busca (aciona a cada letra digitada)
    campoBusca.addEventListener('input', renderizarClientes);

    // Filtro de alfabeto (usando delegação de eventos)
    filtroAlfabetoContainer.addEventListener('click', (event) => {
        if (event.target.tagName === 'SPAN') {
            // Remove a classe 'active' de todos
            filtroAlfabetoContainer.querySelectorAll('span').forEach(span => span.classList.remove('active'));
            // Adiciona a classe 'active' ao clicado
            event.target.classList.add('active');

            if (event.target.id === 'filtro-todos') {
                filtroLetraAtiva = '';
            } else {
                filtroLetraAtiva = event.target.dataset.letra;
            }
            renderizarClientes();
        }
    });

    clienteForm.addEventListener('submit', salvarCliente);

    // --- INICIALIZAÇÃO ---
    gerarFiltroAlfabeto();
    carregarClientes();
});