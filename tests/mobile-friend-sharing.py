"""Two mobile contexts, explicit step/location grants and synthetic device GPS."""
import os
from playwright.sync_api import sync_playwright, expect

url = os.environ['STEPSTAMP_TEST_URL']
init = """localStorage.setItem('adimritim_app_state_v3',
  localStorage.getItem('adimritim_app_state_v3') ||
  JSON.stringify({onboardingCompleted:true,settings:{language:'tr'}}));"""
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ['ADIM_CHROMIUM'],
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
    def client(width, onboarded=True):
        context = browser.new_context(viewport={'width': width, 'height': 780}, is_mobile=True,
                                      device_scale_factor=2, has_touch=True)
        if onboarded:
            context.add_init_script(init)
        page = context.new_page()
        page.set_default_timeout(6500)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        return page, errors

    a, ea = client(320)
    b, eb = client(390, onboarded=False)
    a.add_init_script("""
      const d=new Date();
      const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
      localStorage.setItem('walkapp.weekly-route.v1',JSON.stringify({target:4,steps:{[day]:1234}}));
      window.locationReads=0; window.denyGps=false;
      Object.defineProperty(navigator,'geolocation',{value:{
        getCurrentPosition:(ok,bad)=>{
          ++window.locationReads;
          if (window.denyGps) bad({code:1,message:'denied'});
          else ok({coords:{latitude:40.783491,longitude:29.301849,accuracy:38},timestamp:Date.now()});
        }
      }});
    """)
    a.goto(url)
    a.get_by_role('button', name='Arkadaşlar', exact=True).first.click()
    a.get_by_label('Görünen ad', exact=True).fill('Deneme Ada')
    a.get_by_label('Kullanıcı adı', exact=True).fill('deneme_ada')
    a.get_by_label('Parola', exact=True).fill('synthetic-passphrase-123!')
    a.get_by_role('button', name='Profili oluştur', exact=True).click()
    a.get_by_role('button', name='Davet linki oluştur', exact=True).click()
    link = a.get_by_role('textbox', name='Davet linki', exact=True)
    expect(link).to_be_visible()
    href = link.input_value()
    assert '#friend-invite=' in href and '?' not in href
    expect(a.get_by_text('Henüz arkadaş eklenmedi.', exact=True)).to_be_visible()
    b.goto(href)
    expect(b.get_by_text('Deneme Ada', exact=True)).to_be_visible()
    expect(b.get_by_role('button', name='Profil oluştur ve daveti kabul et')).to_be_visible()
    expect(a.get_by_text('Henüz arkadaş eklenmedi.', exact=True)).to_be_visible()
    b.get_by_label('Görünen ad', exact=True).fill('Deneme Efe')
    b.get_by_label('Kullanıcı adı', exact=True).fill('deneme_efe')
    b.get_by_label('Parola', exact=True).fill('synthetic-passphrase-123!')
    b.get_by_role('button', name='Profil oluştur ve daveti kabul et').click()
    expect(b.get_by_text('Arkadaşlık kuruldu:', exact=False)).to_be_visible()
    b.get_by_role('button', name='Davet ekranını kapat', exact=True).click()
    b.evaluate("""() => {
      const key='adimritim_app_state_v3';
      const state=JSON.parse(localStorage.getItem(key)||'{}');
      localStorage.setItem(key,JSON.stringify({...state,onboardingCompleted:true,settings:{...state.settings,language:'tr'}}));
    }""")
    b.reload()
    b.get_by_role('button', name='Arkadaşlar', exact=True).first.click()
    map_requests=[]
    b.on('request',lambda req: map_requests.append(req.url) if 'openstreetmap.org' in req.url else None)
    a.get_by_role('button', name='Listeyi yenile').click()
    expect(a.get_by_text('Deneme Efe', exact=True)).to_be_visible()
    shares=[]
    a.on('request',lambda req: shares.append(req.post_data_json) if req.method == 'PUT' and '/api/friends/' in req.url else None)
    remote = lambda: b.evaluate("fetch('/api/friends').then(r=>r.json()).then(r=>r.friends[0])")
    assert not remote().get('sharedSteps') and not remote().get('sharedLocation')
    a.get_by_role('button', name='Adım paylaş', exact=True).click()
    assert not shares, 'opening a confirmation must not upload anything'
    a.get_by_role('button', name='Adımları onayla ve paylaş', exact=True).click()
    expect(a.get_by_role('button', name='Adım paylaşımını durdur', exact=True)).to_be_visible()
    assert remote()['sharedSteps']['steps']==1234 and not remote().get('sharedLocation')
    assert len(shares)==1 and set(shares[0])=={'steps','day'}, shares

    a.get_by_role('button', name='Yaklaşık konum paylaş', exact=True).click()
    assert a.evaluate('window.locationReads')==0 and len(shares)==1
    a.evaluate('window.denyGps=true')
    a.get_by_role('button', name='Konumu onayla ve paylaş', exact=True).click()
    a.wait_for_function('window.locationReads===1')
    assert remote()['sharedSteps']['steps']==1234 and not remote().get('sharedLocation')
    assert len(shares)==1

    a.evaluate('window.denyGps=false')
    if not a.get_by_role('button', name='Konumu onayla ve paylaş', exact=True).is_visible():
        a.get_by_role('button', name='Yaklaşık konum paylaş', exact=True).click()
    a.get_by_role('button', name='Konumu onayla ve paylaş', exact=True).click()
    expect(a.get_by_role('button', name='Konum paylaşımını durdur', exact=True)).to_be_visible()
    where=remote()['sharedLocation']
    assert len(shares)==2 and shares[1]=={'lat':40.78,'lon':29.30},shares
    assert where['lat']==40.78 and where['lon']==29.30
    b.get_by_role('button', name='Listeyi yenile').click()
    expect(b.get_by_text('Paylaşılan adım:',exact=False)).to_be_visible()
    loc=b.get_by_role('button',name='Yaklaşık alanı OpenStreetMap’te aç',exact=True)
    expect(loc).to_be_visible()
    assert not map_requests
    a.get_by_role('button', name='Konum paylaşımını durdur', exact=True).click()
    expect(a.get_by_role('button', name='Yaklaşık konum paylaş', exact=True)).to_be_visible()
    assert remote()['sharedSteps']['steps']==1234 and not remote().get('sharedLocation')
    a.get_by_role('button', name='Adım paylaşımını durdur', exact=True).click()
    expect(a.get_by_role('button', name='Adım paylaş', exact=True)).to_be_visible()
    assert not remote().get('sharedSteps') and not remote().get('sharedLocation')
    b.get_by_role('button', name='Listeyi yenile').click()
    expect(loc).to_have_count(0)
    expect(b.get_by_text('Paylaşılan adım:',exact=False)).to_have_count(0)

    a.get_by_role('button', name='Kaldır: Deneme Efe', exact=True).click()
    a.get_by_role('button', name='Kaldır', exact=True).click()
    expect(a.get_by_text('Henüz arkadaş eklenmedi.', exact=True)).to_be_visible()
    assert b.evaluate("fetch('/api/friends').then(r=>r.json()).then(r=>r.friends.length)") == 0
    for page in (a,b):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), page.url
    assert not ea and not eb, (ea, eb)
    browser.close()
print('320/390 mobile: explicit shares, no background read, in-browser rounding, denial, independent revocation, no overflow.')
