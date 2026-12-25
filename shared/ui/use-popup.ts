import { useEffectEvent, useLayoutEffect, useRef } from "react";

const GAP = 4;
const EDGE = 8;

/**
 * Всплывающее окно рядом с кнопкой. Элементу окна нужен popover="manual": так он рисуется поверх всего
 * и не обрезается прокручиваемыми панелями. Окно закрывают нажатие вне его, прокрутка страницы и изменение размера.
 */
export function usePopup<Popup extends HTMLElement>(isOpen: boolean, onClose: () => void) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<Popup>(null);
  const close = useEffectEvent(onClose);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const popup = popupRef.current;
    if (!isOpen || !anchor || !popup) return;
    popup.showPopover();
    place(anchor, popup);

    const isInside = (target: EventTarget | null) =>
      target instanceof Node && (popup.contains(target) || anchor.contains(target));
    const handleOutside = (event: Event) => {
      if (!isInside(event.target)) close();
    };
    const handleResize = () => close();
    document.addEventListener("pointerdown", handleOutside, true);
    window.addEventListener("scroll", handleOutside, true);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("pointerdown", handleOutside, true);
      window.removeEventListener("scroll", handleOutside, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [isOpen]);

  return { anchorRef, popupRef };
}

function place(anchor: HTMLElement, popup: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  popup.style.minWidth = `${rect.width}px`;
  const below = window.innerHeight - rect.bottom - GAP - EDGE;
  const above = rect.top - GAP - EDGE;
  const opensUp = popup.offsetHeight > below && above > below;
  popup.style.maxHeight = `${Math.max(120, opensUp ? above : below)}px`;
  const left = Math.min(rect.left, document.documentElement.clientWidth - popup.offsetWidth - EDGE);
  popup.style.left = `${Math.max(EDGE, left)}px`;
  popup.style.top = `${opensUp ? rect.top - GAP - popup.offsetHeight : rect.bottom + GAP}px`;
}
