import { useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "./button";
import { Modal } from "./modal";

interface Props extends Omit<ButtonProps, "onClick"> {
  /** Вопрос в заголовке окна. */
  question: string;
  /** Что произойдёт после подтверждения. */
  details: ReactNode;
  confirmText: string;
  onConfirm: () => void;
}

/** Необратимое действие: сначала спрашивает в модальном окне. */
export function ConfirmButton({ question, details, confirmText, onConfirm, ...props }: Props) {
  const [isAsking, setIsAsking] = useState(false);
  const close = () => setIsAsking(false);
  return (
    <>
      <Button {...props} onClick={() => setIsAsking(true)} />
      {isAsking && (
        <Modal
          title={question}
          onClose={close}
          actions={
            <>
              <Button onClick={close}>Отмена</Button>
              <Button
                variant="danger"
                onClick={() => {
                  close();
                  onConfirm();
                }}
              >
                {confirmText}
              </Button>
            </>
          }
        >
          <div>{details}</div>
        </Modal>
      )}
    </>
  );
}
