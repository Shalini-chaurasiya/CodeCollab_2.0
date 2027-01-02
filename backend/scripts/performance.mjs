import mongoose from 'mongoose'
import express from 'express'
import { randomUUID } from 'node:crypto'
import * as Y from 'yjs'
import Room from '../models/Room.js'
import {getPublicRooms} from '../controllers/roomController.js'
import {once} from 'node:events'

async function measure(label, fn) {
    const timings = []
    for(let i=0;i<25;i++){
        const start=performance.now()
        await fn()
        if(i>=5) timings.push(performance.now()-start)
    }
    timings.sort((a,b)=>a-b)
    console.log(label, 'median ms', timings[9].toFixed(3), 'p95', timings[18].toFixed(3))
}
const db='collab_perf_'+randomUUID().replaceAll('-','')
await mongoose.connect('mongodb://127.0.0.1:27017/'+db,{serverSelectionTimeoutMS:3000})
let server
try {
    await Room.init()
    const participants=Array.from({length:30},()=>new mongoose.Types.ObjectId())
    await Room.collection.insertMany(Array.from({length:4000},(_,i)=>({
        roomCode:'TEST'+i, name:'Demo '+i, participants, language:'js', videoEnabled:true,
        createdAt:new Date(1700000000000+i),visibility:i%2?'public':'private',status:'active'
    })))
    const query=()=>Room.find({visibility:'public',status:'active'})
        .sort({createdAt:-1}).limit(100).select('name language visibility participants videoEnabled status createdAt')
    const {executionStats:s}=await query().explain('executionStats')
    console.log('keys/docs/returned',s.totalKeysExamined,s.totalDocsExamined,s.nReturned)
    await measure('Mongo find (lean)',()=>query().lean())
    server=express().get('/',getPublicRooms).listen(0,'127.0.0.1')
    await once(server,'listening')
    await measure('HTTP controller',async()=>{
        const r=await fetch('http://127.0.0.1:'+server.address().port)
        const {rooms}=await r.json()
        if(rooms?.length!==100||rooms[0].name!=='Demo 3999'||rooms.some(x=>x.participantCount!==30||x.participants||x.roomCode||x.visibility!=='public')) throw Error('Unexpected result')
    })
    const a=new Y.Doc(), b=new Y.Doc()
    const t=a.getText('code')
    t.insert(0,'x'.repeat(100000))
    Y.applyUpdate(b,Y.encodeStateAsUpdate(a))
    a.on('update',u=>Y.applyUpdate(b,u))
    await measure('Yjs in-process',()=>t.insert(50000,'a'))
    if(t.toString()!==b.getText('code').toString()) throw Error('Diverged')
    a.destroy()
    b.destroy()
    global.gc()
    console.log('heap used',process.memoryUsage().heapUsed)
} finally {
    server?.close()
    if(mongoose.connection.name===db) await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
}
