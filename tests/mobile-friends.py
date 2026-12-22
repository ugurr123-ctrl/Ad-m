"""Two independent mobile browser contexts against the built StepStamp server."""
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
    a.get_by_role('button', name='Listeyi yenile').click()
    expect(a.get_by_text('Deneme Efe', exact=True)).to_be_visible()
    a.get_by_role('button', name='Kaldır: Deneme Efe', exact=True).click()
    a.get_by_role('button', name='Kaldır', exact=True).click()
    expect(a.get_by_text('Henüz arkadaş eklenmedi.', exact=True)).to_be_visible()
    assert b.evaluate("fetch('/api/friends').then(r=>r.json()).then(r=>r.friends.length)") == 0
    for page in (a,b):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), page.url
    assert not ea and not eb, (ea, eb)
    browser.close()
print('320/390 mobile: explicit invitation acceptance, friendship sync, mutual removal, and no horizontal overflow.')
