// js/atendimento.js

document.addEventListener('DOMContentLoaded', function () {
    const db = firebase.firestore();

    // Referências do formulário de atendimento
    const atendimentoForm = document.getElementById('atendimento-form');
    const selectCatalogo = document.getElementById('select-catalogo');
    const addItemBtn = document.getElementById('add-item-btn');
    const itensAtendimentoBody = document.getElementById('itens-atendimento-body');
    const valorTotalSpan = document.getElementById('valorTotal');
    const horasMoInput = document.getElementById('horas-mo');
    const valorMoInput = document.getElementById('valor-mo');

    let catalogoItens = [];
    let itensDoAtendimento = [];
    let agendamentoOriginal = {}; // Para guardar os dados do agendamento

    // --- CARREGAMENTO INICIAL ---

    // Pega o ID do agendamento da URL
    const getAgendamentoId = () => {
        const params = new URLSearchParams(window.location.search);
        return params.get('agendamentoId');
    };

    // Carrega os dados do agendamento e preenche a tela
    const carregarDadosAgendamento = async (agendamentoId) => {
        if (!agendamentoId) {
            document.querySelector('.container').innerHTML = "<h1>Agendamento não especificado.</h1>";
            return;
        }

        try {
            const doc = await db.collection('agendamentos').doc(agendamentoId).get();
            if (!doc.exists) {
                document.querySelector('.container').innerHTML = "<h1>Agendamento não encontrado.</h1>";
                return;
            }

            agendamentoOriginal = { id: doc.id, ...doc.data() };

            // Preenche os campos fixos
            document.getElementById('cliente-nome').innerText = agendamentoOriginal.clienteNome;
            document.getElementById('problema-reportado').innerText = agendamentoOriginal.problema;
            document.getElementById('agendamentoId').value = agendamentoOriginal.id;
            document.getElementById('clienteId').value = agendamentoOriginal.clienteId;
        } catch (error) {
            console.error("Erro ao carregar dados do agendamento: ", error);
        }
    };

    // Lógica para adicionar itens, mão de obra e calcular total (reutilizada de orcamento.js)
    const carregarCatalogo = async () => { /* ... código idêntico ao de orcamento.js ... */ };
    const atualizarTotal = () => { /* ... código idêntico ao de orcamento.js ... */ };
    const renderizarTabelaItens = () => { /* ... código idêntico ao de orcamento.js ... */ };
    const adicionarItem = () => { /* ... código idêntico ao de orcamento.js ... */ };
    window.removerItem = (index) => { itensDoAtendimento.splice(index, 1); renderizarTabelaItens(); };


    // --- FUNÇÃO PRINCIPAL: SALVAR ATENDIMENTO ---
    const salvarAtendimento = async (event) => {
        event.preventDefault();

        const atendimentoData = {
            // Dados do formulário
            solucao: document.getElementById('solucao').value,
            observacoes: document.getElementById('observacoes').value,
            status: document.getElementById('status-atendimento').value,
            maoDeObraHoras: parseFloat(horasMoInput.value) || 0,
            maoDeObraValor: parseFloat(valorMoInput.value) || 0,
            valorTotal: parseFloat(valorTotalSpan.innerText) || 0,
            itens: itensDoAtendimento,
            // Dados herdados do agendamento
            agendamentoId: agendamentoOriginal.id,
            clienteId: agendamentoOriginal.clienteId,
            clienteNome: agendamentoOriginal.clienteNome,
            // Datas
            dataConclusao: firebase.firestore.FieldValue.serverTimestamp(),
        };

        try {
            // 1. Salva o novo documento na coleção "atendimentos"
            await db.collection('atendimentos').add(atendimentoData);

            // 2. Atualiza o status do agendamento original para "Finalizado"
            await db.collection('agendamentos').doc(agendamentoOriginal.id).update({
                status: 'Finalizado'
            });

            alert('Atendimento finalizado e salvo com sucesso!');
            atendimentoForm.reset();
            itensDoAtendimento = [];
            renderizarTabelaItens();
            // Desabilita o botão para evitar envio duplo
            atendimentoForm.querySelector('button[type="submit"]').disabled = true;

        } catch (error) {
            console.error("Erro ao finalizar atendimento: ", error);
            alert('Ocorreu um erro ao salvar o atendimento.');
        }
    };


    // --- EVENT LISTENERS E INICIALIZAÇÃO ---
    atendimentoForm.addEventListener('submit', salvarAtendimento);
    addItemBtn.addEventListener('click', adicionarItem);
    horasMoInput.addEventListener('input', atualizarTotal);
    valorMoInput.addEventListener('input', atualizarTotal);

    const agendamentoId = getAgendamentoId();
    carregarDadosAgendamento(agendamentoId);
    carregarCatalogo();
});


// PARA GARANTIR, COLE ESTE BLOCO ABAIXO DO CÓDIGO ACIMA, DENTRO DO MESMO ARQUIVO JS,
// SUBSTITUINDO AS FUNÇÕES COMENTADAS (/*...código idêntico...*/)
const carregarCatalogo = async () => { try { const snapshot = await db.collection('catalogo').orderBy('descricao').get(); selectCatalogo.innerHTML = '<option value="">Selecione um item</option>'; catalogoItens = []; snapshot.forEach(doc => { const item = doc.data(); item.id = doc.id; catalogoItens.push(item); const preco = item.precoSugerido ? parseFloat(item.precoSugerido).toFixed(2) : '0.00'; selectCatalogo.innerHTML += `<option value="${doc.id}">${item.descricao} - R$ ${preco}</option>`; }); } catch (error) { console.error("Erro ao carregar catálogo: ", error); selectCatalogo.innerHTML = '<option value="">Erro ao carregar</option>'; } };
const atualizarTotal = () => { const totalItens = itensDoAtendimento.reduce((sum, item) => sum + (item.qtd * item.valorUnitario), 0); const valorMaoDeObra = parseFloat(valorMoInput.value) || 0; const totalGeral = totalItens + valorMaoDeObra; valorTotalSpan.innerText = totalGeral.toFixed(2); };
const renderizarTabelaItens = () => { itensAtendimentoBody.innerHTML = ''; itensDoAtendimento.forEach((item, index) => { const subtotal = item.qtd * item.valorUnitario; const tr = `<tr><td>${item.descricao}</td><td>${item.qtd}</td><td>${item.valorUnitario.toFixed(2)}</td><td>${subtotal.toFixed(2)}</td><td><button type="button" onclick="removerItem(${index})" class="item-actions" style="background-color: #dc3545;">Remover</button></td></tr>`; itensAtendimentoBody.innerHTML += tr; }); atualizarTotal(); };
const adicionarItem = () => { const itemId = selectCatalogo.value; const quantidade = parseFloat(document.getElementById('quantidade').value); if (!itemId || !quantidade || quantidade <= 0) { alert('Selecione um item e especifique a quantidade.'); return; } const itemDoCatalogo = catalogoItens.find(item => item.id === itemId); const item = { id: itemDoCatalogo.id, descricao: itemDoCatalogo.descricao, qtd: quantidade, valorUnitario: parseFloat(itemDoCatalogo.precoSugerido) || 0 }; itensDoAtendimento.push(item); renderizarTabelaItens(); };