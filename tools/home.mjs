// Builds the home-server copy: one file, landor-home.sh, that installs or updates the game on a Proxmox box.
//   node tools/home.mjs [out folder] [folder of saved games to start with]
// Run `npm run build` first. The page is the same as on claude.ai, except that it keeps its saves on the server.
import { cp, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const [out = 'home-build', saves] = process.argv.slice(2), box = await mkdtemp(join(tmpdir(), 'landor-')), run = (...a) => execFileSync(a[0], a.slice(1), { encoding: 'utf8', maxBuffer: 1 << 28 });
const version = `${run('git', 'log', '-1', '--format=%cd', '--date=format:%Y-%m-%d').trim()} ${run('git', 'rev-parse', '--short', 'HEAD').trim()}`;
await cp('web', join(box, 'web'), { recursive: true });
const page = join(box, 'web/index.html'), was = await readFile(page, 'utf8');
const html = was.replace(/<link rel="artifact-thumbnail"[^>]*>\n/, '<link rel="icon" href="thumb.jpg">\n').replace(/<meta name="claude:search"[^>]*>\n/, '<meta name="landor-saves" content="saves/">\n');
if (!html.includes('landor-saves') || /artifact|claude/.test(html)) throw new Error('web/index.html has changed: its two claude.ai lines were not found as expected');
await writeFile(page, html);
for (const f of ['nginx.conf', 'inside.sh']) await cp(`tools/home/${f}`, join(box, f));
if (saves) { await mkdir(join(box, 'saves')); for (const f of await readdir(saves)) if (/^(auto|before|slot[1-6])\.json$/.test(f)) await cp(join(saves, f), join(box, 'saves', f)); }
run('tar', '-czf', join(box, 'landor.tgz'), '--owner=0', '--group=0', '-C', box, 'web', 'nginx.conf', 'inside.sh', ...(saves ? ['saves'] : []));
const game = (await readFile(join(box, 'landor.tgz'))).toString('base64').replace(/.{1,100}/g, '$&\n');
await mkdir(out, { recursive: true });
const file = join(out, 'landor-home.sh'); await writeFile(file, (await readFile('tools/home/install.sh', 'utf8')).replace('@VERSION@', () => `"${version}"`) + game, { mode: 0o755 });
await rm(box, { recursive: true }); console.log(`${file}: ${version}, ${(game.length / 1e6).toFixed(1)} MB`);
