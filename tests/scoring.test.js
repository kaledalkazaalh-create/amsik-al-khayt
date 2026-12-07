"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
require("../data.js");
require("../scoring.js");
const {fields,preference}=ThreadData;
const {items,byId,validOrder,validRating,order,score}=ThreadScoring;
const ratings=(fn, choice=preference.choices.length)=>Object.fromEntries(
  items.map(item=>[item.id,item.id === preference.id ? choice : fn(item)])
);

assert.equal(fields.length,7);
assert.equal(items.length,15);
assert.ok(fields.every(field=>field.activities.length===2 && field.jobs.length>=5 && field.jobs.length<=10 && field.skills.length===4));
assert.equal(preference.choices.length,fields.length+1);
for (const field of fields) {
  const report=score(ratings(item=>item.field===field.id?5:2));
  assert.equal(report.suggestions[0].id,field.id);
  assert.equal(report.suggestions[0].average,5);
  assert.equal(report.suggestions[0].reasons.length,2);
  assert.equal(report.status,null);
}
assert.equal(score(ratings(()=>3,7)).status,"unclear");
const tied=score(ratings(()=>4,7));
assert.equal(tied.status,"close");
assert.equal(tied.preferred,"community");
assert.deepEqual(tied.suggestions.map(field=>field.id),["community","analytics"]);
const close=score(ratings(item=>item.field==="analytics"?5:item.id==="search-0"?5:item.id==="search-1"?4:2,2));
assert.equal(close.status,"close");
assert.deepEqual(close.suggestions.map(field=>field.id),["analytics","search"]);
assert.equal(validRating(8,preference.id),true);
assert.equal(validRating(8,items[0].id),false);
assert.throws(()=>score({}),TypeError);
assert.throws(()=>score(ratings(item=>item.id===items[0].id?6:3)),TypeError);
assert.throws(()=>score(ratings(()=>3,9)),TypeError);
assert.ok(validOrder(order(()=>0)));

for (let trial=0;trial<100;trial++) {
  const ids=order();
  assert.ok(validOrder(ids));
  const categories=ids.slice(0,-1).map(id=>byId.get(id).field);
  assert.ok(categories.every((field,i)=>!i||field!==categories[i-1]));
  for(let i=0;i<14;i+=7) assert.equal(new Set(categories.slice(i,i+7)).size,7);
  assert.equal(ids.at(-1),preference.id);
}

const luminance=color=>color.slice(1).match(/../g).map(hex=>parseInt(hex,16)/255)
  .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);return(values[0]+.05)/(values[1]+.05)};
for(const {name,color,tint} of fields) {
  for(const background of [tint,"#ffffff","#f0e5d1","#f3f2f0"])
    assert.ok(contrast(color,background)>=4.5,`${name} contrast against ${background}`);
}
for(const page of ["index.html","play.html","print.html"]) {
  const html=fs.readFileSync(path.join(__dirname,"..",page),"utf8");
  assert.match(html,/lang="ar"\s+dir="rtl"/);
  assert.match(html,/<link rel="icon" href="data:,">/);
  assert.doesNotMatch(html,/سنافر|السنافر|RIASEC|ICR/);
}
const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
assert.match(app,/canvas\.width\s*=\s*1080/);
assert.match(app,/canvas\.height\s*=\s*1920/);
console.log("PASS: 15 questions, two scored tasks per field, final preference, ranking/status, balanced order and contrast.");
console.log(fields.map(({id,color,tint})=>`${id}=${contrast(color,tint).toFixed(2)}`).join(", "));
