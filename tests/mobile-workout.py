import io,os
from datetime import datetime,timezone
from PIL import Image
from playwright.sync_api import sync_playwright,expect
mock = """
if (!localStorage.getItem('adimritim_app_state_v3')) localStorage.setItem('adimritim_app_state_v3', JSON.stringify({ onboardingCompleted:true, settings:{ language:'tr' } }));
window.geo = {cb:null, err:null, clears:0};
Object.defineProperty(navigator,'geolocation',{value:{
  watchPosition(cb,err){ window.geo.cb=cb;window.geo.err=err;return 10; },
  clearWatch(){window.geo.clears++;}
}});
"""
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ['ADIM_CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage'])
 for size in (320,390):
  p=b.new_page(viewport={'width':size,'height':844},accept_downloads=True)
  es=[];p.on('pageerror',lambda e:es.append(str(e)))
  p.clock.install(time=datetime(2026,12,20,9,tzinfo=timezone.utc))
  p.add_init_script(mock)
  p.goto(os.environ['ADIM_URL'])
  p.get_by_role('button',name='GPS antrenmanı',exact=True).click()
  p.get_by_role('button',name='Koşu',exact=True).click()
  assert p.evaluate('geo.cb===null')
  p.get_by_role('button',name='Başlat',exact=True).click()
  p.wait_for_function('geo.cb!==null')
  for lat in (40.0,40.00011,40.00022):
   p.clock.fast_forward(5000)
   p.evaluate('(latitude)=>geo.cb({coords:{latitude,longitude:29,accuracy:6},timestamp:Date.now()})',lat)
  expect(p.get_by_role('img',name='GPS noktalarından çizilen rota')).to_be_visible()
  p.get_by_role('button',name='Bitir & Kaydet',exact=False).click()
  saved=p.evaluate("JSON.parse(localStorage.getItem('adimritim_app_state_v3')).workouts[0]")
  assert 22<=saved['distanceM']<=26 and saved['steps']==0 and saved['durationSec']>=15 and len(saved['route'])==3, saved
  p.get_by_role('button',name='Koşu fotoğrafı oluştur',exact=True).click()
  img=Image.new('RGB',(160,240),'#348e90'); stream=io.BytesIO(); img.save(stream,'PNG')
  p.locator('input[aria-label="Galeriden fotoğraf"]').set_input_files({'name':'test.png','mimeType':'image/png','buffer':stream.getvalue()})
  btn=p.get_by_role('button',name='PNG kaydet',exact=True)
  expect(btn).to_be_enabled()
  with p.expect_download() as d: btn.click()
  with Image.open(d.value.path()) as out:
   assert out.size==(1080,1920) and not out.getexif()
  assert p.evaluate('document.documentElement.scrollWidth===innerWidth'), p.evaluate("[...document.body.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,20).map(e=>[e.tagName,e.getAttribute('class'),e.getBoundingClientRect().right])")
  assert not es,es
  p.close()
 b.close()
print('320/390 px: GPS workout, route, real distance, photo and 1080×1920 export passed.')

with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ['ADIM_CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':390,'height':844},accept_downloads=True)
 p.set_default_timeout(5000)
 es=[]; p.on('pageerror',lambda e:es.append(str(e)))
 p.clock.install(time=datetime(2026,12,20,9,tzinfo=timezone.utc))
 p.add_init_script(mock)
 p.goto(os.environ['ADIM_URL'])
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 btn('GPS antrenmanı').click()
 btn('Koşu').click()
 btn('Başlat').click()
 p.wait_for_function('geo.cb!==null')
 p.evaluate('geo.err({code:1})')
 p.get_by_text('GPS yok; uydurma mesafe eklenmez').wait_for()
 p.clock.fast_forward(5500)
 btn('Kapat').click()
 p.clock.fast_forward(20000)
 btn('GPS antrenmanı').click()
 expect(p.get_by_text('Antrenman duraklatıldı')).to_be_visible()
 expect(btn('Manuel Kayıt')).to_be_disabled()
 expect(btn('Bisiklet')).to_be_disabled()
 btn('Bitir & Kaydet').click()
 saved=p.evaluate("JSON.parse(localStorage.getItem('adimritim_app_state_v3')).workouts[0]")
 assert 5<=saved['durationSec']<10 and saved['distanceSource']=='none' and saved['distanceM']==0,saved
 expect(p.get_by_text('Mesafe kaydedilmedi',exact=False)).to_be_visible()
 btn('Koşu fotoğrafı oluştur').click()
 assert p.evaluate("""() => {
   const m = document.querySelector('canvas[aria-label*=önizlemesi]');
   return Boolean(m);
 }""")
 p.get_by_role('region',name='Antrenman hikâyesi').get_by_role('button',name='Kapat').click()
 btn('Manuel Kayıt').click()
 p.get_by_label('Mesafe (isteğe bağlı)',exact=False).fill('3.4')
 p.get_by_label('Kilo (kg, isteğe bağlı)').fill('70')
 btn('Antrenmanı Kaydet').click()
 expect(p.get_by_role('region',name='Antrenman özeti')).to_contain_text('3,4 km')
 expect(p.get_by_role('region',name='Antrenman özeti')).to_contain_text('kcal')
 expect(btn('Koşu fotoğrafı oluştur')).to_be_visible()
 p.reload()
 btn('GPS antrenmanı').click()
 p.get_by_role('button',name='Antrenmanı aç').first.click()
 expect(p.get_by_role('region',name='Antrenman özeti')).to_contain_text('3,4 km')
 assert not es,es
 b.close()
print('GPS denial, close/pause, manual workout, calorie estimate and reload passed.')
