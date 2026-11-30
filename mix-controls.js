'use strict';

function formatNicotine(value){
 return value==null?'—':String(+value.toFixed(3));
}

function mixConflict(result){
 if(result.used>volume+1e-8)return 'The flavour amounts exceed the bottle volume.';
 if(!mixSettings.nicotineLocked)return 'Reduce the booster or flavour amounts to fit the bottle.';
 if(Math.abs(result.min-result.max)<1e-8){
  return 'With the current ingredients and no booster, this blend is '+formatNicotine(result.min)+' mg/ml.';
 }
 return 'With these amounts and this base, the achievable range is '+formatNicotine(result.min)+'–'+formatNicotine(result.max)+' mg/ml.';
}

function bindNicotineControls(){
 $('#target').oninput=e=>{
  strengthUndo=null;
  target=+e.target.value;
  if(fit()){renderParts();toast('Unlocked flavour amounts adjusted to keep your nicotine target.');}
  renderWeights();
 };
 $('#nicotineLock').onchange=e=>{
  const current=calculate();
  if(!e.target.checked&&mixSettings.boosterAvailable&&current.valid){
   mixSettings.boosterPct=current.booster/volume*100;
  }
  if(e.target.checked&&current.valid)target=current.actual;
  mixSettings.nicotineLocked=e.target.checked;
  strengthUndo=null;
  renderWeights();
 };
 $('#baseNic').onchange=e=>{
  mixSettings.baseNic=+e.target.value;
  strengthUndo=null;
  renderWeights();
 };
}

function renderNicotineControls(result){
 const {nicotineLocked,boosterAvailable,baseNic}=mixSettings;
 const input=$('#target');
 input.disabled=!nicotineLocked;
 input.max=Math.max(8,Math.ceil(nicotineLocked?target:result.actual??0));
 const displayed=nicotineLocked?target:result.actual??0;
 input.step=Math.abs(displayed*2-Math.round(displayed*2))>1e-8?'any':'0.5';
 input.value=nicotineLocked?target:result.actual??0;
 $('#targetText').textContent=formatNicotine(nicotineLocked?target:result.actual);
 $('#nicotineLock').checked=nicotineLocked;
 $('#baseNic').value=baseNic;
 const slot=$('#boosterSlot');
 if(!boosterAvailable){
  if(slot.dataset.mode!=='off'){
   slot.dataset.mode='off';
   slot.innerHTML='<button id="restoreBooster" class="mini-button">＋ Add booster back</button>';
   $('#restoreBooster').onclick=()=>{
    mixSettings.boosterAvailable=true;
    mixSettings.boosterPct=0;
    strengthUndo=null;
    renderWeights();
   };
  }
  return;
 }
 const mode=nicotineLocked?'auto':'manual';
 if(slot.dataset.mode!==mode){
  slot.dataset.mode=mode;
  slot.innerHTML=`<div class="ingredient-row"><div>${artTag(flavourArt[1],'mini-art','Booster illustration')}<h3>${ingredientLink(1)}</h3><small id="boosterDetail"></small></div><label class="percent"><input id="boosterPct" class="number" type="number" min="0" step="any" aria-label="Booster percentage" ${nicotineLocked?'readonly':''}> %</label><button id="removeBooster" class="remove" aria-label="Remove booster">×</button><div class="slider-wrap" ${nicotineLocked?'hidden':''}><input id="boosterRange" type="range" min="0" step="any" aria-label="Booster amount"></div></div>`;
  $('#removeBooster').onclick=removeBooster;
  const change=e=>{
   const pct=Number(e.target.value);
   if(!Number.isFinite(pct))return;
   mixSettings.boosterPct=Math.max(0,Math.min(+e.target.max,pct));
   renderWeights();
  };
  $('#boosterPct').onchange=change;
  $('#boosterRange').oninput=change;
 }
 const pct=nicotineLocked?(result.valid?result.booster/volume*100:null):mixSettings.boosterPct;
 const max=Math.max(0,100-result.used/volume*100);
 $('#boosterPct').max=max;
 $('#boosterPct').value=pct==null?'':+pct.toFixed(3);
 $('#boosterRange').max=max;
 $('#boosterRange').value=pct??0;
 $('#boosterDetail').textContent=nicotineLocked
  ? (result.valid?'Automatically balanced · '+result.booster.toFixed(3)+' ml':'Automatic amount unavailable')
  : 'Manual amount · '+(volume*pct/100).toFixed(3)+' ml';
}

function rebalanceWithoutBooster(ps=parts,t=target,settings=mixSettings){
 const off={...settings,nicotineLocked:true,boosterAvailable:false,boosterPct:0};
 const next=ps.map(({balanceBasePct,...p})=>({...p}));
 const original=calculate(next,t,volume,off);
 if(original.valid)return next;
 let gap=(t-original.min)*100;
 let room=100-next.reduce((sum,p)=>sum+p.pct,0);
 if(room<=0)return null;
 const candidates=next.filter(p=>!p.locked)
  .map(p=>({p,effect:StrengthEngine.effective(p,ingredients).nic-off.baseNic}))
  .filter(({effect})=>effect*gap>0)
  .sort((a,b)=>Math.abs(b.effect)-Math.abs(a.effect));
 for(const {p,effect} of candidates){
  const added=Math.max(0,Math.min(gap/effect,room,tasteCeiling(p)-p.pct));
  p.pct+=added;
  if(added>0){p.locked=true;p.desiredPct=p.pct;}
  room-=added;
  gap-=added*effect;
  if(calculate(next,t,volume,off).valid)return next;
 }
 return null;
}

function removeBooster(){
 const off={...mixSettings,boosterAvailable:false,boosterPct:0};
 const current=parts.map(({balanceBasePct,...p})=>p);
 const commit=(settings,newParts=current)=>{
  mixSettings=settings;
  parts=newParts;
  strengthUndo=null;
  edited=true;
  if($('#modal').open)$('#modal').close();
  renderParts();
  renderWeights();
 };
 if(!off.nicotineLocked||calculate(current,target,volume,off).valid){commit(off);return;}
 const plan=rebalanceWithoutBooster();
 const unlocked={...off,nicotineLocked:false};
 const result=calculate(current,target,volume,unlocked);
 const changes=plan?.filter((p,n)=>p.pct>current[n].pct+1e-8)||[];
 openModal(`<h2>Remove the booster?</h2><p>With the current flavour amounts, removing booster unlocks nicotine${result.valid?' and brings the mix to '+formatNicotine(result.actual)+' mg/ml':''}.</p>${changes.length?`<p>To keep ${formatNicotine(target)} mg/ml, increase ${changes.map(p=>esc(StrengthEngine.effective(p,ingredients).name)+' to '+p.pct.toFixed(2)+'%').join(', ')}. This changes the flavour.</p>`:''}<div class="actions"><button id="keepBooster" class="secondary">Cancel</button>${changes.length?'<button id="rebalanceNicotine" class="secondary">Remove and keep target</button>':''}<button id="unlockAndRemove" class="primary">Remove and unlock</button></div>`);
 $('#keepBooster').onclick=()=>$('#modal').close();
 $('#unlockAndRemove').onclick=()=>commit(unlocked);
 if(changes.length)$('#rebalanceNicotine').onclick=()=>commit(off,plan);
}

const mixProfiles=[
 {name:'Fruity',tags:['berry','tropical','citrus','banana']},
 {name:'Sweet & candy',tags:['candy','dessert','floral']},
 {name:'Cool & bright',tags:['cool','citrus']},
 {name:'Deep berry',tags:['berry','anise','floral']}
];

function mixSuggestions(ps=parts){
 const seen=new Set();
 const suggestions=[];
 const nicotineFree=mixSettings.nicotineLocked&&target===0;
 for(const profile of mixProfiles){
  const ranked=ps.filter(p=>!p.locked&&(!nicotineFree||StrengthEngine.effective(p,ingredients).nic===0)).map(p=>{
   const tags=flavourTags(p.id);
   const match=profile.tags.reduce((sum,tag,n)=>sum+(tags.includes(tag)?profile.tags.length-n:0),0);
   return {p,match,score:match+(p.pct===0?1:0)};
  }).filter(p=>p.match>0).sort((a,b)=>b.score-a.score);
  if(!ranked.length)continue;
  // Give a matching unused ingredient a chance alongside the main flavour.
  const picked=ranked.slice(0,3);
  const unused=ranked.find(({p})=>p.pct===0);
  if(unused&&!picked.includes(unused))picked[picked.length-1]=unused;
  const proposed=ps.map(({balanceBasePct,...p})=>{
   if(p.locked)return p;
   const i=ingredients[p.id];
   const n=picked.findIndex(x=>x.p.id===p.id);
   const ceiling=balancePrefs.ceilings[p.id]??Math.min(i.max,i.soft??Math.max(i.default,p.pct,tasteCeiling(p)));
   const pct=n<0?0:Math.max(0,Math.min(ceiling,i.default*[.85,.55,.35][n]*(i.type==='Additive'?.25:1)));
   return {...p,pct,desiredPct:pct};
  });
  const blendAt=fraction=>proposed.map((p,n)=>{
   if(p.locked)return p;
   const pct=ps[n].pct+(p.pct-ps[n].pct)*fraction;
   return {...p,pct,desiredPct:pct};
  });
  let result=proposed;
  if(!calculate(result).valid){
   if(!calculate(ps).valid)continue;
   let lo=0,hi=1;
   for(let n=0;n<40;n++){
    const mid=(lo+hi)/2;
    if(calculate(blendAt(mid)).valid)lo=mid;
    else hi=mid;
   }
   result=blendAt(Math.max(0,lo-1e-7));
  }
  const changed=result.filter((p,n)=>Math.abs(p.pct-ps[n].pct)>=.001);
  const signature=result.map(p=>p.pct.toFixed(3)).join(',');
  if(!changed.length||!calculate(result).valid||seen.has(signature))continue;
  seen.add(signature);
  const display=balancePrefs.mode==='flavour'?proposeBalance(result).parts:result;
  suggestions.push({...profile,parts:result,display});
 }
 return suggestions;
}

function chooseSuggestion(surprise=false){
 const suggestions=mixSuggestions();
 if(!suggestions.length){toast('Add or unlock a flavour that can change within the current mix settings.');return;}
 const apply=({name,parts:proposal})=>{
  parts=proposal;
  strengthUndo=null;
  edited=true;
  if($('#modal').open)$('#modal').close();
  renderParts();
  renderWeights();
  toast(name+' applied to the bench.');
 };
 const random=()=>apply(suggestions[Math.floor(Math.random()*suggestions.length)]);
 if(surprise){random();return;}
 openModal(`<h2>Choose a flavour profile</h2>${suggestions.map((s,n)=>`<button class="choice" data-suggestion="${n}"><span>${s.name}<br><small>${s.display.filter(p=>p.pct>=.001).map(p=>esc(StrengthEngine.effective(p,ingredients).name)+' '+p.pct.toFixed(2)+'%').join(' · ')}</small></span><span>↗</span></button>`).join('')}<div class="actions"><button id="surpriseChoice" class="secondary">Surprise me</button></div>`);
 $$('[data-suggestion]').forEach(b=>b.onclick=()=>apply(suggestions[+b.dataset.suggestion]));
 $('#surpriseChoice').onclick=random;
}
