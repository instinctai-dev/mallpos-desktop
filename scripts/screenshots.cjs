// Renders the running app under Electron and saves screenshots: xvfb-run npx electron scripts/screenshots.cjs
const { app, BrowserWindow } = require('electron');
const path = require('path'); const fs = require('fs'); const os = require('os');
const out = path.join(__dirname, '..', 'docs', 'screenshots');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mallpos-shot-'));
app.setPath('userData', tmp);
require('../dist-electron/electron/main.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  await sleep(4000);
  const win = BrowserWindow.getAllWindows()[0];
  const js = (c) => win.webContents.executeJavaScript(c);
  const shot = async (name) => { await sleep(900); const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); console.log('saved', name); };
  const go = async (h) => { await js(`location.hash='${h}'`); await sleep(900); };
  await shot('00-login');
  await js(`window.api.invoke('auth:login',{username:'admin',password:'admin123'}).then(()=>window.api.invoke('auth:changePassword',{oldPassword:'admin123',newPassword:'Admin#12345'}))`);
  await js(`location.reload()`); await sleep(2500);
  await js(`(()=>{const set=(el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));};
    const i=document.querySelectorAll('input');set(i[0],'admin');set(i[1],'Admin#12345');document.querySelector('form').requestSubmit();})()`);
  await sleep(2500);
  if (process.env.EMOJI_CSS) await win.webContents.insertCSS(`@import url(file://${process.env.EMOJI_CSS}); *{font-family:inherit} body,button,input,select{font-family:system-ui,'Noto Color Emoji',sans-serif !important}`);
  await sleep(1500);
  const fill = `(()=>{const t=[...document.querySelectorAll('button.prod:not([disabled])')];[0,2,4,5].forEach(i=>t[i]&&t[i].click());})()`;
  await js(fill); await sleep(600);
  await shot('01-home');
  for (const [h, n] of [['/pos', '02-pos'], ['/sales', '03-sales'], ['/products', '04-products'], ['/inventory', '05-inventory'], ['/customers', '06-customers'], ['/reports', '07-reports'], ['/settings', '08-settings']]) { await go(h); await sleep(700); await shot(n); }
  await go('/pos'); await sleep(500);
  await shot('09-pos-cart');
  app.quit(); setTimeout(() => process.exit(0), 500);
});
