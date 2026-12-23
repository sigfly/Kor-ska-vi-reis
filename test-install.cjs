const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {test}=require('node:test');
const read=file=>fs.readFileSync(file,'utf8');

test('Footer version matches the offline cache release',()=>{
 const release=read('index.html').match(/id="version">(v\d+)</)[1];
 assert.ok(read('sw.js').includes("const version=prefix+'"+release+"'"))
});

test('Help and its questions and answers have Norwegian translations',()=>{
 const help=read('index.html').match(/<dialog id="appHelp"[\s\S]*?<\/dialog>/)[0];
 const dictionary=read('ui.js').match(/const bokmal=(\{[\s\S]*?\r?\n\});/)[1];
 const nb=vm.runInNewContext('('+dictionary+')');
 assert.match(help,/<section id="questions">[\s\S]*?<summary>.*?<\/summary>\s*<p>/);
 for(const text of help.split(/<[^>]+>/)){
  const en=text.trim();
  if(/[a-z]/i.test(en))assert.ok(nb[en],'Missing translation for '+en)
 }
});

test('Manifest and home screen icons work in the GitHub Pages subdirectory',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest'));
 const root='https://sigfly.github.io/Kor-ska-vi-reis/';
 assert.equal(manifest.display,'standalone');
 for(const field of ['scope','start_url','id'])assert.equal(new URL(manifest[field],root).href,root);
 function checkSize(file,size){
  const data=fs.readFileSync(file);
  assert.equal(data.subarray(1,4).toString(),'PNG');
  assert.equal(data.readUInt32BE(16),size);
  assert.equal(data.readUInt32BE(20),size)
 }
 for(const size of [192,512]){
  const icon=manifest.icons.find(i=>i.sizes===size+'x'+size&&(!i.purpose||i.purpose==='any'));
  checkSize(icon.src,size)
 }
 assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
 const apple=read('index.html').match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/);
 checkSize(apple[1],180)
});

function browser(userAgent,standalone=false,protocol='https:'){
 const listeners={},elements={};
 const document={getElementById:id=>elements[id]??={hidden:true,showModal(){this.open=true},close(){this.open=false}}};
 const window={isSecureContext:true,addEventListener(type,handler){listeners[type]=handler}};
 const navigator={userAgent,standalone,onLine:true};
 vm.runInNewContext(read('install.js'),{
  window,document,navigator,location:{protocol},matchMedia:()=>({matches:false})
 });
 return {listeners,elements,button:document.getElementById('installApp')}
}
test('Native prompt is user initiated, single use, and hidden after installation',async()=>{
 const {button,listeners,elements}=browser('Android');
 let count=0,prevented=false;
 listeners.beforeinstallprompt({preventDefault(){prevented=true},prompt(){count++;return {outcome:'dismissed'}}});
 assert.ok(prevented);
 assert.equal(count,0);
 await button.onclick();
 assert.equal(count,1);
 await button.onclick();
 assert.equal(count,1);
 assert.equal(elements.androidHelp.hidden,false);
 listeners.appinstalled();
 assert.equal(button.hidden,true);
 assert.equal(elements.installHelp.open,false)
});
test('Apple instructions and installed, local file and unsupported desktop states',async()=>{
 const {button,elements}=browser('iPhone');
 assert.equal(button.hidden,false);
 await button.onclick();
 assert.equal(elements.iosHelp.hidden,false);
 assert.equal(elements.androidHelp.hidden,true);
 assert.ok(browser('iPhone',true).button.hidden);
 assert.ok(browser('Android',false,'file:').button.hidden);
 assert.ok(browser('Desktop').button.hidden)
});
test('Offline fallback only handles app files and leaves transit requests alone',async()=>{
 const handlers={},scope='https://sigfly.github.io/Kor-ska-vi-reis/';
 const self={registration:{scope},addEventListener(type,handler){handlers[type]=handler}};
 const cache={match:async key=>key};
 vm.runInNewContext(read('sw.js'),{self,URL,fetch:async()=>{throw Error('offline')},caches:{open:async()=>cache}});
 function fallback(url,method='GET'){
  let result;
  handlers.fetch({request:{url,method},respondWith(response){result=response}});
  return result
 }
 assert.equal(await fallback(scope),scope+'index.html');
 assert.equal(await fallback(scope+'app.js'),scope+'app.js');
 assert.equal(await fallback(scope+'tickets.js'),scope+'tickets.js');
 assert.equal(fallback(scope+'unrelated.html'),undefined);
 assert.equal(fallback('https://api.entur.io/geocoder/v1/autocomplete'),undefined);
 assert.equal(fallback('https://api.entur.io/journey-planner/v3/graphql','POST'),undefined)
});
