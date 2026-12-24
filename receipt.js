'use strict'
function receipt(r,simple=false){
 const {rows,kind,fmt:f,bal,opening:o,end:z,issues,types,capital,draw}=r
 const accounts=[],md=[],html=[],posted=rows.filter(t=>t.entries.length),names=Object.keys(bal)
 const sign=v=>v>0?'+'+f(v):f(v)
 const show=v=>v?f(Math.abs(v)):''
 const namesFor=(t,d)=>t.entries.filter(e=>e.n*d>0).map(e=>e.a+' '+f(Math.abs(e.n))).join('\n')
 const section=(n,title,cls='')=>{if(html.length)html.push('</section>');html.push(`<section class="slipPart ${cls}"><h2><i>${n}</i>${esc(title)}</h2>`);md.push('\n## '+title+'\n')}
 const say=(s,cl='')=>{html.push(`<p class="${cl}">${esc(s)}</p>`);md.push(s+'\n')}
 const table=(head,data,css='')=>{
 html.push(`<div class="sheetScroll"><table class="${css}"><thead><tr>${head.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>${data.map(a=>'<tr>'+a.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`)
 const line=a=>'| '+a.map(x=>String(x).replaceAll('|','\\|').replaceAll('\n','<br>')).join(' | ')+' |'
 md.push(line(head),line(head.map(()=> '---')),...data.map(line),'')
 }
 const eq=t=>['A','L','K'].map((k,j)=>['Assets','Liabilities','Capital'][j]+' '+sign(t.after[k]-t.before[k])).join('\n')
 const list=rows.map(t=>t.id+'. '+t.desc+(t.error?' [Unposted]':'')).join('\n')
 const summary=kind+(kind==='Sole trader'?' · FA1 default unless otherwise stated.':' · Combined equity shown. Owner-specific allocations need separate review.')
 const net='Net assets '+f(z.net)+' = assets '+f(z.A)+' − liabilities '+f(z.L)+'.'
 const memo=posted.map(t=>t.ref+'   Dr '+namesFor(t,1).replaceAll('\n',', ')+'   /   Cr '+namesFor(t,-1).replaceAll('\n',', ')).join('\n')
 const issueText=issues.length?'Review before relying on totals\n'+issues.join('\n'):''
 md.push('# FA1 · Scenario Analyzer')
 if(simple)section(1,'Debit and credit')
 if(!simple){section(1,'Scenario Summary');say(summary);say(list)}
 if(issueText)say(issueText,'caution')
 if(rows.some(t=>t.error))say('Unposted lines are excluded from all figures. Use Review entries to correct them.','caution')
 const data=rows.map(t=>[t.id,t.desc,t.entries.map(e=>e.a).join('\n'),namesFor(t,1),namesFor(t,-1),t.error?'Unposted':t.info?'—':f(t.amount),eq(t),[t.error||t.why,...t.notes].join('\n')])
 if(!simple)section(2,'Transaction-by-Transaction Analysis')
 if(simple){
 table(['#','Transaction','Debit','Credit','Equation effect'],data.map(a=>[a[0],a[1],a[3],a[4],a[6]]))
 for(const t of rows)if(t.notes.length)say(t.ref+' · '+t.notes.join(' '))
 }else{
 table(['#','Transaction description','Accounts affected','Debit account','Credit account','Amount','Equation effect','Short explanation'],data,'wideAnalysis')
 section(3,'Double-Entry Journal Entries')
 for(const t of posted){
 html.push('<div class="journalLine"><b>'+esc(t.ref)+'</b>')
 md.push('### '+t.ref)
 for(const e of [...t.entries].sort((a,b)=>Math.sign(b.n)-Math.sign(a.n))){
 const dr=e.n>0
 html.push(`<div class="${dr?'dr':'cr'}"><span>${dr?'Dr':'Cr'} &nbsp; ${esc(e.a)}</span><b>${f(Math.abs(e.n))}</b></div>`)
 md.push('- '+(dr?'Dr ':'Cr ')+e.a+' — '+f(Math.abs(e.n)))
 }
 say(t.desc+' · '+t.why);html.push('</div>')
 }
 section(4,'T-Accounts','ledgers')
 html.push('<div class="group printButtons"><button data-run="print">Print T-accounts</button><button data-run="pdf">Save T-accounts as PDF</button></div><div class="ledgerGrid">')
 for(const a of names){
 const sides=[[],[]],total=[0,0]
 for(const t of posted)for(const e of t.entries.filter(e=>e.a===a)){
 const side=e.n>0?0:1
 sides[side].push([t.ref+' · '+t.entries.filter(k=>Math.sign(k.n)!==Math.sign(e.n)&&(!t.amountNote||(['Inventory','Cost of sales'].includes(k.a)===['Inventory','Cost of sales'].includes(e.a)))).map(k=>k.a).join(' / '),f(Math.abs(e.n))])
 total[side]+=Math.abs(e.n)
 }
 const b=bal[a],permanent=['A','L','C'].includes(types[a])
 if(b)sides[b>0?1:0].push([permanent?'Balance c/d':types[a]==='D'?'Equity transfer':'Profit or loss',show(b)])
 const length=Math.max(...sides.map(x=>x.length))
 const entries=Array.from({length},(_,k)=>[...(sides[0][k]||['','']),...(sides[1][k]||['',''])])
 const sum=f(Math.max(...total));entries.push(['Total',sum,'Total',sum])
 if(b&&permanent)entries.push(b>0?['Balance b/d',show(b),'','']:['','','Balance b/d',show(b)])
 accounts.push({title:a,rows:entries});html.push(`<div class="ledger"><h3>${esc(a)}</h3>`);md.push('### '+a)
 table(['Debit','Amount','Credit','Amount'],entries,'tee');html.push('</div>')
 }
 html.push('</div>')
 say('Closing transfers illustrate period end. The trial balance below uses balances before those transfers.')
 }
 section(simple?2:5,'Accounting Equation / Net Assets')
 say('Assets = Liabilities + Closing capital')
 say('Assets = Liabilities + Capital introduced + Profit − '+draw)
 table(['Position','Assets','Liabilities','Capital before results','Profit / loss',draw,'Closing equity'],[['Opening',o],['Closing',z]].map(([n,s])=>[n,...[s.A,s.L,s.C,s.P,s.D,s.K].map(f)]))
 say(f(z.A)+' = '+f(z.L)+' + '+f(z.C)+' + ('+f(z.P)+') − '+f(z.D))
 say(net+' Closing equity '+f(z.K)+'.','proof')
 say('Opening balances are zero unless specified. Starting capital is shown as a transaction. Revenue and expenses affect equity through profit.')
 if(!simple){
 section(6,'Trial Balance')
 const tb=names.filter(a=>bal[a]!==0),dt=tb.reduce((v,a)=>v+Math.max(bal[a],0),0),ct=tb.reduce((v,a)=>v+Math.max(-bal[a],0),0)
 table(['Account','Debit','Credit'],[...tb.map(a=>[a,bal[a]>0?show(bal[a]):'',bal[a]<0?show(bal[a]):'']),['Total',f(dt),f(ct)]],'numeric')
 say(dt===ct?'✓ Debits and credits agree on posted entries.':'Difference '+show(dt-ct)+'. Investigate the postings and consider a temporary suspense account on the shorter side.',dt===ct?'proof':'caution')
 section(7,'Statement of Profit or Loss')
 const items=(k,dir)=>names.filter(a=>types[a]===k&&bal[a]).map(a=>[a,f(dir*bal[a])])
 table(['Income and expenses','Amount'],[...items('I',-1),['Total income',f(z.I)],...items('E',1),...(z.stock?[['Less estimated closing stock',f(-z.stock)]]:[]),['Total expenses',f(z.E)],[z.P<0?'Loss':'Profit',f(z.P)]],'numeric')
 section(8,'Statement of Financial Position')
 const position=(k,dir)=>names.filter(a=>(z.shifted[a]||types[a])===k&&bal[a]).map(a=>[z.shifted[a]?({'Bank':'Bank overdraft','Trade receivables':'Customer advances','Trade payables':'Supplier advances','Sales tax':'Recoverable sales tax'}[a]||a):a,f(dir*bal[a])])
 table(['Position at close','Amount'],[...position('A',1),...(z.stock?[['Estimated unsold purchases',f(z.stock)]]:[]),['Total assets',f(z.A)],...position('L',-1),['Total liabilities',f(z.L)],['Net assets',f(z.net)],[capital+' before results',f(z.C)],['Profit / loss',f(z.P)],['Less '+draw.toLowerCase(),f(-z.D)],['Closing equity',f(z.K)]],'numeric')
 section(9,'Exam Tips / Common Traps')
 for(const tip of [
 'Trade discount reduces the invoice price before posting. A supplier settlement discount is credited to Discounts received when taken. On sales, recognise the expected consideration and adjust revenue if the buyer behaves differently.',
 'Output tax is a credit. Recoverable input tax is a debit. For tax-inclusive amounts, multiply gross by rate ÷ (100 + rate). Reverse the related tax on returns.',
 'Drawings reduce owner equity. They are not a business expense. Owner capital and loan proceeds are not sales.',
 'Write off a specific uncollectible debt against receivables. Only the change in a general allowance affects profit. Accruals recognise amounts owed and prepayments defer future expenses.',
 'A one-sided posting or unequal amounts can unbalance a trial balance. Complete omission, reversal, errors of principle or commission, compensating errors and equal wrong amounts can leave it balanced.'
 ])say('• '+tip)
 }
 html.push('</section>')
 return {accounts,html:html.join(''),md:md.join('\n'),journal:['FA1 · Scenario Analyzer',summary,list,memo,net,issueText].filter(Boolean).join('\n')}
}
