import fs from 'node:fs';
import {loadEnv} from 'vite';
const env={...loadEnv('production',process.cwd(),''),...process.env};
let cfg;
try { cfg = JSON.parse(env.VITE_FIREBASE_CONFIG || fs.readFileSync('firebase-applet-config.json','utf8')); } catch {throw new Error('Invalid Firebase web config JSON');}
const project=process.argv[2] || env.FIREBASE_PROJECT_ID;
if (!project || project !== cfg.projectId || cfg.firestoreDatabaseId && cfg.firestoreDatabaseId !== '(default)' || !cfg.apiKey || !cfg.appId || !cfg.authDomain) {
  throw new Error('Set the new Spark project web configuration and matching FIREBASE_PROJECT_ID. Deploy only to the default Firestore database.');
}
if (env.VITE_USE_EMULATORS === 'true') throw new Error('Do not enable emulators for deployment.');
console.log('Deployment target validated:',project);
