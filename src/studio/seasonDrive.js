import { planDrive } from '../lib/fantasySeason'

// The fantasy season on the TV, as one drive down the field in the same big pixels as the game
// it replaces. Each week is a play (planDrive), and it ends on where the season stands.
//
// It plays once in under five seconds (WCAG 2.2.2) and ends on a frame that reads by itself.
// It's drawn small and blown up, and a phone shows the TV about 270px wide, so what has to be
// read is set in letters of 2 or 3 (10 or 15 of these pixels tall).
const WIDTH = 320
const HEIGHT = 178
const SCALE = 4
const FIELD = { top: 38, bottom: 120 }
const LEAD = .35 // before the first play
const PLAY = .32
const LONGEST = 3.9 // for all the plays together
const DEADLINE = 4900 // however slowly it's drawn, in milliseconds
const COLORS = { won: '#d8ff9a', split: '#ffd35c', lost: '#ff7b70', stopped: '#ff7b70' }
const CREAM = '#fff8e6'
const NIGHT = '#15101f'

// Five pixels tall and mostly three wide, row by row.
const GLYPHS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '1000111011101011000110001', N: '10011101101110011001', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '1000110001101011101110001', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111',
  4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001111', '-': '000000111000000', '+': '000010111010000', '.': '000000000000010', '·': '000000010000000',
}
const wide = letter => (GLYPHS[letter]?.length ?? 15) / 5
const lengthOf = (words, size) => [...words].reduce((sum, letter) => sum + (wide(letter) + 1) * size, -size)

// Where the crowd stands and the confetti falls: scattered, but the same in every frame.
let seed = 717
const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
const CROWD = Array.from({ length: 210 }, () => [rand() * 316, 20 + rand() * 16, Math.floor(rand() * 4)])
const CONFETTI = Array.from({ length: 110 }, () => [rand() * 318, rand() * 116, Math.floor(rand() * 4)])

// What the scoreboard says at the end: a headline, and the line under it.
export function driveEnding({ weeks, playoffs }) {
  const { state, round, toGo, week } = playoffs ?? {}
  if (state === 'champion') return ['Touchdown', 'League champion']
  if (state === 'runner-up') return ['Runner-up', 'Lost the final']
  if (state === 'out') return ['Stopped short', `Out in the ${round}`]
  if (state === 'missed') return ['Season over', 'Missed the playoffs']
  if (state === 'alive') return [`${toGo} ${toGo === 1 ? 'win' : 'wins'} to go`, week ? `${round} · week ${week}` : round]
  return [`After week ${weeks.at(-1).week}`, 'Season under way']
}

export function seasonDrive(texture, season) {
  const { plays, at: end } = planDrive(season)
  const { wins, losses, ties } = season.record
  const before = texture.image
  const screen = document.createElement('canvas')
  screen.width = WIDTH * SCALE
  screen.height = HEIGHT * SCALE
  const out = screen.getContext('2d')
  const small = document.createElement('canvas')
  small.width = WIDTH
  small.height = HEIGHT
  const c = small.getContext('2d')
  const each = Math.min(PLAY, LONGEST / plays.length)
  const length = LEAD + each * plays.length + .25
  let clock = 0
  let playing = false
  let began = 0
  let last = 0
  let slowest = 0
  texture.dispose()
  texture.image = screen
  texture.anisotropy = 8

  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), h)
  }
  function text(words, x, y, size, color) {
    for (const letter of words.toUpperCase()) {
      const glyph = GLYPHS[letter] ?? ''
      const across = wide(letter)
      for (let i = 0; i < glyph.length; i++) if (glyph[i] === '1') rect(x + i % across * size, y + Math.floor(i / across) * size, size, size, color)
      x += (across + 1) * size
    }
  }
  const yard = at => 28 + at * 2.64

  function field(jump) {
    const { top, bottom } = FIELD
    const sky = c.createLinearGradient(0, 0, 0, top)
    sky.addColorStop(0, '#281443')
    sky.addColorStop(1, '#b23981')
    c.fillStyle = sky
    c.fillRect(0, 0, WIDTH, top)
    // The crowd, a few of them on their feet.
    CROWD.forEach(([x, y, color], i) => {
      rect(x, y - (jump && i % 4 === jump % 4 ? 1 : 0), 2, 2, ['#ffd35c', '#f07a4f', '#6cb3a6', '#e6d3bb'][color])
    })
    for (let i = 0; i < 10; i++) rect(yard(i * 10), top, 27, bottom - top, i % 2 ? '#2f8a4a' : '#38994f')
    rect(0, top, 28, bottom - top, '#c85f42')
    rect(yard(100), top, WIDTH - yard(100), bottom - top, '#c85f42')
    rect(yard(80), top, 53, bottom - top, '#ff3b3b2b')
    // The lines stop for the yard numbers, or 10 reads as 1D.
    for (let i = 0; i <= 10; i++) {
      const numbered = i % 10 > 0
      rect(yard(i * 10), top, 1, (numbered ? 101 : bottom) - top, CREAM)
      if (numbered) rect(yard(i * 10), 117, 1, bottom - 117, CREAM)
    }
    for (let at = 2; at < 100; at += 2) for (const y of [64, 92]) rect(yard(at), y, 1, 2, '#fff8e6a0')
    rect(0, top, WIDTH, 2, CREAM)
    rect(0, bottom - 2, WIDTH, 2, CREAM)
    for (let i = 1; i < 10; i++) text(String(i <= 5 ? i * 10 : 100 - i * 10), yard(i * 10) - 7, 104, 2, '#fff8e6b0')
    // The goalposts.
    rect(309, 68, 2, 30, '#ffd35c')
    rect(301, 66, 18, 2, '#ffd35c')
    rect(301, 48, 2, 18, '#ffd35c')
    rect(317, 48, 2, 18, '#ffd35c')
  }
  const row = i => FIELD.top + 5 + Math.min(i * 4, 56)

  function ball(at, y) {
    const x = yard(at)
    rect(x - 6, y - 1, 13, 5, '#3a1a10')
    rect(x - 4, y - 3, 9, 9, '#3a1a10')
    rect(x - 5, y, 11, 3, '#b5562f')
    rect(x - 3, y - 2, 7, 7, '#b5562f')
    rect(x - 2, y + 1, 5, 1, CREAM)
  }

  function board(headline, line, color, record) {
    rect(0, FIELD.bottom, WIDTH, HEIGHT - FIELD.bottom, NIGHT)
    rect(0, FIELD.bottom, WIDTH, 2, '#e67f5f')
    text(headline, 10, 134, 3, color)
    text(line, 10, 157, 2, CREAM)
    text(record, WIDTH - 10 - lengthOf(record, 3), 134, 3, CREAM)
  }

  function paint() {
    const time = Math.max(0, clock - LEAD)
    const now = Math.min(plays.length, Math.floor(time / each + 1e-6))
    const done = now === plays.length
    const play = plays[now]
    const along = done ? 1 : 1 - (1 - Math.min(1, time / each % 1 * 1.35)) ** 3
    const at = done ? plays.at(-1).to : play.from + (play.to - play.from) * along
    field(done ? 0 : 1 + Math.floor(clock * 8))
    plays.slice(0, now + 1).forEach(({ from, to, result }, i) => {
      const reached = i === now ? at : to
      if (from !== reached) rect(yard(Math.min(from, reached)), row(i), Math.abs(reached - from) * 2.64, 3, COLORS[result])
    })
    const lift = done ? 0 : Math.sin(Math.PI * along) * (play.to > play.from ? 9 : 3)
    ball(at, row(Math.min(now, plays.length - 1)) - lift)
    const record = [wins, losses, ...(ties ? [ties] : [])].join('-')
    if (done) {
      const [headline, line] = driveEnding(season)
      const good = !season.playoffs || ['alive', 'champion'].includes(season.playoffs.state)
      board(headline, line, good ? COLORS.won : COLORS.split, record)
      if (end >= 100) for (const [x, y, color] of CONFETTI) rect(x, y, 2, 3, ['#ffd35c', '#ff7adf', '#d8ff9a', CREAM][color])
    } else {
      const called = { won: 'First down', split: '+3 yards', lost: 'Sacked', stopped: 'Stopped' }[play.result]
      board(called, play.round ?? `Week ${play.week} · ${play.points.toFixed(1)}`, COLORS[play.result], '')
    }
    out.imageSmoothingEnabled = false
    out.drawImage(small, 0, 0, screen.width, screen.height)
    texture.needsUpdate = true
  }

  return {
    // Until it plays, the game that was there before.
    start() {
      out.drawImage(before, 0, 0, screen.width, screen.height)
      texture.needsUpdate = true
    },
    play() {
      playing = true
      clock = began = 0
    },
    end() {
      playing = false
      clock = length
      paint()
    },
    // One frame, `dt` seconds on, drawn at `now`. False once it has finished. A machine that
    // draws slowly skips to the end rather than run late.
    step(dt, now = 0) {
      if (!playing || clock >= length) return false
      if (!began) {
        began = last = now
        slowest = 0
      }
      slowest = Math.max(slowest, now - last)
      const late = now + slowest - began > DEADLINE
      last = now
      clock = late ? length : Math.min(length, clock + dt)
      paint()
      return clock < length
    },
  }
}
