import fs from 'node:fs/promises';
import {Client} from '../../../agent-engine/node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js';
import {StdioClientTransport} from '../../../agent-engine/node_modules/@modelcontextprotocol/sdk/dist/esm/client/stdio.js';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const client=new Client({name:'padmanabhanagar-asset-work',version:'1.0.0'});
const transport=new StdioClientTransport({command:process.execPath,args:[path.join(root,'agent-engine/node_modules/tsx/dist/cli.mjs'),path.join(root,'agent-engine/src/mcp/server.ts')],cwd:root});
try{
 await client.connect(transport);
 const name=process.argv[2]||'blender_status';
 const args=process.argv[3]?JSON.parse(await fs.readFile(process.argv[3],'utf8')):{};
 const result=await client.callTool({name,arguments:args},undefined,{timeout:240000});
 for(const c of result.content||[])if(c.type==='text')console.log(c.text);
 if(result.isError)process.exitCode=1;
}finally{await client.close();}
