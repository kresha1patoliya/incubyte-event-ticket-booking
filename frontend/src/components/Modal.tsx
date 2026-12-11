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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl`}
      >
        {children}
      </div>
    </div>
  );
}
