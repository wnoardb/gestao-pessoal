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
    conn.execute('''CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, email TEXT UNIQUE NOT NULL, senha TEXT NOT NULL)''')
    conn.execute('''CREATE TABLE IF NOT EXISTS contas (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, nome TEXT NOT NULL, tipo TEXT NOT NULL, saldo REAL NOT NULL, FOREIGN KEY (usuario_id) REFERENCES usuarios (id))''')
    conn.execute('''CREATE TABLE IF NOT EXISTS transacoes (id INTEGER PRIMARY KEY AUTOINCREMENT, conta_id INTEGER, tipo_movimentacao TEXT NOT NULL, categoria TEXT NOT NULL, valor REAL NOT NULL, descricao TEXT NOT NULL, data TEXT NOT NULL, FOREIGN KEY (conta_id) REFERENCES contas (id))''')
    conn.commit()
    conn.close()

init_db()

@app.route('/api/cadastro', methods=['POST'])
def cadastro():
    dados = request.json
    conn = get_db_connection()
    try:
        conn.execute('INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)', (dados['nome'], dados['email'], dados['senha']))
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
    user = conn.execute('SELECT * FROM usuarios WHERE email = ? AND senha = ?', (dados['email'], dados['senha'])).fetchone()
    conn.close()
    if user: 
        return jsonify({"id": user['id'], "nome": user['nome'], "email": user['email']}), 200
    return jsonify({"mensagem": "Dados inválidos"}), 401

@app.route('/api/resumo/<int:user_id>', methods=['GET'])
def get_resumo(user_id):
    mes = request.args.get('mes')
    ano = request.args.get('ano')
    
    conn = get_db_connection()
    contas = conn.execute('SELECT saldo, tipo FROM contas WHERE usuario_id = ?', (user_id,)).fetchall()
    transacoes = conn.execute('SELECT t.tipo_movimentacao, t.valor, t.data FROM transacoes t JOIN contas c ON t.conta_id = c.id WHERE c.usuario_id = ?', (user_id,)).fetchall()
    conn.close()

    receita_fixa = sum(c['saldo'] for c in contas if c['tipo'] == 'Receita Mensal Fixo')
    fatura_cartao = sum(c['saldo'] for c in contas if c['tipo'] == 'Cartão de Crédito')
    saldo_base = sum(c['saldo'] for c in contas if c['tipo'] in ['Conta Corrente', 'Conta Poupança', 'Dinheiro Físico', 'Receita Mensal Fixo'])

    if mes and ano:
        mes_str = f"{int(ano):04d}-{int(mes):02d}"
        transacoes_mes = [t for t in transacoes if t['data'].startswith(mes_str)]
        transacoes_ate_mes = [t for t in transacoes if t['data'] <= f"{int(ano):04d}-{int(mes):02d}-31"]
    else:
        transacoes_mes = transacoes
        transacoes_ate_mes = transacoes

    receitas_mes = sum(t['valor'] for t in transacoes_mes if t['tipo_movimentacao'] == 'receita')
    despesas_mes = sum(t['valor'] for t in transacoes_mes if t['tipo_movimentacao'] == 'despesa')
    todas_receitas_ate_mes = sum(t['valor'] for t in transacoes_ate_mes if t['tipo_movimentacao'] == 'receita')
    todas_despesas_ate_mes = sum(t['valor'] for t in transacoes_ate_mes if t['tipo_movimentacao'] == 'despesa')

    return jsonify({
        'saldo': saldo_base + todas_receitas_ate_mes - todas_despesas_ate_mes,
        'receita': receita_fixa + receitas_mes,
        'despesa': despesas_mes,
        'fatura': fatura_cartao
    })

@app.route('/api/contas/<int:user_id>', methods=['GET'])
def get_contas(user_id):
    conn = get_db_connection()
    contas = conn.execute('SELECT * FROM contas WHERE usuario_id = ?', (user_id,)).fetchall()
    conn.close()
    return jsonify([dict(ix) for ix in contas])

@app.route('/api/transacoes/<int:user_id>', methods=['GET'])
def get_transacoes(user_id):
    mes = request.args.get('mes')
    ano = request.args.get('ano')
    conn = get_db_connection()
    transacoes = conn.execute('SELECT t.*, c.nome as nome_conta FROM transacoes t JOIN contas c ON t.conta_id = c.id WHERE c.usuario_id = ? ORDER BY t.data DESC, t.id DESC', (user_id,)).fetchall()
    conn.close()

    if mes and ano:
        mes_str = f"{int(ano):04d}-{int(mes):02d}"
        transacoes = [t for t in transacoes if t['data'].startswith(mes_str)]

    return jsonify([dict(ix) for ix in transacoes])

@app.route('/api/conta', methods=['POST'])
def criar_conta():
    d = request.json
    conn = get_db_connection()
    conn.execute('INSERT INTO contas (usuario_id, nome, tipo, saldo) VALUES (?, ?, ?, ?)', (d['usuario_id'], d['nome'], d['tipo'], d['saldo']))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Ok"}), 201

@app.route('/api/conta/<int:id>', methods=['PUT'])
def editar_conta(id):
    d = request.json
    conn = get_db_connection()
    conn.execute('UPDATE contas SET nome = ?, tipo = ?, saldo = ? WHERE id = ?', (d['nome'], d['tipo'], d['saldo'], id))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Atualizado!"}), 200

@app.route('/api/conta/<int:id>', methods=['DELETE'])
def deletar_conta(id):
    conn = get_db_connection()
    conn.execute('DELETE FROM transacoes WHERE conta_id = ?', (id,))
    conn.execute('DELETE FROM contas WHERE id = ?', (id,))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Deletado!"}), 200

@app.route('/api/transacao', methods=['POST'])
def criar_transacao():
    d = request.json
    conn = get_db_connection()
    conn.execute('INSERT INTO transacoes (conta_id, tipo_movimentacao, categoria, valor, descricao, data) VALUES (?, ?, ?, ?, ?, ?)', (d['conta_id'], d['tipo_movimentacao'], d['categoria'], d['valor'], d['descricao'], d['data']))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Ok"}), 201

@app.route('/api/transacao/<int:id>', methods=['PUT'])
def editar_transacao(id):
    d = request.json
    conn = get_db_connection()
    conn.execute('UPDATE transacoes SET conta_id=?, tipo_movimentacao=?, categoria=?, valor=?, descricao=?, data=? WHERE id=?', (d['conta_id'], d['tipo_movimentacao'], d['categoria'], d['valor'], d['descricao'], d['data'], id))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Atualizada!"}), 200

@app.route('/api/transacao/<int:id>', methods=['DELETE'])
def deletar_transacao(id):
    conn = get_db_connection()
    conn.execute('DELETE FROM transacoes WHERE id = ?', (id,))
    conn.commit()
    conn.close()
    return jsonify({"mensagem": "Deletada!"}), 200

if __name__ == '__main__':
    app.run(debug=True)