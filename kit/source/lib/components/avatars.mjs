// The kit's faces: 24 drawn people for anybody a film names and has no picture of (a
// message's sender, who gives a quote, a team's members). Drawn once with DiceBear's Toon
// Head (kit/tools/avatars-build.mjs writes avatars-data.mjs; SOURCE.json), so the kit
// carries drawings and no generator. `w1`..`w12` have long hair, `m1`..`m12` short hair,
// some with a beard; a film names one to fit the person, and without a name of a face a
// person's own name picks one, always the same for that name.
import faces from './avatars-data.mjs';

export const AVATARS = Object.freeze(Object.keys(faces));
export const isAvatar = value => typeof value === 'string' && Object.hasOwn(faces, value);
// A name says nothing of a beard: the faces a name may pick by itself have none.
const BY_NAME = AVATARS.filter(id => id[0] === 'w' || !/beard/i.test(faces[id].svg)).sort();

/** The face a name gets when nobody chose one: the same name, the same face. */
export function avatarFor(name) {
  let hash = 2166136261;
  for (const letter of String(name ?? '').trim().toLowerCase()) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619) >>> 0;
  return BY_NAME[hash % BY_NAME.length];
}

/**
 * The faces of several people at once (a group): each the face its name picks, and when two names
 * pick the same one the later of them takes the next face free, so no two people share a face.
 * `taken` are faces already given by hand. Returns `{name: face}`.
 */
export function avatarsFor(names, taken = []) {
  const used = new Set(taken), out = {};
  for (const name of names) {
    let at = BY_NAME.indexOf(avatarFor(name));
    for (let tries = 0; tries < BY_NAME.length && used.has(BY_NAME[at]); tries++) at = (at + 1) % BY_NAME.length;
    out[name] = BY_NAME[at];
    used.add(BY_NAME[at]);
  }
  return out;
}

/** A face as a picture: `{src, ground}`, the drawing as a data URI and the colour that stands behind it. */
export function avatarPicture(id) {
  const face = faces[id];
  if (!face) throw new Error(`avatars: there is no face "${id}" (there are ${AVATARS.join(', ')})`);
  return {src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(face.svg)}`, ground: face.ground};
}
