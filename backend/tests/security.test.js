import sharp from "sharp";
import {validSlide} from "../services/slideImage.js";
import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {validateProduction} from "../config/security.js";
import {resetMinutes} from "../utils/generateResetToken.js";
import generate from "../utils/generateToken.js";

test("slide validation checks decoded images",async()=>{
    const buffer = await sharp({create:{width:8,height:8,channels:3,background:"white"}}).jpeg().toBuffer();
    const prefix="data:image/jpeg;base64,";
    assert.equal(await validSlide(prefix+buffer.toString("base64")),true);
    assert.equal(await validSlide(prefix+buffer.subarray(0,16).toString("base64")),false);
    assert.equal(await validSlide(prefix+"A".repeat(460000)),false);
});

test("production policy and reset windows",()=>{
    const env={NODE_ENV:"production", CLIENT_URL:"https://app.example.invalid", JWT_SECRET:randomUUID(),
        SESSION_SECRET:randomUUID(), MONGO_URI:"mongodb://localhost/test", GOOGLE_CLIENT_ID:"test",
        GOOGLE_CLIENT_SECRET:"test", GOOGLE_CALLBACK_URL:"https://app.example.invalid/callback"};
    validateProduction(env);
    assert.throws(() => validateProduction({...env, COMPOSE_PROFILES:"local"}));
    assert.throws(()=>validateProduction({...env,SESSION_SECRET:env.JWT_SECRET}));
    assert.throws(()=>validateProduction({...env,CLIENT_URL:"http://app.example.invalid"}));
    process.env.RESET_PASSWORD_EXPIRES_IN="0";
    assert.equal(resetMinutes(),15);
});

test("HTTP request boundaries, origin, errors and throttling",async t=>{
    const origin="http://localhost:5173";
    Object.assign(process.env,{CLIENT_URL:origin, SESSION_SECRET:randomUUID(), JWT_SECRET:randomUUID(),
        GOOGLE_CLIENT_ID:"test",GOOGLE_CLIENT_SECRET:"test",NODE_ENV:"test"});
    const user={_id:"012345678901234567890123"};
    const response={cookie(){}};
    assert.notEqual(generate(response,user),generate(response,user));
    const app=(await import("../app.js")).default;
    const server=app.listen(0,"127.0.0.1");
    t.after(()=>server.close());
    await new Promise(resolve=>server.once("listening",resolve));
    const url="http://127.0.0.1:"+server.address().port+"/api/";
    const post=(body,source=origin)=>fetch(url+"auth/login",{method:"POST",body,
        headers:{"Content-Type":"application/json",Origin:source}});
    const health=await fetch(url+"health");
    assert.equal(health.status, 503);
    assert.equal((await health.json()).mongo, "unavailable");
    assert.equal(health.headers.get("x-content-type-options"),"nosniff");
    assert.equal(health.headers.get("x-powered-by"),null);
    assert.equal((await fetch(url+"auth/me")).status,401);
    assert.equal((await post("{}","https://other.invalid")).status,403);
    assert.equal((await post("{}","null")).status,403);
    assert.equal((await post(JSON.stringify({nested:{$field:true}}))).status,400);
    assert.equal((await post(JSON.stringify("a".repeat(524289)))).status,413);
    const invalid=await post("{");
    assert.equal(invalid.status,400);
    assert.deepEqual(await invalid.json(),{message:"Invalid request body"});
    assert.equal(invalid.headers.get("access-control-allow-origin"),origin);
    for(let n=0;n<10;n++) assert.equal((await post("{}")).status,400);
    assert.equal((await post("{}")).status,429);
});
