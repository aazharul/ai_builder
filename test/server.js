const http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');const T={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
exports.pw=require('playwright').chromium;fs.mkdirSync('shots',{recursive:true});
exports.open=()=>exports.pw.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
exports.serve=()=>new Promise(k=>{const s=http.createServer((q,r)=>{const f=path.join(root,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))}).listen(0,()=>k([s,'http://localhost:'+s.address().port+'/']))});

