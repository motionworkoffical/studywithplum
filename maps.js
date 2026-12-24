function quickMap(x){
 const diagrams=[
 [],
 ['Source documents','Bookkeeping','Financial statements','Decisions'],
 ['Capture data','Check and code','Post to accounts','Report and back up'],
 ['Identify accounts','Classify changes','Debit = Credit','Balance ledgers'],
 ['Customer order','Dispatch goods','Sales invoice','Collect payment'],
 ['Purchase order','Delivery & GRN','Match invoice','Pay supplier'],
 ['Record cash flows','Compare statement','Update cash book','Reconcile timing'],
 ['Authorise','Pay & get receipt','Count and reconcile','Replenish float'],
 ['Gross earnings','Calculate deductions','Pay net wages','Settle liabilities'],
 ['List balances','Compare totals','Investigate errors','Correct and recheck']]
 const steps=x.title.includes('Visual Overview')?diagrams[x.ch]:x.title.startsWith('5.1 ')?diagrams[5]:x.title.startsWith('1.1.1 ')?['Sole trader','Partnership','Company']:x.title.startsWith('1.4.1 ')?['Relevant','Faithfully represented','Comparable & verifiable','Timely & understandable']:null
 if(x.title.startsWith('3.3.2 '))return '<div class="plumAside"><small>Plum diagram · posting a payment</small><center>Bank account</center><table><tr><td>Debit (Dr)</td><td>Credit (Cr)</td></tr><tr><td>1 May · Capital · 500</td><td>2 May · Rent · 120</td></tr></table>Balance remaining in the bank = 500 − 120 = 380 Dr.</div>'
 return steps?`<div class="plumAside"><small>Plum diagram</small><div class="mapRow">${steps.map(s=>`<span>${esc(s)}</span>`).join(x.title.startsWith('1.')?'':' → ')}</div></div>`:''
}
