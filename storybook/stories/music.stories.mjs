import data from '../generated/music-sync.json';
import {renderMusic} from '../src/music-page.mjs';

export default {title: 'Music', parameters: {controls: {disable: true}, layout: 'fullscreen'}};
export const CutToTrack = {name: 'Cut to a track', render: () => renderMusic(data)};
