import {test} from "node:test";
import assert from "node:assert/strict";
import {makeProject,validate,total,atTime,ease} from "../studio/engine.mjs";
test("director creates valid timed layers",()=>{const p=makeProject("Design bleu",{brand:"5DESIGN",duration:28,lines:["Intro","Style","Brief","Fin"]});assert.equal(total(p),28);assert.equal(p.scenes.length,4);assert.equal(p.accent,"#3994ff");assert.equal(validate(p),p);assert.equal(atTime(p,7).index,1);assert.equal(atTime(p,28).index,3)});
test("invalid projects rejected",()=>{const p=makeProject();p.scenes[0].layers[0].end=100;assert.throws(()=>validate(p));assert.throws(()=>validate({}));});
test("ease endpoints and monotonic smooth",()=>{assert.equal(ease(0),0);assert.equal(ease(1),1);assert.ok(ease(.2)<ease(.8))});
test("JSON roundtrip",()=>{const p=makeProject("test");assert.deepEqual(validate(JSON.parse(JSON.stringify(p))),p)});
