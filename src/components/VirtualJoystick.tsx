import React, { useRef, useState } from 'react';
import { JoystickVector } from '../game/types';

interface VirtualJoystickProps {
  onChange: (vec: JoystickVector) => void;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ onChange }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = 32;

  const updateFromClient = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    setKnobPos({ x: dx, y: dy });
    // Screen Y down is negative forward movement
    onChange({
      x: dx / maxRadius,
      y: -dy / maxRadius,
    });
  };

  const resetStick = () => {
    activePointerRef.current = null;
    setActive(false);
    setKnobPos({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerRef.current !== null) return;
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      aria-label="Movement Joystick"
      className={`pointer-events-auto relative flex h-24 w-24 sm:h-28 sm:w-28 shrink-0 items-center justify-center rounded-full border-2 transition-colors touch-none ${
        active
          ? 'border-orange-400 bg-[#0b1526]/85'
          : 'border-[#334f7d] bg-[#0b1526]/72'
      }`}
    >
      {/* Subtle directional crosshairs */}
      <div className="pointer-events-none absolute inset-3 rounded-full border border-white/12" />
      <div className="pointer-events-none absolute top-2 h-1.5 w-1.5 rounded-full bg-white/40" />
      <div className="pointer-events-none absolute bottom-2 h-1.5 w-1.5 rounded-full bg-white/30" />
      <div className="pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full bg-white/30" />
      <div className="pointer-events-none absolute right-2 h-1.5 w-1.5 rounded-full bg-white/30" />

      {/* Thumb nub (>= 48px touch target) */}
      <div
        style={{
          transform: `translate3d(${knobPos.x}px, ${knobPos.y}px, 0)`,
        }}
        className={`pointer-events-none h-12 w-12 rounded-full border-2 shadow-lg transition-transform duration-75 ${
          active
            ? 'border-orange-200 bg-orange-500'
            : 'border-white/75 bg-white/90'
        }`}
      />
    </div>
  );
};
