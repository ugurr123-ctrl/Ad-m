"""Synthetic native bridge only, checks read-only detail UI, not an iPhone authorization test."""
from playwright.sync_api import sync_playwright, expect
import os
URL=os.environ.get('STEPSTAMP_TEST_URL','http://127.0.0.1:3917')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('ADIM_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--disable-gpu'])
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.add_init_script("""localStorage.setItem('adimritim_app_state_v3', JSON.stringify({onboardingCompleted:true,settings:{language:'tr'}}));
    window.webkit={messageHandlers:{bridge:{}}};window.requests=0;
    window.Capacitor={PluginHeaders:[{name:'StepStampHealth',methods:['requestHealth','readHealth'].map(name=>({name,rtype:'promise'}))}],
    nativePromise:async(name,method)=>{if(name!=='StepStampHealth')throw Error('unexpected');if(method==='requestHealth')window.requests++;let d=new Date();let day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');return {status:'ready',days:[{day,steps:100,avgBpm:81,activeCalories:123,dietaryCalories:null,sleepHours:6.5,restingBpm:null}],workouts:[{id:'synthetic-1',type:'running',start:d.toISOString(),end:d.toISOString(),durationSec:1200,distanceM:2100,calories:null}],latestWeightKg:75.2,latestWeightAt:d.toISOString(),heightCm:null};}};""")
    page.goto(URL)
    def open_item(menu_item):
        page.get_by_role('button',name='Hızlı ekle',exact=False).click()
        page.get_by_role('button',name=menu_item,exact=True).click()
    # labels as localized existing controls
    open_item('Uyku')
    expect(page.get_by_role('dialog').get_by_text('Veri yok',exact=True).first).to_be_visible()
    assert page.evaluate('window.requests')==0
    page.get_by_role('dialog').get_by_role('button',name='Bağlan',exact=True).click()
    expect(page.get_by_role('dialog').get_by_text('6,5 saat',exact=True)).to_be_visible()
    assert page.evaluate('window.requests')==1
    page.get_by_role('dialog').get_by_role('button',name='Kapat',exact=True).click()
    open_item('Kalp ritmi')
    expect(page.get_by_role('dialog').get_by_text('81 bpm',exact=True)).to_be_visible()
    expect(page.get_by_role('dialog').get_by_text('Veri yok',exact=True).first).to_be_visible()
    page.get_by_role('dialog').get_by_role('button',name='Kapat',exact=True).click()
    open_item('Kilo')
    expect(page.get_by_role('dialog').get_by_text('75,2 kg',exact=True)).to_be_visible()
    expect(page.get_by_role('dialog').get_by_text('Veri yok',exact=True)).to_be_visible()
    page.get_by_role('dialog').get_by_role('button',name='Kapat',exact=True).click()
    open_item('Antrenman')
    expect(page.get_by_role('dialog').get_by_text('Koşu',exact=True).first).to_be_visible()
    expect(page.get_by_role('dialog').get_by_text('20,0 dk · 2,10 km · Veri yok',exact=False)).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    browser.close()
print('Detail dialogs: no automatic permission, real sample, missing values, and native workout summary verified.')
