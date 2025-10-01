// js/visualizar_orcamento.js

document.addEventListener('DOMContentLoaded', function () {

    const db = firebase.firestore();
    let orcamentoData = null; // Guardará os dados do orçamento carregado

    // Função para pegar o ID do orçamento da URL
    const getOrcamentoId = () => {
        const params = new URLSearchParams(window.location.search);
        return params.get('id');
    };

    // Função para carregar e exibir os dados do orçamento
    const carregarDetalhesOrcamento = async (orcamentoId) => {
        if (!orcamentoId) {
            document.body.innerHTML = "<h1>Orçamento não encontrado.</h1>";
            return;
        }

        try {
            const doc = await db.collection('orcamentos').doc(orcamentoId).get();

            if (!doc.exists) {
                document.body.innerHTML = "<h1>Orçamento não existe.</h1>";
                return;
            }

            orcamentoData = doc.data(); // Salva os dados para usar no PDF

            // Preenche as informações do cliente e status
            document.getElementById('data-geracao').innerText = new Date().toLocaleDateString('pt-BR');
            document.getElementById('cliente-nome').innerText = orcamentoData.clienteNome;
            document.getElementById('data-orcamento').innerText = orcamentoData.dataOrcamento.toDate().toLocaleDateString('pt-BR');
            document.getElementById('orcamento-status').innerText = orcamentoData.status;

            // Preenche a tabela de itens
            const itensBody = document.getElementById('itens-orcamento-body');
            let itensHtml = '';
            orcamentoData.itens.forEach(item => {
                const subtotal = item.qtd * item.valorUnitario;
                itensHtml += `
                    <tr>
                        <td>${item.descricao}</td>
                        <td>${item.qtd}</td>
                        <td>${item.valorUnitario.toFixed(2)}</td>
                        <td>${subtotal.toFixed(2)}</td>
                    </tr>
                `;
            });
            itensBody.innerHTML = itensHtml;

            // Preenche Mão de Obra e Total
            document.getElementById('horas-mo').innerText = orcamentoData.maoDeObraHoras || 0;
            document.getElementById('valor-mo').innerText = (orcamentoData.maoDeObraValor || 0).toFixed(2);
            document.getElementById('valor-total').innerText = orcamentoData.valorTotal.toFixed(2);

        } catch (error) {
            console.error("Erro ao carregar orçamento: ", error);
            document.body.innerHTML = "<h1>Erro ao carregar dados.</h1>";
        }
    };

    // Função para gerar o PDF
    const gerarPDF = () => {
        if (!orcamentoData) {
            alert("Os dados do orçamento ainda não foram carregados.");
            return;
        }

        const element = document.getElementById('orcamento-container');
        const opt = {
            margin: 0.5,
            filename: `Orcamento-${orcamentoData.clienteNome.replace(/\s+/g, '-')}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
        };

        // Desabilita o botão para evitar cliques múltiplos
        document.getElementById('gerar-pdf-btn').disabled = true;
        document.getElementById('gerar-pdf-btn').innerText = 'Gerando...';

        html2pdf().set(opt).from(element).save().then(() => {
            // Reabilita o botão após a geração
            document.getElementById('gerar-pdf-btn').disabled = false;
            document.getElementById('gerar-pdf-btn').innerText = 'Gerar PDF';
        });
    };


    // --- INICIALIZAÇÃO ---
    const orcamentoId = getOrcamentoId();
    carregarDetalhesOrcamento(orcamentoId);

    document.getElementById('gerar-pdf-btn').addEventListener('click', gerarPDF);
});