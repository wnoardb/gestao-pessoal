const API_URL = 'http://127.0.0.1:5000';
const formAuth = document.getElementById('form-auth');
let modoLogin = true; // Começa na tela de entrar

// Troca entre Login e Cadastro
document.getElementById('toggle-auth').addEventListener('click', () => {
    modoLogin = !modoLogin;
    document.getElementById('auth-title').innerText = modoLogin ? 'Bem-vindo ao Financeiro' : 'Crie sua conta';
    document.getElementById('auth-subtitle').innerText = modoLogin ? 'Faça login para continuar' : 'Preencha os dados abaixo';
    document.getElementById('btn-auth-action').innerText = modoLogin ? 'Entrar' : 'Cadastrar';
    document.getElementById('group-nome').style.display = modoLogin ? 'none' : 'block';
    document.getElementById('toggle-auth').innerText = modoLogin ? 'Não tem conta? Cadastre-se aqui.' : 'Já tem conta? Faça login.';
    
    // Deixa o input de nome obrigatório apenas no cadastro
    document.getElementById('auth-nome').required = !modoLogin;
});

// Envia os dados
formAuth.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const rota = modoLogin ? '/api/login' : '/api/cadastro';
    const dados = {
        email: document.getElementById('auth-email').value,
        senha: document.getElementById('auth-senha').value
    };
    
    if(!modoLogin) {
        dados.nome = document.getElementById('auth-nome').value;
    }

    try {
        const res = await fetch(API_URL + rota, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(dados)
        });

        if(res.ok) {
            if(modoLogin) {
                const user = await res.json();
                // Salva quem logou no navegador
                localStorage.setItem('usuario', JSON.stringify(user));
                // Redireciona para a pasta anterior (onde está o index principal)
                window.location.href = '../index.html';
            } else {
                alert("Cadastro feito com sucesso! Agora você pode fazer login.");
                // Volta para a tela de login para ele entrar
                document.getElementById('toggle-auth').click(); 
                document.getElementById('auth-senha').value = '';
            }
        } else {
            const erro = await res.json();
            alert(erro.mensagem || "Erro na autenticação.");
        }
    } catch (erro) {
        console.error("Erro:", erro);
        alert("Não foi possível conectar ao servidor. O Python está rodando?");
    }
});