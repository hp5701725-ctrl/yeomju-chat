const http=require('http');const port=process.env.PORT||10000;http.createServer(function(req,res){res.end('yeomju-chat running');}).listen(port,'0.0.0.0');
