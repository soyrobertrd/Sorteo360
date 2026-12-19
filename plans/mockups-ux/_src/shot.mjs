import { chromium } from 'file:///C:/Users/Ro.Guzman/OneDrive%20-%20sectur.gov.do/Escritorio/Pav%20-%20Banreservas/Sorteo360/frontend/node_modules/playwright/index.mjs'
import path from 'node:path'; import {pathToFileURL} from 'node:url'
const b=await chromium.launch()
const items=[['m1','mensajes-1-consola-ruta-propia',1280,820],['n1','rediseno-inicio-panel',1280,820],['n2','rediseno-puerta-movil',390,800],['n3','rediseno-modal-gafetes',1280,820],['n4','rediseno-lista-eventos',1280,820],['n5','rediseno-escaner-movil',390,800]]
for(const [f,o,w,h] of items){const p=await b.newPage({viewport:{width:w,height:h}});await p.goto(pathToFileURL(path.resolve(f+'.html')).href);await p.screenshot({path:'../'+o+'.png'});await p.close()}
await b.close()
