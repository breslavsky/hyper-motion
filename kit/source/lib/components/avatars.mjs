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
// First names people are often given, by the hair a face of theirs is drawn with: a film written by
// a model names "Tom" and "Maya" far more often than it names a face, and a Tom with a bun reads as a
// mistake. A name in neither list picks from every face, as before; a film that names the face is
// always obeyed. The lists are a help, not a claim about anybody.
const LONG = new Set(`ada adele aisha alice alina alisa amelia amina amy ana anastasia andrea angela anna anne anya aria ava bella
  camila carla carmen caroline catherine charlotte chiara chloe clara claire daria diana elena eleanor elif elisa eliza ella
  ellie emily emma erin eva eve fatima fiona freya gabriela grace hana hannah helen ines irina iris isabel isabella ivy jane
  jasmine jenny jessica julia julie kate katya kira laila lara laura layla lea leah lena leila lily lina lisa lucia lucy luna
  maria mariam marie marina mary masha maya mei mia mila mira miriam molly nadia natalia natasha nina noor nora olga olivia
  paula polina priya rachel rania rosa rose ruby sakura salma sara sarah sasha selin sofia sophia sophie sveta tanya tara
  tess uma valentina vera victoria yara yuki yulia zara zoe zoya
  аня анна алина алиса анастасия настя вера вика виктория дарья даша диана ева екатерина катя елена лена ирина ира кира
  ксения лиза елизавета марина мария маша мила надя наталья наташа нина оля ольга полина света светлана соня софия таня
  татьяна юля юлия яна
  مريم فاطمة عائشة سارة نور ليلى هدى ريم زينب أمل دينا رنا سلمى ياسمين`.split(/\s+/).filter(Boolean));
const SHORT = new Set(`aaron adam adrian ahmed alan alex alexander ali andre andrew andy anton arjun arthur ben benjamin bill bob
  boris brian bruno carl carlos charles charlie chris daniel dan dave david diego dmitri dylan eric ethan felix frank
  gabriel george hans harry hassan henry hugo ian ibrahim igor isaac ivan jack jacob james jan jason jay jean joe john
  jonas jose josh juan julian karim karl kenji kevin kyle leo leon liam lucas luis luke marco mark martin mateo matt
  max michael miguel mike mohamed nathan nick nikolai noah oleg oliver omar oscar pablo paul pavel pedro peter rafael raj
  ravi ray ricardo richard rob robert roman ryan sam samuel scott sean sergei simon stefan steve thomas tim tom tomas
  tony victor viktor vlad walter will william yuri yusuf zach
  александр саша алексей лёша андрей антон артём борис вадим виктор владимир вова денис дима дмитрий егор иван игорь
  кирилл костя лев максим миша михаил никита николай коля олег павел паша пётр петя роман сергей серёжа стас тимур юра юрий
  محمد أحمد علي عمر يوسف خالد حسن إبراهيم كريم سامي طارق`.split(/\s+/).filter(Boolean));
const LONG_HAIR = BY_NAME.filter(id => id[0] === 'w'), SHORT_HAIR = BY_NAME.filter(id => id[0] === 'm');

/** The face a name gets when nobody chose one: the same name, the same face. */
export function avatarFor(name) {
  const said = String(name ?? '').trim().toLowerCase(), first = said.split(/[\s,.]+/)[0];
  let hash = 2166136261;
  for (const letter of said) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619) >>> 0;
  const among = LONG.has(first) ? LONG_HAIR : SHORT.has(first) ? SHORT_HAIR : BY_NAME;
  return among[hash % among.length];
}

/**
 * The faces of several people at once (a group): each the face its name picks, and when two names
 * pick the same one the later of them takes the next face free, so no two people share a face.
 * `taken` are faces already given by hand. Returns `{name: face}`.
 */
export function avatarsFor(names, taken = []) {
  const used = new Set(taken), out = {};
  for (const name of names) {
    // The next face free is looked for among those of the same hair first, so a clash never crosses over.
    const own = avatarFor(name), kin = BY_NAME.filter(id => id[0] === own[0]), rest = BY_NAME.filter(id => id[0] !== own[0]);
    const order = [...kin.slice(kin.indexOf(own)), ...kin.slice(0, kin.indexOf(own)), ...rest];
    out[name] = order.find(id => !used.has(id)) ?? own;
    used.add(out[name]);
  }
  return out;
}

/** A face as a picture: `{src, ground}`, the drawing as a data URI and the colour that stands behind it. */
export function avatarPicture(id) {
  const face = faces[id];
  if (!face) throw new Error(`avatars: there is no face "${id}" (there are ${AVATARS.join(', ')})`);
  return {src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(face.svg)}`, ground: face.ground};
}
