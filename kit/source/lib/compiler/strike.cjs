// Where a scene strikes: the one moment of it a hit of the music belongs on. A scene whose picture really
// changes there says so in its definition, `strike(scene)`: how the moment is named in its own fields (`by`:
// `land`, `full`, `arrive`, or `hits`, whose first it is; none when it cannot be moved), when it is
// (`at(scene, len, beat)`, seconds of the scene's own clock) and, for a scene the picture goes into,
// `edge: "end"`: it strikes as it ends, on the first frame of the scene after it.
//
// A film says where it wants the strike in one field whatever the scene is, `strike`: a beat counted from the
// scene's start. Here it becomes the scene's own field. What a scene says of its strike is measured on its
// rendered frames by tools/strikes.py.
const ours = () => require('./definitions.cjs');
const CLOSE = 1 / 30; // how far from where it was asked for a strike may be, in seconds
// A place of a film stands on a frame, a few thousandths of a beat off the beat itself.
const whole = beats => (Math.abs(beats * 4 - Math.round(beats * 4)) < .08 ? Math.round(beats * 4) / 4 : Number(beats.toFixed(3)));
const ruleOf = scene => (Object.hasOwn(ours(), scene?.type ?? '') ? ours()[scene.type].strike?.(scene) ?? null : null);

/** When a scene strikes, in seconds of its own clock: {at, by?, edge?}, or null for a scene that does not. */
function strikeOf(scene, len, beat) {
  const rule = ruleOf(scene);
  return rule ? {at: rule.at(scene, len, beat), ...(rule.by && {by: rule.by}), ...(rule.edge && {edge: rule.edge})} : null;
}

/** The scene with its `strike` said in its own field. One that has no strike keeps the word, to be told so. */
function struck(scene) {
  if (!scene || typeof scene !== 'object' || scene.strike === undefined || typeof scene.strike !== 'number' || !Number.isFinite(scene.strike)) return scene;
  const rule = ruleOf(scene);
  if (!rule) return scene;
  const {strike, ...rest} = scene, at = whole(strike);
  if (!rule.by) return rest;
  if (rule.by !== 'hits') return {...rest, [rule.by]: at};
  const list = rule.list(rest), by = at - list[0];
  return {...rest, hits: list.map(hit => whole(hit + by))};
}

/** What is wrong with the strikes asked for, once the film is compiled: each must be where it was asked. */
function strikeProblems(film, plan) {
  return (film.scenes ?? []).flatMap((scene, i) => {
    if (typeof scene?.strike !== 'number') return [];
    const ps = plan.scenes[i], speed = ps.speed ?? 1, beat = plan.beat * speed, len = ps.ldur ?? ps.dur * speed;
    const found = strikeOf(ps.scene, len, beat);
    if (!found) return [];
    const wanted = scene.strike * beat;
    // One that strikes as it ends has nothing to show after it.
    if (found.edge === 'end' && scene.strike <= scene.beats - 1) return [`scenes[${i}] (${scene.type}): strike ${scene.strike}; it strikes as it ends and has ${scene.beats} beats: give it ${Math.ceil(scene.strike)}`];
    return Math.abs(found.at - wanted) / speed <= CLOSE + 1e-6 ? []
      : [`scenes[${i}] (${scene.type}): strike ${scene.strike}; in a scene of ${scene.beats} beats it strikes nearest on ${Number((found.at / beat).toFixed(2))}${found.edge ? ', as it ends' : ''}`];
  });
}

module.exports = {strikeOf, struck, strikeProblems, ruleOf, whole};
