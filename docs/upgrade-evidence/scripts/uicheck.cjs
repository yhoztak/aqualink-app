// usage: node uicheck.cjs <buildDir> <outDir> <label>
// Serves buildDir on 127.0.0.1 with SPA fallback, loads / and /about in headless Chromium,
// blocks every non-local request (recorded), saves screenshots + console/page errors.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const [build,out,label]=process.argv.slice(2);
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.ico':'image/x-icon','.txt':'text/plain','.jpg':'image/jpeg','.woff2':'font/woff2'};
const srv=http.createServer((req,res)=>{
  let p=path.normalize(decodeURIComponent(req.url.split('?')[0]));
  let f=path.join(build,p);
  if(!f.startsWith(build)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){
    if(p.startsWith('/api/')||path.extname(p)){res.writeHead(404);return res.end('not found');}
    f=path.join(build,'index.html');}
  res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
srv.listen(0,'127.0.0.1',async()=>{
  const port=srv.address().port,base=`http://127.0.0.1:${port}`;
  const browser=await chromium.launch();
  const result={label,pages:{}};
  for(const [name,route] of [['home','/'],['about','/about'],['map','/map']]){
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
    const rec={consoleErrors:[],pageErrors:[],blockedExternalHosts:{},localFailures:[]};
    page.on('console',m=>{if(m.type()==='error')rec.consoleErrors.push(m.text().replaceAll(base,'<local>'))});
    page.on('pageerror',e=>rec.pageErrors.push(String(e.message)));
    page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)rec.localFailures.push(r.status()+' '+r.url().replace(base,''))});
    await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1')return r.continue();rec.blockedExternalHosts[u.hostname]=(rec.blockedExternalHosts[u.hostname]||0)+1;return r.abort();});
    await page.goto(base+route,{waitUntil:'load'});
    await page.waitForTimeout(6000);
    rec.title=await page.title();
    rec.rootChildCount=await page.evaluate(()=>document.getElementById('root')?.children.length??-1);
    rec.domNodeCount=await page.evaluate(()=>document.querySelectorAll('#root *').length);
    rec.visibleTextSample=(await page.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,400);
    rec.mapCanvasPresent=await page.evaluate(()=>!!document.querySelector('canvas.maplibregl-canvas, .mapboxgl-canvas, .leaflet-container'));
    await page.screenshot({path:path.join(out,`${label}-${name}.png`)});
    rec.consoleErrors.sort();rec.localFailures.sort();
    result.pages[name]=rec;await page.close();
  }
  await browser.close();srv.close();
  fs.writeFileSync(path.join(out,`${label}-console.json`),JSON.stringify(result,null,2));
  for(const [n,r] of Object.entries(result.pages))console.log(n,'title=',JSON.stringify(r.title),'rootChildren=',r.rootChildCount,'nodes=',r.domNodeCount,'consoleErrors=',r.consoleErrors.length,'pageErrors=',r.pageErrors.length,'map=',r.mapCanvasPresent);
});
