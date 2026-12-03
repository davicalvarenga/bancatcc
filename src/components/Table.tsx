import type { ReactNode } from 'react';

export interface Column<T> {
  header: string;
  render: (item: T) => ReactNode;
}

interface TableProps<T extends { id: number }> {
  columns: Column<T>[];
  data: T[];
  renderActions?: (item: T) => ReactNode;
}

export default function Table<T extends { id: number }>({
  columns,
  data,
  renderActions,
}: TableProps<T>) {
  const totalColumns = columns.length + (renderActions ? 1 : 0);

  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle">
        <thead>
          <tr>
            {columns.map((coluna, index) => (
              <th key={index}>{coluna.header}</th>
            ))}
            {renderActions && <th>Ações</th>}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={totalColumns} className="text-center text-muted">
                Nenhum registro encontrado
              </td>
            </tr>
          ) : (
            data.map((item) => (
              <tr key={item.id}>
                {columns.map((coluna, index) => (
                  <td key={index}>{coluna.render(item)}</td>
                ))}
                {renderActions && <td>{renderActions(item)}</td>}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}