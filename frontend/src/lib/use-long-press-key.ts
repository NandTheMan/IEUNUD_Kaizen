'use client';

import { useEffect, useRef, useState } from 'react';

interface UseLongPressKeyOptions {
  code: string;
  holdMs?: number;
  disabled?: boolean;
  onLongPress: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function useLongPressKey({
  code,
  holdMs = 800,
  disabled = false,
  onLongPress,
}: UseLongPressKeyOptions) {
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onLongPressRef = useRef(onLongPress);
  useEffect(() => {
    onLongPressRef.current = onLongPress;
  }, [onLongPress]);

  useEffect(() => {
    const cancelHold = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setIsHolding(false);
    };

    if (disabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== code || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableElement(event.target)) return;
      if (timerRef.current) return;

      setIsHolding(true);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setIsHolding(false);
        onLongPressRef.current();
      }, holdMs);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === code) {
        cancelHold();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', cancelHold);

    return () => {
      cancelHold();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', cancelHold);
    };
  }, [code, holdMs, disabled]);

  return { isHolding };
}
