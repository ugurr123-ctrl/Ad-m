"""Uses synthetic native StoreKit responses, never a real App Store purchase."""
import json, os
from playwright.sync_api import sync_playwright, expect
url=os.environ.get("STEPSTAMP_TEST_URL","http://127.0.0.1:31881")
with sync_playwright() as p:
 def page(active=False,eligible=True,w=320,h=568):
  b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--single-process','--no-zygote','--disable-gpu'])
  context=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
  page=context.new_page()
  page.add_init_script(f"""
   if(!localStorage.getItem('adimritim_app_state_v3')) localStorage.setItem('adimritim_app_state_v3',JSON.stringify({{onboardingCompleted:false,onboardingStep:5,settings:{{language:'tr'}}}}));
   window.webkit={{messageHandlers:{{bridge:{{}}}}}};
   window.storeCalls=[];
   window.verified={json.dumps(active)};
   window.trialEligible={json.dumps(eligible)};
   window.Capacitor={{
     PluginHeaders:[{{name:'StepStampStore',methods:[...['snapshot','purchase','restore','removeListener'].map(name=>({{name,rtype:'promise'}})),{{name:'addListener',rtype:'callback'}}]}}],
     nativeCallback:()=>"mock-listener",
     nativePromise:async(name,method,options)=>{{
       if(name!=='StepStampStore') throw Error('Unexpected plugin');
       if(method==='snapshot') return {{status:'ready',entitled:window.verified,products:[{{id:'com.ugurbilgin.stepstamp.pro.monthly',period:'month',displayName:'Monthly',displayPrice:'$2.99',...(window.trialEligible?{{trialDays:7}}:{{}})}},{{id:'com.ugurbilgin.stepstamp.pro.yearly',period:'year',displayName:'Yearly',displayPrice:'$19.99'}}]}};
       if(method==='removeListener') return {{}};
       window.storeCalls.push([method,options]);
       if(method==='purchase') return {{outcome:'cancelled'}};
       if(method==='restore') {{window.verified=true;return {{outcome:'success'}}}};
     }}
   }};
  """)
  page.goto(url)
  expect(page.locator('.ob-progress')).to_have_text('5/6')
  page.locator('.ob-footer button').click()
  return page,b
 a,ctx=page()
 expect(a.get_by_role('heading',name='7 gün ücretsiz Premium')).to_be_visible()
 expect(a.get_by_text('$19.99',exact=True)).to_be_visible()
 assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Paywall horizontally scrolls'
 assert a.evaluate('storeCalls.length')==0
 a.get_by_role('button',name='7 gün ücretsiz dene',exact=False).click()
 expect(a.get_by_text('Satın alma iptal edildi.',exact=True)).to_be_visible()
 assert a.evaluate('storeCalls[0][1].expectTrial')==True
 expect(a.get_by_role('button',name='Ücretsiz devam et')).to_be_enabled()
 a.get_by_role('button',name='Ücretsiz devam et').click()
 expect(a.locator('.step-app-shell')).to_be_visible()
 a.reload()
 expect(a.locator('.step-app-shell')).to_be_visible()
 ctx.close()
 a,ctx=page(active=True)
 expect(a.locator('.step-app-shell')).to_be_visible()
 assert a.get_by_role('heading',name='7 gün ücretsiz Premium').count()==0
 assert a.evaluate('storeCalls.length')==0
 ctx.close()
 a,ctx=page(eligible=False,w=844,h=390)
 expect(a.get_by_role('heading',name='Kendi ritminde daha ileri')).to_be_visible()
 assert a.get_by_text('7 gün ücretsiz',exact=False).count()==0
 assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Landscape paywall horizontally scrolls'
 a.get_by_role('button',name='Satın alımları geri yükle').click()
 expect(a.locator('.step-app-shell')).to_be_visible()
 assert a.evaluate('storeCalls[0][0]')=='restore'
 ctx.close()
 print('PASS: 320×568 trial/cancellation/free continuation/reload; verified subscriber bypass; 844×390 ineligible/restore.')
