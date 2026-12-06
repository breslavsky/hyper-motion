// A film of the kit's scenes on the places of a cut (window.beatCut, written by the skill music-sync): which place
// a scene begins on, how long it is, at which tempo and where it strikes. No time is written by hand.
//
//   const {onPlaces} = require('./lib/places.cjs');
//   onPlaces(cut, [{type: 'phone3d', menu: true, places: 3}, {type: 'lens-wall'}, ...], {aspect: '16:9', style: 'noir', brand})
//     -> [{start, end, bpm, scene}, ...]   for buildScene (scene.cjs): music {track: 'none', bpm}, start, scene
//
// A scene takes one place unless it says `places`. One that strikes inside itself strikes on the strongest place
// that begins inside it, one that strikes as it ends on the place after it: where a louder part of the track
// begins, then where the music comes in, then the hardest hit. A louder part never begins in the middle of a scene
// that does not strike on it: that is an error, for the film to be told differently there.
const {problems} = require('./film.cjs');
const {ruleOf, whole} = require('./compiler/strike.cjs');

const strength = place => (place.part ? 100 + place.part : place.entry ? 50 : place.drop ? 20 : 0) + (place.strength ?? 0);
const named = place => `place ${place.n} (${place.start} s${place.part ? `, a part ${place.part} steps louder` : place.entry ? ', the music comes in' : ''})`;

function onPlaces(cut, list, film) {
  const taken = list.reduce((n, {places = 1}) => n + places, 0);
  if (taken !== cut.places.length) throw new Error(`the scenes take ${taken} places, the cut has ${cut.places.length}`);
  let next = 0;
  return list.map(({places = 1, ...scene}, i) => {
    const own = cut.places.slice(next, next += places), after = cut.places[next];
    const start = own[0].start, end = own.at(-1).end, rule = ruleOf(scene), inside = own.slice(1).sort((a, b) => strength(b) - strength(a));
    const where = `scenes[${i}] (${scene.type}), ${start} to ${end} s`;
    let refused = [];
    // The music's own beat, else every other one: a scene that would be too many beats long.
    for (const k of [1, 2]) {
      const bpm = cut.bpm / k;
      if (bpm < 60) continue;
      const beats = t => (t - start) / (cut.beat * k), count = Math.max(1, Math.ceil(beats(end) - .05));
      const tried = [];
      if (rule?.edge === 'end') tried.push({target: end, scene: {...scene, strike: Math.min(count, whole(beats(end)))}});
      else if (rule?.by && scene[rule.by] === undefined) for (const place of inside) tried.push({target: place.start, scene: {...scene, strike: whole(beats(place.start))}});
      tried.push({target: null, scene});
      for (const {target, scene: asked} of tried) {
        const full = {beats: count, ...asked}, one = {...film, music: {track: 'none', bpm}, scenes: [full]};
        const wrong = problems(one);
        if (wrong.length) { if (target === null || !refused.length) refused = wrong; continue; }
        const missed = own.slice(1).find(place => place.part && place.start !== target);
        if (missed) { refused = [`${named(missed)} begins in the middle of it, and it does not strike there: begin a scene on that place`]; continue; }
        return {start, end, bpm, scene: full, ...(target !== null && {strike: target, on: target === end ? after?.n ?? null : own.find(place => place.start === target).n})};
      }
    }
    throw new Error(`${where}: ${refused.join('; ')}`);
  });
}

module.exports = {onPlaces};
