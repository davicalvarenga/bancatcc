import type { ChangeEvent } from 'react';

interface FileInputProps {
  label: string;
  name?: string;
  accept?: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  error?: string;
}

export default function FileInput({
  label,
  name,
  accept,
  onChange,
  error,
}: FileInputProps) {
  return (
    <div className="mb-3">
      <label htmlFor={name} className="form-label">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="file"
        accept={accept}
        onChange={onChange}
        className={`form-control ${error ? 'is-invalid' : ''}`.trim()}
      />
      {error && <div className="invalid-feedback">{error}</div>}
    </div>
  );
}