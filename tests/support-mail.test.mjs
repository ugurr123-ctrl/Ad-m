import assert from 'node:assert/strict';
import {test} from 'node:test';
import {supportDraft,SUPPORT_EMAIL} from '../src/native/supportMail.ts';
test('support only creates a draft for the configured mailbox',()=>{
 assert.equal(supportDraft(' '),null);
 assert.equal(supportDraft('a'.repeat(3001)),null);
 const link=supportDraft('Sorun & yardım?\nTest');
 assert.ok(link.startsWith('mailto:'+SUPPORT_EMAIL+'?'));
 assert.ok(link.includes('body=Sorun%20%26%20yard%C4%B1m%3F%0ATest'));
});
