"""Browser UI + mocked native bridge; no physical camera, Photos or Instagram claim."""
import os, json, base64, io
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect
URL=os.environ.get('STEPSTAMP_TEST_URL','http://127.0.0.1:31883')
photo=Image.new('RGB',(540,960),'#b8d2da')
draw=ImageDraw.Draw(photo)
draw.polygon([(0,510),(200,280),(320,455),(540,210),(540,960),(0,960)],fill='#536b65')
draw.polygon([(160,960),(264,440),(305,440),(405,960)],fill='#697b85')
draw.line([(285,960),(285,500)],fill='#edf2ef',width=4)
data=io.BytesIO();photo.save(data,format='JPEG')
b64=base64.b64encode(data.getvalue()).decode()
workout={'id':'synthetic-local','type':'Koşu','dateDay':24,'dateISO':'2026-12-24','durationSec':1512,'durationMin':25,'distanceM':5120,'distanceSource':'gps','calories':0,'steps':0,'timeLabel':'02:00'}
with sync_playwright() as p:
  for w,h in [(320,568),(390,844)]:
    browser=p.chromium.launch(executable_path=os.environ.get('ADIM_CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--single-process','--no-zygote','--disable-gpu'])
    page=browser.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
    errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
    page.add_init_script(f"""localStorage.setItem('adimritim_app_state_v3',JSON.stringify({{onboardingCompleted:true,settings:{{language:'tr'}},workouts:[{json.dumps(workout)}]}}));
      window.webkit={{messageHandlers:{{bridge:{{}}}}}}; window.storyCalls=[];
      window.Capacitor={{PluginHeaders:[{{name:'StepStampStory',methods:['capture','savePhoto','sharePhoto'].map(name=>({{name,rtype:'promise'}}))}}],
      nativePromise:async(name,method,options)=>{{storyCalls.push([method, options?.base64?.length??0]);if(method==='capture')return {{cancelled:false,base64:'{b64}'}};return {{saved:true,completed:true}};}} }};
    """)
    page.goto(URL); page.get_by_role('button',name='Koşu hikâyesi',exact=False).first.click()
    dialog=page.get_by_role('dialog',name='Koşu hikâyesi')
    expect(dialog).to_be_visible()
    expect(dialog.get_by_role('combobox')).to_have_value('synthetic-local')
    dialog.get_by_role('button',name='Fotoğraf çek').click()
    expect(dialog.get_by_role('button',name='Fotoğrafı kaldır')).to_be_visible()
    expect(dialog.get_by_role('button',name='Galeriye kaydet')).to_be_enabled()
    assert page.evaluate("storyCalls[0][0]")== 'capture'
    dialog.get_by_role('button',name='Galeriye kaydet').click()
    expect(dialog.get_by_text('Fotoğraf galerine kaydedildi.',exact=False)).to_be_visible()
    dialog.get_by_role('button',name='Paylaş',exact=True).click()
    page.wait_for_function("storyCalls.some(x=>x[0]==='sharePhoto'&&x[1]>100)")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    assert page.evaluate("document.querySelector('canvas').width===1080&&document.querySelector('canvas').height===1920")
    if w==390:
      dialog.locator('canvas').scroll_into_view_if_needed();page.screenshot(path='/tmp/stepstamp-story-preview.png')
    assert not errors,errors
    browser.close()
print('Synthetic workouts, camera mock, native photo save/share mock, 9:16 canvas and 320/390px layouts verified.')
