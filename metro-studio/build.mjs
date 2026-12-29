import fs from 'node:fs';
for(const path of ['dist/server','dist/.openai']) fs.mkdirSync(path,{recursive:true});
const assets=Object.fromEntries(fs.readdirSync('client').map(n=>['/'+n,fs.readFileSync('client/'+n,'utf8')]));
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('worker.mjs','utf8'));
