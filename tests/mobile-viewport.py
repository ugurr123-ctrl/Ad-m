"""Mobile Chromium input events, overflow/scroll and viewport tests; real iOS not tested."""
import os
from playwright.sync_api import sync_playwright
URL=os.getenv("STEPSTAMP_TEST_URL","http://127.0.0.1:31921")
with sync_playwright() as p:
 for width,height in [(320,568),(390,844),(430,932),(844,390)]:
  b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/tmp/chromium"),args=['--no-sandbox','--single-process','--no-zygote','--disable-gpu'])
  page=b.new_page(viewport={"width":width,"height":height},is_mobile=True,has_touch=True)
  page.add_init_script("""localStorage.setItem('adimritim_app_state_v3',JSON.stringify({onboardingCompleted:true,settings:{language:'tr'}}));""")
  err=[]
  page.on("pageerror",lambda e:err.append(str(e)))
  page.goto(URL,wait_until='networkidle')
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth && window.visualViewport.scale===1")
  cdp=page.context.new_cdp_session(page)
  def touch(type, coords):
   cdp.send("Input.dispatchTouchEvent",{"type":type,"touchPoints":[{"x":x,"y":y,"id":i} for i,(x,y) in enumerate(coords)]})
  # Real two-touch pinch on the content region, moving the contacts apart.
  x,y=width//2,min(height//2,260)
  touch("touchStart",[(x-20,y),(x+20,y)])
  for d in [30,50,75,100]: touch("touchMove",[(x-d,y),(x+d,y)])
  touch("touchEnd",[])
  page.wait_for_timeout(300)
  assert page.evaluate("window.visualViewport.scale===1"),(width,height,"pinch")
  # Simulated quick double-tap does not magnify the WebView.
  for i in range(2):
   touch("touchStart",[(x,y)]); touch("touchEnd",[])
  assert page.evaluate("window.visualViewport.scale===1"),(width,height,"double")
  # Single-finger scrolling stays active.
  initial=page.evaluate("scrollY")
  touch("touchStart",[(x,min(height-100,400))])
  for yy in range(min(height-100,400)-20,85,-30):touch("touchMove",[(x,yy)])
  touch("touchEnd",[])
  page.wait_for_timeout(350)
  assert page.evaluate("scrollY")>initial,(width,height,"scroll")
  page.evaluate("scrollTo(0,0)")
  page.get_by_role("button",name="Ayarlar",exact=True).first.click()
  assert page.evaluate("document.documentElement.hasAttribute('data-step-overlay')")
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  close=page.get_by_role("button",name="Kapat",exact=True).first
  assert close.is_visible()
  # A real settings text input must be at least 16px (Safari focus zoom guard).
  settings=page.locator(".step-app-shell > div.fixed.inset-0.z-50").last
  profileButton=settings.locator("button").filter(has_text="Profilim").first
  assert profileButton.count(),(width,height,"profile row")
  profileButton.click()
  text=settings.locator("input[type=text]").first
  text.focus()
  assert text.evaluate("e=>parseFloat(getComputedStyle(e).fontSize)>=16")
  assert page.evaluate("window.visualViewport.scale===1")
  text.fill("Deneme")
  assert text.input_value()=="Deneme"
  # Keyboard visual-viewport reduction keeps the modal inside available height.
  page.evaluate("""Object.defineProperty(window.visualViewport,'height',{configurable:true,get:()=>240});
    window.visualViewport.dispatchEvent(new Event('resize'))""")
  page.wait_for_function("document.documentElement.hasAttribute('data-step-keyboard')")
  assert page.evaluate("getComputedStyle(document.querySelector('.step-bottom-nav')).visibility==='hidden'")
  assert settings.evaluate("e=>e.getBoundingClientRect().height<=241")
  page.evaluate("""delete window.visualViewport.height;window.visualViewport.dispatchEvent(new Event('resize'))""")
  text.blur()
  close.click()
  assert not page.evaluate("document.documentElement.hasAttribute('data-step-overlay')")
  assert not err,err
  print("PASS",width,height,"actual pinch,double tap,scroll,settings and width")
  b.close()
