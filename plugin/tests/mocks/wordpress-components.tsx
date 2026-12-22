import type { ReactNode } from 'react';

export function Button({ children, onClick, disabled, variant }: { children: ReactNode; onClick?: () => void; disabled?: boolean; variant?: string }) {
  return <button type="button" data-variant={variant} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <div role="alert">{children}</div>;
}

export function PanelBody({ children, title }: { children: ReactNode; title: string }) {
  return <section><h2>{title}</h2>{children}</section>;
}

export function Spinner() {
  return <span>Loading</span>;
}
