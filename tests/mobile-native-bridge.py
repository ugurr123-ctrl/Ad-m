"""Browser test doubles for the native HTTPS/Keychain bridge, not an iPhone test."""
import os, json, urllib.request, urllib.error
from playwright.sync_api import sync_playwright, expect
url=os.environ['STEPSTAMP_TEST_URL']
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ['ADIM_CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage'])
    def device(width,configured=True):
        context=browser.new_context(viewport={'width':width,'height':780},is_mobile=True,has_touch=True)
        page=context.new_page()
        keychain=[None]
        def request(_source,options):
            headers={'X-StepStamp-Native':'1'}
            if keychain[0]: headers['Authorization']='Bearer '+keychain[0]
            body=options.get('body')
            data=None if body is None else json.dumps(body).encode()
            if data is not None: headers['Content-Type']='application/json'
            native=urllib.request.Request(url+'/api/friends/native'+options['path'],data=data,headers=headers,method=options['method'])
            try: result=urllib.request.urlopen(native,timeout=4)
            except urllib.error.HTTPError as e: result=e
            response=json.loads(result.read())
            status=result.status
            if 'session' in response: keychain[0]=response.pop('session')['token']
            if status==200 and (options['path']=='/logout' or (options['path']=='' and response.get('profile') is None)): keychain[0]=None
            assert 'session' not in response
            return {'status':status,'body':response}
        page.expose_binding('nativeTestRequest',request)
        page.add_init_script(f"""
          localStorage.setItem('adimritim_app_state_v3',JSON.stringify({{onboardingCompleted:true,settings:{{language:'tr'}}}}));
          window.webkit={{messageHandlers:{{bridge:{{}}}}}};
          window.Capacitor={{
            PluginHeaders:[{{name:'StepStampFriends',methods:['status','request'].map(name=>({{name,rtype:'promise'}}))}}],
            nativePromise:async(name,method,options)=> {{
              if(name!=='StepStampFriends') throw new Error('unexpected plugin');
              if(method==='status') return {{configured:{str(configured).lower()},origin:'https://stepstamp.example'}};
              if(method==='request') return nativeTestRequest(options);
              throw new Error('unexpected method');
            }}
          }};
        """)
        page.goto(url)
        page.get_by_role('button',name='Arkadaşlar',exact=True).first.click()
        return page
    unavailable=device(320,False)
    expect(unavailable.get_by_role('alert')).to_contain_text('henüz yapılandırılmadı')
    a=device(390); b=device(320)
    for page,handle,name in [(a,'native_mock_a','Deneme A'),(b,'native_mock_b','Deneme B')]:
        page.get_by_label('Görünen ad',exact=True).fill(name)
        page.get_by_label('Kullanıcı adı',exact=True).fill(handle)
        page.get_by_label('Parola',exact=True).fill('synthetic-passphrase-123!')
        page.get_by_role('button',name='Profili oluştur',exact=True).click()
        expect(page.get_by_label('Kurtarma kodu',exact=True)).to_be_visible()
        expect(page.get_by_role('button',name='Davet linki oluştur',exact=True)).to_be_visible()
    a.get_by_role('button',name='Davet linki oluştur',exact=True).click()
    link=a.get_by_role('textbox',name='Davet linki',exact=True).input_value()
    assert link.startswith('https://stepstamp.example/#friend-invite='),link
    b.get_by_label('Davet linki veya kodu',exact=True).fill(link)
    b.get_by_role('button',name='Daveti aç',exact=True).click()
    b.get_by_role('button',name='Daveti kabul et',exact=True).click()
    expect(b.get_by_text('Arkadaşlık kuruldu:',exact=False)).to_be_visible()
    a.get_by_role('button',name='Listeyi yenile').click()
    expect(a.get_by_text('Deneme B',exact=True)).to_be_visible()
    for page in (a,b):
        assert page.evaluate("Object.keys(localStorage).every(key=>!localStorage.getItem(key).includes('synthetic-passphrase'))")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    browser.close()
print('Native bridge mock: disabled when unconfigured, register, Keychain-style transport mock, HTTPS invite, paste and mutual acceptance.')
