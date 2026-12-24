"""Synthetic iOS bridge and browser test; never implies native authorization works."""
import os
from playwright.sync_api import sync_playwright, expect
URL=os.environ.get('STEPSTAMP_TEST_URL','http://127.0.0.1:31881')
with sync_playwright() as p:
    for width,height in [(320,568),(390,844),(430,932)]:
        browser=p.chromium.launch(executable_path=os.environ.get('ADIM_CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--disable-gpu'])
        ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True)
        page=ctx.new_page()
        errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
        page.add_init_script("""localStorage.setItem('adimritim_app_state_v3',JSON.stringify({onboardingCompleted:true,settings:{language:'tr'}}));
        window.webkit={messageHandlers:{bridge:{}}};window.calls=[];window.noData=false;
        window.Capacitor={PluginHeaders:[{name:'StepStampHealth',methods:['requestHealth','readHealth'].map(name=>({name,rtype:'promise'}))}],
        nativePromise:async(name,method)=>{calls.push(method);let d=new Date();let day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
        return {status:'ready',days:window.noData?[]:[{day,steps:4321,activeCalories:0,avgBpm:93,sleepHours:7.25}],workouts:[],latestWeightKg:window.noData?null:76.3};}};""")
        page.goto(URL)
        expect(page.get_by_text('Veri yok',exact=True).first).to_be_visible()
        assert page.evaluate('calls.length')==0
        page.get_by_role('button',name='Apple Sağlık’a bağlan',exact=True).click()
        expect(page.get_by_text('4.321',exact=True).first).to_be_visible()
        assert page.evaluate('calls.filter(x=>x==="requestHealth").length')==1
        assert page.evaluate("Object.values(localStorage).every(v=>!v.includes('4321')&&!v.includes('76.3')&&!v.includes('7.25'))")
        expect(page.get_by_text('93 bpm',exact=True)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        page.evaluate('window.noData=true')
        page.get_by_role('button',name='Sağlığı yenile',exact=True).click()
        expect(page.get_by_text('4.321',exact=True)).to_have_count(0)
        expect(page.get_by_text('Veri yok',exact=True).first).to_be_visible()
        assert not errors,errors
        browser.close()
print('Health home: three mobile sizes, no auto authorization, actual values, revoked/empty replacement, no storage copy, no error/overflow.')
