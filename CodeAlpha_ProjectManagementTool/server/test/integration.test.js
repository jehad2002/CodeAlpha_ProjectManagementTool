import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {io as client} from 'socket.io-client';
process.env.NODE_ENV='test';
const {server,io}=await import('../src/index.js');
const {db}=await import('../src/common.js');
let base;const users=[],projects=[],sockets=[];
before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port});
after(async()=>{for(const s of sockets)s.disconnect();await new Promise(r=>io.close(r));await db.project.deleteMany({where:{id:{in:projects}}});await db.notification.deleteMany({where:{userId:{in:users}}});await db.user.deleteMany({where:{id:{in:users}}});await db.$disconnect()});
async function request(path,{method='GET',body,cookie}={}){const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});return{status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
async function register(name){const r=await request('/auth/register',{method:'POST',body:{name,email:randomUUID()+'@example.test',password:'Testing-only-password'}});assert.equal(r.status,201);users.push(r.data.id);return{...r.data,cookie:r.cookie}}
function connect(cookie){const s=client(base,{extraHeaders:{Cookie:cookie},forceNew:true});sockets.push(s);return new Promise((r,j)=>{s.once('connect',()=>r(s));s.once('connect_error',j)})}
function ack(s,event,payload){return new Promise((r,j)=>s.timeout(3000).emit(event,payload,(e,v)=>e?j(e):r(v)))}
function event(s,name){return new Promise((r,j)=>{const t=setTimeout(()=>j(Error('Missing '+name)),3000);s.once(name,v=>{clearTimeout(t);r(v)})})}
test('authentication, project roles, tasks, comments and live events',async()=>{
 const owner=await register('Project Owner'),member=await register('Team Member'),outsider=await register('Outside User');
 assert.equal((await request('/projects')).status,401);
 const login=await request('/auth/login',{method:'POST',body:{email:owner.email,password:'Testing-only-password'}});assert.equal(login.status,200);
 const created=await request('/projects',{method:'POST',cookie:owner.cookie,body:{name:'Launch project',description:'Team test'}});assert.equal(created.status,201);const p=created.data;projects.push(p.id);
 assert.equal((await request('/projects/'+p.id,{cookie:outsider.cookie})).status,404);
 assert.equal((await request('/projects/'+p.id+'/members',{method:'POST',cookie:owner.cookie,body:{email:member.email}})).status,201);
 assert.equal((await request('/projects/'+p.id,{method:'PATCH',cookie:member.cookie,body:{name:'No permission'}})).status,403);
 const socket=await connect(member.cookie);assert.equal((await ack(socket,'project:join',p.id)).ok,true);
 const other=await connect(outsider.cookie);assert.equal((await ack(other,'project:join',p.id)).ok,false);
 let change=event(socket,'project:changed');
 const t=await request('/projects/'+p.id+'/tasks',{method:'POST',cookie:owner.cookie,body:{title:'Build API',assigneeId:member.id,priority:'HIGH'}});assert.equal(t.status,201);assert.equal(await change,p.id);
 const id=t.data.id;assert.equal((await request('/tasks/'+id,{method:'PATCH',cookie:outsider.cookie,body:{status:'DONE'}})).status,404);
 change=event(socket,'project:changed');assert.equal((await request('/tasks/'+id,{method:'PATCH',cookie:member.cookie,body:{status:'DONE'}})).data.status,'DONE');await change;
 assert.equal((await request('/tasks/'+id+'/comments',{method:'POST',cookie:member.cookie,body:{body:'Finished the endpoint.'}})).status,201);
 assert.equal((await request('/tasks/'+id+'/comments',{cookie:owner.cookie})).data.length,1);
 assert.ok((await request('/notifications',{cookie:member.cookie})).data.some(n=>n.message.includes('Build API')));
 assert.equal((await request('/notifications/read',{method:'POST',cookie:member.cookie})).status,200);
 assert.ok((await request('/notifications',{cookie:member.cookie})).data.every(n=>n.read));
 assert.equal((await request('/projects/'+p.id+'/members/'+member.id,{method:'DELETE',cookie:owner.cookie})).status,200);
 assert.equal((await request('/projects/'+p.id,{cookie:member.cookie})).status,404);
});
