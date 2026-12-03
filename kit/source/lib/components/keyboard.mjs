// A phone's keyboard, as a model and as a drawing: the keys of an address on two layers
// (letters; digits, the hyphen and the signs an address may hold; the dot, the slash, ".com"
// and the key that goes on both), where each stands in the points of a phone's screen, the
// keys a typed text presses (the layer's key first when a character is on the other), and
// its drawing in a phone's screen with the bubble a pressed key shows over it. Laid out as a phone lays its own out, in
// the points of a 393 wide screen (../thread.mjs SCREEN); it names no system and shows no
// mark of one. A frame depends on what is asked alone.

export const KEYBOARD = {h: 291, top: 10, row: 54, key: 42, gap: 6, side: 3, corner: 5.5};
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
// The second layer, as a phone's: digits, then signs; a sign its fourth row also has is not pressed here.
const NUMBERS = ['1234567890', '-/:;()$&@"', ".,?!'"];
export const LAYERS = ['letters', 'numbers'];
// The key on each layer that shows the other, and its label.
const SWITCH = {letters: ['numbers', '123'], numbers: ['letters', 'ABC']};
// The colours of the board and its keys, light and dark.
export const KEYBOARD_THEMES = {
  light: {board: '#D1D3D9', key: '#FFFFFF', other: '#ABB0BC', ink: '#000000', shadow: '#898A8D', bubble: '#FFFFFF'},
  dark: {board: '#2B2B2D', key: '#6B6B6E', other: '#47474A', ink: '#FFFFFF', shadow: '#000000', bubble: '#6B6B6E'},
};

/**
 * The keys of a keyboard's `layer` (`letters` or `numbers`) `w` points wide, each `{id, label, x, y, w, h,
 * other}` from the board's top left corner (`other`: a key that types nothing, drawn darker). `go` names the
 * key that sends. An id is a key's character, or its name; a sign the layer has twice is pressed on its last
 * row, and its other key's id is the sign after a `~`.
 */
export function keyboardKeys(w = 393, go = 'go', layer = 'letters') {
  const {top, row, key, gap, side} = KEYBOARD, unit = (w - 2 * side - 9 * gap) / 10, pitch = unit + gap, keys = [];
  const numbers = layer === 'numbers', wide = unit * 1.32;
  const add = (text, y, from, size = unit, step = pitch) => [...text].forEach((ch, i) => keys.push({id: numbers && './'.includes(ch) ? `~${ch}` : ch, label: ch, x: from + i * step, y, w: size, h: key, other: false}));
  if (numbers) {
    add(NUMBERS[0], top, side);
    add(NUMBERS[1], top + row, side);
    // The third row: the key of more signs and delete on its ends, five signs as wide as there is room between.
    const size = (w - 2 * side - 2 * wide - 6 * gap) / 5;
    keys.push({id: 'symbols', label: '#+=', x: side, y: top + 2 * row, w: wide, h: key, other: true});
    add(NUMBERS[2], top + 2 * row, side + wide + gap, size, size + gap);
  } else {
    add(ROWS[0], top, side);
    add(ROWS[1], top + row, side + pitch / 2);
    // The third row: shift and delete on its ends, as wide as a key and a half less the gap.
    keys.push({id: 'shift', label: '', x: side, y: top + 2 * row, w: wide, h: key, other: true});
    add(ROWS[2], top + 2 * row, (w - 7 * pitch + gap) / 2);
  }
  keys.push({id: 'delete', label: '', x: w - side - wide, y: top + 2 * row, w: wide, h: key, other: true});
  // The row of an address: the other layer's key, the dot, the slash, ".com" and the key that goes.
  const y = top + 3 * row, other = unit * 2.4 + gap, sent = unit * 2.4 + gap, middle = w - 2 * side - other - sent - 4 * gap;
  const dot = middle * 0.27, slash = middle * 0.27, com = middle - dot - slash, [shows, label] = SWITCH[numbers ? 'numbers' : 'letters'];
  let x = side;
  for (const [id, text, size, dark] of [[shows, label, other, true], ['.', '.', dot, false], ['/', '/', slash, false], ['.com', '.com', com, false], ['go', go, sent, true]]) {
    keys.push({id, label: text, x, y, w: size, h: key, other: dark});
    x += size + gap;
  }
  return keys;
}

/**
 * The key a typed character presses, `{id, layer}`: a letter on the letters' layer, a digit, the hyphen or a sign
 * on the numbers', the dot and the slash on whichever is shown (`layer` null); null for one the board does not show.
 */
export function keyOf(ch) {
  const lower = String(ch).toLowerCase();
  if (lower === '.' || lower === '/') return {id: lower, layer: null};
  if (/^[a-z]$/.test(lower)) return {id: lower, layer: 'letters'};
  return lower.length === 1 && NUMBERS.join('').includes(lower) ? {id: lower, layer: 'numbers'} : null;
}

/**
 * The keys a typed text presses, in order, each `{id, layer, slot}`: `layer` the one shown while it is pressed,
 * `slot` the place of the character in the text, or half a place before it for the key that shows the other
 * layer, pressed when the next character is on it. A character the board does not show presses nothing.
 */
export function keyPresses(text) {
  const steps = [];
  let layer = 'letters';
  [...String(text)].forEach((ch, i) => {
    const key = keyOf(ch);
    if (!key) return;
    if (key.layer && key.layer !== layer) { steps.push({id: SWITCH[layer][0], layer, slot: i - 0.5}); layer = key.layer; }
    steps.push({id: key.id, layer, slot: i});
  });
  return steps;
}

/**
 * The layer shown at `l` and the keys pressed then, `{layer, pressed: {id: amount}}`, for the presses of
 * `keyPresses`, the character in place `i` typed at `from + step * i`: a key lit at once and let go over a
 * sixth of a second; a layer's key changes the board a moment after it is pressed (two fifths of a
 * character's time, so the next key is on the board when it is pressed).
 */
export function keysAt(l, steps, {from, step}) {
  let layer = 'letters';
  for (const s of steps) if (s.id === SWITCH[s.layer][0] && l - (from + step * s.slot) >= 0.4 * step) layer = SWITCH[s.layer][0];
  const pressed = {};
  for (const s of steps) {
    const since = l - (from + step * s.slot);
    if (s.layer === layer && since >= -0.02 && since < 0.16) pressed[s.id] = Math.max(pressed[s.id] ?? 0, 1 - since / 0.16);
  }
  return {layer, pressed};
}

/**
 * Draws the keyboard into a phone's `screen` (a page scaled from the screen's points) at `y` points from
 * its top, both layers: returns `{board, press(pressed, layer)}`; `press` shows a layer and lights its keys,
 * each with its bubble as much as its amount (0 to 1). `accent` is the key that goes; `globe` and `voice`
 * stand under the keys.
 */
export function mountKeyboard(K, page, {y = 0, w = 393, theme = 'light', go = 'go', accent = '#0A84FF', font} = {}) {
  const {el, set} = K, colours = KEYBOARD_THEMES[theme] ?? KEYBOARD_THEMES.light, pt = value => `${+(+value).toFixed(3)}px`;
  const board = el('div', '', page);
  set(board, {position: 'absolute', left: '0', top: pt(y), width: pt(w), height: pt(KEYBOARD.h), background: colours.board, fontFamily: font ?? 'inherit'});
  const glyph = path => `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" style="display:block"><path d="${path}" fill="none" stroke="${colours.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SIGNS = {shift: 'M12 4.5L4.5 12.5H8.5V19.5H15.5V12.5H19.5Z', delete: 'M8.5 5.5H20.5V18.5H8.5L3.5 12ZM11.5 9L16.5 15M16.5 9L11.5 15',
    globe: 'M12 3.5A8.5 8.5 0 1 0 12 20.5A8.5 8.5 0 1 0 12 3.5ZM3.5 12H20.5M12 3.5C9.5 6 9.5 18 12 20.5M12 3.5C14.5 6 14.5 18 12 20.5',
    voice: 'M12 3.5A2.8 2.8 0 0 1 14.8 6.3V11.7A2.8 2.8 0 0 1 9.2 11.7V6.3A2.8 2.8 0 0 1 12 3.5ZM6.5 11.5A5.5 5.5 0 0 0 17.5 11.5M12 17V20.5'};
  const rest = key => (key.id === 'go' ? accent : key.other ? colours.other : colours.key);
  // Each layer drawn once, only the one shown visible; its keys and bubbles by id.
  const layers = {};
  for (const name of LAYERS) {
    const sheet = el('div', '', board), nodes = new Map(), bubbles = new Map();
    set(sheet, {position: 'absolute', inset: '0', visibility: name === 'letters' ? 'visible' : 'hidden'});
    for (const key of keyboardKeys(w, go, name)) {
      const sends = key.id === 'go', node = el('div', '', sheet);
      set(node, {position: 'absolute', left: pt(key.x), top: pt(key.y), width: pt(key.w), height: pt(key.h), borderRadius: pt(KEYBOARD.corner),
        background: rest(key), boxShadow: `0 ${pt(1)} 0 ${colours.shadow}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: sends ? K.textOn(accent) : colours.ink,
        fontSize: pt(key.label.length > 1 ? 16 : 23), fontWeight: key.label.length > 1 ? '500' : '400', lineHeight: '1', whiteSpace: 'nowrap'});
      if (SIGNS[key.id]) { const sign = el('div', '', node); set(sign, {width: pt(22), height: pt(22)}); sign.innerHTML = glyph(SIGNS[key.id]); } else node.textContent = key.label;
      nodes.set(key.id, {node, key});
      // A character shows itself larger over the key while it is pressed, as a phone's keyboard does.
      if (!key.other && key.label.length === 1) {
        const bubble = el('div', '', sheet);
        set(bubble, {position: 'absolute', left: pt(key.x - 6), top: pt(key.y - 52), width: pt(key.w + 12), height: pt(52 + key.h), borderRadius: pt(9),
          background: colours.bubble, boxShadow: `0 ${pt(2)} ${pt(6)} rgba(0,0,0,.28)`, display: 'flex', justifyContent: 'center', paddingTop: pt(8), boxSizing: 'border-box',
          color: colours.ink, fontSize: pt(34), lineHeight: '1', opacity: '0', zIndex: '2', transformOrigin: '50% 100%'});
        bubble.textContent = key.label;
        bubbles.set(key.id, bubble);
      }
    }
    layers[name] = {sheet, nodes, bubbles};
  }
  for (const [name, x] of [['globe', 22], ['voice', w - 22 - 26]]) {
    const sign = el('div', '', board);
    set(sign, {position: 'absolute', left: pt(x), top: pt(KEYBOARD.top + 4 * KEYBOARD.row + 8), width: pt(26), height: pt(26), opacity: '.75'});
    sign.innerHTML = glyph(SIGNS[name]);
  }
  let shown = 'letters', lit = new Set();
  const letGo = () => {
    const {nodes, bubbles} = layers[shown];
    for (const id of lit) {
      const {node, key} = nodes.get(id);
      node.style.background = rest(key); node.style.filter = 'none';
      const bubble = bubbles.get(id); if (bubble) bubble.style.opacity = '0';
    }
    lit = new Set();
  };
  return {
    board,
    /** Shows `layer` and lights its keys of `pressed` ({id: amount}), every other one at rest. */
    press(pressed, layer = 'letters') {
      const name = layers[layer] ? layer : 'letters';
      if (name !== shown) {
        letGo();
        layers[shown].sheet.style.visibility = 'hidden'; layers[name].sheet.style.visibility = 'visible'; shown = name;
      }
      const {nodes, bubbles} = layers[shown], next = new Set(Object.keys(pressed).filter(id => nodes.has(id) && pressed[id] > 0));
      for (const id of lit) if (!next.has(id)) {
        const {node, key} = nodes.get(id);
        node.style.background = rest(key); node.style.filter = 'none';
        const bubble = bubbles.get(id); if (bubble) bubble.style.opacity = '0';
      }
      lit = next;
      for (const id of lit) {
        const amount = pressed[id], {node, key} = nodes.get(id), bubble = bubbles.get(id);
        if (bubble) set(bubble, {opacity: amount.toFixed(3), transform: `scale(${(0.9 + 0.1 * amount).toFixed(4)})`});
        else node.style.filter = `brightness(${(1 - 0.22 * amount).toFixed(3)})`;
        if (!bubble && key.id !== 'go') node.style.background = colours.key;
      }
    },
  };
}
