// Tooling-only projection of the shipped catalogue. Nothing here owns a scene.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
export const TEMPLATE = process.env.PURE_KINETIC_TEMPLATE
  ? path.resolve(process.env.PURE_KINETIC_TEMPLATE)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../kit');
const source = path.join(TEMPLATE, 'source');
const read = name => JSON.parse(fs.readFileSync(path.join(TEMPLATE, name), 'utf8'));
const clone = value => structuredClone(value);
const timingExamples = {
  ask: [{
    exportName: 'OnTheBeat', name: 'On the beat',
    args: {text: 'Any openings on Tuesday?', reply: 'Three spots left.', beats: 6, bpm: 120, speed: 1,
      timing: {open: 0.5, type: 1, typed: 2.5, send: 3, reply: 4}},
  }],
  'glass-send-prompt': [{
    exportName: 'CameraFlight', name: 'Long pullback',
    args: {bpm: 96, beats: 14, timing: {typed: 2.5, pull: 3, landed: 7, send: 7.25, sent: 13.25}},
  }, {
    exportName: 'SendWave', name: 'Send wave',
    args: {bpm: 100, beats: 14, timing: {typed: 2.5, pull: 2.75, landed: 4.5, send: 5, sent: 13}},
  }],
};

// A scene that takes a picture or a video of the user's is also shown with one: named examples with the
// Storybook's own sample files (src/preview.mjs loads them from our public CDN).
export const MEDIA_EXAMPLES = {
  // A device's screen: what it shows is the film's picture, its video, or a module that draws it (examples/drawn-screen.mjs).
  laptop3d: [
    {exportName: 'ExampleVideo', name: 'With a video', args: {beats: 10, video: 'assets/glass-street.mp4'}},
    {exportName: 'ExampleDrawn', name: 'Drawn by a module', args: {beats: 12, draw: 'assets/drawn-screen.mjs'}},
    {exportName: 'ExampleInto', name: 'Exit into the screen', args: {beats: 10, video: 'assets/glass-street.mp4', exit: 'into'}},
    {exportName: 'ExampleDock', name: 'Exit into a dock', args: {beats: 10, dock: true, exit: 'into'}},
  ],
  ipad3d: [
    {exportName: 'ExampleVideo', name: 'With a video', args: {beats: 12, video: 'assets/glass-street.mp4'}},
    {exportName: 'ExampleImage', name: 'With a picture', args: {beats: 12, image: 'assets/glass-bahamas.webp'}},
    {exportName: 'ExampleDrawn', name: 'Drawn by a module', args: {beats: 14, draw: 'assets/drawn-screen.mjs'}},
    {exportName: 'ExampleDrawnPortrait', name: 'Drawn by a module, upright', args: {beats: 14, held: 'portrait', draw: 'assets/drawn-screen.mjs'}},
    // Not taken away: the picture goes into the screen, and the next scene begins there.
    {exportName: 'ExampleInto', name: 'Exit into the screen', args: {beats: 8, video: 'assets/glass-street.mp4', exit: 'into'}},
    {exportName: 'ExampleDock', name: 'Exit into a dock', args: {beats: 5, dock: true, exit: 'into', stands: 'bottom', comesTo: 'middle'}},
  ],
  phone3d: [
    {exportName: 'ExampleImage', name: 'With a picture', args: {beats: 8, image: 'assets/glass-bahamas.webp'}},
    {exportName: 'ExampleDrawn', name: 'Drawn by a module', args: {beats: 10, draw: 'assets/drawn-screen.mjs'}},
    {exportName: 'ExampleCaption', name: 'With a caption', args: {beats: 8, video: 'assets/glass-street.mp4', caption: 'In your hand'}},
    {exportName: 'ExampleInto', name: 'Exit into the screen', args: {beats: 8, video: 'assets/glass-street.mp4', exit: 'into'}},
    {exportName: 'ExampleMenu', name: 'Home screen, out through an app', args: {beats: 9, menu: true}},
    {exportName: 'ExampleMenuOwn', name: 'Home screen with your icon', args: {beats: 9, menu: true, image: 'assets/app-icon.svg'}},
    {exportName: 'ExampleMenuVideo', name: 'Home screen, an app opens', args: {beats: 10, menu: true, icon: 'film', video: 'assets/glass-street.mp4'}},
    {exportName: 'ExampleAlone', name: 'Without the hand', args: {beats: 6, video: 'assets/glass-street.mp4', hand: false}},
    {exportName: 'ExampleThree', name: 'Three phones', args: {beats: 6, images: ['assets/glass-bahamas.webp', 'assets/glass-bahamas.webp', 'assets/glass-bahamas.webp'], finish: 'graphite'}},
  ],
  'kinetic-matter-words': [
    {exportName: 'ExampleWater', name: 'Water only, from the first frame', args: {beats: 2, text: 'Aqua', matters: ['water'], hits: [0]}},
    {exportName: 'ExampleStone', name: 'Stone', args: {beats: 3, text: 'Solid.', matters: ['stone']}},
    {exportName: 'ExampleHits', name: 'On hits of its own', args: {beats: 4, text: 'Imagine', matters: ['water', 'flowers', 'stone'], hits: [0.5, 1.75, 3]}},
    {exportName: 'ExampleArabic', name: 'In Arabic', args: {beats: 4, text: 'اطلبها'}},
  ],
  'trash-drop': [
    {exportName: 'ExampleOtherWords', name: 'Other words', args: {beats: 4, text: 'Alles neu!', bin: 'graphite'}},
    {exportName: 'ExampleArabic', name: 'In Arabic', args: {beats: 4, text: 'ارمها بعيدًا!'}},
    {exportName: 'ExampleOne', name: 'One sheet only', args: {beats: 3, text: 'Old way', heap: 0}},
    {exportName: 'ExampleImages', name: 'With pictures on the sheets', args: {beats: 4, text: 'Start over.', images: ['assets/glass-bahamas.webp']}},
  ],
  // A conversation in a messenger: who it is with, a group, what is sent, and how it ends.
  'chat-thread': [
    {exportName: 'ExampleBrand', name: 'A brand answers a customer', args: {beats: 28, name: 'Nook support', avatar: 'w4', react: 'like', messages: [
      {me: true, text: 'Hi! Can I move my booking to Friday?'}, {text: 'Of course. Morning or evening?'}, {me: true, text: 'Evening, after six'},
      {text: 'Done. Friday at 18:30, same table by the window'}, {me: true, text: 'That was fast. Thank you!'}]}},
    {exportName: 'ExampleGroup', name: 'A group chat', args: {beats: 28, name: 'Launch team', avatar: '', people: [{name: 'Priya', avatar: 'https://motion-fab-share.b-cdn.net/components/chat-thread/priya.webp'}, {name: 'Sam', avatar: 'https://motion-fab-share.b-cdn.net/components/chat-thread/sam.webp'}, {name: 'Leo', avatar: 'https://motion-fab-share.b-cdn.net/components/chat-thread/leo.webp'}], messages: [
      {from: 'Priya', text: 'Changelog video is in the doc'}, {from: 'Sam', text: 'Render pipeline is green'}, {from: 'Sam', text: 'Two export fixes, both merged'},
      {me: true, text: 'Shipping to everyone at noon'}, {from: 'Leo', text: 'Let\'s go!'}, {me: true, text: 'Drinks are on me tonight'}]}},
    {exportName: 'ExampleGroupScroll', name: 'A long group chat that scrolls, dark', args: {beats: 32, name: 'Launch team', theme: 'dark', react: 'like', status: 'Sent', avatar: '', people: [{name: 'Priya', avatar: 'https://motion-fab-share.b-cdn.net/components/chat-thread/priya.webp'}, {name: 'Sam', avatar: 'https://motion-fab-share.b-cdn.net/components/chat-thread/sam.webp'}, {name: 'Leo', avatar: 'https://motion-fab-share.b-cdn.net/components/chat-thread/leo.webp'}, {name: 'Ana', avatar: 'w8'}], messages: [
      {from: 'Priya', text: 'Changelog video is recorded and in the doc'}, {from: 'Sam', text: 'Render pipeline is green across the board'}, {from: 'Sam', text: 'Two export fixes, both merged'},
      {me: true, text: 'Shipping to everyone at noon'}, {from: 'Priya', image: 'https://motion-fab-share.b-cdn.net/components/chat-thread/bahamas-window.webp'},
      {from: 'Leo', text: 'Let\'s go! I\'ll keep an eye on export times and ping the channel if anything looks off'},
      {from: 'Ana', text: 'Help center clips are swapped in too'}, {from: 'Sam', text: 'Nice work, team'}, {me: true, text: 'Thank you all. Drinks are on me tonight'}]}},
    {exportName: 'ExamplePhotos', name: 'Two pictures side by side', args: {beats: 20, messages: [
      {text: 'Which one for the cover?'}, {images: ['https://motion-fab-share.b-cdn.net/components/chat-thread/bahamas-beach.webp', 'https://motion-fab-share.b-cdn.net/components/chat-thread/bahamas-window.webp']}, {me: true, text: 'The left one. No question'}]}},
    {exportName: 'ExamplePlace', name: 'A place shared', args: {beats: 28, name: 'Nora', messages: [
      {text: 'Dinner on Friday?'}, {me: true, text: 'Yes! Where?'}, {place: {name: 'Juniper', address: '214 Alder Street'}}, {me: true, text: 'Perfect, see you at eight'}]}},
    {exportName: 'ExampleFace', name: 'A drawn face in place of a photo', args: {name: 'Tom', avatar: 'm6'}},
    {exportName: 'ExampleLong', name: 'Long messages', args: {beats: 28, name: 'Kenji', avatar: 'm12', react: 'wow', messages: [
      {text: 'I watched it twice and I still do not know how you made the camera move like that'},
      {me: true, text: 'It is one scene. You write the messages and the camera does the rest'},
      {text: 'Wait, so nobody keyframed any of this by hand?'}, {me: true, text: 'Nobody. Not a single key'}]}},
    {exportName: 'ExampleTheirLast', name: 'Their message last, with my reaction', args: {beats: 20, name: 'Zoe', avatar: 'w6', react: 'haha', messages: [
      {me: true, text: 'Did the demo survive the investor call?'}, {text: 'It did. The wifi did not'}, {text: 'We presented from a phone hotspot in a stairwell'}]}},
    {exportName: 'ExampleQuick', name: 'Quick, nothing typed', args: {beats: 10, typed: false, react: 'none', messages: [
      {text: 'Ready?'}, {me: true, text: 'Ready'}, {text: 'Go'}, {me: true, text: 'Sent!'}]}},
    {exportName: 'ExampleArabic', name: 'In Arabic', args: {beats: 20, name: 'مريم', avatar: 'w10', status: 'تم التسليم', placeholder: 'رسالة', messages: [
      {text: 'هل وصل الطلب؟'}, {me: true, text: 'وصل قبل قليل، شكرًا لك'}, {text: 'رائع! أخبرني برأيك'}, {me: true, text: 'أفضل مما توقعت'}]}},
  ],
  'app-roll': [
    {exportName: 'ExampleNames', name: 'Names without icons', args: {beats: 4, text: 'Everywhere', items: [{text: 'Berlin'}, {text: 'Lisbon'}, {text: 'Tokyo'}, {text: 'Bangkok'}, {text: 'New York'}]}},
  ],
  // A profile on a phone: each network in both themes, a brand, an account that grew, and the least it needs.
  'social-profile': [
    {exportName: 'ExampleFacebook', name: 'A page on Facebook', args: {beats: 24, network: 'facebook', name: 'Nook', avatar: 'assets/app-icon.svg', verified: true, category: 'Software company', bio: 'Tables you can book in two taps. Made in Lisbon by a team of nine.', highlight: 'in two taps', followers: '48.2K', rise: '31.5K', following: '120', link: 'nook.app', cover: 'https://motion-fab-share.b-cdn.net/components/social-profile/cover.webp',
      details: [{icon: 'work', text: 'Restaurant bookings'}, {icon: 'place', text: 'Lisbon, Portugal'}, {icon: 'clock', text: 'Replies within an hour'}], photos: ['https://motion-fab-share.b-cdn.net/components/social-profile/desk.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/street.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/flatlay.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/rooftop.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/cafe.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/studio.webp']}},
    {exportName: 'ExampleFacebookPerson', name: 'A person on Facebook, dark', args: {beats: 20, network: 'facebook', theme: 'dark', name: 'Leo Marsh', avatar: 'm9', highlights: null, posts: null, handle: null, verified: false, category: null, bio: 'Product designer. I write about onboarding and small teams.', highlight: 'onboarding', followers: '3,481', rise: null, following: '512', link: null,
      details: [{icon: 'work', text: 'Designer at Nook'}, {icon: 'home', text: 'Lives in Porto'}], photos: ['https://motion-fab-share.b-cdn.net/components/social-profile/cove.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/workshop.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/storyboard.webp']}},
    {exportName: 'ExampleBrand', name: 'A brand on Instagram, dark', args: {beats: 20, theme: 'dark', finish: 'graphite', name: 'Nook', handle: 'nookapp', avatar: 'assets/app-icon.svg', category: 'Product/service', bio: 'Tables you can book in two taps.\nNew cities every month #nook', highlight: 'two taps', link: 'nook.app', posts: '86', followers: '48.2K', rise: null, following: '12',
      highlights: [{title: 'New', image: 'https://motion-fab-share.b-cdn.net/components/social-profile/desk.webp'}, {title: 'Cities', image: 'https://motion-fab-share.b-cdn.net/components/social-profile/street.webp'}, {title: 'Team'}], photos: ['https://motion-fab-share.b-cdn.net/components/social-profile/flatlay.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/rooftop.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/cafe.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/studio.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/cove.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/workshop.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/storyboard.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/desk.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/street.webp']}},
    {exportName: 'ExampleGrew', name: 'An account that grew to a million', args: {beats: 16, name: 'Priya Nair', handle: 'priyacooks', avatar: 'w3', category: 'Chef', bio: 'One pan, twenty minutes, every weekday.', highlight: null, link: null, posts: '1,204', followers: '1M', rise: '640K', following: '86', highlights: null, photos: null}},
    {exportName: 'ExampleCounted', name: 'A small account: the count takes one more', args: {beats: 16, name: 'Sam Reyes', handle: 'sam.reyes', verified: false, category: null, bio: 'Coffee, bikes and the occasional app.', highlight: null, link: null, posts: '12', followers: '100', rise: null, following: '180', highlights: null, photos: ['https://motion-fab-share.b-cdn.net/components/social-profile/flatlay.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/rooftop.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/cafe.webp']}},
    {exportName: 'ExampleLeast', name: 'A name alone', args: {beats: 8, name: 'Zoe Lind', handle: null, verified: false, category: null, bio: null, highlight: null, link: null, posts: null, followers: null, rise: null, following: null, highlights: null, photos: null}},
    {exportName: 'ExampleNobodyPresses', name: 'Nine pictures, nobody presses the button, no story', args: {beats: 16, follow: false, story: false, rise: null, photos: ['https://motion-fab-share.b-cdn.net/components/social-profile/studio.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/cove.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/workshop.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/storyboard.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/desk.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/street.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/flatlay.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/rooftop.webp', 'https://motion-fab-share.b-cdn.net/components/social-profile/cafe.webp']}},
  ],
  // A post as a screenshot: each network in both themes, a thread, and words alone.
  'social-post': [
    {exportName: 'ExampleThreads', name: 'A post on Threads', args: {beats: 16, network: 'threads', posts: [
      {name: 'Maya Okafor', handle: 'mayabuilds', verified: true, time: '2h', text: 'Cut our launch video in an afternoon with @nookapp. No editor, no timeline, just the story.', highlight: 'in an afternoon', image: 'assets/glass-bahamas.webp', likes: '2847', replies: '48', reposts: '312', shares: '96'}]}},
    {exportName: 'ExampleWords', name: 'Words alone, dark', args: {beats: 12, theme: 'dark', posts: [
      {name: 'Leo Marsh', handle: 'leomarsh', avatar: 'm9', time: 'Dec 3', text: 'Hot take: the best onboarding is the one you never notice.\n\nWe removed four screens and activation went up. #buildinpublic', highlight: 'the one you never notice', replies: '212', reposts: '1.4K', likes: '9.8K', views: '1.2M'}]}},
    {exportName: 'ExampleThread', name: 'A post with its replies', args: {beats: 24, posts: [
      {name: 'Nook', handle: 'nookapp', verified: true, time: '5h', text: 'Nook 2.0 is live: tables you can book in two taps.', replies: '86', reposts: '240', likes: '1.9K', views: '310K'},
      {name: 'Priya Nair', handle: 'priyacooks', avatar: 'w3', time: '4h', text: 'Booked Friday dinner while waiting for the lift. This is how it should work.', highlight: 'while waiting for the lift', likes: '412'},
      {name: 'Sam Reyes', handle: 'samreyes', avatar: 'm2', time: '3h', text: 'Finally an app that remembers the table by the window.', likes: '127'}]}},
    {exportName: 'ExampleThreadsDark', name: 'A thread on Threads, dark, with a reply in Arabic', args: {beats: 20, network: 'threads', theme: 'dark', posts: [
      {name: 'Anya Orlova', handle: 'anya.orlova', verified: true, time: '1h', text: 'We cut the launch film in one evening. No editor.', highlight: 'in one evening', likes: '1204', replies: '37', reposts: '85', shares: '12'},
      {name: 'مريم', handle: 'maryam', time: '40m', text: 'مبروك! النتيجة رائعة', likes: '56'}]}},
    {exportName: 'ExampleStill', name: 'Two pictures, a still camera', args: {beats: 8, camera: 'still', like: false, posts: [
      {name: 'Juniper Studio', handle: 'juniperstudio', time: '1d', text: 'Before and after. Same room, one weekend.', images: ['assets/glass-bahamas.webp', 'assets/glass-bahamas.webp'], replies: '14', reposts: '63', likes: '880', views: '41K'}]}},
  ],
  // A browser launched from the dock and an address typed: how its window is laid out, its theme, and how it begins.
  'browser-open': [
    {exportName: 'ExampleChrome', name: 'Tabs over the address', args: {beats: 12, browser: 'chrome', url: 'nook.app/pricing', title: 'Plans for every table'}},
    {exportName: 'ExampleDark', name: 'A dark window', args: {beats: 12, theme: 'dark', url: 'juniper.studio', title: 'Rooms that feel like you'}},
    {exportName: 'ExampleLong', name: 'A long address', args: {beats: 14, browser: 'chrome', url: 'help.nook.app/articles/move-a-booking', title: 'Move a booking'}},
    {exportName: 'ExampleOpen', name: 'Open already, the address only', args: {beats: 7, launch: false, url: 'nook.app', title: 'Book a table in two taps'}},
    {exportName: 'ExamplePhone', name: 'On a phone', args: {beats: 12, device: 'phone', url: 'nook.app', title: 'Book a table in two taps'}},
    {exportName: 'ExamplePhoneChrome', name: 'On a phone, the address at the top', args: {beats: 12, device: 'phone', browser: 'chrome', theme: 'dark', url: 'table-for-2.app/plans', title: 'Plans for every table'}},
    {exportName: 'ExampleAlone', name: 'Nobody seen', args: {beats: 11, pointer: false, url: 'nook.app'}},
    {exportName: 'ExampleStood', name: 'As a laptop\'s screen left it', args: {enter: 'stood'}},
    {exportName: 'ExampleGerman', name: 'In German', args: {beats: 12, browser: 'chrome', url: 'nook.de', title: 'Ein Tisch mit zwei Fingertipps', tab: 'Neuer Tab', placeholder: 'Suchen oder Adresse eingeben', app: 'Browser', beside: [{name: 'Projekte', kind: 'folder'}, {name: 'Titelbild.png', kind: 'image'}]}},
    {exportName: 'ExampleArabic', name: 'In Arabic', args: {beats: 12, url: 'nook.app', title: 'احجز طاولة بلمستين', placeholder: 'ابحث أو اكتب عنوانًا', app: 'المتصفح'}},
  ],
  // A document opened on a desktop: what its pages are, where the camera goes, and how it begins.
  'doc-open': [
    {exportName: 'ExampleContract', name: 'A contract, one clause marked', args: {beats: 20, file: 'Agreement.pdf', mark: 'either party may cancel within 30 days', beside: [{name: 'Clients', kind: 'folder'}, {name: 'Invoice 114', kind: 'doc'}], pages: [
      {title: 'Service agreement', text: 'This agreement is made between Nook Studio and the client named on the order form.\nIt sets out what is delivered, when, and what either side may expect of the other.'},
      {title: '1. Scope of work', list: ['Design of the booking flow', 'Build and hand-over of the web app', 'Two rounds of changes']},
      {},
      {title: '4. Term and cancellation', text: 'The agreement runs for twelve months from the start date. During that time either party may cancel within 30 days by writing to the other.\nFees already paid for work not yet done are returned in full.'}]}},
    {exportName: 'ExampleLight', name: 'A light viewer, a list marked', args: {beats: 16, theme: 'light', file: 'Launch plan.pdf', mark: 'Ship to everyone at noon', pages: [
      {title: 'Launch plan', text: 'What happens on the day, hour by hour.'},
      {title: 'Friday', list: ['Changelog video goes live at nine', 'Help center clips are swapped in', 'Ship to everyone at noon', 'Watch export times until six']}]}},
    {exportName: 'ExamplePicture', name: 'Pages that are pictures, a part looked at', args: {beats: 16, file: 'Scan 0412.pdf', focus: {page: 2, x: 0.1, y: 0.3, w: 0.8, h: 0.3}, pages: [
      {image: 'https://motion-fab-share.b-cdn.net/components/glass/bahamas.webp'}, {image: 'https://motion-fab-share.b-cdn.net/components/glass/bahamas.webp'}]}},
    {exportName: 'ExampleFigure', name: 'A figure with its caption', args: {beats: 16, file: 'Field notes.pdf', mark: 'the water is clearest in March', pages: [
      {title: 'Field notes', text: 'Three weeks on the islands, written up for the team.'},
      {title: 'The lagoon', figure: 'https://motion-fab-share.b-cdn.net/components/glass/bahamas.webp', caption: 'The east shore at low tide', text: 'Of all the months we measured, the water is clearest in March, before the rains.'}]}},
    {exportName: 'ExampleDrawn', name: 'A page drawn by a module', args: {beats: 14, file: 'Dashboard.pdf', focus: {page: 1, x: 0, y: 0, w: 1, h: 0.45}, pages: [{draw: 'assets/drawn-screen.mjs'}]}},
    {exportName: 'ExampleOnePage', name: 'One page, nobody seen', args: {beats: 12, pointer: false, file: 'Note.pdf', mark: 'Thank you', pages: [{title: 'Thank you', text: 'For a year of patient answers and late deploys.'}]}},
    {exportName: 'ExampleStood', name: 'As a laptop\'s screen left it', args: {enter: 'stood'}},
    {exportName: 'ExampleGerman', name: 'In German', args: {beats: 16, file: 'Bericht.pdf', app: 'Vorschau', mark: 'um 38 % gewachsen', beside: [{name: 'Projekte', kind: 'folder'}, {name: 'Titelbild.png', kind: 'image'}], pages: [
      {title: 'Jahresbericht', text: 'Das Jahr im Überblick für Vorstand und Team.'},
      {title: 'Umsatz', text: 'Der wiederkehrende Umsatz ist in diesem Jahr um 38 % gewachsen, das stärkste Wachstum seit dem Start.'}]}},
    {exportName: 'ExampleArabic', name: 'In Arabic', args: {beats: 16, file: 'تقرير.pdf', app: 'عارض', mark: 'ارتفعت بنسبة 38٪', pages: [
      {title: 'التقرير السنوي', text: 'ملخص العام لمجلس الإدارة والفريق.'},
      {title: 'الإيرادات', text: 'الإيرادات المتكررة ارتفعت بنسبة 38٪ هذا العام، وهو أقوى نمو منذ الإطلاق.'}]}},
  ],
  'dock-launch': [
    {exportName: 'ExampleOwnIcon', name: 'An icon of its own', args: {beats: 4, image: 'assets/app-icon.svg'}},
    {exportName: 'ExampleStood', name: 'Standing already', args: {beats: 3, enter: 'stood'}},
    {exportName: 'ExampleBottom', name: 'At the foot, rising', args: {beats: 4, stands: 'bottom', enter: 'rise'}},
  ],
  'kinetic-swap-words': [
    {exportName: 'ExampleVideo', name: 'With a video', args: {beats: 8, video: 'assets/talking-head.mp4'}},
    {exportName: 'ExampleImage', name: 'With a picture', args: {beats: 8, image: 'assets/glass-bahamas.webp'}},
    {exportName: 'ExampleDrawn', name: 'Drawn by a module', args: {beats: 8, draw: 'assets/drawn-screen.mjs', to: {x: 0, y: 0, w: 1, h: 1}}},
    // The clip is handed over: it goes to a part of the frame and the same video goes on there as the film's own clip.
    {exportName: 'ExampleHandedFull', name: 'Handed over to the whole frame', args: {beats: 8, video: 'assets/talking-head.mp4', to: {x: 0, y: 0, w: 1, h: 1}}},
    {exportName: 'ExampleHandedPart', name: 'Handed over to a part of the frame', args: {beats: 8, video: 'assets/talking-head.mp4', to: {x: 0.52, y: 0.12, w: 0.4, h: 0.76}}},
  ],
};

/** Named stories opt in through canonical metadata; values stay in its enum. */
export function previewVariantsFor(type, fields, selected) {
  if (selected === undefined) return [];
  if (!Array.isArray(selected) || selected.some(name => typeof name !== 'string' || !name)
      || new Set(selected).size !== selected.length) {
    throw new Error(`${type}.previewVariants must be a list of distinct enum field names`);
  }
  const identifier = value => {
    const text = String(value);
    return text.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^a-zA-Z0-9]+/).filter(Boolean)
      .map(part => part[0].toUpperCase()+part.slice(1)).join('')
      || 'Code'+[...text].map(character => character.codePointAt(0).toString(16)).join('_');
  };
  const variants = selected.flatMap(field => {
    const spec = fields[field];
    if (spec?.kind !== 'enum' || !Array.isArray(spec.values) || !spec.values.length
        || spec.values.some(value => !(['string', 'boolean', 'number'].includes(typeof value))
          || typeof value === 'number' && !Number.isFinite(value) || value === '')
        || new Set(spec.values).size !== spec.values.length) {
      throw new Error(`${type}.previewVariants: ${field} must name an enum with distinct nonempty primitive values`);
    }
    return spec.values.map(value => ({
      exportName: `Variant${identifier(field)}${identifier(value)}`,
      name: `${field}: ${value}`,
      args: {[field]: clone(value)},
    }));
  });
  if (new Set(variants.map(variant => variant.exportName)).size !== variants.length) {
    throw new Error(`${type}.previewVariants produce colliding story names; use distinct enum labels`);
  }
  return variants;
}

export function readCatalogOptions(catalog = read('source/lib/components/catalog.json')) {
  const {looks, metalVariants = [], materials, paces} = require(path.join(source, 'lib/compiler/plan.cjs'));
  if(!Array.isArray(materials)||!materials.includes('glass')||!materials.includes('metal'))throw new Error('The selected Pure Kinetic kit needs independent material support; update the kit before preparing Storybook');
  const materialComponents = Object.keys(catalog).filter(type =>
    catalog[type].family === 'glass' && catalog[type].renderMode === 'webgl');
  // The families a film may name in brand.font: the toolbar offers them.
  const {BUNDLED_FONTS: fonts} = require(path.join(source, 'lib/film.cjs'));
  if(!Array.isArray(fonts)||!fonts.length)throw new Error('The selected Pure Kinetic kit names no bundled fonts; update the kit before preparing Storybook');
  return {looks: Object.keys(looks), metalVariants: [...metalVariants], materials:[...materials], materialComponents, fonts:[...fonts], previewPace: paces.normal};
}

/** Material previews reuse production components, samples and field controls. */
// The sidebar has three sections of scenes: Glass, the scenes drawn in depth
// (Three.js and the wall under a lens) as 3D, and every other family as a
// folder of Pure Kinetic.
const SECTIONS = {glass: 'Glass', three: '3D', 'lens-wall': '3D'};
// The folders of Pure Kinetic, by what the viewer sees (the kit's components/folders.json), as the sidebar names them.
export const FOLDERS = {words: 'Words', sentences: 'Sentences', screens: 'Screens', controls: 'Controls', data: 'Data', pictures: 'Pictures', brand: 'Brand', shapes: 'Shapes'};
// A scene can name a section of its own (a ride: Rides).
export const storyTitle = entry => entry.section ? `${entry.section}/${entry.type}` : SECTIONS[entry.family] ? `${SECTIONS[entry.family]}/${entry.type}` : `Pure Kinetic/${entry.folder ? FOLDERS[entry.folder] : entry.family}/${entry.type}`;

// The materials a 3D Glass scene is shown in: named examples of the scene's
// own page (Glass, Dark Glass, Metal), not a section of their own.
export function readThemePreviews(catalog = readCatalog(), settings = readCatalogOptions()) {
  return settings.materialComponents.map(type => {
    const entry = catalog.find(item => item.type === type);
    if (!entry) throw new Error(`Material preview needs canonical component ${type}`);
    if (entry.renderMode !== 'webgl') throw new Error(`Material preview needs the 3D implementation of ${type}`);
    return {
      type, title: storyTitle(entry),
      variants: settings.materials.map(material => {
        const words = material.split('-').map(word => word[0].toUpperCase() + word.slice(1));
        return {exportName: words.join(''), name: words.join(' '), globals: {material}};
      }),
    };
  });
}

export function readCatalog() {
  const catalog = read('source/lib/components/catalog.json');
  const written = require(path.join(source, 'lib/compiler/fields.cjs'));
  const definitions = require(path.join(source, 'lib/compiler/definitions.cjs'));
  const beats = read('source/lib/beats.json');
  const limits = read('source/lib/limits.json').limits ?? {};
  // Where each scene of the Pure Kinetic section stands: {type: folder}.
  const folderOf = Object.fromEntries(Object.entries(read('source/lib/components/folders.json').folders)
    .flatMap(([folder, types]) => types.map(type => [type, folder])));
  const guide = new Map([...fs.readFileSync(path.join(TEMPLATE, 'AGENTS.md'), 'utf8')
    .matchAll(/^- ([a-z0-9-]+) (.+)$/gm)].map(match => [match[1], `${match[1]} ${match[2]}`]));
  const samples = new Map();
  const fill = value => JSON.parse(JSON.stringify(value)
    .replaceAll('{name}', 'Nook').replaceAll('{NAME}', 'NOOK')
    .replaceAll('{url}', 'nook.app').replaceAll('{tagline}', 'Ideas in motion'));
  for (const film of read('tools/kinetic/templates.json')) {
    for (const scene of film.scenes) if (!samples.has(scene.type)) {
      // Template examples can refer to the original product's uploaded images.
      // Use the same asset-free sample selection as native catalogue acceptance.
      const {image, images, ...sample} = scene;
      samples.set(scene.type, fill(sample));
    }
  }
  for (const scene of read('tools/kinetic/samples.json')) {
    if (!samples.has(scene.type)) samples.set(scene.type, fill(scene));
  }
  for (const [type, definition] of Object.entries(definitions)) {
    if (definition.sample) samples.set(type, fill(definition.sample));
  }
  const {looks: availableLooks, metalVariants: availableMetalVariants, materialComponents} = readCatalogOptions(catalog);
  return Object.entries(catalog).map(([type, metadata]) => {
    const sample = samples.get(type);
    const definition = definitions[type];
    // A scene moved into its folder has a file of its own; the others lie in their family's file.
    const familyFile = FOLDERS[metadata.family] ? `scenes/${metadata.family}/${type}.mjs` : `scenes/${metadata.family}.mjs`;
    if (!sample) throw new Error(`Catalogue component ${type} has no canonical sample`);
    if (!written[type] && !definition?.fields) throw new Error(`Catalogue component ${type} has no field schema`);
    const fields = clone(definition?.fields ?? written[type]);
    // Include the measured non-Latin limits shown by the production validator.
    for (const [fieldPath, maximum] of Object.entries(limits[type] ?? {})) {
      let spec = fields;
      for (const step of fieldPath.match(/[^.[\]]+|\[\]/g) ?? []) {
        spec = !spec ? null : step === '[]' ? spec.of : (spec.fields ?? spec)[step];
      }
      if (spec?.kind === 'string' && typeof maximum === 'number' && maximum < (spec.max ?? Infinity)) {
        spec.wide = Math.max(spec.min ?? 1, maximum);
      }
    }
    return {
      type,
      family: metadata.family,
      ...(folderOf[type] ? {folder: folderOf[type]} : {}),
      ...(definition?.section ? {section: definition.section} : {}),
      renderMode: metadata.renderMode,
      owned: Boolean(metadata.owned),
      description: definition?.guide ?? guide.get(type) ?? type,
      sample: clone(sample),
      fields,
      variants: previewVariantsFor(type, fields, definition?.previewVariants),
      examples: [...(fields.timing ? clone(timingExamples[type] ?? []) : []), ...clone(MEDIA_EXAMPLES[type] ?? [])],
      beatRange: clone(beats[type] ?? [1, 30]),
      availableLooks: [...availableLooks],
      availableMetalVariants: [...availableMetalVariants],
      source: `kit/source/lib/components/${materialComponents.includes(type) ? 'glass/components.mjs' : familyFile}`,
      ...(definition?.from ? {provenance: clone(definition.from)} : {}),
    };
  });
}
