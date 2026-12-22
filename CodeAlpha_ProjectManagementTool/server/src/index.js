import {createServer} from 'node:http';
import {Server} from 'socket.io';
import {z} from 'zod';
import {db,makeApp,finishApp,auth,error,socketAuth} from './common.js';
const app=makeApp(),server=createServer(app),io=new Server(server,{maxHttpBufferSize:1e5});
io.use(socketAuth);
const person={id:true,name:true,email:true};
const taskInclude={assignee:{select:person},creator:{select:person},_count:{select:{comments:true}}};
const projectInclude={members:{include:{user:{select:person}}},tasks:{include:taskInclude,orderBy:{createdAt:'asc'}}};
async function member(projectId,userId,owner=false){
 const m=await db.membership.findUnique({where:{userId_projectId:{userId,projectId}}});
 if(!m)throw error(404,'Project not found');
 if(owner&&m.role!=='OWNER')throw error(403,'Only the project owner can do this');
 return m;
}
async function taskFor(id,userId){const t=await db.task.findUnique({where:{id}});if(!t)throw error(404,'Task not found');await member(t.projectId,userId);return t}
const changed=id=>io.to('project:'+id).emit('project:changed',id);
async function notify(userId,projectId,message){if(!userId)return;await db.notification.create({data:{userId,projectId,message}});io.to('user:'+userId).emit('notification:changed')}
io.on('connection',socket=>{
 socket.join('user:'+socket.user.id);
 socket.on('project:join',async(id,ack)=>{try{if(typeof id!=='string')throw Error();await member(id,socket.user.id);for(const r of socket.rooms)if(r.startsWith('project:'))socket.leave(r);socket.join('project:'+id);if(typeof ack==='function')ack({ok:true})}catch{if(typeof ack==='function')ack({ok:false})}});
});
const projectInput=z.object({name:z.string().trim().min(2).max(80),description:z.string().trim().max(400).default(''),color:z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#6e7be8')});
const taskInput=z.object({title:z.string().trim().min(1).max(120),description:z.string().trim().max(3000).default(''),status:z.enum(['TODO','IN_PROGRESS','REVIEW','DONE']).default('TODO'),priority:z.enum(['LOW','MEDIUM','HIGH']).default('MEDIUM'),assigneeId:z.string().nullable().default(null),dueDate:z.string().datetime().nullable().default(null)});
app.use('/api/projects',auth);
app.get('/api/projects',async(req,res)=>res.json(await db.project.findMany({where:{members:{some:{userId:req.user.id}}},include:projectInclude,orderBy:{createdAt:'desc'}})));
app.post('/api/projects',async(req,res)=>{const data=projectInput.parse(req.body);const p=await db.project.create({data:{...data,members:{create:{userId:req.user.id,role:'OWNER'}}},include:projectInclude});res.status(201).json(p)});
app.get('/api/projects/:id',async(req,res)=>{await member(req.params.id,req.user.id);res.json(await db.project.findUnique({where:{id:req.params.id},include:projectInclude}))});
app.patch('/api/projects/:id',async(req,res)=>{await member(req.params.id,req.user.id,true);const p=await db.project.update({where:{id:req.params.id},data:projectInput.partial().parse(req.body),include:projectInclude});changed(p.id);res.json(p)});
app.delete('/api/projects/:id',async(req,res)=>{await member(req.params.id,req.user.id,true);await db.project.delete({where:{id:req.params.id}});changed(req.params.id);res.json({ok:true})});
app.post('/api/projects/:id/members',async(req,res)=>{const id=req.params.id;await member(id,req.user.id,true);const {email}=z.object({email:z.string().trim().email()}).parse(req.body);const u=await db.user.findUnique({where:{email:email.toLowerCase()}});if(!u)throw error(404,'Ask your teammate to create an account first');await db.membership.create({data:{projectId:id,userId:u.id}});await notify(u.id,id,req.user.name+' invited you to a project');changed(id);res.status(201).json({ok:true})});
app.delete('/api/projects/:id/members/:userId',async(req,res)=>{await member(req.params.id,req.user.id,true);if(req.params.userId===req.user.id)throw error(400,'Owner cannot leave their own project');await db.$transaction([db.task.updateMany({where:{projectId:req.params.id,assigneeId:req.params.userId},data:{assigneeId:null}}),db.membership.delete({where:{userId_projectId:{userId:req.params.userId,projectId:req.params.id}}})]);io.in('user:'+req.params.userId).socketsLeave('project:'+req.params.id);io.to('user:'+req.params.userId).emit('project:changed',req.params.id);changed(req.params.id);res.json({ok:true})});
app.post('/api/projects/:id/tasks',async(req,res)=>{await member(req.params.id,req.user.id);const data=taskInput.parse(req.body);if(data.assigneeId)await member(req.params.id,data.assigneeId);const t=await db.task.create({data:{...data,projectId:req.params.id,creatorId:req.user.id},include:taskInclude});if(t.assigneeId!==req.user.id)await notify(t.assigneeId,t.projectId,'Assigned to: '+t.title);changed(t.projectId);res.status(201).json(t)});
app.use('/api/tasks',auth);
app.patch('/api/tasks/:id',async(req,res)=>{const old=await taskFor(req.params.id,req.user.id);const data=taskInput.partial().parse(req.body);if(data.assigneeId)await member(old.projectId,data.assigneeId);const t=await db.task.update({where:{id:old.id},data,include:taskInclude});if(t.assigneeId!==old.assigneeId&&t.assigneeId!==req.user.id)await notify(t.assigneeId,t.projectId,'Assigned to: '+t.title);changed(t.projectId);res.json(t)});
app.delete('/api/tasks/:id',async(req,res)=>{const t=await taskFor(req.params.id,req.user.id);await db.task.delete({where:{id:t.id}});changed(t.projectId);res.json({ok:true})});
app.get('/api/tasks/:id/comments',async(req,res)=>{await taskFor(req.params.id,req.user.id);res.json(await db.comment.findMany({where:{taskId:req.params.id},include:{author:{select:person}},orderBy:{createdAt:'asc'}}))});
app.post('/api/tasks/:id/comments',async(req,res)=>{const t=await taskFor(req.params.id,req.user.id);const {body}=z.object({body:z.string().trim().min(1).max(2000)}).parse(req.body);const c=await db.comment.create({data:{taskId:t.id,authorId:req.user.id,body},include:{author:{select:person}}});const targets=new Set([t.creatorId,t.assigneeId]);targets.delete(req.user.id);for(const u of targets)if(u&&await db.membership.findUnique({where:{userId_projectId:{userId:u,projectId:t.projectId}}}))await notify(u,t.projectId,req.user.name+' commented on '+t.title);changed(t.projectId);res.status(201).json(c)});
app.get('/api/notifications',auth,async(req,res)=>res.json(await db.notification.findMany({where:{userId:req.user.id},orderBy:{createdAt:'desc'},take:100})));
app.post('/api/notifications/read',auth,async(req,res)=>{await db.notification.updateMany({where:{userId:req.user.id,read:false},data:{read:true}});res.json({ok:true})});
finishApp(app);
export {server,io};
if(process.env.NODE_ENV!=='test')server.listen(process.env.PORT||4000,()=>console.log('Orbit API listening'));
