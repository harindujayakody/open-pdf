import {cpSync} from 'node:fs'
for(const folder of ['standard_fonts','cmaps','wasm','iccs','LICENSE']){
 cpSync('node_modules/pdfjs-dist/'+folder,'public/pdf-assets/'+folder,{recursive:true})
}
