// Writes PRIVACY.md from web/privacy.js, so that the app and GitHub show the same policy: node tools/policy.js
const P = require('../web/privacy.js'), fs = require('fs'), path = require('path');
const names = { si: 'සිංහල', ta: 'தமிழ்', en: 'English' };
const one = k => { const [intro, ...parts] = P[k]; return [`## ${names[k]}`, intro, ...parts.flatMap(([h, ...ps]) => [`### ${h}`, ...ps])].join('\n\n'); };
const md = ['# ලියවිලි (Liyawili) privacy policy', `MR digital · ${P.date}`, '[සිංහල](#සිංහල) · [தமிழ்](#தமிழ்) · [English](#english)', ...Object.keys(names).map(one)].join('\n\n') + '\n';
fs.writeFileSync(path.join(__dirname, '..', 'PRIVACY.md'), md);
