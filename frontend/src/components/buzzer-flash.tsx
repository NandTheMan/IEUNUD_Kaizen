'use client';

import { cn } from '@/lib/utils';
import { useEffect, useRef, useState } from 'react';
import { useSocket } from './socket-provider';

/**
 * BuzzerFlash — global full-screen amber shine overlay.
 *
 * Mounts once in RootLayout. On every `buzzer_tick` or `buzzer_completed`
 * WebSocket event it plays a brief golden gradient sweep, then vanishes.
 * pointer-events-none so it never interrupts worker interaction.
 */
export function BuzzerFlash() {
  const { socket } = useSocket();
  const [flashing, setFlashing] = useState(false);
  const timeout = useRef<NodeJS.Timeout | null>(null);

  const flash = () => {
    setFlashing(true);
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setFlashing(false), 900);
  };

  useEffect(() => {
    if (!socket) return;
    socket.on('buzzer_tick', flash);
    socket.on('buzzer_completed', flash);
    return () => {
      socket.off('buzzer_tick', flash);
      socket.off('buzzer_completed', flash);
    };
  }, [socket]);

  useEffect(() => () => { if (timeout.current) clearTimeout(timeout.current); }, []);

  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none fixed inset-0 z-[9999]',
        // Radial shine from top — mimics a studio flash sweeping across
        'bg-[radial-gradient(ellipse_180%_60%_at_50%_-10%,rgba(253,224,71,0.28)_0%,rgba(253,224,71,0.10)_40%,transparent_70%)]',
        'transition-opacity',
        flashing ? 'opacity-100 duration-75' : 'opacity-0 duration-700',
      )}
    />
  );
}

