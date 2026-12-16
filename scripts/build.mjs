import {execFileSync} from 'node:child_process'
const node=process.execPath
execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File','scripts/prepare-native.ps1'],{stdio:'inherit'})
execFileSync(node,['node_modules/vue-tsc/bin/vue-tsc.js','--noEmit'],{stdio:'inherit'})
execFileSync(node,['node_modules/vite/bin/vite.js','build'],{stdio:'inherit'})
