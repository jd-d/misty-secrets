'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let saved={custom:[],journal:[],favs:[]};try{const a=JSON.parse(localStorage.getItem('misty-notebook-v1'));if(a&&Array.isArray(a.custom)&&Array.isArray(a.journal)&&Array.isArray(a.favs))saved=a}catch{}
const ingredients=SEED.ingredients;const allRecipes=()=>[...SEED.recipes,...saved.custom];let view='lab',selected=SEED.recipes.find(r=>r.name==='Deep Cassis Astaire'),parts=structuredClone(selected.parts),target=6,volume=10,edited=false,query='',filter='all',sort='match';
function ingredientLink(id,label){const i=ingredients[id];return i?.productUrl&&!(id===0&&label==='Neutral base 0 mg/ml')?`<a class="ingredient-link" href="${esc(i.productUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(i.linkNote)} · Le Petit Vapoteur · opens in a new tab">${esc(label??i.name)}&nbsp;<span aria-hidden="true">↗</span>${id<2?' <small>(comparable)</small>':''}</a>`:esc(label??i?.name??'')}
let mixingUnit='g';try{if(localStorage.getItem('ms-mixing-unit')==='ml')mixingUnit='ml'}catch{}
const weightPrecisions=[1,2,3];
let weightPrecision=3;
try{
 const stored=Number(localStorage.getItem('ms-weight-precision'));
 if(weightPrecisions.includes(stored))weightPrecision=stored;
}catch{}
function mixAmount(row){return mixingUnit==='ml'?row.ml:row.g}
function scalePrecisionControl(){
 if(mixingUnit!=='g')return '';
 const options=weightPrecisions.map(n=>{
  const increment=(10**-n).toFixed(n);
  return `<option value="${n}" ${weightPrecision===n?'selected':''}>${increment} g</option>`;
 });
 return `<label class="scale-precision">Scale precision <select id="weightPrecision" class="select">${options.join('')}</select></label>`;
}
function bindMixPreferences(){
 $$('[name="mixing-unit"]').forEach(input=>input.onchange=()=>{
  mixingUnit=input.value;
  try{localStorage.setItem('ms-mixing-unit',mixingUnit)}catch{}
  renderWeights();
  $(`[name="mixing-unit"][value="${mixingUnit}"]`).focus({preventScroll:true});
 });
 const precision=$('#weightPrecision');
 if(!precision)return;
 precision.onchange=()=>{
  const next=Number(precision.value);
  if(!weightPrecisions.includes(next))return;
  weightPrecision=next;
  try{localStorage.setItem('ms-weight-precision',String(weightPrecision))}catch{}
  renderWeights();
  $('#weightPrecision').focus({preventScroll:true});
 };
}
function scaleReading(grams,precision=weightPrecision){
 const factor=10**precision;
 if(grams>0&&grams*factor<1-1e-9)return null;
 return Math.round(grams*factor+1e-9)/factor;
}
function belowScaleText(){
 return `Below your ${(10**-weightPrecision).toFixed(weightPrecision)} g scale increment`;
}
function estimatedGrams(grams){
 if(grams>=.0005)return grams.toFixed(3);
 return grams>=.0000005?grams.toFixed(6):grams.toExponential(2);
}
function weightTargetMarkup(row){
 const amount=mixAmount(row);
 if(mixingUnit==='ml')return `${amount.toFixed(3)} <small>ml</small>`;
 const reading=scaleReading(amount);
 if(reading===null)return `${estimatedGrams(amount)} <small>g</small><small class="scale-note">${belowScaleText()}</small>`;
 const recipeGrams=estimatedGrams(amount);
 const exact=Math.abs(reading-Number(recipeGrams))>1e-9? `<small class="scale-note">${recipeGrams} g in recipe</small>`:'';
 return `${reading.toFixed(weightPrecision)} <small>g</small>${exact}`;
}
function unitSwitch(){return `<fieldset class="unit-switch"><legend>Mix by</legend><label><input type="radio" name="mixing-unit" value="g" ${mixingUnit==='g'?'checked':''}><span>Weight (g)</span></label><label><input type="radio" name="mixing-unit" value="ml" ${mixingUnit==='ml'?'checked':''}><span>Volume (ml)</span></label></fieldset>`}
let mixSettings=defaultMixSettings();
let strengthMode=false,strengthScope='mine',strengthUndo=null;
const uid=()=>typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const palette=['#9581b1','#a5bc8b','#d8b97e','#b898ae','#739f9d','#c5bd92','#92a386','#d9d4bc'];
function persist(){try{localStorage.setItem('misty-notebook-v1',JSON.stringify(saved));return true}catch{toast('Could not save in this browser. Export a backup to keep your work.');return false}}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3300)}
function defaultMixSettings(){
 return {nicotineLocked:true,baseNic:6,boosterAvailable:true,boosterPct:0};
}
function mixSnapshot(c=calculate()){
 return {...mixSettings,flexibleVolume,batchVolume:volume,target:mixSettings.nicotineLocked?target:c.actual};
}
function recipeBatchVolume(recipe){
 const stored=recipe.mixSettings?.batchVolume;
 return validBatchVolume(stored)?stored:recipe.volume;
}
function restoreMix(recipe){
 const {batchVolume,flexibleVolume:savedFlexible,...settings}=recipe.mixSettings??{};
 mixSettings={...defaultMixSettings(),...settings};
 flexibleVolume=savedFlexible===true;
 const storedVolume=recipeBatchVolume(recipe);
 if(validBatchVolume(storedVolume))volume=storedVolume;
 resetBenchDraft();
 target=recipe.mixSettings?.target??recipe.target??target;
}
function calculate(ps=parts,t=target,v=volume,settings=mixSettings){
 const rows=ps.map(p=>({...p,ingredient:StrengthEngine.effective(p,ingredients),ml:v*p.pct/100}));
 const used=rows.reduce((a,r)=>a+r.ml,0);
 const nicotine=rows.reduce((a,r)=>a+r.ml*r.ingredient.nic,0);
 const remaining=v-used;
 const {nicotineLocked,baseNic,boosterAvailable,boosterPct}=settings;
 const boosterNic=ingredients[1].nic;
 const min=(nicotine+remaining*baseNic)/v;
 const max=boosterAvailable?(nicotine+remaining*boosterNic)/v:min;
 const requested=boosterAvailable
  ? (nicotineLocked?(t-min)*v/(boosterNic-baseNic):v*boosterPct/100)
  : 0;
 const tolerance=v*1e-9;
 const valid=remaining>=-tolerance&&(nicotineLocked
  ? t>=min-1e-8&&t<=max+1e-8
  : requested<=remaining+tolerance);
 const booster=Math.max(0,Math.min(remaining,requested));
 const base=Math.max(0,remaining-booster);
 const result=rows.filter(r=>r.ml>1e-9).map(({ingredient:i,...r})=>({id:r.id,name:i.name,pct:r.pct,ml:r.ml,g:r.ml*i.density,nic:i.nic,role:r.role,hypothetical:!!r.hypothetical}));
 if(valid){
  const baseName=baseNic===ingredients[0].nic?ingredients[0].name:'Neutral base 0 mg/ml';
  if(base>1e-8)result.push({id:0,name:baseName,pct:base/v*100,ml:base,g:base*ingredients[0].density,nic:baseNic,role:'Auto-balanced base'});
  if(booster>1e-8)result.push({id:1,name:ingredients[1].name,pct:booster/v*100,ml:booster,g:booster*ingredients[1].density,nic:boosterNic,role:nicotineLocked?'Auto-balanced booster':'Manual booster'});
 }
 return {valid,rows:result,base,booster,used,min,max,totalG:result.reduce((a,r)=>a+r.g,0),actual:valid?Math.max(0,(nicotine+base*baseNic+booster*boosterNic)/v):null};
}
function fit(){
 if(strengthMode&&mixSettings.nicotineLocked)return false;
 const original=balanceInputs(parts);
 parts=original;
 if(calculate().valid)return false;
 const atScale=scale=>original.map(p=>({...p,pct:p.locked?p.pct:p.pct*scale,desiredPct:p.desiredPct??p.pct}));
 const zero=calculate(atScale(0)),full=calculate(atScale(1));
 const constraints=[[zero.used-volume,full.used-volume]];
 if(mixSettings.nicotineLocked){
  constraints.push([zero.min-target,full.min-target],[target-zero.max,target-full.max]);
 }else if(mixSettings.boosterAvailable){
  const booster=volume*mixSettings.boosterPct/100;
  constraints.push([zero.used+booster-volume,full.used+booster-volume]);
 }
 let lo=0,hi=1;
 for(const [start,end] of constraints){
  const change=end-start;
  if(Math.abs(change)<1e-12){if(start>1e-9)return false;}
  else if(change>0)hi=Math.min(hi,-start/change);
  else lo=Math.max(lo,-start/change);
 }
 if(hi<lo-1e-10)return false;
 parts=atScale(Math.max(lo,hi-1e-8));
 if(!calculate().valid){parts=original;return false;}
 edited=true;
 return true;
}
function choose(id){strengthUndo=null;balanceUndo=null;resetFlavourProfile();const r=allRecipes().find(r=>r.id===id);if(!r)return;selected=r;if(r.mixSettings||validBatchVolume(r.volume))restoreMix(r);else {flexibleVolume=false;resetBenchDraft();}parts=structuredClone(r.parts);edited=false;fit();setView('lab');}
function bars(n){return '<span class="bars" aria-label="Complexity '+n+' of 5">'+[1,2,3,4,5].map(x=>'<i class="'+(x<=n?'on':'')+'"></i>').join('')+'</span>'}
function emoji(r){return /Banana/.test(r.name)?'🍌':/Tropical/.test(r.name)?'🍋':/Tutti|Bubblegum/.test(r.name)?'◉':'♧'}
function favorite(id){saved.favs.includes(id)?saved.favs=saved.favs.filter(x=>x!==id):saved.favs.push(id);persist();if(view==='collection')renderCollection();else renderLab()}
const flavourArt={"4":"ingredient-04-red-astaire","13":"ingredient-13-citron-limette","2":"ingredient-02-tropi-cool","11":"ingredient-11-citron-givre-liquid","16":"ingredient-16-cassis-frais","0":"ingredient-00-neutral-base","12":"ingredient-12-aromea-cristaux-menthe","1":"ingredient-01-nicotine-booster","3":"ingredient-03-solubarome-menthol","9":"ingredient-09-caramel","7":"ingredient-07-pinkman","17":"ingredient-17-fogz-bubblegum","8":"ingredient-08-banana-concentrate","15":"ingredient-15-bonbon-banane-liquid","5":"ingredient-05-aromea-piment","14":"ingredient-14-fraise-glacee","6":"ingredient-06-citron-givre-concentrate","10":"ingredient-10-bonbon-violette"};
function artTag(flavour,cls,alt){return typeof flavour==='string'&&/^[a-z0-9-]+$/.test(flavour)?`<img class="${cls}" src="art/${flavour}.webp" alt="${esc(alt)}" loading="lazy" width="768" height="768">`:''}
const recipeArtwork={"preset-5":"recipe-preset-5-bubblegum-banana-ice","preset-10":"recipe-preset-10-blackcurrant-bubblegum-fizz","preset-4":"recipe-preset-4-red-berry-ice","preset-8":"recipe-preset-8-deep-red-berry-layers","preset-7":"recipe-preset-7-double-banana-bubblegum","preset-0":"recipe-preset-0-tropical-citrus-cooler","preset-1":"recipe-preset-1-tutti-frutti-lemonade","preset-6":"recipe-preset-6-layered-tropical-orchard","preset-9":"recipe-preset-9-deep-cassis-astaire","preset-3":"recipe-preset-3-banana-caramel-candy","preset-2":"recipe-preset-2-blackcurrant-violet-candy"};
function recipeArt(r){return recipeArtwork[r.id]||r.artKey||''}
function card(r,compact=false){return `<article class="recipe-card ${r.id===selected.id?'selected':''}">${artTag(recipeArt(r),'recipe-art',r.profile)}<div class="card-top"><span class="flavour-icon">${emoji(r)}</span><button class="fav ${saved.favs.includes(r.id)?'on':''}" data-fav="${esc(r.id)}" aria-label="${saved.favs.includes(r.id)?'Unfavourite':'Favourite'} ${esc(r.name)}">${saved.favs.includes(r.id)?'♥':'♡'}</button></div><h3>${esc(r.name)}</h3>${r.parts.some(p=>p.hypothetical)?'<span class="pill">Hypothetical variants</span>':''}<p>${esc(r.profile)}</p><div class="card-bottom"><span class="match">${r.match!=null?r.match+'% profile match':'Your creation'}</span><span>${bars(r.complexity)} ${r.complexity}/5</span><span>${r.parts.length} layers</span></div><div class="card-action"><button class="${compact?'text-button':'secondary'}" data-load="${esc(r.id)}">${r.id===selected.id?'Currently on the bench':'Mix this recipe'} ↗</button>${!compact&&r.id.startsWith('custom-')?`<button class="text-button" data-delete="${esc(r.id)}">Delete</button>`:''}</div></article>`}
function bindCards(){ $$('[data-load]').forEach(b=>b.onclick=()=>choose(b.dataset.load));$$('[data-fav]').forEach(b=>b.onclick=()=>favorite(b.dataset.fav));$$('[data-delete]').forEach(b=>b.onclick=()=>confirmDeleteRecipe(b.dataset.delete));}
function setView(v){view=v;query='';filter='all';$$('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===v);b.dataset.view===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});render();document.dispatchEvent(new CustomEvent('misty:view',{detail:v}))}
function render(){({lab:renderLab,collection:renderCollection,journal:renderJournal,stock:renderStock}[view])()}
function renderLab(){const recommended=[...SEED.recipes].sort((a,b)=>b.match-a.match).slice(0,3);const heroKey=recipeArt(selected);const heroArt=/^[a-z0-9-]+$/.test(heroKey)?heroKey:'berry';$('#main').innerHTML=`<section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="eyebrow-rule"></span>Your flavour atelier</div><h1>A little mystery.<br><em>A perfect mix.</em></h1><p>Follow a favourite. Find a new obsession. Your next great blend starts with a little curiosity.</p><div class="hero-cta"><a class="primary" href="#bench">Open the mixing bench ↓</a><button class="ghost" data-goto="collection">Browse recipes</button></div><dl class="hero-stats"><div><dt>Signature recipes</dt><dd>${SEED.recipes.length}</dd></div><div><dt>Ingredients</dt><dd>${ingredients.length}</dd></div><div><dt>Little experiments</dt><dd>∞</dd></div></dl></div><div class="hero-art flavour-hero" aria-hidden="true"><img src="art/${heroArt}.webp" alt="" width="768" height="768"><span class="hero-tag"><small>Now on the bench</small>${esc(selected.name)}</span></div></section><section><div class="section-title"><div><span class="eyebrow">Curated for you</span><h2>A few you might fall for</h2></div><button id="browse" class="text-button">Explore the collection ↗</button></div><div class="cards">${recommended.map(r=>card(r,true)).join('')}</div></section><section class="builder" id="bench"><div class="panel"><div class="panel-header"><div class="flex"><span class="eyebrow">On the mixing bench</span><button id="reset" class="mini-button">↺ Reset recipe</button></div><h2>${esc(selected.name)}${edited?' <span class="muted" style="font:11px var(--sans)">· your variation</span>':''}</h2><p>${esc(selected.profile)}</p>${artTag(recipeArt(selected),'blend-art',selected.profile)}</div><div class="controls"><div class="nicotine-controls"><label><span class="field-label">Nicotine</span><strong id="targetText"></strong> <small>mg/ml</small><input id="target" aria-label="Target nicotine strength" type="range" min="0" max="8" step="0.5" value="${target}"></label><label class="check-row"><input id="nicotineLock" type="checkbox"> Lock nicotine target</label></div><div class="batch-controls"><label><span class="field-label">Bottle size</span><select id="volume" class="select" aria-label="Batch volume"><option value="10">10 ml · test batch</option><option value="20">20 ml</option><option value="30">30 ml</option><option value="50">50 ml</option><option value="100">100 ml</option><option value="flexible">Flexible volume</option></select></label><label><span class="field-label">Neutral base on hand</span><select id="baseNic" class="select"><option value="6">6 mg/ml</option><option value="0">0 mg/ml</option></select></label></div></div><div class="strength-toggle"><label><input id="strengthMode" type="checkbox" ${strengthMode?'checked':''}> Strength explorer <small>Optional</small></label></div><div id="strengthSummary" class="strength-summary" ${strengthMode?'':'hidden'}></div><section class="mix-compare" aria-labelledby="compareTitle"><div class="bench-heading"><h3 id="compareTitle" tabindex="-1">Compare mixes</h3><button id="benchEdit" class="mini-button" type="button">Edit &amp; compare</button></div><p id="benchReference" class="bench-reference"></p><p id="benchHelp" class="micro"></p><details id="benchDrawer"><summary>View bottles</summary><div id="benchCards" class="bench-cards"></div></details></section><details id="flavourProfile" class="flavour-profile"></details><div id="ingredientRows"></div><div id="balancePanel" class="balance-panel"></div><div class="panel-actions"><button id="addIngredient" class="secondary">+ Add an ingredient</button><button id="suggestMix" class="secondary">Suggest a mix</button><button id="surpriseMix" class="secondary">Surprise me</button><button id="saveRecipe" class="primary">${isOwnRecipe(selected)?'Save recipe':'Save as my recipe'} ↗</button></div><div class="blend-notes"><div class="eyebrow">Behind the blend</div><p>${esc(selected.why||'A little of what you love, blended your way.')}</p><p><strong>Flavour watch:</strong> ${esc(selected.weakness||'Let your tasting notes tell the story.')}</p><span class="pill">Taste again in ${esc(selected.settle||'1-3 days')}</span> <button id="record" class="text-button">Start a tasting note ↗</button></div></div><aside id="weighing" class="weigh panel"></aside></section>`;bindCards();$('#browse').onclick=()=>setView('collection');$$('[data-goto]').forEach(b=>b.onclick=()=>setView(b.dataset.goto));bindMixBench();bindNicotineControls();$('#suggestMix').onclick=()=>chooseSuggestion();$('#surpriseMix').onclick=()=>chooseSuggestion(true);$('#reset').onclick=()=>{strengthUndo=null;resetBenchDraft();resetFlavourProfile();if(selected.mixSettings||validBatchVolume(selected.volume))restoreMix(selected);parts=structuredClone(selected.parts);balanceUndo=null;edited=false;fit();renderLab()};$('#addIngredient').onclick=addIngredient;$('#saveRecipe').onclick=saveRecipe;$('#record').onclick=()=>journalForm();$('#strengthMode').onchange=e=>{strengthMode=e.target.checked;strengthUndo=null;renderLab()};renderParts();renderWeights();}
function ingredientRow(p,index){const i=StrengthEngine.effective(p,ingredients);return `<div class="ingredient-row"><div>${artTag(flavourArt[i.id],'mini-art','Flavour illustration')}<h3>${ingredientLink(i.id,i.name)}</h3><small>${esc(p.role||i.type)} · ${i.nic} mg/ml${p.hypothetical?' · hypothetical':''}</small></div><div class="ingredient-amounts"><label class="percent"><input class="number" type="number" data-pct="${index}" min="0" step="any" aria-label="${esc(i.name)} percentage"> %</label><label class="percent"><input class="number" type="number" data-absolute="${index}" min="0" step="any"><span data-part-unit></span></label></div><button class="remove" data-remove="${index}" aria-label="Remove ${esc(i.name)}">×</button><div class="slider-wrap"><input type="range" data-range="${index}" aria-label="${esc(i.name)} amount" min="0" max="${i.max}" step="${i.max<=2?'.01':'.1'}" value="${p.pct}"><span class="taste-marker" data-taste-marker hidden aria-hidden="true"></span></div><div class="balance-settings"><label><input type="checkbox" data-lock="${index}" ${p.locked?'checked':''}> Lock amount</label><label>Auto taste ceiling <input class="number" type="number" min="0" max="${i.max}" step="0.1" data-ceiling="${p.id}" value="${tasteCeiling(p)}"> %</label><small>${esc(balanceRole(p))}</small></div><div class="taste-reference micro" data-part-reference hidden></div>${strengthOptions(p)}</div>`}
function renderParts(){
 $('#ingredientRows').innerHTML=parts.map(ingredientRow).join('')+'<div id="boosterSlot"></div>';
 syncBenchAmounts();
 bindParts();
}
function changePart(index,val,source){if(!Number.isFinite(val))return;if(benchUsesMl()){
 const ml=partEditMl(index,val,source.dataset.unit);
 if(ml===null){toast('That percentage needs a different batch composition.');syncBenchAmounts();return;}
 editBenchPart(index,ml);
 return;
}
if(source.dataset.unit!=='%')val=partEditMl(index,val,source.dataset.unit)/volume*100;mixSettings.exactAmounts=false;parts=balanceInputs(parts);strengthUndo=null;balanceUndo=null;parts[index].locked=true;const i=ingredients[parts[index].id];if(!Number.isFinite(val))return;val=Math.max(0,Math.min(100,val));const old=parts[index].pct;parts[index].pct=val;parts[index].desiredPct=val;if((!strengthMode||!mixSettings.nicotineLocked)&&!calculate().valid&&calculate(parts.map((p,n)=>n===index?{...p,pct:old}:p)).valid){let low=0,high=1;for(let k=0;k<45;k++){const mid=(low+high)/2;parts[index].pct=old+(val-old)*mid;calculate().valid?low=mid:high=mid}parts[index].pct=old+(val-old)*Math.max(0,low-1e-7);toast(mixSettings.nicotineLocked?'That change is limited by the nicotine target.':'That change is limited by the bottle volume.')}edited=true;const row=source.closest('.ingredient-row');row.querySelector('[data-lock]').checked=true;renderWeights();}
function bindParts(){bindStrengthOptions();$$('[data-lock]').forEach(e=>e.onchange=()=>{setBenchIngredientLock(+e.dataset.lock,e.checked)});$$('[data-ceiling]').forEach(e=>e.onchange=()=>{const id=+e.dataset.ceiling;if(!Number.isFinite(+e.value))return;balancePrefs.ceilings[id]=Math.max(0,Math.min(ingredients[id].max,+e.value));saved.balance=balancePrefs;persist();renderWeights()});$$('input[data-pct],input[data-absolute]').forEach(e=>e.onchange=()=>{const index=+(e.dataset.pct??e.dataset.absolute);if(e.value==='')syncBenchAmounts();else changePart(index,e.valueAsNumber,e)});$$('[data-range]').forEach(e=>e.oninput=()=>changePart(+e.dataset.range,+e.value,e));$$('[data-remove]').forEach(e=>e.onclick=()=>removeBenchIngredient(+e.dataset.remove))}
function renderWeights({preserveBenchDraft=false}={}){applyAutomaticBalance();renderStrengthSummary();renderBalance();const c=calculate();renderNicotineControls(c);renderMixBench(c,preserveBenchDraft);renderFlavourProfile(c);$('#weighing').innerHTML=`<div class="weigh-head"><div class="eyebrow">Your recipe, balanced</div><h2>Mix this recipe.</h2>${unitSwitch()}${scalePrecisionControl()}<details class="weight-explainer"><summary>How weights are calculated</summary><p>Millilitres are converted to grams using each ingredient’s estimated density, based on its PG/VG composition. Both neutral base options use the same 50/50 PG/VG density estimate. Vegetable glycerine (VG) is heavier per millilitre than propylene glycol (PG), so 1 ml isn’t necessarily 1 g. Weights are approximate.</p></details><div class="weigh-meta"><span>${benchNumber(volume)} ml total</span><span>${c.valid?formatNicotine(c.actual)+' mg/ml':'Target unavailable'}</span><span>${parts.filter(p=>p.pct>0).length} flavour layers</span></div></div><div class="composition" aria-hidden="true">${c.rows.map((r,j)=>`<span style="width:${Math.max(0,r.pct)}%;background:${palette[j%palette.length]}"></span>`).join('')}</div><div class="calc-body">${c.rows.some(r=>r.hypothetical)?'<p class="hypothetical-label">Hypothetical recipe: includes variants not marked Mine.</p>':''}${c.valid?c.rows.map(r=>`<div class="weigh-row"><div class="name">${ingredientLink(r.id,r.name)}<small>${r.id<2?'↳ '+r.role:r.pct.toFixed(2)+'% of your blend'} · ${mixingUnit==='g'?r.ml.toFixed(3)+' ml':r.g.toFixed(3)+' g'}</small></div><div class="grams">${weightTargetMarkup(r)}</div></div>`).join('')+`<div class="total flex"><span>Total blend</span><strong>${(mixingUnit==='ml'?volume:c.totalG).toFixed(3)} <small>${mixingUnit}</small></strong></div>${mixingUnit==='g'&&c.rows.some(r=>scaleReading(r.g)===null)?'<p class="micro scale-review">Some ingredients are below the selected scale increment. Review their amounts before mixing.</p>':''}<button id="mixMode" class="primary full">Start guided mixing →</button><div class="flex" style="margin-top:12px"><button id="copyRecipe" class="text-button">Copy recipe</button>${mixingUnit==='g'?'<button id="roundToScale" class="text-button">Round to my scale</button>':''}<button id="journalFromWeights" class="text-button">＋ Log this batch</button></div><p class="micro">${mixingUnit==='g'?'Scale targets are rounded. The recipe amounts and total retain their calculated values.':'Measure each ingredient separately · amounts in millilitres'}</p>`:'<div class="status-error">${mixConflict(c)}<br><button class="text-button" id="fit">Rebalance the flavours →</button></div>'}</div>`;bindMixPreferences();if(c.valid){$('#mixMode').onclick=()=>mixMode();$('#copyRecipe').onclick=copyRecipe;if($('#roundToScale'))$('#roundToScale').onclick=roundToScale;$('#journalFromWeights').onclick=()=>journalForm()}else $('#fit').onclick=()=>{fit();renderParts();renderWeights()}}
function openModal(content){$('#modal').innerHTML='<button class="close" aria-label="Close dialog">×</button>'+content;$('#modal .close').onclick=()=>$('#modal').close();if(!$('#modal').open)$('#modal').showModal()}
function addIngredient(){const available=ingredients.slice(2).filter(i=>!parts.some(p=>p.id===i.id));openModal(`<h2>A new layer.</h2><input class="search full" id="ingredientSearch" placeholder="Find an ingredient…" aria-label="Find ingredient"><div id="choices">${available.map(i=>`<button class="choice" data-add="${i.id}"><span>${esc(i.name)}<br><small>${esc(i.type)} · ${i.nic} mg/ml</small></span><span>＋</span></button>`).join('')||'<p>All your ingredients are on the bench.</p>'}</div>`);$('#ingredientSearch').oninput=e=>$$('[data-add]').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase()));$$('[data-add]').forEach(b=>b.onclick=()=>{const i=ingredients[+b.dataset.add];addBenchIngredient(i);$('#modal').close();renderParts();renderWeights()})}
function isOwnRecipe(recipe){
 return saved.custom.some(r=>r.id===recipe.id);
}

function recipeNameKey(name){
 return name.trim().normalize('NFC').toLowerCase();
}

function variationName(name){
 const suffix=' · my variation';
 return name.trim().slice(0,100-suffix.length).trimEnd()+suffix;
}

function savedRecipeDetails(recipe){
 const size=recipeBatchVolume(recipe);
 const flavours=recipe.parts.filter(p=>p.pct>0).map(p=>`${ingredients[p.id].name} ${benchNumber(p.pct)}%`);
 return [...(size?[benchNumber(size)+' ml']:[]),...flavours].join(' · ');
}

function saveRecipe(){
 const result=calculate();
 if(!result.valid){toast('Resolve the recipe calculation before saving.');return;}
 const revision={
  parts:structuredClone(parts).map(({balanceBasePct,...p})=>p),
  mixSettings:mixSnapshot(result),
  complexity:Math.min(5,Math.max(1,Math.ceil(parts.length*.75)))
 };
 const source=selected;
 function commit(name,profile,existing){
  function write(){
   // Read the latest notebook before checking the name and replacing a recipe.
   try{
    const latest=JSON.parse(localStorage.getItem('misty-notebook-v1'));
    if(latest&&Array.isArray(latest.custom)&&Array.isArray(latest.favs)&&Array.isArray(latest.journal))saved=latest;
   }catch{}
   if(existing){
    const current=saved.custom.find(r=>r.id===existing.id);
    if(!current){promptNew(name,profile);toast('The original recipe was removed. Save a new copy.');return;}
    if(JSON.stringify(current)!==JSON.stringify(existing)){confirmOverwrite([current],profile);return;}
   }else{
    const matches=saved.custom.filter(r=>recipeNameKey(r.name)===recipeNameKey(name));
    if(matches.length){confirmOverwrite(matches,profile);return;}
   }
   const next=existing
    ? {...existing,...revision,profile}
    : {...structuredClone(source),...revision,id:'custom-'+uid(),name,profile,artKey:recipeArt(source),match:null,
      why:'Your own variation, made on the mixing bench.',weakness:'Keep an eye on the balance as your blend settles.'};
   delete next.volume;
   const previous=saved.custom;
   saved.custom=existing?previous.map(r=>r.id===existing.id?next:r):[...previous,next];
   if(!persist()){saved.custom=previous;return;}
   $('#modal').close();
   selected=next;
   edited=false;
   toast(existing?'Recipe updated.':'Your recipe is in the collection.');
   renderLab();
  }
  if(navigator.locks)navigator.locks.request('misty-save-recipe',write).catch(()=>toast('Could not save this recipe.'));
  else write();
 }
 function confirmOverwrite(matches,profile){
  const name=matches[0].name;
  const choose=matches.length>1?`<fieldset class="overwrite-choices"><legend>Which saved recipe should be replaced?</legend>
   ${matches.map((r,i)=>`<label><input type="radio" name="overwriteRecipe" value="${i}"> <span>${esc(r.name)}<small>${esc(savedRecipeDetails(r)||'No added flavours')}</small></span></label>`).join('')}</fieldset>`:'';
  openModal(`<h2>Overwrite “${esc(name)}”?</h2>
   <p>Save your changes to the existing recipe or keep them as a new recipe.</p>${choose}
   <div class="actions"><button id="saveNewRecipe" class="secondary">Save New</button>
   <button id="overwriteRecipe" class="primary" ${choose?'disabled':''}>Overwrite</button></div>`);
  $$('[name="overwriteRecipe"]').forEach(option=>option.onchange=()=>{$('#overwriteRecipe').disabled=false;});
  $('#overwriteRecipe').onclick=()=>{
   const index=choose?Number($('[name="overwriteRecipe"]:checked').value):0;
   commit(matches[index].name,profile,matches[index]);
  };
  $('#saveNewRecipe').onclick=()=>promptNew(variationName(name),profile);
  $('#saveNewRecipe').focus();
 }
 function promptNew(name,profile){
  openModal(`<h2>Save a new recipe</h2><form id="saveForm">
   <label for="recipeName">Recipe name</label><input id="recipeName" class="text-input" maxlength="100" required value="${esc(name)}">
   <label for="recipeDescription">Flavour notes</label><textarea id="recipeDescription">${esc(profile)}</textarea>
   <div class="actions"><button class="primary" type="submit">Save recipe</button></div></form>`);
  $('#recipeName').focus();
  $('#saveForm').onsubmit=e=>{
   e.preventDefault();
   const proposed=$('#recipeName').value.trim(),notes=$('#recipeDescription').value.trim();
   if(!proposed){$('#recipeName').focus();return;}
   commit(proposed,notes);
  };
 }
 if(isOwnRecipe(source))confirmOverwrite([source],source.profile);
 else promptNew(variationName(source.name),source.profile);
}
function renderCollection(){const list=allRecipes().filter(r=>(r.name+' '+r.profile).toLowerCase().includes(query.toLowerCase())).filter(r=>filter==='all'||filter==='favs'&&saved.favs.includes(r.id)||filter==='custom'&&r.id.startsWith('custom-')||filter==='simple'&&r.style==='Simple'||filter==='layered'&&r.style==='Layered').sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='complexity'?a.complexity-b.complexity:(b.match??0)-(a.match??0));$('#main').innerHTML=`<div class="page-head"><div class="eyebrow"><span class="eyebrow-rule"></span>The recipe collection</div><h1>Find your next favourite.</h1><p>Old favourites, new curiosities, and the recipes you make your own.</p></div><div class="toolbar"><input id="recipeSearch" class="search" type="search" placeholder="Search flavours or recipes…" aria-label="Search recipes" value="${esc(query)}"><select id="recipeFilter" class="select" aria-label="Filter recipes"><option value="all">All recipes</option><option value="favs">My favourites</option><option value="simple">Simple blends</option><option value="layered">Layered blends</option><option value="custom">My creations</option></select><select id="recipeSort" class="select" aria-label="Sort recipes"><option value="match">Best profile match</option><option value="complexity">Simplest first</option><option value="name">Name A to Z</option></select><button id="newBlend" class="primary">＋ A blank canvas</button></div><div class="collection-grid">${list.map(r=>card(r)).join('')||'<p class="no-results">No recipes here yet. Try another filter.</p>'}</div><p class="micro" style="margin-top:25px">Profile match is a playful score for the collection’s berry, cooling and candy flavour theme. Complexity describes the blend, not its quality.</p>`;$('#recipeFilter').value=filter;$('#recipeSort').value=sort;$('#recipeSearch').oninput=e=>{const cursor=e.target.selectionStart;query=e.target.value;renderCollection();$('#recipeSearch').focus();$('#recipeSearch').setSelectionRange(cursor,cursor)};$('#recipeFilter').onchange=e=>{filter=e.target.value;renderCollection()};$('#recipeSort').onchange=e=>{sort=e.target.value;renderCollection()};$('#newBlend').onclick=()=>{selected={id:'blank',name:'An untold secret',profile:'Your blank canvas. Pick a flavour and follow your curiosity.',parts:[],settle:'1-3 days'};parts=[];flexibleVolume=false;mixSettings.exactAmounts=false;resetBenchDraft();resetFlavourProfile();edited=false;setView('lab')};bindCards()}
function confirmDeleteRecipe(id){const r=saved.custom.find(r=>r.id===id);openModal(`<h2>Delete this recipe?</h2><p>${esc(r.name)}</p><p class="muted">Your journal entries will stay in your notebook.</p><div class="actions"><button id="cancelDelete" class="secondary">Keep it</button><button id="doDelete" class="primary">Delete recipe</button></div>`);$('#cancelDelete').onclick=()=>$('#modal').close();$('#doDelete').onclick=()=>{saved.custom=saved.custom.filter(r=>r.id!==id);saved.favs=saved.favs.filter(x=>x!==id);persist();$('#modal').close();renderCollection()}}
function recipeText(){
 const c=calculate();
 const scale=mixingUnit==='g'? ` · scale ${(10**-weightPrecision).toFixed(weightPrecision)} g`:'';
 const lines=c.rows.map(r=>{
  const exact=`${mixingUnit==='g'?estimatedGrams(r.g):r.ml.toFixed(3)} ${mixingUnit} (${(mixingUnit==='g'?r.ml:r.g).toFixed(3)} ${mixingUnit==='g'?'ml':'g'})`;
  if(mixingUnit==='ml')return `${r.name}: ${exact}`;
  const reading=scaleReading(r.g);
  const guide=reading===null?belowScaleText():`scale target ${reading.toFixed(weightPrecision)} g`;
  return `${r.name}: ${exact} · ${guide}`;
 });
 return `${selected.name}\n${benchNumber(volume)} ml · ${formatNicotine(c.actual)} mg/ml\nMix by ${mixingUnit==='g'?'weight':'volume'}${scale}\n\n${lines.join('\n')}\n\nRecipe total: ${(mixingUnit==='ml'?volume:c.totalG).toFixed(3)} ${mixingUnit}\nMisty Secrets`;
}
async function copyRecipe(){try{await navigator.clipboard.writeText(recipeText());toast('Recipe copied.')}catch{openModal('<h2>Your recipe</h2><textarea class="full" style="min-height:320px" readonly>'+esc(recipeText())+'</textarea>')}}
function mixMode(){
 const snapshot=calculate();
 if(!snapshot.valid||!snapshot.rows.length)return;
 const byWeight=mixingUnit==='g';
 const readings=byWeight?snapshot.rows.map(r=>scaleReading(r.g)):[];
 const canUseCumulative=byWeight&&readings.every(reading=>reading!==null);
 let index=0,cumulative=false;
 function draw(){
  const r=snapshot.rows[index];
  const belowIncrement=byWeight&&readings[index]===null;
  const scaleTarget=cumulative
   ?readings.slice(0,index+1).reduce((sum,reading)=>sum+reading,0)
   :readings[index];
  const amount=!byWeight?r.ml.toFixed(3):belowIncrement?estimatedGrams(r.g):scaleTarget.toFixed(weightPrecision);
  const prompt=belowIncrement?'This ingredient is below the selected scale increment.'
   :!byWeight?'Measure and add this ingredient:'
    :cumulative?'Keep the scale running. Add until it reads:':'Tare your scale, then add:';
  const last=index===snapshot.rows.length-1;
  openModal(`<span class="eyebrow">Guided mixing · ${index+1} of ${snapshot.rows.length}</span>
   <div class="progress-dots">${snapshot.rows.map((_,j)=>`<span class="${j<=index?'done':''}"></span>`).join('')}</div>
   <div class="mix-step"><p>${prompt}</p>
   <div class="weight-big">${amount} <span style="font-size:24px">${mixingUnit}</span></div>
   <h3>${ingredientLink(r.id,r.name)}</h3>
   <p style="margin-top:12px">${byWeight&&!belowIncrement?estimatedGrams(r.g)+' g in recipe · ':''}${r.ml.toFixed(3)} ml · ${r.pct.toFixed(2)}% of your bottle</p>
   ${belowIncrement?`<p class="micro">${belowScaleText()}. Review your batch size or use a finer scale before continuing.</p>`:''}</div>
   ${canUseCumulative?`<button id="weighMode" class="text-button full">Use ${cumulative?'tare between ingredients':'cumulative weights'} instead</button>`:''}
   <div class="actions"><button id="previousStep" class="secondary" ${index===0?'disabled':''}>Back</button>
   <button id="nextStep" class="primary">${belowIncrement?'Back to recipe':last?'Finish batch ✓':'Added. Next ingredient →'}</button></div>`);
  $('#previousStep').onclick=()=>{index--;draw();};
  if($('#weighMode'))$('#weighMode').onclick=()=>{cumulative=!cumulative;draw();};
  $('#nextStep').onclick=()=>{
   if(belowIncrement){
    $('#modal').close();
    $('#weightPrecision')?.focus();
    return;
   }
   if(!last){index++;draw();return;}
   openModal(`<div class="mix-step"><span class="flavour-icon" style="margin:auto">✧</span><h2 style="margin-top:20px">A secret, bottled.</h2><p>${benchNumber(volume)} ml of ${esc(selected.name)}.<br>Your next chapter starts with a tasting note.</p></div><div class="actions"><button id="finishMix" class="secondary">All done</button><button id="logMix" class="primary">Log this batch ↗</button></div>`);
   $('#finishMix').onclick=()=>$('#modal').close();
   $('#logMix').onclick=()=>journalForm();
  };
 }
 draw();
}
function dateOnly(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function journalForm(entry=null){if(!entry&&!calculate().valid){toast('Resolve the recipe calculation before logging a batch.');return}const initial=entry||{name:selected.name,date:dateOnly(),rating:0,notes:'',volume,target:calculate().actual,mixSettings:mixSnapshot(),parts:structuredClone(parts).map(({balanceBasePct,...p})=>p)};openModal(`<h2>${entry?'Revisit this secret.':'A note to your future self.'}</h2>${initial.parts.some(p=>p.hypothetical)?'<p class="hypothetical-label">Hypothetical recipe: includes variants not marked Mine.</p>':''}<form id="journalForm"><label for="batchName">Batch name</label><input id="batchName" class="text-input" required maxlength="100" value="${esc(initial.name)}"><div class="flex"><div style="flex:1"><label for="mixDate">Mixed on</label><input id="mixDate" class="text-input" type="date" required value="${esc(initial.date)}"></div><div style="flex:1"><label for="rating">Your rating</label><select id="rating" class="select"><option value="0">Not tasted yet</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${'★'.repeat(n)} ${n}/5</option>`).join('')}</select></div></div><label for="tastingNotes">Tasting notes</label><textarea id="tastingNotes" placeholder="Berry depth? Too much violet? What would you change?">${esc(initial.notes)}</textarea><p class="micro">${initial.volume} ml · ${formatNicotine(initial.target)} mg/ml · recipe saved with this entry</p><div class="actions"><button type="submit" class="primary">Save to my journal</button></div></form>`);$('#rating').value=initial.rating;$('#journalForm').onsubmit=e=>{e.preventDefault();const record={...initial,id:initial.id||'batch-'+uid(),name:$('#batchName').value.trim(),date:$('#mixDate').value,rating:+$('#rating').value,notes:$('#tastingNotes').value};if(!record.name)return;if(entry)saved.journal=saved.journal.map(j=>j.id===entry.id?record:j);else saved.journal.unshift(record);if(persist()){$('#modal').close();toast('A new page in your flavour story.');if(view==='journal')renderJournal()}}}
function renderJournal(){const list=[...saved.journal].sort((a,b)=>b.date.localeCompare(a.date));$('#main').innerHTML=`<div class="page-head"><div class="eyebrow"><span class="eyebrow-rule"></span>Your tasting journal</div><h1>Every bottle tells a story.</h1><p>Keep the hits. Learn from the almosts. Make the next one even better.</p><div class="stats-row"><div><strong>${list.length}</strong><span>batches bottled</span></div><div><strong>${list.filter(j=>j.rating>=4).length}</strong><span>personal favourites</span></div><div><strong>${list.filter(j=>j.rating).length? (list.filter(j=>j.rating).reduce((a,j)=>a+j.rating,0)/list.filter(j=>j.rating).length).toFixed(1):'·'}</strong><span>average rating / 5</span></div></div></div><div class="section-title"><h2>The notebook</h2><button id="newJournal" class="primary">＋ Log the current blend</button></div>${list.length?list.map(j=>{const age=Math.max(0,Math.floor((new Date(dateOnly()+'T12:00:00')-new Date(j.date+'T12:00:00'))/86400000));return `<article class="journal-card"><div class="journal-top"><div><span class="journal-date">${esc(j.date)} · ${j.volume} ml · ${formatNicotine(j.target)} mg/ml</span><h3>${esc(j.name)}</h3>${j.parts.some(p=>p.hypothetical)?'<span class="pill">Hypothetical variants</span>':''}</div><span class="stars">${j.rating?'★'.repeat(j.rating)+'☆'.repeat(5-j.rating):'Untasted'}</span></div><p>${esc(j.notes||'A fresh page. Add your first impressions when you are ready.')}</p><div class="settle-track">${[1,3,7].map(d=>`<span class="${age>=d?'ready':''}">${age>=d?'✓':'◷'} Day ${d} · ${age>=d?'ready to revisit':'in '+(d-age)+' days'}</span>`).join('')}</div><div class="flex"><button class="text-button" data-revisit="${esc(j.id)}">Update tasting notes ↗</button><button class="text-button" data-remix="${esc(j.id)}">Remix this batch</button><button class="text-button" data-deletebatch="${esc(j.id)}">Delete</button></div></article>`}).join(''):`<div class="empty"><span style="font-size:35px">✧</span><h2>Your flavour story starts here.</h2><p>Log a batch from the mixing bench, then come back as it settles.</p><button id="emptyLab" class="primary">Head to the lab →</button></div>`}<p class="micro">Your notebook is saved in this browser. Export a backup to take it to another device.</p>`;$('#newJournal').onclick=()=>journalForm();$('#emptyLab')?.addEventListener('click',()=>setView('lab'));$$('[data-revisit]').forEach(b=>b.onclick=()=>journalForm(saved.journal.find(j=>j.id===b.dataset.revisit)));$$('[data-remix]').forEach(b=>b.onclick=()=>{const j=saved.journal.find(j=>j.id===b.dataset.remix);selected={id:'remix',name:j.name,profile:'A blend from your tasting journal.',parts:j.parts,mixSettings:j.mixSettings??{...defaultMixSettings(),target:j.target},settle:'1-3 days'};parts=structuredClone(j.parts);volume=j.volume;restoreMix({...selected,mixSettings:{...selected.mixSettings,batchVolume:j.volume}});resetFlavourProfile();edited=false;setView('lab')});$$('[data-deletebatch]').forEach(b=>b.onclick=()=>{openModal('<h2>Remove this journal entry?</h2><div class="actions"><button class="secondary" id="keepBatch">Keep it</button><button class="primary" id="removeBatch">Delete entry</button></div>');$('#keepBatch').onclick=()=>$('#modal').close();$('#removeBatch').onclick=()=>{saved.journal=saved.journal.filter(j=>j.id!==b.dataset.deletebatch);persist();$('#modal').close();renderJournal()}})}
function ingredientListText(){const csvCell=value=>{const text=String(value??'');return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text};return ingredients.map(i=>[i.name,i.productUrl||''].map(csvCell).join(',')).join('\r\n')+'\r\n'}
function downloadIngredientList(){const blob=new Blob([ingredientListText()],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='misty-secrets-ingredients.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function renderStock(){const list=ingredients.filter(i=>(i.name+' '+i.type).toLowerCase().includes(query.toLowerCase()));$('#main').innerHTML=`<div class="page-head"><div class="eyebrow"><span class="eyebrow-rule"></span>Your flavour cabinet</div><h1>A collection of possibilities.</h1><p>18 bottles. Plenty of personality. All the ingredients behind your next blend.</p></div><div class="toolbar"><input id="stockSearch" type="search" class="search" placeholder="Search your ingredients…" aria-label="Search ingredients" value="${esc(query)}"><button id="downloadIngredientList" class="secondary">Download list (.txt) ↓</button></div><div class="stock-grid">${list.map(i=>`<article class="stock-card">${artTag(flavourArt[i.id],'stock-art','Flavour-inspired illustration for '+i.name)}<span class="pill">${esc(i.type)}</span>${i.favorite?' <span class="pill">A known favourite</span>':''}<h3>${ingredientLink(i.id,i.name)}</h3><p>${esc(i.brand)}${i.role?' · '+esc(i.role):''}</p>${strengthMode?strengthListingMarkup(i):''}<div class="stock-stats"><span>${i.nic} mg/ml<small>Nicotine</small></span><span>${i.carrier==='Végétol/VG'?'40 / 60':i.pg!==''?i.pg+' / '+i.vg:'Unspecified'}<small>${i.carrier==='Végétol/VG'?'Végétol / VG':'PG / VG'}</small></span><span>${i.density.toFixed(3)}<small>Est. g/ml</small></span></div>${i.id<2?'<p class="micro">Comparable LPV product; your bottle brand is not recorded.</p>':''}${i.soft?'<p style="margin-top:15px;color:var(--purple)">A little goes a long way. Start with a small accent.</p>':''}${i.id>1?`<button class="text-button" style="margin-top:15px" data-stockadd="${i.id}">Add to the current blend ＋</button>`:''}</article>`).join('')||'<p class="no-results">No matching ingredients.</p>'}</div><p class="micro" style="margin-top:25px">Recipe variations, favourites and journal entries are stored only in this browser.</p>`;$('#downloadIngredientList').onclick=downloadIngredientList;$('#stockSearch').oninput=e=>{const pos=e.target.selectionStart;query=e.target.value;renderStock();$('#stockSearch').focus();$('#stockSearch').setSelectionRange(pos,pos)};$$('[data-stockadd]').forEach(b=>b.onclick=()=>{const i=ingredients[+b.dataset.stockadd];if(parts.some(p=>p.id===i.id)){toast('That ingredient is already on the bench.')}else{addBenchIngredient(i)}setView('lab');$('#bench').scrollIntoView({behavior:'smooth'})})}
function validBatchVolume(value){return Number.isFinite(value)&&value>0;}
function validMixSettings(s){
 return s===undefined||(s&&typeof s.nicotineLocked==='boolean'&&[0,6].includes(s.baseNic)&&
  typeof s.boosterAvailable==='boolean'&&Number.isFinite(s.boosterPct)&&s.boosterPct>=0&&s.boosterPct<=100&&
  Number.isFinite(s.target)&&s.target>=0&&s.target<=20&&
  (s.batchVolume===undefined||validBatchVolume(s.batchVolume))&&
  (s.flexibleVolume===undefined||typeof s.flexibleVolume==='boolean')&&
  (s.exactAmounts===undefined||typeof s.exactAmounts==='boolean'));
}
function validParts(ps){return Array.isArray(ps)&&ps.length<=16&&new Set(ps.map(p=>p.id)).size===ps.length&&ps.every(p=>Number.isInteger(p.id)&&p.id>=2&&p.id<ingredients.length&&Number.isFinite(p.pct)&&p.pct>=0&&p.pct<=100&&typeof p.role==='string'&&(p.strength===undefined||(Number.isFinite(p.strength)&&p.strength>=0&&p.strength<=20))&&(p.variantDensity===undefined||(Number.isFinite(p.variantDensity)&&p.variantDensity>=1&&p.variantDensity<=1.3))&&(p.hypothetical===undefined||typeof p.hypothetical==='boolean'))}
function validateBackup(a){return a&&a.format==='misty-secrets-v1'&&validVariants(a.notebook?.variants)&&a.notebook&&['custom','journal','favs'].every(k=>Array.isArray(a.notebook[k]))&&a.notebook.custom.every(r=>typeof r.id==='string'&&r.id.startsWith('custom-')&&typeof r.name==='string'&&typeof r.profile==='string'&&Number.isFinite(r.complexity)&&validParts(r.parts)&&validMixSettings(r.mixSettings))&&a.notebook.journal.every(j=>typeof j.id==='string'&&typeof j.name==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(j.date)&&validBatchVolume(j.volume)&&Number.isFinite(j.target)&&j.target>=0&&j.target<=20&&validMixSettings(j.mixSettings)&&Number.isInteger(j.rating)&&j.rating>=0&&j.rating<=5&&typeof j.notes==='string'&&validParts(j.parts))&&a.notebook.favs.every(f=>typeof f==='string')}

const balancePrefs=saved.balance&&typeof saved.balance==='object'?saved.balance:{mode:'classic',strength:1,ceilings:{}};
if(!balancePrefs.ceilings||typeof balancePrefs.ceilings!=='object')balancePrefs.ceilings={};
let balanceUndo=null,lastBalance=null;
function balanceInputs(ps){return ps.map(({balanceBasePct,...p})=>({...p,pct:Number.isFinite(balanceBasePct)?balanceBasePct:p.pct}))}
function applyAutomaticBalance(){
 const input=balanceInputs(parts);
 lastBalance=null;
 if(balancePrefs.mode!=='flavour'||mixSettings.exactAmounts){parts=input;return}
 const result=proposeBalance(input);lastBalance=result;
 parts=result.invalid?input:result.parts.map((p,n)=>p.pct>input[n].pct+.000001?{...p,balanceBasePct:input[n].pct}:p);
 if(result.changes.length)edited=true;
}
function balanceRole(p){const i=ingredients[p.id];return i.type==='Additive'?'Cooling / hit: no automatic increase':i.soft?'Strong accent: no automatic increase':/Aroma/.test(i.type)?'Character concentrate':'Main fruit body'}
function tasteCeiling(p){const custom=balancePrefs.ceilings[p.id];if(Number.isFinite(custom))return Math.min(ingredients[p.id].max,Math.max(0,custom));const i=ingredients[p.id],reference=selected.parts.find(q=>q.id===p.id)?.pct??p.pct;return Math.min(i.max,i.soft||(/Aroma/.test(i.type)?Math.max(reference,Math.min(i.default,reference*1.25)):Math.max(reference,reference*1.8)))}
function flavourTags(id){return ({2:['tropical','citrus'],4:['berry','anise','cool'],6:['citrus','cool'],7:['berry','citrus'],8:['banana','candy'],9:['dessert','candy'],10:['floral','candy'],11:['citrus','cool'],13:['citrus'],14:['berry','cool'],15:['banana','candy'],16:['berry','cool'],17:['candy','tropical'],3:['cool'],12:['cool']})[id]||[]}
function proposeBalance(ps=parts){
 const out=structuredClone(ps), originalTotal=selected.parts.reduce((a,p)=>a+p.pct,0),total=ps.reduce((a,p)=>a+p.pct,0),gap=Math.max(0,originalTotal-total);
 if(!calculate(ps).valid)return {parts:out,gap,filled:0,changes:[],invalid:true};
 const missing=selected.parts.filter(p=>p.pct>(ps.find(q=>q.id===p.id)?.pct??0)).flatMap(p=>flavourTags(p.id));
 const strength=[.35,.65,1][Number(balancePrefs.strength)]??.65;
 const candidates=out.filter(p=>!p.locked&&p.pct>0&&ingredients[p.id].type!=='Additive'&&!ingredients[p.id].soft).map(p=>{const i=ingredients[p.id],concentrate=/Aroma/.test(i.type),overlap=flavourTags(p.id).filter(t=>missing.includes(t)).length,ceiling=tasteCeiling(p),room=Math.max(0,(ceiling-p.pct)*strength);return {p,room,weight:(overlap?1+overlap:0)*(concentrate?.18:1),reason:concentrate?'Small character adjustment':'Compatible fruit body'};}).filter(c=>c.room>0&&c.weight>0);
 let left=gap;
 for(let pass=0;pass<20&&left>1e-6;pass++){
  const active=candidates.filter(c=>c.room>1e-6),sum=active.reduce((a,c)=>a+c.weight,0);if(!sum)break;let added=0;
  for(const c of active){const request=Math.min(c.room,left*c.weight/sum),old=c.p.pct;let lo=0,hi=request;for(let k=0;k<35;k++){const mid=(lo+hi)/2;c.p.pct=old+mid;calculate(out).valid?lo=mid:hi=mid}c.p.pct=old+lo;c.room-=lo;added+=lo;if(lo<request-1e-6)c.room=0;}
  left-=added;if(added<1e-6)break;
 }
 // Round increases down so rounding never crosses a feasibility or ceiling boundary.
 for(const p of out){const old=ps.find(q=>q.id===p.id).pct;p.pct=old+Math.floor(Math.max(0,p.pct-old)*1000)/1000}
 const changes=out.filter(p=>p.pct>(ps.find(q=>q.id===p.id)?.pct??0)+1e-6).map(p=>({id:p.id,before:ps.find(q=>q.id===p.id).pct,after:p.pct,reason:candidates.find(c=>c.p.id===p.id)?.reason}));
 return {parts:out,gap,filled:changes.reduce((a,c)=>a+c.after-c.before,0),changes,invalid:!calculate(out).valid};
}
function renderBalance(){const el=$('#balancePanel');if(!el)return;const proposal=lastBalance||proposeBalance(),c=calculate(),distance=selected.parts.reduce((a,p)=>a+Math.abs(p.pct-(parts.find(q=>q.id===p.id)?.pct??0)),0)+parts.filter(p=>!selected.parts.some(q=>q.id===p.id)).reduce((a,p)=>a+p.pct,0),missing=selected.parts.filter(p=>p.pct-(parts.find(q=>q.id===p.id)?.pct??0)>5);
 el.innerHTML=`<div class="eyebrow">Flavour balance</div><label>Fill mode <select id="balanceMode" class="select"><option value="classic">Classic fill</option><option value="flavour">Flavour balance</option></select></label><p class="micro">${mixSettings.exactAmounts?'Bottle amounts are kept as applied. Choose Flavour balance to resume automatic flavour adjustments.':'Flavour balance updates the mix automatically. Manual edits lock that ingredient; unlocked compatible flavours can increase within taste ceilings. Classic fill restores your manual amounts.'}</p><div class="balance-metrics">Distance from original: ${distance.toFixed(1)} percentage points · Neutral fill: ${c.valid?(c.base/volume*100).toFixed(1)+'%':'unavailable'}</div>${balancePrefs.mode==='flavour'&&!mixSettings.exactAmounts?`<label>Balance strength <select id="balanceStrength" class="select"><option value="0">Gentle</option><option value="1">Balanced</option><option value="2">Adventurous</option></select></label><p>${proposal.invalid?'Resolve the volume or nicotine conflict first.':proposal.gap<.001?'No missing flavour volume to replace.':proposal.changes.length?'Automatic additions:':'No compatible room within the current locks and taste ceilings.'}</p>${proposal.changes.map(x=>`<div class="balance-change"><strong>${ingredientLink(x.id)}</strong><span>${(x.before*volume/100).toFixed(3)} → ${(x.after*volume/100).toFixed(3)} ml</span><small>${x.reason}</small></div>`).join('')}<p class="micro">${(proposal.filled*volume/100).toFixed(3)} ml automatically restored of ${(proposal.gap*volume/100).toFixed(3)} ml missing. ${(Math.max(0,proposal.gap-proposal.filled)*volume/100).toFixed(3)} ml left for classic fill.</p>${missing.length?'<p class="taste-note">Less '+missing.map(p=>esc(ingredients[p.id].name)).join(', ')+' character. Added fruit can change the blend; it cannot recreate the missing ingredient.</p>':''}`:'<p class="micro">Neutral base fills the space left by the flavours and any booster.</p>'}${balanceUndo?'<button id="undoBalance" class="secondary">Undo balance</button>':''}`;
 $('#balanceMode').value=mixSettings.exactAmounts?'classic':balancePrefs.mode;$('#balanceMode').onchange=e=>{mixSettings.exactAmounts=false;balancePrefs.mode=e.target.value;saved.balance=balancePrefs;persist();renderWeights()};if($('#balanceStrength')){$('#balanceStrength').value=balancePrefs.strength;$('#balanceStrength').onchange=e=>{balancePrefs.strength=+e.target.value;saved.balance=balancePrefs;persist();renderWeights()}}

}
$$('nav button').forEach(b=>b.onclick=()=>setView(b.dataset.view));$('.brand').onclick=e=>{e.preventDefault();setView('lab')};
function syncStyle(){const style=document.documentElement.dataset.style;$$('#styleMenu [data-style]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.style===style))});$('#styleToggle').title='Theme: '+({botanical:'Botanical Atelier',neon:'Neon Lab',paper:'Paper & Ink'}[style]||'Botanical Atelier')}
$('#styleToggle').onclick=()=>{const open=$('#styleMenu').hidden;$('#styleMenu').hidden=!open;$('#styleToggle').setAttribute('aria-expanded',String(open));};$$('#styleMenu [data-style]').forEach(b=>b.onclick=()=>{document.documentElement.dataset.style=b.dataset.style;try{localStorage.setItem('ms-style',b.dataset.style)}catch{}$('#styleMenu').hidden=true;$('#styleToggle').setAttribute('aria-expanded','false');syncStyle();$('#styleToggle').focus()});document.addEventListener('click',e=>{if(!e.target.closest('.theme-picker')){$('#styleMenu').hidden=true;$('#styleToggle').setAttribute('aria-expanded','false')}});document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#styleMenu').hidden=true;$('#styleToggle').setAttribute('aria-expanded','false')}});syncStyle();
function syncTheme(){const dark=document.documentElement.dataset.theme==='dark';$('#theme').textContent=dark?'☀':'☾';$('#theme').setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode')}
$('#theme').onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('ms-theme',document.documentElement.dataset.theme)}catch{}syncTheme()};syncTheme();
$('#backup').onclick=()=>{const blob=new Blob([JSON.stringify({format:'misty-secrets-v1',exportedAt:new Date().toISOString(),notebook:saved},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='misty-secrets-notebook-'+dateOnly()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Your notebook backup is ready.')};$('#restore').onclick=()=>$('#importFile').click();$('#importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2000000)throw Error();const data=JSON.parse(await f.text());if(!validateBackup(data))throw Error();openModal('<h2>Bring your notebook back.</h2><p>Recipes and tasting notes from this backup will be merged into your notebook. Entries with the same ID will use the backup version.</p><div class="actions"><button id="cancelImport" class="secondary">Cancel</button><button id="confirmImport" class="primary">Import notebook</button></div>');$('#cancelImport').onclick=()=>$('#modal').close();$('#confirmImport').onclick=()=>{for(const key of ['custom','journal'])saved[key]=[...new Map([...saved[key],...data.notebook[key]].map(r=>[r.id,r])).values()];saved.favs=[...new Set([...saved.favs,...data.notebook.favs])];if(data.notebook.variants)saved.variants={...saved.variants,...data.notebook.variants};persist();$('#modal').close();render();toast('Your notebook is back on the shelf.')}}catch{toast('That file is not a valid Misty Secrets notebook.')}finally{e.target.value=''}};
render();
window.Misty={StrengthEngine,strengthProposal,calculate,fit,proposeBalance,tasteCeiling,get parts(){return parts},get target(){return target},get volume(){return volume},validateBackup};
