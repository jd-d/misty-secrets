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
  const over=next.find(p=>p.pct>ingredients[p.id].max+benchEpsilon);
  if(over)return unavailable(StrengthEngine.effective(over,ingredients).name+' exceeds its ingredient limit.');
  for(const p of next)p.pct=p.desiredPct=Math.min(p.pct,ingredients[p.id].max);
  const settings={
   ...original.settings,exactAmounts:true,nicotineLocked:locked,
   boosterPct:original.booster/size*100
  };
  // The nicotine lock computes a fresh base/booster split from this candidate.
  if(locked)settings.boosterPct=0;
  const result=calculate(next,original.nicotine,size,settings);
  if(!result.valid){
   if(used>size+benchEpsilon)return unavailable('The flavours exceed this batch size.');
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
 const amount=benchSession?.amounts.find(a=>a.id===p.id);
 const ml=amount?.ml??p.pct*volume/100;
 const reference=benchSession?.original.volume??volume;
 const max=ingredients[p.id].max;
 // Give each slider enough travel to explore above the reference batch.
 const range=Math.max(ml,reference*max/100*2);
 const step=max<=2?.001:.01;
 return {ml,range,step};
}

function syncBenchAmounts(){
 const useMl=benchUsesMl();
 const unit=useMl?'ml':'%';
 const displayedVolume=benchSession
  ? benchSession.original.base+benchSession.original.booster+benchSession.amounts.reduce((sum,p)=>sum+p.ml,0)
  : volume;
 $$('[data-pct]').forEach(input=>{
  const p=parts[+input.dataset.pct];
  const {ml}=benchRowValues(p);
  const label=input.closest('label');
  const row=input.closest('.ingredient-row');
  const staged=useMl&&benchSession?.amounts.find(a=>a.id===p.id);
  const share=useMl&&displayedVolume>benchEpsilon?ml/displayedVolume*100:p.pct;
  const note=row.querySelector('[data-part-taste]');
  if(note)note.hidden=share<=ingredients[p.id].soft;
  row.querySelector('[data-lock]').checked=!!(staged||p).locked;
  input.min='0';
  input.step=useMl?'any':'.001';
  if(useMl)input.removeAttribute('max');
  else input.max=ingredients[p.id].max;
  if(document.activeElement!==input||input.dataset.unit!==unit)input.value=benchNumber(useMl?ml:p.pct);
  input.dataset.unit=unit;
  input.setAttribute('aria-label',StrengthEngine.effective(p,ingredients).name+(useMl?' millilitres':' percentage'));
  label.querySelector('[data-part-unit]').textContent=unit;
  label.querySelector('[data-part-share]').textContent=useMl&&displayedVolume>benchEpsilon?benchNumber(share)+'%':'';
 });
 $$('[data-range]').forEach(input=>{
  const p=parts[+input.dataset.range],max=ingredients[p.id].max;
  const {ml,step,range}=benchRowValues(p);
  input.dataset.unit=unit;
  input.setAttribute('aria-label',StrengthEngine.effective(p,ingredients).name+(useMl?' amount in millilitres':' amount in percent'));
  input.max=useMl?range:max;
  input.step=useMl?step:max<=2?.01:.1;
  input.value=useMl?ml:p.pct;
 });
}

function installBenchResult(option){
 parts=structuredClone(option.parts);
 volume=option.size;
 mixSettings={...option.settings};
 target=option.settings.nicotineLocked?option.target:option.result.actual;
 flexibleVolume=option.mode==='flexible';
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
 const options=compareBench(original,amounts);
 const scale=Math.max(original.volume,...options.filter(o=>o.result).map(o=>o.size));
 $('#benchReference').textContent=`Original · ${benchNumber(original.volume)} ml · ${formatNicotine(original.nicotine)} mg/ml${session.name?' · '+session.name+' suggestion':''}`;
 help.textContent=benchEditing
  ? 'Edit in ml, then apply a bottle. The main mix stays as it was until you apply.'
  : flexibleVolume?'Edit flavours in ml. Other ingredients keep their amounts.'
   :'Choose Edit & compare to try the same ml edit in all three bottles.';
 root.innerHTML=options.map(({mode,name,size,result,reason})=>`<article class="bench-card">
  <h3>${name}</h3>
  <p class="bench-metrics">${result?`${benchNumber(size)} ml <span>· ${formatNicotine(result.actual)} mg/ml</span>`:'Unavailable'}</p>
  ${result?bottleMarkup(result,scale)+benchDiff(result.rows,original.rows):`<p class="micro bench-unavailable">${esc(reason)}</p>`}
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
