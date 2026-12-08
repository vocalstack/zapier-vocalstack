import { readFileSync } from 'node:fs';

const want = JSON.parse(readFileSync('package.json', 'utf8')).version;
const pushed = JSON.parse(readFileSync(process.argv[2], 'utf8')).map((v) => v.Version);
const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => {
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};

if (pushed.includes(want)) {
  console.log(`${want} is already on Zapier`);
  process.exit(0);
}
const latest = pushed.sort(cmp).at(-1);
const [wM, wm, wp] = parse(want);
if (latest) {
  const [lM, lm, lp] = parse(latest);
  if (wM !== lM || wm !== lm || wp <= lp) {
    console.error(`${want} is not a patch step after ${latest}: only patch versions are released here; a new minor or major needs the owner's consent and is pushed by hand.`);
    process.exit(1);
  }
} else if (!(wM === 1 && wm === 0)) {
  console.error(`Zapier needs a 1.0.x version first, not ${want}.`);
  process.exit(1);
}
console.log(`release ${want}`);
