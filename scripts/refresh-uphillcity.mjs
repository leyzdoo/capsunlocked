// Turns the Uphill City game file into the version this site serves.
//   node scripts/refresh-uphillcity.mjs <path to the game's index.html>
// Rerun it with a newer copy of the game to update /uphillcity. It stops, and
// writes nothing, if the game changed in a way that these edits no longer fit.
import { readFileSync, writeFileSync } from 'node:fs';

const source = process.argv[2];
if (!source) throw new Error('Give the path to the game\'s index.html.');
let html = readFileSync(source, 'utf8');

function swap(what, pattern, replacement) {
  const found = html.match(new RegExp(pattern.source, pattern.flags + 'g'));
  if (!found) throw new Error(`Could not find: ${what}. Update this script to fit the new game file.`);
  html = html.replace(new RegExp(pattern.source, pattern.flags + 'g'), () => replacement);
}

swap('the search description', /<meta name="claude:search"[^>]*>/,
  '<meta name="description" content="Uphill City: a 3D city life game. Walk, drive, fly and sail, train at the gym, get a job and buy a house.">');
swap('the three.js link', /https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.149\.0\/build\/three\.min\.js/,
  '/uphillcity/three-0.149.0.min.js');
swap('the saved-profile line', /Playing with a profile saved on this device\./,
  'Your player is saved in this browser on this device.');
swap('the rooms message', /Rooms need the Claude sign-in on a shared copy of this game\. You can still play solo\./,
  'Playing with friends is not on Caps Unlocked yet. You can still play solo.');
swap('the sign-in check', /Checking your Claude sign-in…/, 'Loading…');
swap('the spot for the home link', /<p class="sub" id="acct">/,
  '<p class="sub"><a href="/" style="color:inherit">← Caps Unlocked</a></p>\n    <p class="sub" id="acct">');

// The page is served at /uphillcity with no trailing slash, so a relative file would load from the wrong folder.
const files = [...html.matchAll(/(?:src=|href=|fetch\(|\.load\(|import\()\s*["'`]([^"'`]+)["'`]/g)].map(m => m[1])
  .filter(u => !/^(\/|#|data:|blob:|https:\/\/fonts\.(googleapis|gstatic)\.com)/.test(u));
if (files.length) throw new Error('The game now loads files this site does not have: ' + files.join(', '));

writeFileSync(new URL('../uphillcity/index.html', import.meta.url), html);
console.log('Updated uphillcity/index.html');
