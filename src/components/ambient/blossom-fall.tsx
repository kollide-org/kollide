import type { CSSProperties } from 'react'

/**
 * Cherry blossom petals drifting down the page. Purely decorative: they never
 * take a click, screen readers skip them, and people who ask for less motion
 * don't see them at all. Only transform is animated, so they stay smooth.
 *
 * The petals are spread with a fixed pattern rather than at random, so the
 * page looks the same on every visit and every render.
 */
const PETALS = Array.from({ length: 16 }, (_, index) => ({
  left: (index * 61 + 7) % 100,
  size: 13 + ((index * 7) % 10),
  duration: 13 + ((index * 5) % 10),
  delay: -((index * 3.7) % 20),
  sway: 18 + ((index * 11) % 26),
  swayDuration: 3.4 + (index % 4) * 0.9,
  drift: ((index % 5) - 2) * 5,
  opacity: 0.55 + ((index * 13) % 35) / 100,
  // Half the petals are left out on phones, where the screen is small.
  phone: index % 2 === 0,
}))

function Petal() {
  return (
    <svg viewBox="0 0 20 20" className="size-full" aria-hidden="true">
      {/* A cherry blossom petal: rounded, with the little notch at its tip. */}
      <path d="M10 19.5C4.2 15.6 2.4 9.4 5.6 4.6 7 2.5 8.6 1.2 10 0.5c1.4.7 3 2 4.4 4.1 3.2 4.8 1.4 11-4.4 14.9z" fill="#f2b3c6" />
      <path d="M10 15.5C6.6 12.6 5.6 8.6 7.6 5.4 8.4 4 9.2 3.1 10 2.6c.8.5 1.6 1.4 2.4 2.8 2 3.2 1 7.2-2.4 10.1z" fill="#fad6e1" />
      <path d="M10 19.5 8.7 16.8 10 17.6 11.3 16.8z" fill="#f7c6d4" />
    </svg>
  )
}

export function BlossomFall() {
  return (
    <div aria-hidden="true" className="blossom-fall pointer-events-none fixed inset-0 z-[45] overflow-hidden">
      {PETALS.map((petal, index) => (
        <span
          key={index}
          className={petal.phone ? 'petal' : 'petal max-sm:hidden'}
          style={
            {
              left: `${petal.left}%`,
              width: petal.size,
              height: petal.size,
              opacity: petal.opacity,
              '--petal-duration': `${petal.duration}s`,
              '--petal-delay': `${petal.delay}s`,
              '--petal-drift': `${petal.drift}vw`,
              '--petal-sway': `${petal.sway}px`,
              '--petal-sway-duration': `${petal.swayDuration}s`,
            } as CSSProperties
          }
        >
          <span>
            <Petal />
          </span>
        </span>
      ))}
    </div>
  )
}
