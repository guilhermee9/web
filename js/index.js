document.addEventListener('DOMContentLoaded', function () {
    const db = firebase.firestore();

    // --- Referências do DOM ---
    const form = document.getElementById('agendamento-form');
    const step1 = document.getElementById('step-1');
    const step2 = document.getElementById('step-2');

    // Cards principas de navegação de fluxo
    const cardSolicitacao = document.getElementById('card-solicitacao');
    const cardConfirmacao = document.getElementById('card-confirmacao');

    // Inputs Passo 1
    const inputTelefone = document.getElementById('cliente-telefone');
    const btnVerificar = document.getElementById('btn-verificar-telefone');

    // Inputs Passo 2
    const inputNome = document.getElementById('cliente-nome');
    const inputEndereco = document.getElementById('cliente-endereco');
    const historicoWrapper = document.getElementById('historico-wrapper');
    const historicoLista = document.getElementById('historico-lista');
    const selectCategoria = document.getElementById('categoria-servico');
    const inputMotivo = document.getElementById('motivo');
    const inputData = document.getElementById('data-agendamento');
    const timeSlotsContainer = document.getElementById('time-slots');
    const btnSubmit = document.getElementById('btn-submit');
    const messageBox = document.getElementById('message-box');
    const btnNovoAgendamento = document.getElementById('btn-novo-agendamento');

    // --- Estado ---
    let clienteIdAtual = null;
    let selectedTimeSlot = null;
    const PREDEFINED_SLOTS = [
        { id: 's1', label: '09:00 - 11:00', startHour: 9 },
        { id: 's2', label: '13:00 - 15:00', startHour: 13 },
        { id: 's3', label: '16:00 - 18:00', startHour: 16 },
    ];

    // --- Inicialização ---
    init();

    function init() {
        // Máscara de Telefone
        inputTelefone.addEventListener('input', (e) => {
            e.target.value = aplicarMascaraTelefone(e.target.value);
        });

        // Botão Verificar Telefone
        btnVerificar.addEventListener('click', handlePhoneVerification);

        // Data Mínima e Listener de Data
        setupDateInput();

        // Submit do Formulário
        form.addEventListener('submit', handleSubmit);

        // Botão para reiniciar formulário a partir da tela de confirmação
        if (btnNovoAgendamento) {
            btnNovoAgendamento.addEventListener('click', resetarFluxo);
        }
    }

    // --- Lógica Passo 1: Verificação de Telefone ---
    async function handlePhoneVerification() {
        const telefone = inputTelefone.value;
        if (telefone.length < 14) {
            alert('Por favor, digite um telefone válido.');
            return;
        }

        setLoading(true, btnVerificar, 'Verificando...');

        try {
            // Buscar Cliente
            const clientesRef = db.collection('clientes');
            const snapshot = await clientesRef.where('telefone', '==', telefone).get();

            if (!snapshot.empty) {
                // Cliente Encontrado
                const doc = snapshot.docs[0];
                const cliente = doc.data();
                clienteIdAtual = doc.id;

                // Preencher dados
                inputNome.value = cliente.nome || '';
                inputEndereco.value = cliente.endereco || '';

                // Buscar Histórico
                await fetchHistory(clienteIdAtual);
            } else {
                // Novo Cliente
                clienteIdAtual = null;
                inputNome.value = '';
                inputEndereco.value = '';
                historicoWrapper.classList.add('hidden');
            }

            // Avançar para Passo 2
            step1.classList.add('hidden');
            step2.classList.remove('hidden');

        } catch (error) {
            console.error("Erro ao verificar telefone:", error);
            alert("Erro ao verificar telefone. Tente novamente.");
        } finally {
            setLoading(false, btnVerificar, 'Continuar');
        }
    }

    // --- Lógica de Histórico ---
    async function fetchHistory(clienteId) {
        historicoLista.innerHTML = '<p>Carregando histórico...</p>';
        historicoWrapper.classList.remove('hidden');

        const historico = [];

        try {
            if (!clienteId) {
                renderHistory([]);
                return;
            }

            // 1. Atendimentos (Concluídos) - Busca por ID do Cliente
            const atendimentosSnapshot = await db.collection('atendimentos')
                .where('clienteId', '==', clienteId).get();

            atendimentosSnapshot.forEach(doc => {
                const dados = doc.data();
                historico.push({
                    tipo: 'Atendimento',
                    data: dados.dataConclusao ? dados.dataConclusao.toDate() : null,
                    descricao: dados.solucao || dados.observacoes || 'Sem descrição',
                    status: 'Concluído'
                });
            });

            // 2. Agendamentos (Pendentes) - Busca por ID do Cliente
            const agendamentosSnapshot = await db.collection('agendamentos')
                .where('clienteId', '==', clienteId).get();

            agendamentosSnapshot.forEach(doc => {
                const dados = doc.data();
                historico.push({
                    tipo: 'Agendamento',
                    data: dados.dataHora ? dados.dataHora.toDate() : null,
                    descricao: dados.categoria ? `[${dados.categoria}] ${dados.problema || dados.motivo}` : dados.problema,
                    status: dados.status || 'Pendente'
                });
            });

            // Ordenar e Renderizar
            historico.sort((a, b) => (b.data || 0) - (a.data || 0));
            renderHistory(historico);

        } catch (error) {
            console.error("Erro ao buscar histórico:", error);
            historicoLista.innerHTML = '<p class="error-text">Erro ao carregar histórico.</p>';
        }
    }

    function renderHistory(items) {
        historicoLista.innerHTML = '';
        if (items.length === 0) {
            historicoLista.innerHTML = '<p class="text-muted">Nenhum histórico encontrado.</p>';
            return;
        }

        // Mostrar apenas os 3 mais recentes
        items.slice(0, 3).forEach(item => {
            const card = document.createElement('div');
            card.className = 'history-card';

            const dateStr = item.data ? item.data.toLocaleDateString('pt-BR') : 'Data N/A';
            const statusClass = item.status === 'Concluído' ? 'status-done' : 'status-pending';

            card.innerHTML = `
                <div class="card-header">
                    <span class="card-type">${item.tipo}</span>
                    <span class="card-status ${statusClass}">${item.status}</span>
                </div>
                <div class="card-date">${dateStr}</div>
                <div class="card-desc">${item.descricao}</div>
            `;
            historicoLista.appendChild(card);
        });
    }

    // --- Lógica de Agendamento (Data/Hora) ---
    function setupDateInput() {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        inputData.setAttribute('min', `${yyyy}-${mm}-${dd}`);

        inputData.addEventListener('change', checkAvailability);
    }

    async function checkAvailability() {
        const dateStr = inputData.value;
        if (!dateStr) return;

        timeSlotsContainer.innerHTML = '<p>Verificando disponibilidade...</p>';
        selectedTimeSlot = null;

        try {
            const startOfDay = new Date(dateStr + 'T00:00:00');
            const endOfDay = new Date(dateStr + 'T23:59:59');

            const snapshot = await db.collection('agendamentos')
                .where('dataHora', '>=', firebase.firestore.Timestamp.fromDate(startOfDay))
                .where('dataHora', '<=', firebase.firestore.Timestamp.fromDate(endOfDay))
                .get();

            const busyHours = snapshot.docs.map(doc => {
                const d = doc.data().dataHora.toDate();
                return d.getHours();
            });

            renderTimeSlots(busyHours);

        } catch (error) {
            console.error("Erro ao verificar disponibilidade:", error);
            timeSlotsContainer.innerHTML = '<p class="error-text">Erro ao verificar horários.</p>';
        }
    }

    function renderTimeSlots(busyHours) {
        timeSlotsContainer.innerHTML = '';

        PREDEFINED_SLOTS.forEach(slot => {
            const isBusy = busyHours.includes(slot.startHour);
            const btn = document.createElement('div');
            btn.className = `time-slot ${isBusy ? 'disabled' : ''}`;
            btn.innerText = isBusy ? `${slot.label} (Ocupado)` : slot.label;

            if (!isBusy) {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('.time-slot').forEach(el => el.classList.remove('selected'));
                    btn.classList.add('selected');
                    selectedTimeSlot = slot;
                });
            }
            timeSlotsContainer.appendChild(btn);
        });
    }

    // --- Submit Final ---
    async function handleSubmit(e) {
        e.preventDefault();

        if (!selectedTimeSlot) {
            alert("Por favor, selecione um horário disponível!");
            return;
        }

        setLoading(true, btnSubmit, 'Enviando...');

        try {
            // 1. Se cliente não existe, criar
            if (!clienteIdAtual) {
                const novoCliente = {
                    nome: inputNome.value,
                    telefone: inputTelefone.value,
                    endereco: inputEndereco.value,
                    criadoEm: firebase.firestore.FieldValue.serverTimestamp()
                };
                const docRef = await db.collection('clientes').add(novoCliente);
                clienteIdAtual = docRef.id;
            }

            // 2. Criar Agendamento
            const dateStr = inputData.value;
            const appointmentDate = new Date(dateStr + 'T00:00:00');
            appointmentDate.setHours(selectedTimeSlot.startHour);

            const payload = {
                clienteId: clienteIdAtual,
                clienteNome: inputNome.value,
                clienteTelefone: inputTelefone.value,
                clienteEndereco: inputEndereco.value,
                categoria: selectCategoria.value,
                problema: inputMotivo.value,
                motivo: inputMotivo.value,
                dataHora: firebase.firestore.Timestamp.fromDate(appointmentDate),
                status: 'Pendente',
                criadoEm: firebase.firestore.FieldValue.serverTimestamp()
            };

            await db.collection('agendamentos').add(payload);

            // Montar tela de confirmação amigável e intuitiva
            const dataFormatada = dateStr.split('-').reverse().join('/');
            document.getElementById('resumo-data-hora').textContent = `${dataFormatada} às ${selectedTimeSlot.label}`;
            document.getElementById('resumo-servico').textContent = `[${selectCategoria.value}] ${inputMotivo.value}`;

            // Exibir Card de Confirmação
            cardSolicitacao.classList.add('hidden');
            cardConfirmacao.classList.remove('hidden');

            // Resetar formulários e estados
            form.reset();
            clienteIdAtual = null;
            selectedTimeSlot = null;
            timeSlotsContainer.innerHTML = '<p class="text-muted">Selecione uma data acima para ver os horários.</p>';

        } catch (error) {
            console.error("Erro ao salvar agendamento:", error);
            alert("Erro ao salvar agendamento. Tente novamente.");
        } finally {
            setLoading(false, btnSubmit, 'Solicitar Agendamento');
        }
    }

    // --- Utilitários ---
    function resetarFluxo() {
        cardConfirmacao.classList.add('hidden');
        cardSolicitacao.classList.remove('hidden');
        step2.classList.add('hidden');
        step1.classList.remove('hidden');
    }

    function aplicarMascaraTelefone(v) {
        v = v.replace(/\D/g, "").substring(0, 11);
        if (v.length > 10) return v.replace(/^(\d\d)(\d{5})(\d{4}).*/, "($1) $2-$3");
        if (v.length > 5) return v.replace(/^(\d\d)(\d{4})(\d{0,4}).*/, "($1) $2-$3");
        if (v.length > 2) return v.replace(/^(\d\d)(\d{0,5}).*/, "($1) $2");
        return v.replace(/^(\d*)/, "($1");
    }

    function setLoading(isLoading, btnElement, text) {
        btnElement.disabled = isLoading;
        btnElement.innerText = text;
    }
});