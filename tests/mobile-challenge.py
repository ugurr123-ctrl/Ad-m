"""Synthetic HealthKit values; challenges must reflect measured steps rather than stale state."""
import os
from playwright.sync_api import sync_playwright,expect
URL=os.environ.get('STEPSTAMP_TEST_URL','http://127.0.0.1:31934')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('ADIM_CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--single-process','--no-zygote','--disable-gpu'])
 page=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""localStorage.setItem('adimritim_app_state_v3',JSON.stringify({onboardingCompleted:true,settings:{language:'tr'}}));
 window.webkit={messageHandlers:{bridge:{}}};window.Capacitor={PluginHeaders:[{name:'StepStampHealth',methods:['requestHealth','readHealth'].map(name=>({name,rtype:'promise'}))}],nativePromise:async()=>{const d=new Date();const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');return {status:'ready',days:[{day,steps:6000}],workouts:[]}}};""")
 page.goto(URL)
 page.get_by_role('button',name='Keşfet',exact=True).click()
 expect(page.get_by_text('Veri yok',exact=False).first).to_be_visible()
 page.get_by_role('button',name='Ana Sayfa',exact=True).click()
 page.get_by_role('button',name='Apple Sağlık’a bağlan',exact=True).click()
 page.get_by_text('6.000',exact=True).first.wait_for()
 page.get_by_role('button',name='Keşfet',exact=True).click()
 expect(page.get_by_text('6.000 / 5.000 adım (100%)',exact=False)).to_be_visible()
 expect(page.get_by_text('6.000 / 310.000 adım',exact=False)).to_be_visible()
 assert page.evaluate("Object.values(localStorage).every(v=>!v.includes('6000'))")
 page.get_by_role('button',name='Ayarlar',exact=True).first.click()
 page.get_by_text('StepStamp Premium',exact=True).first.click()
 expect(page.get_by_text('Abonelik yalnızca desteklenen iPhone uygulamasında satın alınabilir.',exact=False)).to_be_visible()
 assert not errors,errors
 b.close()
print('Measured daily/monthly challenge, no persisted health data or false premium purchase verified.')
