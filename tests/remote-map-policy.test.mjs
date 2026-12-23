import assert from 'node:assert/strict';
import {test} from 'node:test';
import {canLoadRemoteMapTiles} from '../src/workout/remoteMapPolicy.ts';

test('native and default builds cannot render or fetch remote map imagery', () => {
  assert.equal(canLoadRemoteMapTiles({enabled:false,native:false,protocol:'https:'}),false);
  assert.equal(canLoadRemoteMapTiles({enabled:true,native:true,protocol:'https:'}),false);
  assert.equal(canLoadRemoteMapTiles({enabled:true,native:false,protocol:'capacitor:'}),false);
  assert.equal(canLoadRemoteMapTiles({enabled:true,native:false,protocol:'http:'}),false);
  assert.equal(canLoadRemoteMapTiles({enabled:true,native:false,protocol:'https:'}),true);
});
