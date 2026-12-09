// Shared by LandingTablet (page) and TabletScene (3D scene).
//
// Story time `t` runs from 0 to CHAPTERS across the whole scroll.
// Chapter i spans t = i .. i + 1:
//   0 hero · 1 order · 2 pick · 3 charge · 4 report · 5 finale
export const CHAPTERS = 6

// How much scrolling each chapter gets, relative to the others.
// Charge is the busiest (cash, receipt), so it gets the most room.
export const CHAPTER_WEIGHTS = [1, 1, 1.1, 1.7, 1.1, 1]
export const TOTAL_WEIGHT = CHAPTER_WEIGHTS.reduce((a, b) => a + b, 0)

// Scroll progress (0..1) -> story time t
export function timeAt(progress: number) {
  let x = Math.min(Math.max(progress, 0), 1) * TOTAL_WEIGHT
  for (let i = 0; i < CHAPTERS; i++) {
    const w = CHAPTER_WEIGHTS[i] ?? 1
    if (x <= w || i === CHAPTERS - 1) return i + Math.min(x / w, 1)
    x -= w
  }
  return CHAPTERS
}

// Story time t -> scroll progress (0..1)
export function progressAt(t: number) {
  const i = Math.min(Math.floor(t), CHAPTERS - 1)
  let before = 0
  for (let j = 0; j < i; j++) before += CHAPTER_WEIGHTS[j] ?? 1
  return (before + (t - i) * (CHAPTER_WEIGHTS[i] ?? 1)) / TOTAL_WEIGHT
}

// Where each nav button jumps to (in t), picked so the matching screen is on show
export const VIEW = {
  order: 1.6,
  pick: 2.9,
  charge: 3.5,
  report: 4.65,
}