'use strict'
const FAEngine=(()=>{
const types={}
for(const [key,names] of Object.entries({
 A:'Cash|Bank|Motor vehicles|Equipment|Furniture|Premises|Machinery|Trade receivables|Inventory|Prepayments|Accrued income|Allowance for receivables|Accumulated depreciation',
 L:'Trade payables|Loan|Sales tax|Accruals|Net wages payable|Income tax payable|Contributions payable|Other deductions payable|Deferred income',
 C:'Capital|Share capital', D:'Drawings|Dividends',
 I:'Sales|Sales returns|Commission income|Interest income|Rental income|Other income|Bad debts recovered',
 E:'Purchases|Purchase returns|Discounts received|Cost of sales|Inventory adjustment|Wages|Employer contributions|Rent|Electricity|Water|Insurance|Telephone|Advertising|Repairs|Fuel|Stationery|Interest expense|Bank charges|Depreciation|Irrecoverable debts|Allowance expense|General expenses|Carriage inwards|Carriage outwards'
}))for(const name of names.split('|'))types[name]=key
const number=s=>Math.round((Number(String(s).replace(/[, ]/g,''))+Number.EPSILON)*100)
const split=raw=>raw.replace(/\r/g,'').replace(/(^|[\n;]|\.\s+)\s*\d+[.)]\s+(?=[A-Za-z])/g,'$1').replace(/([;.\n])\s*(?:and\s+)?(?=[a-z])/gi,'$1 ').replace(/([^\d])\.(?=\s|$)|(\d)\.(?=\s|$)/g,'$1$2;').split(/[\n;]+|(?:,\s*|\s+(?:and\s+)?then\s+|\s+and\s+)(?=(?:he |she |they |the business |we )?(?:bought|sold|paid|purchased|withdrew|received|deposited|returned|borrowed|invested|introduced|made a|provided|earned|incurred|charged|took out)\b)/i).map(t=>t.replace(/^\s*(?:[-•*]|\d+[)])\s*/,'').trim()).filter(Boolean)
function analyze(raw,manual={},currency='$'){
 const kind=/\b(partnership|partners)\b/i.test(raw)?'Partnership':/\b(ltd|limited|plc|company|corporation|share capital)\b/i.test(raw)?'Company':'Sole trader'
 const symbol=raw.match(/[£$€₹]/)?.[0]||(/\b(?:pkr|rs)\b/i.test(raw)?'Rs ':currency)
 const fmt=n=>(n<0?'−':'')+symbol+(Math.abs(n)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 const bal={},rows=[],issues=[],taxRates=new Set(),terms=[]
 const lines=split(raw), perpetual=/\b(?:cost of goods sold|costing|cost of sales|at a cost of|cost price|original cost)\b/i.test(raw)&&!/(?:closing|end)\s+(?:inventory|stock)/i.test(raw), capital=kind==='Company'?'Share capital':'Capital',draw=kind==='Company'?'Dividends':'Drawings'
 const sum=type=>Object.keys(bal).reduce((n,a)=>n+(types[a]===type?bal[a]:0),0)
 const holdStock=!perpetual&&!/closing (?:stock|inventory)|inventory at (?:the )?end|sold|\bsales?\b(?! tax)|resold|cost of goods/i.test(raw)
 const state=()=>{
 let A=sum('A'),L=-sum('L'),C=-sum('C'),D=sum('D'),I=-sum('I'),E=sum('E')
 const stock=holdStock?Math.max(0,(bal.Purchases||0)+(bal['Purchase returns']||0)+(bal['Discounts received']||0)+(bal['Carriage inwards']||0)):0
 A+=stock;E-=stock
 const shifted={}
 for(const a of ['Bank','Trade receivables','Prepayments'])if(bal[a]<0){A-=bal[a];L-=bal[a];shifted[a]='L'}
 for(const a of ['Sales tax','Trade payables'])if(bal[a]>0){A+=bal[a];L+=bal[a];shifted[a]='A'}
 return {A,L,C,D,I,E,stock,P:I-E,K:C+I-E-D,net:A-L,shifted}
 }
 let opening=state()
 const price=(n,p)=>Math.round(n*p/100)
 const exp=[[/bank (?:charges|fees)|service charge/,'Bank charges'],[/interest/,'Interest expense'],[/wages?|salar(?:y|ies)|payroll/,'Wages'],[/rent/,'Rent'],[/electric|power|utilities/,'Electricity'],[/water/,'Water'],[/insur/,'Insurance'],[/telephone|phone bill|internet/,'Telephone'],[/advertis|marketing/,'Advertising'],[/repair|servic(?:ing|e of)|maintenance/,'Repairs'],[/fuel|petrol/,'Fuel'],[/stationery|office supplies/,'Stationery'],[/carriage in/,'Carriage inwards'],[/carriage out|delivery charges/,'Carriage outwards'],[/expense|overhead/,'General expenses']]
 const equipment=[[/\b(van|car|truck|vehicle|motorcycle|lorry)s?\b/,'Motor vehicles'],[/furniture|desk|chairs?/,'Furniture'],[/equipment|computer|laptop|printer|fixtures/,'Equipment'],[/buildings?|land|premises/,'Premises'],[/machin|plant/,'Machinery']]
 let globalTax=0
 for(const [idx,desc] of lines.entries()){
 const id=idx+1
 const date=desc.match(/^(?:on\s+)?(\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,\s*\d{4})?|\d{4}-\d\d-\d\d|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?|day\s+\d+)\b/i)?.[0]||''
 const s=desc.slice(date.length).toLowerCase().replace(/^(\d+)\s*[:.)-]\s*/,'').replace(/[–—]/g,' ').replace(/(\d)[,](?=\d{3}\b)/g,'$1')
 const row={id,desc,date,ref:(date?date+' · ':'')+'T'+id,entries:[],notes:[],before:state(),why:''}
 rows.push(row)
 const warn=t=>row.notes.push(t)
 const post=(a,n)=>{if(!Object.hasOwn(types,a)||!Number.isSafeInteger(n))throw Error();if(n)row.entries.push({a,n})}
 const pair=(a,b,n,why)=>{post(a,n);post(b,-n);row.why=why}
 const has=r=>r.test(s)
 const credit=has(/on credit|credit (?:sale|purchase|basis|terms)|on account|pay later|invoice[ds]? (?:to|from)|to be paid|not yet paid|sold .*?credit\b|creditor|debtor/) && !has(/credit card/)
 const money=has(/bank|cheque|check\b|transfer|bacs|debit card|direct debit|standing order/)?'Bank':has(/\bcash\b/)?'Cash':bal.Bank>0&&!(bal.Cash>0)?'Bank':'Cash'
 const expense=exp.find(([r])=>has(r))?.[1],asset=equipment.find(([r])=>has(r))?.[1]
 const goods=has(/goods|inventory|merchandise|stock\b|resale/)
 const amounts=[...s.matchAll(/(?:[$£€₹]|rs\.?|pkr)?\s*(\d[\d,]*(?:\.\d+)?)(?![\d.])\s*(%|per cent|percent|days?|months?|years?|units?|items?|hours?|weeks?|k\b)?/g)].filter(m=>!m[2]||m[2]==='k').map(m=>({index:m.index,n:number(m[1])*(m[2]?1000:1)}))
 const nums=amounts.map(x=>x.n)
 const at=r=>{let m=s.match(r);if(!m)return 0;return amounts.find(t=>t.index>=m.index+m[0].length-1)?.n||0}
 const pct=r=>{let m=s.match(r);if(!m)return 0;const prev=s.slice(0,m.index).match(/(\d+(?:\.\d+)?)\s*%\s*$/),next=s.slice(m.index+m[0].length).match(/^[\s:@=]*(?:of |at |is )?(\d+(?:\.\d+)?)\s*%/);return Number((prev||next)?.[1]||0)}
 let n=nums[0]||0
 const qty=s.match(/(\d+)\s*(?:units?|items?)\s+(?:at|@|for .*each)/)
 if(qty&&nums.length===1){n*=+qty[1];warn('Unit price multiplied by '+qty[1]+'.')}
 const vat=pct(/(?:sales tax|vat|gst|tax)\b/)||globalTax
 const settlement=pct(/(?:prompt payment|cash|early payment|settlement) discount/)||(!has(/trade discount/)?pct(/discount/):0)
 const trade=pct(/trade discount/)
 const sales=has(/\bsold\b|\bsales?\b(?! tax)|invoiced (?:a |the )?customer|services? (?:provided|rendered)|provided .*services?/)
 const purchase=has(/bought|purchas|acquired|supplies? from/)
 const returns=has(/return(?:ed|s)?\b|credit note/)
 const expected=has(/expected|expects|likely to take|will take/)&&!has(/not expect|unlikely|not (?:be )?taken|not likely|expects? .*not to/)
 const paid=has(/\bpaid\b|paying|settled|payment to|received|collected|receipt from/)
 const receipting=has(/customer|debtor|received|receivable|collection|collected/)
 if(!n&&paid&&settlement){
 const due=Math.abs(bal[receipting?'Trade receivables':'Trade payables']||0)
 if(due){n=due;warn('Assuming settlement of the entire outstanding control balance.')}
 }
 const isIncome=has(/received|earned|income|collected/)
 if(money==='Cash'&&!has(/cash|bank|credit|cheque|transfer|accru|prepayment|allowance|depreciation|inventory|stock/) && n)warn('Assumed cash if a payment method is needed.')
 if(has(/(?:\d+\s*%|per cent)/)&&!vat&&!trade&&!settlement&&!has(/allowance/))warn('Unlabelled rate. Check the amount and review this posting.')
 const review=t=>{row.entries=[];row.error=t}
 try{
 if(manual[idx]){
 const m=manual[idx]
 for(const [a,v] of m)if(types[a])post(a,v)
 row.why='Your reviewed journal entry.'
 }else if(has(/(?:no entry|ordered|purchase order|quotation|order placed|placed an order|quote requested|signed a contract)/)&&!has(/paid|deposit|delivered|received/)){
 row.info=true;row.why='An order or quote alone does not establish a recorded transaction.'
 }else if(!n&&has(/(?:vat|sales tax|gst)/)&&vat&&!sales&&!purchase){
 globalTax=vat;row.why='Tax rate applied to subsequent taxable purchases and sales unless exempt.';row.info=true
 }else if(has(/(?:loan|borrow).*(?:interest)|interest.*(?:loan|borrow)/)&&nums.length>1){
 review('Separate loan principal and interest so only interest is expensed.')
 }else if(nums.length>1&&!has(/gross|payroll|deduct|tax|vat|gst|discount|settlement|costing|cost of|original cost|cost price|contribution|withheld/)){
 review('More than one amount. Split this line or enter the postings manually.')
 }else if(!n&&!has(/allowance|closing (?:stock|inventory)/)){
 if(has(/sole trader|partnership|company|ltd\b|business (?:is|of)|transactions (?:for|of)/)){row.why='Business context only.';row.info=true}
 else review('No clear amount. Add an amount or enter the posting manually.')
 }else if(has(/opening (balance|cash|bank|inventory|stock)|balance brought forward/)){
 if(nums.length!==1)review('Separate opening balances or specify a balanced opening entry.')
 else if(has(/payable|loan|liabilit|receivable/))review('Specify all sides of the opening journal.')
 else{pair(asset||(goods?'Inventory':money),capital,n,'Opening resources financed by capital.');row.open=true;warn('No opening liability assumed.')}
 }else if(has(/clos(?:ing|e) (stock|inventory)|inventory at (?:the )?end/)){
 const delta=n-(bal.Inventory||0);pair('Inventory','Inventory adjustment',delta,'Recognise closing stock and remove opening stock from inventory.');row.close=true
 }else if(has(/capital|invested|introduced|commenced|start(?:s|ed|ing)? (?:a |the |his |her )?business|owner.*contribut|issued shares/)&&!has(/withdraw|repaid|interest/)){
 if(nums.length!==1)review('Separate each capital contribution.')
 else pair(asset||(goods?'Inventory':money),capital,n,'Owner funding increases assets and equity, not sales.')
 }else if(has(/(?:withdrew|withdraws|took) (?:cash|money|[$£₹€\d])/)&&!has(/bank/)){
 pair(draw,'Cash',n,'Assumed cash taken for personal use.');warn('Assumed an owner withdrawal.')
 }else if(has(/drawings?|personal (?:use|expenses?)|private use|owner.*(?:withdrew|takes|took)|withdraw.*personal|dividends?/)){
 pair(draw,goods?(perpetual?'Inventory':'Purchases'):money,n,goods?'Reverse goods taken by the owner at cost.':'Owner withdrawals reduce equity outside expenses.')
 if(goods)warn('Goods valued at cost. No private-use tax adjustment assumed.')
 }else if(has(/cash.*(?:into|to|in) (?:the )?bank|banked|deposited.*cash|cash deposit|deposited.*bank/)&&!has(/customer|loan|sale/)){
 pair('Bank','Cash',n,'Transfer between two assets. No new income.')
 }else if(has(/withdr.*bank|cash from bank/)){
 pair('Cash','Bank',n,'Transfer from bank to cash for business use.')
 }else if(has(/dishonou?r|bounced/)){
 pair('Trade receivables','Bank',n,'Reinstate the customer debt after the failed receipt.')
 }else if(has(/loan|borrowed/)&&!has(/interest/) ){
 if(has(/repay|repaid|paid off|instalment/))pair('Loan',money,n,'Principal repaid reduces the loan liability.')
 else pair(money,'Loan',n,'Borrowing creates a liability, not income.')
 }else if(has(/allowance|provision for (?:bad|doubtful)/)){
 const rate=pct(/allowance/)||Number(s.match(/([\d.]+)\s*%/)?.[1]||0)
 const base=n||bal['Trade receivables']||0
 if(rate&&!base)review('State the receivables balance to calculate the allowance.')
 else{
 const old=-(bal['Allowance for receivables']||0)
 const change=has(/decrease by|reduce.*by/)?-n:has(/increase.*by/)?n:(rate?price(base,rate):n)-old
 if(change < -old)review('The decrease exceeds the allowance recorded so far.')
 else pair('Allowance expense','Allowance for receivables',change,'Only the change in allowance affects profit. Gross customer balances stay unchanged.')
 }
 }else if(has(/bad debts?|irrecoverable|writ(?:e|ten) off|wrote off/)){
 if(has(/recover(?:ed|y)\b/))pair(money,'Bad debts recovered',n,'A previously written-off amount has been recovered.')
 else pair('Irrecoverable debts','Trade receivables',n,'Remove the specific debt and recognise the loss.')
 }else if(has(/depreciat/)&&has(/%/)){
 review('Give depreciation as an amount after applying the stated method and period.')
 }else if(has(/depreciat/)){
 pair('Depreciation','Accumulated depreciation',n,'Charge depreciation and reduce the carrying amount.')
 }else if(has(/gross (?:pay|salar|wage)|payroll|wages?.*(?:deduct|withheld|contribution)/)){
 const gross=at(/gross/)||n,tax=at(/income tax|paye|tax deducted|tax withheld|\btax\b/),emp=at(/employee(?:'s|s)? (?:pension|contribution|ni|insurance|social)/),er=at(/employer(?:'s|s)? (?:pension|contribution|ni|insurance|social)/),other=at(/other deductions|union dues|union fees/)
 const net=gross-tax-emp-other
 if(net<0||has(/%/)||nums.length>1+[tax,emp,er,other].filter(Boolean).length)review('Check gross pay and itemise tax, employee contributions, employer contributions and other deductions as amounts.')
 else{post('Wages',gross);post('Employer contributions',er);post('Income tax payable',-tax);post('Contributions payable',-emp-er);post('Other deductions payable',-other);post(has(/paid|transferred/)?money:'Net wages payable',-net);row.why='Net pay '+fmt(net)+'. Employer cost '+fmt(gross+er)+'. Employee deductions are liabilities.'}
 }else if(has(/paid.*net (?:wages|pay|salar)/))pair('Net wages payable',money,n,'Settle recorded payroll without charging wages twice.')
 else if(has(/accru|outstanding (rent|wages|expenses)|incurred.*unpaid/)){
 if(has(/\bpaid\b/) && !has(/unpaid/))pair('Accruals',money,n,'Settle an accrued expense.')
 else if(isIncome&&has(/commission|rent|interest|income|earned|fees/))pair('Accrued income','Other income',n,'Earned income is receivable.')
 else pair(expense||'General expenses','Accruals',n,'Recognise the expense incurred and the amount still owed.')
 }else if(has(/prepaid|prepayment|in advance/)){
 if(isIncome)pair(money,'Deferred income',n,'Income received in advance is owed until earned.')
 else pair('Prepayments',has(/\bpaid\b|prepaid|payment made/)&&!has(/adjust|year end/)?money:expense||'General expenses',n,'Future expenditure is an asset until used.')
 }else if(has(/cost of (?:sales|goods sold)/)&&!has(/sold goods|sale of/))pair('Cost of sales','Inventory',n,'Release inventory at cost.')
 else if(has(/paid.*(?:vat|sales tax|gst).*(?:authorit|government|hmrc)|(?:vat|sales tax|gst) paid/))pair('Sales tax',money,n,'Settle the sales tax liability.')
 else if((sales||purchase||returns||asset&&!expense||expense&&!isIncome)&&!has(/payment from customer|paid (?:the )?supplier|received from (?:a )?customer/) && !(paid&&settlement&&!sales&&!purchase)){
 const sell=returns?has(/customer|sales? return|return(?:ed|s)? (?:to us|inward)|issued.*credit note/):sales&&!purchase
 if(sell&&asset&&!goods){review('Asset disposals need cost and accumulated depreciation. Review the entry.')}
 else if(has(/credit card/))review('Specify whether the business is the cardholder or merchant and include fees.')
 else{
 const cost=at(/(?:costing|cost of goods sold|cost of sales|at (?:a )?cost of|cost price|original cost)/)
 if(cost&&sell&&nums.length>1&&cost===nums[0])n=nums[1]
 const discount=trade?price(n,trade):at(/trade discount/)
 const cashDisc=settlement?price(n-discount,settlement):at(/(?:prompt payment|cash|settlement) discount/)
 const taxable=vat&&!has(/exempt|no (?:sales )?tax|zero.rated/) && (!expense||has(/vat|tax|gst/))
 const taxAmt=taxable?0:at(/(?:vat|sales tax|gst)/)
 if(cost&&sell&&nums.length<2)review('State the selling price separately from cost.')
 else if(discount+cashDisc>=n||n<0)review('Discounts must not exceed the price.')
 else if(nums.length>1+Number(!!cost)+Number(!!taxAmt)+Number(!!discount&&!trade)+Number(!!cashDisc&&!settlement))review('Multiple amounts detected. Separate transactions or review the journal.')
 else if(has(/%/)&&!trade&&!settlement&&!vat)review('Label the percentage as tax, trade discount or settlement discount.')
 else{
 const invoice=n-discount-(sell&&expected?cashDisc:0)
 const incl=has(/incl(?:usive|uding)?\b|includes|gross|inc\.? (?:vat|tax)/)
 const tax=taxable?Math.round(invoice*vat/(incl?100+vat:100)):taxAmt
 const net=invoice-(incl?tax:0),gross=net+tax
 if(net<=0||tax<0)throw Error()
 const recover=!has(/non.recoverable|irrecoverable tax|not (?:vat |tax )?registered/)
 const isCredit=credit||!!cashDisc||(!has(/cash|bank|paid|cheque|immediate|transfer|refunded/)&& (returns||has(/from [a-z]+|to [a-z]+|customer|supplier/))&&!expense)
 const contra=isCredit?(sell?'Trade receivables':'Trade payables'):money
 const target=sell?(returns?'Sales returns':'Sales'):returns?(perpetual?'Inventory':'Purchase returns'):expense||(!goods&&asset)||(perpetual?'Inventory':'Purchases')
 const sign=(sell?-1:1)*(returns?-1:1)
 if(!isCredit&&!has(/cash|paid|bank|transfer|cheque/))warn('Payment method omitted. Assumed immediate '+money.toLowerCase()+' payment.')
 if(isCredit&&!credit)warn('Assumed a credit transaction.')
 if(cashDisc)warn(sell&&expected?'Expected prompt payment discount deducted at sale.':'Settlement discount excluded until taken.')
 if(discount)warn('Trade discount '+fmt(discount)+' deducted before posting.')
 if(tax)warn((incl?'Tax included':'Tax added')+' · '+fmt(tax)+(recover?'':' included in cost'))
 post(target,sign*(recover||sell?net:gross));if(recover||sell)post('Sales tax',sign*tax);post(contra,-sign*gross)
 if(cost&&sell&&perpetual){post('Cost of sales',returns?-cost:cost);post('Inventory',returns?cost:-cost);row.amountNote=gross}
 if(!sell&&target==='Purchases'&&holdStock)warn('Unsold purchases included in the closing inventory estimate.')
 row.why=returns?'Reverse the underlying transaction and related tax.':sell?'Record revenue net of output tax.':target==='Inventory'?'Track inventory at cost because a cost of sale is specified.':target==='Purchases'?'Goods for resale enter Purchases under periodic inventory.':types[target]==='A'?'Capitalise a long-term resource.':'Recognise an operating expense.'
 if(cashDisc&&sell&&expected)terms.push({gross,discount:cashDisc})
 }
 }
 }else if(has(/customer|receivable|debtor|supplier|payable|creditor|settle|paid to|received from|paid [a-z]+|payment from|collected from|paid .* to [a-z]+|received .* from [a-z]+/)&&!expense&&!has(/income|commission/)){
 const recv=has(/customer|receivable|debtor|received|collected|from /)&&!has(/supplier|creditor|payable/)
 const ledger=recv?'Trade receivables':'Trade payables'
 const outstanding=Math.abs(bal[ledger]||0)
 const full=has(/full settlement|settled in full|in settlement/)
 const fixed=at(/(?:cash |settlement |prompt payment )?discount/)||(has(/discount/)&&nums.length===2?nums[1]:0)
 const discount=settlement?price((has(/after|net of/)&&outstanding)?outstanding:(has(/after|net of/)&&settlement<100?n*100/(100-settlement):n),settlement):fixed||(full&&nums[1]>n?nums[1]-n:0)
 if(full&&nums[1]&&nums[1]<n&&!fixed){review('Specify the net amount paid first, followed by the gross balance settled.')}
 const paidNet=nums.length>0&&(full||has(/after|net of|plus .*discount|discount (?:allowed|received)/)||n+discount===outstanding)
 const actual=discount&&!paidNet?n-discount:n
 const expectedTerm=recv&&terms.find(t=>t.gross===outstanding&&(actual===t.gross||actual===t.gross+t.discount))
 const clear=expectedTerm?expectedTerm.gross:actual+discount
 if(row.error||actual<=0)review('Check the gross balance and settlement amount.')
 else if(nums.length>1&&!discount)review('Specify the payment and discount separately.')
 else if(!outstanding&&!has(/customer|supplier|payable|debtor|creditor|receivable/))review('Specify the account or reason for payment.')
 else{
 post(money,recv?actual:-actual);post(ledger,recv?-clear:clear);post(recv?'Sales':'Discounts received',(recv?1:-1)*(clear-actual))
 row.why=recv?'Clear the receivable. Any difference from expected discount adjusts revenue.':'Clear the payable. Discounts taken reduce expense via Discounts received.'
 if(discount)warn('Assumed '+fmt(actual)+' paid against '+fmt(clear)+'. No separate tax change assumed.')
 }
 }else if(isIncome&&has(/commission|rent|interest|income|earned|fees/))pair(money,has(/rent/)?'Rental income':has(/interest/)?'Interest income':has(/commission/)?'Commission income':'Other income',n,'Income earned increases profit.')
 else review('No reliable rule matched. Review the description or post it manually.')
 }catch{review('Unable to interpret this line. Check its amounts.')}
 const dr=row.entries.filter(e=>e.n>0).reduce((t,e)=>t+e.n,0),cr=row.entries.filter(e=>e.n<0).reduce((t,e)=>t-e.n,0)
 if(!row.info&&!row.error&&(!dr||dr!==cr||!Number.isSafeInteger(dr)||!Number.isSafeInteger(cr)))review('A balanced entry with valid, non-zero amounts is required.')
 if(row.error)issues.push('T'+id+' · '+row.error)
 for(const e of row.entries)bal[e.a]=(bal[e.a]||0)+e.n
 row.after=state();row.amount=row.entries.length?(row.amountNote||dr):0
 if(row.open&&rows.every(r=>r.open||r.info))opening=row.after
 }
 const end=state()
 if(!rows.length)issues.push('No transactions found.')
 if((bal.Cash||0)<0)issues.push('Cash cannot be negative. Check the opening cash or payment method.')
 if((bal.Inventory||0)<0)issues.push('Negative inventory. Check opening stock and cost of sales.')
 if(perpetual)issues.push('Cost of sales supplied. Inventory is tracked at cost. Verify that every sale has a matching cost.')
 if(end.stock)issues.push('No sales or closing count supplied. Assumed net purchases remain in stock. Statements include '+fmt(end.stock)+' unsold goods. The trial balance is before the closing stock adjustment.')
 else if((bal.Purchases||bal['Purchase returns'])&&!rows.some(r=>r.close))issues.push('Closing stock not supplied. Profit and capital assume no remaining stock under periodic inventory. Add closing inventory to adjust.')
 if(bal['Trade receivables']<0||bal['Trade payables']>0)issues.push('An unusual trade balance has been reclassified. Check opening balances and advances.')
 if(rows.some(r=>r.after.A!==r.after.L+r.after.K))issues.push('Equation difference detected. Check account classifications.')
 return {rows,kind,fmt,bal,opening,end,issues,types,capital,draw}
}
return {analyze,types,split,number}
})()
