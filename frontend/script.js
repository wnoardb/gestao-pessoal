const API_URL = 'http://127.0.0.1:5000';
const usuarioLogado = JSON.parse(localStorage.getItem('usuario'));

let todasAsTransacoes = []; 
let dataFiltro = new Date(); 

if (!usuarioLogado) { window.location.href = 'login/index.html'; }

// SIDEBAR TOGGLE
document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('escondida');
});

function logout() { localStorage.removeItem('usuario'); window.location.href = 'login/index.html'; }
function formatarMoeda(valor) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor); }
function formatarDataBR(dataSql) { if(!dataSql) return ''; return dataSql.split('-').reverse().join('/'); }

function definirSaudacaoETema() {
    const elementoSaudacao = document.getElementById('texto-saudacao');
    const horaAtual = new Date().getHours(); 
    const nome = usuarioLogado.nome; 
    const corpoSite = document.body;
    corpoSite.classList.remove('theme-manha', 'theme-tarde', 'theme-noite', 'theme-madrugada');
    if (horaAtual >= 6 && horaAtual < 12) { elementoSaudacao.innerText = `Bom dia, ${nome}! ☀️`; corpoSite.classList.add('theme-manha'); } 
    else if (horaAtual >= 12 && horaAtual < 18) { elementoSaudacao.innerText = `Boa tarde, ${nome}! ⛅`; corpoSite.classList.add('theme-tarde'); } 
    else if (horaAtual >= 18 && horaAtual <= 23) { elementoSaudacao.innerText = `Boa noite, ${nome}! 🌙`; corpoSite.classList.add('theme-noite'); } 
    else { elementoSaudacao.innerText = `Boa madrugada, ${nome}! 🦉`; corpoSite.classList.add('theme-madrugada'); }
}

// CALENDÁRIO E FILTRO DE MESES
function atualizarTextoMes() {
    const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    document.getElementById('texto-mes-atual').innerText = `${meses[dataFiltro.getMonth()]} ${dataFiltro.getFullYear()}`;
}

document.getElementById('btn-mes-anterior').addEventListener('click', () => { dataFiltro.setMonth(dataFiltro.getMonth() - 1); atualizarTextoMes(); carregarResumo(); carregarTransacoes(); });
document.getElementById('btn-mes-proximo').addEventListener('click', () => { dataFiltro.setMonth(dataFiltro.getMonth() + 1); atualizarTextoMes(); carregarResumo(); carregarTransacoes(); });

const modalCalendario = document.getElementById('modal-calendario');
let anoTemp = dataFiltro.getFullYear(); 

document.getElementById('texto-mes-atual').addEventListener('click', () => { anoTemp = dataFiltro.getFullYear(); renderizarMiniCalendario(); modalCalendario.style.display = 'flex'; });
document.getElementById('btn-ano-anterior').addEventListener('click', () => { anoTemp--; renderizarMiniCalendario(); });
document.getElementById('btn-ano-proximo').addEventListener('click', () => { anoTemp++; renderizarMiniCalendario(); });

document.getElementById('modal-calendario').addEventListener('wheel', (evento) => {
    if (evento.deltaY < 0) { anoTemp++; } else if (evento.deltaY > 0) { anoTemp--; }
    renderizarMiniCalendario();
});

function renderizarMiniCalendario() {
    document.getElementById('texto-ano-calendario').innerText = anoTemp;
    const grid = document.getElementById('grid-meses');
    grid.innerHTML = '';
    const mesesAbrev = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    mesesAbrev.forEach((nomeMes, index) => {
        const btn = document.createElement('button'); btn.className = 'btn-mes-calc'; btn.innerText = nomeMes;
        if (anoTemp === dataFiltro.getFullYear() && index === dataFiltro.getMonth()) { btn.classList.add('ativo'); }
        btn.addEventListener('click', () => { dataFiltro.setFullYear(anoTemp); dataFiltro.setMonth(index); atualizarTextoMes(); carregarResumo(); carregarTransacoes(); modalCalendario.style.display = 'none'; });
        grid.appendChild(btn);
    });
}

// FETCH DADOS
async function carregarResumo() {
    const mes = dataFiltro.getMonth() + 1; const ano = dataFiltro.getFullYear();
    try {
        const resposta = await fetch(`${API_URL}/api/resumo/${usuarioLogado.id}?mes=${mes}&ano=${ano}`);
        const dados = await resposta.json();
        document.getElementById('valor-saldo').innerText = formatarMoeda(dados.saldo);
        document.getElementById('valor-receita').innerText = formatarMoeda(dados.receita);
        document.getElementById('valor-despesa').innerText = formatarMoeda(dados.despesa);
        document.getElementById('valor-fatura').innerText = formatarMoeda(dados.fatura);
    } catch (erro) { console.error("Erro:", erro); }
}

async function carregarContas() {
    try {
        const resposta = await fetch(`${API_URL}/api/contas/${usuarioLogado.id}`);
        const contas = await resposta.json();
        const containerContas = document.getElementById('lista-contas');
        const selectConta = document.getElementById('input-conta');
        const selectEditConta = document.getElementById('edit-conta-transacao');
        
        containerContas.innerHTML = ''; selectConta.innerHTML = '<option value="">Selecione uma conta</option>'; selectEditConta.innerHTML = '<option value="">Selecione uma conta</option>';
        if(contas.length === 0) { containerContas.innerHTML = '<p class="texto-carregando">Nenhuma conta cadastrada ainda.</p>'; return; }

        contas.forEach(conta => {
            const divConta = document.createElement('div'); divConta.className = 'list-item';
            const corValor = conta.tipo === 'Cartão de Crédito' ? 'text-red' : 'text-blue';
            const textoValor = conta.tipo === 'Cartão de Crédito' ? `Fatura: ${formatarMoeda(conta.saldo)}` : formatarMoeda(conta.saldo);
            divConta.innerHTML = `<div style="flex: 1;"><div class="item-name">${conta.nome}</div><div class="item-desc">${conta.tipo}</div><div class="item-actions"><button class="btn-icon" onclick="abrirModalEditarConta(${conta.id}, '${conta.nome}', '${conta.tipo}', ${conta.saldo})">✏️ Editar</button><button class="btn-icon" onclick="deletarConta(${conta.id})">🗑️ Excluir</button></div></div><div class="item-name ${corValor}">${textoValor}</div>`;
            containerContas.appendChild(divConta);
            const opt = document.createElement('option'); opt.value = conta.id; opt.textContent = conta.nome; selectConta.appendChild(opt);
            const optEdit = document.createElement('option'); optEdit.value = conta.id; optEdit.textContent = conta.nome; selectEditConta.appendChild(optEdit);
        });
    } catch (erro) { console.error("Erro:", erro); }
}

async function carregarTransacoes() {
    const mes = dataFiltro.getMonth() + 1; const ano = dataFiltro.getFullYear();
    try {
        const resposta = await fetch(`${API_URL}/api/transacoes/${usuarioLogado.id}?mes=${mes}&ano=${ano}`);
        const transacoes = await resposta.json();
        todasAsTransacoes = transacoes; 
        
        const containerTransacoes = document.getElementById('lista-transacoes');
        containerTransacoes.innerHTML = '';
        
        if(transacoes.length === 0) { 
            containerTransacoes.innerHTML = '<p class="texto-carregando" style="margin-top: 15px;">Nenhuma transação neste mês.</p>'; 
        } else {
            transacoes.forEach(transacao => {
                const divTransacao = document.createElement('div'); divTransacao.className = 'list-item';
                const corValor = transacao.tipo_movimentacao === 'despesa' ? 'text-red' : 'text-green';
                const sinal = transacao.tipo_movimentacao === 'despesa' ? '-' : '+';
                divTransacao.innerHTML = `<div style="flex: 1;"><div class="item-name">${transacao.descricao}</div><div class="item-desc">${transacao.categoria} • ${transacao.nome_conta}</div><div class="item-actions"><button class="btn-icon" onclick="abrirModalEditarTransacao(${transacao.id}, '${transacao.descricao}', ${transacao.valor}, '${transacao.tipo_movimentacao}', '${transacao.categoria}', ${transacao.conta_id}, '${transacao.data}')">✏️ Editar</button><button class="btn-icon" onclick="deletarTransacao(${transacao.id})">🗑️ Excluir</button></div></div><div class="item-name ${corValor}" style="text-align: right;">${sinal} ${formatarMoeda(transacao.valor)}<br><span style="font-size: 11px; color: #999;">${formatarDataBR(transacao.data)}</span></div>`;
                containerTransacoes.appendChild(divTransacao);
            });
        }

        const containerEntradas = document.getElementById('lista-entradas');
        containerEntradas.innerHTML = '';
        const entradasDoMes = transacoes.filter(t => t.tipo_movimentacao === 'receita');
        
        if(entradasDoMes.length === 0) { 
            containerEntradas.innerHTML = '<p class="texto-carregando" style="margin-top: 15px;">Nenhuma entrada neste mês.</p>'; 
        } else {
            entradasDoMes.forEach(entrada => {
                const div = document.createElement('div'); div.className = 'list-item';
                div.innerHTML = `<div style="flex: 1;"><div class="item-name">${entrada.descricao}</div><div class="item-desc">${entrada.categoria} • ${entrada.nome_conta}</div><div class="item-actions"><button class="btn-icon" onclick="abrirModalEditarTransacao(${entrada.id}, '${entrada.descricao}', ${entrada.valor}, '${entrada.tipo_movimentacao}', '${entrada.categoria}', ${entrada.conta_id}, '${entrada.data}')">✏️ Editar</button><button class="btn-icon" onclick="deletarTransacao(${entrada.id})">🗑️ Excluir</button></div></div><div class="item-name text-green" style="text-align: right;">+ ${formatarMoeda(entrada.valor)}<br><span style="font-size: 11px; color: #999;">${formatarDataBR(entrada.data)}</span></div>`;
                containerEntradas.appendChild(div);
            });
        }
    } catch (erro) { console.error("Erro:", erro); }
}

// RELATÓRIO DO MÊS (AGRUPAMENTO INTELIGENTE)
const modalRelatorio = document.getElementById('modal-relatorio');
document.getElementById('card-ultimas-transacoes').addEventListener('click', (evento) => { if (evento.target.closest('button')) { return; } gerarRelatorioDoMes(); modalRelatorio.style.display = 'flex'; });
document.getElementById('btn-fechar-relatorio').addEventListener('click', () => modalRelatorio.style.display = 'none');

function gerarRelatorioDoMes() {
    const conteudo = document.getElementById('conteudo-relatorio'); conteudo.innerHTML = ''; 
    const transacoesDesteMes = todasAsTransacoes; 
    
    if(transacoesDesteMes.length === 0) { 
        conteudo.innerHTML = '<p class="texto-carregando" style="text-align: center; margin-top: 20px;">Sem transações para este relatório.</p>'; 
        return; 
    }

    const grupos = { 'Receitas': [], 'Despesas Fixas': [], 'Despesas Variáveis': [], 'Despesas de Dispensa': [] };
    transacoesDesteMes.forEach(t => {
        if (t.tipo_movimentacao === 'receita') { grupos['Receitas'].push(t); } 
        else { 
            if (t.categoria === 'Fixo') grupos['Despesas Fixas'].push(t); 
            else if (t.categoria === 'Variável') grupos['Despesas Variáveis'].push(t); 
            else grupos['Despesas de Dispensa'].push(t); 
        }
    });

    function desenharGrupo(nomeDoGrupo, lista, cor) {
        if(lista.length === 0) return ''; 
        let total = lista.reduce((s, t) => s + t.valor, 0);
        
        const itensAgrupados = {};
        lista.forEach(t => {
            const nomeChave = t.descricao.trim().toLowerCase();
            if(!itensAgrupados[nomeChave]) {
                itensAgrupados[nomeChave] = { descricao: t.descricao, valor: t.valor, quantidade: 1 };
            } else {
                itensAgrupados[nomeChave].valor += t.valor;
                itensAgrupados[nomeChave].quantidade++;
            }
        });

        let html = `<div class="grupo-relatorio"><div class="grupo-titulo" style="border-color: ${cor}; color: ${cor};"><span>${nomeDoGrupo}</span><span>${formatarMoeda(total)}</span></div>`;
        Object.values(itensAgrupados).forEach(item => {
            const badgeQtd = item.quantidade > 1 ? `<span style="font-size: 11px; background: ${cor}; color: white; padding: 2px 6px; border-radius: 10px; margin-left: 5px;">${item.quantidade}x</span>` : '';
            html += `<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; font-size: 14px; border-bottom: 1px dashed var(--border-color);"><span>${item.descricao} ${badgeQtd}</span><strong style="color: ${cor};">${formatarMoeda(item.valor)}</strong></div>`;
        });
        return html + `</div>`;
    }

    conteudo.innerHTML += desenharGrupo('Receitas (+)', grupos['Receitas'], '#00b894'); 
    conteudo.innerHTML += desenharGrupo('Despesas Fixas (-)', grupos['Despesas Fixas'], '#d63031'); 
    conteudo.innerHTML += desenharGrupo('Despesas Variáveis (-)', grupos['Despesas Variáveis'], '#e17055'); 
    conteudo.innerHTML += desenharGrupo('Dispensa (-)', grupos['Despesas de Dispensa'], '#fdcb6e');
}

// INICIALIZAÇÃO
document.addEventListener('DOMContentLoaded', () => {
    if(usuarioLogado) { atualizarTextoMes(); definingTheme(); }
});
function definingTheme() {
    definirSaudacaoETema(); carregarResumo(); carregarContas(); carregarTransacoes();
    document.getElementById('sidebar-user-name').innerText = usuarioLogado.nome;
    document.getElementById('sidebar-user-email').innerText = usuarioLogado.email || "E-mail não encontrado";
}

// BOTÕES DE AÇÃO DO HEADER E CRUD
document.getElementById('btn-nova-entrada').addEventListener('click', () => { document.getElementById('modal-transacao').style.display = 'flex'; document.getElementById('input-data').valueAsDate = new Date(); document.getElementById('input-tipo').value = 'receita'; });
document.getElementById('btn-abrir-modal').addEventListener('click', () => { document.getElementById('modal-transacao').style.display = 'flex'; document.getElementById('input-data').valueAsDate = new Date(); document.getElementById('input-tipo').value = 'despesa'; }); 
document.getElementById('btn-fechar-modal').addEventListener('click', () => document.getElementById('modal-transacao').style.display = 'none');

document.getElementById('form-conta').addEventListener('submit', async (e) => { e.preventDefault(); await fetch(`${API_URL}/api/conta`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario_id: usuarioLogado.id, nome: document.getElementById('input-nome-conta').value, tipo: document.getElementById('input-tipo-conta').value, saldo: parseFloat(document.getElementById('input-saldo-conta').value) }) }); document.getElementById('modal-conta').style.display = 'none'; e.target.reset(); carregarResumo(); carregarContas(); });
document.getElementById('btn-abrir-modal-conta').addEventListener('click', () => document.getElementById('modal-conta').style.display = 'flex'); document.getElementById('btn-fechar-modal-conta').addEventListener('click', () => document.getElementById('modal-conta').style.display = 'none');
function abrirModalEditarConta(id, n, t, s) { document.getElementById('edit-id-conta').value = id; document.getElementById('edit-nome-conta').value = n; document.getElementById('edit-tipo-conta').value = t; document.getElementById('edit-saldo-conta').value = s; document.getElementById('modal-editar-conta').style.display = 'flex'; }
document.getElementById('btn-fechar-modal-editar-conta').addEventListener('click', () => document.getElementById('modal-editar-conta').style.display = 'none');
document.getElementById('form-editar-conta').addEventListener('submit', async (e) => { e.preventDefault(); await fetch(`${API_URL}/api/conta/${document.getElementById('edit-id-conta').value}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: document.getElementById('edit-nome-conta').value, tipo: document.getElementById('edit-tipo-conta').value, saldo: parseFloat(document.getElementById('edit-saldo-conta').value) }) }); document.getElementById('modal-editar-conta').style.display = 'none'; carregarResumo(); carregarContas(); carregarTransacoes(); });
async function deletarConta(id) { if (confirm("Excluir esta conta?")) { await fetch(`${API_URL}/api/conta/${id}`, { method: 'DELETE' }); carregarResumo(); carregarContas(); carregarTransacoes(); } }

document.getElementById('form-transacao').addEventListener('submit', async (e) => { e.preventDefault(); await fetch(`${API_URL}/api/transacao`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ descricao: document.getElementById('input-descricao').value, valor: parseFloat(document.getElementById('input-valor').value), tipo_movimentacao: document.getElementById('input-tipo').value, categoria: document.getElementById('input-categoria').value, conta_id: parseInt(document.getElementById('input-conta').value), data: document.getElementById('input-data').value }) }); document.getElementById('modal-transacao').style.display = 'none'; e.target.reset(); carregarResumo(); carregarTransacoes(); });
function abrirModalEditarTransacao(i, d, v, t, c, ci, dt) { document.getElementById('edit-id-transacao').value=i; document.getElementById('edit-descricao').value=d; document.getElementById('edit-valor').value=v; document.getElementById('edit-tipo-transacao').value=t; document.getElementById('edit-categoria-transacao').value=c; document.getElementById('edit-conta-transacao').value=ci; document.getElementById('edit-data-transacao').value=dt; document.getElementById('modal-editar-transacao').style.display='flex'; }
document.getElementById('btn-fechar-modal-editar-transacao').addEventListener('click', () => document.getElementById('modal-editar-transacao').style.display = 'none');
document.getElementById('form-editar-transacao').addEventListener('submit', async (e) => { e.preventDefault(); await fetch(`${API_URL}/api/transacao/${document.getElementById('edit-id-transacao').value}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ descricao: document.getElementById('edit-descricao').value, valor: parseFloat(document.getElementById('edit-valor').value), tipo_movimentacao: document.getElementById('edit-tipo-transacao').value, categoria: document.getElementById('edit-categoria-transacao').value, conta_id: parseInt(document.getElementById('edit-conta-transacao').value), data: document.getElementById('edit-data-transacao').value }) }); document.getElementById('modal-editar-transacao').style.display = 'none'; carregarResumo(); carregarTransacoes(); });
async function deletarTransacao(id) { if (confirm("Excluir esta transação?")) { await fetch(`${API_URL}/api/transacao/${id}`, { method: 'DELETE' }); carregarResumo(); carregarTransacoes(); } }

window.addEventListener('click', (e) => {
    ['modal-transacao', 'modal-conta', 'modal-editar-conta', 'modal-relatorio', 'modal-editar-transacao', 'modal-calendario'].forEach(id => {
        if (e.target === document.getElementById(id)) document.getElementById(id).style.display = 'none';
    });
});