// Page Turn's pages in the Storybook: every example is a set of options the
// component takes, and the build writes a page for each.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {turnExamples, PHOTOS, PUBLIC} from '../src/turn-examples.mjs';
import {plan, stateAt} from '../../components/page-turn/turn.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

test('every example is a turn the component takes, inside the page\'s length', () => {
  assert.deepEqual(turnExamples.map(example => example.id), ['soft', 'square', 'wide', 'linen', 'laid', 'card', 'right', 'top']);
  for (const example of turnExamples) {
    const {spec, errors} = plan({width: example.width, height: example.height, duration: example.duration, ...example.recipe});
    assert.equal(errors, undefined, `${example.id}: ${errors}`);
    assert.equal(spec.turns.length, example.pages - 1, example.id);
    // The buttons stop before the turn, three times inside it and after it.
    const states = example.moments.map(moment => stateAt(spec, moment.at));
    assert.deepEqual(states.map(state => state.turn), [-1, 0, 0, 0, -1], example.id);
    assert.ok(states[1].p < states[2].p && states[2].p < states[3].p, example.id);
    assert.equal(states[4].done, 1, example.id);
    assert.equal(stateAt(spec, example.duration).done, example.pages - 1, example.id);
  }
});

test('the pages are real photos, loaded from the component\'s public address', () => {
  assert.equal(PHOTOS.length, 4);
  for (const photo of PHOTOS) assert.ok(photo.src.startsWith(`${PUBLIC}/`) && /\.jpg$/.test(photo.src) && photo.line.length > 4);
  assert.equal(PUBLIC, 'https://motion-fab-share.b-cdn.net/components/page-turn');
});

test('the formats and the papers are all shown', () => {
  const sizes = new Set(turnExamples.map(example => `${example.width}x${example.height}`));
  assert.deepEqual([...sizes].sort(), ['1080x1080', '1080x1920', '1920x1080']);
  assert.deepEqual(turnExamples.map(example => example.recipe.material ?? 'soft').filter((value, index, all) => all.indexOf(value) === index).sort(), ['laid', 'linen', 'smooth', 'soft']);
});

test('the build writes a page for each example and the component beside them', {skip: !fs.existsSync(path.join(here, '../public/pk/turn'))}, () => {
  const out = path.join(here, '../public/pk');
  assert.equal(fs.readFileSync(path.join(out, 'turn/turn.mjs'), 'utf8'), fs.readFileSync(path.join(here, '../../components/page-turn/turn.mjs'), 'utf8'));
  for (const example of turnExamples) {
    const page = fs.readFileSync(path.join(out, `turn-${example.id}.html`), 'utf8');
    assert.ok(!/__[A-Z]+__/.test(page), `${example.id}: a placeholder is left in the page`);
    assert.ok(page.includes('data-page-turn') && page.includes("import('./turn/turn.mjs')") && page.includes(`${PUBLIC}/alice.jpg`), example.id);
  }
});
