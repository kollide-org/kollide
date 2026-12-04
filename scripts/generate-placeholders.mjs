/**
 * Draws the placeholder artwork for the seed data: event covers, hub artwork
 * and monogram avatars, as small SVG files in public/assets.
 *
 * It also draws the photos in each past event's Shared Roll: simple, warm
 * scenes with people whose faces sit exactly where the seed tags them.
 *
 * These stand in for photographs. Every piece is soft, shapeless light in
 * the brand palette, like a photograph out of focus, so the product looks
 * finished until the real photographs replace them. To swap in real images, add the
 * files and change IMAGE_EXTENSION in src/services/mock/seed/assets.ts.
 *
 *   npm run placeholders
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public', 'assets')
const capitals = JSON.parse(readFileSync(join(root, 'scripts', 'gloock-capitals.json'), 'utf8'))

// Read the seed through Vite, so this script always matches the data.
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { PEOPLE } = await server.ssrLoadModule('/src/services/mock/seed/people.ts')
const { buildEvents, buildHubs, HUB_NYE } = await server.ssrLoadModule('/src/services/mock/seed/events.ts')
const { EVENT_CATEGORIES } = await server.ssrLoadModule('/src/services/types/event.ts')
const { ROLL_SHOTS, ROLL_PHOTO_SIZE } = await server.ssrLoadModule('/src/services/mock/seed/rolls.ts')
await server.close()

/** A deterministic random source, seeded from a string. */
function randomFrom(text) {
  let state = 2166136261
  for (const char of text) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CHERRY = '#a63a50'
const DUSTY = '#ba6e63'
const ANTIQUE = '#f0e7d8'
const INK = '#2a2224'
const WINE = '#6e2233'
const GOLD = '#d9b26a'

/** [background from, background to, first light, second light, third light, blend mode] */
const PALETTES = {
  rose: ['#f3e6d6', '#e7c6ba', CHERRY, DUSTY, WINE, 'multiply'],
  wine: ['#7a2639', '#3d1622', '#c75a6f', '#e0a090', ANTIQUE, 'screen'],
  clay: ['#ecd2b8', '#cf9a7b', CHERRY, '#f6e9da', '#7a3b2e', 'multiply'],
  night: [INK, '#4c2a3b', DUSTY, CHERRY, GOLD, 'screen'],
  sage: ['#e3e6d6', '#bcc7a9', '#7f9a7a', CHERRY, '#3f5140', 'multiply'],
  blush: ['#f7e7df', '#ecc7bc', DUSTY, GOLD, CHERRY, 'multiply'],
  gold: ['#2d2022', '#5c2031', GOLD, CHERRY, ANTIQUE, 'screen'],
}

const CATEGORY_PALETTE = {
  house_party: 'wine',
  games: 'clay',
  food_drink: 'blush',
  music: 'night',
  outdoors: 'sage',
  arts: 'rose',
  wellness: 'sage',
  nightlife: 'night',
}

const round = (value) => Math.round(value * 10) / 10

const grain = (id) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .45 0 0 0 .22 0"/></filter>`

/**
 * Soft light with no shapes: a base gradient, three wide pools of colour with
 * blurred edges, and a film of grain. It reads as a photograph out of focus,
 * a stand-in for the real photograph that will replace it.
 */
function composition(key, width, height, paletteName) {
  const random = randomFrom(key)
  const [from, to, first, second, detail, blend] = PALETTES[paletteName]
  const angle = Math.floor(random() * 360)
  const pool = (colour, id) => {
    const cx = round(0.1 + random() * 0.8)
    const cy = round(0.1 + random() * 0.8)
    const r = round(0.45 + random() * 0.35)
    return [
      `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${colour}" stop-opacity="${round(0.55 + random() * 0.3)}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`,
      `<rect width="${width}" height="${height}" fill="url(#${id})" style="mix-blend-mode:${blend}"/>`,
    ]
  }
  const pools = [pool(first, 'p1'), pool(second, 'p2'), pool(detail, 'p3')]

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice">`,
    `<defs><linearGradient id="g" gradientTransform="rotate(${angle} .5 .5)"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>${pools.map((item) => item[0]).join('')}${grain('n')}</defs>`,
    `<rect width="${width}" height="${height}" fill="url(#g)"/>`,
    ...pools.map((item) => item[1]),
    `<rect width="${width}" height="${height}" filter="url(#n)" opacity=".55" style="mix-blend-mode:soft-light"/>`,
    `</svg>`,
  ].join('')
}

const AVATAR_TONES = [
  ['#f1d9d6', '#e6b8ae', CHERRY, WINE],
  ['#ecdccf', '#d9b79d', '#7a3b2e', CHERRY],
  [CHERRY, WINE, '#f6e9da', DUSTY],
  [DUSTY, '#9c5247', '#f6e9da', WINE],
  ['#e3e6d6', '#bcc7a9', '#3f5140', '#7f9a7a'],
  ['#f3e6d6', '#e3cba9', WINE, GOLD],
  [INK, '#4c2a3b', '#f0c9c0', DUSTY],
  ['#f7e7df', '#eac9a8', CHERRY, GOLD],
]

/** A monogram: the person’s initial in the display font, over a soft pool of light. */
function avatar(person, variant) {
  const size = 400
  const random = randomFrom(`${person.id}-${variant}`)
  const tone = AVATAR_TONES[Math.floor(randomFrom(person.id)() * AVATAR_TONES.length + variant - 1) % AVATAR_TONES.length]
  const [from, to, ink, accent] = tone
  const glyph = capitals[person.firstName[0].toUpperCase()]
  const glyphHeight = glyph.y2 - glyph.y1
  const scale = (size * (variant === 3 ? 0.3 : 0.44)) / glyphHeight
  const x = size / 2 - ((glyph.x1 + glyph.x2) / 2) * scale
  const y = size / 2 - ((glyph.y1 + glyph.y2) / 2) * scale
  const cx = size * (0.26 + random() * 0.5)
  const cy = size * (0.62 + random() * 0.24)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">`,
    `<defs><linearGradient id="g" gradientTransform="rotate(${45 + variant * 30} .5 .5)"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient><radialGradient id="l" cx="${round(cx / size)}" cy="${round(cy / size)}" r=".7"><stop offset="0" stop-color="${accent}" stop-opacity=".35"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="${size}" height="${size}" fill="url(#g)"/>`,
    `<rect width="${size}" height="${size}" fill="url(#l)"/>`,
    `<path transform="translate(${round(x)} ${round(y)}) scale(${round(scale * 1000) / 1000})" fill="${ink}" d="${glyph.d}"/>`,
    `</svg>`,
  ].join('')
}

/** [wall from, wall to, prop colour, glow colour, floor or table colour] for each kind of place. */
const SCENES = {
  pub: ['#3b2420', '#6e3b2b', '#2a1a17', '#ffcf86', '#5a3424'],
  park: ['#f3e3c2', '#bfd3b0', '#4f6b45', '#fff1cf', '#cdb38c'],
  table: ['#3a1c26', '#6e2a3a', '#2a1419', '#ffd28f', '#efe3d0'],
  room: ['#e9d2b4', '#c99c7a', '#8a5a3c', '#ffe2b0', '#7a4a30'],
  terrace: ['#231a33', '#4c2a4b', '#1c1426', '#ffd98a', '#3a2836'],
  court: ['#dcdcc8', '#b9bfa6', '#6f7458', '#fffbe8', '#c79a62'],
  cafe: ['#f2e2cb', '#d8b892', '#9a6b48', '#fff3d6', '#8a5c3d'],
  street: ['#1f1a24', '#43283a', '#141018', '#ffc46b', '#2b2128'],
}
/** Scenes where people sit behind a table, so the table is drawn in front of them. */
const SEATED = new Set(['pub', 'table', 'room', 'cafe'])
const SKIN = ['#8d5a43', '#a8714f', '#6e4433', '#c08a64', '#7d4f3a', '#b57e5a', '#5e3a2b']
const HAIR = ['#1d1412', '#2b1b16', '#3a2419', '#120d0c', '#4a2e20']
const CLOTHES = [CHERRY, '#3f5140', '#d9b26a', '#2f4a63', '#f0e7d8', '#7a3b2e', '#6e2233', '#5d7f86']

/** One person: shoulders, neck, face, hair, and a simple face so a blur over it reads as a face. */
function person(random, cx, cy, r, floor) {
  const skin = SKIN[Math.floor(random() * SKIN.length)]
  const hair = HAIR[Math.floor(random() * HAIR.length)]
  const cloth = CLOTHES[Math.floor(random() * CLOTHES.length)]
  const rx = r * 0.84
  const shoulderY = cy + r * 1.55
  const width = r * (2 + random() * 0.5)
  const longHair = random() < 0.5
  const eyeY = cy + r * 0.05
  const tilt = round((random() - 0.5) * 10)
  return [
    `<g transform="rotate(${tilt} ${round(cx)} ${round(cy + r)})">`,
    `<path fill="${cloth}" d="M${round(cx - width)} ${floor} C${round(cx - width)} ${round(shoulderY + r * 0.2)} ${round(cx - width * 0.7)} ${round(shoulderY)} ${round(cx)} ${round(shoulderY - r * 0.1)} C${round(cx + width * 0.7)} ${round(shoulderY)} ${round(cx + width)} ${round(shoulderY + r * 0.2)} ${round(cx + width)} ${floor}Z"/>`,
    longHair ? `<path fill="${hair}" d="M${round(cx - rx * 1.12)} ${round(cy - r * 0.2)} Q${round(cx - rx * 1.3)} ${round(cy + r * 1.5)} ${round(cx - rx * 0.6)} ${round(cy + r * 1.6)} L${round(cx + rx * 0.6)} ${round(cy + r * 1.6)} Q${round(cx + rx * 1.3)} ${round(cy + r * 1.5)} ${round(cx + rx * 1.12)} ${round(cy - r * 0.2)}Z"/>` : '',
    `<rect fill="${skin}" x="${round(cx - r * 0.32)}" y="${round(cy + r * 0.6)}" width="${round(r * 0.64)}" height="${round(r * 1)}" rx="${round(r * 0.2)}"/>`,
    `<ellipse fill="${skin}" cx="${round(cx)}" cy="${round(cy)}" rx="${round(rx)}" ry="${round(r)}"/>`,
    `<path fill="${hair}" d="M${round(cx - rx * 1.04)} ${round(cy + r * 0.05)} C${round(cx - rx * 1.1)} ${round(cy - r * 1.25)} ${round(cx + rx * 1.1)} ${round(cy - r * 1.25)} ${round(cx + rx * 1.04)} ${round(cy + r * 0.05)} C${round(cx + rx * 0.7)} ${round(cy - r * 0.55)} ${round(cx - rx * 0.5)} ${round(cy - r * 0.7)} ${round(cx - rx * 1.04)} ${round(cy + r * 0.05)}Z"/>`,
    `<ellipse fill="#1a1110" cx="${round(cx - rx * 0.36)}" cy="${round(eyeY)}" rx="${round(r * 0.08)}" ry="${round(r * 0.11)}"/>`,
    `<ellipse fill="#1a1110" cx="${round(cx + rx * 0.36)}" cy="${round(eyeY)}" rx="${round(r * 0.08)}" ry="${round(r * 0.11)}"/>`,
    `<path fill="none" stroke="#3a1f1a" stroke-width="${round(r * 0.07)}" stroke-linecap="round" d="M${round(cx - rx * 0.32)} ${round(cy + r * 0.45)} Q${round(cx)} ${round(cy + r * (0.62 + random() * 0.18))} ${round(cx + rx * 0.32)} ${round(cy + r * 0.45)}"/>`,
    `<ellipse fill="${CHERRY}" opacity=".18" cx="${round(cx - rx * 0.55)}" cy="${round(cy + r * 0.32)}" rx="${round(r * 0.16)}" ry="${round(r * 0.1)}"/>`,
    `<ellipse fill="${CHERRY}" opacity=".18" cx="${round(cx + rx * 0.55)}" cy="${round(cy + r * 0.32)}" rx="${round(r * 0.16)}" ry="${round(r * 0.1)}"/>`,
    `</g>`,
  ].join('')
}

/** The room behind the people: lights, trees or a stall, depending on the place. */
function backdrop(scene, random, size) {
  const [, , prop, glow] = SCENES[scene]
  const parts = []
  const glowDot = (x, y, radius, opacity = 0.9) =>
    `<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius * 4)}" fill="url(#glow)" opacity="${round(opacity * 0.7)}"/><circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}" fill="${glow}" opacity="${opacity}"/>`
  if (scene === 'pub' || scene === 'table') {
    for (let i = 0; i < 5; i += 1) {
      const x = size * (0.1 + i * 0.2 + (random() - 0.5) * 0.06)
      const y = size * (0.08 + random() * 0.1)
      parts.push(`<line x1="${round(x)}" y1="0" x2="${round(x)}" y2="${round(y)}" stroke="${prop}" stroke-width="3"/>`, glowDot(x, y, size * 0.014))
    }
  }
  if (scene === 'terrace') {
    const points = Array.from({ length: 14 }, (_, i) => [size * (i / 13), size * (0.1 + Math.sin((i / 13) * Math.PI) * 0.1)])
    parts.push(`<path fill="none" stroke="${prop}" stroke-width="2" d="M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join(' L')}"/>`)
    for (const [x, y] of points) parts.push(glowDot(x, y + 6, size * 0.007))
  }
  if (scene === 'park') {
    for (let i = 0; i < 6; i += 1) {
      const x = size * (i / 5) + (random() - 0.5) * 80
      parts.push(`<circle cx="${round(x)}" cy="${round(size * (0.05 + random() * 0.12))}" r="${round(size * (0.14 + random() * 0.08))}" fill="${prop}" opacity="${round(0.55 + random() * 0.3)}"/>`)
    }
    parts.push(glowDot(size * (0.2 + random() * 0.6), size * 0.24, size * 0.03, 0.8))
  }
  if (scene === 'room' || scene === 'cafe') {
    parts.push(`<rect x="${round(size * 0.62)}" y="${round(size * 0.08)}" width="${round(size * 0.3)}" height="${round(size * 0.34)}" rx="6" fill="${glow}" opacity=".55"/>`)
    parts.push(glowDot(size * 0.16, size * 0.2, size * 0.03, 0.85))
  }
  if (scene === 'court') {
    parts.push(`<rect x="0" y="${round(size * 0.52)}" width="${size}" height="6" fill="#f7f4e6" opacity=".7"/>`)
    for (let i = 0; i < 4; i += 1) parts.push(glowDot(size * (0.15 + i * 0.23), size * 0.06, size * 0.02, 0.9))
  }
  if (scene === 'street') {
    for (let i = 0; i < 4; i += 1) {
      const x = size * (0.04 + i * 0.25)
      parts.push(`<rect x="${round(x)}" y="${round(size * 0.12)}" width="${round(size * 0.2)}" height="${round(size * 0.18)}" rx="4" fill="${glow}" opacity="${round(0.45 + random() * 0.35)}"/>`)
      parts.push(glowDot(x + size * 0.1, size * 0.1, size * 0.012))
    }
  }
  return parts.join('')
}

/** A roll photo: a place, the people in it, and the look of a disposable camera. */
function rollPhoto(eventId, index, shot) {
  const size = ROLL_PHOTO_SIZE
  const random = randomFrom(`${eventId}-${index}`)
  const [from, to, , glow, floor] = SCENES[shot.scene]
  const seated = SEATED.has(shot.scene)
  const tableTop = size * (shot.scene === 'room' ? 0.6 : 0.66)
  const people = shot.figures.map(([x, y, r]) => person(random, (x / 100) * size, (y / 100) * size, (r / 100) * size, size))
  const leakX = round(random() < 0.5 ? 0.05 : 0.95)
  const leakY = round(random() < 0.5 ? 0.08 : 0.92)

  const props = []
  if (seated) {
    props.push(`<rect x="0" y="${round(tableTop)}" width="${size}" height="${round(size - tableTop)}" fill="${floor}"/>`)
    props.push(`<rect x="0" y="${round(tableTop)}" width="${size}" height="10" fill="#000" opacity=".18"/>`)
    for (let i = 0; i < 5; i += 1) {
      const x = size * (0.1 + random() * 0.8)
      const y = tableTop + size * (0.04 + random() * 0.12)
      props.push(`<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(size * (0.04 + random() * 0.03))}" ry="${round(size * 0.018)}" fill="${random() < 0.5 ? ANTIQUE : GOLD}" opacity=".8"/>`)
    }
  } else {
    props.push(`<rect x="0" y="${round(size * 0.78)}" width="${size}" height="${round(size * 0.22)}" fill="${floor}" opacity=".55"/>`)
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">`,
    `<defs>`,
    `<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`,
    `<radialGradient id="glow"><stop offset="0" stop-color="${glow}" stop-opacity=".9"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="leak" cx="${leakX}" cy="${leakY}" r=".75"><stop offset="0" stop-color="#ff8a3d" stop-opacity=".55"/><stop offset=".5" stop-color="#ff5f6d" stop-opacity=".12"/><stop offset="1" stop-color="#ff5f6d" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="v" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>`,
    grain('n'),
    `</defs>`,
    `<g>`,
    `<rect width="${size}" height="${size}" fill="url(#w)"/>`,
    backdrop(shot.scene, random, size),
    seated ? people.join('') + props.join('') : props.join('') + people.join(''),
    `</g>`,
    `<rect width="${size}" height="${size}" fill="url(#leak)" style="mix-blend-mode:screen"/>`,
    `<rect width="${size}" height="${size}" fill="url(#v)"/>`,
    `<rect width="${size}" height="${size}" filter="url(#n)" opacity=".7" style="mix-blend-mode:soft-light"/>`,
    `</svg>`,
  ].join('')
}

function write(folder, name, svg) {
  mkdirSync(join(out, folder), { recursive: true })
  writeFileSync(join(out, folder, `${name}.svg`), `${svg}\n`)
}

const events = buildEvents(new Date()).filter((event) => !event.id.startsWith('ev-past-'))
for (const event of events) {
  const palette = event.hubId === HUB_NYE ? 'gold' : CATEGORY_PALETTE[event.category]
  write('covers', event.slug, composition(event.slug, 1200, 800, palette))
}
for (const category of EVENT_CATEGORIES) {
  write('covers', `category-${category}`, composition(`category-${category}`, 1200, 800, CATEGORY_PALETTE[category]))
}

const HUB_PALETTE = { 'new-years-eve': 'gold', 'long-weekend-outdoors': 'sage' }
for (const hub of buildHubs(new Date())) {
  write('hubs', hub.slug, composition(hub.slug, 1600, 900, HUB_PALETTE[hub.slug] ?? 'rose'))
}

for (const person of PEOPLE) {
  for (const variant of [1, 2, 3]) write('avatars', `${person.id}-${variant}`, avatar(person, variant))
}

let rollPhotos = 0
for (const [eventId, shots] of Object.entries(ROLL_SHOTS)) {
  shots.forEach((shot, index) => {
    write('moments', `${eventId}-${index + 1}`, rollPhoto(eventId, index, shot))
    rollPhotos += 1
  })
}

console.log(`Wrote ${events.length + EVENT_CATEGORIES.length} covers, ${PEOPLE.length * 3} avatars, ${rollPhotos} roll photos and hub artwork to public/assets`)
