import {githubOrigin} from '../server/origin.mjs';
export const onRequest=({request})=>githubOrigin(request);
