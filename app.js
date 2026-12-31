'use strict';
const $=s=>document.querySelector(s), el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const specs={air_temp_c:['Room temperature (°C)','The temperature of the air around your machine.'],process_temp_c:['Machine working temperature (°C)','The temperature while the machine is running.'],rotational_speed_rpm:['Spinning speed (rpm)','How fast the machine spins per minute.'],torque_nm:['Turning force (Nm)','The twisting force used by the machine.'],tool_wear_min:['Cutting tool use (minutes)','How long the cutting tool has been used.']};
let data=null, lastReadings=null, charts={}, sessionId=localStorage.getItem('mc-session')||crypto.randomUUID();localStorage.setItem('mc-session',sessionId);
const history=()=>{try{return JSON.parse(localStorage.getItem('mc-history')||'[]')}catch{return []}};
function tab(name){
 $('#drive').hidden=!['home','predict'].includes(name);
 $('#launch').hidden=name!=='home';
 if(location.hash!=='#'+name)window.history.replaceState(null,'','#'+name);
 window.scrollTo(0,0);
 document.querySelectorAll('.tab').forEach(x=>x.hidden=x.id!==name);document.querySelectorAll('.nav,.mobile-nav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));if(name==='dashboard')setTimeout(()=>Object.values(charts).forEach(c=>c.resize()),50);window.dispatchEvent(new CustomEvent('machine-tab',{detail:name}));}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
$('#theme').addEventListener('click',()=>{document.body.classList.toggle('dark');localStorage.setItem('mc-theme',document.body.classList.contains('dark')?'dark':'light')});if(localStorage.getItem('mc-theme')==='dark')document.body.classList.add('dark');
function fields(){Object.entries(specs).forEach(([key,[label,help]])=>{const wrap=el('div',undefined,'field'),l=el('label',label);l.htmlFor=key;wrap.append(l,el('p',help));const row=el('div',undefined,'field-row'),levels=el('div',undefined,'levels');['low','normal','high'].forEach(v=>{let b=el('button',v[0].toUpperCase()+v.slice(1));b.type='button';b.dataset.level=v;b.addEventListener('click',()=>{if(!data)return;$('#'+key).value=data.inputs[key][v];sync();warn()});levels.append(b)});let input=el('input');input.id=key;input.type='number';input.step='any';input.required=true;input.setAttribute('aria-label',label);input.addEventListener('input',()=>{sync();warn()});row.append(levels,input);wrap.append(row);let range=el('input');range.type='range';range.id=key+'-slider';range.setAttribute('aria-label',label+' slider');range.disabled=true;range.addEventListener('input',()=>{input.value=range.value;sync();warn()});wrap.append(range);let scale=el('div',undefined,'range-labels');scale.append(el('span','Training minimum'),el('span','Training maximum'));wrap.append(scale);$('#fields').append(wrap)})}
function sync(){Object.keys(specs).forEach(k=>{const input=$('#'+k),slider=$('#'+k+'-slider');input.parentNode.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',!!data&&Number(input.value)===data.inputs[k][b.dataset.level]&&input.value!==''));if(data){const bounds=data.inputs[k];slider.min=bounds.min;slider.max=bounds.max;slider.step=k==='tool_wear_min'?'1':'0.1';slider.disabled=false;if(input.value!=='')slider.value=input.value;slider.style.setProperty('--pct',100*(slider.value-bounds.min)/(bounds.max-bounds.min)+'%');const labels=slider.nextElementSibling;labels.firstChild.textContent='Min '+bounds.min;labels.lastChild.textContent='Max '+bounds.max}})}
function warn(){if(!data)return;let warnings=[];for(const k of Object.keys(specs)){const i=$('#'+k),range=data.inputs[k];if(i.value!==''&&(Number(i.value)<range.min||Number(i.value)>range.max))warnings.push(`${specs[k][0]} is outside the training range (${range.min}–${range.max}).`)}if($('#air_temp_c').value!==''&&$('#process_temp_c').value!==''&&Number($('#process_temp_c').value)<=Number($('#air_temp_c').value))warnings.push('Working temperature is not above room temperature.');$('#input-warnings').textContent=warnings.join(' ')}
function example(values){$('#machine_type').value=values[0];Object.keys(specs).forEach((k,i)=>$('#'+k).value=values[i+1]);sync();warn()}fields();example(['M',26,36,1500,40,50]);$('#healthy').onclick=()=>example(['M',26,36,1500,40,50]);$('#worn').onclick=()=>example(['L',29,37,1300,62,230]);
async function post(url,body,ms){const c=new AbortController(),timer=setTimeout(()=>c.abort(),ms);try{const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:c.signal});if(!res.ok)throw Error(`Service returned HTTP ${res.status}.`);return await res.json()}catch(e){if(e.name==='AbortError')throw Error('The request timed out. Please try again.');if(e instanceof TypeError)throw Error('Could not connect. Check the webhook is active and permits this site (CORS), then retry.');throw e}finally{clearTimeout(timer)}}
const links={wear:['https://www.secotools.com/article/understanding_tool_wear','Review tool wear guidance'],power:['https://www.haascnc.com/service/troubleshooting-and-how-to/troubleshooting/spindle-motor---troubleshooting-guide.html','Review spindle motor guidance'],cooling:['https://www.haascnc.com/service/online-manuals/chip-and-coolant---service-manual/standard-flood-coolant.html','Review coolant guidance'],spindle:['https://www.mscdirect.com/betterMRO/troubleshooting-diagnosing-spindle-problems','Review spindle guidance']};
function kind(w){if(/tool wear|worn tool/i.test(w))return 'wear';if(/torque is high|power is high/i.test(w))return 'power';if(/cooling/i.test(w))return 'cooling';if(/power is low|outside the training data/i.test(w))return 'spindle';return null}
function illustration(type){
 const svg=$('#fallback').cloneNode(true);svg.removeAttribute('id');svg.removeAttribute('style');svg.classList.add('result-illustration',type);
 svg.setAttribute('aria-label',({fine:'Healthy machine',wear:'Worn cutting tool',cooling:'Overheating motor',power:'Spindle overload',spindle:'Check spindle',alert:'General alert'})[type]);
 svg.querySelectorAll('[id]').forEach(x=>x.id='r'+x.id);svg.querySelectorAll('[fill^="url"]').forEach(x=>x.setAttribute('fill',x.getAttribute('fill').replace('#','#r')));
 return svg
}
function showResult(r){const box=$('#result-content');box.className='';box.replaceChildren();const risk=r.prediction==='Failure risk',k=(r.warnings||[]).map(kind).find(Boolean);box.append(el('div',(risk?'⚠ ':'✓ ')+r.prediction,'result-status'),el('p',`Failure probability: ${(r.failure_probability*100).toFixed(1)}%`));let g=el('div',undefined,'gauge'+(risk?' risk':'')),bar=el('span');bar.style.width=(r.failure_probability*100)+'%';g.append(bar);box.append(g,illustration(risk?(k||'alert'):'fine'),el('h3','Recommended schedule'),el('p',r.schedule||'No schedule returned.'),el('h3','Likely reasons (simple rules)'));if(!r.warnings?.length)box.append(el('p','No specific warning was returned.'));(r.warnings||[]).forEach(w=>{const div=el('div',undefined,'reason');div.append(el('strong',w));const cat=kind(w);div.append(el('h4','How to fix'),el('p','Follow your site’s shutdown and isolation procedures. Ask a qualified technician to '+({wear:'inspect the cutting edges and assess whether the tool needs replacing.',cooling:'check coolant flow and the cooling system.',power:'review the load and inspect the spindle drive.',spindle:'verify the readings and inspect the spindle.'}[cat]||'review the warning before restarting.')));if(cat){let a=el('a',links[cat][1]+' ↗');a.href=links[cat][0];a.target='_blank';a.rel='noopener';div.append(a)}box.append(div)});let b=el('button','Ask about this result ↗','primary');b.type='button';b.onclick=()=>tab('chat');box.append(b);if(innerWidth<900)box.scrollIntoView({block:'center'});window.dispatchEvent(new CustomEvent('machine-result',{detail:{risk,part:k}}))}
$('#predict-form').addEventListener('submit',async e=>{e.preventDefault();let readings={machine_type:$('#machine_type').value};for(const k of Object.keys(specs)){const v=$('#'+k).value;if(v===''||!Number.isFinite(Number(v))){$('#predict-error').textContent='Please enter a valid number for each reading.';return}readings[k]=Number(v)}const button=$('#predict-button');button.disabled=true;button.textContent='Analysing…';$('#predict-error').textContent='';try{const r=await predictWithFallback(readings);lastReadings=readings;showResult(r);const h=history();h.push({date:new Date().toISOString(),prediction:r.prediction,probability:r.failure_probability});localStorage.setItem('mc-history',JSON.stringify(h.slice(-20)));recent()}catch(err){$('#predict-error').textContent=err.message+' Please retry.'}finally{button.disabled=false;button.textContent='Predict machine condition ↗'}});
const percent=v=>(v*100).toFixed(1)+'%';function chart(id,type,labels,datasets,options={}){if(charts[id])charts[id].destroy();charts[id]=new Chart($('#'+id),{type,data:{labels,datasets},options:{responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{labels:{boxWidth:9,usePointStyle:true}}},...options}})}
function setupDashboard(d){let items=[['Dataset rows',d.summary.rows.toLocaleString(),'Synthetic records'],['Failures',d.summary.failures.toLocaleString(),'In the dataset'],['Failure rate',percent(d.summary.failure_rate),'Across all records'],['Accuracy',percent(d.metrics.accuracy),'Test set'],['Precision',percent(d.metrics.precision),'Test set'],['Recall',percent(d.metrics.recall),'Test set'],['F1 score',percent(d.metrics.f1),'Test set'],['ROC AUC',percent(d.metrics.roc_auc),'Test set']];items.forEach(([a,b,c])=>{let div=el('div',undefined,'panel kpi');div.append(el('span',a),el('strong',b),el('small',c));$('#kpis').append(div)});const green='#077fbc',red='#ef6147';chart('loss','line',d.history.train_loss.map((_,i)=>i+1),[{label:'Training',data:d.history.train_loss,borderColor:green,pointRadius:0},{label:'Validation',data:d.history.val_loss,borderColor:'#e98b12',pointRadius:0}]);let mat=$('#matrix');[['True negative',d.confusion_matrix[0][0]],['False positive',d.confusion_matrix[0][1]],['False negative',d.confusion_matrix[1][0]],['True positive',d.confusion_matrix[1][1]]].forEach(([l,v])=>{let x=el('div');x.append(el('strong',v),el('span',l));mat.append(x)});chart('roc','scatter',null,[{label:'Model',data:d.roc.fpr.map((x,i)=>({x,y:d.roc.tpr[i]})),borderColor:green,showLine:true,pointRadius:0},{label:'Chance',data:[{x:0,y:0},{x:1,y:1}],borderColor:'#b2c2bd',borderDash:[5,5],showLine:true,pointRadius:0}],{scales:{x:{type:'linear',min:0,max:1,title:{display:true,text:'False positive rate'}},y:{min:0,max:1,title:{display:true,text:'True positive rate'}}}});chart('importance','bar',d.importance.map(x=>x.feature),[{label:'Drop in AUC',data:d.importance.map(x=>x.value),backgroundColor:'#8960ea',borderRadius:5}],{indexAxis:'y'});chart('types','bar',d.by_type.map(x=>({L:'Low (L)',M:'Medium (M)',H:'High (H)'})[x.type]),[{label:'Failure rate (%)',data:d.by_type.map(x=>x.failure_rate*100),backgroundColor:['#2875eb','#06ac9a','#ed9417'],borderRadius:5}],{scales:{y:{beginAtZero:true,max:100}}});Object.keys(specs).forEach(k=>{let o=el('option',specs[k][0]);o.value=k;$('#hist-select').append(o)});function hist(){const h=d.histograms[$('#hist-select').value];chart('hist','bar',h.labels,[{label:'Fine',data:h.fine,backgroundColor:green},{label:'Failed',data:h.failed,backgroundColor:red}])}$('#hist-select').onchange=hist;hist();chart('scatter','scatter',null,[{label:'Fine ○',data:d.scatter.filter(x=>!x.failure).map(x=>({x:x.rotational_speed_rpm,y:x.torque_nm})),backgroundColor:green,pointStyle:'circle'},{label:'Failed △',data:d.scatter.filter(x=>x.failure).map(x=>({x:x.rotational_speed_rpm,y:x.torque_nm})),backgroundColor:red,pointStyle:'triangle'}],{scales:{x:{title:{display:true,text:'Speed (rpm)'}},y:{title:{display:true,text:'Torque (Nm)'}}}});const table=el('table'),head=el('tr');head.append(el('th',''));d.correlation.labels.forEach(x=>head.append(el('th',x)));table.append(head);d.correlation.matrix.forEach((row,i)=>{let tr=el('tr');tr.append(el('th',d.correlation.labels[i]));row.forEach(v=>{let td=el('td',v.toFixed(2));td.style.background=v>=0?`rgba(29,187,143,${.13+Math.abs(v)*.65})`:`rgba(245,145,107,${.13+Math.abs(v)*.65})`;tr.append(td)});table.append(tr)});$('#correlation').append(table);recent()}
function recent(){if(!window.Chart)return;let h=history();$('#history-empty').hidden=!!h.length;chart('recent','bar',h.map((_,i)=>`#${i+1}`),[{label:'Failure probability (%)',data:h.map(x=>x.probability*100),backgroundColor:h.map(x=>x.prediction==='Fine'?'#12ad89':'#ed795f')}],{scales:{y:{beginAtZero:true,max:100}}});const list=$('#recent-list');list.replaceChildren();h.slice().reverse().forEach(x=>list.append(el('p',`${new Date(x.date).toLocaleString()} · ${x.prediction} · ${percent(x.probability)}`)))}$('#clear-history').onclick=()=>{localStorage.removeItem('mc-history');recent()};
fetch('./dashboard_data.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{data=d;sync();warn();if(window.Chart)setupDashboard(d);else $('#data-error').textContent='Charts could not load. Check your internet connection and refresh.'}).catch(()=>{$('#data-error').textContent='Dashboard data is unavailable. Make sure dashboard_data.json is in the same folder as the website files.';document.querySelectorAll('.levels button').forEach(b=>b.disabled=true)});
const prompts=['Is my machine likely to fail?','Check a worn-out example machine','Why is my machine at risk?','How do I fix it?','When should I schedule maintenance?','What does failure probability mean?','What is torque?','What is tool wear?'];prompts.forEach(p=>{let b=el('button',p+' ↗');b.onclick=()=>{$('#message').value=p;$('#message').focus()};$('#suggestions').append(b)});
function bubble(text,cls){const b=el('div',undefined,'bubble '+cls);const re=/https?:\/\/[^\s<>]+/g;let last=0,m;while((m=re.exec(text))){b.append(document.createTextNode(text.slice(last,m.index)));try{const u=new URL(m[0]);if(['http:','https:'].includes(u.protocol)){const a=el('a',m[0]);a.href=u.href;a.target='_blank';a.rel='noopener';b.append(a)}else b.append(document.createTextNode(m[0]))}catch{b.append(document.createTextNode(m[0]))}last=re.lastIndex}b.append(document.createTextNode(text.slice(last)));$('#messages').append(b);b.scrollIntoView({block:'nearest'});return b}
$('#chat-form').onsubmit=async e=>{e.preventDefault();let message=$('#message').value.trim();if(!message)return;$('#message').value='';bubble(message,'user');const loading=bubble('Assistant is typing…','bot');$('#send').disabled=true;try{let r=await post(CONFIG.CHAT_URL,{sessionId,message,readings:lastReadings},60000);if(typeof r.reply!=='string')throw Error('The assistant returned an unexpected response.');loading.remove();bubble(r.reply,'bot')}catch(err){loading.remove();bubble('Sorry, '+err.message+' Please try again.','bot')}finally{$('#send').disabled=false}};$('#clear-chat').onclick=()=>{sessionId=crypto.randomUUID();localStorage.setItem('mc-session',sessionId);$('#messages').replaceChildren();bubble('Conversation cleared. How can I help?','bot')};
const model=$('#scene'),motion=$('#motion'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
function pause(value){model.classList.toggle('paused',value);motion.textContent=value?'Play motion':'Pause motion'}
pause(reduce.matches);reduce.onchange=()=>pause(reduce.matches);
motion.onclick=()=>pause(!model.classList.contains('paused'));
$('#explode').onclick=e=>{
 const split=model.classList.toggle('split');
 e.currentTarget.setAttribute('aria-pressed',split);
 e.currentTarget.textContent=split?'Reassemble −':'Separate parts ＋';
};
window.addEventListener('machine-result',({detail:{part,risk}})=>{
 model.dataset.part=part==='power'?'spindle':part||'';
 model.dataset.state=risk?'risk':'fine';
 $('#condition').textContent=risk?'Failure risk':'Fine';
});
$('.brand').onclick=e=>{e.preventDefault();tab('home')};
const views=[...document.querySelectorAll('.tools button')];
views.forEach((button,index)=>button.onclick=()=>{
 views.forEach(b=>b.setAttribute('aria-pressed',b===button));
 document.querySelectorAll('.chart-card').forEach((card,i)=>card.hidden=!!index&&index!==(i<4?1:i<8?2:3));
 $('#outcome').hidden=index===1||index===3;
 $('#kpis').hidden=index===3;
 Object.values(charts).forEach(c=>c.resize())
});
function filterPlots(){
 for(const id of ['hist','scatter']){
 const c=charts[id];if(!c)continue;
 c.data.datasets.forEach((d,i)=>c.setDatasetVisibility(i,!$('#outcome').value||String(i)===$('#outcome').value));
 c.update()
 }
}
$('#outcome').onchange=filterPlots;
$('#hist-select').addEventListener('change',()=>queueMicrotask(filterPlots));
function chartTheme(){
 if(!window.Chart)return;
 const dark=document.body.classList.contains('dark');
 Chart.defaults.color=dark?'#dae6ff':'#455773';
 Chart.defaults.borderColor=dark?'#354462':'#e3eaf4';
 Object.values(charts).forEach(c=>c.update())
}
chartTheme();$('#theme').addEventListener('click',chartTheme);

// The component guide reuses the same vector parts as the machine view.
const parts=[...document.querySelectorAll('.part')],markers=[...document.querySelectorAll('.pager button')];
let current=0;
function flip(card,open,focus=true){
 card.classList.toggle('turned',open);
 card.querySelector('.front').inert=open;
 card.querySelector('.back').inert=!open;
 if(focus)card.querySelector(open?'.return':'.front').focus({preventScroll:true})
}
function choose(i){
 current=(i+parts.length)%parts.length;
 parts.forEach((card,j)=>{
  flip(card,false,false);
  card.dataset.place=['centre','right','left'][(j-current+3)%3];
  markers[j].setAttribute('aria-pressed',j===current)
 });
 $('#counter').textContent='0'+(current+1)+' / 03';
}
parts.forEach((card,i)=>{
 const shape=card.dataset.shape;
 const pic=$('#fallback').cloneNode(true);
 pic.removeAttribute('id');pic.removeAttribute('style');pic.setAttribute('aria-hidden','true');
 pic.setAttribute('viewBox',['-5 0 345 270','236 61 174 145','350 87 133 90'][i]);
 pic.querySelector('g[transform]').setAttribute('transform',i?'rotate(-16 '+(i===1?320:415)+' 131)':'rotate(-6 165 135)');
 pic.querySelectorAll('.motor,.shaft,.bit').forEach(g=>{if(!g.classList.contains(shape))g.remove()});
 if(i)pic.querySelector('g[transform]>path').remove();
 pic.querySelectorAll('[id]').forEach(x=>x.id=shape+x.id);
 pic.querySelectorAll('[fill^="url"]').forEach(x=>x.setAttribute('fill',x.getAttribute('fill').replace('#','#'+shape)));
 card.querySelector('.drawing').append(pic);
 card.querySelector('.front').onclick=()=>{choose(i);flip(card,true)};
 card.querySelector('.return').onclick=()=>flip(card,false);
 card.querySelector('.jump').onclick=e=>{
  tab('predict');const input=$('#'+e.currentTarget.dataset.field);
  input.focus({preventScroll:true});input.closest('.field').scrollIntoView({block:'center'})
 };
 markers[i].onclick=()=>choose(i);
});
$('#prevPart').onclick=()=>choose(current-1);
$('#nextPart').onclick=()=>choose(current+1);
const deck=$('.deck');
deck.onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
 e.preventDefault();choose(current+(e.key==='ArrowLeft'?-1:1));parts[current].querySelector('.front').focus({preventScroll:true})}
 if(e.key==='Escape')flip(parts[current],false)
};
let startX=0,startY=0;
deck.ontouchstart=e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY};
deck.ontouchend=e=>{
 const dx=e.changedTouches[0].clientX-startX;
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-startY))choose(current+(dx<0?1:-1))
};
choose(0);
const route=location.hash.slice(1);
tab(['predict','dashboard','chat'].includes(route)?route:'home');
document.querySelector('.boot').classList.add('ready');

async function predictWithFallback(readings) {
  // The prediction route is read-only. Never retry chat or send messages to the model API.
  for (const url of [CONFIG.PREDICT_URL, CONFIG.MODEL_URL]) {
    try {
      const r=await post(url,readings,15000);
      if(!r.ok)throw Error(String(r.error||'The prediction service could not process this request.'));
      if(!['Fine','Failure risk'].includes(r.prediction)||typeof r.failure_probability!=='number'||r.failure_probability<0||r.failure_probability>1||!Array.isArray(r.warnings))throw Error('The prediction service returned an unexpected response.');
      return r;
    } catch (error) {
      if (url === CONFIG.MODEL_URL) throw error;
    }
  }
}
