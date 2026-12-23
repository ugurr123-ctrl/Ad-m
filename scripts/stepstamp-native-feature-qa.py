from pathlib import Path

def replace(name, old, new):
    path = Path(name)
    data = path.read_text(encoding='utf-8')
    assert data.count(old) == 1, (name, old, data.count(old))
    path.write_text(data.replace(old,new),encoding='utf-8')

name = 'ios/App/App/StepStampViewController.swift'
replace(name,'import Capacitor','import Capacitor\nimport WebKit\nimport Foundation')
replace(name, 'CAPBridgeViewController {','CAPBridgeViewController, WKScriptMessageHandler {')
replace(name,'        bridge?.registerPluginInstance(StepStampMotionPlugin())', '''        #if targetEnvironment(simulator)
        let env = ProcessInfo.processInfo.environment
        if let mode = env["STEPSTAMP_QA_VIEW"], ["home","activity","goal"].contains(mode),
           let locale = env["STEPSTAMP_QA_LOCALE"], ["ar","de","en","es","fr","it","ru","tr"].contains(locale) {
            let setup = "window.__stepstampCapture = { view: '\\(mode)', locale: '\\(locale)' };"
            let ctrl = webView?.configuration.userContentController
            ctrl?.add(self, name: "stepstampFeatureReady")
            ctrl?.addUserScript(WKUserScript(source: setup, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
        bridge?.registerPluginInstance(StepStampMotionPlugin())''')
replace(name, '\n}', '''
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        #if targetEnvironment(simulator)
        let env = ProcessInfo.processInfo.environment
        guard let view = env["STEPSTAMP_QA_VIEW"], let locale = env["STEPSTAMP_QA_LOCALE"],
              let result = message.body as? String, result == "\\(view):\\(locale)",
              let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
        try? result.write(to: docs.appendingPathComponent("qa-feature-ready.txt"), atomically: true, encoding: .utf8)
        #endif
    }
}''')
replace('src/App.tsx','        <div className="max-w-7xl mx-auto">','        <div className="max-w-7xl mx-auto" data-stepstamp-qa-page={activeTab}>')
replace('src/App.tsx','                  className="relative h-full flex flex-col','                  data-stepstamp-qa-nav={item.id}\n                  className="relative h-full flex flex-col')
replace('src/components/HomeView.tsx',"""              onClick={() => onOpenAction('editGoal')}""","""              data-stepstamp-qa-goal
              onClick={() => onOpenAction('editGoal')}""")
replace('src/main.tsx', "createRoot(document",'''const capture = (window as unknown as {__stepstampCapture?: {view:string; locale:string}; webkit?: {messageHandlers?: {stepstampFeatureReady?: {postMessage(s:string):void}}}}).__stepstampCapture;
if (capture) {
  const labels: Record<string,string> = {ar:'عرض تجريبي', de:'Beispielprofil', en:'Demo profile', es:'Perfil de ejemplo', fr:'Profil de démonstration', it:'Profilo dimostrativo', ru:'Демонстрационный профиль', tr:'Örnek profil'};
  localStorage.setItem('adimritim_app_state_v3', JSON.stringify({
    onboardingCompleted:true,
    profile:{ name:labels[capture.locale], initials:'SS', dailyStepGoal:6000, isPro:false, proPlan:'free' },
    settings:{ language:capture.locale, theme:'light', motionPermissionGranted:false, healthSyncEnabled:false }
  }));
  let action = false;
  let polls = 0;
  const timer = window.setInterval(() => {
    if (++polls > 100) { window.clearInterval(timer); return; }
    const page = document.querySelector('[data-stepstamp-qa-page]')?.getAttribute('data-stepstamp-qa-page');
    if (!page || document.documentElement.lang !== capture.locale) return;
    if (capture.view === 'activity' && page !== 'insights') {
      // Same click handler as the mobile Insights tab; iPad desktop rail handled below.
      const tab = document.querySelector<HTMLButtonElement>('[data-stepstamp-qa-nav="insights"]');
      tab?.click();
      return;
    }
    if (capture.view === 'goal' && !action) {
      const goal = document.querySelector<HTMLButtonElement>('[data-stepstamp-qa-goal]');
      if (!goal) return;
      action = true;
      goal.click();
      return;
    }
    if (capture.view === 'goal' && !document.querySelector('[data-stepstamp-qa-dialog]')) return;
    window.clearInterval(timer);
    window.setTimeout(() => (window as unknown as {webkit?: {messageHandlers?: {stepstampFeatureReady?: {postMessage(s:string):void}}}}).webkit?.messageHandlers?.stepstampFeatureReady?.postMessage(capture.view+':'+capture.locale), 1500);
  }, 200);
}

createRoot(document''')

replace('src/components/QuickAddMenu.tsx',"{action === 'editGoal' && (\n          <form","{action === 'editGoal' && (\n          <form data-stepstamp-qa-dialog")


