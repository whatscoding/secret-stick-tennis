import test from 'node:test'
import assert from 'node:assert/strict'
import {readBackupAddress} from '../scripts/backup.mjs'

test('Use only HTTPS invitations from the permitted relay, with or without region',()=>{
 const id='12345abcd67890'
 for(const infix of ['','.sfo']){
  const address='https://'+id+infix+'.lhr.life'
  assert.equal(readBackupAddress('Info https://localhost.run/docs\n'+id+' tunneled with tls, '+address+'\r\n'),address)
  for(const extra of ['.example.org',':443','@malicious.invalid','?redirect=domain']){
   assert.equal(readBackupAddress(address+extra),undefined)
  }
 }
 for(const value of ['https://docs.localhost.run','http://'+id+'.lhr.life','https://lhr.life','https://127.0.0.1','https://user@'+id+'.lhr.life'])assert.equal(readBackupAddress(value),undefined)
})
