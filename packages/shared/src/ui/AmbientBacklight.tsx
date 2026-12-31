import { motion } from 'framer-motion';

interface AmbientBacklightProps {
  accentColor: string;
  secondaryColor?: string;
  intensity?: 'subtle' | 'medium';
}

export function AmbientBacklight({
  accentColor,
  secondaryColor = '#38BDF8',
  intensity = 'medium',
}: AmbientBacklightProps) {
  const primaryAlpha = intensity === 'subtle' ? '18' : '26';
  const secondaryAlpha = intensity === 'subtle' ? '0C' : '14';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <motion.div
        animate={{
          background: `radial-gradient(62% 52% at 72% 16%, ${accentColor}${primaryAlpha} 0%, transparent 72%)`,
        }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
        className="absolute inset-0"
      />
      <motion.div
        animate={{
          background: `radial-gradient(48% 44% at 14% 88%, ${secondaryColor}${secondaryAlpha} 0%, transparent 74%)`,
        }}
        transition={{ duration: 0.75, ease: 'easeOut' }}
        className="absolute inset-0"
      />
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.85) 0.75px, transparent 0.75px)',
          backgroundSize: '22px 22px',
        }}
      />
    </div>
  );
}
