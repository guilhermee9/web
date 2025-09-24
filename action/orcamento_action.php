<?php
// Processa os dados do formulário de orçamento.
if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $idCliente = $_POST['idCliente'] ?? null;
    $dataValidade = $_POST['dataValidade'] ?? '';
    $itensJSON = $_POST['itensJSON'] ?? '[]';

    $itens = json_decode($itensJSON, true);

    // Lógica para salvar o orçamento principal no banco de dados (tabela Orcamento)
    // e depois percorrer o array $itens para salvar cada item (tabela ItemOrcamento),
    // associando-os ao ID do orçamento recém-criado.

    echo "Orçamento gerado com sucesso!";
}
