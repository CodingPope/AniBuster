"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject, type SyntheticEvent } from "react";

interface ModalProps {
  children: ReactNode;
  className?: string;
  label?: string;
  labelledBy?: string;
  /** Focused on open. Without it the browser picks the first control. */
  initialFocus?: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Return true to handle Escape yourself and stay open. */
  onEscape?: () => boolean;
}

/**
 * A native dialog that is open for as long as it is mounted. The browser traps
 * focus and gives it back to whatever opened the dialog.
 */
export function Modal({ children, className, label, labelledBy, initialFocus, onClose, onEscape }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    initialFocus?.current?.focus({ preventScroll: true });
    return () => dialog?.close();
  }, [initialFocus]);

  function handleClose(event: SyntheticEvent<HTMLDialogElement>) {
    // Ignore the close that comes from unmounting. Only the browser's own close counts.
    if (event.currentTarget.isConnected && !event.currentTarget.open) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={className}
      aria-label={label}
      aria-labelledby={labelledBy}
      onClose={handleClose}
      onCancel={(event) => {
        if (onEscape?.()) event.preventDefault();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
