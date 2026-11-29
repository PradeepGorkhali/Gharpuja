import React from 'react';

const PARTICLES = [
  ['☾', 'moon', '5%', '82%', '-3s', '18s', '1.6rem'],
  ['✦', 'star', '12%', '42%', '-12s', '23s', '1.1rem'],
  ['✧', 'star', '19%', '91%', '-7s', '20s', '1rem'],
  ['☼', 'sun', '26%', '65%', '-16s', '25s', '1.8rem'],
  ['⋆', 'star', '33%', '23%', '-5s', '19s', '1.2rem'],
  ['☽', 'moon', '39%', '75%', '-19s', '24s', '1.5rem'],
  ['✧', 'star', '46%', '48%', '-9s', '21s', '1rem'],
  ['✦', 'star', '53%', '88%', '-14s', '26s', '1.2rem'],
  ['☼', 'sun', '60%', '31%', '-2s', '18s', '1.7rem'],
  ['⋆', 'star', '67%', '70%', '-21s', '25s', '1.1rem'],
  ['☾', 'moon', '74%', '16%', '-11s', '22s', '1.5rem'],
  ['✧', 'star', '81%', '55%', '-6s', '20s', '1rem'],
  ['✦', 'star', '88%', '86%', '-17s', '24s', '1.2rem'],
  ['☽', 'moon', '95%', '36%', '-4s', '19s', '1.4rem'],
  ['⋆', 'star', '9%', '12%', '-18s', '26s', '1rem'],
  ['☼', 'sun', '30%', '96%', '-10s', '22s', '1.7rem'],
  ['✧', 'star', '57%', '9%', '-22s', '25s', '1rem'],
  ['☾', 'moon', '78%', '95%', '-8s', '21s', '1.5rem'],
];

export function ParticleBackground() {
  return (
    <div className="particle-background" aria-hidden="true">
      {PARTICLES.map(([symbol, type, left, top, delay, duration, size], index) => (
        <span
          className={`particle-background__object particle-background__object--${type}`}
          key={`${symbol}-${index}`}
          style={{
            left,
            top,
            fontSize: size,
            '--particle-delay': delay,
            '--particle-duration': duration,
          }}
        >
          {symbol}
        </span>
      ))}
    </div>
  );
}
