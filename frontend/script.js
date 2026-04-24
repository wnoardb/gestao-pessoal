const API_URL = 'http://127.0.0.1:5000';
const usuarioLogado = JSON.parse(localStorage.getItem('usuario'));

// Redireciona se não estiver logado
if (!usuarioLogado) {
    window.location.href = 'login/index.html';
}

// --- NOVO: LÓGICA DO MENU DO USUÁRIO ---
const btnUserProfile = document.getElementById('btn-user-profile');
const userDropdown = document.getElementById('user-dropdown');

btnUserProfile.addEventListener('click', (e) => {
    e.stopPropagation(); // Impede que o clique feche o menu imediatamente
    userDropdown.classList.toggle('show');
});

// Fechar o menu se clicar fora dele
window.addEventListener('click', (e) => {
    if (!userDropdown.contains(e.target) && e.target !== btnUserProfile) {
        userDropdown.classList.remove('show');
    }
});

function logout() {
    localStorage.removeItem('usuario');
    window.location.href = 'login/index.html';
}

function formatarMoeda(valor) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
}

function definirSaudacaoETema() {
    const elementoSaudacao = document.getElementById('texto-saudacao');
    const horaAtual = new Date().getHours(); 
    const nome = usuarioLogado.nome; 
    const corpoSite = document.body;

    corpoSite.classList.remove('theme-manha', 'theme-tarde', 'theme-noite', 'theme-madrugada');

    if (horaAtual >= 6 && horaAtual < 12) {
        elementoSaudacao.innerText = `Bom dia, ${nome}! ☀️`;
        corpoSite.classList.add('theme-manha');
    } else if (horaAtual >= 12 && horaAtual < 18) {
        elementoSaudacao.innerText = `Boa tarde, ${nome}! ⛅`;
        corpoSite.classList.add('theme-tarde'); 
    } else if (horaAtual >= 18 && horaAtual <= 23) {
        elementoSaudacao.innerText = `Boa noite, ${nome}! 🌙`;
        corpoSite.classList.add('theme-noite');
    } else {
        elementoSaudacao.innerText = `Boa madrugada, ${nome}! 🦉`;
        corpoSite.classList.add('theme-madrugada');
    }
}

async function carregarResumo() {
    try {
        const resposta = await fetch(`${API_URL}/api/resumo/${usuarioLogado.id}`);
        const dados = await resposta.json();
        document.getElementById('valor-saldo').innerText = formatarMoeda(dados.saldo);
        document.getElementById('valor-receita').innerText = formatarMoeda(dados.receita);
        document.getElementById('valor-despesa').innerText = formatarMoeda(dados.despesa);
    } catch (erro) { console.error("Erro:", erro); }
}

async function carregarContas() {
    try {
        const resposta = await fetch(`${API_URL}/api/contas/${usuarioLogado.id}`);
        const contas = await resposta.json();
        
        const containerContas = document.getElementById('lista-contas');
        const selectConta = document.getElementById('input-conta');
        
        containerContas.innerHTML = ''; 
        selectConta.innerHTML = '<option value="">Selecione uma conta</option>';

        if(contas.length === 0) {
            containerContas.innerHTML = '<p class="texto-carregando">Nenhuma conta cadastrada ainda.</p>';
            return;
        }

        contas.forEach(conta => {
            const divConta = document.createElement('div');
            divConta.className = 'list-item';
            const corValor = conta.tipo === 'Cartão de Crédito' ? 'text-red' : 'text-blue';
            const textoValor = conta.tipo === 'Cartão de Crédito' ? `Fatura: ${formatarMoeda(conta.saldo)}` : formatarMoeda(conta.saldo);

            divConta.innerHTML = `
                <div style="flex: 1;">
                    <div class="item-name">${conta.nome}</div>
                    <div class="item-desc">${conta.tipo}</div>
                    <div class="item-actions">
                        <button class="btn-icon" onclick="abrirModalEditarConta(${conta.id}, '${conta.nome}', '${conta.tipo}', ${conta.saldo})">✏️ Editar</button>
                        <button class="btn-icon" onclick="deletarConta(${conta.id})">🗑️ Excluir</button>
                    </div>
                </div>
                <div class="item-name ${corValor}">${textoValor}</div>
            `;
            containerContas.appendChild(divConta);

            const option = document.createElement('option');
            option.value = conta.id;
            option.textContent = conta.nome;
            selectConta.appendChild(option);
        });
    } catch (erro) { console.error("Erro:", erro); }
}

async function carregarTransacoes() {
    try {
        const resposta = await fetch(`${API_URL}/api/transacoes/${usuarioLogado.id}`);
        const transacoes = await resposta.json();
        const containerTransacoes = document.getElementById('lista-transacoes');
        containerTransacoes.innerHTML = '';

        if(transacoes.length === 0) {
            containerTransacoes.innerHTML = '<p class="texto-carregando">Nenhuma transação cadastrada.</p>';
            return;
        }

        transacoes.forEach(transacao => {
            const divTransacao = document.createElement('div');
            divTransacao.className = 'list-item';
            
            const corValor = transacao.tipo_movimentacao === 'despesa' ? 'text-red' : 'text-green';
            const sinal = transacao.tipo_movimentacao === 'despesa' ? '-' : '+';

            divTransacao.innerHTML = `
                <div>
                    <div class="item-name">${transacao.descricao}</div>
                    <div class="item-desc">${transacao.categoria} • ${transacao.nome_conta}</div>
                </div>
                <div class="item-name ${corValor}">${sinal} ${formatarMoeda(transacao.valor)}</div>
            `;
            containerTransacoes.appendChild(divTransacao);
        });
    } catch (erro) { console.error("Erro:", erro); }
}

// Carrega tudo ao entrar na página
document.addEventListener('DOMContentLoaded', () => {
    if(usuarioLogado) {
        definirSaudacaoETema();
        carregarResumo();
        carregarContas();
        carregarTransacoes();
        
        // NOVO: Preenche os dados no Menu Dropdown
        document.getElementById('dropdown-user-name').innerText = usuarioLogado.nome;
        // Se o usuário logou antes de fazermos essa atualização, o email dele não estará salvo, 
        // então pedimos para ele logar de novo suavemente.
        document.getElementById('dropdown-user-email').innerText = usuarioLogado.email || "Faça login novamente para ver o e-mail";
    }
});

// --- LÓGICA DOS MODAIS DE CADASTRO ---
const formConta = document.getElementById('form-conta');
formConta.addEventListener('submit', async (evento) => {
    evento.preventDefault(); 
    const dados = {
        usuario_id: usuarioLogado.id, 
        nome: document.getElementById('input-nome-conta').value,
        tipo: document.getElementById('input-tipo-conta').value,
        saldo: parseFloat(document.getElementById('input-saldo-conta').value)
    };
    try {
        const resposta = await fetch(`${API_URL}/api/conta`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });
        if (resposta.ok) {
            document.getElementById('modal-conta').style.display = 'none';
            formConta.reset(); carregarResumo(); carregarContas();
        }
    } catch (erro) { console.error("Erro:", erro); }
});

const formTransacao = document.getElementById('form-transacao');
formTransacao.addEventListener('submit', async (evento) => {
    evento.preventDefault(); 
    const dados = {
        descricao: document.getElementById('input-descricao').value,
        valor: parseFloat(document.getElementById('input-valor').value),
        tipo_movimentacao: document.getElementById('input-tipo').value,
        categoria: document.getElementById('input-categoria').value,
        conta_id: parseInt(document.getElementById('input-conta').value),
        data: document.getElementById('input-data').value
    };
    try {
        const resposta = await fetch(`${API_URL}/api/transacao`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });
        if (resposta.ok) {
            document.getElementById('modal-transacao').style.display = 'none';
            formTransacao.reset(); carregarResumo(); carregarTransacoes();
        }
    } catch (erro) { console.error("Erro:", erro); }
});

const modalTransacao = document.getElementById('modal-transacao');
const btnAbrirModalTransacao = document.getElementById('btn-abrir-modal');
const btnFecharModalTransacao = document.getElementById('btn-fechar-modal');
btnAbrirModalTransacao.addEventListener('click', () => { modalTransacao.style.display = 'flex'; document.getElementById('input-data').valueAsDate = new Date(); });
btnFecharModalTransacao.addEventListener('click', () => modalTransacao.style.display = 'none');

const modalConta = document.getElementById('modal-conta');
const btnAbrirModalConta = document.getElementById('btn-abrir-modal-conta');
const btnFecharModalConta = document.getElementById('btn-fechar-modal-conta');
btnAbrirModalConta.addEventListener('click', () => modalConta.style.display = 'flex');
btnFecharModalConta.addEventListener('click', () => modalConta.style.display = 'none');

const modalEditarConta = document.getElementById('modal-editar-conta');
const formEditarConta = document.getElementById('form-editar-conta');
function abrirModalEditarConta(id, nome, tipo, saldo) {
    document.getElementById('edit-id-conta').value = id; 
    document.getElementById('edit-nome-conta').value = nome;
    document.getElementById('edit-tipo-conta').value = tipo;
    document.getElementById('edit-saldo-conta').value = saldo;
    modalEditarConta.style.display = 'flex';
}
document.getElementById('btn-fechar-modal-editar-conta').addEventListener('click', () => modalEditarConta.style.display = 'none');

formEditarConta.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const id = document.getElementById('edit-id-conta').value;
    const dados = {
        nome: document.getElementById('edit-nome-conta').value,
        tipo: document.getElementById('edit-tipo-conta').value,
        saldo: parseFloat(document.getElementById('edit-saldo-conta').value)
    };
    try {
        await fetch(`${API_URL}/api/conta/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });
        modalEditarConta.style.display = 'none';
        carregarResumo(); carregarContas(); carregarTransacoes();
    } catch (erro) { console.error("Erro ao atualizar:", erro); }
});

async function deletarConta(id) {
    if (confirm("Tem certeza que deseja excluir esta conta?")) {
        try {
            await fetch(`${API_URL}/api/conta/${id}`, { method: 'DELETE' });
            carregarResumo(); carregarContas(); carregarTransacoes();
        } catch (erro) { console.error("Erro ao deletar:", erro); }
    }
}

window.addEventListener('click', (event) => {
    if (event.target === modalTransacao) modalTransacao.style.display = 'none';
    if (event.target === modalConta) modalConta.style.display = 'none';
    if (event.target === modalEditarConta) modalEditarConta.style.display = 'none';
});