import { useState } from 'react';
import type { Sala } from './models/Sala';
import Button from './components/Button';
import Modal from './components/Modal';
import Table from './components/Table';

export default function App() {
  const [aberto, setAberto] = useState(false);

  const salas: Sala[] = [
    { id: 1, nome: 'Sala 101', bloco: 'B', capacidade: 40, possuiProjetor: true },
  ];

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2>Teste de Table e Modal</h2>
        <Button onClick={() => setAberto(true)}>Abrir</Button>
      </div>

      <Table
        data={salas}
        columns={[
          { header: 'Nome', render: (s) => s.nome },
          { header: 'Bloco', render: (s) => s.bloco },
          { header: 'Capacidade', render: (s) => s.capacidade },
          { header: 'Projetor', render: (s) => (s.possuiProjetor ? 'Sim' : 'Não') },
        ]}
        renderActions={(s) => (
          <Button size="sm" onClick={() => alert(s.id)}>
            Editar
          </Button>
        )}
      />

      <Modal show={aberto} title="Teste" onClose={() => setAberto(false)}>
        Olá
      </Modal>
    </div>
  );
}