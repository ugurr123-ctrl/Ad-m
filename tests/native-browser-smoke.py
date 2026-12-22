import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for mode in ['web','native']:
    ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='en-US')
    ctx.add_init_script("""
      localStorage.setItem('adimritim_app_state_v3',JSON.stringify({onboardingCompleted:true,settings:{language:'en'}}));
    """)
    if mode=='native':
      ctx.add_init_script("""
        window.webkit={messageHandlers:{bridge:{}}};
        window.motionCalls=[];
        window.motionMode='authorized';
        window.Capacitor={PluginHeaders:[{name:'StepStampMotion',methods:['status','requestSteps','readSteps'].map(name=>({name,rtype:'promise'}))}],nativePromise:async(name,method)=>{
          motionCalls.push(method);
          const d=new Date();const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
          return {status:window.motionMode,readings:window.motionMode==='authorized'?[{day,steps:1234,measuredAt:Date.now()}]:[]};
        }};
      """)
    page=ctx.new_page()
    errors=[]; page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(os.environ.get('STEPSTAMP_TEST_URL','http://127.0.0.1:4187/'))
    page.wait_for_timeout(300)
    assert page.locator('body').inner_text()
    if mode=='web':
      assert not page.get_by_text('iPhone step counter', exact=True).is_visible()
    else:
      assert len(page.evaluate('window.motionCalls'))==0
      page.get_by_role('button',name='Measure steps',exact=True).click()
      page.get_by_role('button',name='Turn off',exact=True).wait_for()
      assert page.get_by_text('1,234', exact=True).count()>0
      assert page.evaluate('window.motionCalls.includes("requestSteps")')
      page.evaluate('window.motionMode="error"')
      page.get_by_role('button',name='Refresh',exact=True).click()
      page.get_by_text('Unable to read measurements right now.',exact=False).wait_for()
      page.evaluate('window.motionMode="authorized"')
      page.get_by_role('button',name='Turn off',exact=True).click()
      assert page.evaluate('localStorage.getItem("stepstamp.native-motion.readings")') is None
      page.evaluate('window.motionMode="denied"')
      page.get_by_role('button',name='Measure steps',exact=True).click()
      page.get_by_text('Motion access is off.',exact=False).wait_for()
      assert page.evaluate('localStorage.getItem("stepstamp.native-motion.enabled")') is None
      assert not page.get_by_role('button',name='Turn off',exact=True).is_visible()
    assert not errors, errors
    print(mode,'PASS')
    ctx.close()
  browser.close()
