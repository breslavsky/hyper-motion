import data from '../generated/music-sync.json';
import no from '../generated/music-sync-no.json';
import {renderMusic} from '../src/music-page.mjs';

export default {title: 'Music', parameters: {controls: {disable: true}, layout: 'fullscreen'}};
export const CutToTrack = {name: 'Cut to a track', render: () => renderMusic(data)};
export const No = {name: 'No', render: () => renderMusic(no, 'music-sync-no')};
