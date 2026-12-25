// Start launch_office.py on the supplied local port before running this test.
const {chromium}=require('../.build-tools/node_modules/playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const origin=new URL(process.argv[2]||'http://127.0.0.1:8768').origin;
  fs.mkdirSync('build/studio-check',{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  const errors=[];
  try {
    async function pageFor(stage){
      const page=await browser.newPage({viewport:{width:1280,height:1000},reducedMotion:'reduce'});
      await page.addInitScript(()=>localStorage.setItem('pawspace-graphics','low'));
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(origin+`/?stage=${stage}&test=1`);await page.waitForFunction(()=>document.querySelector('#loading').hidden&&!document.querySelector('#run').disabled);
      assert.equal(await page.locator('#test-stage').inputValue(),String(stage));return page;
    }
    // 1. Environment and existing workflow regression checks.
    const night=await pageFor(1);
    assert.equal(await night.locator('#room-objects').isDisabled(),true);
    await night.locator('#walk').click();
    const parallax=await night.locator('#room-canvas').getAttribute('data-city-parallax');
    await night.keyboard.down('a');await night.waitForTimeout(450);await night.keyboard.up('a');
    assert.notEqual(await night.locator('#room-canvas').getAttribute('data-city-parallax'),parallax,'Walking changes skyline parallax');
    await night.emulateMedia({reducedMotion:'no-preference'});
    const beforeClouds=Number(await night.locator('#room-canvas').getAttribute('data-city-time'));await night.waitForTimeout(350);
    assert(Number(await night.locator('#room-canvas').getAttribute('data-city-time'))>beforeClouds,'Clouds drift slowly');
    await night.emulateMedia({reducedMotion:'reduce'});await night.locator('#overview').click();
    await night.screenshot({path:'build/studio-check/1-night.png',fullPage:true});
    await night.locator('#run').click();await night.waitForFunction(()=>document.querySelector('#stage-label').textContent==='Run completed');
    assert.equal(await night.locator('#iterations').textContent(),'3');
    console.log('PASS step 1: night scene, skyline parallax, clouds, graphics controls and real workflow.');await night.close();
    // 2. Real keyboard input, sprint, release, collisions and touch movement.
    const walking=await pageFor(2);await walking.locator('#head-bob').uncheck();
    async function travel(fast){await walking.locator('#overview').click();await walking.locator('#walk').click();await walking.waitForTimeout(100);const before=await walking.evaluate(()=>__studioTest.snapshot().camera);if(fast)await walking.keyboard.down('Shift');await walking.keyboard.down('w');await walking.waitForTimeout(700);await walking.keyboard.up('w');if(fast)await walking.keyboard.up('Shift');return before[2]-(await walking.evaluate(()=>__studioTest.snapshot().camera))[2];}
    const ordinary=await travel(false),fast=await travel(true);assert(ordinary>.5&&fast>ordinary*1.25,'Shift increases walking speed');
    await walking.keyboard.down('w');await walking.waitForTimeout(2800);await walking.keyboard.up('w');
    const pos=await walking.evaluate(()=>__studioTest.snapshot().camera);assert(pos[2]>-1,'Furniture blocks walking');
    await walking.locator('#room-canvas').click({position:{x:400,y:300}});await walking.keyboard.press('Escape');
    assert.equal(await walking.evaluate(()=>document.pointerLockElement===null),true);
    assert.match(await walking.locator('#view-label').textContent(),/Walking/,'Escape releases the mouse without teleporting');
    await walking.locator('#footsteps').check();await walking.setViewportSize({width:390,height:844});await walking.locator('#overview').click();await walking.locator('#walk').click();
    const arrow=walking.locator('[data-move="KeyD"]'),rect=await arrow.boundingBox();const touchBefore=await walking.evaluate(()=>__studioTest.snapshot().camera[0]);await walking.mouse.move(rect.x+12,rect.y+12);await walking.mouse.down();await walking.waitForTimeout(400);await walking.mouse.up();assert((await walking.evaluate(()=>__studioTest.snapshot().camera[0]))>touchBefore,'Touch pad moves the visitor');
    assert(await walking.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await walking.screenshot({path:'build/studio-check/2-walking-mobile.png',fullPage:true});console.log('PASS step 2: keyboard walking, sprint, collision, Escape and touch pad.');await walking.close();
    // 3. Reach-gated normal interactions plus action coverage for every registered assembly.
    const manual=await pageFor(3);
    const inventory=await manual.evaluate(()=>__studioTest.snapshot().objects);assert(inventory.length>=80);assert.equal(new Set(inventory.map(i=>i.id)).size,inventory.length);
    const catPoint=await manual.evaluate(()=>__studioTest.screenPoint('agent-reviewer'));await manual.locator('#room-canvas').click({position:catPoint});assert.equal(await manual.locator('#dialog-name').textContent(),'Cleo');await manual.keyboard.press('Escape');
    fs.writeFileSync('build/studio-check/inventory.json',JSON.stringify(inventory,null,2));
    await manual.evaluate(()=>__studioTest.aimAt('visitor-chair'));await manual.waitForFunction(()=>document.querySelector('#room-canvas').dataset.selectedObject==='visitor-chair');await manual.keyboard.press('e');assert.equal(await manual.locator('#view-label').textContent(),'In the visitor chair');await manual.keyboard.press('e');assert.match(await manual.locator('#view-label').textContent(),/Walking/);
    await manual.evaluate(()=>__studioTest.aimAt('agent-reviewer'));await manual.waitForFunction(()=>document.querySelector('#room-canvas').dataset.selectedObject==='agent-reviewer');
    await manual.keyboard.press('e');assert.match(await manual.locator('#object-panel').textContent(),/Cleo.*reviewer/is);await manual.evaluate(()=>__studioTest.close());
    await manual.evaluate(()=>__studioTest.aimAt('mug-creator'));await manual.waitForFunction(()=>document.querySelector('#room-canvas').dataset.selectedObject==='mug-creator');await manual.keyboard.press('e');
    assert.equal(await manual.evaluate(()=>__studioTest.snapshot().held),'mug-creator');await manual.keyboard.press('r');await manual.keyboard.press('t');await manual.waitForTimeout(500);
    const thrown=await manual.evaluate(()=>__studioTest.snapshot().objects.find(i=>i.id==='mug-creator').position);assert(thrown[1]>0&&Math.abs(thrown[0])<5.8&&Math.abs(thrown[2])<4.8,'Thrown cup stays inside the room');
    // The explicit test-only dispatcher checks every registered object, independently of reach.
    for(const item of inventory){
      await manual.evaluate(id=>{__studioTest.use(id);if(__studioTest.snapshot().held)__studioTest.drop();__studioTest.close();},item.id);
    }
    const after=await manual.evaluate(()=>__studioTest.snapshot());assert(after.objects.every(i=>i.used>0),'Every object has a callable primary action');
    await manual.evaluate(()=>{__studioTest.use('window','open');__studioTest.use('window','open');__studioTest.use('drawer','open');__studioTest.use('blinds','open');__studioTest.use('lamp-creator','toggle');__studioTest.use('monitor-creator','power');__studioTest.use('monitor-creator','power');__studioTest.use('chair-creator','push');__studioTest.use('speaker','music');__studioTest.close();});
    await manual.evaluate(()=>__studioTest.aimAt('lamp-reviewer'));await manual.waitForFunction(()=>document.querySelector('#room-canvas').dataset.selectedObject==='lamp-reviewer');await manual.keyboard.press('f');await manual.locator('#object-panel input[type=range]').fill('35');assert.equal(await manual.evaluate(()=>__studioTest.objects.find(i=>i.id==='lamp-reviewer').level),.35);
    await manual.locator('#object-panel button').first().click();
    await manual.screenshot({path:'build/studio-check/3-interactions.png',fullPage:true});
    await manual.reload();await manual.waitForFunction(()=>document.querySelector('#loading').hidden);await manual.locator('#room-objects').click();assert.match(await manual.locator('#dialog-name').textContent(),/82 objects/);await manual.keyboard.press('Escape');
    await manual.locator('#production').click();await manual.waitForFunction(()=>document.querySelector('#result').textContent.includes('Lessons saved'));assert.equal(await manual.locator('#lessons').textContent(),'3');
    assert.deepEqual(errors,[]);console.log(`PASS step 3: reach highlight, E/F actions, ${inventory.length} object actions, carrying, throw bounds, brightness, inventory and production workflow.`);await manual.close();
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
