// Whose film the film of music-sync looked at: said under it wherever it is shown.
export const INSPIRED_BY = {name: 'Apple', url: 'https://www.youtube.com/watch?v=ISYIEmQxs2M'};

// What the page of a film of music-sync says of it: its own words, its credit and what the skill printed for it.
export const FILMS = {
  'music-sync': {title: 'Cut to a track', says: 'It has a look and colours of its own.', credit: INSPIRED_BY,
    commands: 'python3 music.py map assets/nobody.mp3\npython3 music.py lay assets/nobody.mp3 --places 12 --js cut.js\npython3 music.py check out.mp4 assets/nobody.mp3\n\n9 of 11 places are answered by the picture (82%; the same film on places slid at random: 31%)\ngood: the film stands on its track'},
  'music-sync-no': {title: 'No', says: 'Saying no to everything but one thing, which the track\'s main theme opens on.',
    note: 'A film of a fan of Apple. It is not Apple\'s and Apple has nothing to do with it; "One more thing", the marks and the clips are Apple\'s.',
    commands: 'python3 music.py map assets/clean-hit.mp3\npython3 music.py lay assets/clean-hit.mp3 --from 5.6 --length 28 --places 16 --js cut.js\npython3 music.py check out.mp4 assets/clean-hit.mp3\n\n12 of 15 places are answered by the picture (80%; the same film on places slid at random: 22%)\ngood: the film stands on its track'},
};
