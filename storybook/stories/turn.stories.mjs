import {turnExamples} from '../src/turn-examples.mjs';
import {renderTurn} from '../src/turn-page.mjs';

const story = id => { const example = turnExamples.find(item => item.id === id); return {name: example.name, render: () => renderTurn(example)}; };
// In the 3D section, beside the wall of pictures and the devices.
export default {title: '3D/page-turn', parameters: {controls: {disable: true}, layout: 'fullscreen'}};
export const Soft = story('soft');
export const Square = story('square');
export const Wide = story('wide');
export const Linen = story('linen');
export const Laid = story('laid');
export const Card = story('card');
export const Right = story('right');
export const Top = story('top');
