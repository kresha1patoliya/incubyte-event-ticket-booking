import type { ReactNode } from 'react';

interface ModalProps {
  titleId: string;
  maxWidthClass?: string;
  children: ReactNode;
}

export function Modal({
  titleId,
  maxWidthClass = 'max-w-md',
  children,
}: ModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/60 p-4 backdrop-blur-xs"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto rounded-2xl border border-indigo-100 bg-white p-6 shadow-2xl shadow-indigo-950/20`}
      >
        {children}
      </div>
    </div>
  );
}
