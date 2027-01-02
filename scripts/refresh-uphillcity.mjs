// Turns the Uphill City game file into the version this site serves.
//   node scripts/refresh-uphillcity.mjs <path to the game's index.html>
// The earth/ folder must sit next to that file.
// Rerun it with a newer copy of the game to update /uphillcity. It stops, and
// writes nothing, if the game changed in a way that these edits no longer fit.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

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
  'Rooms could not load. Reload the page to try again, or play solo.');
swap('the sign-in check', /Checking your Claude sign-in…/, 'Loading…');
swap('the spot for the home link', /<p class="sub" id="acct">/,
  '<p class="sub"><a href="/" style="color:inherit">← Caps Unlocked</a></p>\n    <p class="sub" id="acct">');

// rooms.js gives the game its room list and its rooms, so it has to run before the game does.
swap('the head', /<\/head>/, '<script src="/uphillcity/rooms.js"></script>\n</head>');
for (const need of ["use?.('db')", "use?.('room')", "roomCap.join('up-'", "db.collection('rooms')", "db.doc('rooms/'+myId)"]) if (!html.includes(need)) throw new Error(`rooms.js needs ${need}, which is gone.`);

// The page is served at /uphillcity with no trailing slash, so a relative file would load from the wrong folder.
swap('the Earth maps', /(?<=['"(])earth\/(?=[\w-]+\.(?:jpg|png))/, '/uphillcity/earth/');
const files = [...html.matchAll(/['"`(]([\w.-][\w./-]*\.(?:jpe?g|png|webp|svg|gif|glb|gltf|bin|json|m?js|css|mp3|wav|ogg|woff2?))['"`)]/gi)].map(m => m[1]);
if (files.length) throw new Error('The game now loads files this site does not have: ' + files.join(', '));
const earth = new Set([...html.matchAll(/\/uphillcity\/(earth\/[\w.-]+)/g)].map(m => m[1]));
const folder = dirname(source);
for (const f of earth) if (!existsSync(join(folder, f))) throw new Error('Missing next to the game file: ' + f);
for (const f of earth) cpSync(join(folder, f), new URL('../uphillcity/' + f, import.meta.url));

// The page checks version.txt while it is open, and signs players out when a newer game is published.
for (const id of ['loginMsg', 'hud', 'bOut']) if (!html.includes(`id="${id}"`)) throw new Error(`update-check.js needs #${id}, which is gone.`);
const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
swap('the title', /<\/title>/, `</title>\n<meta name="game-version" content="${version}">`);
swap('the end of the page', /<\/body>/, '<script src="/uphillcity/update-check.js"></script>\n</body>');
writeFileSync(new URL('../uphillcity/version.txt', import.meta.url), version + '\n');

writeFileSync(new URL('../uphillcity/index.html', import.meta.url), html);
console.log('Updated uphillcity/index.html');
