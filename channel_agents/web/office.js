import {createRoom} from './room.js';

const team={
  creator:{name:'Mochi',role:'Creator',task:'Assemble lesson packages',description:'Mochi turns the shared syllabus into lesson packages with code, exercises, solutions, and a next step. Every package goes through independent review.'},
  reviewer:{name:'Cleo',role:'Reviewer',task:'Check training & held-out lessons',description:'Cleo checks artifacts independently: required materials, Python syntax, transcript consistency, accessibility metadata, and rights records. The creator cannot change these checks.'},
  manager:{name:'Jasper',role:'Manager',task:'Evaluate bounded improvements',description:'Jasper proposes small policy changes and compares candidates against the baseline on training and held-out lessons. Only evaluated changes can be promoted. Resource limits stay fixed.'},
};
const $=s=>document.querySelector(s);
const dialog=$('#details');
function openDialog(role,title,text) {
  $('#dialog-role').textContent=role;$('#dialog-name').textContent=title;
  $('#dialog-body').replaceChildren();const p=document.createElement('p');p.textContent=text;$('#dialog-body').append(p);dialog.showModal();
}
function showAgent(role){const cat=team[role];openDialog(cat.role.toUpperCase(),cat.name,cat.description);}
document.querySelectorAll('[data-agent]').forEach(b=>b.onclick=()=>showAgent(b.dataset.agent));
$('#close-dialog').onclick=()=>dialog.close();
$('#help').onclick=()=>openDialog('MAKE YOURSELF COMFORTABLE','A little room to explore.',
  'Choose Test mode 1, 2 or 3 to test the changes in order. Overview: drag to orbit, scroll to zoom. Walking modes 2/3: WASD or arrows, Shift faster, click to capture the mouse, Esc to release; drag and touch controls also work. Mode 3: look at a highlighted nearby object, E to use or F for all actions. Carry: R rotates, I inspects, G puts down, T throws gently. E stands from a seat. Room objects lists every assembly with a Find button. Graphics, bloom, head bob and footsteps have switches. The speaker starts quiet original music only on request. The board shows actual workflow events; fast runs can be watched with the labeled replay.');
let room=null;
try {room=createRoom(showAgent);}catch(error){
  $('#loading').className='error';$('#loading').textContent='The 3D room needs WebGL and hardware acceleration. Enable graphics acceleration in your browser and reload. The live planning board and run controls still work.';
  console.error('Unable to initialize 3D room',error);
  document.querySelectorAll('.view-tools button').forEach(b=>b.disabled=true);
}
const cardNodes={};
Object.entries(team).forEach(([role,cat])=>{
  const card=document.createElement('div');card.className='task';card.dataset.status='Ready';
  const top=document.createElement('div');top.className='task-top';const name=document.createElement('strong');name.textContent=cat.name+' / '+cat.role;
  const status=document.createElement('span');status.textContent='Ready';top.append(name,status);
  const message=document.createElement('p');message.textContent=cat.task;card.append(top,message);$('#board-cards').append(card);
  cardNodes[role]={card,status,message};
});
const replay=document.createElement('button');replay.id='replay';replay.className='quiet';replay.textContent='Watch run replay';replay.hidden=true;$('.report').append(replay);
let token=null,state={busy:false,events:[],report:null,error:null,run_number:0},connected=false,seen=0,runNumber=-1;
let submitting=false,lastBoardKey='',replayIndex=-1,replayTimer=null;
function stopReplay(){clearTimeout(replayTimer);replayIndex=-1;replay.textContent='Watch run replay';}
function boardModel() {
  const events=submitting?[]:state.events||[],report=submitting?null:state.report;
  const playing=replayIndex>=0;
  const visible=playing?events.slice(0,replayIndex+1):events;
  const last=visible.at(-1),busy=state.busy&&!playing;
  const finished=!!report&&!playing,failed=state.error||report?.status==='stopped';
  let label=!connected?'Disconnected · last known state':submitting?'Starting local workflow…':playing?`REPLAY · ${replayIndex+1} / ${events.length} recorded events`:state.error?'Run failed':busy?'Working · '+(team[last?.agent]?.role||'Starting'):report?report.status==='completed'?'Run completed':'Run stopped':'Ready to begin';
  const saved=report?.output_count??events.filter(e=>e.message.startsWith('Saved lesson package:')).length;
  return {label,connected,busy:connected&&(busy||playing),activeRole:last?.agent,
    events:visible.length,accepted:report?.experiments?.filter(e=>e.accepted).length||0,saved,
    cards:Object.entries(team).map(([role,cat])=>{
      const latest=visible.filter(e=>e.agent===role).at(-1);
      const status=finished?(failed?'Stopped':'Done'):state.error?'Stopped':latest?(last?.agent===role&&(busy||playing)?'Working':'Seen'):busy?'Queued':'Ready';
      return {role,name:cat.name,status,message:latest?.message||cat.task};
    })};
}
function render() {
  const model=boardModel(),report=submitting?null:state.report;
  $('#run').disabled=$('#production').disabled=!connected||!token||state.busy||submitting;
  $('#run').firstChild.textContent=state.busy?'Team at work… ':submitting?'Starting… ':'Start a demo ';
  $('#connection').textContent=connected?'Connected · local studio':'Disconnected · check the app window';
  $('#live-badge').textContent=!connected?'OFFLINE':replayIndex>=0?'REPLAY':state.busy?'LIVE':'READY';
  $('#stage-label').textContent=model.label;$('#event-count').textContent=`${state.events.length} events`;
  $('#office-status').textContent=replayIndex>=0?model.label:state.busy?'Actual agent workflow in progress.':report?'Run finished. Take a seat or watch the recorded replay.':'A quiet moment in the studio.';
  $('#run-summary').textContent=state.run_number?`Run ${state.run_number} · ${report?.demo?'Demo — policy staged only':report?'Production workflow':state.busy?'Executing locally':'Awaiting results'}`:'Start a run to see the team’s actual progress.';
  model.cards.forEach(card=>{const node=cardNodes[card.role];node.card.dataset.status=card.status;node.status.textContent=card.status;node.message.textContent=card.message;});
  $('#iterations').textContent=model.accepted;$('#lessons').textContent=model.saved;
  $('#report').disabled=!report;replay.hidden=!state.events.length||state.busy;
  if(state.error)$('#result').textContent='Run failed: '+state.error;
  else if(report)$('#result').textContent=report.status==='completed'?`${report.demo?'Demo complete. Changes staged only.':'Lessons saved. Evaluated policy is active.'} Report: runtime/runs/${report.run_id}/.`:`Run stopped: ${report.reason}. The active policy was retained.`;
  else if(state.busy)$('#result').textContent='Showing real workflow events as they arrive. Runs can finish in less than a second.';
  const boardKey=JSON.stringify(model);
  if(boardKey!==lastBoardKey){room?.update(model);lastBoardKey=boardKey;}
}
function addEvent(event) {
  $('#activity-list .empty')?.remove();const row=document.createElement('div');row.className='event';
  const name=document.createElement('strong');name.textContent=team[event.agent]?.name||'Studio';
  const time=document.createElement('time');time.textContent=new Date(event.time*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const message=document.createElement('p');message.textContent=event.message;row.append(name,time,message);$('#activity-list').append(row);$('#activity-list').scrollTop=$('#activity-list').scrollHeight;
}
async function poll(){
  try {
    const response=await fetch('/api/state',{cache:'no-store'});if(!response.ok)throw Error('Office unavailable');
    const next=await response.json();connected=true;token=next.token;
    if(next.run_number!==runNumber){runNumber=next.run_number;seen=0;stopReplay();if(next.run_number)$('#activity-list').replaceChildren();}
    state=next;
    if(state.events.length<seen)seen=0;
    state.events.slice(seen).forEach(addEvent);seen=state.events.length;
  }catch{connected=false;token=null;stopReplay();}
  render();setTimeout(poll,500);
}
async function start(mode){
  stopReplay();submitting=true;render();
  try {
    const response=await fetch('/api/run',{method:'POST',headers:{'Content-Type':'application/json','X-Office-Token':token},body:JSON.stringify({mode})});
    if(!response.ok){const data=await response.json();throw Error(data.error||'Could not start run');}
    state={...state,busy:true,events:[],report:null,error:null};seen=0;
    $('#activity-list').replaceChildren();$('#result').textContent='Starting the local workflow…';
  }catch(error){$('#result').textContent=error.message;}
  submitting=false;render();
}
$('#run').onclick=()=>start('demo');$('#production').onclick=()=>start('run');
$('#report').onclick=()=>{
  if(!state.report)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(state.report,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=`pawspace-${state.report.run_id}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
replay.onclick=()=>{
  if(replayIndex>=0){stopReplay();render();return;}
  replayIndex=0;replay.textContent='Stop replay';
  function next(){render();replayTimer=setTimeout(()=>{replayIndex++;if(replayIndex>=state.events.length){stopReplay();render();}else next();},1100);}
  next();
};
render();poll();
