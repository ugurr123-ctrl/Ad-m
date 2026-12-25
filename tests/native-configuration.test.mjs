import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('native HealthKit and story permissions and registration are scoped to StepStamp',()=>{
 const registration=read('ios/App/App/StepStampViewController.swift');
 const project=read('ios/App/App.xcodeproj/project.pbxproj');
 const info=read('ios/App/App/Info.plist');
 const entitlement=read('ios/App/App/App.entitlements');
 for(const plugin of ['StepStampHealthPlugin','StepStampStoryPlugin']){
   assert.ok(registration.includes('registerPluginInstance('+plugin+'())'));
   assert.ok(project.includes(plugin+'.swift in Sources'));
 }
 assert.match(entitlement,/<key>com\.apple\.developer\.healthkit<\/key>\s*<true\s*\/>/);
 for(const permission of ['NSHealthShareUsageDescription','NSCameraUsageDescription','NSPhotoLibraryAddUsageDescription']) assert.ok(info.includes('<key>'+permission+'</key>'));
});
test('story bridge presents the native share sheet, never posts to social services or writes to HealthKit',()=>{
 const native=read('ios/App/App/StepStampStoryPlugin.swift');
 assert.match(native,/UIActivityViewController/);
 assert.match(native,/PHPhotoLibrary/);
 assert.match(native,/UIImagePickerController/);
 assert.doesNotMatch(native,/URLSession|https?:\/\/|HealthKit|UIPasteboard/);
});
test('StoreKit, notification, widget and support bridges are registered and embedded',()=>{
 const registration=read('ios/App/App/StepStampViewController.swift');
 const project=read('ios/App/App.xcodeproj/project.pbxproj');
 for(const plugin of ['StepStampStorePlugin','StepStampNotificationPlugin','StepStampWidgetPlugin','StepStampSupportPlugin']){
   assert.ok(registration.includes('registerPluginInstance('+plugin+'())'));
   if(plugin==='StepStampWidgetPlugin'){
     assert.match(project,/DD0000000000000000000001 = .*path = StepStampWidgetPlugin\.swift/);
     assert.match(project,/DD0000000000000000000002 = .*fileRef = DD0000000000000000000001/);
     assert.match(project,/DD0000000000000000000002,/);
   }else assert.ok(project.includes(plugin+'.swift in Sources'));
 }
 assert.match(project,/StepStampWidget\.appex/);
 assert.match(project,/com\.ugurbilgin\.stepstamp\.widget/);
 for(const path of ['ios/App/App/App.entitlements','ios/App/StepStampWidget/StepStampWidget.entitlements']){
   assert.match(read(path),/group\.com\.ugurbilgin\.stepstamp/);
 }
 assert.match(read('ios/App/App/StepStampSupportPlugin.swift'),/MFMailComposeViewController/);
});
test('every registered native Capacitor bridge declares the exact non-optional method array type',()=>{
 const registration=read('ios/App/App/StepStampViewController.swift');
 const names=[...registration.matchAll(/registerPluginInstance\((\w+)\(\)\)/g)].map(m=>m[1]);
 assert.equal(names.length,8);
 for(const name of names) {
   const plugin=read('ios/App/App/'+name+'.swift');
   assert.match(plugin,/public let pluginMethods:\s*\[CAPPluginMethod\]\s*=\s*\[/,name);
 }
});
