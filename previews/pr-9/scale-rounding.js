'use strict';

const roundEpsilon=1e-8;

function scaleTicks(grams,factor){
 const ticks=grams*factor;
 const nearest=Math.round(ticks);
 if(Math.abs(ticks-nearest)<roundEpsilon)return [nearest];
 return [Math.floor(ticks),Math.ceil(ticks)];
}

function roundDisplayMatch(a,b){
 return a.toFixed(3)===b.toFixed(3);
}

function* scaleRoundSearch(original,precision,keepVolume,keepNicotine){
 const factor=10**precision;
 const {settings,amounts}=original;
 const formulations=amounts.map(part=>{
  const ingredient=StrengthEngine.effective(part,ingredients);
  const old=part.ml*ingredient.density;
  return {part,ingredient,old,ceiling:Math.max(ingredients[part.id].max,part.pct),ticks:scaleTicks(old,factor)};
 });
 const baseIngredient=ingredients[0],boosterIngredient=ingredients[1];
 const baseNic=settings.baseNic,boosterNic=boosterIngredient.nic;
 const baseDensity=baseIngredient.density,boosterDensity=boosterIngredient.density;
 const originalBase=original.base*baseDensity,originalBooster=original.booster*boosterDensity;
 const driftLimit=(2/baseDensity+2/boosterDensity+
  formulations.reduce((sum,row)=>sum+(row.ticks.length>1?1/row.ingredient.density:0),0))/factor;
 const best={both:null,volume:null,nicotine:null,nearest:null};
 const trial=Array(formulations.length);
 const chosenMl=Array(formulations.length);
 const restricted=formulations.flatMap(({ceiling},i)=>ceiling<100?[i]:[]);

 function consider(used,nicotine,flavourChange,baseTicks,boosterTicks){
  if(baseTicks<0||boosterTicks<0||(!settings.boosterAvailable&&boosterTicks))return;
  const baseGrams=baseTicks/factor,boosterGrams=boosterTicks/factor;
  const base=baseGrams/baseDensity,booster=boosterGrams/boosterDensity;
  const size=used+base+booster;
  if(size<=roundEpsilon||Math.abs(size-original.volume)>driftLimit+roundEpsilon)return;
  for(const i of restricted){
   if(chosenMl[i]*100>formulations[i].ceiling*size+roundEpsilon)return;
  }
  const actual=(nicotine+base*baseNic+booster*boosterNic)/size;
  const sizeDelta=Math.abs(size-original.volume);
  const nicDelta=Math.abs(actual-original.nicotine);
  const volumeMatch=sizeDelta<.001&&roundDisplayMatch(size,original.volume);
  const nicotineMatch=nicDelta<.001&&roundDisplayMatch(actual,original.nicotine);
  const change=flavourChange+Math.abs(baseGrams-originalBase)+Math.abs(boosterGrams-originalBooster);
  function tryPlan(key,priority){
   const current=best[key];
   if(current&&(priority>current.priority+roundEpsilon||
    (Math.abs(priority-current.priority)<=roundEpsilon&&change>=current.change-roundEpsilon)))return;
   best[key]={priority,change,size,actual,volumeMatch,nicotineMatch,base,booster,baseGrams,boosterGrams,ticks:trial.slice()};
  }
  if(keepVolume&&volumeMatch&&keepNicotine&&nicotineMatch)tryPlan('both',0);
  if(keepVolume)tryPlan('volume',volumeMatch?0:sizeDelta);
  if(keepNicotine)tryPlan('nicotine',nicotineMatch?0:nicDelta);
  tryPlan('nearest',0);
 }

 function finish(used,nicotine,flavourChange){
  const volumeRoom=original.volume-used;
  const nicotineRoom=original.nicotine*used-nicotine;
  const baseEffect=baseNic-original.nicotine,boosterEffect=boosterNic-original.nicotine;
  function around(base,booster){
   for(const baseTick of scaleTicks(Math.max(0,base),factor)){
    for(const boosterTick of scaleTicks(Math.max(0,booster),factor)){
     consider(used,nicotine,flavourChange,baseTick,boosterTick);
    }
   }
  }
  around(originalBase,originalBooster);

  // The continuous solution points us to nearby grid readings for both targets.
  const idealBooster=settings.boosterAvailable
   ?Math.max(0,Math.min(volumeRoom,(nicotineRoom-baseEffect*volumeRoom)/(boosterNic-baseNic)))
   :0;
  if(keepVolume||keepNicotine)around((volumeRoom-idealBooster)*baseDensity,idealBooster*boosterDensity);

  // Search along each requested constraint at nearby booster readings. Try the
  // original booster as well as the reading around the two-target solution.
  const boosterTicks=new Set([0,...scaleTicks(idealBooster*boosterDensity,factor)]);
  if(settings.boosterAvailable){
   for(const start of [...boosterTicks,...scaleTicks(originalBooster,factor)]){
    for(let offset=-2;offset<=2;offset++)if(start+offset>=0)boosterTicks.add(start+offset);
   }
  }
  for(const tick of boosterTicks){
   const ml=tick/factor/boosterDensity;
   if(keepVolume)around((volumeRoom-ml)*baseDensity,tick/factor);
   if(keepNicotine&&Math.abs(baseEffect)>roundEpsilon)around((nicotineRoom-boosterEffect*ml)/baseEffect*baseDensity,tick/factor);
  }
  if(keepNicotine&&settings.boosterAvailable&&Math.abs(boosterEffect)>roundEpsilon){
   for(const base of [0,originalBase,Math.max(0,volumeRoom-idealBooster)*baseDensity]){
    around(base,(nicotineRoom-baseEffect*base/baseDensity)/boosterEffect*boosterDensity);
   }
  }
 }

 let combinations=0;
 function* visit(index,used,nicotine,change){
  if(index===formulations.length){
   finish(used,nicotine,change);
   if(++combinations%32===0)yield;
   return;
  }
  const {ingredient,old,ticks}=formulations[index];
  for(const tick of ticks){
   const grams=tick/factor;
   const ml=grams/ingredient.density;
   trial[index]=tick;
   chosenMl[index]=ml;
   yield* visit(index+1,used+ml,nicotine+ml*ingredient.nic,change+Math.abs(grams-old));
  }
 }
 yield* visit(0,0,0,0);

 if(best.both)return [{...best.both,label:'Keep volume and nicotine'}];
 const choices=[];
 const add=(plan,label)=>{
  if(!plan)return;
  if(choices.some(other=>other.baseGrams===plan.baseGrams&&other.boosterGrams===plan.boosterGrams&&
   other.ticks.every((tick,i)=>tick===plan.ticks[i])))return;
  choices.push({...plan,label});
 };
 if(keepVolume)add(best.volume,best.volume?.volumeMatch?'Keep volume':'Closest to target volume');
 if(keepNicotine)add(best.nicotine,best.nicotine?.nicotineMatch?'Keep nicotine':'Closest to target nicotine');
 if(!choices.length||(keepVolume!==keepNicotine&&!choices.some(p=>keepVolume?p.volumeMatch:p.nicotineMatch))){
  add(best.nearest,'Smallest weight changes');
 }
 return choices;
}

async function scaleRoundPlans(original,precision,keepVolume,keepNicotine,stillOpen){
 const search=scaleRoundSearch(original,precision,keepVolume,keepNicotine);
 while(stillOpen()){
  await new Promise(resolve=>setTimeout(resolve,0));
  if(!stillOpen())return null;
  const deadline=performance.now()+8;
  do{
   const step=search.next();
   if(step.done)return step.value;
  }while(performance.now()<deadline);
 }
 return null;
}

function applyScaleRound(plan,original,precision,keepVolume,keepNicotine){
 const factor=10**precision;
 const next=original.amounts.map(({ml,...p},i)=>{
  const density=StrengthEngine.effective(p,ingredients).density;
  const pct=Math.min(100,plan.ticks[i]/factor/density/plan.size*100);
  return {...p,pct,desiredPct:pct};
 });
 const settings={
  ...original.settings,exactAmounts:true,nicotineLocked:keepNicotine&&plan.nicotineMatch,
  boosterPct:plan.booster/plan.size*100
 };
 const rounded=calculate(next,plan.actual,plan.size,settings);
 if(!rounded.valid||rounded.rows.some(r=>Math.abs(r.g*factor-Math.round(r.g*factor))>1e-6)){
  toast('Could not apply this scale plan.');return;
 }
 installBenchResult({
  mode:!keepVolume||!plan.volumeMatch?'flexible':'size',
  size:plan.size,parts:next,settings,result:rounded,target:plan.actual
 });
 resetBenchDraft();
 $('#modal').close();
 renderParts();
 renderWeights();
 $('#roundToScale')?.focus({preventScroll:true});
 toast('Rounded weights applied. Save the recipe to keep them.');
}

async function roundToScale(){
 if(benchEditing&&benchSession?.changed){
  toast('Apply or discard the comparison before rounding the recipe.');
  return;
 }
 const original=captureBench();
 if(!original||mixingUnit!=='g')return;
 const precision=weightPrecision,keepVolume=!flexibleVolume,keepNicotine=mixSettings.nicotineLocked;
 const modal=$('#modal');
 openModal(`<h2>Round to my scale</h2><p id="roundSearch" role="status">Finding nearby scale readings…</p>
  <div class="actions"><button id="cancelRound" class="secondary">Cancel</button></div>`);
 const searchStatus=$('#roundSearch');
 const stillOpen=()=>modal.open&&searchStatus.isConnected;
 $('#cancelRound').onclick=()=>modal.close();
 $('#cancelRound').focus();
 const plans=await scaleRoundPlans(original,precision,keepVolume,keepNicotine,stillOpen);
 if(!plans||!stillOpen())return;
 const factor=10**precision;
 const rows=[
  ...original.amounts.map((p,i)=>{
   const ingredient=StrengthEngine.effective(p,ingredients);
   return {name:ingredient.name,before:p.ml*ingredient.density,locked:p.locked,grams:plan=>plan.ticks[i]/factor};
  }),
  {name:'Plain base',before:original.base*ingredients[0].density,grams:plan=>plan.baseGrams},
  {name:'Nicotine booster',before:original.booster*ingredients[1].density,grams:plan=>plan.boosterGrams}
 ];
 const markup=plans.map((plan,index)=>{
  const changes=rows.filter(row=>row.before>roundEpsilon||row.grams(plan)>0);
  const released=[
   keepVolume&&!plan.volumeMatch?'Volume':null,
   keepNicotine&&!plan.nicotineMatch?'Nicotine':null
  ].filter(Boolean);
  return `<section class="round-plan"><h3>${plan.label}</h3>
   <p>${benchNumber(plan.size)} ml · ${formatNicotine(plan.actual)} mg/ml</p>
   ${released.length?`<p class="micro">Unlocks ${released.join(' and ').toLowerCase()} when applied.</p>`:''}
   <ul>${changes.map(row=>{
    const grams=row.grams(plan),changed=Math.abs(row.before-grams)>1e-6;
    const note=!grams?' · rounds to zero':row.locked&&changed?' · locked amount changes to fit the scale':'';
    const afterText=grams.toFixed(precision);
    const beforeText=precision>=3&&changed&&estimatedGrams(row.before)===afterText?row.before.toFixed(4):estimatedGrams(row.before);
    const readout=changed?`${beforeText} → ${afterText} g`:`${afterText} g`;
    return `<li><span>${esc(row.name)}${note}</span><strong>${readout}</strong></li>`;
   }).join('')}</ul>
   <button class="primary" data-round-apply="${index}">Apply these weights</button></section>`;
 }).join('');
 const bothMissed=keepVolume&&keepNicotine&&!(plans[0]?.volumeMatch&&plans[0]?.nicotineMatch);
 openModal(`<h2>Round to my scale</h2>
  <p>${(1/factor).toFixed(precision)} g increments · Current mix ${benchNumber(original.volume)} ml · ${formatNicotine(original.nicotine)} mg/ml</p>
  ${plans.length?`${bothMissed?'<p>No nearby set of weights keeps both targets at this scale precision.</p>':''}<div class="round-plans">${markup}</div>`:'<p>No nearby scale readings fit the current ingredient limits.</p>'}
  <div class="actions"><button id="cancelRound" class="secondary">Cancel</button></div>`);
 $('#cancelRound').onclick=()=>$('#modal').close();
 $('#cancelRound').focus();
 $$('[data-round-apply]').forEach(button=>button.onclick=()=>{
  applyScaleRound(plans[+button.dataset.roundApply],original,precision,keepVolume,keepNicotine);
 });
}
