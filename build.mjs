import {build} from 'vite'
import tw from '@tailwindcss/vite'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
await build({configFile:false,root:process.cwd(),build:{ssr:true,outDir:path.resolve('function-bundle'),emptyOutDir:true,
 rollupOptions:{input:{'vercel-api':'src/vercel-api.mjs','solve-worker':'src/solve-worker.mjs'},output:{entryFileNames:'[name].mjs'},
  external:['@neondatabase/serverless','highs','node:worker_threads','node:crypto','node:util']}}})
for(const name of ['professional','universe']){
 const root=path.resolve(name)
 await build({configFile:false,root,base:'/'+name+'/',plugins:[tw()],oxc:{jsx:{runtime:'automatic'}},
  build:{target:'es2022',outDir:path.resolve('dist',name),emptyOutDir:true,reportCompressedSize:false}})
}
