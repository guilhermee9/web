// js/clientes.js (Com Máscara de Telefone, Padronização, Cards Otimizados e Olhinho do Cofre)

document.addEventListener('DOMContentLoaded', function () {

    const db = firebase.firestore();
    const clientesCollection = db.collection('clientes');
    const clienteForm = document.getElementById('cliente-form');
    const toggleFormBtn = document.getElementById('toggle-form-btn');
    const formWrapper = document.getElementById('form-cliente-wrapper');
    const clientListContainer = document.getElementById('client-list-container');
    const toggleListBtn = document.getElementById('toggle-list-btn');
    const listaWrapper = document.getElementById('lista-clientes-wrapper');
    const campoBusca = document.getElementById('campo-busca');
    const filtroAlfabetoContainer = document.getElementById('filtro-alfabeto');
    const inputTelefone = document.getElementById('telefone');
    const btnToggleCofre = document.getElementById('btn-toggle-cofre');
    const textareaCofre = document.getElementById('observacao');

    let todosClientes = [];
    let filtroLetraAtiva = '';

    // --- OLHINHO DO COFRE DE DADOS TÉCNICOS ---
    if (btnToggleCofre && textareaCofre) {
        btnToggleCofre.addEventListener('click', () => {
            const estaOculto = textareaCofre.classList.toggle('cofre-oculto');
            btnToggleCofre.innerHTML = estaOculto
                ? '<i class="fas fa-eye-slash"></i> Mostrar'
                : '<i class="fas fa-eye"></i> Ocultar';
        });
    }

    // --- MÁSCARA DE TELEFONE ---
    const aplicarMascaraTelefone = (valor) => {
        let v = valor.replace(/\D/g, "").substring(0, 11);
        if (v.length > 10) v = v.replace(/^(\d\d)(\d{5})(\d{4}).*/, "($1) $2-$3");
        else if (v.length > 5) v = v.replace(/^(\d\d)(\d{4})(\d{0,4}).*/, "($1) $2-$3");
        else if (v.length > 2) v = v.replace(/^(\d\d)(\d{0,5}).*/, "($1) $2");
        else v = v.replace(/^(\d*)/, "($1");
        return v;
    };

    if (inputTelefone) {
        inputTelefone.addEventListener('input', (e) => {
            e.target.value = aplicarMascaraTelefone(e.target.value);
        });
    }

    // --- FUNÇÕES PRINCIPAIS ---
    const renderizarClientes = () => {
        const termoBusca = campoBusca.value.toLowerCase();
        const clientesFiltrados = todosClientes.filter(cliente => {
            const correspondeLetra = filtroLetraAtiva ? cliente.nome.toLowerCase().startsWith(filtroLetraAtiva) : true;
            const correspondeBusca = termoBusca ?
                cliente.nome.toLowerCase().includes(termoBusca) || (cliente.telefone && cliente.telefone.includes(termoBusca))
                : true;
            return correspondeLetra && correspondeBusca;
        });

        let html = '';
        if (clientesFiltrados.length === 0) {
            html = '<p style="text-align:center; color:#64748b; padding:15px;">Nenhum cliente encontrado.</p>';
        } else {
            clientesFiltrados.forEach(cliente => {
                html += `
                    <div class="cliente-card" data-id="${cliente.id}">
                        <div class="cliente-nome">${cliente.nome}</div>

                        ${cliente.telefone ? `
                            <div class="cliente-dado">
                                <i class="fas fa-phone"></i>
                                <span>${cliente.telefone}</span>
                            </div>
                        ` : ''}

                        ${cliente.endereco ? `
                            <div class="cliente-dado">
                                <i class="fas fa-map-marker-alt"></i>
                                <span>${cliente.endereco}</span>
                            </div>
                        ` : ''}

                        ${cliente.observacao ? `
                            <div class="cliente-dado cliente-obs">
                                <i class="fas fa-sticky-note"></i>
                                <span>${cliente.observacao}</span>
                            </div>
                        ` : ''}

                        <div class="cliente-acoes">
                            <button onclick="editarCliente('${cliente.id}')" class="btn btn-secondary btn-sm">
                                <i class="fas fa-edit"></i> Editar
                            </button>
                            <button onclick="excluirCliente('${cliente.id}')" class="btn btn-danger btn-sm">
                                <i class="fas fa-trash"></i> Excluir
                            </button>
                        </div>
                    </div>
                `;
            });
        }
        clientListContainer.innerHTML = html;
    };

    const carregarClientes = async () => {
        try {
            const snapshot = await clientesCollection.orderBy('nome').get();
            todosClientes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            renderizarClientes();
        } catch (error) {
            console.error("Erro ao carregar clientes: ", error);
        }
    };

    const salvarCliente = async (event) => {
        event.preventDefault();
        const id = document.getElementById('idCliente').value;
        const nome = document.getElementById('nome').value;
        // Aplica a formatação forçada ao salvar
        const telefone = aplicarMascaraTelefone(document.getElementById('telefone').value);
        const endereco = document.getElementById('endereco').value;
        const observacao = document.getElementById('observacao').value;

        const clienteData = { nome, telefone, endereco, observacao };

        try {
            if (id) {
                await clientesCollection.doc(id).update(clienteData);
                alert('Cliente atualizado com sucesso!');
            } else {
                await clientesCollection.add(clienteData);
                alert('Cliente salvo com sucesso!');
            }
            clienteForm.reset();
            document.getElementById('idCliente').value = '';
            if (textareaCofre && btnToggleCofre) {
                textareaCofre.classList.add('cofre-oculto');
                btnToggleCofre.innerHTML = '<i class="fas fa-eye-slash"></i> Mostrar';
            }
            formWrapper.classList.add('lista-oculta');
            await carregarClientes();
        } catch (error) {
            console.error("Erro ao salvar cliente: ", error);
            alert("Ocorreu um erro ao salvar o cliente.");
        }
    };

    window.editarCliente = (id) => {
        formWrapper.classList.remove('lista-oculta');
        const cliente = todosClientes.find(c => c.id === id);
        if (cliente) {
            document.getElementById('idCliente').value = cliente.id;
            document.getElementById('nome').value = cliente.nome || '';
            document.getElementById('telefone').value = cliente.telefone || '';
            document.getElementById('endereco').value = cliente.endereco || '';
            document.getElementById('observacao').value = cliente.observacao || '';
            if (textareaCofre && btnToggleCofre) {
                textareaCofre.classList.add('cofre-oculto');
                btnToggleCofre.innerHTML = '<i class="fas fa-eye-slash"></i> Mostrar';
            }
            window.scrollTo(0, 0);
        }
    };

    window.excluirCliente = async (id) => {
        if (confirm('Tem certeza que deseja excluir este cliente?')) {
            try {
                await clientesCollection.doc(id).delete();
                alert('Cliente excluído com sucesso!');
                await carregarClientes();
            } catch (error) {
                console.error("Erro ao excluir cliente: ", error);
            }
        }
    };

    const gerarFiltroAlfabeto = () => {
        let html = '<span id="filtro-todos" class="active">Todos</span>';
        for (let i = 65; i <= 90; i++) {
            const letra = String.fromCharCode(i);
            html += `<span data-letra="${letra.toLowerCase()}">${letra}</span>`;
        }
        filtroAlfabetoContainer.innerHTML = html;
    };

    toggleFormBtn.addEventListener('click', () => { formWrapper.classList.toggle('lista-oculta'); });
    toggleListBtn.addEventListener('click', () => { listaWrapper.classList.toggle('lista-oculta'); });
    campoBusca.addEventListener('input', renderizarClientes);
    filtroAlfabetoContainer.addEventListener('click', (event) => {
        if (event.target.tagName === 'SPAN') {
            filtroAlfabetoContainer.querySelectorAll('span').forEach(span => span.classList.remove('active'));
            event.target.classList.add('active');
            filtroLetraAtiva = (event.target.id === 'filtro-todos') ? '' : event.target.dataset.letra;
            renderizarClientes();
        }
    });
    clienteForm.addEventListener('submit', salvarCliente);

    gerarFiltroAlfabeto();
    carregarClientes();
});