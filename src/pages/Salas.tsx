import { useEffect, useState } from 'react';
import type { Sala } from '../models/Sala';
import { salaService } from '../services/salaService';
import Alert from '../components/Alert';
import Button from '../components/Button';
import Table from '../components/Table';

export default function Salas() {
  const [salas, setSalas] = useState<Sala[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  async function carregar() {
    try {
      setSalas(await salaService.listar());
    } catch {
      setErro('Não foi possível carregar as salas. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2>Salas</h2>
        <Button>Nova sala</Button>
      </div>

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <Table
          data={salas}
          columns={[
            { header: 'Nome', render: (s) => s.nome },
            { header: 'Bloco', render: (s) => s.bloco },
            { header: 'Capacidade', render: (s) => s.capacidade },
            { header: 'Projetor', render: (s) => (s.possuiProjetor ? 'Sim' : 'Não') },
          ]}
          renderActions={() => (
            <div className="d-flex gap-2">
              <Button size="sm" variant="outline-primary">
                Editar
              </Button>
              <Button size="sm" variant="danger">
                Excluir
              </Button>
            </div>
          )}
        />
      )}
    </div>
  );
}