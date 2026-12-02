// Writes the kit's faces (source/lib/components/avatars-data.mjs) with DiceBear's Toon Head.
//
//   mkdir /tmp/dicebear && cd /tmp/dicebear && npm init -y
//   npm install --ignore-scripts --save-exact @dicebear/core@11.0.0 @dicebear/styles@11.0.0
//   node <kit>/tools/avatars-build.mjs /tmp/dicebear
//
// DiceBear is not a package of the kit: the faces are drawn once, here, and the kit carries
// the drawings. Every part of a face is said outright, so nothing is left to the generator's
// chance and a run writes the same file. Faces are told apart by what is seen: long hair
// (w1..) or short hair, some with a beard (m1..); their expressions are the friendly ones,
// since a face stands beside words it did not choose.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const from = process.argv[2];
if (!from) { console.error('usage: node avatars-build.mjs <folder with @dicebear/core and @dicebear/styles installed>'); process.exit(2); }
const require = createRequire(path.join(path.resolve(from), 'package.json'));
const {Avatar, Style} = await import(pathToFileURL(require.resolve('@dicebear/core')).href);
const definition = JSON.parse(fs.readFileSync(require.resolve('@dicebear/styles/toon-head.json'), 'utf8'));
const version = JSON.parse(fs.readFileSync(path.join(path.resolve(from), 'node_modules/@dicebear/styles/package.json'), 'utf8')).version;
const style = new Style(definition);

const SKIN = ['f1c3a5', 'c68e7a', 'b98e6a', 'a36b4f', '5c3829'], HAIR = ['2c1b18', '724133', 'a55728', 'b58143', 'd6b370'];
const CLOTHES = ['0b3286', '147f3c', '731ac3', 'b11f1f', 'e8e9e6', 'eab308', 'ec4899', 'f97316', '545454', '151613'];
const EYES = ['happy', 'wide', 'humble', 'bow'], MOUTH = ['smile', 'laugh', 'smile'], BROWS = ['happy', 'neutral', 'raised'];
const REAR = ['longStraight', 'longWavy', 'shoulderHigh', 'neckHigh'], TOP = ['bun', 'sideComed', 'undercut', 'spiky'];
const WEAR = ['tShirt', 'shirt', 'turtleNeck', 'openJacket', 'dress'], BEARD = [null, 'chin', null, 'fullBeard', null, 'chinMoustache', null, 'moustacheTwirl', null, 'longBeard', null, null];
// The ground behind a face, soft enough for any skin and any clothes.
const GROUND = ['#cfe3ff', '#ffe0c7', '#d8f3dc', '#f6d6ff', '#fff1b8', '#ffd6dc', '#d3f1f5', '#e4e0ff'];
const pick = (list, n) => list[n % list.length];

const faces = {};
const face = (id, n, long) => {
  const beard = long ? null : pick(BEARD, n);
  const options = {
    seed: id, size: 256,
    skinColor: pick(SKIN, n), hairColor: pick(HAIR, n * 2 + (long ? 1 : 3)), clothesColor: pick(CLOTHES, n * 3 + (long ? 2 : 0)),
    eyesVariant: pick(EYES, n), mouthVariant: pick(MOUTH, n + (long ? 1 : 0)), eyebrowsVariant: pick(BROWS, n),
    hairVariant: long ? pick(['bun', 'sideComed'], n) : pick(TOP.slice(1), n), clothesVariant: pick(long ? WEAR : WEAR.slice(0, 4), n),
    rearHairProbability: long ? 100 : 0, ...(long ? {rearHairVariant: pick(REAR, n)} : {}),
    beardProbability: beard ? 100 : 0, ...(beard ? {beardVariant: beard} : {}),
  };
  faces[id] = {ground: pick(GROUND, n + (long ? 0 : 4)), svg: new Avatar(style, options).toString()};
};
for (let n = 0; n < 12; n++) { face(`w${n + 1}`, n, true); face(`m${n + 1}`, n, false); }

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../source/lib/components/avatars-data.mjs');
fs.writeFileSync(out, `// Written by kit/tools/avatars-build.mjs with DiceBear ${version}, style Toon Head (SOURCE.json). Not edited by hand.\nexport default ${JSON.stringify(faces, null, 1)};\n`);
console.log(`${Object.keys(faces).length} faces, ${fs.statSync(out).size} bytes: ${out}`);
