// js/index.js - Lógica do Agendamento Público

document.addEventListener('DOMContentLoaded', function () {
    const db = firebase.firestore();

    // Referências do DOM
    const publicForm = document.getElementById('public-agendamento-form');
    const btnBuscar = document.getElementById('btn-buscar-cliente');
    const inputTelefone = document.getElementById('cliente-telefone');
    const inputNome = document.getElementById('cliente-nome');
    const inputEndereco = document.getElementById('cliente-endereco');
    const inputMotivo = document.getElementById('motivo');
    const selectCategoria = document.getElementById('categoria-servico');
    const dataInput = document.getElementById('data-agendamento');
    const timeSlotsContainer = document.getElementById('time-slots');
    const messageBox = document.getElementById('message-box');
    const submitBtn = document.getElementById('submit-btn');
    const historicoContainer = document.getElementById('historico-container');
    const historicoLista = document.getElementById('historico-lista');

    let selectedTimeSlot = null;
    let clienteIdEncontrado = null; // Armazena o ID se o cliente for encontrado

<<<<<<< HEAD

=======
    // --- MÁSCARA DE TELEFONE ---
>>>>>>> 17411223dff1ffc4c8bf0dff18b2dde18e32ae5c
    const aplicarMascaraTelefone = (valor) => {
        if (!valor) return "";
        let v = valor.replace(/\D/g, "").substring(0, 11);
        if (v.length > 10) {
            v = v.replace(/^(\d\d)(\d{5})(\d{4}).*/, "($1) $2-$3");
        } else if (v.length > 5) {
            v = v.replace(/^(\d\d)(\d{4})(\d{0,4}).*/, "($1) $2-$3");
        } else if (v.length > 2) {
            v = v.replace(/^(\d\d)(\d{0,5}).*/, "($1) $2");
        } else {
            v = v.replace(/^(\d*)/, "($1");
        }
        return v;
    };

    inputTelefone.addEventListener('input', (e) => {
        e.target.value = aplicarMascaraTelefone(e.target.value);
    });

    // --- BUSCA DE CLIENTE E HISTÓRICO ---
    btnBuscar.addEventListener('click', async () => {
        const telefone = inputTelefone.value;
        if (telefone.length < 14) { // (xx) 9xxxx-xxxx
            alert('Por favor, digite um telefone válido.');
            return;
        }

        btnBuscar.disabled = true;
        btnBuscar.innerText = 'Buscando...';
        historicoContainer.style.display = 'none';
        historicoLista.innerHTML = '';
        clienteIdEncontrado = null;

        try {
            // 1. Buscar Cliente
            const clientesRef = db.collection('clientes');
            const snapshot = await clientesRef.where('telefone', '==', telefone).get();

            if (!snapshot.empty) {
                const clienteDoc = snapshot.docs[0];
                const cliente = clienteDoc.data();
                clienteIdEncontrado = clienteDoc.id;

                // Preencher campos
                inputNome.value = cliente.nome || '';
                inputEndereco.value = cliente.endereco || '';

                // 2. Buscar Histórico (Atendimentos + Agendamentos)
                await buscarHistorico(clienteIdEncontrado, telefone);
            } else {
                alert('Cliente não encontrado. Por favor, preencha seus dados.');
                inputNome.value = '';
                inputEndereco.value = '';
                inputNome.focus();
            }

        } catch (error) {
            console.error("Erro ao buscar cliente:", error);
<<<<<<< HEAD
            alert('Erro ao buscar cliente: ' + error.message);
=======
            alert('Erro ao buscar cliente. Tente novamente.');
>>>>>>> 17411223dff1ffc4c8bf0dff18b2dde18e32ae5c
        } finally {
            btnBuscar.disabled = false;
            btnBuscar.innerText = 'Buscar';
        }
    });

    async function buscarHistorico(clienteId, telefone) {
        try {
            const historico = [];

            // Buscar Atendimentos (Concluídos)
            const atendimentosRef = db.collection('atendimentos');
            // Nota: Ordenação feita no cliente para evitar erro de índice composto
            const atendimentosSnapshot = await atendimentosRef
                .where('clienteId', '==', clienteId)
                .get();

            atendimentosSnapshot.forEach(doc => {
                const dados = doc.data();
                historico.push({
                    tipo: 'Atendimento',
                    data: dados.dataConclusao ? dados.dataConclusao.toDate() : null,
                    descricao: dados.problema || 'Sem descrição',
                    status: 'Concluído'
                });
            });

            // Buscar Agendamentos (Pendentes/Futuros) - Fallback por telefone se ID não estiver salvo
            const agendamentosRef = db.collection('agendamentos');
            const agendamentosSnapshot = await agendamentosRef
                .where('clienteTelefone', '==', telefone)
                .get();

            agendamentosSnapshot.forEach(doc => {
                const dados = doc.data();
                historico.push({
                    tipo: 'Agendamento',
                    data: dados.dataHora ? dados.dataHora.toDate() : null,
                    descricao: dados.categoria ? `[${dados.categoria}] ${dados.problema}` : dados.problema,
                    status: dados.status || 'Pendente'
                });
            });

            // Ordenar por data (mais recente primeiro)
            historico.sort((a, b) => {
                if (!a.data) return 1;
                if (!b.data) return -1;
                return b.data - a.data;
            });

            // Exibir top 3
            if (historico.length > 0) {
                historico.slice(0, 3).forEach(item => {
                    const div = document.createElement('div');
                    div.className = 'historico-item';
                    const dataStr = item.data ? item.data.toLocaleDateString('pt-BR') : 'Data desc.';
                    div.innerHTML = `
                        <span class="historico-data">${item.tipo} - ${dataStr} (${item.status})</span>
                        <div>${item.descricao}</div>
                    `;
                    historicoLista.appendChild(div);
                });
                historicoContainer.style.display = 'block';
            }

        } catch (error) {
            console.error("Erro ao buscar histórico:", error);
        }
    }


    // --- SELEÇÃO DE DATA E HORÁRIO ---
    const PREDEFINED_SLOTS = [
        { id: 's1', label: '09:00 - 11:00', startHour: 9 },
        { id: 's2', label: '13:00 - 15:00', startHour: 13 },
        { id: 's3', label: '16:00 - 18:00', startHour: 16 },
    ];

    // Definir data mínima como hoje
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dataInput.setAttribute('min', `${yyyy}-${mm}-${dd}`);

    dataInput.addEventListener('change', async () => {
        const selectedDateStr = dataInput.value;
        if (!selectedDateStr) {
            timeSlotsContainer.innerHTML = '<p style="grid-column: 1 / -1; color: #777;">Selecione uma data primeiro.</p>';
            return;
        }

        timeSlotsContainer.innerHTML = '<p style="grid-column: 1 / -1;">Verificando disponibilidade...</p>';

        try {
            const dataInicio = new Date(selectedDateStr + 'T00:00:00');
            const dataFim = new Date(selectedDateStr + 'T23:59:59');

            const timestampInicio = firebase.firestore.Timestamp.fromDate(dataInicio);
            const timestampFim = firebase.firestore.Timestamp.fromDate(dataFim);

            const query = db.collection('agendamentos')
                .where('dataHora', '>=', timestampInicio)
                .where('dataHora', '<=', timestampFim);

            const snapshot = await query.get();
            const horasOcupadas = snapshot.docs.map(doc => {
                return doc.data().dataHora ? doc.data().dataHora.toDate().getHours() : -1;
            });

            renderizarSlots(horasOcupadas);

        } catch (error) {
            console.error("Erro ao verificar horários:", error);
            timeSlotsContainer.innerHTML = '<p style="color: red;">Erro ao verificar horários.</p>';
        }
    });

    function renderizarSlots(horasOcupadas) {
        timeSlotsContainer.innerHTML = '';
        selectedTimeSlot = null;

        PREDEFINED_SLOTS.forEach(slot => {
            const isOcupado = horasOcupadas.includes(slot.startHour);
            const slotDiv = document.createElement('div');
            slotDiv.className = 'time-slot';
            if (isOcupado) {
                slotDiv.classList.add('disabled');
                slotDiv.innerText = `${slot.label} (Ocupado)`;
            } else {
                slotDiv.innerText = slot.label;
                slotDiv.addEventListener('click', () => {
                    document.querySelectorAll('.time-slot').forEach(el => el.classList.remove('selected'));
                    slotDiv.classList.add('selected');
                    selectedTimeSlot = slot;
                });
            }
            timeSlotsContainer.appendChild(slotDiv);
        });
    }

    // --- ENVIO DO FORMULÁRIO ---
    publicForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!selectedTimeSlot) {
            alert('Por favor, selecione um horário.');
            return;
        }

        const categoria = selectCategoria.value;
        if (!categoria) {
            alert('Por favor, selecione uma categoria de serviço.');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerText = 'Enviando...';

        try {
            const dataStr = dataInput.value;
            const dataAgendamento = new Date(dataStr + 'T00:00:00');
            dataAgendamento.setHours(selectedTimeSlot.startHour);

            const agendamentoData = {
                clienteNome: inputNome.value,
                clienteTelefone: inputTelefone.value,
                clienteEndereco: inputEndereco.value,
                motivo: inputMotivo.value, // Mantendo compatibilidade
                problema: inputMotivo.value, // Campo usado no painel
                categoria: categoria,
                dataHora: firebase.firestore.Timestamp.fromDate(dataAgendamento),
                status: 'Pendente',
                criadoEm: firebase.firestore.FieldValue.serverTimestamp()
            };

            // Se identificou cliente, salva o ID
            if (clienteIdEncontrado) {
                agendamentoData.clienteId = clienteIdEncontrado;
            }

            await db.collection('agendamentos').add(agendamentoData);

            publicForm.reset();
            historicoContainer.style.display = 'none';
            timeSlotsContainer.innerHTML = '<p style="grid-column: 1 / -1; color: #777;">Selecione uma data para ver os horários.</p>';

            messageBox.className = 'success'; // Requer estilo CSS para .success
            messageBox.style.display = 'block';
            messageBox.style.backgroundColor = '#d4edda';
            messageBox.style.color = '#155724';
            messageBox.style.padding = '15px';
            messageBox.style.borderRadius = '5px';
            messageBox.style.marginTop = '20px';
            messageBox.innerHTML = `
                <h3>Solicitação Enviada com Sucesso!</h3>
                <p>Agendado para: <strong>${dataStr.split('-').reverse().join('/')} às ${selectedTimeSlot.label}</strong></p>
                <p>Entraremos em contato para confirmar.</p>
            `;

            // Ocultar formulário após sucesso
            publicForm.style.display = 'none';

        } catch (error) {
            console.error("Erro ao salvar agendamento:", error);
            alert('Erro ao enviar solicitação. Tente novamente.');
            submitBtn.disabled = false;
            submitBtn.innerText = 'Solicitar Agendamento';
        }
    });
});