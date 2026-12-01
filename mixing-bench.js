'use strict';

const batchSizes=[10,20,30,50,100];
const benchModes=[
 ['flexible','Flexible volume'],
 ['size','Keep batch size'],
 ['strength','Keep size + nicotine']
];
const benchEpsilon=1e-8;
let flexibleVolume=false, benchEditing=false, benchDrawerOpen=false, benchSession=null;
const benchWide=matchMedia('(min-width: 721px)');
benchWide.addEventListener('change',()=>{if($('#benchDrawer'))syncBenchDrawer();});

function benchNumber(n){
 return String(+n.toFixed(3));
}

function captureBench(result=calculate()){
 if(!result.valid)return null;
 return {
  volume,base:result.base,booster:result.booster,nicotine:result.actual,
  settings:{...mixSettings},rows:result.rows,
  amounts:parts.map(({balanceBasePct,...p})=>({...p,ml:p.pct*volume/100}))
 };
}

function compareBench(original,amounts){
 const used=amounts.reduce((sum,p)=>sum+p.ml,0);
 return benchModes.map(([mode,name])=>{
  const flexible=mode==='flexible',locked=mode==='strength';
  const size=flexible?used+original.base+original.booster:original.volume;
  const unavailable=reason=>({mode,name,size,reason});
  if(!Number.isFinite(size)||size<=benchEpsilon)return unavailable('The blend needs a positive volume.');
  const next=amounts.map(({ml,...p})=>{
   const pct=ml/size*100;
   return {...p,pct,desiredPct:pct};
  });
  if(used>size+benchEpsilon)return unavailable('The flavours exceed this batch size.');
  for(const p of next)p.pct=p.desiredPct=Math.min(p.pct,100);
  const settings={
   ...original.settings,exactAmounts:true,nicotineLocked:locked,
   boosterPct:original.booster/size*100
  };
  // The nicotine lock computes a fresh base/booster split from this candidate.
  if(locked)settings.boosterPct=0;
  const result=calculate(next,original.nicotine,size,settings);
  if(!result.valid){
   if(locked)return unavailable('The available base and booster cannot hold this nicotine strength.');
   return unavailable('There is too little plain base to make room for this edit.');
  }
  return {mode,name,size,parts:next,settings,result,target:original.nicotine};
 });
}

function benchSignature(){
 return JSON.stringify([selected.id,volume,mixSettings,target,parts]);
}

function getBenchSession(result,preserveDraft=false){
 const signature=benchSignature();
 if(benchSession?.signature!==signature){
  if(preserveDraft&&benchSession&&(benchEditing||benchSession.changed)){
   // A lock change leaves the original comparison reference and draft intact.
   benchSession.signature=signature;
  }else{
   const original=captureBench(result);
   benchSession=original&&{original,amounts:original.amounts.map(p=>({...p})),signature,changed:false};
  }
 }
 return benchSession;
}

function syncBatchSelect(){
 const select=$('#volume');
 select.querySelector('[data-current-volume]')?.remove();
 if(!batchSizes.includes(volume)){
  const option=new Option(benchNumber(volume)+' ml · current batch','current');
  option.dataset.currentVolume='';
  select.add(option,select.options[0]);
 }
 select.value=flexibleVolume?'flexible':batchSizes.includes(volume)?String(volume):'current';
}

function changeBatch(value){
 if(value==='flexible'&&!calculate().valid){
  toast('Resolve the current mix before switching to Flexible volume.');
  syncBatchSelect();
  return;
 }
 flexibleVolume=value==='flexible';
 if(!flexibleVolume&&value!=='current')volume=Number(value);
 benchEditing=false;
 benchSession=null;
 renderParts();
 renderWeights();
}

function syncBenchDrawer(){
 $('#benchDrawer').open=benchWide.matches||benchDrawerOpen;
}

function bindMixBench(){
 $('#volume').onchange=e=>changeBatch(e.target.value);
 syncBenchDrawer();
 $('#benchDrawer').ontoggle=e=>{if(!benchWide.matches)benchDrawerOpen=e.target.open;};
}

function benchUsesMl(){
 return flexibleVolume||benchEditing;
}

function benchRowValues(p){
 const amount=benchUsesMl()&&benchSession?.amounts.find(a=>a.id===p.id);
 const ml=amount?amount.ml:p.pct*volume/100;
 const reference=benchSession?.original.volume??volume;
 const ingredient=ingredients[p.id];
 const marker=tasteReference(ingredient);
 const sliderMax=marker===null?100:Math.min(100,Math.max(marker*3,1));
 const range=Math.max(ml,reference*sliderMax/100);
 const step=marker!==null&&marker<=2?.001:.01;
 return {amount,ml,range,step,sliderMax,marker};
}

function tasteReference(ingredient){
 return ingredient.soft??(ingredient.max<100?ingredient.max:null);
}

function syncTasteReference(row,ingredient,marker,share,position,sliderMax){
 const dot=row.querySelector('[data-taste-marker]');
 const note=row.querySelector('[data-part-reference]');
 dot.hidden=marker===null||position===null||position>sliderMax;
 note.hidden=marker===null;
 if(marker===null)return;
 if(!dot.hidden)dot.style.left=position/sliderMax*100+'%';
 const above=share-marker;
 note.classList.toggle('taste-note',above>.0005);
 const distance=benchNumber(above);
 const excess=above>.0005?' · '+distance+' percentage point'+(distance==='1'?'':'s')+' above':'';
 const flavour=ingredient.soft&&above>.0005?' · This accent can quickly take over.':'';
 note.textContent='App taste reference '+benchNumber(marker)+'%'+excess+flavour;
}

function flexibleBenchTotal(session=benchSession){
 if(!session)return volume;
 return session.original.base+session.original.booster+session.amounts.reduce((sum,p)=>sum+p.ml,0);
}

function flexibleIngredientMl(percent,otherMl,currentMl){
 if(otherMl<=benchEpsilon)return percent===100?currentMl:percent===0?0:null;
 if(percent>=100)return null;
 return percent*otherMl/(100-percent);
}

function partEditMl(index,value,unit){
 const p=parts[index];
 const {amount,ml}=benchRowValues(p);
 if(unit==='g')return value/StrengthEngine.effective(amount||p,ingredients).density;
 if(unit==='ml')return value;
 return flexibleIngredientMl(value,flexibleBenchTotal()-ml,ml);
}

function syncBenchAmounts(){
 const useMl=benchUsesMl();
 const displayedVolume=useMl?flexibleBenchTotal():volume;
 $$('#ingredientRows .ingredient-amounts').forEach(group=>{
  const percent=group.querySelector('[data-pct]');
  const absolute=group.querySelector('[data-absolute]');
  const row=group.closest('.ingredient-row');
  const p=parts[+percent.dataset.pct];
  const {amount,ml,step,range,sliderMax,marker}=benchRowValues(p);
  const ingredient=StrengthEngine.effective(amount||p,ingredients);
  const share=useMl&&displayedVolume>benchEpsilon?ml/displayedVolume*100:p.pct;
  row.querySelector('[data-lock]').checked=!!(amount||p).locked;
  percent.max=100;
  percent.value=benchNumber(share);
  percent.dataset.unit='%';
  absolute.dataset.unit=mixingUnit;
  absolute.value=benchNumber(mixingUnit==='g'?ml*ingredient.density:ml);
  absolute.setAttribute('aria-label',ingredient.name+(mixingUnit==='g'?' grams':' millilitres'));
  group.querySelector('[data-part-unit]').textContent=mixingUnit;

  const slider=row.querySelector('[data-range]');
  slider.dataset.unit=useMl?'ml':'%';
  slider.setAttribute('aria-label',ingredient.name+(useMl?' amount in millilitres':' amount in percent'));
  const max=useMl?range:Math.max(p.pct,sliderMax);
  slider.max=max;
  slider.step=useMl?step:marker!==null&&marker<=2?.01:.1;
  slider.value=useMl?ml:p.pct;
  const markerPosition=useMl&&marker!==null?flexibleIngredientMl(marker,displayedVolume-ml,ml):marker;
  syncTasteReference(row,ingredient,marker,share,markerPosition,max);
 });
}

function installBenchResult(option){
 parts=structuredClone(option.parts);
 volume=option.size;
 mixSettings={...option.settings};
 target=option.settings.nicotineLocked?option.target:option.result.actual;
 flexibleVolume=option.flexible??(option.mode==='flexible');
 strengthUndo=null;
 balanceUndo=null;
 edited=true;
}

function applyBenchOption(option){
 installBenchResult(option);
 benchEditing=false;
 benchSession=null;
 renderParts();
 renderWeights();
 $('#compareTitle').focus();
 toast(option.name+' applied. Save as my recipe to keep it.');
}

function updateBenchChanges(session){
 session.changed=session.amounts.some(p=>{
  const original=session.original.amounts.find(a=>a.id===p.id);
  return Math.abs(p.ml-(original?.ml??0))>benchEpsilon||!!p.locked!==!!original?.locked;
 });
}

function setBenchIngredientLock(index,locked){
 const p=parts[index];
 const staged=benchSession?.amounts.find(a=>a.id===p.id);
 if(benchEditing&&staged){
  staged.locked=locked;
  updateBenchChanges(benchSession);
  renderBenchCards();
  return;
 }
 p.locked=locked;
 if(locked)delete p.balanceBasePct;
 if(flexibleVolume&&staged){
  staged.locked=locked;
  benchSession.original.amounts.find(a=>a.id===p.id).locked=locked;
 }
 balanceUndo=null;
 renderWeights({preserveBenchDraft:flexibleVolume});
}

function editBenchPart(index,value){
 const session=getBenchSession();
 if(!session||!Number.isFinite(value)){
  syncBenchAmounts();
  if(!session)toast('Resolve the current mix before comparing.');
  return;
 }
 const p=session.amounts.find(p=>p.id===parts[index].id);
 if(!p)return;
 p.ml=Math.max(0,value);
 p.locked=Math.abs(p.ml-(session.original.amounts.find(a=>a.id===p.id)?.ml??0))>benchEpsilon||
  !!session.original.amounts.find(a=>a.id===p.id)?.locked;
 updateBenchChanges(session);
 if(flexibleVolume&&!benchEditing){
  const option=compareBench(session.original,session.amounts)[0];
  if(option.result){
   installBenchResult(option);
   session.signature=benchSignature();
   renderWeights();
   return;
  }
 }
 syncBenchAmounts();
 renderBenchCards();
}

function previewBenchSuggestion(suggestion){
 const session=getBenchSession();
 if(!session){toast('Resolve the current mix before comparing suggestions.');return;}
 benchEditing=true;
 benchDrawerOpen=true;
 benchSession={
  ...session,original:captureBench(),
  amounts:suggestion.display.map(({balanceBasePct,...p})=>({...p,ml:p.pct*volume/100})),
  changed:true,name:suggestion.name
 };
 if($('#modal').open)$('#modal').close();
 $('#benchDrawer').open=true;
 syncBenchAmounts();
 renderBenchCards();
 $('#compareTitle').scrollIntoView({block:'nearest'});
 $('#compareTitle').focus({preventScroll:true});
}

function benchIngredientColour(id){
 return id===0?'#a8a29e':id===1?'#5b696e':palette[(id-2)%palette.length];
}

function bottleMarkup(result,scale){
 return `<div class="bench-bottle" aria-hidden="true"><div class="bench-liquid">${result.rows.map(r=>
  `<span style="height:${r.ml/scale*100}%;background:${benchIngredientColour(r.id)}"></span>`
 ).join('')}</div></div>`;
}

function benchDiff(rows,original){
 const all=new Map([...original,...rows].map(r=>[r.id,r.name]));
 const changes=[];
 for(const [id,name] of all){
  const before=original.find(r=>r.id===id),after=rows.find(r=>r.id===id);
  const beforeMl=before?.ml??0,afterMl=after?.ml??0;
  if(Math.abs(beforeMl-afterMl)<.0005&&Math.abs((before?.pct??0)-(after?.pct??0))<.005)continue;
  const text=Math.abs(beforeMl-afterMl)<.0005
   ? `${benchNumber(before?.pct??0)}% → ${benchNumber(after?.pct??0)}% · same ml`
   : `${benchNumber(beforeMl)} → ${benchNumber(afterMl)} ml · ${benchNumber(after?.pct??0)}%`;
  changes.push(`<li><span class="bench-swatch" style="background:${benchIngredientColour(id)}"></span><span>${esc(name)}<small>${text}</small></span></li>`);
 }
 return changes.length?`<ul class="bench-diff">${changes.join('')}</ul>`:'<p class="micro">Same as original.</p>';
}

function renderBenchCards(){
 const session=benchSession;
 const root=$('#benchCards');
 const focusKey=root.contains(document.activeElement)?document.activeElement.dataset.benchApply:null;
 const help=$('#benchHelp');
 $('#benchEdit').textContent=benchEditing?'Discard preview':flexibleVolume?'New comparison':'Edit & compare';
 $('#benchEdit').disabled=!session;
 if(!session){
  help.textContent='';
  $('#benchReference').textContent='Resolve the current mix to compare bottles.';
  root.innerHTML='';
  return;
 }
 const {original,amounts}=session;
 const options=[...compareBench(original,amounts),keepCharacterBottle(original,amounts)];
 const scale=Math.max(original.volume,...options.filter(o=>o.result).map(o=>o.size));
 $('#benchReference').textContent=`Original · ${benchNumber(original.volume)} ml · ${formatNicotine(original.nicotine)} mg/ml${session.name?' · '+session.name+' suggestion':''}`;
 help.textContent=benchEditing
  ? 'Percentages beside the sliders describe the flexible bottle. Apply a bottle to update the recipe.'
  : flexibleVolume?'Edit the percentage or amount. Other ingredients keep their amounts.'
   :'Choose Edit & compare to try the same ingredient changes across all four bottles.';
 root.innerHTML=options.map(({mode,name,size,result,reason,profileNote})=>`<article class="bench-card">
  <h3>${name}</h3>
  <p class="bench-metrics">${result?`${benchNumber(size)} ml <span>· ${formatNicotine(result.actual)} mg/ml</span>`:'Unavailable'}</p>
  ${result?bottleMarkup(result,scale)+benchDiff(result.rows,original.rows):`<p class="micro bench-unavailable">${esc(reason)}</p>`}
  ${profileNote?`<p class="micro character-drift">${esc(profileNote)}</p>`:''}
  <button class="secondary" type="button" data-bench-apply="${mode}" ${!result||!session.changed?'disabled':''}>Apply this mix</button>
 </article>`).join('');
 $$('[data-bench-apply]').forEach((button,index)=>button.onclick=()=>applyBenchOption(options[index]));
 if(focusKey)root.querySelector(`[data-bench-apply="${focusKey}"]`)?.focus();
}

function renderMixBench(result,preserveDraft){
 if(!getBenchSession(result,preserveDraft)&&!flexibleVolume)benchEditing=false;
 syncBatchSelect();
 syncBenchAmounts();
 renderBenchCards();
 $('#benchEdit').onclick=()=>{
  benchEditing=flexibleVolume?false:!benchEditing;
  benchSession=null;
  renderMixBench(calculate());
 };
}

function resetBenchDraft(){
 benchSession=null;
 benchEditing=false;
}

function addBenchIngredient(ingredient){
 resetBenchDraft();
 parts.push({id:ingredient.id,pct:flexibleVolume?0:ingredient.default,role:ingredient.type});
 edited=true;
 if(!flexibleVolume)fit();
}

function removeBenchIngredient(index){
 resetBenchDraft();
 if(flexibleVolume){
  const original=captureBench();
  if(!original){toast('Resolve the current mix before removing an ingredient.');return;}
  const remaining=original.amounts.filter((_,n)=>n!==index);
  const option=compareBench(original,remaining)[0];
  if(!option.result){toast(option.reason);return;}
  installBenchResult(option);
 }else{
  mixSettings.exactAmounts=false;
  parts=balanceInputs(parts);
  parts.splice(index,1);
  edited=true;
  fit();
 }
 renderParts();
 renderWeights();
}
