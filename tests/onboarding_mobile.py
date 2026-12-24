"""Run after npm run build, serving dist on 127.0.0.1:31881.
Set CHROMIUM_PATH to a compatible executable (default /tmp/chromium).
Uses synthetic profile selections only; cannot verify native HealthKit permissions.
"""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 for w,h in [(320,568),(375,667),(390,844),(430,932),(844,390)]:
  b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--single-process','--no-zygote','--disable-gpu'])
  page=b.new_page(viewport={"width":w,"height":h},is_mobile=True,has_touch=True)
  errs=[]
  page.on("pageerror",lambda e:errs.append(str(e)))
  page.goto(os.getenv("STEPSTAMP_TEST_URL","http://127.0.0.1:31881"),wait_until='networkidle')
  for step in range(1,7):
   page.locator('.ob-heading h1').wait_for()
   assert page.locator('.ob-progress').inner_text()==f"{step}/6"
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (w,h,step)
   assert page.locator('.ob-footer button').is_visible(), (w,h,step)
   if step==2:
    assert page.locator('input[type=file]').count()==0
    page.get_by_role('button',name='Apple Sağlık’a bağlan').click()
    assert page.get_by_text('Bağlantı tamamlanamadı veya veri yok.',exact=False).is_visible()
   if step==3:
    page.get_by_label('Yaş',exact=True).select_option('32')
    page.get_by_label('Kilo',exact=True).select_option('72')
    page.get_by_label('Boy',exact=True).select_option('178')
   if step==4:
    page.get_by_role('button',name='8.000').click()
   if step==5:
    assert '8.000' in page.locator('.ob-summary-card').first.inner_text()
   if step==6:
    assert page.get_by_role('button',name='Ücretsiz devam et').is_visible()
    assert page.get_by_text('7 gün ücretsiz',exact=False).count()==0
   page.locator('.ob-footer button').click()
  assert not errs,errs
  assert page.locator('.step-app-shell').count()==1
  print('PASS',w,h)
  b.close()
