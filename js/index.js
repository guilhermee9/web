// js/index.js - Lógica do App do Cliente

document.addEventListener('DOMContentLoaded', function () {
    const db = firebase.firestore();

    // Referências da Interface
    const stepIdentification = document.getElementById('step-identification');
    const phoneCheckInput = document.getElementById('phone-check');
    const checkBtn = document.getElementById('check-btn');

    const publicForm = document.getElementById('public-agendamento-form');
    const welcomeMsg = document.getElementById('welcome-msg');

    // Referências do Histórico
    const myAppointmentsSection = document.getElementById('my-appointments-section');
    const myAppointmentsList = document.getElementById('my-appointments-list');

    const inputNome = document.getElementById('cliente-nome');
    const inputTelefone = document.getElementById('cliente-telefone');
    const inputEndereco = document.getElementById('cliente-endereco');
    const inputMotivo = document.getElementById('motivo');
    const categoriesContainer = document.getElementById('categories-container');

    const dataInput = document.getElementById('data-agendamento');
    const timeSlotsContainer = document.getElementById('time-slots');
    const messageBox = document.getElementById('message-box');
    const submitBtn = document.getElementById('submit-btn');

    let selectedTimeSlot = null;
    let selectedCategory = null;

    // --- CONFIGURAÇÃO DAS CATEGORIAS ---
    const CATEGORIES = [
        { id: 'cameras', label: 'Câmeras', emoji: '📷' },
        { id: 'redes', label: 'Redes / Wi-Fi', emoji: '🌐' },
        { id: 'cerca', label: 'Cerca Elétrica', emoji: '⚡' },
        { id: 'acesso', label: 'Controle Acesso', emoji: '🔐' },
        { id: 'interfone', label: 'Interfone', emoji: '📞' },
        { id: 'outros', label: 'Outros', emoji: '🛠️' }
    ];

    function renderizarCategorias() {
        if (!categoriesContainer) return;
        categoriesContainer.innerHTML = '';
        CATEGORIES.forEach(cat => {
            const card = document.createElement('div');
            card.className = 'category-card';
            card.innerHTML = `
                <div class="category-emoji">${cat.emoji}</div>
                <div class="category-label">${cat.label}</div>
            `;
            card.addEventListener('click', () => {
                document.querySelectorAll('.category-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                selectedCategory = cat.label;
            });
            categoriesContainer.appendChild(card);
        });
    }

    const PREDEFINED_SLOTS = [
        { id: 's1', label: '09:00 - 11:00', startHour: 9 },
        { id: 's2', label: '13:00 - 15:00', startHour: 13 },
        { id: 's3', label: '16:00 - 18:00', startHour: 16 },
    ];

    // --- MÁSCARA PADRÃO (IDÊNTICA AO CLIENTES.JS) ---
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

    const handlePhoneInput = (e) => {
        e.target.value = aplicarMascaraTelefone(e.target.value);
    };

    if (phoneCheckInput) {
        phoneCheckInput.addEventListener('input', handlePhoneInput);
        // Adiciona suporte ao ENTER para validar
        phoneCheckInput.addEventListener('keypress', function (e) {
            if (e.key === 'Enter') {
                checkBtn.click();
            }
        });
    }
    if (inputTelefone) inputTelefone.addEventListener('input', handlePhoneInput);


    // --- PASSO 1: VERIFICAR TELEFONE E BUSCAR CLIENTE ---
    if (checkBtn) {
        checkBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            const rawPhone = phoneCheckInput.value.replace(/\D/g, "");

            if (rawPhone.length < 10) {
                alert("Por favor, digite um telefone válido com DDD (ex: 11999999999).");
                return;
            }

            // Formata o telefone exatamente como deve estar no banco
            const formattedForDb = aplicarMascaraTelefone(rawPhone);
            console.log("Buscando cliente com telefone:", formattedForDb);

            checkBtn.disabled = true;
            checkBtn.innerHTML = '<span style="font-size:1.2em">⌛</span>'; // Loading simples

            try {
                // 1. Busca cadastro do cliente
                const clientesSnapshot = await db.collection('clientes')
                    .where('telefone', '==', formattedForDb)
                    .limit(1)
                    .get();

                console.log("Resultado da busca:", clientesSnapshot.empty ? "Não encontrado" : "Encontrado");

                // Transição de tela (ocorre independente de encontrar ou não, para permitir cadastro)
                stepIdentification.style.display = 'none';
                publicForm.style.display = 'block';
                inputTelefone.value = formattedForDb;
                renderizarCategorias();

                if (!clientesSnapshot.empty) {
                    // Cliente JÁ EXISTE
                    const cliente = clientesSnapshot.docs[0].data();
                    inputNome.value = cliente.nome || '';
                    inputEndereco.value = cliente.endereco || '';

                    // Mensagem de boas vindas personalizada
                    const primeiroNome = cliente.nome ? cliente.nome.split(' ')[0] : 'Cliente';
                    welcomeMsg.innerHTML = `👋 Olá de novo, <strong>${primeiroNome}</strong>!`;
                    welcomeMsg.style.display = 'block';
                    welcomeMsg.style.backgroundColor = '#d1e7dd'; // Verde claro
                    welcomeMsg.style.color = '#0f5132';
                } else {
                    // Cliente NOVO
                    welcomeMsg.innerHTML = "👋 Olá! Complete seu cadastro abaixo para agendar.";
                    welcomeMsg.style.display = 'block';
                    welcomeMsg.style.backgroundColor = '#e3f2fd'; // Azul claro
                    welcomeMsg.style.color = '#0d47a1';
                    inputNome.focus();
                }

                // 2. Busca Histórico de Solicitações
                carregarMeusAgendamentos(formattedForDb);

            } catch (error) {
                console.error("Erro ao verificar telefone:", error);
                alert("Erro de conexão. Verifique se você está online.");
                // Reseta o botão em caso de erro
                stepIdentification.style.display = 'block';
                publicForm.style.display = 'none';
                checkBtn.disabled = false;
                checkBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';
            }
        });
    }

    // --- FUNÇÃO: CARREGAR MEUS AGENDAMENTOS ---
    async function carregarMeusAgendamentos(telefone) {
        try {
            console.log("Carregando histórico para:", telefone);

            const snapshot = await db.collection('agendamentos')
                .where('clienteTelefone', '==', telefone)
                .orderBy('dataHora', 'desc')
                .limit(5)
                .get();

            if (!snapshot.empty) {
                let html = '';
                snapshot.forEach(doc => {
                    const ag = doc.data();
                    let dataFormatada = "--/--";
                    let horaFormatada = "--:--";

                    if (ag.dataHora && ag.dataHora.toDate) {
                        const dataObj = ag.dataHora.toDate();
                        dataFormatada = dataObj.toLocaleDateString('pt-BR');
                        horaFormatada = dataObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                    }

                    let statusBadge = 'Aguardando';
                    let statusClass = 'status-waiting';

                    if (ag.status === 'Confirmado') {
                        statusBadge = 'Confirmado';
                        statusClass = 'status-confirmed';
                    } else if (ag.status === 'Finalizado') {
                        statusBadge = 'Concluído';
                        statusClass = 'status-done';
                    } else if (ag.status === 'Cancelado') {
                        statusBadge = 'Cancelado';
                        statusClass = 'status-cancelled';
                    }

                    html += `
                        <div class="appointment-card">
                            <div class="app-date">
                                <span class="app-day">${dataFormatada}</span>
                                <span class="app-time">${horaFormatada}</span>
                            </div>
                            <div class="app-info">
                                <span class="app-cat">${ag.categoria || 'Serviço'}</span>
                                <span class="app-status ${statusClass}">${statusBadge}</span>
                            </div>
                        </div>
                    `;
                });
                myAppointmentsList.innerHTML = html;
                myAppointmentsSection.style.display = 'block';
            } else {
                myAppointmentsSection.style.display = 'none';
            }
        } catch (error) {
            console.log("Nota: Histórico não carregou (possível falta de índice composto no Firestore).", error);
            myAppointmentsSection.style.display = 'none';
        }
    }

    // --- PASSO 2: SELEÇÃO DE DATA E HORÁRIO ---
    const setMinDate = () => {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        dataInput.setAttribute('min', `${yyyy}-${mm}-${dd}`);
    };

    if (dataInput) {
        dataInput.addEventListener('change', async () => {
            const selectedDateStr = dataInput.value;
            if (!selectedDateStr) {
                timeSlotsContainer.innerHTML = '<p class="empty-slot-msg">Selecione uma data primeiro.</p>';
                return;
            }

            timeSlotsContainer.innerHTML = '<p class="empty-slot-msg">Verificando disponibilidade...</p>';

            try {
                // Ajuste de fuso horário para garantir o dia correto
                const dataInicio = new Date(selectedDateStr + 'T00:00:00');
                const dataFim = new Date(selectedDateStr + 'T23:59:59');

                const timestampInicio = firebase.firestore.Timestamp.fromDate(dataInicio);
                const timestampFim = firebase.firestore.Timestamp.fromDate(dataFim);

                const query = db.collection('agendamentos')
                    .where('dataHora', '>=', timestampInicio)
                    .where('dataHora', '<=', timestampFim);

                const snapshot = await query.get();

                const horasOcupadas = snapshot.docs.map(doc => {
                    // Proteção caso a dataHora seja inválida
                    return doc.data().dataHora ? doc.data().dataHora.toDate().getHours() : -1;
                });

                renderizarSlots(horasOcupadas);

            } catch (error) {
                console.error("Erro ao verificar horários:", error);
                timeSlotsContainer.innerHTML = '<p style="color: red; text-align:center;">Erro ao verificar horários. Tente novamente.</p>';
            }
        });
    }

    function renderizarSlots(horasOcupadas = []) {
        timeSlotsContainer.innerHTML = '';
        selectedTimeSlot = null;

        PREDEFINED_SLOTS.forEach(slot => {
            const isOcupado = horasOcupadas.includes(slot.startHour);

            const slotDiv = document.createElement('div');
            slotDiv.classList.add('time-slot');
            slotDiv.innerText = slot.label;
            slotDiv.dataset.startHour = slot.startHour;

            if (isOcupado) {
                slotDiv.classList.add('disabled');
                slotDiv.title = "Horário indisponível";
            } else {
                slotDiv.addEventListener('click', () => {
                    document.querySelectorAll('.time-slot').forEach(el => el.classList.remove('selected'));
                    slotDiv.classList.add('selected');
                    selectedTimeSlot = slotDiv;
                });
            }
            timeSlotsContainer.appendChild(slotDiv);
        });
    }

    // --- ENVIO FINAL ---
    if (publicForm) {
        publicForm.addEventListener('submit', async (event) => {
            event.preventDefault();

            if (!selectedCategory) { alert('Por favor, selecione o tipo de serviço (ícones acima).'); return; }
            if (!selectedTimeSlot) { alert('Por favor, selecione um horário disponível.'); return; }

            submitBtn.disabled = true;
            submitBtn.innerText = 'Enviando...';

            try {
                const dataStr = dataInput.value;
                const horaInicio = parseInt(selectedTimeSlot.dataset.startHour);
                const dataAgendamento = new Date(dataStr + 'T00:00:00');
                dataAgendamento.setHours(horaInicio);

                const telefoneFormatado = aplicarMascaraTelefone(inputTelefone.value);

                await db.collection('agendamentos').add({
                    clienteNome: inputNome.value,
                    clienteTelefone: telefoneFormatado,
                    clienteEndereco: inputEndereco.value,
                    categoria: selectedCategory,
                    problema: `[${selectedCategory}] ${inputMotivo.value}`,
                    dataHora: firebase.firestore.Timestamp.fromDate(dataAgendamento),
                    status: 'Pendente-Validacao',
                    criadoEm: firebase.firestore.FieldValue.serverTimestamp()
                });

                publicForm.style.display = 'none';
                document.querySelector('.hero h1').innerText = "Solicitação Enviada!";

                messageBox.innerHTML = `
                    <h3 style="margin-top:0; color: #155724;">Sucesso!</h3>
                    <p>Recebemos seu pedido para <strong>${dataInput.value.split('-').reverse().join('/')}</strong>.</p>
                    <p>Em breve confirmaremos pelo WhatsApp.</p>
                    <button onclick="location.reload()" class="main-action" style="margin-top:15px; width:auto;">Novo Agendamento</button>
                `;
                messageBox.className = 'success';
                messageBox.style.display = 'block';

                carregarMeusAgendamentos(telefoneFormatado);

            } catch (error) {
                console.error("Erro no envio:", error);
                messageBox.innerHTML = 'Erro ao enviar. Tente novamente.';
                messageBox.className = 'error';
                messageBox.style.display = 'block';
                submitBtn.disabled = false;
                submitBtn.innerText = 'Confirmar Solicitação';
            }
        });
    }

    setMinDate();
});