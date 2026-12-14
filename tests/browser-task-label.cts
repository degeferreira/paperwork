const {chromium}=require('playwright-core');
const fs=require('fs'), assert=require('assert/strict'), path=require('path');
// node tests/browser-task-label.cts /path/to/silverbullet-2.11.1 /path/to/compiled-editor.css
// Compile upstream client/styles/editor.scss with Sass first.
const upstream=process.argv[2], editorCss=process.argv[3];
assert(upstream && editorCss, 'Pass upstream checkout and its compiled editor CSS');
const entry=fs.readFileSync(path.join(__dirname,'fixtures/task-label-editor.ts.txt'),'utf8').replaceAll("'./client/", "'"+path.resolve(upstream)+"/client/");
const bundle=require(path.resolve(upstream,'node_modules/esbuild')).buildSync({stdin:{contents:entry,loader:'ts',resolveDir:path.resolve(upstream)},bundle:true,format:'iife',write:false}).outputFiles[0].text;
(async()=>{const source=fs.readFileSync(path.join(__dirname,'../Library/Daily and Zotero.md'),'utf8');const style=source.match(/style = "(display:inline-block[^"\n]+)"/)[1],css=source.match(/```space-style\n([\s\S]*?)\n```/)[1];
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,timeout:25000,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{for(const dark of [true,false]){const page=await browser.newPage({viewport:{width:1450,height:250}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.setContent(`<style>${fs.readFileSync(editorCss,'utf8')}body{background:${dark?'#15171e':'white'};color:${dark?'#e1e2e8':'#24262d'};--subtle-color:${dark?'#a6adbf':'#596375'};--editor-width:100%;--editor-widget-background-color:#4b5263;--editor-monospace-font:monospace}#sb-main .cm-editor{font-size:36px;font-family:Georgia}${css}</style><div id="sb-main"></div>`);
await page.evaluate(s=>window.badgeStyle=s,style);await page.addScriptTag({content:bundle});await page.locator('.pw-task-sync-label').waitFor();await page.waitForTimeout(300);
const m=await page.evaluate(()=>{const label=document.querySelector('.pw-task-sync-label');const range=document.createRange();range.selectNodeContents(label);const text=range.getBoundingClientRect();const box=label.getBoundingClientRect();const frame=label.parentElement;const line=label.closest('.cm-line');return {indent:getComputedStyle(label).textIndent,lineIndent:getComputedStyle(line).textIndent,textLeft:text.left,boxLeft:box.left,textRight:text.right,boxRight:box.right,frameBorder:getComputedStyle(frame).borderWidth,frameMargin:getComputedStyle(frame).marginInlineStart,html:line.outerHTML};});
await page.screenshot({path:`/tmp/real-task-badge-${dark?'dark':'light'}.png`});console.log(JSON.stringify({dark,errors,indent:m.indent,lineIndent:m.lineIndent,frameBorder:m.frameBorder,frameMargin:m.frameMargin}));assert.deepEqual(errors,[]);assert(parseFloat(m.lineIndent)<0, 'Exercise real hanging indentation');assert.equal(m.indent,'0px');assert(m.textLeft>=m.boxLeft,'Text must stay inside its badge');assert(m.textRight<=m.boxRight+1);assert.equal(m.frameBorder,'0px');assert(parseFloat(m.frameMargin)>20);await page.close();}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
