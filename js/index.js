// js/index.js - Lógica para a página pública de agendamento

document.addEventListener('DOMContentLoaded', function () {
    const db = firebase.firestore();

    // Referências do Formulário
    const publicForm = document.getElementById('public-agendamento-form');
    const dataInput = document.getElementById('data-agendamento');
    const timeSlotsContainer = document.getElementById('time-slots');
    const messageBox = document.getElementById('message-box');
    const submitBtn = document.getElementById('submit-btn');

    let selectedTimeSlot = null; // Guarda o elemento 'div' do slot selecionado

    // Horários pré-definidos. A hora de início é a que será salva no banco.
    const PREDEFINED_SLOTS = [
        { id: 's1', label: '09:00 - 11:00', startHour: 9 },
        { id: 's2', label: '13:00 - 15:00', startHour: 13 },
        { id: 's3', label: '16:00 - 18:00', startHour: 16 },
    ];

    // 1. OUVINTE DO CAMPO DE DATA (A parte mais importante)
    dataInput.addEventListener('change', async () => {
        const selectedDateStr = dataInput.value;
        if (!selectedDateStr) {
            timeSlotsContainer.innerHTML = '<p>Por favor, selecione uma data.</p>';
            return;
        }

        timeSlotsContainer.innerHTML = '<p>Verificando horários...</p>';

        try {
            // Calcula o início e o fim do dia selecionado
            const dataSelecionada = new Date(selectedDateStr + 'T00:00:00-03:00'); // Fuso -03:00 (Brasil)
            const inicioDoDia = firebase.firestore.Timestamp.fromDate(dataSelecionada);

            const fimDoDia = new Date(dataSelecionada);
            fimDoDia.setDate(fimDoDia.getDate() + 1);
            const fimDoDiaTimestamp = firebase.firestore.Timestamp.fromDate(fimDoDia);

            // Busca no Firestore por agendamentos NAQUELE dia
            const query = db.collection('agendamentos')
                .where('dataHora', '>=', inicioDoDia)
                .where('dataHora', '<', fimDoDiaTimestamp);

            const snapshot = await query.get();

            // Cria um array com as horas de início que já estão ocupadas
            const horasOcupadas = snapshot.docs.map(doc => {
                return doc.data().dataHora.toDate().getHours();
            });

            renderizarSlots(horasOcupadas);

        } catch (error) {
            console.error("Erro ao verificar horários: ", error);
            timeSlotsContainer.innerHTML = '<p style="color: red;">Erro ao verificar horários. Tente novamente.</p>';
        }
    });

    // 2. FUNÇÃO PARA RENDERIZAR AS "CAIXINHAS" DE HORÁRIO
    function renderizarSlots(horasOcupadas = []) {
        timeSlotsContainer.innerHTML = '';
        selectedTimeSlot = null; // Reseta a seleção

        PREDEFINED_SLOTS.forEach(slot => {
            const isOcupado = horasOcupadas.includes(slot.startHour);

            const slotDiv = document.createElement('div');
            slotDiv.classList.add('time-slot');
            slotDiv.innerText = slot.label;
            slotDiv.dataset.startHour = slot.startHour; // Guarda a hora de início

            if (isOcupado) {
                slotDiv.classList.add('disabled');
            } else {
                slotDiv.addEventListener('click', () => {
                    // Remove a seleção de outros slots
                    timeSlotsContainer.querySelectorAll('.time-slot').forEach(el => el.classList.remove('selected'));
                    // Adiciona a seleção a este
                    slotDiv.classList.add('selected');
                    selectedTimeSlot = slotDiv;
                });
            }
            timeSlotsContainer.appendChild(slotDiv);
        });
    }

    // 3. OUVINTE DO ENVIO DO FORMULÁRIO
    publicForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (!selectedTimeSlot) {
            alert('Por favor, selecione um horário disponível.');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerText = 'Enviando...';

        try {
            // Pega os dados do formulário
            const nome = document.getElementById('cliente-nome').value;
            const telefone = document.getElementById('cliente-telefone').value;
            const endereco = document.getElementById('cliente-endereco').value;
            const motivo = document.getElementById('motivo').value;
            const data = dataInput.value;
            const horaInicio = parseInt(selectedTimeSlot.dataset.startHour);

            // Monta o objeto Date completo
            const [ano, mes, dia] = data.split('-');
            const dataHoraCompleta = new Date(ano, mes - 1, dia, horaInicio);

            // Salva no Firestore
            await db.collection('agendamentos').add({
                // Dados do cliente (sem ID, para validação do admin)
                clienteNome: nome,
                clienteTelefone: telefone,
                clienteEndereco: endereco,

                // Dados do agendamento
                problema: motivo,
                dataHora: firebase.firestore.Timestamp.fromDate(dataHoraCompleta),
                status: 'Pendente-Validacao', // Status especial para o admin

                criadoEm: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Sucesso
            publicForm.style.display = 'none';
            messageBox.innerHTML = `Obrigado, ${nome}! Seu agendamento foi solicitado com sucesso. Entraremos em contato em breve.`;
            messageBox.className = 'success';
            messageBox.style.display = 'block';

        } catch (error) {
            console.error("Erro ao salvar agendamento: ", error);
            messageBox.innerHTML = 'Houve um erro ao enviar sua solicitação. Tente novamente.';
            messageBox.className = 'error';
            messageBox.style.display = 'block';
            submitBtn.disabled = false;
            submitBtn.innerText = 'Solicitar Agendamento';
        }
    });

});