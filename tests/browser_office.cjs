// Optional browser smoke test: npm install --prefix .build-tools playwright-core
// Start the office, then: node tests/browser_office.cjs http://127.0.0.1:8768
const {chromium} = require('../.build-tools/node_modules/playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

(async () => {
  const origin = new URL(process.argv[2] || 'http://127.0.0.1:8768').origin;
  const entry=origin+'/?stage=1';
  const screenshots = path.resolve('build/browser-check');
  fs.mkdirSync(screenshots, {recursive:true});
  const browser = await chromium.launch({
    executablePath:process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1120}, reducedMotion:'reduce'});
    await page.addInitScript(()=>localStorage.setItem('pawspace-graphics','low'));
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text());});
    const remote=[];page.on('request',r=>{if(!r.url().startsWith(origin))remote.push(r.url());});
    await page.goto(entry);
    await page.waitForFunction(()=>document.querySelector('#loading').hidden);
    await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.deepEqual(errors,[], 'Room initializes without JavaScript or WebGL errors');
    const drawCalls=Number(await page.locator('#room-canvas').getAttribute('data-draw-calls'));
    assert(drawCalls<450,`Object geometry stays batched (${drawCalls} draw calls)`);
    await page.screenshot({path:path.join(screenshots,'overview.png'),fullPage:true});
    await page.locator('#walk').click();
    assert.match(await page.locator('#view-label').textContent(),/Walking/);
    const start=await page.locator('#room-canvas').screenshot();
    await page.keyboard.down('w');await page.waitForTimeout(1100);await page.keyboard.up('w');
    const moved=await page.locator('#room-canvas').screenshot();
    assert(!start.equals(moved),'Walking changes the rendered viewpoint');
    await page.keyboard.down('w');
    await page.waitForFunction(()=>Number(document.querySelector('#room-canvas').dataset.cameraPosition.split(',')[2])<-.55,{},{timeout:60000});
    await page.waitForTimeout(1500);
    const wall=await page.locator('#room-canvas').getAttribute('data-camera-position');
    await page.waitForTimeout(750);
    const stillAtWall=await page.locator('#room-canvas').getAttribute('data-camera-position');await page.keyboard.up('w');
    assert.equal(wall,stillAtWall,'The desk collision stops further movement');
    await page.locator('#sit').click();
    assert.match(await page.locator('#view-label').textContent(),/couch/);
    await page.screenshot({path:path.join(screenshots,'couch.png')});
    await page.keyboard.press('e');assert.match(await page.locator('#view-label').textContent(),/Walking/);
    await page.locator('#board-view').click();
    await page.screenshot({path:path.join(screenshots,'planning-board.png')});
    await page.keyboard.press('Escape');assert.equal(await page.locator('#view-label').textContent(),'Dollhouse view');
    await page.locator('#run').click();
    await page.waitForFunction(()=>document.querySelector('#stage-label').textContent==='Run completed');
    assert.equal(await page.locator('.task[data-status="Done"]').count(),3);
    assert.equal(await page.locator('#iterations').textContent(),'3');
    assert((await page.locator('.event').count())>5);
    await page.locator('#board-view').click();
    const updatedBoard=await page.locator('#room-canvas').screenshot();
    await page.screenshot({path:path.join(screenshots,'planning-board-complete.png')});
    await page.locator('#replay').click();assert.equal(await page.locator('#live-badge').textContent(),'REPLAY');
    const replayBoard=await page.locator('#room-canvas').screenshot();
    assert(!updatedBoard.equals(replayBoard),'The in-room planning board changes as recorded workflow events are followed');
    await page.waitForTimeout(1200);await page.locator('#replay').click();
    assert.equal(await page.locator('#stage-label').textContent(),'Run completed');
    await page.locator('#production').click();
    await page.waitForFunction(()=>document.querySelector('#stage-label').textContent==='Run completed' && document.querySelector('#result').textContent.includes('Lessons saved'));
    assert.equal(await page.locator('#lessons').textContent(),'3');
    const downloadPromise=page.waitForEvent('download');await page.locator('#report').click();
    const download=await downloadPromise;assert.match(download.suggestedFilename(),/^pawspace-.*\.json$/);
    await page.locator('[data-agent="reviewer"]').click();assert.equal(await page.locator('#dialog-name').textContent(),'Cleo');await page.keyboard.press('Escape');
    await page.setViewportSize({width:390,height:844});
    await page.locator('#overview').click();
    await page.screenshot({path:path.join(screenshots,'mobile.png'),fullPage:true});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile layout has no horizontal overflow');
    await page.locator('#walk').click();const forward=page.locator('[data-move="KeyW"]');
    const beforeTouch=await page.locator('#room-canvas').getAttribute('data-camera-position');
    const bounds=await forward.boundingBox();await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);await page.mouse.down();await page.waitForTimeout(500);await page.mouse.up();
    assert.notEqual(await page.locator('#room-canvas').getAttribute('data-camera-position'),beforeTouch,'On-screen movement controls move the camera');
    assert.deepEqual(remote,[], 'Office loads no remote assets');
    assert.deepEqual(errors,[], 'All interactions complete without browser errors');
    await page.close();
    const fallback=await browser.newPage();
    await fallback.addInitScript(()=>{const getContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:getContext.call(this,type,...args);};});
    await fallback.goto(entry);await fallback.waitForFunction(()=>document.querySelector('#loading').classList.contains('error'));
    await fallback.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.equal(await fallback.locator('.task').count(),3,'Planning board works when WebGL is unavailable');
    await fallback.close();
    console.log('PASS: 3D render, walking, collisions, couch, board, demo, production, replay, report download, role details, mobile and WebGL fallback.');
    console.log(`Screenshots: ${screenshots}`);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
