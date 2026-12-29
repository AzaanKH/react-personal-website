// GLSL for the room's looks (lookRenderer.js). Each look is one pass over two pictures of the
// room: `tColor`, as lit, and `tInk`, what the line work needs: the surface's direction (xy),
// an id per colour (z) and its distance (w). Nothing there means outside the room.

export const inkVertex = /* glsl */`
attribute vec3 color;
varying vec2 vPrint;
varying vec3 vNormal;
varying vec3 vTint;
varying float vFar;
void main() {
  vTint = color;
  vPrint = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 at = modelViewMatrix * vec4(position, 1.);
  vFar = -at.z;
  gl_Position = projectionMatrix * at;
}`

// `content` marks the pictures: screens, posters, book spines, the window. Lettering gets no
// direction (xy is 0), which says to print it as it is.
export const inkFragment = /* glsl */`
uniform float content;
#ifdef LETTERING
uniform sampler2D print;
varying vec2 vPrint;
#endif
varying vec3 vNormal;
varying vec3 vTint;
varying float vFar;
void main() {
  float id = .2 + .8 * fract(dot(vTint, vec3(12.99, 78.23, 37.72)) * 3.17);
  gl_FragColor = vec4(normalize(vNormal).xy * .5 + .5, mix(id, .05, content), vFar);
#ifdef LETTERING
  if (texture2D(print, vPrint).a < .02) discard;
  gl_FragColor = vec4(0., 0., .5, vFar);
#endif
}`

export const screenVertex = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = position.xy * .5 + .5;
  gl_Position = vec4(position.xy, 0., 1.);
}`

const common = /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tInk;
uniform vec2 size;    // of the drawing buffer
uniform float dpr;    // its pixels for each CSS pixel
uniform float weight; // a line's width in its pixels: thinner on a small canvas
uniform float night;
uniform vec4 weather; // 1 for rain (x), snow (y), mist (z), and any but a clear sky (w)
uniform float near;   // 0 looking at the whole room, 1 in a close-up
uniform float spread; // 1 outside with the whole room in view: the backdrop is there
uniform float settle; // 0 to 1 as a look arrives
uniform float broad;  // 0 to 1 for a computer's lower view, where the surroundings are wider and less tall
uniform float time;   // seconds, standing still under reduced motion
uniform vec3 leaf;    // what comes off the anime look's tree, from this colour
uniform vec3 leafTo;  // to this one
uniform float falls_; // and how much of it
uniform vec2 middle;  // the middle of the room, in the buffer's pixels
uniform float unit;   // a metre or so of the room, in the buffer's pixels
varying vec2 vUv;

float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 toScreen(vec3 c) {
  c = clamp(c, 0., 1.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}
vec3 saturate(vec3 c, float amount) { return max(vec3(0.), mix(vec3(luma(c)), c, amount)); }

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float clouds(vec2 p) { return .55 * noise(p) + .3 * noise(p * 2.1 + 7.) + .15 * noise(p * 4.3 + 19.); }

// The room as lit, in screen colours (sRGB), and how much of the pixel it covers.
vec4 room(vec2 uv) {
  vec4 c = texture2D(tColor, uv);
  return vec4(toScreen(c.rgb / max(c.a, .001)), c.a);
}
vec4 soft(vec2 uv, float level) {
  vec4 c = textureLod(tColor, uv, level);
  return vec4(toScreen(c.rgb / max(c.a, .001)), c.a);
}
// 1 on a screen, poster or spine.
float picture(vec2 uv) { return 1. - smoothstep(.01, .03, abs(texture2D(tInk, uv).z - .05)); }

// Line work: x where one thing ends in front of another, y where its colour changes or it
// folds, z around the whole room.
vec3 lines(vec2 uv, float width) {
  vec2 d = width / size;
  vec4 c = texture2D(tInk, uv);
  vec4 l = texture2D(tInk, uv - vec2(d.x, 0.)), r = texture2D(tInk, uv + vec2(d.x, 0.));
  vec4 b = texture2D(tInk, uv - vec2(0., d.y)), t = texture2D(tInk, uv + vec2(0., d.y));
  // Lettering has its own outline, if any. Less than NOTHING is bare paper.
  vec4 plain = vec4(l.x + l.y, r.x + r.y, b.x + b.y, t.x + t.y);
  if (any(lessThan(plain + step(vec4(l.w, r.w, b.w, t.w), vec4(NOTHING)) * 9., vec4(.12)))) return vec3(0.);
  // A flat wall seen at a slant gets steadily further away, so only a break in that counts.
  float step_ = max(abs(l.w + r.w - 2. * c.w), abs(b.w + t.w - 2. * c.w));
  float fold = length(l.xy - r.xy) + length(b.xy - t.xy);
  float part = max(abs(l.z - r.z), abs(b.z - t.z));
  float shape = smoothstep(.12, .3, step_);
  float detail = max(smoothstep(.3, .75, fold), smoothstep(.03, .1, part));
  float inside = min(min(l.w, r.w), min(b.w, t.w)), outside = max(max(l.w, r.w), max(b.w, t.w));
  // Part-covered pixels have a part of the distance, which keeps this edge smooth.
  float edge = step(.5, outside) * (1. - smoothstep(.1, .8, inside / max(outside, .5)));
  return vec3(shape, detail, edge);
}
// Where this pixel is on the page, in the room's units from its middle.
vec2 onPage() { return (gl_FragCoord.xy - middle) / unit; }
// Rain and snow over the page, in the room's units.
float rainfall(vec2 p, float t) {
  float seen = 0.;
  for (float i = 0.; i < 3.; i++) {
    float across = 3.6 + i * 1.7;
    vec2 q = vec2((p.x + p.y * .16) * across, p.y * (.5 + i * .12) + t * (3.1 - i * .5));
    float column = floor(q.x);
    q.y += hash(vec2(column, i + 3.)) * 20.;
    float k = hash(vec2(column, floor(q.y) + i * 31.));
    float off = abs(fract(q.x) - .3 - .4 * k) / across, fall = fract(q.y);
    seen = max(seen, step(.5, k) * (1. - smoothstep(.6 / unit, 1.6 / unit, off * (1. + i * .3))) * smoothstep(0., .1, fall) * (1. - smoothstep(.3, .5, fall)) * (1. - i * .22));
  }
  return seen;
}
float snowfall(vec2 p, float t) {
  float seen = 0.;
  for (float i = 0.; i < 4.; i++) {
    float grid = .62 + i * .2;
    vec2 q = p + vec2(sin(t * .6 + p.y * .9 + i * 2.) * .16 + t * .12, t * (.42 + i * .13));
    vec2 cell = floor(q / grid), f = q - (cell + .5) * grid;
    float k = hash(cell + i * 23.);
    f -= (vec2(k, hash(cell + 7.)) - .5) * grid * .7;
    float r = (.022 + .02 * i) * (.6 + .7 * hash(cell + 41.));
    seen = max(seen, step(.42, k) * (1. - smoothstep(r - 1. / unit, r + 1. / unit, length(f))));
  }
  return seen;
}
// How thick the mist is: low, and in slow banks.
float fog(vec2 p, float t) { return 1. - smoothstep(-4.6, 1.8, p.y + (clouds(p * vec2(.45, 1.2) + vec2(t * .07, 0.)) - .5) * 5.); }
float lettering(vec2 uv) {
  vec4 i = texture2D(tInk, uv);
  return step(1., i.w) * (1. - smoothstep(.05, .2, i.x + i.y));
}
// The room over its backdrop.
void show(vec3 c, float a, vec4 behind) {
  c = clamp(c, 0., 1.);
  behind.a *= smoothstep(.4, 1., spread);
  gl_FragColor = vec4(c * a + clamp(behind.rgb, 0., 1.) * behind.a * (1. - a), a + behind.a * (1. - a));
}
`

// Flat cel colour (the toon materials do the banding), coloured line, bloom.
const anime = common + /* glsl */`
// Heaped clouds: rows of round tops, lit from the right, thinning to nothing below.
vec4 heap(vec2 p, float seed, float wide) {
  if (abs(p.x) > wide * .75 || abs(p.y) > wide * .75) return vec4(0.);
  float top = -9., lit = 0.;
  for (float i = 0.; i < 9.; i++) {
    float k = hash(vec2(i, seed));
    vec2 at = vec2((i / 8. - .5) * wide, sin(i / 8. * 3.14) * wide * .3 * (.6 + .6 * k));
    float r = wide * (.12 + .11 * k);
    vec2 d = (p - at) / r;
    float f = 1. - dot(d, d);
    if (f > top) { top = f; lit = d.x * .55 + d.y * .8; }
  }
  float a = smoothstep(0., .06, top) * smoothstep(-.02, .2, (p.y + p.x * .04 * sin(seed * 9.)) / wide + .03);
  return vec4(vec3(lit), a);
}
vec4 backdrop(vec2 p) {
  float r = 5.75 * (.86 + .14 * settle);
  vec2 q = p - vec2(.1, .15);
  float a = 1. - smoothstep(r - 1.5 / unit, r + 1.5 / unit, length(q * mix(vec2(1.), vec2(.9, 1.1), broad)));
  float h = q.y / r * .5 + .5;
  vec3 dusk = mix(vec3(1., .84, .55), vec3(1., .56, .48), smoothstep(.3, .55, h));
  dusk = mix(dusk, vec3(.6, .42, .78), smoothstep(.55, .78, h));
  dusk = mix(dusk, vec3(.23, .33, .72), smoothstep(.78, 1., h));
  vec3 dark = mix(vec3(.36, .3, .62), vec3(.07, .09, .26), smoothstep(.35, .95, h));
  // Rain is slate, cloud and mist a pale grey, snow nearly white.
  vec3 gray = mix(mix(vec3(.78, .8, .87), vec3(.5, .57, .74), h), mix(vec3(.93, .93, .97), vec3(.66, .74, .88), h), max(weather.y, weather.z));
  gray = mix(gray, mix(vec3(.62, .66, .77), vec3(.33, .39, .56), h), weather.x);
  dusk = mix(dusk, gray, weather.w);
  dark = mix(dark, mix(vec3(.33, .34, .5), vec3(.12, .14, .27), h), weather.w);
  vec3 c = mix(dusk, dark, night);
  if (weather.w > .5) {
    // No sun, moon or stars.
  } else if (night > .5) {
    vec2 cell = floor(q * 5.), f = fract(q * 5.) - .5;
    float star = hash(cell + 3.);
    c += step(.86, star) * (1. - smoothstep(0., .12, length(f))) * (.45 + .55 * sin(time * 2. + star * 90.));
    c = mix(c, vec3(1., .95, .8), 1. - smoothstep(.62, .65, length(q - vec2(3.5, 3.5))));
  } else {
    c = mix(c, vec3(1., .96, .8), 1. - smoothstep(.0, 3.6, length(q - vec2(4., 1.6))));
  }
  // They pile up past the edge of the sky.
  for (float i = 0.; i < 5.; i++) {
    vec2 at = i < 1. ? vec2(4.3, 2.2) : i < 2. ? vec2(2.4, 3.9) : i < 3. ? vec2(-5., 1.9) : i < 4. ? vec2(-4.4, -3.5) : vec2(4.6, -3.6);
    at.x += sin(time * .12 + i * 2.) * .22;
    float wide = i < 1. ? 4.2 : i < 2. ? 2.4 : i < 3. ? 2.6 : 3.8;
    // Whole, not cut by the picture's edge.
    at.x = mix(at.x, max(min(at.x, (size.x - middle.x) / unit - wide * .72 - .2), wide * .72 - middle.x / unit), broad);
    vec4 cloud = heap(q - at, i + 4., wide);
    a = max(a, cloud.a);
    vec3 shade = mix(mix(vec3(.74, .5, .74), vec3(.95, .6, .6), i / 4.), vec3(.24, .22, .5), night);
    vec3 light = mix(vec3(1., .93, .82), vec3(.52, .5, .82), night);
    vec3 dim = mix(vec3(1.), vec3(.74, .77, .84), weather.x);
    shade = mix(shade, mix(vec3(.6, .64, .78) * dim, vec3(.17, .18, .33), night), weather.w);
    light = mix(light, mix(vec3(.93, .94, .98) * dim, vec3(.4, .42, .6), night), weather.w);
    vec3 tone = mix(shade, light, .3 + .35 * smoothstep(-.35, .1, cloud.r) + .35 * smoothstep(.3, .5, cloud.r));
    c = mix(c, tone, cloud.a);
  }
  return vec4(c, a);
}
// Blossom or leaves coming down over everything.
vec4 petals(vec2 p) {
  vec4 seen = vec4(0.);
  for (float layer = 0.; layer < 3.; layer++) {
    float grid = 1.5 + layer * .45;
    vec2 q = p * vec2(1., 1.) + vec2(time * (.34 + layer * .1), time * (.5 + layer * .14));
    q.x += sin(p.y * 1.3 + layer * 2.) * .3;
    vec2 cell = floor(q / grid), f = q - (cell + .5) * grid;
    float k = hash(cell + layer * 17.);
    f -= (vec2(k, hash(cell + 9.)) - .5) * grid * .6;
    float a = k * 40. + time * (1. + k);
    f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;
    f.y /= .45 + .4 * abs(sin(a * .7));
    float shape = 1. - smoothstep(.085, .085 + 2. / unit, length(f) + .02 * step(0., f.x) * abs(f.y) * 9.);
    seen = mix(seen, vec4(mix(leaf, leafTo, hash(cell + 5.)), 1.), shape * step(1. - falls_, k));
  }
  return seen;
}
void main() {
  vec4 base = room(vUv);
  vec3 ink = lines(vUv, weight * .85);
  vec3 c = base.rgb;
  float l = luma(c);
  // Shadows lean blue, lights lean warm.
  c *= mix(vec3(.84, .86, 1.16), vec3(1.05, 1.01, .95), smoothstep(.12, .62, l));
  c = saturate(c, 1.12);
  c = mix(c, c * c * (3. - 2. * c), .2);
  c = mix(c, base.rgb, near * picture(vUv));
  float line = max(ink.x * .92, ink.y * .5) * (1. - .85 * picture(vUv) * (1. - ink.x));
  c = mix(c, saturate(c, 1.3) * vec3(.27, .2, .3), line);
  // Light spills off the brightest things.
  vec3 glow = vec3(0.);
  for (float i = 3.; i < 7.; i++) {
    vec4 s = soft(vUv, i);
    glow += max(vec3(0.), s.rgb - mix(.74, .5, night)) * s.a;
  }
  c += glow * mix(vec3(.13, .11, .08), vec3(.42, .3, .24), night) * (1. - .7 * near);
  float a = max(base.a, ink.z * .9);
  c = mix(vec3(.2, .13, .2), c, base.a);
  vec2 p = onPage();
  // What falls is thinner over the room than around it, so the room stays easy to see.
  float falls = 0.;
  vec3 falling = vec3(1.);
  if (weather.x > .5) {
    falls = rainfall(p, time) * mix(.75, .4, a);
    falling = vec3(.87, .93, 1.);
  } else if (weather.y > .5) {
    falls = snowfall(p, time) * mix(1., .8, a);
  } else {
    vec4 petal = petals(p);
    falls = petal.a;
    falling = petal.rgb;
  }
  falls *= smoothstep(.6, 1., spread) * (1. - smoothstep(5.2, 5.9, length(p)));
  c = mix(c, falling * mix(1., .75, night), falls);
  float bank = weather.z > .5 ? fog(p, time) * smoothstep(.6, 1., spread) * .72 : 0.;
  vec3 haze = mix(vec3(.93, .93, .96), vec3(.34, .35, .52), night);
  c = mix(c, haze, bank);
  vec4 behind = vec4(0.);
  if (a < 1. && spread > .4) behind = backdrop(p);
  behind.rgb = mix(behind.rgb, haze, bank);
  a = max(a, falls);
  show(c, a, behind);
}`

// Washes that pool at their edges, on rough paper, over a loose pencil drawing.
const watercolour = common + /* glsl */`
// The calmest of four neighbouring patches: flattens detail into brush marks.
vec4 wash(vec2 uv, float reach) {
  vec4 best = vec4(0.);
  float calm = 9.;
  for (int q = 0; q < 4; q++) {
    vec2 side = vec2(q == 0 || q == 3 ? 1. : -1., q < 2 ? 1. : -1.);
    vec4 sum = vec4(0.);
    float square = 0.;
    for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) {
      vec4 s = room(uv + side * vec2(i, j) * reach / size);
      sum += s;
      square += luma(s.rgb) * luma(s.rgb);
    }
    sum /= 9.;
    float spread = square / 9. - luma(sum.rgb) * luma(sum.rgb) + (1. - sum.a) * .4;
    if (spread < calm) { calm = spread; best = sum; }
  }
  return best;
}
void main() {
  vec2 at = gl_FragCoord.xy / dpr;
  vec2 drift = vec2(clouds(at * .045), clouds(at * .045 + 40.)) - .5;
  vec2 shaky = vec2(noise(at * .11), noise(at * .11 + 80.)) - .5;
  vec2 uv = vUv + (drift * 5.5 + shaky * 1.6) * weight / size;
  float seen = near * picture(vUv);
  vec4 paint_ = wash(uv, 1.5 * weight);
  vec3 c = paint_.rgb;
  vec4 around = soft(uv, 3.4);
  // Thin the paint: light, and a little cooler in the shade.
  float l = luma(c);
  c = saturate(c, 1.28);
  c = mix(vec3(1., .985, .95), c, mix(.84, .95, night));
  c += (1. - l) * vec3(-.015, .005, .05);
  // Pigment: blooms, a dark rim where a wash dried, and grain in the paper's hollows.
  float grain = .6 * noise(at * .85) + .4 * noise(at * 1.9 + 11.);
  float bloom = clouds(at * .017 + 3.);
  float rim = smoothstep(.015, .16, luma(around.rgb) - luma(paint_.rgb));
  float load = 1. + (bloom - .5) * 1.1 + rim * .42 + (grain - .5) * .36;
  vec3 painted = pow(max(c, vec3(.02)), vec3(load));
  painted = mix(painted, vec3(1., .985, .95), smoothstep(.66, .8, bloom + (grain - .5) * .22) * .34 * smoothstep(.3, .7, l));
  // Pencil, pressed unevenly.
  vec3 ink = lines(vUv + (drift * 3.5 + shaky * 1.6) * weight / size, weight * .7);
  float press = smoothstep(.2, .66, noise(at * .09 + 5.)) * (.55 + .45 * grain);
  painted = mix(painted, vec3(.25, .19, .22), max(ink.x * .72, ink.y * .34) * press);
  painted = mix(painted, room(vUv).rgb, seen);
  // The paint stops raggedly, with a faint bleed outside the drawing.
  // Unfinished towards the edges: the pencil goes on where the paint stops.
  vec2 p = onPage();
  float reach = length((p - vec2(-.2, .5)) * vec2(.94, 1.06)) + (clouds(p * 1.1 + 5.) - .5) * 2.6 + (grain - .5) * .3;
  float dry = smoothstep(-.12, .12, reach - mix(1., 5.6, settle)) * spread;
  float brink = (1. - smoothstep(0., .5, abs(reach - mix(1., 5.6, settle) + .3))) * spread;
  painted = pow(max(painted, vec3(.02)), vec3(1. + brink * .5));
  vec3 paper = mix(vec3(.99, .975, .94), vec3(.13, .125, .17), night);
  vec3 sketch = mix(paper, mix(vec3(.3, .24, .26), vec3(.72, .7, .78), night), clamp(max(ink.x, ink.y * .7) * (.5 + .5 * grain), 0., .85));
  painted = mix(painted, sketch, dry * (1. - seen));
  float body = smoothstep(.35, .65, room(vUv + (uv - vUv) * .45 + shaky * 2. * weight / size).a + (grain - .5) * .2);
  body = max(body, seen * room(vUv).a);
  // Sky, washed in loosely behind, with drops off the brush.
  float sky = length((p - vec2(.2, 1.3 - .3 * broad)) * vec2(.86, mix(1.1, 1.22, broad))) + (clouds(p * .8 + 20.) - .5) * 3.4 + (clouds(p * 3.) - .5) * .5;
  float edge = mix(1.5, 4.9, settle);
  float pool = 1. - smoothstep(edge - .1, edge + .08, sky);
  float rimmed = 1. - smoothstep(0., .55, abs(sky - edge + .12));
  vec3 air = mix(mix(vec3(.62, .82, .9), vec3(.98, .85, .66), 1. - smoothstep(-2.5, 1.5, p.y + clouds(p) * 2.)), mix(vec3(.22, .26, .5), vec3(.42, .34, .56), 1. - smoothstep(-3., 2., p.y)), night);
  // A sky full of water, or nearly bare paper for snow and mist.
  vec3 gray = mix(mix(vec3(.62, .69, .76), vec3(.8, .83, .85), 1. - smoothstep(-2.5, 2.5, p.y)), vec3(.44, .52, .63), weather.x * .75);
  gray = mix(gray, vec3(.74, .82, .89), max(weather.y, weather.z));
  air = mix(air, mix(gray, vec3(.2, .22, .33), night), weather.w);
  air = mix(air, vec3(1.), smoothstep(.5, .72, clouds(p * .9 + 2.)) * mix(.75, .12, night));
  air = pow(air, vec3(1. + rimmed * .8 + (grain - .5) * .4));
  vec2 cell = floor(p * 1.6), f = fract(p * 1.6) - .5;
  float drop_ = hash(cell + 31.);
  f -= (vec2(hash(cell), hash(cell + 5.)) - .5) * .6;
  float spots = step(.72, drop_) * (1. - smoothstep(.0, .03, length(f) - .13 * hash(cell + 2.))) * (1. - smoothstep(5.2, 6., length(p)));
  vec4 behind = vec4(air, max(pool * .92, spots * .7) * settle);
  float whole = smoothstep(.6, 1., spread);
  vec2 loose = p + drift * .12;
  if (weather.x > .5) {
    // Long wet strokes, dragged down through the wash.
    float stroke = rainfall(loose * .8, 0.) * whole * (.55 + .45 * grain);
    behind.rgb = mix(behind.rgb, mix(vec3(.25, .34, .47), vec3(.62, .68, .82), night), stroke * .7);
    behind.a = max(behind.a, stroke * .6 * (1. - smoothstep(4.6, 5.8, length(p))));
    painted = mix(painted, mix(vec3(.9, .95, 1.), vec3(.6, .66, .8), night), stroke * .42);
  } else if (weather.y > .5) {
    // White flicked off a stiff brush.
    float fleck = snowfall(loose, 0.) * whole;
    behind.rgb = mix(behind.rgb, vec3(1.), fleck);
    painted = mix(painted, vec3(1.), fleck * .85);
  } else if (weather.z > .5) {
    // The paint thins out to paper towards the ground.
    float bank = fog(p, 0.) * whole * .8;
    painted = mix(painted, paper, bank);
    behind.a *= 1. - bank * .6;
  }
  show(painted, max(body, ink.z * press * .6), behind);
}`

// Big square pixels from a fixed set of colours, dithered between them. Drawn at one real
// pixel to a square, since matching the colours is the slow part; `pixelScreen` blows it up.
const pixel = common + /* glsl */`
// A dithered evening, in rows, with stars.
vec4 backdrop(vec2 p, vec2 cell) {
  float r = 5.7 * (.8 + .2 * settle);
  vec2 q = p - vec2(.2, .1);
  // Steps cut out of the round, as a circle has at this size.
  float a = step(length(q * mix(vec2(1.), vec2(.9, 1.08), broad)), r);
  float h = q.y / r * .5 + .5;
  vec3 c = mix(vec3(.98, .72, .5), vec3(.78, .42, .6), smoothstep(.2, .55, h));
  c = mix(c, vec3(.3, .33, .58), smoothstep(.5, 1., h));
  c = mix(c, mix(vec3(.36, .26, .5), vec3(.09, .08, .18), smoothstep(.2, .8, h)), night);
  float fair = 1. - weather.w;
  vec3 gray = mix(mix(vec3(.74, .67, .69), vec3(.56, .48, .55), smoothstep(.25, .55, h)), vec3(.18, .33, .52), smoothstep(.5, 1., h));
  gray = mix(gray, mix(vec3(.9, .83, .76), vec3(.47, .74, .83), smoothstep(.3, 1., h)), max(weather.y, weather.z));
  gray = mix(gray, mix(vec3(.4, .31, .42), vec3(.12, .17, .32), smoothstep(.2, .9, h)), weather.x);
  c = mix(c, mix(gray, mix(vec3(.26, .2, .3), vec3(.1, .1, .2), h), night), weather.w);
  // Flat-bottomed clouds, two shades each.
  if (weather.w > .5 && weather.z < .5) {
    vec2 at = vec2(q.x * .55 + 4., q.y * 1.3);
    float puff = noise(at) * .65 + noise(at * 2.3 + 5.) * .35;
    vec3 pale = mix(mix(vec3(.9, .83, .76), vec3(.4, .31, .42), weather.x), vec3(.26, .2, .3), night);
    c = mix(c, pale * mix(.82, 1., step(.62, puff)), step(.54, puff) * step(.3, h));
  }
  float star = hash(cell);
  c = mix(c, vec3(1., .95, .75), fair * step(.992 - .004 * night, star) * step(.62 - .3 * night, h) * step(.35, fract(star * 700. + time * .4)));
  float far = length(q - vec2(3.4, 3.4));
  c = mix(c, vec3(1., .94, .7), fair * step(far, .8) * mix(1., step(.8, length(q - vec2(3.75, 3.65))), night));
  float hill = 1.1 * noise(vec2(q.x * .9, 3.)) + .5 * noise(vec2(q.x * 2.7, 8.)) - 1.3;
  c = mix(c, mix(mix(vec3(.42, .3, .5), vec3(1., .97, .9), weather.y), vec3(.16, .12, .28), night), step(q.y, hill));
  return vec4(c, a);
}
uniform vec3 palette[PALETTE];
uniform vec3 evenPalette[PALETTE]; // the same colours, through even()
uniform float block;
float bayer2(vec2 p) { p = floor(p); return fract(p.x / 2. + p.y * p.y * .75); }
float bayer4(vec2 p) { return bayer2(.5 * p) * .25 + bayer2(p); }
// Distances are measured where they look even (Oklab).
vec3 even(vec3 c) {
  c = pow(c, vec3(2.2));
  vec3 m = pow(max(vec3(0.), mat3(.4122, .2119, .0883, .5363, .6807, .2817, .0515, .1074, .63) * c), vec3(1. / 3.));
  return mat3(.2105, 1.978, .0259, .7936, -2.4286, .7828, -.0041, .4506, -.8087) * m;
}
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 uv = (cell + .5) * block / size;
  vec2 next = block / size;
  vec4 me = texture2D(tInk, uv);
  vec4 base = soft(uv, log2(block) - 1.);
  float here = step(.5, texture2D(tColor, uv).a);
  vec3 c = saturate(base.rgb, 1.2);
  c = mix(c, c * c * (3. - 2. * c), .25);
  // One dark pixel on the near side of every edge.
  float edge = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 way = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1);
    float other = texture2D(tInk, uv + way * next).w;
    float back = texture2D(tInk, uv - way * next).w;
    edge = max(edge, step(.34, other + back - 2. * me.w) * step(me.w + .2, other));
    edge = max(edge, step(other, .5));
  }
  c = mix(c, c * vec3(.4, .33, .46), edge * .85);
  vec4 behind = backdrop((cell + .5) * block / unit - middle / unit, cell);
  if (here < .5) c = behind.rgb;
  vec3 want = even(c) + vec3((bayer4(cell) - .47) * .062, 0., 0.);
  vec3 best = c;
  float least = 9.;
  for (int i = 0; i < PALETTE; i++) {
    vec3 gap = (want - evenPalette[i]) * vec3(1., 1.7, 1.7);
    float d = dot(gap, gap);
    if (d < least) { least = d; best = palette[i]; }
  }
  // Weather is whole squares in the set's own colours, so it goes on last.
  float whole = step(.6, spread) * step(length((cell * block / unit - middle / unit - vec2(.2, .1)) * mix(vec2(1.), vec2(.9, 1.08), broad)), 5.7);
  float tick_ = floor(time * 8.);
  if (weather.x > .5) {
    float column = cell.x + floor(cell.y / 3.);
    float y = cell.y + tick_ * 4. + floor(hash(vec2(column, 5.)) * 97.);
    float drop_ = step(.8, hash(vec2(column, floor(y / 18.)))) * step(mod(y, 18.), 4.);
    best = mix(best, mix(vec3(.765, .91, .918), vec3(.275, .529, .706), night), drop_ * whole * (here < .5 ? 1. : step(.93, hash(vec2(column, floor(y / 18.))))));
  } else if (weather.y > .5) {
    for (float i = 0.; i < 2.; i++) {
      vec2 q = cell + vec2(floor(sin(tick_ * .2 + i * 2.) * 2. + tick_ * .25), floor(tick_ * (.5 + i * .5)));
      float grid = 11. + i * 4.;
      vec2 home = floor(q / grid), at = q - home * grid;
      vec2 spot = floor(vec2(hash(home + i * 9.), hash(home + 3.)) * (grid - 2.));
      vec2 gap = at - spot;
      best = mix(best, vec3(1., .973, .902), step(0., min(gap.x, gap.y)) * step(max(gap.x, gap.y), i) * whole);
    }
  } else if (weather.z > .5) {
    // Long flat banks drifting along the ground, solid in the middle and thin at the edges.
    vec2 at = cell * block / unit - middle / unit;
    float row = floor(at.y * 1.6);
    float bank = noise(vec2(at.x * .42 + time * (.08 + .05 * mod(row, 3.)) + row * 7.3, row)) - abs(fract(at.y * 1.6) - .5) * .5;
    bank *= 1. - smoothstep(-2.8, .6, at.y);
    float seen = max(here, behind.a);
    best = mix(best, mix(vec3(.902, .827, .733), vec3(.56, .478, .549), night), step(bayer4(cell) * .16 + .37, bank) * step(.5, seen) * step(.6, spread));
  }
  show(best, here, vec4(best, behind.a));
}`

export const pixelScreen = common + /* glsl */`
uniform sampler2D squares;
uniform float block;
void main() {
  vec4 square = texelFetch(squares, ivec2(gl_FragCoord.xy / block), 0);
  // Close up, screens and covers are there to be read.
  float seen = near > 0. ? near * picture(vUv) : 0.;
  if (seen > 0.) {
    vec4 sharp = room(vUv);
    vec3 c = mix(square.rgb / max(square.a, .001), sharp.rgb, seen);
    float a = max(square.a, seen * sharp.a);
    square = vec4(c * a, a);
  }
  gl_FragColor = square;
}`

// A drawing for whoever builds it: white line on blue, hatched where it's in shadow.
const blueprint = common + /* glsl */`
uniform vec2 corner; // of the sheet, from its middle
float rule(float at, float pitch, float width) {
  float d = abs(fract(at / pitch) - .5) * pitch;
  return 1. - smoothstep(width * .5 - .2, width * .5 + .6, abs(d - pitch * .5));
}
void main() {
  vec4 base = room(vUv);
  vec3 ink = lines(vUv, weight * .8);
  vec2 at = gl_FragCoord.xy;
  float l = luma(base.rgb) * mix(1., 1.3, night);
  vec3 deep = mix(vec3(.055, .2, .47), vec3(.03, .1, .27), night);
  vec3 pale = mix(vec3(.16, .4, .74), vec3(.1, .25, .52), night);
  vec3 c = mix(deep, pale, smoothstep(.12, .95, l));
  float pitch = 5.5 * dpr * clamp(size.x / dpr / 760., .7, 1.);
  float shade = 1. - smoothstep(.34, .44, l), darker = 1. - smoothstep(.17, .24, l);
  float hatch = max(rule(at.x + at.y, pitch * 1.4, dpr * .5) * shade, rule(at.x - at.y, pitch * 1.4, dpr * .5) * darker);
  c += hatch * vec3(.2, .24, .24) * (1. - picture(vUv));
  float grid = max(rule(at.x, pitch * 5., dpr * .5), rule(at.y, pitch * 5., dpr * .5));
  c += grid * .055;
  c = mix(c, mix(deep, vec3(.8, .92, 1.), smoothstep(.1, .95, l)), .62 * picture(vUv));
  c = mix(c, base.rgb, near * picture(vUv));
  float line = max(ink.x, ink.y * .5 * (1. - .8 * picture(vUv)));
  c = mix(c, vec3(.93, .97, 1.), line * .94);
  c += (hash(floor(at / dpr)) - .5) * .025;
  float print_ = lettering(vUv);
  // The letters' soft edges are in the picture as lit.
  c = mix(c, vec3(.96, .98, 1.), print_ * smoothstep(.2, .9, luma(base.rgb)));
  float a = max(base.a, ink.z);
  // The sheet, with a border and a ruled corner for its title.
  vec2 p = onPage();
  float px = 1. / unit;
  vec2 half_ = corner * vec2(1., .35 + .65 * settle);
  float edge = max(abs(p.x) - half_.x, abs(p.y) - half_.y);
  vec3 sheet = mix(vec3(.075, .25, .56), vec3(.04, .13, .34), night);
  sheet *= .93 + .14 * clouds(p * .7) + .05 * (hash(floor(at / dpr)) - .5);
  vec2 g = abs(fract(p * 2.) - .5) * .5, G = abs(fract(p * .5) - .5) * 2.;
  sheet += .045 * smoothstep(.25 - 1.6 * px, .25 - .4 * px, max(g.x, g.y)) + .07 * smoothstep(1. - 1.8 * px, 1. - .5 * px, max(G.x, G.y));
  float rule_ = 1. - smoothstep(px, 2.4 * px, abs(edge + .28));
  vec2 t = p - (corner - vec2(2.38, 1.06)) * vec2(1., .35 + .65 * settle);
  float box_ = max(abs(t.x) - 2.1, abs(t.y) - .78);
  rule_ = max(rule_, 1. - smoothstep(px, 2.2 * px, abs(box_)));
  rule_ = max(rule_, step(box_, 0.) * (1. - smoothstep(px, 2.2 * px, abs(t.y + .08))));
  sheet = mix(sheet, vec3(.86, .93, 1.), rule_ * (1. - near));
  if (box_ < 0. && print_ < .5 && a < .5) a = 0.;
  c = mix(vec3(.93, .97, 1.), c, base.a);
  // Close up, the paper carries on past the end of a wall, to the edge of the canvas.
  show(mix(sheet, c, max(a, 1. - near)), max(a, near), vec4(sheet, 1. - smoothstep(-px, px, edge)));
}`

export const shaders = { anime, watercolour, pixel, blueprint }
