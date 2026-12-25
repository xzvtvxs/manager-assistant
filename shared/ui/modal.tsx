import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./modal.module.css";

interface Props {
  title: string;
  children?: ReactNode;
  /** Кнопки внизу окна. */
  actions: ReactNode;
  /** Пока действие выполняется, окно не закрывается. */
  isBusy?: boolean;
  onClose: () => void;
}

/** Окно поверх страницы. Открыто, пока отрисовано. Фокус внутри удерживает и потом возвращает сам <dialog>. */
export function Modal({ title, children, actions, isBusy = false, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const requestClose = () => {
    if (!isBusy) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      // Браузер может закрыть окно и сам, если Escape нажали несколько раз подряд.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className={styles.content}>
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className={styles.actions}>{actions}</div>
      </div>
    </dialog>
  );
}
