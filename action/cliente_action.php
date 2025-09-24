<?php
// Este arquivo irá processar os dados do formulário de clientes.
// Conectar ao banco de dados, validar os dados e executar as ações de
// cadastrar, editar ou excluir.

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $acao = $_POST['acao'] ?? '';
    $idCliente = $_POST['idCliente'] ?? null;
    $nome = $_POST['nome'] ?? '';
    $telefone = $_POST['telefone'] ?? '';
    $endereco = $_POST['endereco'] ?? '';
    $observacao = $_POST['observacao'] ?? '';

    // Lógica para conectar ao banco de dados (ex: usando PDO ou MySQLi)

    if ($acao == 'cadastrar') {
        // Lógica SQL para INSERT
        echo "Cliente cadastrado com sucesso!";
    } elseif ($acao == 'editar') {
        // Lógica SQL para UPDATE
        echo "Cliente atualizado com sucesso!";
    }
    // Adicionar lógica para excluir e listar
}
