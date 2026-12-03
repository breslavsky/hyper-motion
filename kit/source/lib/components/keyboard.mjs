// A phone's keyboard, as a model and as a drawing: the keys of an address (letters, the
// dot, the slash, ".com" and the key that goes), where each stands in the points of a
// phone's screen, the key a typed character presses, and its drawing in a phone's screen
// with the bubble a pressed key shows over it. Laid out as a phone lays its own out, in
// the points of a 393 wide screen (../thread.mjs SCREEN); it names no system and shows no
// mark of one. A frame depends on what is asked alone.

export const KEYBOARD = {h: 291, top: 10, row: 54, key: 42, gap: 6, side: 3, corner: 5.5};
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
// The colours of the board and its keys, light and dark.
export const KEYBOARD_THEMES = {
  light: {board: '#D1D3D9', key: '#FFFFFF', other: '#ABB0BC', ink: '#000000', shadow: '#898A8D', bubble: '#FFFFFF'},
  dark: {board: '#2B2B2D', key: '#6B6B6E', other: '#47474A', ink: '#FFFFFF', shadow: '#000000', bubble: '#6B6B6E'},
};

/**
 * The keys of a keyboard `w` points wide, each `{id, label, x, y, w, h, other}` from the board's top
 * left corner (`other`: a key that types no letter, drawn darker). `go` names the key that sends.
 */
export function keyboardKeys(w = 393, go = 'go') {
  const {top, row, key, gap, side} = KEYBOARD, unit = (w - 2 * side - 9 * gap) / 10, pitch = unit + gap, keys = [];
  const letters = (text, y, from) => [...text].forEach((ch, i) => keys.push({id: ch, label: ch, x: from + i * pitch, y, w: unit, h: key, other: false}));
  letters(ROWS[0], top, side);
  letters(ROWS[1], top + row, side + pitch / 2);
  // The third row: shift and delete on its ends, as wide as a key and a half less the gap.
  const wide = unit * 1.32, from = (w - 7 * pitch + gap) / 2;
  keys.push({id: 'shift', label: '', x: side, y: top + 2 * row, w: wide, h: key, other: true});
  letters(ROWS[2], top + 2 * row, from);
  keys.push({id: 'delete', label: '', x: w - side - wide, y: top + 2 * row, w: wide, h: key, other: true});
  // The row of an address: the numbers, the dot, the slash, ".com" and the key that goes.
  const y = top + 3 * row, numbers = unit * 2.4 + gap, sent = unit * 2.4 + gap, middle = w - 2 * side - numbers - sent - 4 * gap;
  const dot = middle * 0.27, slash = middle * 0.27, com = middle - dot - slash;
  let x = side;
  for (const [id, label, size, other] of [['numbers', '123', numbers, true], ['.', '.', dot, false], ['/', '/', slash, false], ['.com', '.com', com, false], ['go', go, sent, true]]) {
    keys.push({id, label, x, y, w: size, h: key, other});
    x += size + gap;
  }
  return keys;
}

/** The key a typed character presses: its letter, the dot or the slash; null for one the board does not show. */
export function keyOf(ch) {
  const lower = String(ch).toLowerCase();
  return /^[a-z./]$/.test(lower) ? lower : null;
}

/**
 * Draws the keyboard into a phone's `screen` (a page scaled from the screen's points) at `y` points from
 * its top: returns `{board, press(id, amount)}`; `press` lights a key and shows its bubble as much as
 * `amount` (0 to 1). `accent` is the key that goes; `globe` and `voice` stand under the keys.
 */
export function mountKeyboard(K, page, {y = 0, w = 393, theme = 'light', go = 'go', accent = '#0A84FF', font} = {}) {
  const {el, set} = K, colours = KEYBOARD_THEMES[theme] ?? KEYBOARD_THEMES.light, pt = value => `${+(+value).toFixed(3)}px`;
  const board = el('div', '', page);
  set(board, {position: 'absolute', left: '0', top: pt(y), width: pt(w), height: pt(KEYBOARD.h), background: colours.board, fontFamily: font ?? 'inherit'});
  const nodes = new Map(), bubbles = new Map();
  const glyph = path => `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" style="display:block"><path d="${path}" fill="none" stroke="${colours.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SIGNS = {shift: 'M12 4.5L4.5 12.5H8.5V19.5H15.5V12.5H19.5Z', delete: 'M8.5 5.5H20.5V18.5H8.5L3.5 12ZM11.5 9L16.5 15M16.5 9L11.5 15',
    globe: 'M12 3.5A8.5 8.5 0 1 0 12 20.5A8.5 8.5 0 1 0 12 3.5ZM3.5 12H20.5M12 3.5C9.5 6 9.5 18 12 20.5M12 3.5C14.5 6 14.5 18 12 20.5',
    voice: 'M12 3.5A2.8 2.8 0 0 1 14.8 6.3V11.7A2.8 2.8 0 0 1 9.2 11.7V6.3A2.8 2.8 0 0 1 12 3.5ZM6.5 11.5A5.5 5.5 0 0 0 17.5 11.5M12 17V20.5'};
  for (const key of keyboardKeys(w, go)) {
    const sends = key.id === 'go', node = el('div', '', board);
    set(node, {position: 'absolute', left: pt(key.x), top: pt(key.y), width: pt(key.w), height: pt(key.h), borderRadius: pt(KEYBOARD.corner),
      background: sends ? accent : key.other ? colours.other : colours.key, boxShadow: `0 ${pt(1)} 0 ${colours.shadow}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', color: sends ? K.textOn(accent) : colours.ink,
      fontSize: pt(key.label.length > 1 ? 16 : 23), fontWeight: key.label.length > 1 ? '500' : '400', lineHeight: '1', whiteSpace: 'nowrap'});
    if (SIGNS[key.id]) { const sign = el('div', '', node); set(sign, {width: pt(22), height: pt(22)}); sign.innerHTML = glyph(SIGNS[key.id]); } else node.textContent = key.label;
    nodes.set(key.id, {node, key});
    // A letter shows itself larger over the key while it is pressed, as a phone's keyboard does.
    if (!key.other && key.label.length === 1) {
      const bubble = el('div', '', board);
      set(bubble, {position: 'absolute', left: pt(key.x - 6), top: pt(key.y - 52), width: pt(key.w + 12), height: pt(52 + key.h), borderRadius: pt(9),
        background: colours.bubble, boxShadow: `0 ${pt(2)} ${pt(6)} rgba(0,0,0,.28)`, display: 'flex', justifyContent: 'center', paddingTop: pt(8), boxSizing: 'border-box',
        color: colours.ink, fontSize: pt(34), lineHeight: '1', opacity: '0', zIndex: '2', transformOrigin: '50% 100%'});
      bubble.textContent = key.label;
      bubbles.set(key.id, bubble);
    }
  }
  for (const [name, x] of [['globe', 22], ['voice', w - 22 - 26]]) {
    const sign = el('div', '', board);
    set(sign, {position: 'absolute', left: pt(x), top: pt(KEYBOARD.top + 4 * KEYBOARD.row + 8), width: pt(26), height: pt(26), opacity: '.75'});
    sign.innerHTML = glyph(SIGNS[name]);
  }
  let lit = new Set();
  return {
    board,
    /** Lights the keys of `pressed` ({id: amount}), every other one at rest. */
    press(pressed) {
      for (const id of lit) if (!(id in pressed)) {
        const {node, key} = nodes.get(id);
        node.style.background = key.id === 'go' ? accent : key.other ? colours.other : colours.key; node.style.filter = 'none';
        const bubble = bubbles.get(id); if (bubble) bubble.style.opacity = '0';
      }
      lit = new Set(Object.keys(pressed).filter(id => nodes.has(id) && pressed[id] > 0));
      for (const id of lit) {
        const amount = pressed[id], {node, key} = nodes.get(id), bubble = bubbles.get(id);
        if (bubble) set(bubble, {opacity: amount.toFixed(3), transform: `scale(${(0.9 + 0.1 * amount).toFixed(4)})`});
        else node.style.filter = `brightness(${(1 - 0.22 * amount).toFixed(3)})`;
        if (!bubble && key.id !== 'go') node.style.background = colours.key;
      }
    },
  };
}
