// Loaded explicitly by the local-only compose harness, never by deployed web/worker.
import { appendFileSync, existsSync } from 'node:fs';
if (process.env.ORBIT_SELFHOST_E2E !== 'local-only' || process.env.ORBIT_RUNTIME_TARGET !== 'selfhost' ||
    new URL(process.env.ORBIT_LOCAL_DATABASE_URL).hostname !== 'postgres' ||
    !new URL(process.env.ORBIT_LOCAL_DATABASE_URL).pathname.includes('selfhost_02') ||
    process.env.COS_ENDPOINT !== 'http://s3:5000' || process.env.SMTP_HOST !== 'smtp' ||
    process.env.VERCEL || process.env.VERCEL_ENV) throw new Error('Local selfhost fixture refused configuration');
const original = globalThis.fetch;
const extraction = {
  fullName: 'Selfhost Local Contact', nativeFullName: 'Selfhost Local Contact', romanizedFullName: null,
  organization: 'Local Fixture Ltd', departments: [], title: 'Engineer',
  emails: [{label: null, value: 'card@selfhost.example.test'}], contactPoints: [], website: null,
  addresses: [], certifications: [], detectedLanguages: ['en'],
};
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.href === 'https://generativelanguage.googleapis.com/v1beta/interactions') {
    appendFileSync('/evidence/ai-stub.jsonl', JSON.stringify({event:'ocr_stub_started',at:new Date().toISOString(),pid:process.pid})+'\n');
    // The crash/restart scenario holds a genuine in-flight OCR until the container is killed.
    if (existsSync('/evidence/hold-ocr')) await new Promise(()=>{});
    appendFileSync('/evidence/ai-stub.jsonl',JSON.stringify({event:'ocr_stub_returned',at:new Date().toISOString(),pid:process.pid})+'\n');
    return Response.json({steps:[{content:[{text:JSON.stringify(extraction)}]}],usage:{total_input_tokens:1,total_output_tokens:1}});
  }
  if (!['localhost','127.0.0.1','[::1]','web','s3','smtp'].includes(url.hostname)) {
    appendFileSync('/evidence/blocked-fetch.jsonl', JSON.stringify({host:url.hostname})+'\n');
    throw new Error('External network disabled by local fixture');
  }
  return original(input,init);
};
