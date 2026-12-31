import React, { useRef } from 'react';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  accentColor?: string;
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}

/**
 * Pointer-tracking spotlight card powered by direct CSS custom properties.
 * Updates --mx / --my / --spot-opacity on the DOM node with zero React re-renders.
 */
export function SpotlightCard({
  accentColor = '#8B5CF6',
  children,
  className = '',
  interactive = true,
  onMouseMove,
  onMouseEnter,
  onMouseLeave,
  style,
  ...rest
}: SpotlightCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (interactive && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      containerRef.current.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      containerRef.current.style.setProperty('--my', `${event.clientY - rect.top}px`);
      containerRef.current.style.setProperty('--spot-opacity', '1');
    }
    onMouseMove?.(event);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMove}
      onMouseEnter={(e) => {
        if (interactive && containerRef.current) {
          containerRef.current.style.setProperty('--spot-opacity', '1');
        }
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        if (interactive && containerRef.current) {
          containerRef.current.style.setProperty('--spot-opacity', '0');
        }
        onMouseLeave?.(e);
      }}
      style={
        {
          '--mx': '50%',
          '--my': '50%',
          '--spot-opacity': '0',
          ...style,
        } as React.CSSProperties
      }
      className={`relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131A]/80 backdrop-blur-xl transition-colors duration-200 hover:border-white/[0.16] ${className}`}
      {...rest}
    >
      {interactive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: 'var(--spot-opacity, 0)',
            background: `radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), ${accentColor}22, transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
