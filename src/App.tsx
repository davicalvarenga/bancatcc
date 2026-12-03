import { useState } from 'react';
import Card from './components/Card';
import Input from './components/Input';

export default function App() {
  const [nome, setNome] = useState('');

  return (
    <div className="container py-4">
      <Card title="Teste de Formulário">
        <Input
          label="Nome"
          name="nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          error={nome === '' ? 'Informe o nome' : undefined}
        />
      </Card>
    </div>
  );
}