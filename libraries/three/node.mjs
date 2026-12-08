// The library by the names a page's import map gives it, for code run in Node (tests, builders):
//     node --import ../../libraries/three/node.mjs --test model.test.mjs
// `importMap(prefix)` is that import map for a page that has the library at `prefix`.
import fs from 'node:fs';
import {registerHooks} from 'node:module';

const root = new URL('./', import.meta.url);
const {imports} = JSON.parse(fs.readFileSync(new URL('library.json', root), 'utf8'));

export function importMap(prefix) {
  const at = prefix.endsWith('/') ? prefix : prefix + '/';
  return {imports: Object.fromEntries(Object.entries(imports).map(([name, target]) => [name, at + target]))};
}

registerHooks({
  resolve(specifier, context, next) {
    for (const [name, target] of Object.entries(imports)) {
      if (specifier === name) return {url: new URL(target, root).href, shortCircuit: true};
      if (name.endsWith('/') && specifier.startsWith(name)) return {url: new URL(target + specifier.slice(name.length), root).href, shortCircuit: true};
    }
    return next(specifier, context);
  },
});
