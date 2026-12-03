import data from '../generated/b-rolls.json';
import {renderBRolls} from '../src/b-rolls-page.mjs';

export default {title: 'B-Rolls', parameters: {controls: {disable: true}, layout: 'fullscreen'}};
export const Demo = {name: 'What they can do', render: () => renderBRolls(data)};
