const rows = JSON.parse(document.getElementById('board-data').textContent);
const $ = id => document.getElementById(id);
const fmtPct = v => v==null ? '—' : (v>=0?'+':'')+v.toFixed(1)+'%';
function render(){
  const q = $('q').value.trim().toLowerCase();
  const cat = $('cat').value;
  const sort = $('sort').value;
  const top10 = $('top10').checked;
  let list = rows.filter(r => (!cat || r.category===cat) && (!top10 || r.rank<=10) &&
    (!q || (r.name+' '+r.category+' '+r.chain+' '+(r.chains||[]).join(' ')).toLowerCase().includes(q)));
  if (sort==='implied') list=[...list].sort((a,b)=>b.impliedValueUsd-a.impliedValueUsd);
  else if (sort==='tvl') list=[...list].sort((a,b)=>b.tvlUsd-a.tvlUsd);
  else if (sort==='score') list=[...list].sort((a,b)=>b.score-a.score);
  else if (sort==='growth') list=[...list].sort((a,b)=>(b.change7d??-999)-(a.change7d??-999));
  $('count').textContent = list.length + ' shown';
  $('rows').innerHTML = list.map(r => `<tr data-slug="${r.slug}"><td>${r.rank}</td><td><b>${r.name}</b><br><span style="color:var(--muted);font-size:12px">${r.slug}</span></td><td>${r.category}</td><td>${r.chain||''}<br><span style="color:var(--muted);font-size:12px">${r.chainCount} chain${r.chainCount===1?'':'s'}</span></td><td class="num">${r.tvl}</td><td class="num ${r.change7d==null?'':r.change7d>=0?'up':'down'}">${fmtPct(r.change7d)}</td><td class="num">${r.score.toFixed(1)}</td><td class="num"><b>${r.impliedValue}</b><br><span style="color:var(--muted);font-size:12px">×${r.peerMultiple} peer</span></td></tr>`).join('') || '<tr><td colspan="8">No protocols match this filter.</td></tr>';
  document.querySelectorAll('#rows tr[data-slug]').forEach(tr => tr.onclick = () => showDetail(tr.dataset.slug));
}
function showDetail(slug){
  const r = rows.find(x => x.slug===slug); if(!r) return;
  const b = r.scoreBreakdown;
  $('detail').style.display='block';
  $('detail').innerHTML = `<h2>#${r.rank} ${r.name}</h2><p class="meta">${r.category} · ${r.chain||''} · ${r.chains.join(', ')} · <a href="${r.url||'#'}" target="_blank" rel="noopener">${r.url||''}</a> · DefiLlama: ${r.slug}</p>
  <p>${r.description||'No description in the snapshot.'}</p>
  <div class="grid">
  <div class="cell"><b>${r.tvl}</b><span>TVL</span></div>
  <div class="cell"><b>${r.impliedValue}</b><span>Implied value = TVL × peer × growth × age × plaus. × status</span></div>
  <div class="cell"><b>×${r.valueFactors.growth} · ×${r.valueFactors.age} · ×${r.valueFactors.plausibility} · ×${r.valueFactors.tokenStatus}</b><span>Value factors: growth · age · plausibility · token status</span></div>
  <div class="cell"><b>${r.score.toFixed(1)} / 100</b><span>Score</span></div>
  <div class="cell"><b>${fmtPct(r.change7d)}</b><span>TVL change, 7 days</span></div>
  <div class="cell"><b>${r.peerMultiple}×</b><span>Peer multiple${r.peerSampleSize<5?' — overall median, only '+r.peerSampleSize+' tokenised peer'+(r.peerSampleSize===1?'':'s')+' in this category':' (n='+r.peerSampleSize+')'}</span></div>
  <div class="cell"><b>${r.audits}</b><span>Audits in snapshot</span></div>
  <div class="cell"><b>${r.ageDays==null?'—':r.ageDays+' days'}</b><span>Age since listed</span></div>
  <div class="cell"><b>${r.chainCount}</b><span>Chains</span></div>
  </div>
  <p><b>Score breakdown:</b> size ${b.size} · growth ${b.growth} · breadth ${b.breadth} · maturity ${b.maturity} · audits ${b.audits} · plausibility ${b.plausibility} &nbsp; <span class="pill">${r.tokenStatus.replaceAll('_',' ')}</span></p>
  <p style="color:var(--muted);font-size:13px">Token evidence: ${r.tokenEvidence}.</p>
  <h3>Farm plan</h3><p>${r.farmPlan.summary}</p><ol class="steps">${r.farmPlan.steps.map(s=>'<li>'+s+'</li>').join('')}</ol>
  <p><b>Evidence to keep:</b> ${r.farmPlan.evidence.join('; ')}.</p>
  <p style="color:var(--muted)"><b>Risk:</b> ${r.farmPlan.risk}</p>`;
  $('detail').scrollIntoView({behavior:'smooth', block:'start'});
  history.replaceState(null,'','#'+slug);
}
['q','cat','sort','top10'].forEach(id => $(id).addEventListener('input', render));
render();
// Deep-link / screenshot hooks: ?detail=<slug>, ?category=<cat>, ?q=<text>, ?top10=1
const params = new URLSearchParams(location.search);
if (params.get('category')) { $('cat').value = params.get('category'); }
if (params.get('q')) { $('q').value = params.get('q'); }
if (params.get('top10')) { $('top10').checked = true; }
if (params.get('sort')) { $('sort').value = params.get('sort'); }
render();
const want = params.get('detail') || location.hash.slice(1);
if (want) showDetail(want);