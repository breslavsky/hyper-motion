#!/usr/bin/env node
// The film's sound: the voice, and under it the sounds of the panels on their own moments (what build.mjs wrote beside
// the page). node mix.mjs <page>.json voice.wav sound.m4a
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const [data, voice, out] = process.argv.slice(2);
const FROM = 'https://motion-fab-share.b-cdn.net/components/sounds/', LEVEL = {tick: .1, type: .1, click: .4, whoosh: .16};
const {cues, duration} = JSON.parse(fs.readFileSync(data, 'utf8'));
const kinds = Object.keys(LEVEL), heard = cues.filter(cue => kinds.includes(cue.kind) && cue.at < duration - .1);
const inputs = [voice, ...kinds.map(kind => `${FROM}${kind}.mp3`)].flatMap(file => ['-i', file]);
const graph = [];
kinds.forEach((kind, k) => {
  const own = heard.filter(cue => cue.kind === kind);
  if (!own.length) return;
  graph.push(`[${k + 1}:a]aresample=48000,aformat=channel_layouts=stereo,asplit=${own.length}${own.map((_, i) => `[${kind}${i}]`).join('')}`);
  own.forEach((cue, i) => graph.push(`[${kind}${i}]volume=${(LEVEL[kind] * Math.min(1, cue.strength ?? 1)).toFixed(3)},adelay=${Math.round(cue.at * 1000)}:all=1[${kind}d${i}]`));
});
const laid = kinds.flatMap(kind => heard.filter(cue => cue.kind === kind).map((_, i) => `[${kind}d${i}]`));
graph.push(`[0:a]aresample=48000,aformat=channel_layouts=stereo[said];[said]${laid.join('')}amix=inputs=${laid.length + 1}:normalize=0:duration=first,alimiter=limit=.9[out]`);
fs.writeFileSync(`${out}.graph`, graph.join(';'));
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-/filter_complex', `${out}.graph`, '-map', '[out]', '-t', String(duration), '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], {stdio: 'inherit'});
fs.unlinkSync(`${out}.graph`);
console.log(`${heard.length} sounds under the voice`);
