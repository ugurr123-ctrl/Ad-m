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
