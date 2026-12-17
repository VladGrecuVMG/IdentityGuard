import { readFileSync, writeFileSync } from 'node:fs';
const read = (name) => readFileSync('dist/' + name, 'utf8');
const source =
  read('policy.mjs').replaceAll('export ', '') +
  '\n' +
  read('app.mjs').replace(/^import[^;]*?from ['"]\.\/policy\.mjs['"];?/, '');
writeFileSync(
  'IdentityGuard.html',
  read('index.html')
    .replace(
      /<link rel="stylesheet" href="style.css"\s*\/?>/,
      () => '<style>' + read('style.css') + '</style>',
    )
    .replace(
      '<script type="module" src="app.mjs"></script>',
      () => '<script type="module">' + source + '</script>',
    ),
);
