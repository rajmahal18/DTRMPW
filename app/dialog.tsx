'use client';
import {useEffect, useRef, type ReactNode} from 'react';

/** Native modal supplies focus containment, Escape dismissal and focus restoration. */
export function Dialog({title, close, children}: {title: string; close: () => void; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {ref.current?.showModal();}, []);
  return <dialog ref={ref} className="review-dialog" aria-labelledby="dialog-title" onCancel={close} onClose={close}>
    <div className="dialog-heading"><h2 id="dialog-title">{title}</h2><button autoFocus className="quiet" onClick={close}>Close</button></div>
    {children}
  </dialog>;
}
