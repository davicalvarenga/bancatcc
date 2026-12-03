import Alert from './components/Alert';
import Badge from './components/Badge';
import Button from './components/Button';
import Card from './components/Card';

export default function App() {
  return (
    <div className="container py-4">
      <Card title="Teste de Componentes">
        <Alert variant="success">Funcionou!</Alert>
        <div className="d-flex align-items-center gap-2">
          <Badge variant="primary">Ativo</Badge>
          <Button variant="danger" size="sm" onClick={() => alert('clicou')}>
            Excluir
          </Button>
        </div>
      </Card>
    </div>
  );
}