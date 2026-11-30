const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={window:{},structuredClone,toast:()=>{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('dist/strength-engine.js','utf8'),ctx);vm.runInContext('let strengthMode=false;',ctx);
vm.runInContext(fs.readFileSync('dist/data.js','utf8'),ctx);
vm.runInContext('const SEED=window.SEED;const ingredients=SEED.ingredients;let parts=[],target=6,volume=10,edited=false;',ctx);
const src=fs.readFileSync('dist/app.js','utf8');
vm.runInContext(src.slice(src.indexOf('function defaultMixSettings('),src.indexOf('function choose(')),ctx);
vm.runInContext('let mixSettings=defaultMixSettings()',ctx);vm.runInContext(src.slice(src.indexOf('function balanceInputs('),src.indexOf('function applyAutomaticBalance(')),ctx);
let checks=0;
for(let recipe=0;recipe<11;recipe++)for(const target of [6,6.5,7,7.5,8])for(const volume of [10,20,30,50,100]){
 vm.runInContext(`parts=structuredClone(SEED.recipes[${recipe}].parts);target=${target};volume=${volume};fit();`,ctx);
 const r=vm.runInContext('calculate()',ctx);assert.ok(r.valid,`recipe ${recipe}, ${target}, ${volume}`);
 assert.ok(Math.abs(r.rows.reduce((a,b)=>a+b.ml,0)-volume)<1e-6);
 assert.ok(Math.abs(r.actual-target)<1e-6);assert.ok(r.rows.every(r=>r.g>=0));checks++;
}
const r=vm.runInContext('parts=structuredClone(SEED.recipes.find(r=>r.name==="Deep Cassis Astaire").parts);target=6;volume=10;calculate()',ctx);
assert.ok(Math.abs(r.booster-.3142857142857143)<1e-10);
assert.ok(Math.abs(r.totalG-11.306)<.001);
assert.equal(vm.runInContext('calculate([{id:2,pct:75,role:"test"}],6,10).valid',ctx),false);
assert.equal(vm.runInContext('calculate([],8,10).actual',ctx),8);
console.log(`${checks} recipe/strength/batch combinations verified; reference weights and infeasible mix checks passed.`);

const setup=code=>vm.runInContext(code,ctx);
setup('parts=[{id:16,pct:50,role:"berry"}];volume=10;target=3;mixSettings={...defaultMixSettings(),baseNic:0};');
assert.equal(setup('calculate().actual'),3);
assert.equal(setup('calculate().booster'),0);
assert.equal(setup('calculate().rows.find(row=>row.id===0).name'),'Neutral base 0 mg/ml');
setup('target=0;fit()');
assert.ok(setup('calculate().valid'));
assert.ok(setup('calculate().actual')<1e-8);
setup('parts=[];target=0;mixSettings.baseNic=6;');
assert.equal(setup('calculate().valid'),false,'a 6 mg/ml base cannot stand in for a nicotine-free base');
setup('mixSettings={nicotineLocked:false,boosterAvailable:true,boosterPct:10,baseNic:0};parts=[{id:16,pct:50,role:"berry"}];');
assert.equal(setup('calculate().actual'),5);
setup('parts[0].pct=25');
assert.equal(setup('calculate().actual'),3.5);
assert.equal(setup('calculate().booster'),1);
setup('mixSettings.boosterAvailable=false');
assert.equal(setup('calculate().actual'),1.5);
assert.equal(setup('calculate().booster'),0);
setup('mixSettings.nicotineLocked=true;target=2');
assert.equal(setup('calculate().valid'),false);
setup('target=1.5');
assert.equal(setup('calculate().actual'),1.5);
console.log('Zero and sub-6 targets, manual booster, live nicotine and no-booster calculations passed.');

// All three bottles must evaluate the same ml changes against one original.
ctx.matchMedia=()=>({addEventListener(){}});
vm.runInContext(fs.readFileSync('dist/mixing-bench.js','utf8'),ctx);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
setup(`
 parts=[{id:16,pct:30,role:'berry'},{id:17,pct:5,role:'candy'},{id:3,pct:0,role:'cooling'}];
 volume=10;target=6;mixSettings=defaultMixSettings();
 const original=captureBench();
 const trial=original.amounts.map(p=>({...p,ml:p.ml+(p.id===3?.1:p.id===17?2:0)}));
 const comparison=compareBench(original,trial);
`);
const [flexible,fixed,locked]=setup('comparison');
near(flexible.size,12.1);
near(fixed.size,10);
near(locked.size,10);
const ml=(b,id)=>b.result.rows.find(r=>r.id===id)?.ml??0;
const baseline=setup('original');
for(const bottle of [flexible,fixed,locked]){
 near(ml(bottle,16),3);
 near(ml(bottle,17),2.5);
 near(ml(bottle,3),.1);
 near(bottle.result.rows.reduce((sum,r)=>sum+r.ml,0),bottle.size);
 assert(bottle.result.rows.every(r=>r.ml>=0));
}
near(flexible.result.base,baseline.base);
near(flexible.result.booster,baseline.booster);
near(fixed.result.base,baseline.base-2.1);
near(fixed.result.booster,baseline.booster);
near(locked.result.actual,baseline.nicotine);
assert.notEqual(flexible.result.actual,locked.result.actual);
assert.notEqual(fixed.result.actual,locked.result.actual);

setup(`
 const fullComparison=compareBench(original,trial.map(p=>p.id===17?{...p,ml:20}:p));
 target=3;mixSettings={...defaultMixSettings(),baseNic:0,boosterAvailable:false};
 parts=[{id:16,pct:50,role:'berry'},{id:17,pct:0,role:'candy'}];
 const noBooster=captureBench();
 const impossible=compareBench(noBooster,noBooster.amounts.map(p=>p.id===16?{...p,ml:7}:p));
`);
assert(setup('fullComparison[0].result.valid'));
assert(!setup('fullComparison[1].result||fullComparison[2].result'));
assert(setup('impossible[1].result.valid'));
assert(!setup('impossible[2].result'));
near(setup('impossible[1].result.actual'),4.2);
console.log('Bench volume, nicotine and ingredient locks, no-booster limits, and infeasible fixed bottles verified.');

setup(`
 const selected={id:'draft-regression'};
 function renderBenchCards(){}
 benchEditing=true;
 getBenchSession();
 benchSession.amounts[1].ml=1;
 updateBenchChanges(benchSession);
 setBenchIngredientLock(1,true);
`);
assert.equal(setup('benchSession.amounts[1].ml'),1);
assert.equal(setup('benchSession.amounts[1].locked'),true);
assert.equal(setup('!!parts[1].locked'),false,'the preview lock applies only with the draft');
setup('mixSettings.nicotineLocked=false;getBenchSession(calculate(),true);');
assert.equal(setup('benchSession.amounts[1].ml'),1);
assert.equal(setup('benchSession.amounts[1].locked'),true);
assert.equal(setup('benchSession.changed'),true);
console.log('Staged volumes survive ingredient and nicotine lock changes.');

vm.runInContext(src.slice(src.indexOf('function scaleReading('),src.indexOf('function belowScaleText(')),ctx);
assert.equal(setup('scaleReading(.18,1)'),.2);
assert.equal(setup('scaleReading(.15,1)'),.2);
assert.equal(setup('scaleReading(.1,1)'),.1);
assert.equal(setup('scaleReading(.04,1)'),null);
assert.equal(setup('scaleReading(.09,1)'),null);
assert.equal(setup('scaleReading(.04,2)'),.04);
assert.equal(setup('scaleReading(.001,3)'),.001);
assert.equal(setup('scaleReading(.0004,3)'),null);
near(setup('flexibleIngredientMl(2,9.8,.1)'),.2);
near(setup('flexibleIngredientMl(20,12,3)'),3);
assert.equal(setup('flexibleIngredientMl(100,12,3)'),null);
assert.equal(setup('flexibleIngredientMl(100,0,3)'),3);
assert.equal(setup('flexibleIngredientMl(0,12,3)'),0);
console.log('Scale increments and flexible-bottle percentage conversions verified.');

vm.runInContext(fs.readFileSync('dist/scale-rounding.js','utf8'),ctx);
setup(`function completeScaleSearch(...args){
 const search=scaleRoundSearch(...args);
 let step;
 do{step=search.next();}while(!step.done);
 return step.value;
}`);
assert.deepEqual(Array.from(setup('scaleTicks(.18,10)')),[1,2]);
assert.deepEqual(Array.from(setup('scaleTicks(.2,10)')),[2]);
setup(`
 parts=[{id:16,pct:30,role:'berry'},{id:17,pct:5,role:'candy'},{id:12,pct:.24,role:'cooling',locked:true}];
 volume=10;target=6;mixSettings=defaultMixSettings();
 const roundOriginal=captureBench();
 const coarsePlans=completeScaleSearch(roundOriginal,1,true,true);
`);
const plans=setup('coarsePlans');
assert(plans.length>=1);
for(const plan of plans){
 const old=setup('roundOriginal');
 assert(plan.size>0&&Math.abs(plan.size-old.volume)<.6);
 assert(plan.baseGrams>=0&&plan.boosterGrams>=0);
 near(plan.baseGrams*10,Math.round(plan.baseGrams*10));
 near(plan.boosterGrams*10,Math.round(plan.boosterGrams*10));
 assert(plan.ticks.every(Number.isInteger));
 assert(plan.ticks[2]===0,'the small additive cannot round up past the ingredient cap');
 if(plan.label.startsWith('Keep volume'))assert.equal(plan.size.toFixed(3),old.volume.toFixed(3));
 if(plan.label.includes('Keep nicotine'))assert.equal(plan.actual.toFixed(3),old.nicotine.toFixed(3));
}
setup(`
 parts=[];mixSettings={...defaultMixSettings(),boosterAvailable:false};
 volume=5/ingredients[0].density;target=6;
 const exactlyMeasurable=completeScaleSearch(captureBench(),1,true,true);
`);
assert.equal(setup('exactlyMeasurable.length'),1);
assert.equal(setup('exactlyMeasurable[0].label'),'Keep volume and nicotine');
near(setup('exactlyMeasurable[0].baseGrams'),5);
assert.equal(setup('exactlyMeasurable[0].boosterGrams'),0);
console.log('Nearby scale plans preserve attainable targets, respect ingredient caps, and handle no-booster recipes.');

setup(`
 parts=ingredients.slice(2).map(i=>({id:i.id,pct:Math.min(i.max,.9)*.81,role:'flavour'}));
 volume=20;target=6;mixSettings=defaultMixSettings();
 const fullBatch=captureBench();
 const fullSearch=scaleRoundSearch(fullBatch,1,true,true);
`);
assert.equal(setup('fullBatch.amounts.length'),16);
assert.equal(setup('fullSearch.next().done'),false,'large batches yield control before completion');
assert(setup('completeScaleSearch(fullBatch,1,true,true).length')>0);
ctx.validBatchVolume=value=>Number.isFinite(value)&&value>0;
assert.equal(setup('recipeBatchVolume({volume:10,mixSettings:{batchVolume:9.96}})'),9.96);
assert.equal(setup('recipeBatchVolume({volume:10})'),10);
assert.equal(setup('recipeBatchVolume({volume:10,mixSettings:{batchVolume:-1}})'),10);
console.log('16-flavour search yields control and saved batch volumes use the current recipe settings.');

vm.runInContext(fs.readFileSync('dist/flavour-profile.js','utf8'),ctx);
setup(`
 parts=[{id:16,pct:30,role:'berry'},{id:17,pct:15,role:'candy'},{id:3,pct:1,role:'cool',locked:true}];
 volume=10;target=6;mixSettings=defaultMixSettings();
 const originalProfile=captureBench();
 const oldProfile=estimateFlavour(originalProfile.amounts,10);
 const lessSweet=tuneFlavour(originalProfile,originalProfile.amounts,{sweet:{value:oldProfile.sweet-10,weight:3}},
  {flexible:false,nicotine:true},new Set([3]),{16:50,17:35,3:2});
 const trialAmounts=originalProfile.amounts.map(p=>({...p,ml:p.ml+(p.id===17?.6:0)}));
 const character=tuneFlavour(originalProfile,trialAmounts,{cassis:{value:oldProfile.cassis,weight:4}},
  {flexible:true,nicotine:true},new Set([17,3]),{16:50,17:35,3:2});
`);
assert(setup('lessSweet.bottle.result.valid'));
assert(setup('lessSweet.score.sweet<oldProfile.sweet-3'));
near(setup('lessSweet.bottle.result.actual'),6);
near(setup('lessSweet.bottle.result.rows.find(r=>r.id===3).ml'),.1);
assert(setup('character.bottle.result.valid'));
near(setup('character.bottle.result.actual'),6);
near(setup('character.bottle.result.rows.find(r=>r.id===17).ml'),2.1);
assert(setup('Math.abs(character.score.cassis-oldProfile.cassis)<Math.abs(estimateFlavour(trialAmounts,10.6).cassis-oldProfile.cassis)'));
assert(setup('character.bottle.parts.find(p=>p.id===16).pct<=50'));
assert(setup('compareBench(originalProfile,originalProfile.amounts.map(p=>p.id===3?{...p,ml:.3}:p))[0].result.rows.find(r=>r.id===3).pct>2'));
assert.equal(setup('tasteReference(ingredients[3])'),2);
assert(setup('flavourProfileGoals(oldProfile,{intensity:oldProfile.intensity/2},["cool"]).cassis.value<oldProfile.cassis'));
console.log('Flavour proposals respect nicotine and ingredient locks, retain pinned character, and allow manual taste overrides.');
