'use strict';

const flavourAxes={
 intensity:'Intensity',sweet:'Sweetness',fruit:'Fruitiness',cool:'Cooling',
 dark:'Dark fruit',cassis:'Cassis',citrus:'Lemon / lime',candy:'Candy',
 banana:'Banana',anise:'Anise',floral:'Floral',spice:'Spice'
};

// Heuristic relative contributions for the stocked liquids, not tasting measurements.
const flavourTraits={
 2:{fruit:1,citrus:.4,sweet:.4,cool:.6},
 3:{cool:1},4:{fruit:.7,dark:.7,anise:1,cool:.4,sweet:.35},5:{spice:1},
 6:{fruit:.6,citrus:1,cool:.8},7:{fruit:1,dark:.35,citrus:.45,sweet:.55},
 8:{fruit:.7,banana:1,candy:1,sweet:1},9:{sweet:1,candy:.7},
 10:{floral:1,candy:.8,sweet:.8},11:{fruit:.5,citrus:1,cool:.7},
 12:{cool:1},13:{fruit:.75,citrus:1},14:{fruit:1,dark:.45,sweet:.45,cool:.6},
 15:{fruit:.7,banana:1,candy:.9,sweet:.9},16:{fruit:1,dark:1,cassis:1,sweet:.5,cool:.35},
 17:{fruit:.45,candy:1,sweet:1}
};

function availableFlavourAxes(amounts){
 const traits=amounts.flatMap(p=>Object.keys(flavourTraits[p.id]??{}));
 return Object.keys(flavourAxes).filter(key=>key==='intensity'||traits.includes(key));
}

function estimateFlavour(amounts,volume){
 const scores=Object.fromEntries(Object.keys(flavourAxes).map(key=>[key,0]));
 for(const part of amounts){
  const ingredient=ingredients[part.id];
  const reference=ingredient.type==='Additive'||ingredient.type==='Aroma concentrate'
   ?ingredient.default:ingredient.soft??45;
  const load=(part.ml/volume*100)/reference*.55;
  scores.intensity+=load;
  for(const [key,weight] of Object.entries(flavourTraits[part.id]??{}))scores[key]+=load*weight;
 }
 for(const key of Object.keys(scores))scores[key]=100*-Math.expm1(-scores[key]);
 return scores;
}

function flavourBottle(original,amounts,locks){
 const used=amounts.reduce((sum,p)=>sum+p.ml,0);
 const size=locks.flexible?used+original.base+original.booster:original.volume;
 if(!Number.isFinite(size)||size<=benchEpsilon)return {size,parts:[],violation:1};
 const settings={...original.settings,exactAmounts:true,nicotineLocked:locks.nicotine,
  boosterPct:locks.nicotine?0:original.booster/size*100};
 const next=amounts.map(({ml,...p})=>{
  const pct=Math.min(100,ml/size*100);
  return {...p,pct,desiredPct:pct};
 });
 const target=original.nicotine;
 const result=calculate(next,target,size,settings);
 const room=size-used;
 const violation=locks.nicotine
  ? Math.max(0,-room,(result.min-target)*size/20,(target-result.max)*size/20)
  : Math.max(0,original.booster-room);
 return {mode:locks.flexible?'flexible':locks.nicotine?'strength':'size',
  name:'Flavour profile',size,parts:next,settings,target,result,violation};
}

function tuneFlavour(original,requested,goals,locks,fixed,preferences){
 const amounts=requested.map(p=>({...p}));
 const starting=requested.map(p=>p.ml);
 const referenceSize=locks.flexible?starting.reduce((sum,ml)=>sum+ml,original.base+original.booster):original.volume;
 const capped=requested.map(p=>Math.max(p.ml/Math.max(benchEpsilon,referenceSize)*100,preferences[p.id]??0));
 const adjustable=amounts.flatMap((p,i)=>!fixed.has(p.id)&&p.ml>0?[i]:[]);
 function inspect(){
  const bottle=flavourBottle(original,amounts,locks);
  const score=estimateFlavour(amounts,Math.max(benchEpsilon,bottle.size));
  const error=Object.entries(goals).reduce((sum,[key,{value,weight}])=>sum+weight*(score[key]-value)**2,0);
  const change=amounts.reduce((sum,p,i)=>sum+Math.abs(p.ml-starting[i]),0);
  const exceeds=adjustable.reduce((sum,i)=>sum+Math.max(0,amounts[i].ml-capped[i]/100*bottle.size),0);
  return {bottle,score,change,rank:[bottle.violation+exceeds,error+.15*100*change/original.volume]};
 }
 let best=inspect();
 for(const step of [.08,.04,.02,.01,.004,.0015,.0005,.00015]){
  for(let pass=0;pass<4;pass++){
   let improved=false;
   for(const i of adjustable){
    const value=amounts[i].ml;
    let next=value;
    for(const direction of [-1,1]){
     amounts[i].ml=Math.max(0,value+direction*step*original.volume);
     const trial=inspect();
     if(trial.rank[0]<best.rank[0]-benchEpsilon||
      Math.abs(trial.rank[0]-best.rank[0])<=benchEpsilon&&trial.rank[1]<best.rank[1]-benchEpsilon){
      best=trial;
      next=amounts[i].ml;
      improved=true;
     }
    }
    amounts[i].ml=next;
   }
   if(!improved)break;
  }
 }
 return {...best,bottle:best.bottle.result?.valid&&best.rank[0]<=benchEpsilon?best.bottle:null};
}

let profilePins=new Set();
let profileDraft=null;
let profileExpanded=false;

function resetFlavourProfile(){
 profilePins.clear();
 profileDraft=null;
}

function profileConstraints(){
 return {flexible:flexibleVolume,nicotine:mixSettings.nicotineLocked};
}

function profileConstraintText(locks){
 return (locks.flexible?'Flexible volume':'Fixed volume')+' · '+(locks.nicotine?'Nicotine locked':'Nicotine may change');
}

function profileCeilings(amounts){
 return Object.fromEntries(amounts.map(p=>[p.id,tasteCeiling(p)]));
}

function activeProfilePins(amounts){
 const keys=availableFlavourAxes(amounts);
 return [...profilePins].filter(key=>keys.includes(key));
}

function keepCharacterBottle(original,amounts){
 const name='Keep the character';
 const keys=activeProfilePins(amounts);
 if(!keys.length)return {mode:'character',name,reason:'Pin a flavour trait on the Flavour Profile card.'};
 const baseline=estimateFlavour(original.amounts,original.volume);
 const goals=Object.fromEntries(keys.map(key=>[key,{value:baseline[key],weight:3}]));
 const fixed=new Set(amounts.filter(p=>{
  const before=original.amounts.find(a=>a.id===p.id);
  return p.locked||Math.abs(p.ml-(before?.ml??0))>benchEpsilon;
 }).map(p=>p.id));
 const locks=profileConstraints();
 const plan=tuneFlavour(original,amounts,goals,locks,fixed,profileCeilings(original.amounts));
 if(!plan.bottle)return {mode:'character',name,reason:'The direct edits and current locks cannot fit together.'};
 const drift=keys.map(key=>profileDifference(key,baseline[key],plan.score[key]));
 const shifts=availableFlavourAxes(amounts).filter(key=>!keys.includes(key))
  .map(key=>({key,change:Math.abs(plan.score[key]-baseline[key])}));
 shifts.sort((a,b)=>b.change-a.change);
 if(shifts[0]?.change>=3){
  const key=shifts[0].key;
  drift.push(profileDifference(key,baseline[key],plan.score[key]));
 }
 return {...plan.bottle,name,mode:'character',flexible:locks.flexible,profileNote:drift.join(' · ')};
}

function profileDifference(key,before,after){
 const delta=Math.round(after)-Math.round(before);
 const label=flavourAxes[key];
 return Math.abs(delta)<=1?label+' held close':label+(delta>0?' up ':' down ')+Math.abs(delta);
}

function profileTargetSummary(key,baseline,target,after,pinned){
 if(pinned)return profileDifference(key,baseline,after);
 const label=flavourAxes[key],start=Math.round(baseline),end=Math.round(after),goal=Math.round(target);
 if(Math.abs(end-goal)<=1)return `${label} ${start} → ${end}`;
 return `${label} ${start} → ${end} (target ${goal})`;
}

function flavourProfileGoals(baseline,targets,pins){
 const goals={};
 if(targets.intensity!==undefined&&baseline.intensity>0){
  // If intensity is the main request, keep the relative flavour contributions close.
  const intensity=Math.min(99.9,targets.intensity);
  const multiplier=Math.log1p(-intensity/100)/Math.log1p(-baseline.intensity/100);
  for(const [key,value] of Object.entries(baseline)){
   if(key==='intensity'||!value)continue;
   const scaled=100*-Math.expm1(multiplier*Math.log1p(-value/100));
   goals[key]={value:scaled,weight:.35};
  }
 }
 for(const key of pins)goals[key]={value:baseline[key],weight:4};
 for(const [key,value] of Object.entries(targets))goals[key]={value,weight:2};
 return goals;
}

function showProfilePlan(original,draft){
 const container=$('#profilePlan');
 const pins=activeProfilePins(original.amounts);
 const goals=flavourProfileGoals(draft.baseline,draft.targets,pins);
 const planning=Object.keys(draft.targets).length>0;
 const plan=planning?tuneFlavour(original,original.amounts,goals,profileConstraints(),
  new Set(original.amounts.filter(p=>p.locked).map(p=>p.id)),profileCeilings(original.amounts)):null;
 $$('[data-profile-result]').forEach(label=>{
  const key=label.dataset.profileResult;
  const actual=Math.round(plan?.score[key]??draft.baseline[key]);
  label.textContent=planning?'Est. '+actual:'';
 });
 if(!planning){container.innerHTML='';return;}
 if(!plan.bottle){container.textContent='No proposal fits the current locks.';return;}
 const {bottle,score}=plan;
 const pinSet=new Set(pins);
 const changes=[...new Set([...Object.keys(draft.targets),...pins])].map(key=>
  profileTargetSummary(key,draft.baseline[key],goals[key].value,score[key],pinSet.has(key)));
 container.innerHTML=`<p class="micro">${benchNumber(bottle.size)} ml · ${formatNicotine(bottle.result.actual)} mg/ml · ${esc(changes.join(' · '))}</p>
  ${benchDiff(bottle.result.rows,original.rows)}
  <div class="actions"><button id="resetProfile" class="secondary">Reset targets</button>
  <button id="applyProfile" class="primary" ${plan.change<=benchEpsilon?'disabled':''}>Apply flavour proposal</button></div>`;
 $('#resetProfile').onclick=()=>{profileDraft=null;renderFlavourProfile(calculate());};
 $('#applyProfile').onclick=()=>{
  profileDraft=null;
  applyBenchOption(bottle);
  $('#profileSummary')?.focus({preventScroll:true});
 };
}

function renderFlavourProfile(result){
 const panel=$('#flavourProfile');
 if(!panel)return;
 const original=captureBench(result);
 if(!original||!original.amounts.some(p=>p.ml>0)){
  panel.innerHTML='<summary id="profileSummary">Flavour Profile</summary><p class="micro">Add a flavour to a valid mix to estimate its profile.</p>';
  return;
 }
 const signature=benchSignature();
 if(profileDraft?.signature!==signature){
  profileDraft={signature,baseline:estimateFlavour(original.amounts,original.volume),targets:{}};
 }
 const draft=profileDraft;
 const axes=availableFlavourAxes(original.amounts);
 panel.open=profileExpanded;
 panel.ontoggle=()=>{profileExpanded=panel.open;};
 panel.innerHTML=`<summary id="profileSummary">Flavour Profile</summary>
  <p class="micro">Estimated from the current recipe. Pin traits for Keep the character, or move a slider to preview a new flavour balance.</p>
  <p class="micro">${profileConstraintText(profileConstraints())}</p>
  <div class="profile-axes">${axes.map(key=>`<div class="profile-axis">
   <label for="profile-${key}">${flavourAxes[key]} <output data-profile-target="${key}">${draft.targets[key]??Math.round(draft.baseline[key])}</output></label>
   <label class="profile-pin"><input type="checkbox" data-profile-pin="${key}" ${profilePins.has(key)?'checked':''}> Pin <span class="sr-only">${flavourAxes[key]}</span></label>
   <input type="range" id="profile-${key}" data-profile-axis="${key}" min="0" max="100" step="1" value="${draft.targets[key]??Math.round(draft.baseline[key])}" ${profilePins.has(key)?'disabled':''}>
   <small data-profile-result="${key}"></small></div>`).join('')}</div>
  <div id="profilePlan" aria-live="polite"></div>`;
 $$('[data-profile-pin]').forEach(input=>input.onchange=()=>{
  const key=input.dataset.profilePin;
  if(input.checked){
   profilePins.add(key);
   delete draft.targets[key];
  }else profilePins.delete(key);
  const slider=$('#profile-'+key);
  slider.disabled=input.checked;
  slider.value=draft.targets[key]??Math.round(draft.baseline[key]);
  $(`[data-profile-target="${key}"]`).textContent=slider.value;
  renderBenchCards();
  showProfilePlan(original,draft);
 });
 $$('[data-profile-axis]').forEach(slider=>slider.oninput=()=>{
  const key=slider.dataset.profileAxis,value=Number(slider.value);
  if(value===Math.round(draft.baseline[key]))delete draft.targets[key];
  else draft.targets[key]=value;
  $(`[data-profile-target="${key}"]`).textContent=slider.value;
  showProfilePlan(original,draft);
 });
 showProfilePlan(original,draft);
}
