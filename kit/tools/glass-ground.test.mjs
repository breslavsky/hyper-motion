// The Glass family's own ground: the colours of the `glass` look, used whatever
// the film's look, the brand and the scene's own colours are.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {GLASS_GROUND} from '../source/lib/components/glass/ground.mjs';

const require = createRequire(import.meta.url);
const {compile} = require('../source/lib/compiler/plan.cjs');
const definitions = require('../source/lib/components/metadata.cjs');
const film = (style, extra = {}) => compile({aspect: '16:9', style, brand: {name: 'Nook'}, scenes: [definitions['glass-island'].sample], ...extra});

test('the ground is the glass look\'s own first scene', () => {
  const plan = film('glass'), scene = plan.scenes[0];
  assert.deepEqual({bg: scene.bg, fg: scene.fg, accent: scene.accent, palette: plan.palette}, {...GLASS_GROUND, palette: {...GLASS_GROUND.palette}});
  assert.ok(Object.isFrozen(GLASS_GROUND) && Object.isFrozen(GLASS_GROUND.palette));
});

test('a Glass scene is mounted on its ground whatever the film says, and the family never reads the brand\'s colours', () => {
  const lib = new URL('../source/lib/components/', import.meta.url);
  const runtime = fs.readFileSync(new URL('runtime.mjs', lib), 'utf8');
  assert.match(runtime, /if\(glass\)\{\s*const \{bg,fg,accent,palette\}=GLASS_GROUND;\s*Object\.assign\(ps,\{bg,fg,accent,palette\}\);sourcePlan\.palette=palette;/);
  assert.match(runtime, /ps\.explicitForeground=!glass&&/);
  assert.match(runtime, /ps\.explicitAccent=!glass&&/);
  for (const name of fs.readdirSync(new URL('glass/', lib))) {
    const source = fs.readFileSync(new URL(`glass/${name}`, lib), 'utf8');
    assert.doesNotMatch(source, /brand\??\.(?:tokens|colors)|explicitAccent|explicitForeground|scene\.(?:bg|fg)\b/, name);
  }
});
