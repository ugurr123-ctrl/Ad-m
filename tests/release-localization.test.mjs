import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGES, deviceLanguage } from '../src/i18n/types.ts';
import { CORE_TRANSLATIONS } from '../src/i18n/dictCore.ts';
import { SECONDARY_TRANSLATIONS } from '../src/i18n/dictSecondary.ts';

test('device language uses the first supported match and a non-Turkish fallback', () => {
  assert.equal(deviceLanguage(['nl-NL', 'fr-CA']), 'fr');
  assert.equal(deviceLanguage(['AR_sa']), 'ar');
  assert.equal(deviceLanguage(['tr-TR']), 'tr');
  assert.equal(deviceLanguage(['ja-JP']), 'en');
  assert.equal(deviceLanguage([]), 'en');
});

test('eight app languages include identical dictionary keys and native iOS permissions', () => {
  const pbx = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
  assert.equal(LANGUAGES.length, 8);
  const plistKeys = [
    'NSMotionUsageDescription', 'NSLocationWhenInUseUsageDescription',
    'NSCameraUsageDescription', 'NSPhotoLibraryUsageDescription',
    'NSPhotoLibraryAddUsageDescription',
  ];
  for (const { code } of LANGUAGES) {
    for (const dictionary of [CORE_TRANSLATIONS, SECONDARY_TRANSLATIONS]) {
      assert.deepEqual(Object.keys(dictionary[code]).sort(), Object.keys(dictionary.en).sort(), code);
      assert.ok(Object.values(dictionary[code]).every(x => x.trim()), code);
    }
    const permissionPath = code + '.lproj/InfoPlist.strings';
    const strings = readFileSync('ios/App/App/' + permissionPath, 'utf8');
    assert.ok(pbx.includes(permissionPath), code);
    for (const key of plistKeys) assert.match(strings, new RegExp('^"' + key + '" = ".{12,}";$', 'm'), code);
    if (['ar', 'ru', 'tr'].includes(code)) assert.match(strings, /[^\u0000-\u007f]/u, code + ' UTF-8');
  }
});
