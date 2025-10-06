// js/catalogo.js

document.addEventListener('DOMContentLoaded', function () {

    // --- REFERÊNCIAS DO DOM E FIREBASE ---
    const db = firebase.firestore();
    const catalogoCollection = db.collection('catalogo');
    const catalogoForm = document.getElementById('catalogo-form');
    const itemListContainer = document.getElementById('item-list-container');

    // --- FUNÇÕES PRINCIPAIS (MÉTODOS DO DIAGRAMA) ---

    /**
     * Função para listar todos os itens do catálogo
     * Corresponde ao método: listarTodos()
     */
    const carregarItens = async () => {
        try {
            const snapshot = await catalogoCollection.orderBy('descricao').get();
            let html = '';
            if (snapshot.empty) {
                html = '<p>Nenhum item cadastrado no catálogo.</p>';
            } else {
                snapshot.forEach(doc => {
                    const item = doc.data();
                    const preco = (item.precoSugerido || 0).toFixed(2);

                    // ▼▼▼ NOVA ESTRUTURA DE CARD APLICADA AQUI ▼▼▼
                    html += `
                    <div class="catalogo-item-card">
                        <div class="item-info">
                            <span class="descricao">${item.descricao}</span>
                            <span class="preco">R$ ${preco}</span>
                        </div>
                        <div class="item-actions-row">
                            <button onclick="editarItem('${doc.id}')" class="item-actions" style="background-color: #28a745;">Editar</button>
                            <button onclick="excluirItem('${doc.id}')" class="item-actions" style="background-color: #dc3545;">Excluir</button>
                        </div>
                    </div>
                `;
                });
            }
            itemListContainer.innerHTML = html;
        } catch (error) {
            console.error("Erro ao carregar itens do catálogo: ", error);
        }
    };

    /**
     * Função para salvar (criar um novo item ou atualizar um existente)
     * Corresponde aos métodos: cadastrar() e parte de editar()
     */
    const salvarItem = async (event) => {
        event.preventDefault();

        const id = document.getElementById('idCatalogoItem').value;
        const descricao = document.getElementById('descricao').value;
        const precoSugerido = parseFloat(document.getElementById('precoSugerido').value);

        if (!descricao || isNaN(precoSugerido)) {
            alert("Por favor, preencha todos os campos corretamente.");
            return;
        }

        const itemData = {
            descricao,
            precoSugerido
        };

        try {
            if (id) {
                // Atualiza (Edita) um item existente
                await catalogoCollection.doc(id).update(itemData);
                alert('Item atualizado com sucesso!');
            } else {
                // Adiciona (Cadastra) um novo item
                await catalogoCollection.add(itemData);
                alert('Item cadastrado com sucesso!');
            }
            catalogoForm.reset();
            document.getElementById('idCatalogoItem').value = ''; // Limpa o ID oculto
            await carregarItens(); // Atualiza a lista na tela
        } catch (error) {
            console.error("Erro ao salvar item: ", error);
            alert("Ocorreu um erro ao salvar o item.");
        }
    };

    /**
     * Prepara o formulário para edição de um item
     * Corresponde ao método: editar()
     */
    window.editarItem = async (id) => {
        try {
            const doc = await catalogoCollection.doc(id).get();
            if (doc.exists) {
                const item = doc.data();
                document.getElementById('idCatalogoItem').value = id;
                document.getElementById('descricao').value = item.descricao;
                document.getElementById('precoSugerido').value = item.precoSugerido;

                // Rola a tela para o topo para que o usuário veja o formulário preenchido
                window.scrollTo(0, 0);
            } else {
                console.log("Nenhum item encontrado com este ID!");
            }
        } catch (error) {
            console.error("Erro ao buscar item para edição: ", error);
        }
    };

    /**
     * Exclui um item do catálogo
     * Corresponde ao método: excluir()
     */
    window.excluirItem = async (id) => {
        if (confirm('Tem certeza que deseja excluir este item do catálogo?')) {
            try {
                await catalogoCollection.doc(id).delete();
                alert('Item excluído com sucesso!');
                await carregarItens(); // Atualiza a lista na tela
            } catch (error) {
                console.error("Erro ao excluir item: ", error);
                alert("Ocorreu um erro ao excluir o item.");
            }
        }
    };

    // --- EVENT LISTENERS ---
    catalogoForm.addEventListener('submit', salvarItem);

    // --- INICIALIZAÇÃO ---
    carregarItens(); // Carrega a lista de itens assim que a página é aberta
});