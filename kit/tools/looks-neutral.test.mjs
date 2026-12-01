// A look's background says nothing: what a look puts behind a scene is colour, grain, light and
// texture, never a thing a viewer reads as the scene's content (axes and a curve, a floor with a
// horizon, shapes round the edges, a row of bars, a display's readouts). A film had every scene
// on the same drawn chart and it read as part of each slide.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {looks}=require('../source/lib/compiler/plan.cjs');

// Every layer a look may switch on, by what it is.
const NEUTRAL={
  grain:'film grain',misreg:'print misregistration of the type',grid:'an even drafting grid',halftone:'print dots',
  scanlines:'screen lines',sketch:'the boil of a drawn line',chrome:'the type\'s metal',letterbox:'scope bars',
  glow:'soft light',mesh:'soft light',spotlight:'soft light',aurora:'soft light',leak:'soft light',sheen:'soft light',fog:'soft light',
  sunburst:'rays behind a line of type',rays:'rays behind a line of type',particles:'small particles',
};

test('a look decorates with neutral layers only',()=>{
  for(const [id,look] of Object.entries(looks))for(const key of Object.keys(look.deco??{}))
    assert.ok(key in NEUTRAL,`look ${id}: "${key}" is not a neutral background layer`);
});

test('the decoration draws no layer a look cannot name',()=>{
  const source=fs.readFileSync(new URL('../source/lib/components/decor.mjs',import.meta.url),'utf8');
  const drawn=new Set([...source.matchAll(/\bdeco\.([a-zA-Z]+)/g)].map(match=>match[1]));
  // Read by the decoration and by no look: labels of an older engine, kept for projects' own kits.
  for(const old of ['numeral','corners','crumbs'])drawn.delete(old);
  for(const key of drawn)assert.ok(key in NEUTRAL,`decor.mjs draws "${key}", which no look may name`);
});

test('a ground is one flat colour',()=>{
  const css=fs.readFileSync(new URL('../source/lib/components/presentation.css',import.meta.url),'utf8');
  assert.ok(!/\.(sky|cloud)\b/.test(css),'a painted sky is a picture, not a ground');
});
