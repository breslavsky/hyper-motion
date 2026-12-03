// Scenes that act out an interface, each with a file of its own.
import {factory as appRoll} from './app-roll.mjs';
import {factory as browserOpen} from './browser-open.mjs';
import {factory as chatThread} from './chat-thread.mjs';
import {factory as docOpen} from './doc-open.mjs';
import {factory as dockLaunch} from './dock-launch.mjs';
import {factory as socialPost} from './social-post.mjs';
import {factory as socialProfile} from './social-profile.mjs';
export const sceneFactories = {'app-roll': appRoll, 'browser-open': browserOpen, 'chat-thread': chatThread, 'doc-open': docOpen, 'dock-launch': dockLaunch, 'social-post': socialPost, 'social-profile': socialProfile};
export default sceneFactories;
