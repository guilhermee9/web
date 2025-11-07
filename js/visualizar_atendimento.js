// js/visualizar_atendimento.js

document.addEventListener('DOMContentLoaded', function () {

    const db = firebase.firestore();
    let atendimentoData = null;
    let atendimentoId = null; // Armazena o ID do documento

    const getAtendimentoId = () => {
        const params = new URLSearchParams(window.location.search);
        return params.get('id');
    };

    const carregarDetalhesAtendimento = async (id) => {
        atendimentoId = id; // Salva o ID para usar no botão de editar
        if (!atendimentoId) {
            document.querySelector('.container').innerHTML = "<h1>Atendimento não encontrado.</h1>";
            return;
        }

        try {
            const doc = await db.collection('atendimentos').doc(atendimentoId).get();
            if (!doc.exists) {
                document.querySelector('.container').innerHTML = "<h1>Atendimento não existe.</h1>";
                return;
            }

            atendimentoData = doc.data();

            // Preenche todos os campos
            document.getElementById('data-geracao').innerText = new Date().toLocaleDateString('pt-BR');
            document.getElementById('cliente-nome').innerText = atendimentoData.clienteNome;
            document.getElementById('data-atendimento').innerText = atendimentoData.dataConclusao.toDate().toLocaleDateString('pt-BR');
            document.getElementById('atendimento-status').innerText = atendimentoData.status;
            document.getElementById('problema-reportado').innerText = atendimentoData.problema || "Não informado";
            document.getElementById('solucao-aplicada').innerText = atendimentoData.solucao || "Não informada";
            document.getElementById('observacoes').innerText = atendimentoData.observacoes || "Nenhuma";

            const itensBody = document.getElementById('itens-atendimento-body');
            let itensHtml = '';
            if (atendimentoData.itens && atendimentoData.itens.length > 0) {
                atendimentoData.itens.forEach(item => {
                    const subtotal = item.qtd * item.valorUnitario;
                    itensHtml += `<tr><td>${item.descricao}</td><td>${item.qtd}</td><td>${item.valorUnitario.toFixed(2)}</td><td>${subtotal.toFixed(2)}</td></tr>`;
                });
            } else {
                itensHtml = '<tr><td colspan="4" style="text-align:center;">Nenhum item utilizado.</td></tr>';
            }
            itensBody.innerHTML = itensHtml;

            document.getElementById('horas-mo').innerText = atendimentoData.maoDeObraHoras || 0;
            document.getElementById('valor-mo').innerText = (atendimentoData.maoDeObraValor || 0).toFixed(2);
            document.getElementById('valor-total').innerText = atendimentoData.valorTotal.toFixed(2);

            const editBtn = document.getElementById('editar-atendimento-btn');
            if (editBtn) {
                editBtn.href = `atendimento.html?atendimentoId=${atendimentoId}`;
            }

        } catch (error) {
            console.error("Erro ao carregar atendimento: ", error);
            document.querySelector('.container').innerHTML = "<h1>Erro ao carregar dados.</h1>";
        }
    };

    // ▼▼▼ FUNÇÃO GERAR PDF MOVIDA PARA DENTRO DO ESCOPO CORRETO ▼▼▼
    const gerarPDF = () => {
        if (!atendimentoData) {
            alert("Os dados do atendimento ainda não foram carregados.");
            return;
        }

        const element = document.getElementById('atendimento-container');
        const opt = {
            margin: 0.5,
            filename: `Atendimento-${atendimentoData.clienteNome.replace(/\s+/g, '-')}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
        };
        const btn = document.getElementById('gerar-pdf-btn');
        btn.disabled = true; btn.innerText = 'Gerando...';
        html2pdf().set(opt).from(element).save().then(() => {
            btn.disabled = false; btn.innerText = 'Gerar PDF';
        });
    };

    // --- INICIALIZAÇÃO ---
    const id = getAtendimentoId();
    carregarDetalhesAtendimento(id);
    document.getElementById('gerar-pdf-btn').addEventListener('click', gerarPDF);
});