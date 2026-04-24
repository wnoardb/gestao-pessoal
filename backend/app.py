from flask import Flask, jsonify, request
from flask_cors import CORS
import sqlite3

app = Flask(__name__)
CORS(app) 

DATABASE = 'database.db'

def get_db_connection():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row 
    return conn

def init_db():
    conn = get_db_connection()
    
    # 1. TABELA DE USUÁRIOS
    conn.execute('''
        CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            senha TEXT NOT NULL
        )
    ''')
    
    # 2. TABELA DE CONTAS (Agora com usuario_id)
    conn.execute('''
        CREATE TABLE IF NOT EXISTS contas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            usuario_id INTEGER,
            nome TEXT NOT NULL,
            tipo TEXT NOT NULL,
            saldo REAL NOT NULL,
            FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
        )
    ''')
    
    # 3. TABELA DE TRANSAÇÕES
    conn.execute('''
        CREATE TABLE IF NOT EXISTS transacoes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conta_id INTEGER,
            tipo_movimentacao TEXT NOT NULL, 
            categoria TEXT NOT NULL,
            valor REAL NOT NULL,
            descricao TEXT NOT NULL,
            data TEXT NOT NULL,
            FOREIGN KEY (conta_id) REFERENCES contas (id)
        )
    ''')
    conn.commit()
    conn.close()

init_db()

# --- ROTAS DE AUTENTICAÇÃO ---

@app.route('/api/cadastro', methods=['POST'])
def cadastro():
    dados = request.json
    conn = get_db_connection()
    try:
        conn.execute('INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)',
                     (dados['nome'], dados['email'], dados['senha']))
        conn.commit()
        return jsonify({"mensagem": "Usuário criado!"}), 201
    except:
        return jsonify({"mensagem": "Email já cadastrado"}), 400
    finally:
        conn.close()

@app.route('/api/login', methods=['POST'])
def login():
    dados = request.json
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM usuarios WHERE email = ? AND senha = ?',
                        (dados['email'], dados['senha'])).fetchone()
    conn.close()
    if user:
        return jsonify({"id": user['id'], "nome": user['nome']}), 200
    return jsonify({"mensagem": "Dados inválidos"}), 401

# --- ROTAS DE DADOS (FILTRADAS POR USUÁRIO) ---

@app.route('/api/resumo/<int:user_id>', methods=['GET'])
def get_resumo(user_id):
    conn = get_db_connection()
    contas = conn.execute('SELECT saldo, tipo FROM contas WHERE usuario_id = ?', (user_id,)).fetchall()
    
    # Pega as transações de todas as contas que pertencem a esse usuário
    transacoes = conn.execute('''
        SELECT t.tipo_movimentacao, t.valor 
        FROM transacoes t 
        JOIN contas c ON t.conta_id = c.id 
        WHERE c.usuario_id = ?
    ''', (user_id,)).fetchall()
    conn.close()

    receita_fixa = sum(c['saldo'] for c in contas if c['tipo'] == 'Receita Mensal Fixo')
    saldo_base = sum(c['saldo'] for c in contas)
    receitas_avulsas = sum(t['valor'] for t in transacoes if t['tipo_movimentacao'] == 'receita')
    despesas_avulsas = sum(t['valor'] for t in transacoes if t['tipo_movimentacao'] == 'despesa')
    
    return jsonify({
        'saldo': saldo_base + receitas_avulsas - despesas_avulsas,
        'receita': receita_fixa,
        'despesa': despesas_avulsas
    })

@app.route('/api/contas/<int:user_id>', methods=['GET'])
def get_contas(user_id):
    conn = get_db_connection()
    contas = conn.execute('SELECT * FROM contas WHERE usuario_id = ?', (user_id,)).fetchall()
    conn.close()
    return jsonify([dict(ix) for ix in contas])

@app.route('/api/transacoes/<int:user_id>', methods=['GET'])
def get_transacoes(user_id):
    conn = get_db_connection()
    query = '''
        SELECT t.*, c.nome as nome_conta 
        FROM transacoes t 
        JOIN contas c ON t.conta_id = c.id 
        WHERE c.usuario_id = ?
        ORDER BY t.id DESC
    '''
    transacoes = conn.execute(query, (user_id,)).fetchall()
    conn.close()
    return jsonify([dict(ix) for ix in transacoes])

@app.route('/api/conta', methods=['POST'])
def criar_conta():
    dados = request.json
    conn = get_db_connection()
    conn.execute('INSERT INTO contas (usuario_id, nome, tipo, saldo) VALUES (?, ?, ?, ?)',
                 (dados['usuario_id'], dados['nome'], dados['tipo'], dados['saldo']))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Ok"}), 201

@app.route('/api/transacao', methods=['POST'])
def criar_transacao():
    dados = request.json
    conn = get_db_connection()
    conn.execute('INSERT INTO transacoes (conta_id, tipo_movimentacao, categoria, valor, descricao, data) VALUES (?, ?, ?, ?, ?, ?)',
                 (dados['conta_id'], dados['tipo_movimentacao'], dados['categoria'], dados['valor'], dados['descricao'], dados['data']))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Ok"}), 201

if __name__ == '__main__':
    app.run(debug=True)