import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('native widget is embedded with both targets using the identical group',()=>{
 const project=read('ios/App/App.xcodeproj/project.pbxproj');
 assert.match(project,/productType = "com.apple.product-type.app-extension"/);
 assert.match(project,/dstSubfolderSpec = 13;.*Embed App Extensions/);
 assert.match(project,/PRODUCT_BUNDLE_IDENTIFIER = com\.ugurbilgin\.stepstamp\.widget/);
 assert.match(project,/StepStampWidget\/StepStampWidget.entitlements/);
 assert.match(project,/StepStampWidget\/Info.plist/);
 assert.match(read('ios/App/StepStampWidget/Info.plist'),/com\.apple\.widgetkit-extension/);
 for (const path of ['App/App.entitlements','StepStampWidget/StepStampWidget.entitlements']) {
   assert.match(read('ios/App/'+path),/com\.apple\.security\.application-groups[\s\S]*group\.com\.ugurbilgin\.stepstamp/);
 }
 assert.match(project,/DD0000000000000000000002,\n/);
 assert.match(project,/PBXTargetDependency; target = DD0000000000000000000014/);
});
test('widget stores only opt-in native motion snapshot and clears on revocation',()=>{
 const bridge=read('ios/App/App/StepStampWidgetPlugin.swift');
 const ext=read('ios/App/StepStampWidget/StepStampWidget.swift');
 assert.match(bridge,/defaults.bool\(forKey: self.enabledKey\), self.motionAuthorized/);
 assert.match(bridge,/queryPedometerData\(from: start, to: now\)/);
 assert.match(bridge,/defaults.set\(\["steps": steps, "goal": goal, "measuredAt": now.timeIntervalSince1970\]/);
 assert.match(bridge,/defaults.removeObject\(forKey: snapshotKey\)/);
 assert.match(bridge,/token == self.generation/);
 assert.doesNotMatch(bridge,/URLSession|CLLocation|call.getInt\("steps"\)/);
 assert.doesNotMatch(ext,/queryPedometerData|HealthKit|URLSession|CLLocation/);
 assert.match(ext,/Calendar.current.isDate\(date, inSameDayAs: measured\)/);
 assert.match(ext,/StepsEntry\(date: tomorrow, steps: nil/);
 assert.match(ext,/supportedFamilies\(\[.systemSmall, .systemMedium\]\)/);
 assert.match(ext,/#available\(iOS 17.0, \*\)/);
});
