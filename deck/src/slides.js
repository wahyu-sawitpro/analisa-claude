// Next steps are suggestions built from the data: marked [DRAFT], with owner and date left for the team to agree.
const draftActs=acts=>acts.map(a=>({...a,t:/^\[DRAFT\]/.test(a.t)?a.t:`[DRAFT] ${a.t}`,o:"[to be agreed]",w:"[date to be agreed]"}));
/* ================= Narrative (shared by HTML and PPTX) ================= */
const lc=s=>String(s).replace(/^\S+/,w=>/^[A-Z][a-z-]*$/.test(w)?w.toLowerCase():w);
const andList=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];
const PRODUCT_RE=/\b(AC\s*(?:Powder\s*)?AKP|KCL(?:\s+(?:Mahkota|Sasco|Mentari|Canada))?|NPK(?:\s+(?:DGW|Sawit|Yaramila|Pak Tani))?|RP(?:\s+(?:Mahkota|Sasco|Cap Daun))?|Urea|ZA(?:\s+Cap Daun)?|Borate|Dolomit|herbisida|Gramoxone)\b/gi;
function productsIn(rows){ const m=new Map();
  for(const r of rows){ const txt=[r.product,r.detail].filter(Boolean).join(" "); for(const x of txt.match(PRODUCT_RE)||[]){ const k=x.replace(/\s+/g," ").replace(/powder\s*/i,"").toUpperCase().replace("HERBISIDA","herbicide"); m.set(k,(m.get(k)||0)+1);} }
  return [...m].sort((a,b)=>b[1]-a[1]).map(x=>x[0]); }

function narrative(A){
  const N={}, n=A.crm.length, won=A.won.length, warm=A.warm.length, lost=A.lost.length, nw=A.notWon.length;
  N.period=span(A.dates);
  N.team=A.team?`${A.team.replace(/^./,c=>c.toUpperCase())} Team`:"Sales Team";
  N.title=won||A.has.sales?(nw?"What Won and What Lost Last Week":"What Won Last Week"):"Why Leads Say No";
  N.meta=[A.has.sales&&`${A.orders.length} orders`,n&&`${n} CRM engagements`].filter(Boolean).join(" · ");
  N.sk=A.mode==="trend"&&A.trend?`Sales ${A.trend.label}`:"Sales last week";
  N.rk=A.mode==="crm"?"Rejection reasons":"Rejection reasons last week";

  // KPI strip
  if(A.has.sales) N.kpis=[
      {v:rpParts(A.gmv)[0],u:rpParts(A.gmv)[1],l:`Sales from ${A.orders.length} orders${A.wow&&A.wow.p.gmv?` (${A.wow.dG>=0?"▲":"▼"} ${Math.abs(Math.round(A.wow.pct*100))}% vs the week before)`:""}`,hot:true},
      {v:nf.format(A.customers),u:"",l:`Customers buying (${A.newOrders.length} new)`},
      n?{v:nf.format(won),u:`/${n}`,l:"CRM engagements that ended in an order"}:{v:rpParts(A.orders.length?A.gmv/A.orders.length:0)[0],u:rpParts(A.orders.length?A.gmv/A.orders.length:0)[1],l:"Average order value"},
      n?{v:String(pct(lost,n)),u:"%",l:`of CRM engagements not interested (${lost})`}:{v:String(pct(A.top2,A.gmv)),u:"%",l:"of sales from the top 2 orders"}];
  else N.kpis=[{v:nf.format(n),u:"",l:"Engagements logged"},{v:String(pct(lost,n)),u:"%",l:`${lost} not interested`},
      {v:nf.format(warm),u:"",l:"Still in play (considering or prospect)",hot:true},{v:nf.format(won),u:"",l:"Ended in an order"}];

  // Driver: which dimension separates the positive cohort (ordered, else still in play)
  const B=A.best;
  if(B){ const g=B.groups.filter(x=>x.g!=="(not filled)"&&x.n>=3), hi=g.slice().sort((a,b)=>b.rate-a.rate||b.n-a.n)[0], lo=g.slice().sort((a,b)=>a.rate-b.rate||b.n-a.n)[0];
    N.driver={k:B.k,dim:LABEL[B.k],hi,lo};
    N.driverTitle=`${hi.g}: ${hi.w} of ${hi.n} ${A.posLabel}. ${lo.g}: ${lo.w} of ${lo.n}.`;
    const tog=A.together.filter(k=>k!==B.k).map(k=>LABEL[k]);
    const filtered=A.crmSources.length>1&&A.crmSources.every(s=>{const o=new Set(A.crm.filter(r=>r._src===s.label).map(r=>r.outcome==="Won"));return o.size===1;});
    N.caveat=[tog.length?`<b>${esc(LABEL[B.k])} is not the only difference.</b> The ${A.posLabel} leads also share the same ${esc(andList(tog.map(lc)))}, so these factors move together. Treat this as one working playbook rather than a single cause.`:"",
      filtered?`<b>The CRM files are split by outcome</b> (one holds only orders), so rates describe these logs, not the full funnel.`:`<b>Small sample (${n} engagements).</b> Confirm with next week's data.`].filter(Boolean).join(" ");
  }

  // Themes and signals
  const tTop=A.themes.slice().sort((a,b)=>b.lost-a.lost)[0];
  const sig=k=>A.signals.find(x=>x.k===k)||{lost:0,warm:0,n:0};
  N.reasonTitle=tTop&&lost&&tTop.lost/lost>=.4?`${pct(tTop.lost,lost)}% of “not interested” leads are ${tTop.t==="Locked in elsewhere"?"locked into a supplier, KUD or agent":tTop.t.toLowerCase()}`
    :A.themes[0]?`${A.themes[0].t} is the most common reason (${A.themes[0].n} of ${nw})`:"Why leads say no";

  // What leads who didn't buy said they need (as logged), live viewers, success stories reconciled with sales
  const ND=A.need, tons=kg=>`${(Math.round(kg/100)/10).toLocaleString("en-US")} t`, VW=A.viewers||[];
  const rejTotal=VW.length+A.notWon.length+A.service.length;
  if(ND){ const bs=ND.barriers.filter(([b])=>!/still inquiring/i.test(b));
    N.needTitle=ND.nPot||ND.nNeed?`Leads who didn't buy logged ${[ND.nPot&&`${rp(ND.pot)} of potential sales`,ND.kg&&`~${tons(ND.kg)} of fertilizer need`].filter(Boolean).join(" and ")}`
      :`None of the ${ND.leads.length} leads who didn't buy has potential sales or fertilizer need filled`;
    N.needNotes=[
      bs.length&&`<b>What holds them back:</b> ${esc(bs.slice(0,4).map(([b,n])=>`${lc(b)} (${n})`).join(", "))}.`,
      ND.none&&`<b>${ND.none} of ${ND.leads.length} leads have neither potential sales nor fertilizer need filled</b>${ND.zeroPot?` (${ND.zeroPot} carry a potential of Rp0)`:""}; fill one of the two on every lead.`,
      VW.length&&`<b>${VW.length} TikTok live viewers are left out:</b> an account name and no phone number, so they can't be called.`
    ].filter(Boolean).slice(0,2); }
  if(VW.length&&VW.length>=rejTotal*.5){ N.vwTitle=`${VW.length} of ${rejTotal} “rejection” entries are TikTok live viewers, not leads`; }
  const ST=A.stories||[], stM=ST.filter(x=>x.state==="matched"), stX=ST.filter(x=>x.state==="missing"), stP=ST.filter(x=>x.state==="prospect"), nc=A.noCrm||[], ncS=nc.reduce((s,o)=>s+o.gmv,0);
  if(ST.length&&A.has.sales) N.storyTitle=stM.length===ST.length?`All ${ST.length} success stories are in sales (${rp(stM.reduce((s,x)=>s+x.sales,0))}); ${nc.length} orders (${rp(ncS)}) have no CRM record`
    :`${stM.length} of ${ST.length} success stories are in sales${stX.length?`; ${stX.length} ${stX.length>1?"are":"is"} on the CRM but not in sales yet`:""}${stP.length?`; ${stP.length} still prospects`:""}`;
  const PL=A.loss;
  if(PL&&PL.total>0){ const sg=g=>PL.byGroup.find(x=>x.g===g), st=sg("Out of stock or slow delivery"), pr=sg("Price or payment terms"), top=PL.byGroup[0], nL=PL.leads.length;
    N.lossTitle=PL.fix>=PL.total*.5?`${rp(PL.total)} of named demand didn't convert; ${rp(PL.fix)} of it is on our side (${andList([st&&"stock-outs",pr&&"payment terms"].filter(Boolean))})`
      :`${rp(PL.total)} of named demand didn't convert, most of it ${({"Still deciding, no reason given":"from leads still deciding","No clear reason":"from leads with no clear reason","Not buying yet":"from leads not buying yet","Buys elsewhere (shop, KUD, agent)":"lost to other suppliers","Not a fit":"from leads that aren't a fit"})[top.g]||lc(top.g)} (${rp(top.v)})`;
    const cp=PL.comp[0];
    N.lossNotes=[
      st&&`<b>Out of stock or slow delivery: ${rp(st.v)}.</b>${PL.stockProducts.length?` Leads asked for ${esc(andList(PL.stockProducts.slice(0,4)))}, which weren't available or took too long.`:""}`,
      pr&&`<b>Price or payment terms: ${rp(pr.v)}</b>${PL.credit.length?`; ${PL.credit.length} lead${PL.credit.length>1?"s":""} asked to pay in instalments (tempo), which we don't offer`:""}.`,
      cp&&cp.ours&&`<b>Price is not the blocker${cp.prod?` on ${esc(cp.prod)}`:""}:</b> a lead paid Rp${nf.format(Math.round(cp.their/1000))}k a sack elsewhere; ours sold at Rp${nf.format(Math.round(cp.ours/1000))}k this week.`,
      PL.lateBuyers&&`<b>${PL.lateBuyers} lead${PL.lateBuyers>1?"s":""} in this export ordered anyway</b> (${rp(PL.lateBuyGmv)}) and ${PL.lateBuyers>1?"are":"is"} left out; the not-ordered list isn't cleaned after a sale.`,
      `<b>${PL.unval} of ${nL} leads have no quantity or potential logged</b>${PL.zeroPotential?` (${PL.zeroPotential} carry a potential of Rp0)`:""}, so the real loss is higher. Log the fertilizer need (kg) on every lead.`
    ].filter(Boolean).slice(0,4); }

  // Customers chasing orders
  if(A.service.length>=3){ const SV=A.service, iss=countBy(SV,r=>r.issue), first=SV.filter(r=>r.first).length, sp=countBy(SV,r=>r.pic)[0];
    N.svTitle=`${SV.length} “leads” were customers chasing ${A.svcRefs.length||"their"} order${A.svcRefs.length===1?"":"s"}${A.svcSla?`; ${A.svcSla} mention the SLA or a queue`:""}`;
    N.svNotes=[
      `<b>${esc(iss[0][0])}</b> is the most common issue (${iss[0][1]} of ${SV.length})${iss[1]?`, then ${esc(lc(iss[1][0]))} (${iss[1][1]})`:""}.`,
      first&&`<b>${first} ${first===1?"is a first purchase":"are first purchases"}.</b> A late first order is the likeliest to be the last one.`,
      sp&&`<b>${esc(sp[0])} handled ${sp[1]} of ${SV.length}</b>, escalating to ops by hand. Give ops a weekly list of overdue orders instead of waiting for customers to ask.`,
      `<b>They are left out of the rejection reasons and the funnel</b>, and logged in the CRM as leads only because there is no service status.`
    ].filter(Boolean); }

  // Engagements logged from a template (same status, reason and location, no notes)
  N.tplWho=andList(A.templated.map(t=>t.p)); N.tplN=A.tplRows.length||A.templated.reduce((s,t)=>s+t.n,0); N.tplSrc=andList([...new Set(A.templated.map(t=>lc(t.src.v||"these")))]);
  N.tplDominant=A.tplRows.length>=Math.max(5,A.notWon.length*.5);
  // Rejection reasons in detail
  const sp=A.reasonSplit[0], TL={"Locked in elsewhere":"locked into a shop, KUD or agent","Still inquiring":"still inquiring","Stock & delivery":"stalled on stock or delivery","Price":"put off by price","Not a fit":"not a fit","Timing":"not buying yet"};
  if(A.reasonRows.length){
    const r0=A.reasonList[0];
    const uni=new Set([...(A.uniform||[]).map(x=>x.p),...A.templated.map(t=>t.p)]), spG=sp?sp.groups.filter(g=>!(sp.k==="pic"&&uni.has(g.g))):[];
    N.rrTitle=N.tplDominant?`${A.tplRows.length} of ${A.reasonRows.length} “not interested” entries are logged from a template, so the real reasons are unknown`:spG.length?spG.slice(0,2).map(g=>`${g.g}: ${g.tn} of ${g.n} ${TL[g.theme]||lc(g.theme)}`).join(". ")+"."
      :`“${r0.k}” is the most common reason (${r0.n} of ${A.reasonRows.length})`;
    if(N.vwTitle) N.rrTitle=N.vwTitle;
    N.rrNotes=[
      VW.length&&`<b>${VW.length} TikTok live viewers are left out of the reasons:</b> ${esc((A.viewerSessions||[]).map(([k,n])=>`${k} ${n}`).join(", "))}. Each is an account name with no phone number.`,
      spG.length&&`<b>${esc(LABEL[sp.k])} predicts the reason.</b> ${esc(spG.slice(0,5).map(g=>`${g.g} (${g.n}): mostly ${TL[g.theme]||lc(g.theme)}`).join("; "))}. The answer depends on which list is being worked, so fix the list, not the pitch.`,
      !A.templated.length&&A.uniform?.length&&`<b>Check the entries of ${esc(andList(A.uniform.map(x=>`${x.p} (${x.same} of ${x.n})`)))}:</b> nearly all have the same status and reason, which looks like a form default rather than what each lead said.`,
      A.askTotal>=3&&A.askUnreach&&`<b>“Still inquiring” is partly a logging habit.</b> ${A.askUnreach} of ${A.askTotal} were recorded when the call didn't connect, so no reason was actually heard.`,
      A.templated.length&&`<b>${esc(N.tplWho)}: ${N.tplN} engagements look templated</b>: one status, one reason${A.templated.every(t=>t.loc.s>=.9)?` and one location (${esc(A.templated[0].loc.v)})`:""}, no notes${A.templated.some(t=>t.perDay)?` (${A.templated.filter(t=>t.perDay).map(t=>`${esc(t.p.split(" ")[0])} exactly ${t.perDay} a day`).join(", ")})`:""}. They can't say why ${esc(N.tplSrc)} leads say no.`,
      A.service.length>=2&&`<b>${A.service.length} more engagements were customers asking where their order is</b>${A.svcRefs.length?` (${A.svcRefs.length} orders named${A.svcSla?`, ${A.svcSla} past the delivery SLA`:""})`:""}; they are left out of the reasons above.`,
      A.locHot&&!A.templated.some(t=>t.loc.v===A.locHot.g)&&`<b>${esc(A.locHot.g)}</b>: ${A.locHot.tn} of ${A.locHot.n} engagements there are ${esc(TL[A.locHot.theme]||lc(A.locHot.theme))}.`
    ].filter(Boolean).slice(0,4);
  }

  // Success
  const wonDom=k=>{const c=countBy(A.won,r=>r[k]);return c[0]?{v:c[0][0],n:c[0][1]}:null};
  const wp=wonDom("pic"), wc=wonDom("channel");
  const both=wp&&wc?A.won.filter(r=>r.pic===wp.v&&r.channel===wc.v).length:0;
  const nonLead=A.wonPos.length+A.wonAfter.length;
  N.kindNote=nonLead?`${[A.wonPos.length&&`${A.wonPos.length} ${A.wonPos.length===1?"is a sale":"are sales"} logged at checkout (mobile shop or walk-in)`,A.wonAfter.length&&`${A.wonAfter.length} ${A.wonAfter.length===1?"is an after-sales call":"are after-sales calls"} on orders already placed`].filter(Boolean).join(" and ")}; ${A.wonLead.length} came from working a lead.`:"";
  if(won&&nonLead/won>=.5) N.winTitle=`${won} orders logged in the CRM, but only ${A.wonLead.length} came from working a lead${A.has.sales?` (${rp(A.linkedGmv)} in matched orders)`:""}`;
  else if(won) N.winTitle=both/won>=.6
      ? `${wp.v}'s ${lc(wc.v)}s produced ${both} of ${won} CRM wins${A.has.sales?`, ${rp(A.linkedGmv)} in orders`:""}`
      : `${won} CRM engagements ended in an order${A.has.sales?`, worth ${rp(A.linkedGmv)}`:""}`;
  if(A.has.sales){ const O=A.orders, F0=A.byFamily[0], Q=A.qtyTotal||1, CN=A.byCat.filter(c=>c.k!=="(no category)"), C0=CN[0], CO=CN.slice().sort((a,b)=>b.orders-a.orders)[0], UC=A.byCat.find(c=>c.k==="(no category)");
    N.soldTitle=F0?(F0.qty/Q>=.5?`${F0.k} is the anchor product: ${pct(F0.qty,Q)}% of units and ${pct(F0.gmv,A.gmv)}% of sales`:`${F0.k} leads with ${pct(F0.gmv,A.gmv)}% of sales`):"What sold";
    N.catLine=C0?(CO&&CO.k!==C0.k?`By product category, ${C0.k} brings the most sales (${pct(C0.gmv,A.gmv)}%) and ${CO.k} the most orders (${CO.orders}).`:`By product category, ${C0.k} leads on sales (${pct(C0.gmv,A.gmv)}%) and orders (${C0.orders}).`):"";
    if(UC) N.catLine=(N.catLine?N.catLine+" ":"")+`${rp(UC.gmv)} (${pct(UC.gmv,A.gmv)}%) has no product category in the export.`;
    const P0=A.byProvince[0], RG=A.byRegion, RC=RG.slice().sort((a,b)=>b.cust-a.cust||b.gmv-a.gmv)[0], R0=RG[0];
    const r0top=R0?Math.max(...O.filter(o=>o.lines.some(l=>l.region===R0.k)).map(o=>o.gmv)):0;
    const R0role=A.byRole[0];
    N.whoTitle=!RC&&R0role?`${roleName(R0role.k)}s bring ${pct(R0role.gmv,A.gmv)}% of sales across ${R0role.n} order${R0role.n>1?"s":""}`:RC?`${P0&&A.byProvince.length>1?`${P0.k} is ${pct(P0.gmv,A.gmv)}% of sales; `:""}${RC.k} has the most customers (${RC.cust})${R0&&R0.k!==RC.k?`, ${R0.k} the most sales`:""}`:"Who bought and how";
    N.regionNote=R0&&R0.orders<=3&&r0top/R0.gmv>=.8?`${R0.k}'s ${rp(R0.gmv)} is mostly one order (${rp(r0top)}), so ${RC&&RC.k!==R0.k?RC.k:"the broader base"} is the steadier market.`:"";
    N.salesTitle=A.noCrm.length/O.length>=.3?`${rp(A.gmv)} from ${O.length} orders, but ${A.noCrm.length} of them never appear in the CRM`
      :`${rp(A.gmv)} from ${O.length} orders; the top 2 make up ${pct(A.top2,A.gmv)}%`; }
  if(warm) N.warmTitle=A.intentWarm.length>=2?`${warm} leads are still in play, and ${A.intentWarm.length} are already asking how to buy`:`${warm} leads are still in play`;

  // Funnel and PIC scorecard
  const FU=A.funnel, steps=FU.slice(1).map((f,i)=>({from:FU[i],to:f,rate:FU[i][1]?f[1]/FU[i][1]:1})).filter(x=>x.from[1]>=5&&(won||x.to[0]!=="Ordered"));
  const drop=steps.slice().sort((a,b)=>a.rate-b.rate)[0];
  const NL=[], nlG=NL.reduce((s,g)=>s+g.gmv,0), nlO=NL.reduce((s,g)=>s+g.orders,0);
  const conv=A.picCard.filter(g=>g.leadEng>=3&&!A.templated.some(t=>t.p===g.p)).map(g=>({...g,eng:g.leadEng,won:g.leadWon})).sort((a,b)=>b.won/b.eng-a.won/a.eng||b.eng-a.eng), cHi=conv[0], cLo=conv[conv.length-1];
  N.pf=A.has.crm&&(n>=5||A.picCard.length>=2);
  N.pfTitle=[n>=8&&drop&&`Only ${drop.to[1]} of ${drop.from[1]} ${drop.from[0]==="Engagements logged"?"engagements":lc(drop.from[0]).replace(/^reached the lead$/,"reached leads").replace(/^showed interest$/,"interested leads")} ${drop.to[0]==="Reached the lead"?"were reached":drop.to[0]==="Showed interest"?"showed interest":"ordered"}`,
    NL.length&&`${NL.length} seller${NL.length>1?"s":""} with ${rp(nlG)} in orders log${NL.length>1?"":"s"} nothing in the CRM`,
    !NL.length&&cHi&&cLo&&cHi!==cLo&&cHi.won&&`${cHi.p} converts ${cHi.won} of ${cHi.eng}; ${cLo.p} ${cLo.won} of ${cLo.eng}`].filter(Boolean).slice(0,2).join("; ")||"Who sells, and how much of it the CRM sees";
  N.pfNotes=[
    A.noResult&&`<b>${A.noResult} phone or WhatsApp engagements have no call result logged,</b> so they are not counted as reached. Face-to-face visits count as reached.`,
    A.calls.length>=5&&A.callsMissed&&`<b>${A.callsMissed} of ${A.calls.length} calls didn't connect.</b> Those leads never heard the offer; retry on WhatsApp before marking them.`,
    cHi&&cLo&&cHi!==cLo&&cHi.won&&cHi.won/cHi.eng-cLo.won/cLo.eng>=.3&&`<b>${esc(cHi.p)} turns ${pct(cHi.won,cHi.eng)}% of engagements into orders${cHi.topCh?`, mostly by ${esc(lc(cHi.topCh))}`:""};</b> ${esc(cLo.p)} turns ${pct(cLo.won,cLo.eng)}%${cLo.topCh?` (mostly ${esc(lc(cLo.topCh))})`:""}${cLo.warm?`, with ${cLo.warm} still considering`:""}. ${cLo.eng>=cHi.eng*.8?`Similar effort (${cLo.eng} engagements vs ${cHi.eng}), different method.`:`${cLo.eng} engagements vs ${cHi.eng}.`}`,
    NL.length&&`<b>${esc(andList(NL.map(g=>g.p)))} closed ${nlO} order${nlO>1?"s":""} (${rp(nlG)}) with no CRM entry.</b> The CRM can't explain ${pct(nlG,A.gmv||1)}% of sales until they log their engagements.`,
    A.cycle.n>=3&&A.cycle.sameDay/A.cycle.n>=.7?`<b>${A.cycle.sameDay} of ${A.cycle.n} wins are dated the same day as their order.</b> The CRM records the sale, not the lead's journey, so it can't yet show how long leads take to buy.`
    :A.cycle.n>=2&&`<b>Wins ordered a median ${A.cycle.median} day${A.cycle.median===1?"":"s"} after the engagement</b>${A.cycle.sameDay?` (${A.cycle.sameDay} of ${A.cycle.n} the same day)`:""}${A.cycle.before?`; ${A.cycle.before} engagement${A.cycle.before>1?"s are":" is"} dated after the order, so ${A.cycle.before>1?"they were":"it was"} logged as a record, not a lead`:""}.`
  ].filter(Boolean).slice(0,4);

  // Order quality and timing
  if(A.has.sales&&A.orders.length>=3){
    const peak=A.daily.filter(d=>d.orders).sort((a,b)=>b.gmv-a.gmv)[0], big=A.bands.filter(b=>b.lo>=2e7), small=A.bands.filter(b=>b.hi<=5e6);
    const bigN=big.reduce((s,b)=>s+b.n,0), bigG=big.reduce((s,b)=>s+b.gmv,0), smN=small.reduce((s,b)=>s+b.n,0), smG=small.reduce((s,b)=>s+b.gmv,0);
    const dayName=d=>`${DAY[d.getDay()]} ${fds(d)}`;
    const c1=A.custAgg[0]?.gmv/(A.gmv||1)||0;
    N.oqTitle=[bigN&&bigG/A.gmv>=.5&&`${bigN} order${bigN>1?"s":""} above Rp20M ${bigN>1?"make":"makes"} ${pct(bigG,A.gmv)}% of sales`,
      bigN===1&&Math.abs(c1-bigG/A.gmv)<.05?null:A.customers>=6?A.top3Share>=.4&&`the top 3 of ${A.customers} customers are ${Math.round(A.top3Share*100)}%`:c1>=.4&&`the largest customer is ${Math.round(c1*100)}%`,
      peak&&A.daily.filter(d=>d.orders).length>=3&&peak.gmv/A.gmv>=.35&&`${dayName(peak.d)} alone brought ${pct(peak.gmv,A.gmv)}%`].filter(Boolean).slice(0,2).join("; ").replace(/^./,c=>c.toUpperCase())||`${A.orders.length} orders, ${rp(A.gmv/A.orders.length)} on average`;
    N.oqNotes=[
      smN>=2&&bigN&&`<b>A few big orders carry the week.</b> ${smN} orders under Rp5M add up to ${pct(smG,A.gmv)}% of sales; ${bigN} above Rp20M ${bigN>1?"bring":"brings"} ${pct(bigG,A.gmv)}%. Losing one large buyer moves the week more than many small ones.`,
      smN<2&&bigN>=3&&`<b>Orders are large.</b> ${bigN} of ${A.orders.length} orders are above Rp20M (${pct(bigG,A.gmv)}% of sales); the smallest bands barely register.`,
      A.multiOrderCust&&`<b>${A.multiOrderCust} customer${A.multiOrderCust>1?"s":""} ordered more than once in the week</b>, so ${A.customers} customers placed ${A.orders.length} orders.`,
      A.discount>0&&`<b>Discounts: ${rp(A.discount)} (${(A.discount/(A.gmv||1)*100).toFixed(1)}% of sales) on ${A.discOrders.length} order${A.discOrders.length>1?"s":""}.</b>${A.shipping>0?` Shipping charged: ${rp(A.shipping)} on ${A.shipOrders.length} order${A.shipOrders.length>1?"s":""}.`:""}`,
      A.logLag.n>=3&&A.logLag.late>=2&&`<b>CRM entries are written late.</b> ${A.logLag.late} of ${A.logLag.n} were last edited 3+ days after the engagement${A.logLag.wonMedian!=null&&A.logLag.restMedian!=null&&A.logLag.wonMedian-A.logLag.restMedian>=2?`; wins a median ${A.logLag.wonMedian} days later, other leads ${A.logLag.restMedian}`:""}. Late entries hide this week's pipeline until next week.`
    ].filter(Boolean).slice(0,3);
  }

  const wk=A.weekStart, wkEnd=wk&&new Date(+wk+6*864e5);
  N.outNote=A.crmBefore||A.crmAfter?`${[A.crmBefore&&`${A.crmBefore} dated before ${fds(wk)}`,A.crmAfter&&`${A.crmAfter} after ${fds(wkEnd)}`].filter(Boolean).join(" and ")} left out (other weeks).`:"";
  if(A.missingRefs.length){ const mr=A.missingRefs;
    N.missNote=`<b>${mr.length} closing${mr.length>1?"s":""} in the CRM${A.missingVal?` (${rp(A.missingVal)})`:""} name order numbers that are not in the sales export:</b> ${esc(mr.map(x=>x.ref).join(", "))}. Check whether they are invoiced, booked under another team, or mistyped.`; }
  // What the wins are worth
  if(won&&A.has.sales&&A.linkedOrders.length){
    const share=pct(A.linkedGmv,A.gmv), bw=A.bigWin, gap=A.mix.slice().sort((a,b)=>Math.abs(b.win-b.rest)-Math.abs(a.win-a.rest))[0];
    const days=bw?.r?.date&&bw.o.date?Math.round((bw.o.date-bw.r.date)/864e5):null, lt=countBy(A.won,r=>r.leadType)[0], ut=countBy(A.won,r=>r.userType);
    N.wwTitle=A.missingVal>=A.linkedGmv*.5?`The CRM logged ${rp(A.linkedGmv+A.missingVal)} of closings; only ${rp(A.linkedGmv)} of it is in the sales export`
      :A.noCrm.length?`Wins brought ${share}% of sales; their orders average ${rp(A.aovWin)} vs ${rp(A.aovNoCrm)} for orders the CRM never saw`:`Wins brought ${share}% of sales at ${rp(A.aovWin)} per order`;
    N.wwNotes=[
      bw&&`<b>Biggest win: ${rp(bw.o.gmv)}</b> (${esc(bw.o.items.slice(0,3).join(", "))}${bw.o.items.length>3?", …":""})${bw.r?.channel?` from ${esc(lc(bw.r.channel))}`:""}${bw.r?.source?` on a ${esc(lc(bw.r.source))} lead`:""}${bw.o.pic?` by ${esc(bw.o.pic)}`:""}${days!=null?`, ordered ${days<=0?"the same day":`${days} day${days>1?"s":""} later`}`:""}.`,
      gap&&A.orders.length>A.linkedOrders.length&&Math.abs(gap.win-gap.rest)>=10&&`<b>${gap.win>gap.rest?`Wins lean on ${esc(gap.k)}`:`Wins buy less ${esc(gap.k)}`}:</b> ${gap.win}% of win sales vs ${gap.rest}% in other orders${gap.win>gap.rest?`, so ${esc(gap.k)} is the product the CRM motion sells best`:""}.`,
      lt&&`<b>${lt[1]} of ${won} wins came from ${esc(lc(lt[0]))}</b>${ut.length?`; buyers: ${esc(ut.map(([k,n])=>`${k} ${n}`).join(", "))}`:""}.`,
      A.hasCustStatus&&`<b>${A.wonNew} of ${A.linkedOrders.length} win orders are from new customers.</b>${A.wonNew/A.linkedOrders.length<.3?" CRM wins are mostly re-orders; new-customer growth comes from orders outside the CRM.":""}`,
      A.potWins.length&&A.crmSources.some(x=>x.succ)?`<b>Values in the closing log ${Math.abs(A.potActual-A.potSum)<=A.potSum*.1?"match":"differ from"} the sales export</b> on the ${A.potWins.length} matched closing${A.potWins.length>1?"s":""}: ${rp(A.potSum)} logged, ${rp(A.potActual)} invoiced.`
      :A.potWins.length===A.wonLinked.length?`<b>The CRM's potential sales were ${A.potActual>=A.potSum?"met":"missed"}:</b> ${rp(A.potSum)} expected on the ${A.potWins.length} matched win${A.potWins.length>1?"s":""}, ${rp(A.potActual)} ordered (${A.potSum?Math.round((A.potActual/A.potSum-1)*100):0}%). A usable forecast for the next pipeline.`
        :A.potWins.length&&`<b>Potential sales were logged on only ${A.potWins.length} of ${A.wonLinked.length} matched wins</b> (${rp(A.potSum)} expected, ${rp(A.potActual)} ordered). Fill it on every lead to size the pipeline.`
    ].filter(Boolean).slice(0,4);
    if(N.missNote){ N.wwNotes.splice(1,0,N.missNote); N.wwNotes.length=Math.min(N.wwNotes.length,4); }
  }

  // Where to grow
  if(A.has.sales&&A.orders.length>=3){
    const Hm=A.heat, cr=A.cross, top=cr?.also[0], ag=A.aging.filter(a=>a.lo>=4), agN=ag.reduce((s,a)=>s+a.n,0), agG=ag.reduce((s,a)=>s+a.gmv,0);
    let hot=null; if(Hm) for(const r of Hm.rows) for(const c of Hm.cols){ const v=Hm.v(r,c); if(!hot||v>hot.v) hot={r,c,v}; }
    let skew=null; if(Hm&&Hm.cols.length>=2) for(const c of Hm.cols){ const tot=Hm.rows.reduce((s,r)=>s+Hm.v(r,c),0), f=Hm.rows.slice().sort((a,b)=>Hm.v(b,c)-Hm.v(a,c))[0];
      if(tot&&f!==Hm.rows[0]&&Hm.v(f,c)/tot>=.4){ skew={c,f,p:pct(Hm.v(f,c),tot)}; break; } }
    N.wgTitle=([cr&&top&&cr.n-top.n>=2&&`${cr.n-top.n} of ${cr.n} ${cr.f.replace(/\s*\(.*\)/,"")} buyers skipped ${top.k}`,
      agN>=2&&`${agN} open orders (${rp(agG)}) are 4+ days old`,
      hot&&`${hot.r} in ${appName(hot.c)} is the biggest pocket (${rp(hot.v)})`].filter(Boolean).slice(0,2).join("; ")||"Where to grow next").replace(/^./,c=>c.toUpperCase());
    const sp=A.priceSpread[0];
    N.wgNotes=[
      cr&&cr.only>=2&&`<b>${cr.only} of ${cr.n} ${esc(cr.f)} buyers bought nothing else.</b>${top?` Offer ${esc(top.k)} (bought by ${top.n} of them) as the add-on on the next call.`:""}`,
      A.entry&&`<b>New customers start with ${esc(A.entry[0])}</b> (${A.entry[1]} of ${A.newOrdersN} new-customer orders). Lead with it when opening new accounts.`,
      skew&&`<b>${esc(appName(skew.c))} buys mostly ${esc(skew.f)}</b> (${skew.p}% of its sales), unlike the other ${Hm.dim==="region"?"regions":"channels"}. Stock and pitch by area.`,
      A.aging.some(a=>a.n)&&`<b>${A.openOrders.length} of ${A.orders.length} orders are still open</b> as of ${fds(A.asOf)}${agN?`; ${agN} (${rp(agG)}) for 4+ days`:""}. Confirm delivery dates before customers chase them.`,
      sp&&sp.spread>=.1&&`<b>${esc(sp.item)} sold at ${rp(sp.min)}–${rp(sp.max)} per unit</b> across ${sp.n} lines (+${Math.round(sp.spread*100)}%). Check that discounts follow one price list.`
    ].filter(Boolean).slice(0,4);
  }

  // Who can be won back
  if(nw){
    const closed=A.notWon.filter(r=>!r.recov), cTop=countBy(closed,r=>r.theme)[0];
    N.cbTitle=`${A.recovN} of ${nw} leads who didn't order can still be won back${cTop&&cTop[1]>=2?`; ${cTop[1]} are ${TL[cTop[0]]||lc(cTop[0])}`:""}`;
    if(N.tplDominant) N.cbTitle=`No real call-back list yet: ${A.tplRows.length} of ${nw} leads carry the same templated reason; ${A.warm.length} ${A.warm.length===1?"is":"are"} genuinely in play`;
    const PLAN={"Locked in elsewhere":["Closed for now","Offer payment terms or a KUD / agent partnership; drop from this season's cold-call lists","Next season"],
      "Still inquiring":["Recoverable","Send the price list and warehouse location on WhatsApp, then call to ask what they need","Within 48 hours"],
      "Stock & delivery":["Recoverable","Call back the day the product is in stock; offer warehouse pickup","When stock lands"],
      "Price":["Recoverable","Quote bulk or bundle prices and the landed cost including delivery","This week"],
      "Timing":["Recoverable","Log the next fertilizing month and book a call two weeks before","Before next application"],
      "Not a fit":["Closed","Remove from call lists (no land, wrong number, too small)","–"],
      "Other":["Check","Re-read the notes and pick a specific reason","This week"]};
    N.plan=countBy(A.notWon,r=>r.theme||"Other").map(([t,n])=>{ const p=PLAN[t]||PLAN.Other, w=A.notWon.filter(r=>(r.theme||"Other")===t&&r.outcome==="Warm").length;
      return [{v:t,bold:true},`${n}${w?` (${w} warm)`:""}`,p[0]==="Recoverable"?{v:"Recoverable",pill:true}:w?`${p[0]}, ${w} still warm`:p[0],p[1],p[2]]; });
  }

  // Last week vs the week before
  if(A.wow){ const W=A.wow, c=W.c, p=W.p, up=W.dG>=0, pc=W.pct==null?null:Math.round(Math.abs(W.pct)*100), flat=pc!=null&&pc<3;
    const sg=v=>(v>=0?"+":"−")+rp(Math.abs(v)), volDom=Math.abs(W.volume)>=Math.abs(W.value);
    const famUp=W.family.filter(x=>x.d>0), famDn=W.family.filter(x=>x.d<0), lead=(up?famUp:famDn)[0];
    const drv=volDom?`${c.orders>=p.orders?"more":"fewer"} orders (${p.orders} → ${c.orders})`:`${c.aov>=p.aov?"bigger":"smaller"} orders (average ${rp(p.aov)} → ${rp(c.aov)})`;
    const exPct=W.exTop.prev?Math.round((W.exTop.cur-W.exTop.prev)/W.exTop.prev*100):null, exUp=W.exTop.cur>=W.exTop.prev;
    W.up=up; W.pc=pc; W.flat=flat; W.drv=drv; W.lead=lead;
    N.wowTitle=flat?`Sales are flat vs the week before (${rp(p.gmv)} → ${rp(c.gmv)}), but the mix moved`
      :`Sales ${up?"up":"down"} ${pc!=null?pc+"%":sg(W.dG)} vs the week before (${rp(p.gmv)} → ${rp(c.gmv)})${lead?`, led by ${lead.k} (${sg(lead.d)})`:""}`;
    const pic=W.pic[0], reg=W.region[0];
    N.wowNotes=[
      c.orders===p.orders?`<b>Same number of orders (${c.orders}); ${flat?"order size held":`order size explains the ${up?"increase":"drop"}`}</b> (average ${rp(p.aov)} → ${rp(c.aov)}).`
        :`<b>${flat?"Volume and value offset each other":`The ${up?"increase":"drop"} comes mostly from ${esc(drv)}`}.</b> Order count accounts for ${sg(W.volume)}, order size for ${sg(W.value)}.`,
      W.family.length&&`<b>Products:</b> ${famUp.length?esc(famUp.slice(0,2).map(x=>`${x.k} ${sg(x.d)}`).join(", ")):"no product type grew"}; ${famDn.length?esc(famDn.slice(0,2).map(x=>`${x.k} ${sg(x.d)}`).join(", ")):"no product type fell"}.`,
      `<b>Customers:</b> ${W.retained.n?`${W.retained.n} bought in both weeks (${rp(W.retained.prev)} → ${rp(W.retained.cur)})`:"none bought in both weeks"}, ${W.gained.n?`${W.gained.n} ${W.gained.n===1?"is":"are"} new to the week (${rp(W.gained.gmv)})`:"none are new to the week"} and ${W.lost.n} from the week before didn't reorder (${rp(W.lost.gmv)}).${!up&&W.lost.gmv>=Math.abs(W.dG)*.5?" Customers who didn't come back explain most of the drop.":!up&&W.retained.prev-W.retained.cur>=Math.abs(W.dG)*.5?` Regular customers buying less explains most of the drop (${W.retained.down} of ${W.retained.n} spent less).`:up&&W.gained.gmv>=W.dG*.5?" Customers who didn't buy the week before explain most of the growth.":up&&W.retained.cur-W.retained.prev>=W.dG*.5?` Regular customers buying more explains most of the growth (${W.retained.up} of ${W.retained.n} spent more).`:""}`,
      exPct!=null&&c.orders>1&&p.orders>1&&`<b>Without each week's largest order</b> (${rp(c.top)} vs ${rp(p.top)}), sales is ${exUp?"up":"down"} ${Math.abs(exPct)}%${exUp!==up&&!flat?`, so the headline ${up?"increase":"drop"} is one large order, not the underlying trend`:", so the trend holds beyond a single deal"}.`,
      (pic||reg)&&`<b>Biggest swings:</b> ${[pic&&`PIC ${esc(pic.k)} ${sg(pic.d)}`,reg&&`${esc(reg.k)} ${sg(reg.d)}`].filter(Boolean).join("; ")}.`
    ].filter(Boolean).slice(0,4);
  }

  // Month-by-month trend (when the sales export covers two or more full months)
  if(A.trend){ const T=A.trend, F=T.F, Z=T.Z, L1=T.M.length-1, up=T.dG>=0, pc=T.pct==null?null:Math.round(Math.abs(T.pct)*100), flat=pc!=null&&pc<3;
    const sg=v=>(v>=0?"+":"−")+rp(Math.abs(v)), ns=T.stopped.length, stopDrop=T.stopBy[0]-T.stopBy[L1], rpc=T.restPct==null?null:Math.round(T.restPct*100);
    const explains=!up&&!flat&&ns&&stopDrop>=Math.abs(T.dG)*.6&&T.rest[L1]>=T.rest[0], mid=T.low!==F&&T.low!==Z?T.low:null;
    const acc=ns===1?"1 account":`${ns} accounts`, B=T.bridge, Ret=T.retained;
    Object.assign(T,{up,pc,flat,explains,acc});
    N.trTitle=(flat?`Sales are flat from ${F.label} to ${Z.label} (${rp(F.gmv)} → ${rp(Z.gmv)})`:`Sales ${up?"up":"down"} ${pc}% from ${F.label} to ${Z.label} (${rp(F.gmv)} → ${rp(Z.gmv)})`)
      +(explains?`: ${acc} stopped ordering, everyone else grew ${rpc}%`:mid?`, after a dip in ${mid.label}`:"");
    const picsOf=cs=>andList([...new Set(cs.map(c=>c.pic).filter(Boolean))]);
    N.trNotes=[
      ns&&`<b>${acc} stopped ordering:</b> ${rp(T.stopped.reduce((s,c)=>s+c.tot,0))} over the period, ${rp(T.stopBy[0])} in ${F.label} (${pct(T.stopBy[0],F.gmv)}% of that month) and nothing in ${Z.label}. ${ns===1?"It was":"All were"} handled by ${esc(picsOf(T.stopped))}; last orders on ${andList(T.stopped.map(c=>fds(c.last)))}.`,
      mid&&`<b>${mid.label} was the low point</b> at ${rp(mid.gmv)}: ${mid.orders} orders from ${mid.customers} customers, vs ${F.orders} from ${F.customers} in ${F.label}.`,
      ns&&rpc!=null&&`<b>Everyone else ${T.rest[L1]>=T.rest[0]?"grew":"fell"} ${Math.abs(rpc)}%</b> (${rp(T.rest[0])} → ${rp(T.rest[L1])}); orders ${F.orders} → ${Z.orders}, average order ${rp(F.aov)} → ${rp(Z.aov)}.`,
      !ns&&`<b>Orders ${F.orders} → ${Z.orders}, average order ${rp(F.aov)} → ${rp(Z.aov)}</b>, customers ${F.customers} → ${Z.customers}.`,
      T.peakWeek&&`<b>Best week:</b> week of ${fds(T.peakWeek.d)} at ${rp(T.peakWeek.gmv)}.`
    ].filter(Boolean).slice(0,4);
    const pd=T.pic.filter(x=>x.d<0), pu=T.pic.filter(x=>x.d>0), CD=T.cat.length?T.cat:T.family, cd=CD.filter(x=>x.d<0), cu=CD.filter(x=>x.d>0);
    N.tr2Title=`${B.lost.n} of ${F.customers} ${F.label} customers didn't buy in ${Z.label}`+(pd[0]?`; ${pd[0].k} ${sg(pd[0].d)}${cd[0]?` and ${cd[0].k} ${sg(cd[0].d)}`:""} moved most`:cu[0]?`; ${cu[0].k} grew most (${sg(cu[0].d)})`:"");
    N.tr2Notes=[
      `<b>Customers:</b> ${B.lost.n} ${F.label} customers didn't buy in ${Z.label} (${rp(B.lost.gmv)}), ${B.both.n} bought in both (${rp(B.both.prev)} → ${rp(B.both.cur)}) and ${B.gained.n} ${Z.label} customers didn't buy in ${F.label} (${rp(B.gained.gmv)}).`,
      `<b>Retention:</b> ${Ret.n} of ${Ret.of} ${F.label} customers (${pct(Ret.n,Ret.of)}%) ordered again in ${T.laterLabel}; ${T.fresh.n} ${Z.label} customers are new to the whole period (${rp(T.fresh.gmv)}).`,
      (pd.length||pu.length)&&`<b>PICs:</b> ${[pd.slice(0,2).map(x=>`${esc(x.k)} ${sg(x.d)}`).join(", "),pu.slice(0,3).map(x=>`${esc(x.k)} ${sg(x.d)}`).join(", ")].filter(Boolean).join("; ")}.`,
      (cd.length||cu.length)&&`<b>Products:</b> ${[cd.slice(0,2).map(x=>`${esc(x.k)} ${sg(x.d)}`).join(", "),cu.slice(0,2).map(x=>`${esc(x.k)} ${sg(x.d)}`).join(", ")].filter(Boolean).join("; ")}.`
    ].filter(Boolean).slice(0,4);
    const bF=F.bands, bZ=Z.bands, big=b=>b[4].n, mid2=b=>b[2].n+b[3].n;
    N.tr3Title=big(bF)>big(bZ)?`Orders of Rp100M+ fell from ${big(bF)} to ${big(bZ)}; Rp20–100M orders went ${mid2(bF)} → ${mid2(bZ)}`:`Order sizes from ${F.label} to ${Z.label}: average ${rp(F.aov)} → ${rp(Z.aov)}`;
    N.tr3Notes=[
      `<b>Very large orders:</b> ${big(bF)} orders of Rp100M+ in ${F.label} (${rp(bF[4].gmv)}) vs ${big(bZ)} in ${Z.label} (${rp(bZ[4].gmv)}).`,
      (F.disc||Z.disc)&&`<b>Discounts</b> went ${rp(F.disc)} → ${rp(Z.disc)}${Z.disc<F.disc&&Z.gmv>=F.gmv*.8?", so the recovery was not bought with discounts":""}.`,
      Z.openGmv&&`<b>${rp(Z.openGmv)} of ${Z.label} sales is not completed yet</b> (${Z.openN} order${Z.openN===1?"":"s"})${Z.partGmv?`; ${rp(Z.partGmv)} is only partially paid`:""}.`
    ].filter(Boolean);
  }

  if(A.trend){ const T=A.trend, F=T.F, Z=T.Z, M=T.M, sg=v=>(v>=0?"+":"−")+rp(Math.abs(v));
    const picD=T.pic, low=T.low, nw=M.map(x=>x.newGmv), rep2=M.map(x=>x.gmv-x.newGmv);
    const lowPic=low!==F&&low!==Z?[...F.pic.keys()].map(k=>({k,d:(low.pic.get(k)||0)-(F.pic.get(k)||0)})).sort((a,b)=>a.d-b.d)[0]:null;
    N.tr4Title=F.hasCust?`Repeat customers ${rep2[M.length-1]>=rep2[0]?"held":"fell"} (${rp(rep2[0])} → ${rp(rep2[M.length-1])}); new customers went ${rp(nw[0])} → ${rp(nw[M.length-1])}`
      :`${picD[0]?`${picD[0].k} ${sg(picD[0].d)} is the biggest PIC swing`:"Sales by PIC and product, month by month"}`;
    N.tr4Notes=[
      lowPic&&lowPic.d<0&&`<b>${low.label} dip:</b> ${esc(lowPic.k)} ${sg(lowPic.d)} vs ${F.label}; ${low.orders} orders from ${low.customers} customers.`,
      F.hasCust&&`<b>New customers</b> brought ${M.map(x=>`${rp(x.newGmv)} in ${x.label}`).join(", ")}; repeat customers ${M.map(x=>rp(x.gmv-x.newGmv)).join(" → ")}.`,
      `<b>Customers per month:</b> ${M.map(x=>`${x.label} ${x.customers}`).join(", ")}; orders per customer ${M.map(x=>(x.orders/(x.customers||1)).toFixed(1)).join(" → ")}.`
    ].filter(Boolean);
    // volume vs price
    if(T.vol){ const V=T.vol, kgP=Math.round((Z.kg-F.kg)/F.kg*100), rP=Math.round((Z.rpkg-F.rpkg)/F.rpkg*100), t=v=>`${nf.format(Math.round(v/1000))}t`;
      const share=(x,f)=>x.kg?(x.famKg.get(f)||0)/x.kg:0, fams=[...new Set([...F.famKg.keys(),...Z.famKg.keys()])].map(f=>({f,d:share(Z,f)-share(F,f),a:share(F,f),b:share(Z,f),rk:(Z.famKgG.get(f)||0)/(Z.famKg.get(f)||1)})).sort((a,b)=>b.d-a.d);
      const gain=fams[0], loss=fams[fams.length-1], pd=T.prices.filter(x=>x.eff<0).slice(0,3);
      Object.assign(V,{kgP,rP,t,gain,loss,pd});
      N.tr6Title=kgP>0&&rP<0?`We sold ${kgP}% more fertilizer by weight (${t(F.kg)} → ${t(Z.kg)}), but each kg brought ${-rP}% less`:`Volume ${kgP>=0?"+":""}${kgP}% (${t(F.kg)} → ${t(Z.kg)}), sales per kg ${rP>=0?"+":""}${rP}%`;
      N.tr6Notes=[
        `<b>Volume added ${sg(V.volume)}; sales per kg took ${sg(V.rate)}</b> (Rp${nf.format(Math.round(F.rpkg))} → Rp${nf.format(Math.round(Z.rpkg))} per kg). Of that, ${sg(V.mix)} is a cheaper product mix and ${sg(V.price)} lower prices on the same products.`,
        gain&&gain.d>.03&&`<b>Mix:</b> ${esc(gain.f)} went from ${Math.round(gain.a*100)}% to ${Math.round(gain.b*100)}% of kg sold (about Rp${nf.format(Math.round(gain.rk))}/kg)${loss&&loss.d<-.03?`, ${esc(loss.f)} from ${Math.round(loss.a*100)}% to ${Math.round(loss.b*100)}% (about Rp${nf.format(Math.round((F.famKgG.get(loss.f)||0)/(F.famKg.get(loss.f)||1)))}/kg)`:""}.`,
        pd.length&&`<b>Price cuts:</b> ${pd.map(x=>`${esc(x.k)} Rp${nf.format(Math.round(x.from/1000))}k → Rp${nf.format(Math.round(x.to/1000))}k (${pcs(x.chg)}, ${sg(x.eff)})`).join("; ")}.`,
        V.cover<.9&&`<b>${Math.round((1-V.cover)*100)}% of ${Z.label} sales</b> is items without a weight (liquids, seeds, tests) and is shown as “Other items”.`
      ].filter(Boolean); }
    // month by month: concentration, timing, channel, new regions
    const th=x=>x.gmv?Math.round(x.thirds[2]/x.gmv*100):0, ap=T.app.slice(0,2), nr=T.newReg.slice(0,3);
    N.tr4Notes=[N.tr4Notes[0],
      `<b>Less reliance on a few buyers:</b> the top 5 customers were ${M.map(x=>`${Math.round(x.top5*100)}%`).join(" → ")} of sales (${M.map(x=>x.label).join(", ")}).`,
      `<b>Month-end heavy:</b> days 21–31 brought ${M.map(x=>`${th(x)}%`).join(" → ")} of each month's sales${F.thirds[0]>F.gmv*.3?`; ${F.label} also had a strong start (${rp(F.thirds[0])} in days 1–10)`:""}.`,
      (ap.length||nr.length)&&`<b>Channels and regions:</b> ${ap.map(x=>`${esc(appName(x.k))} ${sg(x.d)}`).join(", ")}${nr.length?`; new in ${Z.label}: ${nr.map(x=>`${esc(x.k)} ${rp(x.gmv)}`).join(", ")}`:""}.`
    ].filter(Boolean).slice(0,4);
    // who to win back first
    { const LA=T.lapsedAll, rep=LA.filter(c=>c.orders>=2), K=T.crm;
      T.lapsedSum={n:LA.length,gmv:LA.reduce((s,c)=>s+c.tot,0),rep:rep.length,repGmv:rep.reduce((s,c)=>s+c.tot,0)};
      N.tr5Title=K&&K.lapsedHit<=Math.max(1,K.lapsed*.1)?`${LA.length} customers stopped buying before ${Z.label} (${rp(T.lapsedSum.gmv)}); only ${K.lapsedHit} ${K.lapsedHit===1?"was":"were"} contacted in the CRM`
        :`${LA.length} customers stopped buying before ${Z.label} (${rp(T.lapsedSum.gmv)}); ${rep.length} of them were repeat buyers`;
      N.tr5Notes=[
        `<b>Start with the ${rep.length} repeat buyers</b> (2+ orders, ${rp(T.lapsedSum.repGmv)}): they already trust us. ${T.gapMed!=null?`Customers reorder every ${Math.round(T.gapMed)} days (median), so 30+ days of silence is a real gap.`:""}`,
        T.lapsedPic[0]&&`<b>By PIC:</b> ${T.lapsedPic.slice(0,3).map(x=>`${esc(x.p)} ${x.n} (${rp(x.gmv)})`).join(", ")}.`,
        `<b>Customers who bought in both ${F.label} and ${Z.label}:</b> ${T.bothUp} spent more, ${T.bothDown} spent less, so the problem is customers leaving, not customers shrinking.`,
        K&&`<b>CRM ${K.span}:</b> only ${K.past} of ${K.n} engagements went to past buyers.`
      ].filter(Boolean).slice(0,3); }
  }

  // Headline for the executive summary
  const dh=N.driver&&won?`${N.driver.hi.g} converts (${N.driver.hi.w} of ${N.driver.hi.n}); ${lc(N.driver.lo.g)} doesn't (${N.driver.lo.w} of ${N.driver.lo.n})`:null;
  const sF0=A.byFamily?.[0], sTail=sF0?` ${sF0.k} is ${pct(sF0.gmv,A.gmv||1)}% of sales${A.outstanding>=A.gmv*.1?`, and ${rp(A.outstanding)} is still unpaid`:""}.`:"";
  const wowTag=A.wow&&A.wow.pc!=null?` (${A.wow.flat?"flat":(A.wow.up?"+":"−")+A.wow.pc+"%"} vs the week before)`:"";
  N.headline=!A.has.sales&&won&&!nw?`${won} CRM engagement${won>1?"s":""} ended in an order`:A.has.sales?`${rp(A.gmv)} in sales last week${wowTag}.${dh?` ${dh}.`:sTail}`:dh||(n?`${pct(lost,n)}% of leads said no; ${warm} are still in play`:"Executive summary");
  // Findings (max 4)
  const F=[];
  if(N.driver){ const {hi,lo}=N.driver; F.push([`${N.driver.dim} separates winners from the rest`,`${hi.g}: ${hi.w} of ${hi.n} ${A.posLabel}. ${lo.g}: ${lo.w} of ${lo.n}.`]); }
  if(tTop&&lost>=8) F.push([tTop.t==="Locked in elsewhere"?"Rejections are about loyalty, not product":`Top rejection theme: ${lc(tTop.t)}`,
    `${tTop.lost} of ${lost} “not interested” leads${tTop.t==="Locked in elsewhere"?" already buy from a shop, KUD or agent":` cite ${lc(tTop.t)}`}${sig("credit").lost?`; ${sig("credit").lost} buy on credit`:""}${sig("season").lost?`; ${sig("season").lost} already fertilized this season`:""}.`]);
  if(A.intentWarm.length>=2) F.push(["Warm leads are asking how to buy",`${A.intentWarm.length} of ${warm} leads in play asked about the warehouse, delivery or prices${A.unreachable?`; ${A.unreachable} could not be reached by phone`:""}.`]);
  if(A.has.sales&&A.outstanding>=A.gmv*.1) F.push([`${rp(A.outstanding)} of last week's sales is still unpaid`,`${A.partial.length} partially paid order${A.partial.length>1?"s":""} worth ${rp(A.partial.reduce((s,o)=>s+o.gmv,0))}; ${A.openOrders.length} of ${A.orders.length} orders are still open.`]);
  if(false) F.push(["The CRM misses most of the sales story",`${A.noCrm.length} of ${A.orders.length} orders (${rp(A.noCrm.reduce((s,o)=>s+o.gmv,0))}) have no CRM engagement${A.notLogging.length?`; ${A.notLogging.length} seller${A.notLogging.length>1?"s":""} logged none at all`:A.crmMap.potential?", and CRM wins carry no sales":""}.`]);
  if(A.stockRows.length>=2) F.push(["Stock-outs cost real orders",`${A.stockRows.length} leads stalled because the product wasn't available or delivery was too slow.`]);
  if(!A.has.sales&&!won&&nw){ const ca=A.notWon.filter(r=>r.theme==="Still inquiring").length; if(ca/nw>=.5) F.push(["We don't know why leads say no",`${pct(ca,nw)}% of reasons are a catch-all, so the team can't fix the pitch.`]); }
  if(won&&A.has.sales&&false) F.push([`${A.wonLinked.length} of ${won} CRM wins confirmed in sales`,`They became ${A.linkedOrders.length} order${A.linkedOrders.length===1?"":"s"} worth ${rp(A.linkedGmv)}${A.matchCounts.find(m=>m[0]==="value and date")?"; one is matched only by value and date":""}.`]);
  if(A.has.sales&&A.byFamily[0]) F.push([`${A.byFamily[0].k} is ${pct(A.byFamily[0].gmv,A.gmv)}% of sales`,`${rp(A.gmv)} from ${A.orders.length} orders${A.topOrderShare>=.5?`; one order alone is ${pct(A.orders[0].gmv,A.gmv)}% of sales`:""}.`]);
  if(A.missingRefs.length) F.splice(1,0,[`${A.missingRefs.length} CRM closing${A.missingRefs.length>1?"s":""}${A.missingVal?` (${rp(A.missingVal)})`:""} missing from sales`,`Their order numbers (${A.missingRefs.slice(0,3).map(x=>x.ref).join(", ")}${A.missingRefs.length>3?", …":""}) are not in the sales export.`]);
  if(A.wonFromNotes.length) F.push(["Closed deals are not marked as orders",`${A.wonFromNotes.length} win${A.wonFromNotes.length>1?"s are":" is"} still “${A.wonFromNotes[0].statusLogged||"blank"}” in the CRM although the notes say closing.`]);
  if(A.wow){ const W=A.wow; F.unshift([W.flat?"Sales flat vs the week before":`Sales ${W.up?"up":"down"} ${W.pc!=null?W.pc+"%":""} vs the week before`,`${rp(W.p.gmv)} → ${rp(W.c.gmv)}, mostly from ${W.drv}${W.lead?`; ${W.lead.k} moved most`:""}.`]); }
  if(false) F.splice(1,0,["Most CRM “wins” are logged after the sale",`${N.kindNote.replace(/^./,c=>c.toUpperCase())} So the CRM can't yet show what turns a lead into an order.`]);
  if(PL&&PL.total>=Math.max(1e7,(A.gmv||0)*.1)) F.splice(1,0,[`${rp(PL.total)} of named demand didn't convert`,`${PL.valued.length} leads said what they needed but didn't order${PL.fix?`; ${rp(PL.fix)} of it was blocked on our side (stock-outs, payment terms)`:""}. ${PL.unval} more leads have no quantity logged.`]);
  if(ND&&(ND.nPot||ND.nNeed)) F.splice(1,0,[[ND.nPot&&`${rp(ND.pot)} of potential sales`,ND.kg&&`~${tons(ND.kg)} of need`].filter(Boolean).join(" and ")+" didn't convert",`${ND.nPot+ND.nNeed} of ${ND.leads.length} leads logged a value or a quantity${ND.barriers.filter(([b])=>!/still inquiring/i.test(b))[0]?`; the most common blocker is ${lc(ND.barriers.filter(([b])=>!/still inquiring/i.test(b))[0][0])}`:""}.`]);
  if(VW.length>=20) F.splice(2,0,[`${VW.length} “rejections” are TikTok live viewers`,`Logged as leads with an account name and no phone number; ${A.notWon.length} real leads remain.`]);
  if(A.dupOrders&&A.dupOrders.length) F.splice(1,0,[`Possible duplicate order${A.dupOrders.length>1?"s":""}`,A.dupOrders.map(x=>`${x.map(o=>o.no).join(" and ")} (same customer, day and products, ${rp(x[0].gmv)} each)`).join("; ")+"."]);
  if(A.service.length>=3) F.splice(A.service.length>=3&&PL&&PL.total>=Math.max(1e7,(A.gmv||0)*.1)?2:1,0,[`${A.service.length} customers chased late orders`,`They were logged as leads but asked where their order is${A.svcRefs.length?`: ${A.svcRefs.length} orders named${A.svcSla?`, ${A.svcSla} engagements mention the SLA or a queue`:""}`:""}. Late deliveries put the next order at risk.`]);
  if(A.templated.length){ const t=A.templated[0], f=[`${N.tplN} leads are logged from a template`,`${N.tplWho}: one status, one reason${t.loc.s>=.9?`, one location (${t.loc.v})`:""} and no notes${t.perDay?`; ${t.p.split(" ")[0]} logs exactly ${t.perDay} a day`:""}. The ${N.tplSrc} results can't be judged.`];
    if(N.tplDominant){ const i=F.findIndex(x=>/rejection theme|still inquiring|loyalty/i.test(x[0])); if(i>=0) F.splice(i,1); F.splice(1,0,f); } else F.push(f); }
  if(A.trend){ const T=A.trend; F.splice(A.wow?1:0,0,[T.flat?`Sales flat from ${T.F.label} to ${T.Z.label}`:`Sales ${T.up?"up":"down"} ${T.pc}% from ${T.F.label} to ${T.Z.label}`,
    `${rp(T.F.gmv)} → ${rp(T.Z.gmv)}${T.explains?`; ${T.acc} that stopped ordering explain the drop, all other customers grew ${Math.round(T.restPct*100)}%`:`; orders ${T.F.orders} → ${T.Z.orders}`}.`]); }
  { const i=F.findIndex(f=>/didn't convert$/.test(f[0])); if(i>1) F.splice(1,0,F.splice(i,1)[0]); }
  N.findings=F.slice(0,4);

  // Bottom line
  const lever=N.driver&&["source","channel"].includes(N.driver.k)&&won?`Put the team where wins happen: ${lc(N.driver.hi.g)}, not ${lc(N.driver.lo.g)}.`:null;
  N.bottom={p:lever||(warm?"Close the leads still in play before adding new ones.":nw?"Fix how we reach and qualify leads.":null),
    s:[A.intentWarm.length>=2&&`Call back the ${A.intentWarm.length} warm leads asking how to buy this week.`,A.stockRows.length>=2&&"Restock the products leads asked for.",
       tTop&&tTop.t==="Locked in elsewhere"&&"Stop cold-calling farmers who are tied to a KUD or shop."].filter(Boolean).join(" ")||"Better reason and value fields will sharpen next week's analysis."};

  // Actions (max 4, in priority order)
  const act=[]; const warmPic=countBy(A.warm,r=>r.pic)[0]?.[0];
  if(N.driver&&won&&["source","channel"].includes(N.driver.k)){ const {hi,lo}=N.driver;
    act.push({t:`Move effort from ${lc(lo.g)} to ${lc(hi.g)}`,d:`${hi.g} turned ${hi.w} of ${hi.n} engagements into orders; ${lc(lo.g)} turned ${lo.w} of ${lo.n}. Shift part of next week's ${lc(lo.g)} list to ${lc(hi.g)} and compare results.`,o:"Team lead",w:"Next week"}); }
  if(A.intentWarm.length>=2) act.push({t:`Close ${A.intentWarm.length} warm leads within 48 hours`,d:`They asked about the warehouse, delivery or prices.${A.unreachable?` ${A.unreachable} could not be reached by phone, so send the price list and warehouse location on WhatsApp, then follow up.`:""}`,o:warmPic||"Lead PIC",w:"This week"});
  if(tTop&&tTop.t==="Locked in elsewhere"&&tTop.lost>=5) act.push({t:"Stop competing head-on with KUDs and shops",d:`${tTop.lost} rejections are tied to an existing shop, KUD or agent${sig("credit").lost?`, ${sig("credit").lost} of them buying on credit`:""}. Test a KUD partnership or payment terms, and drop these numbers from this season's call lists.`,o:"Sales lead",w:"Next 2 weeks"});
  if(A.stockRows.length>=2){ const pr=productsIn(A.stockRows).slice(0,3); act.push({t:"Restock what leads asked for",d:`${A.stockRows.length} leads stalled on availability or a 7–14 day delivery${pr.length?`: ${andList(pr)}`:""}. Confirm stock before promising, and offer warehouse pickup.`,o:"Supply & ops",w:"This week"}); }
  if(A.has.sales&&A.outstanding>=A.gmv*.05) act.push({t:`Collect ${rp(A.outstanding)} still unpaid`,d:`${A.partial.length} order${A.partial.length>1?"s are":" is"} only partially paid. Confirm payment dates before the next delivery to these customers.`,o:"Finance + order PIC",w:"This week"});
  if(false) act.push({t:"Log every order in the CRM",d:`${A.noCrm.length} of ${A.orders.length} orders have no engagement record${A.notLogging.length?`, including every order from ${andList(A.notLogging.map(g=>g.p))}`:""}. Log engagements on the same day and add the order number, so wins carry their sales.`,o:"Sales ops",w:"Next form update"});
  if(warm&&!A.intentWarm.length) act.push({t:`Book dated follow-ups for ${warm} leads in play`,d:"Agree a concrete next step with each lead and log a follow-up date.",o:warmPic||"Lead PIC",w:"This week"});
  if(nw&&A.notWon.filter(r=>r.theme==="Still inquiring").length/nw>=.3) act.push({t:"Replace the catch-all reason",d:"Make the reason a required dropdown: price, no need yet (with a revisit month), has a supplier, tied to KUD, out of stock, unreachable. Drop “still inquiring”.",o:"Sales ops",w:"Next form update"});
  const tests=A.byFamily?.find(f=>/test/i.test(f.k));
  if(tests) act.push({t:`Turn ${tests.cust} test customer${tests.cust>1?"s":""} into fertilizer orders`,d:`Leaf and soil tests (${rp(tests.gmv)}) end in a fertilizer recommendation. Book a follow-up when results are ready and quote the recommended products.`,o:countBy(A.orders.filter(o=>o.lines.some(l=>l.family===tests.k)),o=>o.pic)[0]?.[0]||"Test PIC",w:"When results are in"});
  if(A.has.sales&&A.topOrderShare>=.5&&A.orders.length>1) act.push({t:"Widen the base beyond one large order",d:`One order is ${pct(A.orders[0].gmv,A.gmv)}% of sales. Line up repeat orders from the other ${A.orders.length-1} customers so next week doesn't depend on a single deal.`,o:"Team lead",w:"Next 2 weeks"});
  if(A.missingRefs.length) act.splice(1,0,{t:`Reconcile ${A.missingRefs.length} closing${A.missingRefs.length>1?"s":""} missing from sales`,d:`${A.missingRefs.map(x=>x.ref).join(", ")}${A.missingVal?` (${rp(A.missingVal)})`:""} are logged as closed in the CRM but not in the sales export. Confirm the invoice, team and order number for each.`,o:"Sales ops + PIC",w:"This week"});
  if(A.wonFromNotes.length) act.push({t:"Mark closed deals as orders in the CRM",d:`${A.wonFromNotes.length} closed deal${A.wonFromNotes.length>1?"s are":" is"} still logged as “${A.wonFromNotes[0].statusLogged||"blank"}”. Update the status and add the order number, so wins are counted automatically.`,o:"Sales ops",w:"This week"});
  if(PL){ const st=PL.byGroup.find(x=>x.g==="Out of stock or slow delivery"), ri=act.findIndex(a=>/^Restock/.test(a.t));
    if(st&&ri>=0){ act[ri].t=`Restock what leads asked for (${rp(st.v)} at stake)`; const it=act.splice(ri,1)[0]; act.splice(1,0,it); }
    else if(st) act.splice(1,0,{t:`Restock what leads asked for (${rp(st.v)} at stake)`,d:`${st.n} lead${st.n>1?"s":""} couldn't buy${PL.stockProducts.length?` ${andList(PL.stockProducts.slice(0,3))}`:""}. Confirm stock and an arrival date, offer the nearest substitute, and call them back when it lands.`,o:"Supply & ops",w:"This week"});
    const cv=PL.credit.reduce((s,x)=>s+x.v,0);
    if(PL.credit.length) act.splice(2,0,{t:`Decide on payment terms for ${PL.credit.length} lead${PL.credit.length>1?"s":""}${cv?` (${rp(cv)})`:""}`,d:`${PL.credit.length>1?"They":"The lead"} asked to pay in instalments (tempo). Agree a small pilot with finance (e.g. 2–3 payments for known farmers or a Duta guarantee) or say no clearly so the PIC can close or drop them.`,o:"Sales lead + finance",w:"Next 2 weeks"}); }
  if(A.service.length>=3){ const sp=countBy(A.service,r=>r.pic)[0]?.[0]; act.splice(1,0,{t:`Clear the late-order backlog${A.svcRefs.length?` (${A.svcRefs.length} orders)`:""}`,d:`Customers asked about ${A.svcRefs.length?A.svcRefs.slice(0,4).join(", ")+(A.svcRefs.length>4?", …":""):"their orders"}. Get a delivery date from ops for each, tell the customer before they ask again, and log these as order follow-ups, not leads.`,o:`Ops${sp?` + ${sp}`:""}`,w:"This week"}); }
  if(A.overdue.length){ const ov=A.overdue, pv=ov.reduce((s,r)=>s+(r.potential||0),0); act.splice(2,0,{t:`Close ${ov.length} prospect${ov.length>1?"s":""} past ${ov.length>1?"their":"its"} closing date${pv?` (${rp(pv)})`:""}`,d:`${ov.map(r=>`${r.product||r.purpose||"prospect"}${r.potential?` ${rp(r.potential)}`:""}, due ${fds(r.closing)}`).slice(0,3).join("; ")}. Call this week to close or set a new date.`,o:andList([...new Set(ov.map(r=>r.pic).filter(Boolean))])||"PIC",w:"This week"}); }
  if(A.templated.length){ const t=A.templated[0]; const ai=act.findIndex(a=>/catch-all/.test(a.t)); if(ai>=0) act.splice(ai,1);
    act.splice(N.tplDominant?1:act.length,0,{t:`Log what ${N.tplSrc} leads actually said`,d:`${N.tplN} engagements by ${N.tplWho} share one status, one reason${t.loc.s>=.9?" and one location":""} with no notes. Record the real reason, the lead's location and one line of the conversation, or the ${N.tplSrc} spend can't be judged.`,o:N.tplWho,w:"This week"}); }
  if(A.wow){ const W=A.wow;
    if(!W.up&&!W.flat&&W.retained.prev-W.retained.cur>W.lost.gmv&&W.retained.down) act.unshift({t:`Find out why ${W.retained.down} regular customer${W.retained.down>1?"s":""} bought less`,d:`Customers who ordered in both weeks spent ${rp(W.retained.prev)} → ${rp(W.retained.cur)}${W.family.find(x=>x.d<0)?`; ${W.family.find(x=>x.d<0).k} fell most`:""}. Check stock, price and delivery with each, and agree the next order size.`,o:"Sales PIC",w:"This week"});
    else if(!W.up&&!W.flat&&W.lost.n>=1) act.unshift({t:`Win back ${W.lost.n} customer${W.lost.n>1?"s":""} who bought the week before`,d:`They spent ${rp(W.lost.gmv)} the week before and nothing last week${W.family.find(x=>x.d<0)?`; ${W.family.find(x=>x.d<0).k} fell most`:""}. Ask what stopped them (stock, price, delivery or timing) and book the next order.`,o:"Sales PIC",w:"This week"});
    else if(W.up&&!W.flat) act.splice(1,0,{t:`Repeat what lifted sales ${W.pc!=null?W.pc+"%":""}`,d:`The increase came from ${W.drv}${W.lead?`, led by ${W.lead.k}`:""}. ${W.gained.n?`Book the next order with the ${W.gained.n} customer${W.gained.n>1?"s":""} who didn't buy the week before, within two weeks.`:"Keep the same call list and offer next week."}`,o:"Team lead",w:"Next week"}); }
  if(A.trend){ const T=A.trend, Z=T.Z, ns=T.stopped.length;
    if(ns&&!T.up) act.splice(1,0,{t:`Win back ${T.acc} that stopped ordering`,d:`${andList(T.stopped.map(c=>c.label))} bought ${rp(T.stopped.reduce((s,c)=>s+c.tot,0))} in ${T.preLabel} and nothing in ${Z.label}. Ask what changed (price, supplier, season) and agree the next order; don't let a few accounts carry the month.`,o:andList([...new Set(T.stopped.map(c=>c.pic).filter(Boolean))])||"Account PIC",w:"This week"});
    if(Z.openGmv>=Z.gmv*.1) act.push({t:`Close out ${rp(Z.openGmv)} of ${Z.label} orders`,d:`${Z.openN} ${Z.label} order${Z.openN===1?" is":"s are"} not completed${Z.partGmv?` and ${rp(Z.partGmv)} is only partially paid`:""}. Confirm delivery and payment dates so the month's sales are realised.`,o:"Order PIC + finance",w:"This week"}); }
  if(N.tplDominant){ const i=act.findIndex(x=>x.t.startsWith("Log what")); if(i>0) act.unshift(act.splice(i,1)[0]); }
  // the actions that recover named demand go right after the first one, biggest rupiah first
  if(PL&&PL.fix>=Math.max(1e7,(A.gmv||0)*.1)){ const val=x=>{ const m=x.t.match(/Rp([\d.]+)([MB])/); return m?parseFloat(m[1])*(m[2]==="B"?1e3:1):0; };
    const rec=act.filter(x=>/at stake|payment terms/.test(x.t)).sort((a,b)=>val(b)-val(a)); rec.forEach(x=>act.splice(act.indexOf(x),1)); act.splice(1,0,...rec);
    N.bottom={p:`Fix what's on our side: ${rp(PL.fix)} of named demand stalled on stock and payment terms.`,s:N.bottom.s}; }
  if(ND&&ND.rows.length) act.splice(1,0,{t:`Follow up ${ND.rows.length} lead${ND.rows.length>1?"s":""} with a stated need`,d:`${[ND.nPot&&rp(ND.pot)+" potential sales logged",ND.kg&&"~"+tons(ND.kg)+" of need stated"].filter(Boolean).join(", ")}. Call each this week with a landed price and delivery date (IDs on the potential slide).`,o:andList([...new Set(ND.rows.map(r=>r.pic).filter(Boolean))].map(p=>p.split(" ")[0]))||"Lead PIC",w:"This week"});
  if(ND){ const pt=ND.barriers.find(([b])=>/payment terms/i.test(b)); if(pt&&pt[1]>=2) act.splice(2,0,{t:`Decide on COD / tempo for ${pt[1]} leads`,d:"They asked to pay on delivery or in instalments. Agree a rule with finance and reply, so the PIC can close or drop them.",o:"Sales lead + Finance",w:"Next 2 weeks"}); }
  if(VW.length>=20) act.push({t:"Log leads, not live viewers",d:`${VW.length} TikTok live viewers were logged as leads with no phone number. Count viewers separately; log a lead only with a phone number and a stated need.`,o:andList([...new Set(VW.map(r=>r.pic).filter(Boolean))].map(p=>p.split(" ")[0])),w:"This week"});
  if(A.dupOrders&&A.dupOrders.length) act.splice(1,0,{t:`Check possible duplicate order${A.dupOrders.length>1?"s":""}`,d:`${A.dupOrders.map(x=>x.map(o=>o.no).join(" and ")).join("; ")}: same customer, day, products and amount. Cancel one if it was entered twice.`,o:A.dupOrders[0][0].pic||"Order PIC",w:"This week"});
  if(stX.length) act.push({t:`Enter the sale for ${stX.map(x=>x.r.id).join(", ")}`,d:"The team put it on the CRM as closed, but the sales export doesn't reflect it yet. Enter the order or correct the CRM.",o:andList([...new Set(stX.map(x=>x.r.pic))]),w:"This week"});
  N.actions=act.slice(0,6);
  if(N.tplDominant) N.bottom={p:`Make the ${N.tplSrc} logs usable before judging or funding them.`,s:`${N.tplN} of ${n} engagements carry one templated status and reason.${A.won.length?` The ${A.won.length} win${A.won.length>1?"s":""} came from ${andList([...new Set(A.won.map(r=>lc(r.channel||"other")))])}.`:""}`};
  if(!N.bottom.p) N.bottom.p=N.actions[0]?`${N.actions[0].t}.`:"Keep logging every engagement so wins and losses can be compared.";

  // Data gaps
  const g=[]; const fill=k=>A.crm.filter(r=>r[k]!==null&&r[k]!==undefined).length/(n||1);
  if(A.nostatus.length) g.push(`${A.nostatus.length} engagement${A.nostatus.length>1?"s":""} without a status`);
  const chMiss=A.crm.filter(r=>!r.channel).length; if(chMiss) g.push(`${chMiss} without an engagement type`);
  const low=["potential","needKg","followDate","location","custType"].filter(k=>A.crmMap[k]&&fill(k)<.3).map(k=>({potential:"potential sales",needKg:"fertilizer needs",followDate:"follow-up date",location:"location",custType:"customer type"}[k]));
  if(low.length) g.push(`${andList(low)} mostly empty`);
  if(A.wonFromNotes.length) g.push(`${A.wonFromNotes.length} closed deal${A.wonFromNotes.length>1?"s":""} still marked “${A.wonFromNotes[0].statusLogged||"blank"}”`);
  if(A.dupRows) g.unshift(`${A.dupRows} engagement${A.dupRows>1?"s":""} entered twice`);
  if(A.service.length) g.unshift(`${A.service.length} order-status question${A.service.length>1?"s":""} logged as leads`);
  if(false) g.unshift(`${won-A.wonLead.length} checkout sale${won-A.wonLead.length>1?"s":""} logged as wins`);
  N.gaps=n?g:[];
  return N;
}

/* ================= HTML slides ================= */
function hbars(items,{fmt=v=>nf.format(v),right,max,color="#4A653B",scale}={}){
  if(!items.length) return `<div class="empty">Not in this data</div>`;
  const top=scale||Math.max(...items.map(i=>i.v))||1;
  return `<div class="hbars">${items.slice(0,max||items.length).map(i=>`<div class="hb"><div class="top"><span class="k" title="${esc(i.tip||i.k)}">${esc(i.k)}</span><span class="n">${fmt(i.v)}${right?`<em>${esc(right(i))}</em>`:""}</span></div>
    <div class="track">${(i.segs||[[i.v,color,i.tip||i.k]]).filter(s=>s[0]).map(s=>`<div class="seg" style="flex:0 0 ${s[0]/top*100}%;background:${s[1]}" data-tip="${esc(s[2])}"></div>`).join("")}</div></div>`).join("")}</div>`;
}
const legendOf=pairs=>`<div class="legend">${pairs.map(([k,c])=>`<span><i style="background:${c}"></i>${esc(k)}</span>`).join("")}</div>`;
const kpiHtml=k=>`<div class="kpi${k.hot?" hot":""}"><div class="v">${esc(k.v)}<small>${esc(k.u)}</small></div><div class="l">${esc(k.l)}</div></div>`;
function contentSlide(n,kicker,title,body){
  return `<div class="slide content"><img class="frame26" src="${IMG.frame}" alt="">
  <h2>${esc(title)}</h2><div class="kicker">${esc(kicker)}</div>${FOOT_BASIS?`<div class="basis">${esc(FOOT_BASIS)}</div>`:""}<div class="body">${body}</div>
  <div class="pgno">${n}</div></div>`;
}
const appName=k=>({WEB:"Web",PETANI:"Petani app","SAWITPRO-RETAIL":"SawitPRO retail","SAWITPRO-BISNIS":"SawitPRO bisnis"}[String(k).toUpperCase()]||k);
const roleName=k=>String(k).toLowerCase().replace(/_/g," ").replace(/^./,c=>c.toUpperCase());
const OUT_COLOR={"Ordered":"#274E13","Considering / prospect":"#D9A21B","Not interested":"#8E9C84"};

// Slides for one team, described once as panel specs (see viz.js) and drawn by both the page and the PPTX.
// `pre` prefixes each kicker ("Smallholder · ") when the deck covers several teams.
// Short SKU label for tables: no pack size, no "MOP/" prefix ("RP Mahkota 50kg - Egypt" -> "RP Mahkota Egypt").
const skuShort=n=>String(n).replace(/\s*\d+(?:[.,]\d+)?\s*kg\b/gi,"").replace(/^MOP\//i,"").replace(/\s+-\s+/g," ").replace(/\s+/g," ").trim();
const mt1=v=>(Math.round(v*10)/10).toLocaleString("en-US",{minimumFractionDigits:1,maximumFractionDigits:1});
const mt0=v=>Math.round(v).toLocaleString("en-US");
// DO pipeline: where the FFB supplier leads stand, who and where they are, and the lead list with what is missing.
const DO_C={HOT:"#B85A28",WARM:"#D9A21B",COLD:"#5B7F95"};
const cap=t=>String(t).replace(/^./,c=>c.toUpperCase()), tN=v=>v==null?"–":nf.format(Math.round(v)), plS=(n,w)=>`${nf.format(n)} ${w}${n===1?"":"s"}`;
function doSpecs(Q,pre){
  const S=[], R=Q.rows, items=(c,col)=>c.map(([k,v])=>({k,v,color:col?col(k):CAT[0]}));
  const sc=k=>DO_C[k]||"#9AA592", ffbBy=(f)=>[...sumBy(R,f,r=>r.ffb||0)];
  const old=[...R].filter(r=>r.age!=null).sort((a,b)=>b.age-a.age)[0];
  S.push({kicker:pre+"DO pipeline · where the leads stand",
    title:`${plS(Q.n,"DO lead")}: ${Q.status.map(([k,v])=>`${v} ${k}`).join(", ")}; ${Q.progress.map(([k,v])=>`${v} at ${k.toLowerCase()}`).join(", ")}`,
    rows:[{cards:[
      {w:1,title:"Leads by status",sub:"Potential FFB (t) at the right",chart:{type:"hbar",items:Q.status.map(([k,v])=>({k,v,color:sc(k),r:`${tN(R.filter(r=>r.status===k).reduce((s,r)=>s+(r.ffb||0),0))} t`}))}},
      {w:1,title:"Leads by progress stage",sub:"Area (ha) at the right",chart:{type:"hbar",items:Q.progress.map(([k,v])=>({k,v,color:CAT[0],r:`${tN(R.filter(r=>r.progress===k).reduce((s,r)=>s+(r.area||0),0))} ha`}))}}]}],
    notes:[`<b>Size:</b> ${tN(Q.area)} ha and ${tN(Q.ffb)} t of potential FFB across ${plS(Q.n,"lead")}${Q.n>1?`; the largest is ${[...R].sort((a,b)=>(b.ffb||0)-(a.ffb||0))[0].id} with ${tN([...R].sort((a,b)=>(b.ffb||0)-(a.ffb||0))[0].ffb)} t`:""}.`,
      old&&`<b>Age:</b> the oldest open lead (${old.id}) was created ${fds(old.created)}, ${old.age} days ago, and is still ${old.status} at ${old.progress.toLowerCase()}.`].filter(Boolean)});
  const card=(title,c,sub)=>({w:1,title,sub,chart:{type:"hbar",items:c.slice(0,5).map(([k,v])=>({k,v,color:CAT[0]})),rowH:40}});
  S.push({kicker:pre+"DO pipeline · who and where",title:`${Q.pic.map(([k,v])=>`${k} ${v}`).slice(0,3).join(", ")}${Q.regency.length?`; ${Q.regency.slice(0,2).map(([k,v])=>`${k} ${v}`).join(", ")}`:""}${Q.mill.length?`; nearest mill ${Q.mill[0][0]}`:""}`,
    rows:[{cards:[card("By PIC",Q.pic,"Leads per PIC"),card("By regency",Q.regency,Q.prov.map(([k])=>k).slice(0,2).join(", ")),card("By nearest mill",Q.mill,"Mill closest to the DO")]},
      {cards:[card("By lead source",Q.source,"How the lead was found"),card("By customer type",Q.custType,"Type of DO"),
        {w:1,title:"Potential FFB by PIC",sub:"Tonnes",chart:{type:"hbar",items:ffbBy(r=>r.pic).slice(0,5).map(([k,v])=>({k,v,color:CAT[2]})),fmt:v=>`${tN(v)} t`,rowH:40}}]}]});
  const ord={HOT:0,WARM:1,COLD:2}, L=[...R].sort((a,b)=>(ord[a.status]??3)-(ord[b.status]??3)||(b.ffb||0)-(a.ffb||0)).slice(0,12);
  S.push({kicker:pre+"DO pipeline · lead list",title:`${R.filter(r=>r.missing.length).length} of ${plS(Q.n,"lead")} ${R.filter(r=>r.missing.length).length===1?"misses":"miss"} key information: ${[...new Map(R.flatMap(r=>r.missing).map(x=>[x,1])).keys()].slice(0,3).join(", ")||"none"}`,
    rows:[{cards:[{foot:`Hottest first, then by potential FFB. No owner names or phone numbers are shown. Age = days since the lead was created, to ${fds(Q.today)}.`,
      table:{colW:[9,12,10,13,11,7,7,7,8,8,6,18],head:["Lead","PIC","Regency","Customer type","Progress","Status","Area (ha)","FFB (t)","Nearest mill","Created","Age","Missing"],align:["l","l","l","l","l","l","r","r","l","l","r","l"],
        rows:L.map(r=>[{v:r.id,bold:true},r.pic||"–",r.regency||"–",r.custType||"–",r.progress,{v:r.status,fill:sc(r.status),color:"#FFFFFF"},tN(r.area),tN(r.ffb),r.mill||"–",r.created?fds(r.created):"–",r.age??"–",r.missing.join(", ")||"–"])}}]}]});
  return S;
}
function doNarrative(T){
  const Q=T[0].A.dop, R=Q.rows, X={multi:false,dop:true,gaps:[],dates:Q.dates}, hot=R.filter(r=>r.status==="HOT").length, cold=R.filter(r=>r.status==="COLD").length;
  const miss=countBy(R.flatMap(r=>r.missing.map(m=>({m}))),x=>x.m), early=R.filter(r=>/first|outreach|contact/i.test(r.progress)).length, old=[...R].filter(r=>r.age!=null).sort((a,b)=>b.age-a.age)[0];
  const partial=Q.maxId&&Q.maxId>Q.n*1.5;
  X.eyebrow="DO Pipeline"; X.title=`Smallholder DO Leads, ${Q.dates.length?`${fds(Q.dates[0])}${Q.dates.length>1&&+Q.dates[0]!==+Q.dates[Q.dates.length-1]?` – ${fds(Q.dates[Q.dates.length-1])}`:""}`:"status"}`;
  X.period=`Status to ${fds(Q.today)} ${Q.today.getFullYear()}`; X.meta=plS(Q.n,"DO lead");
  X.headline=`${plS(Q.n,"DO lead")} with ${tN(Q.area)} ha and ${tN(Q.ffb)} t of potential FFB; ${cold===Q.n?`${Q.n===1?"it is":"all are"} still COLD`:`${hot} HOT, ${cold} COLD`}${early?` and ${early===Q.n?(Q.n===1?"at":"all at"):`${early} at`} first outreach`:""}`;
  X.kpis=[{v:nf.format(Q.n),u:"",l:`DO lead${Q.n===1?"":"s"} in this export${partial?` (IDs run to ${Q.maxId})`:""}`,hot:true},
    {v:tN(Q.ffb),u:" t",l:"potential FFB across the leads"},{v:tN(Q.area),u:" ha",l:"area across the leads"},
    {v:String(hot),u:`/${Q.n}`,l:`HOT leads; ${cold} COLD${old?`, oldest ${old.age} days`:""}`}];
  X.findings=[
    partial&&[`This export looks partial`,`It has ${plS(Q.n,"lead")} but the lead IDs run to ${Q.maxId}, so about ${Q.maxId-Q.n} leads are missing. Re-export the full DO pipeline before reading trends from it.`],
    [`No lead has moved past first contact`.replace("No lead has",early===Q.n?"No lead has":`${Q.n-early} of ${Q.n} leads have`).replace("moved past first contact",early===Q.n?"moved past first contact":"moved past first contact"),`${Q.progress.map(([k,v])=>`${v} at ${k}`).join(", ")}; status ${Q.status.map(([k,v])=>`${k} ${v}`).join(", ")}${old?`. ${old.id} is ${old.age} days old`:""}.`],
    miss.length&&[`Key fields are empty`,`${cap(miss.slice(0,4).map(([k,v])=>`${k} (${v} of ${Q.n})`).join(", "))}. Without the distance to the mill and the current buyer the offer can't be priced.`],
    [`Where the volume is`,`${Q.regency.slice(0,2).map(([k,v])=>`${k} ${v}`).join(", ")||"No regency"}${Q.mill.length?`, nearest mill ${Q.mill.slice(0,2).map(([k])=>k).join(", ")}`:""}; ${Q.custType.slice(0,2).map(([k,v])=>`${k} ${v}`).join(", ")}, found through ${Q.source.slice(0,2).map(([k])=>k.toLowerCase()).join(" and ")}.`]].filter(Boolean).slice(0,4);
  X.bottom={p:partial?`Get the full DO pipeline export, then move the COLD leads past first outreach with the missing facts filled in.`:`Move the COLD leads past first outreach, and fill in the mill distance and current buyer so each offer can be priced.`,
    s:`Status as exported from the CRM; potential FFB and area are as entered by the PIC. Owner names and phone numbers are not shown.`};
  const byPic=countBy(R.filter(r=>r.status!=="HOT"),r=>r.pic);
  X.actions=[
    partial&&{t:`Re-export the full DO pipeline`,d:`This file has ${plS(Q.n,"lead")} but IDs run to ${Q.maxId}. Export every DO lead (all PICs, all statuses) so the deck shows the whole pipeline.`,o:"",w:""},
    old&&{t:`Second visit for ${old.id}`,d:`${old.pic||"The PIC"}: ${old.age} days at ${old.progress.toLowerCase()}, ${tN(old.area)} ha and ${tN(old.ffb)} t potential FFB${old.mill?` near ${old.mill}`:""}. Agree the next step and a closing date.`,o:"",w:""},
    miss.length&&{t:`Fill in ${miss.slice(0,2).map(([k])=>k).join(" and ")}`,d:`${cap(miss.map(([k,v])=>`${k} empty on ${v} of ${Q.n}`).join("; "))}. Make them required before a lead moves past first outreach.`,o:"",w:""},
    byPic.length&&{t:`Weekly DO pipeline review by PIC`,d:`Leads not yet HOT: ${byPic.map(([k,v])=>`${k} ${v}`).join(", ")}. Review progress, status and closing dates each week in this deck.`,o:"",w:""}].filter(Boolean);
  return X;
}
// Farmer acquisition: Duta vs non-Duta last week, what moved the total, the weekly trend, and the channel / campaign detail.
const sg=v=>v>0?`+${nf.format(v)}`:v<0?`−${nf.format(-v)}`:"0", spc=(l,p)=>p?`${l>=p?"+":"−"}${Math.abs(Math.round((l/p-1)*100))}%`:"–";
const SRC_C={"Other channel":CAT[0],GADN:CAT[2],Meta:CAT[4],"Identified Campaigns":CAT[1],Duta:CAT[3]};
const srcC=(k,i)=>SRC_C[k]||EXTRA[i%EXTRA.length];
function acqSpecs(Q,pre){
  const S=[], L=Q.L, P=Q.P, W=Q.weeks, d=P?L.total-P.total:0, dn=P?L.non-P.non:0, du=P?L.under-P.under:0;
  const drops=Q.dSrc.filter(x=>x.d<0).sort((a,b)=>a.d-b.d), ups=Q.dSrc.filter(x=>x.d>0).sort((a,b)=>b.d-a.d), top=drops[0];
  if(L.buyH7) S.push(...acqBuyersSpecs(Q,pre));
  else if(L.buyDay&&L.buyDay.concat(P?P.buyDay||[]:[]).some(c=>c.n)) S.push(acqBuyDaySpec(Q,pre));
  if(Q.profile){ const ps=acqProfileSpecs(Q,pre), wi=ps.findIndex(x=>/where users are/.test(x.kicker)); ps.splice(wi+1,0,acqBigFarmSpec(Q,pre)); S.push(...ps); }
  // Weekly trend by channel and the days of the week
  const DAYS=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  S.push({kicker:pre+`Acquisition · ${W.length}-week trend`,
    title:P?`${(()=>{ const g=Q.dSrc.filter(x=>x.d>0&&!isBulk(x.k)).sort((a,b)=>b.d-a.d)[0]; const b=Q.dSrc.filter(x=>x.d>0&&isBulk(x.k)).sort((a,b)=>b.d-a.d)[0]; return b&&(!g||b.d>g.d*3)?`${b.k} added ${sg(b.d)} in a batch${g?`; ${g.k} grew most in the app (${sg(g.d)})`:""}`:g?`${g.k} grew most (${sg(g.d)})`:"No channel grew"; })()}; the peak was ${nf.format(Q.peak.total)} in the week of ${Q.peak.short}`:`${W.length} weeks of registrations`,
    rows:[{cards:[
      {w:1.3,title:"Farmers registered per week, by channel",sub:`Registration weeks start on Monday${Q.dropped?`; the week of ${fds(new Date(Q.dropped.w))} is left out`:""}`,chart:{type:"column",stacked:true,cats:W.map(x=>x.short),
        series:Q.srcs.map((k,i)=>({name:k,color:srcC(k,i),values:W.map(x=>x.src.get(k)||0)})),lblH:24}},
      P&&{w:1,...{title:"Farmers per day, last week vs the week before",sub:"By join date",chart:{type:"line",cats:DAYS,show:"all",max:Math.ceil(Math.max(...P.days,...L.days)*1.15/10)*10,axisFmt:v=>nf.format(Math.round(v)),
        series:[{name:`Week before (${P.short})`,color:"#9AA592",values:P.days,show:[P.days.indexOf(Math.max(...P.days))]},{name:`Last week (${L.short})`,color:CAT[0],values:L.days}]}}}].filter(Boolean)}],
    notes:[P&&(Math.max(...L.days)>=Math.max(...P.days)?`<b>Last week had a spike:</b> ${Math.max(...L.days)} farmers on ${DAYS[L.days.indexOf(Math.max(...L.days))]}, against a high of ${Math.max(...P.days)} on any day the week before; the other days ran ${Math.min(...L.days)}–${[...L.days].sort((a,b)=>b-a)[1]} a day${(()=>{ const di=L.days.indexOf(Math.max(...L.days)), bulk=(Q.rawRows||[]).filter(r=>r.w===L.w&&r.jd&&isBulk(r.src)&&dayN(new Date(L.w),r.jd)===di), by=new Map(); bulk.forEach(r=>by.set(r.src,(by.get(r.src)||0)+1)); return bulk.length>=Math.max(...L.days)*.3?`; ${bulk.length} of them were added in one batch (${[...by].map(([k,v])=>`${v} ${k}`).join(", ")}), so the spike is not organic demand`:""; })()}.`:`<b>The week before had a mid-week spike:</b> ${Math.max(...P.days)} farmers on ${DAYS[P.days.indexOf(Math.max(...P.days))]}, against a high of ${Math.max(...L.days)} on any day last week. Last week's days were flatter (${Math.min(...L.days)}–${Math.max(...L.days)} a day).`),
      L.bulk&&`<b>One-hour batch:</b> ${nf.format(L.bulk.n)} of last week's registrations came within one hour (${L.bulk.at}); ${pct(L.bulk.noCamp,L.bulk.n)}% have no campaign and ${pct(L.bulk.farm,L.bulk.n)}% added a farm, so this looks like a bulk sign-up or import. Confirm the source before counting it as acquisition.`].filter(Boolean)});
  // the weekly trend by channel follows the channel slides at the front
  const ti=S.findIndex(x=>/week trend/.test(x.kicker)); if(ti>0) S.unshift(S.splice(ti,1)[0]);
  return S;
}
// Who registered: farmers vs estate owners, whether they added a farm, where they are, and users above 100 ha.
const ROLES=["Farmer","Estate owner"], ROLE_C={"Farmer":CAT[0],"Estate owner":CAT[3]};
// a farm far out of line: 5,000 ha or more, or far bigger than the same user's other farms (counted, not labelled)
const farmFlag=(f,r)=>f.ha>=5000||((r.farmList||[]).length>1&&f.ha>=100&&f.ha>20*median(r.farmList.map(x=>x.ha)));
const userOdd=r=>r.ha>=5000||(r.farmList||[]).some(f=>farmFlag(f,r));
const haF=v=>v>=100?nf.format(Math.round(v)):(Math.round(v*10)/10).toLocaleString("en-US");
function acqProfileSpecs(Q,pre){
  const S=[], L=Q.L, P=Q.P, W=Q.weeks, g=(w,k)=>w?w.roles.get(k)||0:0, row=(lab,l,p,bold,share)=>[bold?{v:lab,bold:true}:lab,P?nf.format(p):"–",bold?{v:nf.format(l),bold:true}:nf.format(l),P?sg(l-p):"–",P?spc(l,p):"–",share!=null?share:`${pct(l,L.total)}%`];
  const own=g(L,"Estate owner"), ownP=g(P,"Estate owner"), ownAll=W.reduce((t,w)=>t+g(w,"Estate owner"),0);
  const rows=[row("Farmers",g(L,"Farmer"),g(P,"Farmer"),true),
    row("Estate owners",own,ownP,true),row("Added a farm",L.withFarm,P?P.withFarm:0,true),row("   No farm yet",L.total-L.withFarm,P?P.total-P.withFarm:0),
    ...(L.ordered!=null?[row("Ordered since registering",L.ordered,P?P.ordered||0:0,true)]:[]),
    [{v:"Median farm size",bold:true},P&&P.haMed!=null?`${haF(P.haMed)} ha`:"–",{v:L.haMed!=null?`${haF(L.haMed)} ha`:"–",bold:true},"","",""]];
  S.push({kicker:pre+"Registrations · farmers vs estate owners",
    title:`${nf.format(g(L,"Farmer"))} farmers and ${own} estate owner${own===1?"":"s"} last week${P?` (${nf.format(g(P,"Farmer"))} and ${ownP} the week before)`:""}; ${pct(L.withFarm,L.total)}% added a farm`,
    rows:[{cards:[
      {w:1.15,title:"By user role, last week vs the week before",sub:P?`${P.label} vs ${L.label}`:L.label,table:{colW:[31,13,13,12,11,10],head:["Users",P?`Week of ${P.short}`:"Week before",`Week of ${L.short}`,"Change","Change %","Share"],align:["l","r","r","r","r","r"],rows}},
      {w:1,title:"Registrations by role, per week",sub:"Estate owner = the ESTATE_OWNER role; every other role is a farmer",chart:{type:"column",stacked:true,cats:W.map(w=>w.short),series:ROLES.map(k=>({name:k,color:ROLE_C[k],values:W.map(w=>g(w,k))})),lblH:24}}]}],
    notes:acqNarr(Q,"profile")||[`<b>${pct(L.withFarm,L.total)<50?"Bad":"Good"}:</b> only ${pct(L.withFarm,L.total)}% added a farm, so location and hectares are unknown for the rest.`,`<b>Estate owners are rare:</b> ${ownAll} in ${W.length} weeks; every other role counts as a farmer.`,
      L.ordered!=null&&`<b>${L.ordered/L.total<0.05?"Bad":"Good"}:</b> ${L.ordered} of ${nf.format(L.total)} new users have ordered so far (${(L.ordered/L.total*100).toFixed(1)}%)${P?`; ${P.ordered||0} of ${nf.format(P.total)} the week before`:""}.`].filter(Boolean)});
  // where they are (users who added a farm)
  const provs=[...new Set([...L.prov.keys(),...(P?P.prov.keys():[])])].filter(Boolean).map(k=>({k,l:L.prov.get(k)||0,p:P?P.prov.get(k)||0:0})).sort((a,b)=>b.l-a.l||b.p-a.p);
  const regs=[...L.regency].filter(([k])=>k).slice(0,10).map(([k,v])=>{ const [r,pv]=k.split("|"); const pp=P?P.regency.get(k)||0:0; return [{v:r,bold:true},pv||"–",P?nf.format(pp):"–",{v:nf.format(v),bold:true},P?sg(v-pp):"–"]; });
  const kal=provs.filter(x=>/kalimantan/i.test(x.k)), kl=kal.reduce((t,x)=>t+x.l,0), kp=kal.reduce((t,x)=>t+x.p,0);
  S.push({kicker:pre+"Registrations · where users are",
    title:`${provs[0]?`${provs[0].k} leads with ${provs[0].l} users who added a farm`:"No locations yet"}${kal.length?`; Kalimantan ${kp} → ${kl}`:""}`,
    rows:[{cards:[
      {w:1,title:"Users with a farm, by province",sub:P?`Last week; week before in grey`:"Last week",chart:{type:"hbar",items:provs.slice(0,9).map(x=>({k:x.k,v:x.l,r:P?`was ${x.p}`:""})),rowH:36}},
      {w:1.05,title:"Top regencies last week",sub:"Users who added a farm",table:{colW:[30,30,14,14,12],head:["Regency","Province",P?`Week of ${P.short}`:"Week before",`Week of ${L.short}`,"Change"],align:["l","l","r","r","r"],rows:regs}}]}],
    notes:[`<b>Location is known only for users who added a farm:</b> ${nf.format(L.withFarm)} of ${nf.format(L.total)} last week; ${nf.format(L.total-L.withFarm)} more have no location yet.`,
      L.ownerLoc&&`<b>Estate owners:</b> ${L.ownerLoc.n} last week${L.ownerLoc.n?`: ${L.ownerLoc.places.length?L.ownerLoc.places.join(", "):"no farm added yet"}`:""}. Every other user with a farm is a farmer.`].filter(Boolean)});
  // users above 100 ha: one row per farm, so multi-farm users show their breakdown; one slide per week
  const allBig=W.reduce((t,w)=>t+w.big.length,0), flag=farmFlag;
  [[L,"last week"],...(P?[[P,"the week before"]]:[])].forEach(([w,lab],wi)=>{
    const us=[...w.big].sort((a,b)=>b.ha-a.ha), groups=[];
    us.forEach(r=>{ const fs=r.farmList.length?r.farmList:[{ha:r.ha,district:null,regency:r.regency,prov:r.prov}], rowsB=[]; groups.push(rowsB);
      fs.forEach((f,k)=>rowsB.push(k?["","","","",f.name||`Farm ${k+1}`,{v:haF(f.ha)},f.district||"–",f.regency||"–",f.prov||"–"]
        :[{v:r.name||"–",bold:true},r.contact||"–",r.role||"–",{v:`${haF(r.ha)}`,bold:true},fs[0].name||(fs.length>1?"Farm 1":"–"),{v:haF(f.ha)},f.district||"–",f.regency||"–",f.prov||"–"])); });
    const odd=us.filter(userOdd), multi=us.filter(r=>r.farmList.length>1);
    // pages of up to 12 rows; a user's farms stay on one page
    const chunks=[]; groups.forEach(g=>{ const c=chunks[chunks.length-1]; if(c&&c.length+g.length<=12) c.push(...g); else chunks.push([...g]); });
    (chunks.length?chunks:[[]]).forEach((ch,ci)=>S.push({kicker:pre+`Registrations · users above 100 ha, ${lab}${chunks.length>1?` (${ci+1}/${chunks.length})`:""}`,
      title:wi===0?`${us.length} users above 100 ha last week${P?`, ${sg(us.length-P.big.length)} on the week before (${P.big.length})`:""}`
        :`${us.length} users above 100 ha the week before (${w.label})`,
      rows:[{cards:[{table:{colW:[15,17,6,7,13,7,11,11,13],head:["Name","Contact","Role","Total ha","Farm name","Farm ha","District","Regency","Province"],align:["l","l","l","r","l","r","l","l","l"],rows:ch.length?ch:[["No users above 100 ha","","","","","","","",""]]}}]}],
      notes:ci?[`<b>Note:</b> hectares are the area each user entered in the app; they have not yet been validated and need to be confirmed with the user.`]:[`<b>${us.length} users, ${haF(us.reduce((t,r)=>t+r.ha,0))} ha${multi.length?`; ${multi.length} with several farms, one row per farm`:""}.</b> Contact = phone number, or email when there is no phone.`,`<b>Note:</b> hectares are the area each user entered in the app; they have not yet been validated and need to be confirmed with the user.`]})); });
  return S;
}
// Toko Keliling, Duta and Purchase Masker registrations: did the farmer buy on the day they joined (total_sales_register_date)?
function acqBuyDaySpec(Q,pre){
  const L=Q.L, P=Q.P, get=(w,k)=>w&&w.buyDay?w.buyDay.find(c=>c.k===k):{n:0,buyers:0,sales:0,users:[]};
  // per channel and week: acquired, bought on the day they joined, did not buy, sales that day
  const line=(lab,wk,c,bold)=>{ const b=v=>bold?{v,bold:true}:v; return [lab,b(wk),b(nf.format(c.n)),b(nf.format(c.buyers)),b(nf.format(c.n-c.buyers)),b(c.sales?rp(c.sales):"Rp0")]; };
  const rows=ACQ_BUY_CH.map(c=>c[0]).flatMap(k=>[...(P?[line({v:k,bold:true},P.short,get(P,k),false)]:[]),line(P?"":{v:k,bold:true},L.short,get(L,k),true)]);
  const tot=w=>ACQ_BUY_CH.map(c=>get(w,c[0])).reduce((a,c)=>({n:a.n+c.n,buyers:a.buyers+c.buyers,sales:a.sales+c.sales}),{n:0,buyers:0,sales:0});
  if(P) rows.push(line({v:"Total",bold:true},P.short,tot(P),false)); rows.push(line(P?"":{v:"Total",bold:true},L.short,tot(L),true));
  const zero=ACQ_BUY_CH.map(c=>c[0]).map(k=>get(L,k)).filter(c=>c.n&&!c.buyers), some=ACQ_BUY_CH.map(c=>c[0]).map(k=>get(L,k)).filter(c=>c.buyers);
  const title=zero.length?`${zero.map(c=>`${c.n} farmer${c.n===1?"":"s"} via ${c.k}`).join(" and ")} last week, but none bought on the day they joined`
    :some.length?`${some.map(c=>`${c.buyers} of ${c.n} ${c.k} farmers bought on the day they joined (${rp(c.sales)})`).join("; ")}`:`No farmers joined via Toko Keliling, Duta or Purchase Masker last week`;
  const users=ACQ_BUY_CH.map(c=>c[0]).flatMap(k=>get(L,k).users.map(r=>({...r,ch:k})));
  // identical rows (same channel, minute, Duta, regency and sales) are shown once with a count
  const grp=new Map(); users.forEach(r=>{ const k=[r.ch,r.jraw,r.under?r.dname:"",r.regency,r.regSales].join("|"); const g=grp.get(k)||{r,n:0}; g.n++; grp.set(k,g); });
  const urows=[...grp.values()].slice(0,10).map(({r,n})=>[n>1?`${r.ch} ×${n}`:r.ch,r.jraw||"–",r.under?(r.dname||"–"):"–",r.regency||"–",{v:r.regSales?rp(r.regSales*n):"Rp0",bold:!!r.regSales}]);
  const notes=[...zero.map(c=>`<b>${c.k}: acquisition happened but no sale.</b> ${c.n} farmer${c.n===1?"":"s"} joined through ${c.k} last week and spent Rp0 on the day they joined.${c.sameMin?` ${c.sameMin.n} of them were registered at the same minute (${c.sameMin.at}), so they were likely signed up in one batch.`:""}`),
    ...some.map(c=>`<b>${c.k}:</b> ${c.buyers} of ${c.n} farmer${c.n===1?"":"s"} bought on the day they joined (${rp(c.sales)}).`),
    ...ACQ_BUY_CH.map(c=>c[0]).map(k=>({k,p:get(P,k)})).filter(o=>P&&o.p.n).map(o=>`<b>Week before, ${o.k}:</b> ${o.p.buyers} of ${o.p.n} bought on the day they joined (${rp(o.p.sales)}).`)];
  return {kicker:pre+"Registrations · Toko Keliling, Duta and Purchase Masker: did they buy on the day they joined?",title,
    rows:[{cards:[
      {w:1.25,title:"Acquired, bought on the day they joined, and sales",sub:`Week of ${P?P.short+" vs ":""}${L.short} (last week in bold)`,table:{colW:[22,13,13,14,14,18],head:["Channel","Week of","Acquired","Bought","Did not buy","Sales that day"],align:["l","l","r","r","r","r"],rows}},
      {w:1.4,title:"Last week's farmers, one row each",sub:grp.size>10?`First 10 of ${grp.size} rows (${users.length} farmers)`:`${users.length} farmers; identical rows grouped`,table:{colW:[15,17,25,27,16],head:["Channel","Joined","Duta","Regency","Sales"],align:["l","l","l","l","r"],rows:urows.length?urows:[["None last week","","","",""]]}}]}],
    notes:notes.length?notes:undefined};
}
// Who bought within 7 days of joining (total_sales_h7): every buyer last week with join date, last order (H+n), amount and items.
const buyItem=t=>{ const m=String(t).match(/^Benih Sawit Topaz.*?\((\d+ butir)\)\s*-\s*(.+)$/i); return m?`${m[2]} (${m[1]})`:String(t).replace(/^\[[^\]]*\]\s*/,""); };
const dayN=(a,b)=>Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate())-new Date(a.getFullYear(),a.getMonth(),a.getDate()))/864e5);
function acqBuyersSpecs(Q,pre){
  const L=Q.L, P=Q.P; if(!L.buyH7) return [];
  const sum=(u,f)=>u.reduce((t,r)=>t+(r[f]||0),0), B=[...L.buyH7].sort((a,b)=>(a.jd||0)-(b.jd||0)||b.salesH7-a.salesH7), BP=P&&P.buyH7||[];
  const lastDay=Q.lastDate, open=B.filter(r=>r.jd&&dayN(r.jd,lastDay)<7).length, notYet=L.total&&Q.rawRows?(Q.rawRows.filter(r=>r.w===L.w&&r.jd&&dayN(r.jd,lastDay)<7).length):0;
  const byCh=[...new Set(B.map(r=>r.src))].map(k=>({k,n:L.src.get(k)||0,b:B.filter(r=>r.src===k).length,s:sum(B.filter(r=>r.src===k),"salesH7")})).sort((a,b)=>b.s-a.s);
  const row=r=>{ const h=r.lastOrd&&r.jd?dayN(r.jd,r.lastOrd):null;
    return [{v:r.name||"–",bold:true},`${r.src}${r.camp&&r.camp!=="No campaign"&&!/identified/i.test(r.src)?` · ${r.camp}`:""}`,r.jd?fds(r.jd):"–",
      r.lastOrd?`${fds(r.lastOrd)} (${h===0?"join day":`H+${h}`})`:"–",{v:rp(r.salesH7),bold:true},r.benihH7?rp(r.benihH7):"–",(r.itemsH7||[]).map(buyItem).join(", ")||"–"]; };
  const cuts=[0]; for(let i=7;i<B.length;i+=12) cuts.push(i); const pages=cuts.length;  // page 1 carries the notes (7 rows), later pages 12 rows
  const topz=B.filter(r=>/purchasing\s*topaz/i.test(r.src||""));
  const notes=[`<b>By channel:</b> ${byCh.map(c=>`${c.k} ${c.b} (${rp(c.s)})`).join("; ")}.`,
    `<b>Last order</b> = the latest order date in the export.${open?` H+7 still open for ${notYet} users who joined after ${fds(new Date(lastDay-7*864e5))}.`:""}`].filter(Boolean);
  const title=B.length?`Who bought: ${B.length} new users, ${rp(sum(B,"salesH7"))} in 7 days, ${pct(sum(B,"benihH7"),sum(B,"salesH7"))}% Topaz${P?` (week before ${BP.length} users, ${rp(sum(BP,"salesH7"))})`:""}`:`No user who joined last week bought within 7 days`;
  return Array.from({length:pages},(_,i)=>({kicker:pre+`Registrations · who bought within 7 days of joining${pages>1?` (${i+1}/${pages})`:""}`,title,
    rows:[{cards:[{title:"Users who bought within 7 days (H+7) of joining",sub:`Last week's users; sales H+7 all items, Topaz = seed (benih) only`,
      table:{colW:[15,27,7,12,9,9,21],head:["User","Channel","Joined","Last order","Sales H+7","Topaz H+7","Items bought"],align:["l","l","l","l","r","r","l"],
        rows:B.length?B.slice(cuts[i],cuts[i+1]??B.length).map(row):[["None last week","","","","","",""]]}}]}],
    notes:i===0?notes:undefined}));
}
// First page: weekly acquisition (the week in progress left out), last week vs the week before and vs the median week.
// Average of every complete week before last week (the running week is already left out).
const acqPrior=Q=>{ const pr=Q.weeks.slice(0,-1); return {weeks:pr,avg:pr.length?pr.reduce((t,w)=>t+w.total,0)/pr.length:null,med:pr.length?median(pr.map(w=>w.total)):null}; };
const isBulk=k=>/injected|from tye/i.test(k||"");  // Topaz from TYE: a batch added by data-mesocarp like the injected sources
const acqChg=(d,p)=>`${sg(d)}${p>=5?` (${d>=0?"+":"−"}${Math.abs(Math.round(d/p*100))}%)`:!p&&d?" (new)":""}`;
// shorter display names for long utm sources (table cells and chart legends)
const srcShort=k=>String(k);
function acqChannelTable(Q){
  const L=Q.L, P=Q.P, keys=Q.srcs.filter(k=>(L.src.get(k)||0)||(P&&P.src.get(k)));
  const ch=keys.map(k=>{ const l=L.src.get(k)||0, p=P?P.src.get(k)||0:0; return {k,l,p,d:l-p}; }).sort((x,y)=>y.l-x.l||y.p-x.p);
  const sh=v=>!v?"–":v/L.total<.005?"<1%":`${pct(v,L.total)}%`;
  const MAXR=5, act=ch.filter(c=>c.l), top=act.length>MAXR?act.slice(0,MAXR-1):act, rest=act.slice(top.length);  // fit the card: sources past the 6th go into one row
  const rows=top.map(c=>[{v:srcShort(c.k),bold:true},{v:nf.format(c.l),bold:true},sh(c.l),P?{v:acqChg(c.d,c.p),bold:c.d>0&&!isBulk(c.k)}:"–"]);
  if(rest.length){ const l=rest.reduce((t,c)=>t+c.l,0), p=rest.reduce((t,c)=>t+c.p,0); rows.push([{v:`${rest.length} smaller sources`},{v:nf.format(l),bold:true},sh(l),P?acqChg(l-p,p):"–"]); }
  rows.push([{v:"Total",bold:true},{v:nf.format(L.total),bold:true},"100%",P?{v:acqChg(L.total-P.total,P.total),bold:true}:"–"]);
  return {w:1,title:"Channels last week",table:{dense:true,colW:[44,13,12,31],head:["Channel","Last week","Share","Change"],align:["l","r","r","r"],rows}};
}
// Buyers within 7 days of joining: by day of last order, channel and item.
function acqBuyStats(Q){
  const L=Q.L; if(!L.buyH7) return null; const B=L.buyH7, sum=(u,f)=>u.reduce((t,r)=>t+(r[f]||0),0);
  const day=r=>r.lastOrd&&r.jd?dayN(r.jd,r.lastOrd):null, cats=["Join day","H+1","H+2","H+3","H+4","H+5","H+6","H+7","Later"];
  const byDay=cats.map((k,i)=>B.filter(r=>{ const d=day(r); return i<8?d===i:d!=null&&d>7; }).length);
  const byCh=[...new Set(B.map(r=>r.src))].map(k=>{ const u=B.filter(r=>r.src===k); return {k,n:L.src.get(k)||0,b:u.length,s:sum(u,"salesH7")}; }).sort((a,b)=>b.s-a.s);
  const im=new Map(); B.forEach(r=>[...new Set((r.itemsH7||[]).map(buyItem))].forEach(it=>{ const o=im.get(it)||{k:it,n:0}; o.n++; im.set(it,o); }));
  return {B,n:B.length,sales:sum(B,"salesH7"),topaz:sum(B,"benihH7"),byDay,cats,byCh,items:[...im.values()].sort((a,b)=>b.n-a.n),noDate:B.filter(r=>day(r)==null).length};
}
// The date the views were last checked: a {"last checked": "YYYY-MM-DD"} entry (or a post's own last_checked) in organic-content.json.
const socialChecked=()=>{ const all=typeof ORGANIC_CONTENT!=="undefined"?ORGANIC_CONTENT:[], v=all.map(c=>c["last checked"]||c.last_checked).filter(Boolean).sort().pop(); return v?new Date(v+"T12:00:00"):null; };
// Social media posts of the last two weeks (the week before and last week), most views first.
function acqSocial2w(Q){ const L=Q.L, from=L.w-7*864e5, end=L.w+7*864e5;
  return (typeof ORGANIC_CONTENT!=="undefined"?ORGANIC_CONTENT:[]).map(c=>({...c,t:+new Date(c.date+"T12:00:00")})).filter(c=>isFinite(c.t)&&c.t>=from&&c.t<end).sort((a,b)=>b.views-a.views); }
// The newest social media posts up to the end of last week: last week's, or else the most recent earlier week with posts.
function acqSocialLatest(Q){ const L=Q.L, end=L.w+7*864e5, all=(typeof ORGANIC_CONTENT!=="undefined"?ORGANIC_CONTENT:[]).map(c=>({...c,t:+new Date(c.date+"T12:00:00")})).filter(c=>isFinite(c.t)&&c.t<end);
  if(!all.length) return {posts:[],thisWeek:false};
  const ws=w=>{ const d=new Date(w); d.setHours(0,0,0,0); return +d-((d.getDay()+6)%7)*864e5; }, lw=Math.max(...all.map(c=>ws(c.t)));
  const posts=all.filter(c=>ws(c.t)===lw).sort((a,b)=>b.views-a.views);
  return {posts,thisWeek:lw>=L.w,week:lw}; }
// Social media posts dated last week (deck/src/organic-content.json): the 3 accounts with the most views, best post each.
function acqSocial(Q){ const L=Q.L, best=new Map();
  (typeof ORGANIC_CONTENT!=="undefined"?ORGANIC_CONTENT:[]).forEach(c=>{ const x=+new Date(c.date+"T12:00:00"); if(!isFinite(x)||x<L.w||x>=L.w+7*864e5) return; const o=best.get(c.account); if(!o||c.views>o.views) best.set(c.account,c); });
  const top=[...best.values()].sort((a,b)=>b.views-a.views).slice(0,3);
  return {top,rows:top.map(c=>[fds(new Date(c.date+"T12:00:00")),`@${c.account}`,c.activity||c.platform,{v:nf.format(c.views),bold:true}])}; }
// Group last week's and the week before's users by source and campaign (or, without a campaign, the utm source name).
function acqGroups(Q){
  const L=Q.L, P=Q.P, R=(Q.rawRows||[]).filter(r=>r.w===L.w||(P&&r.w===P.w)&&!isBulk(r.src)), hasCamp=k=>/google\s*ads|identified\s*campaign/i.test(k||""), key=r=>hasCamp(r.src)?`${r.src}|${r.camp&&r.camp!=="No campaign"?r.camp:"no campaign name"}`:`${r.src}|`;  // campaign names only for Google Ads and Identified Campaigns
  const st=(u,w)=>{ const x=u.filter(r=>r.w===w); return {n:x.length,farm:x.filter(r=>r.hasFarm).length,b:x.filter(r=>r.salesH7>0).length,s:x.reduce((t,r)=>t+(r.salesH7||0),0),t:x.reduce((t,r)=>t+(r.benihH7||0),0)}; };
  const by=new Map(); R.filter(r=>!isBulk(r.src)).forEach(r=>{ const k=key(r); (by.get(k)||by.set(k,[]).get(k)).push(r); });
  return [...by].map(([k,u])=>{ const [src,name]=k.split("|"); const l=st(u,L.w), p=P?st(u,P.w):{n:0};
    const ags=new Map(); u.forEach(r=>{ if(r.adGroup) (ags.get(r.adGroup)||ags.set(r.adGroup,[]).get(r.adGroup)).push(r); });
    return {src,name,label:name?`${src} · ${name}`:src,camp:hasCamp(src)&&u[0].camp&&u[0].camp!=="No campaign",l,p,d:l.n-p.n,ad:!hasCamp(src)?[]:[...ags].map(([g,v])=>({g,l:st(v,L.w),p:P?st(v,P.w):{n:0}})).sort((a,b)=>b.l.n-a.l.n)}; }).sort((a,b)=>b.l.n-a.l.n);
}
// Campaigns that worked and why: volume first (20+ users a week), then what those users did (farm, buyers, sales H+7).
function acqCampaignWorkSpec(Q,pre){
  const L=Q.L, P=Q.P, ALL=acqGroups(Q), CMIN=100, camps=ALL.filter(g=>g.camp&&g.l.n>=CMIN), G=camps.length?camps:ALL.filter(g=>!g.camp||g.l.n).slice(0,6), rows=[], pc=(a,b)=>b?`${pct(a,b)}%`:"–";
  // campaigns that acquired 100+ farmers last week (Google Ads / Identified Campaigns); without one, the top utm sources
  const line=(lab,x,p,bold,sub)=>[{v:lab,bold},{v:nf.format(x.n),bold:true},nf.format(p.n),{v:acqChg(x.n-p.n,p.n),bold:x.n>p.n},pc(x.farm,x.n),x.b?{v:`${x.b}`,bold:true}:"0",x.s?{v:rp(x.s),bold:true}:"–"];
  G.forEach(g=>{ rows.push(line(g.label,g.l,g.p,true)); if(camps.length) g.ad.filter(a=>a.l.n>=20||a.p.n>=20).slice(0,3).forEach(a=>rows.push(line(`   ad group: ${a.g}`,a.l,a.p,false))); });
  const top=G.filter(g=>g.camp).sort((a,b)=>b.l.n-a.l.n)[0], buyAd=top&&top.ad.filter(a=>a.l.b).sort((a,b)=>b.l.b-a.l.b||b.l.s-a.l.s)[0], noAd=top&&top.ad.filter(a=>a.l.n>=50&&!a.l.b).sort((a,b)=>b.l.n-a.l.n)[0];
  const grow=ALL.filter(g=>g.d>0&&g.l.n>=20).sort((a,b)=>b.d-a.d).slice(0,3), idle=G.filter(g=>g.l.n>=50&&!g.l.b&&g!==top);
  const oth=G.filter(g=>g.src==="Other channel"), othL=L.src.get("Other channel")||0, othP=P?P.src.get("Other channel")||0:0;
  const days=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], od=[0,1,2,3,4,5,6].map(i=>(Q.rawRows||[]).filter(r=>r.w===L.w&&r.src==="Other channel"&&r.jd&&dayN(new Date(L.w),r.jd)===i).length), pk=od.indexOf(Math.max(...od)), soc=acqSocial(Q).top;
  const why=camps.length&&top?(()=>{ const U=(Q.rawRows||[]).filter(r=>r.w===L.w&&r.src===top.src&&r.camp===top.name), Bu=U.filter(r=>r.salesH7>0), all=(L.buyH7||[]);
    const topz=Bu.filter(r=>r.benihH7>0), quick=Bu.filter(r=>r.lastOrd&&r.jd&&dayN(r.jd,r.lastOrd)<=2).length, rateC=Bu.length/(U.length||1), rateA=all.length/L.total, per=top.l.s/(top.l.n||1), ltv=Q.ltv&&Q.ltv.ltvGmv;
    return [[{v:"Volume and buyers",bold:true},`${nf.format(top.l.n)} users (${pct(top.l.n,L.total)}%); ${Bu.length} bought in 7 days: ${(rateC*100).toFixed(1)}% vs ${(rateA*100).toFixed(1)}% overall`],
      [{v:"Value per user",bold:true},`${rp(top.l.s)}: Rp${nf.format(Math.round(per))} per user${ltv?` (${pct(per,ltv)}% of the LTV in 1 week)`:""}`],
      buyAd&&[{v:"Purchase intent",bold:true},`“${buyAd.g}”: ${(buyAd.l.b/(buyAd.l.n||1)*100).toFixed(1)}% of ${buyAd.l.n} bought (${rp(buyAd.l.s)})${noAd?`; “${noAd.g}”: ${noAd.l.n} users, 0 buyers`:""}`],
      topz.length&&[{v:"Right product",bold:true},`${topz.length} of ${Bu.length} buyers bought Topaz (${rp(topz.reduce((t,r)=>t+r.benihH7,0))}); ${quick} ordered within 2 days of joining`],
      [{v:"Quality",bold:true},`${pc(top.l.farm,top.l.n)} added a farm (all new users ${pct(L.withFarm,L.total)}%)`],
      top.d<0&&[{v:"Watch",bold:true},`${nf.format(top.p.n)} → ${nf.format(top.l.n)} users: check budget; shift spend to the ad group that buys`]].filter(Boolean); })():null;
  return [{kicker:pre+"Acquisition · campaigns that worked and why",
    title:camps.length&&top?(top.l.b?`${top.name} works: the biggest source of both users (${nf.format(top.l.n)}) and buyers (${top.l.b}, ${rp(top.l.s)})`:`${top.name} brought the most users (${nf.format(top.l.n)}, up from ${nf.format(top.p.n)}) but no buyer yet`):`No campaign reached ${CMIN} farmers; ${G[0]?`${G[0].label} led with ${nf.format(G[0].l.n)}`:"no source"}`,
    rows:[{cards:[{w:1.15,...{title:camps.length?`Campaigns with ${CMIN}+ farmers last week`:"Top utm sources last week",sub:`${camps.length?"Google Ads / Identified Campaigns and ad groups":`No campaign reached ${CMIN} farmers`}; vs ${P?P.label:"–"}; bought within 7 days`,
      table:{dense:true,colW:[38,9,9,14,8,9,13],head:[camps.length?"Campaign / ad group":"Utm source","Last week","Before","Change","Farm","Bought","Sales H+7"],align:["l","r","r","r","r","r","r"],rows}}},why&&{w:1,title:top.l.b?`Why ${top.name} works`:`${top.name}: volume without sales`,table:{colW:[22,78],head:["Reason","Evidence last week"],align:["l","l"],rows:why}}].filter(Boolean)}],
    notes:[camps.length&&top&&(top.l.b?`<b>Good, because</b> it reaches people ready to buy and sells them Topaz; buyers ${L.buyH7&&L.buyH7.length?((top.l.b/top.l.n)/(L.buyH7.length/L.total)).toFixed(1):"–"}× the average rate.`:`<b>Bad:</b> ${nf.format(top.l.n)} users but 0 bought within 7 days; ${top.d>0?`volume is up from ${nf.format(top.p.n)}, `:""}sales are not. Check what the ads promise and follow these users up in their first 2 days.`),camps.length&&top&&`<b>Watch:</b> ${buyAd?`shift spend to “${esc(buyAd.g)}”`:top.l.b?"keep it running":"judge it on buyers, not registrations"}${top.d<0?` and restore volume (${nf.format(top.p.n)} → ${nf.format(top.l.n)})`:""}.`].filter(Boolean)},
  {kicker:pre+(acqSocialLatest(Q).posts.length?"Acquisition · Other channel and social media":"Acquisition · Other channel (organic)"),
    title:(()=>{ const sl=acqSocialLatest(Q); return `Other channel (organic) ${othL>=othP?"grew":"fell"} to ${nf.format(othL)} (${spc(othL,othP)})${soc.length?(()=>{ const pd=[...new Set(soc.map(c=>dayN(new Date(L.w),new Date(c.date+"T12:00:00"))))].filter(i=>i>=0&&i<7), lp=Math.max(...pd), aft=od.slice(lp+1), bef=od.slice(0,lp+1), av=x=>x.reduce((a,b)=>a+b,0)/x.length; return aft.length&&av(aft)>av(bef)?`, higher in the days after ${soc.length} social media post${soc.length===1?"":"s"}`:`; no lift after ${soc.length} social media post${soc.length===1?"":"s"}`; })():sl.posts.length?`; ${sl.posts.length} posts in the week of ${fds(new Date(sl.week))} (${nf.format(sl.posts.reduce((t,c)=>t+c.views,0))} views)`:""}`; })(),
    rows:[{cards:[(()=>{ const sl=acqSocialLatest(Q); return sl.posts.length&&{w:1,title:sl.thisWeek||!sl.posts.length?"Social media last week":`Social media, week of ${fds(new Date(sl.week))}`,table:{colW:[16,38,30,16],head:["Date","Account","Activity","Views"],align:["l","l","l","r"],rows:sl.posts.length?sl.posts.slice(0,6).map(c=>[fds(new Date(c.t)),`@${c.account}`,c.activity||c.platform,{v:nf.format(c.views),bold:true}]):[["No post listed","","",""]]}}; })(),
      {w:1.2,title:"Other channel (organic) users per day",sub:soc.length?`Post days: ${[...new Set(soc.map(c=>days[dayN(new Date(L.w),new Date(c.date+"T12:00:00"))]))].join(", ")} (darker)`:"Last week",chart:{type:"column",cats:days,series:[{name:"Other channel",values:od,colors:days.map((d,i)=>soc.some(c=>dayN(new Date(L.w),new Date(c.date+"T12:00:00"))===i)?CAT[0]:"#A9B7A0")}],lblH:20}}].filter(Boolean)}],
    notes:acqNarr(Q,"other")||[(()=>{ const pd=[...new Set(soc.map(c=>dayN(new Date(L.w),new Date(c.date+"T12:00:00"))))].filter(i=>i>=0&&i<7).sort(), lp=Math.max(...pd), aft=od.slice(lp+1), bef=od.filter((v,i)=>i<=lp); return pd.length&&aft.length?`<b>${aft.reduce((a,b)=>a+b,0)/aft.length>bef.reduce((a,b)=>a+b,0)/bef.length?"Good":"Watch"}:</b> after the posts ${Math.round(aft.reduce((a,b)=>a+b,0)/aft.length)} users a day vs ${Math.round(bef.reduce((a,b)=>a+b,0)/bef.length)} before; peak ${days[pk]} (${od[pk]}).`:`<b>Peak:</b> ${days[pk]} (${od[pk]} users).`; })(),
      `<b>${othL>=othP?"Good":"Bad"}:</b> ${nf.format(othL)} users, ${Math.round(othL/7)} a day vs ${Math.round(othP/7)} the week before; Other channel was ${pct(othL,L.total)}% of all new users.`,
      !acqSocialLatest(Q).posts.length?`<b>Watch:</b> these users came without a UTM, so the source can't be traced; social media might boost it. Add a UTM to every post and link to see what drives it.`:`<b>Watch:</b> social media might boost Other channel${soc.length?"":` (no posts last week; the latest are from the week of ${(()=>{ const sl=acqSocialLatest(Q); return sl.posts.length?fds(new Date(sl.week)):"–"; })()})`}, but without a UTM the number can't be traced. Add a UTM to each post.`].filter(Boolean)}];
}
// Users with more than 50 ha (total area as entered by the user): how many, where, and whether that is up or down.
function acqBigFarmSpec(Q,pre,MIN=50){
  const L=Q.L, P=Q.P, W=Q.weeks, R=Q.rawRows||[], big=w=>R.filter(r=>r.w===w&&r.ha>=MIN), U=big(L.w), UP=P?big(P.w):[], ha=u=>u.reduce((t,r)=>t+r.ha,0);
  const prior=W.slice(0,-1).map(w=>big(w.w).length), avg=prior.length?prior.reduce((a,b)=>a+b,0)/prior.length:0;
  const pv=new Map(); U.forEach(r=>{ const k=r.prov||"No province"; const o=pv.get(k)||{k,n:0,ha:0}; o.n++; o.ha+=r.ha; pv.set(k,o); });
  const rg=new Map(); U.forEach(r=>{ const k=`${r.regency||"–"}|${r.prov||"–"}`; const o=rg.get(k)||{k,n:0,ha:0}; o.n++; o.ha+=r.ha; rg.set(k,o); });
  const provs=[...pv.values()].sort((a,b)=>b.n-a.n||b.ha-a.ha), regs=[...rg.values()].sort((a,b)=>b.n-a.n||b.ha-a.ha), d=U.length-UP.length, o100=U.filter(r=>r.ha>100).length;
  const good=U.length>=avg&&d>=0, kal=U.filter(r=>/kalimantan/i.test(r.prov||"")).length;
  const kp=[{v:nf.format(U.length),u:"",l:`users with ${MIN}+ ha last week${P?` (${UP.length} the week before, ${sg(d)})`:""}`,hot:true},
    {v:nf.format(Math.round(ha(U))),u:" ha",l:`declared between them${P?` (${nf.format(Math.round(ha(UP)))} ha the week before)`:""}`},
    {v:`${pct(U.length,L.withFarm||1)}%`,u:"",l:`of the ${nf.format(L.withFarm)} new users who added a farm`},
    {v:nf.format(Math.round(avg)),u:"",l:`a week on average before (${prior.length} weeks); ${o100} of last week's are above 100 ha`}];
  return {kicker:pre+`Registrations · users with ${MIN}+ ha`,
    title:`${U.length} users with ${MIN}+ ha last week${P?` (${UP.length} the week before)`:""}, ${good?"up":"down"} on the average week of ${Math.round(avg)}; ${provs[0]?`most in ${provs[0].k}`:"no location"}`,
    rows:[{h:84,cards:[{kpiRow:kp}]},{cards:[
      {w:.9,title:`Users with ${MIN}+ ha per week`,sub:"Complete weeks; last week in green",chart:{type:"column",cats:W.map(w=>w.short),series:[{name:"Users",values:W.map(w=>big(w.w).length),colors:W.map((w,i)=>i===W.length-1?CAT[0]:"#A9B7A0")}],lblH:22}},
      {w:.9,title:"By province, last week",chart:{type:"hbar",items:provs.slice(0,7).map(x=>({k:x.k,v:x.n,color:CAT[0],r:`${nf.format(Math.round(x.ha))} ha`})),rowH:30}},
      {w:1.1,title:"By regency, last week",table:{dense:true,colW:[34,34,12,20],head:["Regency","Province","Users","Hectares"],align:["l","l","r","r"],rows:regs.slice(0,8).map(x=>{ const [r,p]=x.k.split("|"); return [r,p,{v:String(x.n),bold:true},nf.format(Math.round(x.ha))]; })}}]}],
    notes:acqNarr(Q,"big")||[`<b>${good?"Good":"Bad"}:</b> ${U.length} users with ${MIN}+ ha vs ${UP.length} the week before and ${Math.round(avg)} on average; ${good?"more large farmers are joining":"fewer large farmers joined"}.`,
      `<b>Where:</b> ${provs.slice(0,3).map(x=>`${x.k} ${x.n}`).join(", ")}${kal&&!provs.slice(0,3).every(x=>!/kalimantan/i.test(x.k))&&kal===provs.slice(0,3).filter(x=>/kalimantan/i.test(x.k)).reduce((t,x)=>t+x.n,0)?"":kal?`; all Kalimantan ${kal}`:""}. These are the users worth a call from the plantation team.`,
      `<b>Watch:</b> hectares are as entered by the user and not yet validated; confirm on the call.`]};
}
// The three Topaz utm sources (from query_farmer_meeting.sql): how many users each brought, per week, and what they bought.
const TOPAZ_SRC=[["Topaz","Viewed Topaz in Toko Sawit first, then registered"],["Purchasing Topaz (bought Topaz on join day)","Joined and bought Topaz the same week"],["Injected Topaz from Toko Sawit","Topaz buyer at Toko Sawit, injected as a user"],["Topaz from TYE","Injected in one batch on one day; not in the SQL yet"]];
function acqTopazUtmSpec(Q,pre){
  const TOPAZ_SRCS=TOPAZ_SRC.map(([k,d])=>[/from tye/i.test(k)?(Q.srcs.find(x=>/from tye/i.test(x))||k):k,d]), TYE=TOPAZ_SRCS[3][0];  // the TYE batch is named "Topaz from TYE" or "Injected Topaz from TYE"
  const L=Q.L, P=Q.P, W=Q.weeks, R=Q.rawRows||[], g=(w,k)=>w?w.src.get(k)||0:0, tot=w=>TOPAZ_SRCS.reduce((t,[k])=>t+g(w,k),0);
  if(!W.some(w=>tot(w))) return null;
  const u=k=>R.filter(r=>r.w===L.w&&r.src===k), before=k=>u(k).filter(r=>r.lastBenihD&&r.jd&&r.lastBenihD<r.jd).length, buy=k=>u(k).filter(r=>r.benihH7>0);
  const rows=TOPAZ_SRCS.map(([k,def])=>[{v:k.replace(" (bought Topaz on join day)",""),bold:true},def,{v:nf.format(g(L,k)),bold:true},P?nf.format(g(P,k)):"–",(()=>{ const b=buy(k), pb=before(k); return b.length?`${b.length} · ${rp(b.reduce((t,r)=>t+r.benihH7,0))}`:pb?`0 (${pb} bought before joining)`:"0"; })()]);
  rows.push([{v:"Total",bold:true},"",{v:nf.format(tot(L)),bold:true},P?nf.format(tot(P)):"–",""]);
  const tye=g(L,TYE), inj=g(L,TOPAZ_SRCS[2][0])+tye, view=g(L,"Topaz"), purch=g(L,TOPAZ_SRCS[1][0]), injB=before(TOPAZ_SRCS[2][0]);
  const kp=[{v:nf.format(tot(L)),u:`/${nf.format(L.total)}`,l:`users from the Topaz sources last week (${pct(tot(L),L.total)}%)${P?`; ${tot(P)} the week before`:""}`,hot:true},
    {v:nf.format(view),u:"",l:`Topaz: viewed Topaz first, then registered${P?` (${g(P,"Topaz")} before)`:""}`},
    {v:nf.format(purch),u:"",l:`Purchasing Topaz: joined and bought in the same week${P?` (${g(P,TOPAZ_SRCS[1][0])} before)`:""}`},
    {v:nf.format(inj),u:"",l:`Added in bulk: ${g(L,TOPAZ_SRCS[2][0])} Toko Sawit buyers${tye?`, ${tye} from TYE`:""}${P?` (${g(P,TOPAZ_SRCS[2][0])+g(P,TYE)} before)`:""}`}];
  return {kicker:pre+"Topaz · users who came through Topaz",
    title:inj?`${nf.format(tot(L))} Topaz users last week, ${inj} of them added in bulk; only ${view+purch} joined through the app (${view} viewed Topaz first, ${purch} bought on joining)`:`Only ${nf.format(tot(L))} Topaz user${tot(L)===1?"":"s"} last week, all through the app (${view} viewed Topaz first, ${purch} bought on joining)`,
    rows:[{h:84,cards:[{kpiRow:kp}]},{cards:[
      {w:.9,title:"Topaz users per week",sub:"By Topaz utm source",chart:{type:"column",stacked:true,cats:W.map(w=>w.short),series:TOPAZ_SRCS.map(([k],i)=>({name:k.replace(" (bought Topaz on join day)",""),color:[CAT[0],CAT[1],"#9AA592",CAT[3]||"#D9A441"][i],values:W.map(w=>g(w,k))})),lblH:22}},
      {w:1.4,title:"The Topaz sources",sub:`Last week vs the week before${P?` (${P.label})`:""}; bought = Topaz within 7 days of joining`,table:{dense:true,colW:[24,42,10,9,15],head:["Source","Who they are","Last week","Before","Bought"],align:["l","l","r","r","l"],rows}}]}],
    notes:acqNarr(Q,"topazutm")||[inj&&`<b>Watch:</b> ${inj} users were added in bulk, not acquired through the app${tye?` (${tye} ${TYE} added on ${(()=>{ const d=R.filter(r=>r.w===L.w&&r.src===TYE&&r.jd).map(r=>+r.jd).sort((a,b)=>a-b)[0]; return d?fds(new Date(d)):"one day"; })()} in one batch, none with a farm or an order yet; this source is not yet in query_farmer_meeting.sql)`:""}${injB?`; ${injB} Toko Sawit buyers had already bought Topaz before they were added`:""}.`,
      `<b>${(()=>{ const now=view+purch, was=P?g(P,"Topaz")+g(P,TOPAZ_SRCS[1][0]):0; return now>was?"Good":now===was&&now>0?"Watch":"Bad"; })()}:</b> ${view+purch} user${view+purch===1?"":"s"} joined through Topaz in the app last week (${view} after viewing Topaz, ${purch} who bought on joining)${P?`, vs ${g(P,"Topaz")+g(P,TOPAZ_SRCS[1][0])} the week before`:""}. Topaz pulls very few new users into the app.`,
      `<b>Do:</b> follow up the injected Toko Sawit buyers in the app (they already trust Topaz) and track whether they place their next order there.`].filter(Boolean)};
}
// Topaz seed bought by new accounts within 7 days of joining, per registration week, and what it means per new account.
function acqTopazSpec(Q,pre){
  const L=Q.L, P=Q.P, W=Q.weeks; if(!L.buyH7) return null;
  const tz=w=>(w.buyH7||[]).filter(r=>r.benihH7>0), tS=w=>tz(w).reduce((t,r)=>t+r.benihH7,0), T=tz(L), TP=P?tz(P):[], s=tS(L), sp=P?tS(P):0;
  const byG=new Map(); T.forEach(r=>{ const k=`${r.src}${r.camp&&r.camp!=="No campaign"?` · ${r.camp}`:""}`; const o=byG.get(k)||{k,b:0,s:0,n:0}; o.b++; o.s+=r.benihH7; byG.set(k,o); });
  const byI=new Map(); T.forEach(r=>[...new Set((r.itemsH7||[]).filter(i=>/topaz/i.test(i)).map(buyItem))].forEach(i=>byI.set(i,(byI.get(i)||0)+1)));
  const rateT=T.length/L.total, none=L.total-T.length, perBuyer=T.length?s/T.length:0, lt=Q.ltv&&Q.ltv.customers/Q.ltv.registered;
  const kp=[{v:`${(rateT*100).toFixed(1)}%`,u:"",l:`bought Topaz: ${T.length} of ${nf.format(L.total)} new accounts. Low: ${nf.format(none)} did not`,hot:true},
    {v:rpParts(s)[0],u:rpParts(s)[1],l:`Topaz in 7 days${P?` vs ${rp(sp)} the week before. ${s>=sp?"Good":"Bad"}`:""}`},
    {v:rpParts(perBuyer)[0],u:rpParts(perBuyer)[1],l:`per buying account${P&&TP.length?` (${rp(sp/TP.length)} the week before)`:""}`},
    {v:`Rp${nf.format(Math.round(s/L.total))}`,u:"",l:`per new account; at ${(ACQ_ROI*100).toFixed(0)}% ROI Rp${nf.format(Math.round(s/L.total*ACQ_ROI))} vs Rp${nf.format(ACQ_CAC)} CAC`}];
  const all=L.buyH7.reduce((t,r)=>t+r.salesH7,0);
  return {kicker:pre+"Sales · Topaz seed from new farmer accounts",
    title:T.length?`Topaz conversion is low: only ${T.length} of ${nf.format(L.total)} new accounts bought (${(rateT*100).toFixed(1)}%), but each spent ${rp(perBuyer)}`:`No new account bought Topaz within 7 days last week${P?(TP.length?`, down from ${TP.length} buyer${TP.length===1?"":"s"} and ${rp(sp)} the week before`:", the same as the week before"):""}`,
    rows:[{h:84,cards:[{kpiRow:kp}]},{cards:[
      {w:1,title:"Topaz H+7 by registration week",sub:"Topaz (benih) bought within 7 days by each week's new accounts",chart:{type:"column",cats:W.map(w=>w.short),series:[{name:"Topaz",values:W.map(tS),colors:W.map((w,i)=>i===W.length-1?CAT[0]:"#A9B7A0")}],fmt:v=>v?rp(v).replace("Rp",""):"0",lblH:22}},
      {w:1.1,title:"Topaz buyers by source",table:{colW:[56,14,30],head:["Source · campaign","Buyers","Topaz H+7"],align:["l","r","r"],rows:[...byG.values()].sort((a,b)=>b.s-a.s).map(o=>[o.k,{v:String(o.b),bold:true},{v:rp(o.s),bold:true}]).concat(T.length?[]:[["No Topaz buyer last week","",""]])}},
      (()=>{ const cats=["Join day","H+1","H+2","H+3","H+4","H+5","H+6","H+7"], v=cats.map((c,i)=>T.filter(r=>{ const d=r.lastBenihD&&r.jd?dayN(r.jd,r.lastBenihD):null; return d===i; }).length), last=Math.max(1,...v.map((x,i)=>x?i+1:0));
        return {w:1,title:"When they bought Topaz",sub:"Days from joining to the latest Topaz order",chart:{type:"column",cats:cats.slice(0,last),series:[{name:"Accounts",values:v.slice(0,last),colors:v.slice(0,last).map((x,i)=>i===0?CAT[0]:"#7FA36B")}],lblH:20}}; })()]}],
    notes:acqNarr(Q,"topaz")||[`<b>Bad:</b> ${(rateT*100).toFixed(1)}% conversion; ${nf.format(none)} of ${nf.format(L.total)} new accounts did not buy Topaz in their first week${lt?` (about the lifetime buyer rate of all farmers, ${(lt*100).toFixed(2)}%)`:""}.`,
      `<b>${s>=sp?"Good":"Bad"}:</b> ${rp(s)} vs ${rp(sp)} the week before${T.length?`, ${rp(perBuyer)} per buyer`:""}; at ${(ACQ_ROI*100).toFixed(0)}% ROI, Topaz alone earns Rp${nf.format(Math.round(s/L.total*ACQ_ROI))} per new account in week 1, ${pct(s/L.total*ACQ_ROI,ACQ_CAC)}% of the Rp${nf.format(ACQ_CAC)} CAC.`,
      (()=>{ const dd=T.map(r=>r.lastBenihD&&r.jd?dayN(r.jd,r.lastBenihD):null).filter(x=>x!=null), d0=dd.filter(x=>x===0).length, d2=dd.filter(x=>x<=2).length; return dd.length?`<b>${d2/dd.length>=.7?"Good":"Watch"}:</b> ${d0} of ${dd.length} bought Topaz on the join day and ${d2} within 2 days, so buyers decide fast; the ones who did not buy in the first days rarely come back in week 1.`:null; })(),
      !T.length&&(()=>{ const lastDay=Q.lastDate, open=Q.rawRows?Q.rawRows.filter(r=>r.w===L.w&&r.jd&&dayN(r.jd,lastDay)<7).length:0; return `<b>Watch:</b> ${open?`the 7 days are still open for ${nf.format(open)} users (joined within 7 days of ${fds(lastDay)}), so a buyer may still come; `:""}last week's big Topaz sources were bulk adds with no order yet.`; })(),
      T.length&&`<b>Watch:</b> ${(()=>{ const t=[...byG.values()].sort((a,b)=>b.s-a.s)[0]; return t?`${pct(t.s,s)}% came from ${esc(t.k)}, so Topaz depends on one source`:""; })()}; variants: ${[...byI].sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${v}`).join(", ")}; no bibit item in the export.`].filter(Boolean)};
}
// LTV from the B2C LTV export, turned into profit with the margin (ROI) and set against the cost to acquire a farmer.
const ACQ_CAC=3000, ACQ_ROI=0.02;  // cost per acquired farmer (Rp) and return on GMV, as given by the user
function acqLtvSpec(Q,pre){
  const V=Q.ltv; if(!V||!V.registered) return null;
  const rate=V.customers/V.registered, perCust=V.gmv/(V.customers||1), lp=V.ltvGmv*ACQ_ROI, ratio=lp/ACQ_CAC, cacBuyer=ACQ_CAC/(rate||1), pBuyer=perCust*ACQ_ROI;
  const verdict=r=>r>=3?"Good (3×+)":r>=1?"Thin: pays back, little margin":"Bad: loses money";
  const kp=[{v:`Rp${nf.format(Math.round(V.ltvGmv))}`,u:"",l:`LTV in GMV per registered farmer (B2C GMV ÷ ${nf.format(V.registered)} farmers)`,hot:true},
    {v:`Rp${nf.format(Math.round(lp))}`,u:"",l:`LTV in profit at ${(ACQ_ROI*100).toFixed(0)}% ROI on GMV`},
    {v:`Rp${nf.format(ACQ_CAC)}`,u:"",l:`cost to acquire one farmer today`},
    {v:`${ratio.toFixed(1)}×`,u:"",l:`LTV ÷ CAC at ${(ACQ_ROI*100).toFixed(0)}% ROI: ${verdict(ratio).toLowerCase()}`}];
  const rows=[0.01,0.02,0.03,0.05].map(m=>{ const x=V.ltvGmv*m/ACQ_CAC; return [{v:`${(m*100).toFixed(0)}%`,bold:m===ACQ_ROI},{v:`Rp${nf.format(Math.round(V.ltvGmv*m))}`,bold:m===ACQ_ROI},{v:`${x.toFixed(1)}×`,bold:m===ACQ_ROI},`Rp${nf.format(Math.round(V.ltvGmv*m))}`,{v:verdict(x),bold:m===ACQ_ROI}]; });
  const rowsB=[["Farmers who ever bought",`${nf.format(V.customers)} of ${nf.format(V.registered)} (${(rate*100).toFixed(2)}%)`],["GMV per buyer",rp(perCust)],[`Profit per buyer at ${(ACQ_ROI*100).toFixed(0)}%`,{v:rp(pBuyer),bold:true}],["Cost to get one buyer",{v:rp(cacBuyer),bold:true},],["Profit ÷ cost per buyer",{v:`${(pBuyer/cacBuyer).toFixed(1)}×`,bold:true}]];
  return {kicker:pre+"LTV · what a new farmer is worth",
    title:`At ${(ACQ_ROI*100).toFixed(0)}% ROI a farmer returns Rp${nf.format(Math.round(lp))} on a Rp${nf.format(ACQ_CAC)} acquisition cost: ${ratio.toFixed(1)}× (${ratio>=3?"good":ratio>=1?"thin":"bad"})`,
    rows:[{h:84,cards:[{kpiRow:kp}]},{cards:[
      {w:1.15,title:"LTV vs acquisition cost at different ROI",sub:`ROI = profit as % of GMV; CAC Rp${nf.format(ACQ_CAC)} per farmer; max CAC = break-even`,table:{dense:true,colW:[12,22,16,22,28],head:["ROI","LTV profit","LTV ÷ CAC","Max CAC","Verdict"],align:["l","r","r","r","l"],rows}},
      {w:1,title:"Per buyer: where the value sits",sub:"Only buyers create value; the cost is spread over every farmer acquired",table:{dense:true,colW:[55,45],head:["",""],align:["l","r"],rows:rowsB}}]}],
    notes:[`<b>${ratio>=3?"Good":ratio>=1?"Thin":"Bad"}:</b> at ${(ACQ_ROI*100).toFixed(0)}% ROI each farmer returns ${ratio.toFixed(1)}× its Rp${nf.format(ACQ_CAC)} cost; a 3× LTV ÷ CAC is the usual healthy bar.`,
      `<b>Risk:</b> the margin for error is small; below ${(ACQ_CAC/V.ltvGmv*100).toFixed(1)}% ROI, or above Rp${nf.format(Math.round(lp))} CAC, acquisition loses money. Only ${(rate*100).toFixed(2)}% of farmers ever buy, so the buyer rate drives LTV.`,
      `<b>Note:</b> average, not median (the median farmer is Rp0)${V.net>V.gmv?`; net sales (${rp(V.net)}) is above GMV in the export, check it`:""}.`]};
}
// The analysis under "Channels last week": which channels added the most users, grew fastest, fell most.
function acqChannelNotes(Q){
  const L=Q.L, P=Q.P; if(!P) return [];
  const keys=Q.srcs.filter(k=>(L.src.get(k)||0)||P.src.get(k)), ch=keys.map(k=>{ const l=L.src.get(k)||0, p=P.src.get(k)||0; return {k,l,p,d:l-p,r:p?(l-p)/p:null}; });
  const real=ch.filter(c=>!isBulk(c.k)), byN=real.filter(c=>c.d>0).sort((a,b)=>b.d-a.d), byR=real.filter(c=>c.d>0&&c.p>=5).sort((a,b)=>b.r-a.r), fresh=real.filter(c=>!c.p&&c.l), dn=real.filter(c=>c.d<0).sort((a,b)=>a.d-b.d);
  const f=c=>`${c.k} ${nf.format(c.p)} → ${nf.format(c.l)}`, bulk=ch.filter(c=>isBulk(c.k)&&(c.l||c.p)), inj=bulk.reduce((t,c)=>({p:t.p+c.p,l:t.l+c.l}),{p:0,l:0});
  const cm=k=>[...new Set([...(L.campAll||new Map()).keys(),...(P.campAll||new Map()).keys()])].filter(x=>x.endsWith("|"+k)).map(x=>({k:x.split("|")[0],p:P.campAll.get(x)||0,l:L.campAll.get(x)||0})).filter(x=>x.p>=100||x.l>=100);
  const dnC=dn[0]&&cm(dn[0].k).sort((a,b)=>(a.l-a.p)-(b.l-b.p))[0];
  const d=L.total-P.total, ex=spc(L.total-inj.l,P.total-inj.p);
  return [`<b>${d<0?"Bad":"Good"}:</b> total ${sg(d)} (${spc(L.total,P.total)}) on the week before${dn[0]?`. ${dn[0].k} ${sg(dn[0].d)}${dnC?`, mostly “${esc(dnC.k)}” ${nf.format(dnC.p)} → ${nf.format(dnC.l)}`:""}`:""}.`,
    byN[0]&&`<b>Good:</b> ${byN.slice(0,3).map(c=>`${c.k} ${sg(c.d)}`).join(", ")}${byR[0]?`; fastest ${byR[0].k} +${Math.round(byR[0].r*100)}%`:""}${fresh.length?`; new: ${fresh.map(c=>c.k).join(", ")}`:""}.`,
    (()=>{ const z=ch.filter(c=>!c.l&&c.p).sort((a,b)=>b.p-a.p); return z.length?`<b>Bad:</b> no users last week from ${z.slice(0,2).map(c=>`${c.k} (${c.p} before)`).join(", ")}${z.length>2?` and ${z.length-2} more`:""}.`:null; })()].filter(Boolean);
}
// The big picture behind the weekly numbers, for the narrative yellow boxes: weeks with and without Google Ads, and how
// Other channel moved with the volume of social media posts.
function acqFacts(Q){
  const W=Q.weeks, L=Q.L, g=(w,k)=>w.src.get(k)||0, bulk=w=>[...w.src].filter(([k])=>isBulk(k)).reduce((t,[,v])=>t+v,0), app=w=>w.total-bulk(w);
  const ga=w=>g(w,"Google Ads"), org=w=>g(w,"Other channel"), avg=(a,f)=>a.length?a.reduce((t,w)=>t+f(w),0)/a.length:0;
  const adsW=W.filter(w=>ga(w)>=100), lastAds=adsW.length?adsW[adsW.length-1]:null, after=lastAds?W.filter(w=>w.w>lastAds.w):[];
  const posts=(typeof ORGANIC_CONTENT!=="undefined"?ORGANIC_CONTENT:[]).map(c=>({...c,t:+new Date(c.date+"T12:00:00")})).filter(c=>isFinite(c.t)&&c.views>0);
  const soc=w=>{ const p=posts.filter(c=>c.t>=w.w&&c.t<w.w+7*864e5); return {n:p.length,v:p.reduce((t,c)=>t+c.views,0)}; };
  const orgPeak=W.reduce((m,w)=>org(w)>org(m)?w:m,W[0]), socW=W.map(w=>({w,...soc(w)}));
  const R=Q.rawRows||[], rw=w=>R.filter(r=>r.w===w.w), buy=w=>rw(w).filter(r=>r.salesH7>0).length, tpz=w=>rw(w).filter(r=>r.benihH7>0).length, sal=w=>rw(w).reduce((t,r)=>t+(r.salesH7||0),0);
  const big=w=>rw(w).filter(r=>r.ha>=50), bigAds=adsW.reduce((t,w)=>t+big(w).length,0), bigAdsGa=adsW.reduce((t,w)=>t+big(w).filter(r=>r.src==="Google Ads").length,0);
  const farm=w=>{ const a=rw(w).filter(r=>!isBulk(r.src)); return a.length?a.filter(r=>r.hasFarm).length/a.length:0; };
  const rng=(a,f)=>{ const v=a.map(f); return v.length?(Math.min(...v)===Math.max(...v)?`${Math.min(...v)}`:`${Math.min(...v)}–${Math.max(...v)}`):"–"; };
  return {W,L,ga,org,app,avg,adsW,after,lastAds,soc,socW,orgPeak,
    adsApp:avg(adsW,app), afterApp:avg(after,app), adsGa:avg(adsW,ga), afterGa:avg(after,ga), adsOrg:avg(adsW,org), afterOrg:avg(after,org),
    bestApp:W.reduce((m,w)=>Math.max(m,app(w)),0), span:a=>a.length?`${a[0].short}–${a[a.length-1].short}`:"–",
    buy,tpz,sal,big,bigAds,bigAdsGa,farm,rng, adsBuy:avg(adsW,buy), afterBuy:avg(after,buy), adsTpz:avg(adsW,tpz), afterTpz:avg(after,tpz), adsBig:avg(adsW,w=>big(w).length), afterBig:avg(after,w=>big(w).length),
    gaShareAds:adsW.length?adsW.reduce((t,w)=>t+ga(w),0)/adsW.reduce((t,w)=>t+w.total,0):0};
}
// Yellow-box narrative per slide: the big picture (ads vs no ads, what posts can and can't do), not week-vs-week counts.
// Returns null when the pattern is not in the data, so the slide keeps its own notes.
function acqNarr(Q,topic){
  const F=acqFacts(Q), L=Q.L, R=v=>nf.format(Math.round(v)), k=v=>v>=1000?`${(Math.round(v/100)/10).toFixed(1).replace(/\.0$/,"")}K`:nf.format(Math.round(v));
  const ads=F.adsW.length&&F.after.length&&F.afterGa<F.adsGa/2, two=acqSocial2w(Q), tv=two.reduce((t,c)=>t+c.views,0), lastS=F.socW[F.socW.length-1];
  const sp=`${F.span(F.adsW)}`, open=(Q.rawRows||[]).filter(r=>r.w===L.w&&r.jd&&dayN(r.jd,Q.lastDate)<7).length;
  if(!ads) return null;
  const N={
    channels:[`<b>Google Ads was the volume channel and nothing replaced it:</b> ${pct(F.gaShareAds,1)}% of new farmers while it ran (${sp}), ${pct(F.ga(L),L.total)}% last week; Other channel's ${pct(F.org(L),L.total)}% only looks big.`,
      (()=>{ const a=F.after.map(F.org), down=a.every((v,i)=>!i||v<a[i-1]); return down&&a.length>1?`<b>Without ads, Other channel slides week after week:</b> ${a.map(R).join(" → ")} since ${F.after[0].short}; it does not hold steady on its own.`:null; })(),
      `<b>Social media helps but can't carry it:</b> ${two.length?`${two.length} post${two.length===1?"":"s"} in 2 weeks (${k(tv)} views)`:"no post in 2 weeks"} vs ${F.orgPeak?F.socW.find(x=>x.w===F.orgPeak).n:0} in the peak week; add a UTM to each post to see which one brings farmers.`],
    buyers:[`<b>Ads brought buyers, not just sign-ups:</b> while Google Ads ran, about ${R(F.adsBuy)} new users a week bought within 7 days (${R(F.adsTpz)} of them Topaz); since ads stopped, about ${R(F.afterBuy)} a week and ${F.afterTpz<1?"almost no":R(F.afterTpz)} Topaz buyers.`,
      (()=>{ const T=acqBuyStats(Q); if(!T||!T.n) return null; const b=[...T.B].sort((x,y)=>y.salesH7-x.salesH7)[0]; return b&&b.salesH7/T.sales>=.5?`<b>Sales now hang on single orders:</b> one buyer is ${pct(b.salesH7,T.sales)}% of last week's ${rp(T.sales)}, so the weekly total swings on one farmer rather than a steady flow.`:null; })(),
      `<b>What to do:</b> restart Google Ads on the campaigns that sold Topaz, and call last week's buyers to keep their next order in the app${open?` (H+7 is still open for ${R(open)} users who joined after ${fds(new Date(Q.lastDate-7*864e5))})`:""}.`],
    other:[`<b>Other channel is not a fixed baseline; it moves with ads and posting.</b> It peaked at ${R(F.org(F.orgPeak))} in the week of ${F.orgPeak.short} (${F.socW.find(x=>x.w===F.orgPeak).n} posts, still with ads) and has slid every week since to ${R(F.org(L))}, as ads stopped and posting fell to ${lastS.n} a week.`,
      `<b>KOL and Petani Juara posts get views (${k(tv)} in the last 2 weeks) but not enough farmers on their own:</b> even the best organic week covered ${Math.round(F.org(F.orgPeak)/(Q.target&&Q.target.weekly||F.org(F.orgPeak))*100)}% of the weekly target.`,
      `<b>What to do:</b> post every week with a UTM link on each post, so we can see which account and format actually brings farmers, and pair posting with ads rather than replacing them.`],
    topaz:[`<b>Topaz buyers came with the ads:</b> about ${R(F.adsTpz)} new accounts a week (up to ${Math.max(...F.adsW.map(F.tpz))}) bought Topaz within 7 days while Google Ads ran (${sp}); since ads stopped it has been ${F.rng(F.after,F.tpz)} a week.`,
      `<b>Topaz demand from new users depends on paid acquisition:</b> organic users and bulk-added users (Toko Sawit, TYE) have not bought Topaz in their first week, so without ads the Topaz pipeline from new accounts is close to empty.`,
      `<b>What to do:</b> restart the Topaz ads and follow up the bulk-added Topaz users in the app${open?`; H+7 is still open for ${R(open)} users, so a buyer may still come`:""}.`],
    topazutm:(()=>{ const inj=[...L.src].filter(([x])=>isBulk(x)&&/topaz/i.test(x)).reduce((t,[,v])=>t+v,0), tz=[...L.src].filter(([x])=>/topaz/i.test(x)&&!isBulk(x)).reduce((t,[,v])=>t+v,0), tye=[...L.src].find(([x])=>/from tye/i.test(x));
      return [`<b>Topaz pulls very few new users into the app on its own:</b> ${R(tz)} user${tz===1?"":"s"} joined through Topaz last week; Topaz buyers among new users came with Google Ads, not from the Topaz page.`,
        inj&&`<b>Last week's Topaz number is a batch, not demand:</b> ${R(inj)} of the Topaz users were added in bulk${tye?` (${R(tye[1])} from TYE in one batch)`:""}, none with a farm or an order yet, so they are a follow-up list rather than acquisition.`,
        `<b>What to do:</b> call the bulk-added Topaz buyers so they add a farm and place their next Topaz order in the app; that is where Topaz can add users, while ads bring the new ones.`]; })(),
    profile:[`<b>The drop is in volume, not quality:</b> ${F.rng(F.W,w=>Math.round(F.farm(w)*100))}% of app users add a farm every week, with or without ads, so fewer new users simply means fewer farms, hectares and orders.`,
      L.ordered!=null&&`<b>Orders follow the volume:</b> ${R(L.ordered)} of ${R(L.total)} new users have ordered so far${open?`; the 7-day window is still open for ${R(open)} of them`:""}.`],
    big:[F.bigAds&&`<b>Large farmers came ${F.bigAdsGa/F.bigAds>=.6?"mostly":"to a large part"} through Google Ads:</b> ${F.bigAdsGa} of the ${F.bigAds} users with 50+ ha who joined while ads ran (${sp}) came from ads; since ads stopped about ${R(F.afterBig)} a week join (${L&&F.big(L).length} last week), vs ${R(F.adsBig)} a week while ads ran.`,
      `<b>Restarting ads is the fastest way to bring large farmers back;</b> meanwhile the plantation team should call each 50+ ha user this week (hectares are as entered and not yet validated).`],
  };
  const out=(N[topic]||[]).filter(Boolean); return out.length?out:null;
}
// "Users per week, by channel": stacked columns, channels under 3% of all users folded into "Smaller sources".
function acqWeeklyChart(Q,w=1){ const W=Q.weeks, {med:avg}=acqPrior(Q);
  return {w,title:"Users per week, by channel",sub:`Complete weeks; median ${avg!=null?nf.format(Math.round(avg)):"–"}`,
    chart:{type:"column",stacked:true,cats:W.map(w=>w.short),series:(()=>{ const ks=Q.srcs.filter(k=>W.some(w=>w.src.get(k))), tot=k=>W.reduce((t,w)=>t+(w.src.get(k)||0),0), big=ks.filter(k=>tot(k)>=W.reduce((t,w)=>t+w.total,0)*.03), small=ks.filter(k=>!big.includes(k));
      return [...big.map((k,i)=>({name:srcShort(k),color:srcC(k,i),values:W.map(w=>w.src.get(k)||0)})),...(small.length?[{name:"Smaller sources",color:"#C9CFC2",values:W.map(w=>small.reduce((t,k)=>t+(w.src.get(k)||0),0))}]:[])]; })(),lblH:24}}; }
// Channels breakdown and successful content format: the channel chart and table, the social media posts of the last
// 2 weeks, and which content format (activity in organic-content.json) gets the most views per post.
function acqChannelFormatSpec(Q,pre){
  const L=Q.L, P=Q.P, kv=v=>v>=1000?`${(Math.round(v/100)/10).toFixed(1).replace(/\.0$/,"")}K`:nf.format(v), chk=socialChecked();
  const two=acqSocial2w(Q), posts=[...(two.length?two:acqSocialLatest(Q).posts)].sort((a,b)=>b.views-a.views).slice(0,3);
  const oth=L.src.get("Other channel")||0, othP=P?P.src.get("Other channel")||0:0, ch=[...L.src].filter(([k,v])=>v&&!isBulk(k)).sort((a,b)=>b[1]-a[1]), lead=ch[0];
  const postCard={w:1,title:two.length?"Social media, last 2 weeks":"Social media, latest posts",sub:`No UTM: counted under Other channel${chk?`; views as of ${fds(chk)}`:""}`,table:{dense:true,colW:[14,30,20,18,18],head:["Date","Account","Activity","Platform","Views"],align:["l","l","l","l","r"],
    rows:posts.length?posts.map(c=>[fds(new Date(c.t)),`@${c.account}`,c.activity||"–",c.platform||"–",{v:kv(c.views),bold:true}]):[["No post listed","","","",""]]}};
  const notes=[lead&&`<b>Channels:</b> ${lead[0]} brought the most new farmers (${nf.format(lead[1])}, ${pct(lead[1],L.total)}%)${/other channel/i.test(lead[0])&&P?`, ${oth>=othP?"up":"down"} from ${nf.format(othP)} the week before`:""}; paid channels together brought ${nf.format(ch.filter(([k])=>/google ads|meta|identified/i.test(k)).reduce((t,[,v])=>t+v,0))}.`,
    posts.length&&`<b>Social media:</b> ${two.length?`${two.length} post${two.length===1?"":"s"} in the last 2 weeks, ${kv(two.reduce((t,c)=>t+c.views,0))} views in all`:"no post in the last 2 weeks"}; these might help Other channel / organic, but without a UTM the link can't be traced.`].filter(Boolean);
  const nn=acqNarr(Q,"channels")||notes;
  return {kicker:pre+"Acquisition · channels breakdown and content",notesH:26+18*nn.reduce((t,n)=>t+Math.ceil(String(n).replace(/<[^>]+>/g,"").length/180),0),
    title:"Channels breakdown and successful content format",
    rows:[{cards:[acqWeeklyChart(Q,1.05),acqChannelTable(Q)]},{h:94+22*Math.max(1,posts.length),cards:[postCard]}],
    notes:nn};
}
function acqOverviewSpec(Q,pre){
  const L=Q.L, P=Q.P, W=Q.weeks, {weeks:pr,med:avg}=acqPrior(Q), d=P?L.total-P.total:0;
  const own=L.roles?.get("Estate owner")||0, ownP=P?.roles?.get("Estate owner")||0, chs=[...L.src].filter(([,v])=>v).sort((a,b)=>b[1]-a[1]);
  const T=Q.target;
  const tCards=T&&T.weekly?[
    {w:1,title:"Weekly acquisition vs target",sub:`Target = ${nf.format(T.gap)} farmers still needed to reach ${nf.format(T.target)}, divided by 52 weeks`,table:{dense:true,colW:[16,16,22,46],head:["Last week","Target","Achievement","WoW"],align:["r","r","r","r"],rows:[[{v:nf.format(L.total),bold:true},nf.format(T.weekly),{v:`${(L.total/T.weekly*100).toFixed(1)}%`,bold:true},P?{v:`${spc(L.total,P.total)} (${L.total>=P.total?"added":"down"} ${nf.format(Math.abs(L.total-P.total))} users)`,bold:true}:"–"]]}}]:null;
  // social media that might boost Other channel (named in the yellow box; no room for a third table): posts of the last 2 weeks, else the newest week with posts; best post per account
  const socAll=(()=>{ const two=acqSocial2w(Q), sl=two.length?{posts:two,recent:true}:{...acqSocialLatest(Q),recent:false}, best=new Map(); sl.posts.forEach(c=>{ const o=best.get(c.account); if(!o||c.views>o.views) best.set(c.account,c); }); return {...sl,top:[...best.values()].sort((a,b)=>b.views-a.views)}; })();
  const chk=socialChecked(), fdl=d=>`${d.getDate()} ${d.toLocaleString("en",{month:"short"})} ${d.getFullYear()}`;
  // the story of the week, in sentences: pace vs target, what drove the change, what carried the week, what is not real growth
  const story=(()=>{ const out=[], F=acqFacts(Q), k=v=>v>=1000?`${(Math.round(v/100)/10).toFixed(1).replace(/\.0$/,"")}K`:nf.format(Math.round(v)), R=v=>nf.format(Math.round(v));
    if(F.adsW.length&&F.after.length&&F.afterGa<F.adsGa/2) out.push(`<b>Without Google Ads, acquisition has halved:</b> ~${R(F.adsApp)} new farmers a week while ads ran (${F.span(F.adsW)}) vs ~${R(F.afterApp)} since ads fell to ~${R(F.afterGa)} a week; nothing has filled the gap.`);
    else if(F.adsW.length&&!F.after.length) out.push(`<b>Google Ads is still the volume engine:</b> ${R(F.ga(L))} farmers from ads last week, ${pct(F.ga(L),L.total)}% of the total; any pause in ads shows straight away in the weekly number.`);
    if(P&&L.total>P.total&&F.app(L)<F.app(P)){ const b=[...L.src].filter(([x,v])=>isBulk(x)&&v).sort((x,y)=>y[1]-x[1])[0]; if(b) out.unshift(`<b>Why it rose:</b> ${nf.format(b[1])} of last week's farmers came from utm ${b[0]}${(()=>{ const d=(Q.rawRows||[]).filter(r=>r.w===L.w&&r.src===b[0]&&r.jd).map(r=>fds(r.jd)), m=new Map(); d.forEach(x=>m.set(x,(m.get(x)||0)+1)); const t=[...m].sort((x,y)=>y[1]-x[1])[0]; return t&&t[1]>=b[1]*.6?` (${t[1]} of them on ${t[0]})`:""; })()}; without it, new farmers fell again (${R(F.app(P))} → ${R(F.app(L))}).`); }
    const pk=F.socW.find(x=>x.w===F.orgPeak), lastS=F.socW[F.socW.length-1];
    if(pk&&pk.n&&F.org(L)<F.org(F.orgPeak)) out.push(`<b>KOL / Petani Juara posts help but can't carry it alone:</b> Other channel peaked at ${R(F.org(F.orgPeak))} in the week of ${F.orgPeak.short} (${pk.n} posts, ${k(pk.v)} views), then slid to ${R(F.org(L))} as posts fell to ${lastS.n} a week.`);
    if(T&&T.weekly&&!/Why it rose/.test(out[0]||"")){ out.push(`<b>The target needs a step change:</b> even the best week (${R(F.bestApp)}) was ${Math.round(F.bestApp/T.weekly*100)}% of the ${nf.format(T.weekly)} needed; ads would about double it, but the gap needs more budget and new channels.`); }
    if(socAll.top.length){ const by=new Map(); socAll.top.forEach(c=>{ const k=c.activity||c.platform||"Other"; if(!by.has(k)) by.set(k,[]); by.get(k).push(c); });
      const kv=v=>v>=1000?`${(Math.round(v/100)/10).toFixed(1).replace(/\.0$/,"")}K`:nf.format(v);
      out.push(`<b>Some top accounts on social media</b> that might help Other channel / organic ${socAll.recent?"that have been posted / live in the last 2 weeks":`(none in the last 2 weeks; latest posts: week of ${fds(new Date(socAll.week))})`}, per ${chk?fdl(chk):fdl(new Date())}:`);
      [...by].sort((a,b)=>b[1][0].views-a[1][0].views).forEach(([k,cs])=>out.push(`\u00a0\u00a0• <b>${esc(k)}:</b> ${cs.slice(0,4).map(c=>`@${esc(c.account)} (${kv(c.views)} views)`).join(", ")}`)); }
    return out; })();
  return {kicker:pre+"Acquisition · last week at a glance",notesH:24+18*story.reduce((t,n)=>t+Math.ceil(String(n).replace(/<[^>]+>/g,"").length/190),0),
    title:T&&T.weekly?`${nf.format(L.total)} farmers acquired last week${P?` (${spc(L.total,P.total)} WoW)`:""}, only ${(L.total/T.weekly*100).toFixed(1)}% of the ${nf.format(T.weekly)} weekly target`:`${nf.format(L.total)} users acquired last week: ${P?`${sg(d)} (${spc(L.total,P.total)}) vs the week before`:""}`,
    rows:[...(tCards?[{h:108,cards:tCards}]:[]),
      {cards:[acqWeeklyChart(Q),acqChannelTable(Q)]}],
    notes:story};

}
// Which channels worked: last week against the week before and the average week, with what the users did after joining.
function acqChannelSpec(Q,pre){
  const L=Q.L, P=Q.P, keys=Q.srcs.filter(k=>(L.src.get(k)||0)||(P&&P.src.get(k)));
  const ch=keys.map(k=>{ const l=L.src.get(k)||0, p=P?P.src.get(k)||0:0; return {k,l,p,d:l-p,r:p?(l-p)/p:null}; }).sort((x,y)=>y.l-x.l||y.p-x.p);
  const sh=v=>!v?"–":v/L.total<.005?"<1%":`${pct(v,L.total)}%`, chg=(d,p)=>`${sg(d)}${p?` (${d>=0?"+":"−"}${Math.abs(Math.round(d/p*100))}%)`:d?" (new)":""}`;
  const rows=ch.map(c=>[{v:c.k,bold:true},{v:nf.format(c.l),bold:true},sh(c.l),{v:chg(c.d,c.p),bold:c.d>0&&!isBulk(c.k)}]);
  rows.push([{v:"Total",bold:true},{v:nf.format(L.total),bold:true},"100%",{v:chg(L.total-P.total,P.total),bold:true}]);
  const real=ch.filter(c=>!isBulk(c.k)), byN=[...real].filter(c=>c.d>0).sort((a,b)=>b.d-a.d), byR=[...real].filter(c=>c.d>0&&c.p>=5).sort((a,b)=>b.r-a.r), fresh=real.filter(c=>!c.p&&c.l), dn=[...real].filter(c=>c.d<0).sort((a,b)=>a.d-b.d);
  // campaign names only for a campaign that brought 100+ users in a week (any utm source)
  const CMIN=100, cm=[...new Set([...(L.campAll||new Map()).keys(),...(P&&P.campAll||new Map()).keys()])].map(key=>{ const [k,src]=key.split("|"); return {k,src,l:L.campAll.get(key)||0,p:P&&P.campAll?P.campAll.get(key)||0:0}; }).map(o=>({...o,d:o.l-o.p}));
  const big=cm.filter(x=>x.l>=CMIN).sort((a,b)=>b.l-a.l), bigAny=cm.filter(x=>x.l>=CMIN||x.p>=CMIN);
  const rowsK=big.map(x=>[x.k,x.src,{v:nf.format(x.l),bold:true},`${pct(x.l,L.src.get(x.src)||1)}%`,chg(x.d,x.p)]);
  const dnC=dn[0]&&bigAny.filter(x=>x.src===dn[0].k&&x.d<0).sort((a,b)=>a.d-b.d)[0], upC=byN[0]&&bigAny.filter(x=>x.src===byN[0].k&&x.d>0).sort((a,b)=>b.d-a.d)[0];
  const bulk=ch.filter(c=>isBulk(c.k)&&(c.l||c.p)), f=c=>`${c.k} ${nf.format(c.p)} → ${nf.format(c.l)}`, topz=ch.find(c=>/purchasing\s*topaz/i.test(c.k)&&c.l);
  // social media posts dated last week (deck/src/organic-content.json): the 3 accounts with the most views, best post each
  const vBest=new Map(); (typeof ORGANIC_CONTENT!=="undefined"?ORGANIC_CONTENT:[]).forEach(c=>{ const x=+new Date(c.date+"T12:00:00"); if(!isFinite(x)||x<L.w||x>=L.w+7*864e5) return; const o=vBest.get(c.account); if(!o||c.views>o.views) vBest.set(c.account,c); });
  const vTop=[...vBest.values()].sort((a,b)=>b.views-a.views).slice(0,3), vrows=vTop.map(c=>[fds(new Date(c.date+"T12:00:00")),`@${c.account}`,c.activity||c.platform,{v:nf.format(c.views),bold:true}]);
  const campCard=big.length&&{title:`Campaigns, ${CMIN}+ users`,table:{colW:[38,20,12,11,19],head:["Campaign","Utm source","Last week","Share of source","Change vs week before"],align:["l","l","r","r","r"],rows:rowsK}};
  const vCard=vrows.length&&{title:`Social media last week${vrows.length>=3?": top 3 by views":""}`,table:{colW:[16,38,30,16],head:["Date","Account","Activity","Views"],align:["l","l","l","r"],rows:vrows}};
  const right=campCard&&vCard?{w:1,split:[{w:1,...campCard},{h:92+vrows.length*25,...vCard}]}:(campCard||vCard)?{w:1,...(campCard||vCard)}:null;
  return {kicker:pre+"Acquisition · which channels worked and who bought",
    title:(()=>{ const T=acqBuyStats(Q); if(!T||!T.n) return byN[0]?`${byN[0].k} added the most users (${sg(byN[0].d)})`:"No new user bought within 7 days"; const c=T.byCh[0];
      return `${T.n} new users bought ${rp(T.sales)} within 7 days; ${c.k} brought ${pct(c.s,T.sales)}% of it`; })(),
    rows:(()=>{ const T=acqBuyStats(Q); if(!T) return [{cards:[acqChannelTable(Q),right].filter(Boolean)}];
      const last=T.byDay[8]?9:Math.max(1,...T.byDay.slice(0,8).map((v,i)=>v?i+1:0));
      const kp=[{v:nf.format(T.n),u:`/${nf.format(L.total)}`,l:`users bought within 7 days of joining (${(T.n/L.total*100).toFixed(1)}%)`,hot:true},
        {v:rpParts(T.sales)[0],u:rpParts(T.sales)[1],l:`sales in their first 7 days (H+7), all items`},
        {v:`${pct(T.topaz,T.sales||1)}%`,u:"",l:`of it Topaz seed (${rp(T.topaz)})`},
        {v:nf.format(T.byDay[0]),u:"",l:`bought on the day they joined; ${nf.format(T.byDay.slice(1,8).reduce((a,b)=>a+b,0))} on H+1 to H+7`}];
      const days={w:.9,title:"When they bought",sub:"Users by day of their last order after joining",chart:{type:"column",cats:T.cats.slice(0,last),series:[{name:"Users",values:T.byDay.slice(0,last),colors:T.byDay.slice(0,last).map((v,i)=>i===0?CAT[0]:"#7FA36B")}],lblH:22}};
      const chT={w:1.1,title:"Buyers by channel",table:{colW:[44,24,32],head:["Channel","Bought","Sales"],align:["l","r","r"],rows:T.byCh.map(c=>[{v:c.k,bold:true},`${c.b} of ${nf.format(c.n)}`,{v:rp(c.s),bold:true}])}};
      const itT={w:1,title:"Items bought",table:{colW:[74,26],head:["Item","Users"],align:["l","r"],rows:T.items.slice(0,acqSocialLatest(Q).posts.length?4:6).map(x=>[x.k,{v:String(x.n),bold:true}])}};
      const camp=campCard&&{w:1,...campCard,table:{...campCard.table,colW:[46,18,36],head:["Campaign","Last week","Change"],align:["l","r","r"],rows:big.map(x=>[`${x.k} (${x.src})`,{v:nf.format(x.l),bold:true},acqChg(x.d,x.p)])}};
      const sl=acqSocialLatest(Q), socC=sl.posts.length&&{w:1.15,title:sl.thisWeek?"Social media last week":`Social media, week of ${fds(new Date(sl.week))}`,sub:"No UTM: counted under Other channel",table:{colW:[17,43,40],head:["Date","Account","Views"],align:["l","l","r"],rows:sl.posts.slice(0,3).map(c=>[fds(new Date(c.t)),`@${c.account}`,{v:nf.format(c.views),bold:true}])}};
      return [{h:84,cards:[{kpiRow:kp}]},{cards:[days,chT,itT,socC||camp].filter(Boolean)}]; })(),
    notes:acqNarr(Q,"buyers")||(()=>{ const T=acqBuyStats(Q), BP=P&&P.buyH7||[]; if(!T) return [!big.length&&cm.length&&`<b>Campaign names</b> are shown only for a campaign with ${CMIN}+ users in a week; none reached it last week.`].filter(Boolean);
      const conv=T.byCh.map(c=>({...c,r:c.n?c.b/c.n:0})).sort((a,b)=>b.r-a.r), d0=T.byDay[0], early=T.byDay.slice(0,4).reduce((a,b)=>a+b,0), topI=T.items[0];
      const camp=big[0]&&T.B.filter(r=>r.camp===big[0].k&&r.src===big[0].src), open=(Q.rawRows||[]).filter(r=>r.w===L.w&&r.jd&&dayN(r.jd,Q.lastDate)<7).length;
      const sP=(P&&P.buyH7||[]).reduce((t,r)=>t+r.salesH7,0);
      const up=!sP||T.sales>=sP;
      return [T.n&&`<b>${up?"Good":"Bad"}:</b> ${rp(T.sales)} in 7 days${sP?` vs ${rp(sP)} the week before (${up?"+":"−"}${Math.abs(Math.round((T.sales/sP-1)*100))}%)`:""}.`,
        T.n&&`<b>${early/T.n>=.7?"Good":"Watch"}:</b> ${d0} of ${T.n} bought on the join day, ${early===T.n?"all":early} by H+3${T.noDate?` (${T.noDate} without an order date)`:""}.`,
        `<b>Bad:</b> only ${T.n} of ${nf.format(L.total)} new users bought (${(T.n/L.total*100).toFixed(1)}%); best rates ${conv.slice(0,2).map(c=>`${c.k} ${c.b} of ${nf.format(c.n)}`).join(", ")}.`,
        (()=>{ const sl=acqSocialLatest(Q), so=sl.posts; return so.length?`<b>Social media:</b> ${so.length} post${so.length===1?"":"s"} ${sl.thisWeek?"last week":`in the week of ${fds(new Date(sl.week))}`} (top @${esc(so[0].account)}, ${nf.format(so[0].views)} views) might boost Other channel (${nf.format(L.src.get("Other channel")||0)} users last week); without a UTM the link can't be traced.`:null; })(),
        topI&&`<b>Watch:</b> ${T.topaz/(T.sales||1)>=.5?`${pct(T.topaz,T.sales||1)}% of the sales is Topaz, so one product carries it.`:(()=>{ const b=[...T.B].sort((a,b)=>b.salesH7-a.salesH7)[0]; return b&&b.salesH7/T.sales>=.5?`one buyer is ${pct(b.salesH7,T.sales)}% of the sales (${rp(b.salesH7)}), so the total swings on single orders.`:`Topaz is only ${pct(T.topaz,T.sales||1)}% of the sales.`; })()}${open?` H+7 still open for users who joined after ${fds(new Date(Q.lastDate-7*864e5))}.`:""}`].filter(Boolean); })()};
}
// When a table keeps an "Other" row, the note under it lists every campaign in it with its counts.
const otherNote=(rest,P,lab="campaigns")=>{ if(!rest.length) return null; const on=[...rest].filter(x=>x.l).sort((a,b)=>b.l-a.l||b.p-a.p), off=rest.filter(x=>!x.l);
  return `<b>Other ${rest.length} ${lab}${P?" (week before in brackets)":""}:</b> ${on.map(x=>`${esc(x.k)} ${nf.format(x.l)}${P?` (${nf.format(x.p)})`:""}`).join(", ")}${off.length?`${on.length?"; ":""}${off.length} more with none last week${P?` (${nf.format(off.reduce((a,x)=>a+x.p,0))} the week before)`:""}`:""}.`; };
// Identified Campaigns by campaign name, and Organic with the viral content of last week
function acqCampaignSpec(Q,pre){
  const L=Q.L, P=Q.P, W=Q.weeks, org=w=>w?w.src.get("Other channel")||0:0, end=L.w+7*864e5;
  const vc=(typeof ORGANIC_CONTENT!=="undefined"?ORGANIC_CONTENT:[]).filter(c=>{ const t=+new Date(c.date+"T12:00:00"); return t>=L.w-864e5&&t<end+2*864e5; }).sort((a,b)=>b.views-a.views);
  const vrows=vc.map(c=>[fds(new Date(c.date+"T12:00:00")),c.platform,`@${c.account}`,{v:nf.format(c.views),bold:true}]);
  return {kicker:pre+"Acquisition · Other channel",
    title:`Other channel brought ${nf.format(org(L))} farmers last week${P?` (${sg(org(L)-org(P))} on ${nf.format(org(P))})`:""}${vc.length?`; ${vc.length} viral post${vc.length===1?"":"s"} may have helped`:""}`,
    rows:[{cards:[
      {w:1,title:"Other channel farmers per week",sub:"Utm source Organic, shown as Other channel; last week in green",chart:{type:"column",cats:W.map(w=>w.short),series:[{name:"Other channel",values:W.map(w=>org(w)),colors:W.map((w,i)=>i===W.length-1?CAT[0]:"#A9B7A0")}],lblH:24}},
      {w:1.1,title:"Viral content that might boost Other channel acquisition",sub:"Posts dated last week, most views first",table:{colW:[18,20,38,24],head:["Date","Platform","Account","Views"],align:["l","l","l","r"],rows:vrows.length?vrows:[["No viral content listed","","",""]]}}]}],
    notes:[vc.length&&`<b>Note:</b> these posts have no UTM of their own, so the exact number of farmers they brought cannot be determined; they may explain part of the Organic ${P?`${sg(org(L)-org(P))} change`:"total"}.`].filter(Boolean)};
}
function acqNarrative(T){
  const Q=T[0].A.acq, L=Q.L, P=Q.P, d=P?L.total-P.total:0, top=Q.dSrc.filter(x=>x.d<0).sort((a,b)=>a.d-b.d)[0], ups=Q.dSrc.filter(x=>x.d>0).sort((a,b)=>b.d-a.d), extAll=Q.weeks.reduce((s,x)=>s+x.real,0);
  const D=Q.dutas, act=D.filter(x=>x.l), intD=D.filter(x=>x.internal), extD=D.filter(x=>!x.internal), lead=[...D].sort((a,b)=>b.tot-a.tot)[0];
  const topC=Q.camps[0], gainC=Q.camps[Q.camps.length-1], X={multi:false,acq:true,gaps:[],dates:Q.dates};
  X.preSpecs=[Q.weeks.length>1&&acqOverviewSpec(Q,""),Q.weeks.length>1&&acqChannelFormatSpec(Q,""),Q.P&&acqChannelSpec(Q,""),...(Q.P?acqCampaignWorkSpec(Q,""):[]),acqTopazUtmSpec(Q,""),Q.P&&acqTopazSpec(Q,""),acqLtvSpec(Q,"")].filter(Boolean); X.noSummary=true;
  X.eyebrow="Farmer Acquisition"; X.title=`Duta vs Non-Duta, ${L.label}`; X.period=`Week of ${L.label} ${new Date(L.w).getFullYear()}`; X.meta=P?`vs ${P.label}`:`${nf.format(L.total)} farmers`;
  X.headline=P?`${nf.format(L.total)} farmers joined last week, ${sg(d)} (${spc(L.total,P.total)}): ${nf.format(L.under)} through Dutas (${sg(L.under-P.under)}) and ${nf.format(L.non)} without (${sg(L.non-P.non)})`:`${nf.format(L.total)} farmers joined in the week of ${L.label}`;
  X.kpis=[{v:nf.format(L.total),u:"",l:`farmers registered ${L.label}${P?`, ${sg(d)} (${spc(L.total,P.total)}) on ${P.label}`:""}`,hot:true},
    {v:nf.format(L.non),u:"",l:`non-Duta${P?`: ${sg(L.non-P.non)} (${spc(L.non,P.non)}) on the week before`:""}`},
    {v:nf.format(L.under),u:"",l:`under a Duta${P?`: ${sg(L.under-P.under)} (${spc(L.under,P.under)}) on the week before`:""}`},
    {v:String(act.length),u:`/${D.length}`,l:`Dutas registered a farmer last week (${act.map(x=>x.k).join(", ")||"none"})`}];
  if(Q.profile&&L.big) X.kpis[3]={v:String(L.big.length),u:"",l:`users above 100 ha${P?` (${P.big.length} the week before)`:""}; ${pct(L.withFarm,L.total)}% added a farm`};
  const rise=d>=0, mv=rise?ups[0]:top, isIC=mv&&/identified\s*campaign/i.test(mv.k), mvC=!isIC?null:rise?[...Q.camps].reverse().find(x=>x.d>0):Q.camps.find(x=>x.d<0), mvC2=!isIC?null:rise?[...Q.camps].reverse().filter(x=>x.d>0)[1]:null;
  const own=L.roles?.get("Estate owner")||0, ag=L.roles?.get("Farmer & agent")||0, agP=P?.roles?.get("Farmer & agent")||0, odd=L.big?L.big.filter(userOdd).length:0;
  const provs=L.prov?[...L.prov].filter(([k])=>k):[], kal=k=>[...(k||new Map())].filter(([x])=>/kalimantan/i.test(x||"")).reduce((t,[,v])=>t+v,0);
  if(Q.profile) X.title=`Farmer Registrations, ${L.label}`;
  X.findings=[
    mv&&[`${mv.k} drove the ${rise?"rise":"drop"}`,`${mv.k} went ${nf.format(mv.p)} → ${nf.format(mv.l)} (${sg(mv.d)}), ${pct(Math.abs(mv.d),Math.max(1,Math.abs(d)))}% of the ${nf.format(Math.abs(d))} ${rise?"more":"fewer"} farmers.${(()=>{ const mx=Math.max(...L.days), i=L.days.indexOf(mx); return mx>=L.total*.35?` ${nf.format(mx)} (${pct(mx,L.total)}%) came on ${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i]} alone.`:""; })()}${L.bulk?` ${nf.format(L.bulk.n)} registered within one hour (${L.bulk.at}), ${pct(L.bulk.noCamp,L.bulk.n)}% with no campaign and ${pct(L.bulk.farm,L.bulk.n)}% with a farm: likely a bulk sign-up or import, not organic demand.`:""}${mvC?` “${mvC.k}” ${nf.format(mvC.p)} → ${nf.format(mvC.l)}${mvC2?`, “${mvC2.k}” ${nf.format(mvC2.p)} → ${nf.format(mvC2.l)}`:""}.`:""}`],
    P&&[L.under?`Dutas brought ${L.under}`:`No farmer came through a Duta`,`${nf.format(P.under)} → ${nf.format(L.under)} under a Duta (${(L.under/L.total*100).toFixed(1)}% of all).${(L.buyDay||[]).filter(c=>c.n).map(c=>` ${c.k}: ${c.n} farmer${c.n===1?"":"s"}, ${c.buyers?`${c.buyers} bought on the day they joined (${rp(c.sales)})`:"none bought on the day they joined"}.`).join("")} ${act.length} of ${D.length} Dutas registered a farmer last week${lead?`; ${lead.k} leads with ${lead.tot} in ${Q.weeks.length} weeks`:""}. ${intD.length} of the ${D.length} are internal team.`],
    Q.profile&&[`All farmers, ${own} estate owner${own===1?"":"s"}`,`${nf.format(L.total-own)} farmers${P?` (${nf.format(P.total-(P.roles?.get("Estate owner")||0))} the week before)`:""}; every role other than estate owner counts as a farmer. ${pct(L.withFarm,L.total)}% added a farm (median ${L.haMed!=null?haF(L.haMed):"–"} ha); ${nf.format(L.total-L.withFarm)} have no farm or location yet.`],
    Q.profile&&[`${L.big.length} users above 100 ha; Kalimantan grows`.replace("; Kalimantan grows",kal(L.prov)>kal(P?.prov)?"; Kalimantan grows":""),`${P?`${P.big.length} the week before (${sg(L.big.length-P.big.length)}). `:""}${provs.slice(0,2).map(([k,v])=>`${k} ${v}`).join(", ")} lead on location${kal(L.prov)?`; Kalimantan ${kal(P?.prov)} → ${kal(L.prov)}`:""}. Hectares are as entered by users, not yet validated.`],
    !Q.profile&&!rise&&ups.length&&[`Paid channels held up`,`${ups.map(x=>`${x.k} ${nf.format(x.p)} → ${nf.format(x.l)}`).join(", ")}; “${gainC.k}” added ${sg(gainC.d)} farmers.`],
    !Q.profile&&P&&[rise?`Last week is a new high`:`The week before was a peak`,`${nf.format(L.total)} farmers last week; ${Q.avg?`${spc(L.total,Q.avg)} on the ${Q.avgN}-week average of ${nf.format(Math.round(Q.avg))}`:""}, ${spc(L.total,Q.weeks[0].total)} on the week of ${Q.weeks[0].short}.`]].filter(Boolean).slice(0,4);
  X.bottom={p:rise?`${mv?mv.k:"Non-Duta"} carried the week: find what drove it and repeat it. Then get new users to add a farm, and get every Duta registering farmers each week.`:mv&&/injected/i.test(mv.k)?`The drop is the ${mv.k} batch (users added in bulk); without it farmers went ${nf.format(P.total-mv.p)} → ${nf.format(L.total-mv.l)}. Keep the channels that grew, get new users to add a farm, and get every Duta registering farmers each week.`:`Non-Duta channels bring ${pct(L.non,L.total)}% of farmers. Win back ${mv?mv.k.toLowerCase():"organic"} registrations, and get every Duta registering farmers each week.`,
    s:`Farmers counted by the week they registered.${Q.dropped?` The week of ${fds(new Date(Q.dropped.w))} is in progress and left out.`:""} Duta covers internal-team and external Dutas alike${Q.profile?"; estate owner = the ESTATE_OWNER role, every other role is a farmer; location = the user's first farm":""}.`};
  const idle=D.filter(x=>!x.l);
  X.actions=[
    Q.profile&&(()=>{ const pr=acqPrior(Q).weeks, av=k=>pr.length?pr.reduce((t,w)=>t+(w.src.get(k)||0),0)/pr.length:0, w=Q.dSrc.filter(x=>!isBulk(x.k)&&x.d>0&&x.l>av(x.k)*1.1).sort((a,b)=>b.d-a.d)[0], c=Q.camps.length?[...Q.camps].sort((a,b)=>b.l-a.l)[0]:null;
      return w&&{t:`Put more behind ${w.k}, the channel that worked`,d:`${w.k} went ${nf.format(w.p)} → ${nf.format(w.l)} (average week ${nf.format(Math.round(av(w.k)))})${/identified/i.test(w.k)&&c?`, led by “${c.k}” with ${nf.format(c.l)}`:""}. Keep its budget and content running, and check the cost per user before scaling.`,o:"",w:""}; })(),
    Q.profile&&(L.src.get("Other channel")||0)&&{t:"Tag social media posts with a UTM",d:`${nf.format(L.src.get("Other channel"))} users last week came through Other channel (utm source Organic), likely from social media activity. A UTM on each post shows which one brought them.`,o:"",w:""},
    mv&&!(rise&&Q.profile)&&(rise?{t:`Find out what drove ${mv.k} ${sg(mv.d)} and repeat it`,d:`${mv.k} went ${nf.format(mv.p)} → ${nf.format(mv.l)}${mvC?`, mostly “${mvC.k}” (${nf.format(mvC.p)} → ${nf.format(mvC.l)})`:""}. Check what happened that week (a broadcast, a post, an app release, a field event) and plan it again.`,o:"",w:""}
      :(/injected/i.test(mv.k)?{t:`Confirm the ${mv.k} batches and look at growth without them`,d:`${mv.k} (users added in bulk) went ${nf.format(mv.p)} → ${nf.format(mv.l)}, so the total fell. Without it, farmers went ${nf.format(P.total-mv.p)} → ${nf.format(L.total-mv.l)}. Agree when the next batch is due and report the total with and without it.`,o:"",w:""}
      :{t:`Find out why ${mv.k} fell ${sg(mv.d)}`,d:`${mv.k} went ${nf.format(mv.p)} → ${nf.format(mv.l)}${(()=>{ const c=[...new Set([...(L.campAll||new Map()).keys(),...(P&&P.campAll||new Map()).keys()])].filter(k=>k.endsWith("|"+mv.k)).map(k=>({k:k.split("|")[0],p:P.campAll.get(k)||0,l:L.campAll.get(k)||0})).filter(x=>x.p>=100||x.l>=100).sort((a,b)=>(a.l-a.p)-(b.l-b.p))[0]; return c?`, mostly “${c.k}” (${nf.format(c.p)} → ${nf.format(c.l)})`:mvC?`, mostly “${mvC.k}” (${nf.format(mvC.p)} → ${nf.format(mvC.l)})`:""; })()}. ${/google|meta|ads/i.test(mv.k)?"Check the campaign's budget, bids and status in the ads manager, and whether it was paused or capped.":`Check what drove the ${P?P.short:""} peak (a broadcast, a post, an app release) and repeat it.`}`,o:"",w:""})),
    Q.profile&&L.big.length&&{t:`Verify and call the ${L.big.length} users above 100 ha`,d:`They declared ${haF(L.big.reduce((t,r)=>t+r.ha,0))} ha between them; the area is as entered by the user and not yet validated. Confirm it on the call, then hand real estates to the plantation team.`,o:"",w:""},
    !Q.profile&&{t:"Set a weekly farmer target per Duta",d:`Dutas brought ${nf.format(L.under)} farmers last week${P?` (${nf.format(P.under)} the week before)`:""}. ${idle.length?`${idle.map(x=>x.k).join(", ")} registered none last week.`:""} Agree a weekly number per Duta and track it in this deck.`,o:"",w:""},
    !Q.profile&&{t:"Grow the external Duta network",d:`${intD.length} of the ${D.length} Dutas with farmers are internal team; external Dutas brought ${extAll} farmer${extAll===1?"":"s"} in ${Q.weeks.length} weeks. Recruit and activate external Dutas in the main areas.`,o:"",w:""},
    L.buyH7&&L.buyH7.length&&{t:`Call the ${L.buyH7.length} users who bought within 7 days`,d:`They spent ${rp(L.buyH7.reduce((t,r)=>t+r.salesH7,0))} in their first week, mostly Topaz seed. Ask how they found SawitPRO and offer the next order; use what they say to sharpen the ads.`,o:"",w:""},
    ...(L.buyDay||[]).filter(c=>c.n&&!c.buyers).map(c=>({t:`Follow up the ${c.n} ${c.k} farmer${c.n===1?"":"s"} who joined without buying`,d:`They joined through ${c.k} last week and spent Rp0 on the day they joined${c.sameMin?` (${c.sameMin.n} registered at ${c.sameMin.at})`:""}. Check what was offered that day and call them with an offer this week.`,o:"",w:""})),
    {t:"Make the phone number required at registration",d:`${pct(L.noPhone,L.total)}% of last week's farmers (${nf.format(L.noPhone)}) have no phone number, so they cannot be followed up by sales or a Duta.`,o:"",w:""},
    Q.profile&&{t:`Get ${nf.format(L.total-L.withFarm)} new users to add a farm`,d:`${pct(L.total-L.withFarm,L.total)}% of last week's users have no farm, so location and hectares are unknown. Prompt them in the app and on the first call.`,o:"",w:""}].filter(Boolean).slice(0,6);
  return X;
}
// Stock forecast: what the history says, the weekly plan, the weekly plan by SKU, where the stock goes and the plan by month and area.
const fcSpan=F=>`${fds(F.start)} – ${fds(F.end)} ${F.end.getFullYear()}`;
function forecastSpecs(F,pre){
  const S=[], H=F.hist, M=F.months, W=F.weeks, tgt=F.target, kgBest=F.bestKg, totMt=M.reduce((s,m)=>s+m.mt,0);
  const full=M.filter(m=>!m.partial), mMt=(full.length?full:M).reduce((s,m)=>s+m.mtMonth,0)/(full.length||M.length), wkMt=totMt/W.reduce((s,w)=>s+w.days,0)*7;
  const gB=v=>v>=1e9?`${(v/1e9).toFixed(1)}B`:`${Math.round(v/1e6)}M`, ord=F.hasOrderNo?"orders":"order lines";
  const histLab=h=>h.partial?`${h.label}\nto ${F.lastDate.getDate()}`:h.label, planLab=m=>m.partial?`${MON[m.m%12]}\n${m.range.split(" ")[0]}`:m.label.replace(" ","\n");
  const mixNote=M.some(m=>!m.seasonal)?`the last 4 months (${F.recentLabel})`:"", seaNote=M.some(m=>m.seasonal)?`the same month last season (${M.filter(m=>m.seasonal).map(m=>m.winLabel).join(", ")})`:"";
  // 1. What the target asks for
  S.push({kicker:pre+`Forecast · ${rp(tgt)} a month`,
    title:`${rp(tgt)} a month needs about ${mt0(mMt)} t of fertilizer a month${kgBest?`, ${(mMt*1000/kgBest.kg).toFixed(1)}× our best month (${mt0(kgBest.kg/1000)} t in ${kgBest.label})`:""}`,
    rows:[{h:84,cards:[{kpiRow:[
      {v:rpParts(tgt)[0],u:rpParts(tgt)[1],l:`monthly sales target used for the plan`,hot:true},
      {v:rpParts(F.best.gmv)[0],u:rpParts(F.best.gmv)[1],l:`best month in this data (${F.best.label}); target is ${(tgt/F.best.gmv).toFixed(1)}×`},
      {v:rpParts(F.avg)[0],u:rpParts(F.avg)[1],l:`average month, last ${F.avgN} full months; target is ${(tgt/F.avg).toFixed(1)}×`},
      {v:mt0(F.ordersNeeded),u:"",l:`${ord} a month at the ${F.recentLabel} average of ${rp(F.aov)} (${F.recentFullLabel}: ${Math.round(F.ordersPerMonth)} a month)`}]}]},
      {cards:[
        {w:1,title:"Sales by month vs the target",sub:`${F.fertShare<.999?"All products":"Fertilizer sales"}; ${histLab(H[H.length-1]).replace("\n"," ")} is partial`,chart:{type:"column",cats:[...H.map(histLab),"Target"],
          series:[{name:"Sales",values:[...H.map(h=>h.gmv),tgt],colors:[...H.map(h=>h.partial?"#B3BBAB":CAT[0]),CAT[1]]}],fmt:gB,lblH:30}},
        {w:1,title:"Fertilizer tonnes: history and the plan",sub:"Tonnes per month; plan in yellow",chart:{type:"column",cats:[...H.map(histLab),...M.map(planLab)],
          series:[{name:"Tonnes",values:[...H.map(h=>h.kg/1000),...M.map(m=>m.mt)],colors:[...H.map(h=>h.partial?"#B3BBAB":CAT[0]),...M.map(()=>CAT[1])]}],fmt:v=>mt0(v),lblH:30}}]}],
    notes:[
      `<b>Method:</b> the ${rp(tgt)} target is split by each area's share of fertilizer sales (${F.areas.map(a=>`${a} ${pct(F.share[a],1)}%`).join(", ")})${F.fertShare<.999?`; ${pct(F.fertShare,1)}% of sales is fertilizer`:""}${F.shipShare?` and ${(F.shipShare*100).toFixed(1)}% is shipping`:""}. Rupiah is turned into kg at the prices in “${esc(F.priceLabel.replace(/\.csv$/i,""))}”, with each area's product and price-tier mix from ${[mixNote,seaNote].filter(Boolean).join("; ")}. Part months are pro rata by day.`,
      F.priceMoves.length&&`<b>Prices today vs what we sold at (${F.recentLabel}):</b> ${esc(F.priceMoves.slice(0,4).map(x=>`${skuShort(x.name)} ${rp(x.was)} → ${rp(x.now)} a bag (${x.now>=x.was?"+":"−"}${Math.abs(Math.round((x.now/x.was-1)*100))}%)`).join("; "))}.`,
      (F.inf.n||F.unpriced.length)&&`<b>Data:</b> ${F.inf.n?`${F.inf.n} lines (${rp(F.inf.gmv)}) had no province and took the customer's province from other orders. `:""}${F.unpriced.length?`${F.unpriced.length} SKU${F.unpriced.length===1?" is":"s are"} not on the price list and use${F.unpriced.length===1?"s":""} the last selling price (${esc(F.unpriced.slice(0,3).map(skuShort).join(", "))}${F.unpriced.length>3?"…":""}).`:""}`
    ].filter(Boolean)});
  // 2. Weekly plan (the table asked for)
  const byOrd=(a,b)=>(b.ord||0)-(a.ord||0)||b.mt-a.mt;
  const skT=new Map(); W.forEach(w=>w.skus.forEach(x=>{ const o=skT.get(x.k)||{name:x.name,pack:x.pack,mt:0,bags:0,ord:x.ord}; o.mt+=x.mt; o.bags+=x.bags; skT.set(x.k,o); }));
  const topAll=[...skT.values()].sort((a,b)=>b.mt-a.mt);
  const wrows=W.map(w=>[{v:`W${w.n}`,bold:true},`${w.label}${w.days<7?` (${w.days} days)`:""}`,rp(w.target),{v:mt1(w.mt),bold:true},nf.format(w.skus.reduce((s,x)=>s+x.bags,0)),[...w.skus].sort(byOrd).slice(0,3).map(x=>`${skuShort(x.name)} ${nf.format(x.bags)}`).join(" · ")]);
  wrows.push([{v:"Total",bold:true},fcSpan(F),{v:rp(W.reduce((s,w)=>s+w.target,0)),bold:true},{v:mt1(W.reduce((s,w)=>s+w.mt,0)),bold:true},{v:nf.format(W.reduce((s,w)=>s+w.skus.reduce((a,x)=>a+x.bags,0),0)),bold:true},""]);
  S.push({kicker:pre+"Forecast · weekly stock plan",title:`${mt0(totMt)} MT from ${fds(F.start)} to ${fds(F.end)}: about ${mt0(wkMt)} MT a week for ${rp(tgt)} a month`,
    rows:[{cards:[{foot:`Weeks run Monday to Sunday; each month's plan is spread evenly over its days, so a short week needs less. Bags are rounded per week; the 3 most-ordered SKUs shown, in bags.`,
      table:{colW:[5,15,11,10,8,51],head:["Week","Dates","Target sales (IDR)","Stock (MT)","Bags","Most-ordered SKUs (bags)"],align:["l","l","r","r","r","l"],rows:wrows}}]}]});
  // 3. Weekly plan by SKU
  const ranked=[...topAll].sort(byOrd), topW=ranked.slice(0,12), topMt=topW.reduce((s,o)=>s+o.mt,0), wk=f=>W.map(w=>{ const v=w.skus.filter(f).reduce((s,x)=>s+x.mt,0); return v?mt1(v):"–"; });
  const srows=topW.map(o=>[skuShort(o.name),nf.format(o.ord||0),...wk(x=>x.name===o.name),{v:mt1(o.mt),bold:true},nf.format(o.bags)]);
  srows.push([{v:`Top ${topW.length} total`,bold:true},"",...W.map(w=>({v:mt1(w.skus.filter(x=>topW.some(o=>o.name===x.name)).reduce((s,x)=>s+x.mt,0)),bold:true})),{v:mt1(topMt),bold:true},{v:nf.format(topW.reduce((s,o)=>s+o.bags,0)),bold:true}]);
  S.push({kicker:pre+"Forecast · weekly plan by SKU",title:`The ${topW.length} most-ordered SKUs need ${mt0(topMt)} MT to ${fds(F.end)}, ${pct(topMt,totMt)}% of the plan; ${skuShort(topW[0].name)} leads with ${nf.format(topW[0].ord)} orders`,
    rows:[{cards:[{foot:`Ranked by number of ${F.hasOrderNo?"orders":"order lines"} for each SKU, ${F.hist[0].label}–${F.hist[F.hist.length-1].label}. MT per week, by Monday start date. The full plan is ${mt1(totMt)} MT over ${topAll.length} fertilizer SKUs.`,
      table:{colW:[22,6,...W.map(()=>5.6),7,7],head:["SKU",F.hasOrderNo?"Orders":"Lines",...W.map(w=>w.short),"Total MT","Bags"],align:["l","r",...W.map(()=>"r"),"r","r"],rows:srows}}]}]});
  // 4. Where the stock goes: tonnes by area per week, and the largest SKUs over the plan
  const ARC=[CAT[0],CAT[1],CAT[2]], topSk=ranked.slice(0,8), r0=M[M.length-1].rows[0];
  S.push({kicker:pre+"Forecast · where the stock goes",title:`${F.areas[0]} needs ${pct(F.share[F.areas[0]],1)}% of the stock; ${skuShort(topSk[0].name)}, the most-ordered SKU, is ${pct(topSk[0].mt,totMt)}% of the tonnes`,
    rows:[{cards:[
      {w:1.2,title:"Stock required by area, per week (MT)",sub:"Week starting Monday",chart:{type:"column",stacked:true,cats:W.map(w=>w.short),
        series:F.areas.map((a,i)=>({name:a,color:ARC[i],values:W.map(w=>w.areas[a]||0)})),fmt:v=>mt0(v),lblH:24}},
      {w:1,title:`Most-ordered SKUs: stock to ${fds(F.end)} (MT)`,sub:`By number of ${F.hasOrderNo?"orders":"order lines"}; orders in grey`,chart:{type:"hbar",items:topSk.map(o=>({k:skuShort(o.name),v:o.mt,r:`${nf.format(o.ord||0)} orders`})),fmt:v=>mt1(v)}}]}],
    notes:[
      M.some(m=>!m.seasonal)&&`<b>${andList(M.filter(m=>!m.seasonal).map(m=>MON[m.m%12]))} use the ${F.recentLabel} mix</b>${M.some(m=>m.seasonal)?"":" (the data has no same month last season)"}: ${rp(r0.vpk)}/kg in ${F.areas[0]}, so each Rp1B needs about ${mt0(1e9*F.fertShare*(1-F.shipShare)/r0.vpk/1000)} t.`,
      M.some(m=>m.seasonal)&&`<b>${andList(M.filter(m=>m.seasonal).map(m=>MON[m.m%12]))} follow last season</b> (${M.filter(m=>m.seasonal).map(m=>m.winLabel).join(", ")}).`,
      F.areas.slice(1).some(a=>F.share[a]<.05)&&`<b>Small areas are thin:</b> ${F.areas.filter(a=>F.share[a]<.05).map(a=>`${a} ${pct(F.share[a],1)}%`).join(", ")} of fertilizer sales, so their mix can swing with one or two customers.`].filter(Boolean)});
  // 5. Plan by month and area
  const rows=[]; M.forEach(m=>m.rows.forEach((r,i)=>{ const top=[...r.skus].sort((a,b)=>(b.ord||0)-(a.ord||0)).slice(0,2).map(x=>`${skuShort(x.name)} ${mt1(x.mt)}`).join(" · ");
    rows.push([i?"":{v:m.partial?`${m.range}`:m.label,bold:true},`${r.area}${r.note?"*":""}`,{v:`${mt1(r.mt)} MT: ${top}`},`${rp(r.target)}`,
      `${r.thin?"Full-history mix":`${m.winLabel.split(" ")[0]} mix, ${r.orders} lines`} · ${rp(r.vpk)}/kg${r.best&&r.best.mt?` · ${(r.mt/m.frac/r.best.mt).toFixed(1)}× best month`:""}`]); }));
  const notes=M[0].rows.filter(r=>r.note).map(r=>`*${r.area} ${r.note}.`);
  S.push({kicker:pre+"Forecast · stock plan by month and area",title:`Stock needed for ${rp(tgt)} a month: ${M.map(m=>`${mt0(m.mt)} MT in ${m.partial?m.range:MON[m.m%12]}`).join(", ")}`,
    rows:[{cards:[{foot:`${notes.join(" ")} Stock required = tonnes to sell at today's list prices, rounded to whole bags; part months pro rata by day.`,table:{colW:[9,12,40,11,28],head:["Month","Area (province)","Stock required (MT)","Target sales (IDR)","Description"],align:["l","l","l","l","l"],rows}}]}]});
  return S;
}
function teamSpecs(A,N,pre){
  if(A.acq) return acqSpecs(A.acq,pre);
  if(A.dop) return doSpecs(A.dop,pre);
  const S=[], O=A.orders, pl=(n,w)=>`${n} ${w}${n===1?"":"s"}`, rpM=v=>rp(v);
  if(A.forecast) return forecastSpecs(A.forecast,pre);  // a price list makes this a forecast deck: forecast slides only
  const NI={name:"Not interested",color:OUTC.lost}, WM={name:"Considering / prospect",color:OUTC.warm}, NS={name:"No status",color:OUTC.none};

  // Success story: every sale is a success. Who bought, where, what, how they ordered, and what the CRM adds.
  if(A.has.sales&&A.orders.length){
    const O=A.orders, tot=A.gmv||1, share=v=>Math.round(v/tot*100), sumG=os=>os.reduce((s,o)=>s+o.gmv,0);
    const regionOf=o=>o.lines[0].region||o.city||"Not recorded", catOf=o=>o.cats.length?o.cats.join(", "):(o.lines[0].family||"–");
    const crmOf=o=>(o.crm||[])[0], typeOf=o=>{ const r=o.lines[0].role, c=crmOf(o); return r?roleName(r):c&&(c.custType||c.userType)?(c.custType||c.userType):"Not recorded"; };
    const custOf=o=>o.hasStatus?(o.isNew?"New":"Repeat"):"Not recorded", viaOf=o=>o.app?appName(o.app):"Not recorded";
    const qtyTxt=o=>{ const m=new Map(); o.lines.forEach(l=>{ const k=prodShort(l.item)||shortItem(l.item); m.set(k,(m.get(k)||0)+(l.qty||0)); }); return [...m].map(([k,q])=>`${k}${q?` ×${nf.format(q)}`:""}`).join(", "); };
    const by=f=>{ const m=new Map(); O.forEach(o=>{ const k=f(o); if(!m.has(k)) m.set(k,[]); m.get(k).push(o); }); return [...m].map(([k,os])=>({k,os,g:sumG(os)})).sort((a,b)=>b.g-a.g); };
    const R=by(regionOf), Cg=by(catOf), Cu=by(custOf), V=by(viaOf), Ty=by(typeOf), PAL=[CAT[0],CAT[1],CAT[2],CAT[3],CAT[4],"#9AA593"];
    const seg=g=>g.map((x,i)=>({k:x.k,n:share(x.g),color:x.k==="Not recorded"?OUTC.none:PAL[i]||"#B3BBAB"}));
    const rows=[{label:"Customer",segs:seg(Cu)},{label:"Ordered via",segs:seg(V)},...(Ty.some(x=>x.k!=="Not recorded")?[{label:"User type",segs:seg(Ty)}]:[]),{label:"Product category",segs:seg(Cg.slice(0,5))}];
    const nw=Cu.find(x=>x.k==="New"), top=O[0], withCrm=O.filter(o=>o.crm), crmT=countBy(withCrm,o=>crmOf(o).channel||"–")[0], ST=A.stories||[], stX=ST.filter(x=>x.state==="missing");
    const notes=[
      Cg[0]&&`<b>${esc(Cg[0].k)} is ${share(Cg[0].g)}% of sales</b> from ${pl(Cg[0].os.length,"order")} (${esc(andList([...new Set(Cg[0].os.map(regionOf))].slice(0,3)))})${Cg[1]?`; then ${esc(Cg[1].k)} ${share(Cg[1].g)}%`:""}.`,
      nw&&`<b>${pl(nw.os.length,"order")} from new customers (${rp(nw.g)}):</b> ${esc(nw.os.slice(0,3).map(o=>`${qtyTxt(o)} in ${regionOf(o)}`).join("; "))}.`,
      V.length>1&&`<b>Ordered via:</b> ${esc(V.map(x=>`${x.k} ${pl(x.os.length,"order")} (${share(x.g)}%)`).join(", "))}.`,
      withCrm.length&&`<b>${pl(withCrm.length,"order")} came with a CRM engagement</b> (${rp(sumG(withCrm))})${crmT?`, mostly ${esc(lc(crmT[0]))}`:""}${A.wonPos&&A.wonPos.length?"; mobile-shop sales logged at checkout":""}.`,
    ].filter(Boolean);
    if(stX.length) notes.splice(1,0,`<b>Team put on CRM however sales not reflected yet:</b> ${esc(stX.map(x=>`${x.r.id}${x.r.potential?` (${rp(x.r.potential)})`:""}${x.r.product||x.r.purpose?`, ${prodShort(x.r.product)||x.r.purpose}`:""}`).join("; "))}.`);
    notes.splice(4);
    S.push({kicker:pre+"Success story · who bought and where",title:`${pl(O.length,"order")} from ${pl(A.customers,"customer")}: ${Cg[0]?`${Cg[0].k} is ${share(Cg[0].g)}% of sales`:""}${R[0]&&R[0].k!=="Not recorded"?`, ${R[0].k} ${share(R[0].g)}%`:""}`,
      rows:[{cards:[
        {w:1,title:"Sales by customer location",sub:"Regency or city; customers in grey",chart:{type:"hbar",items:R.slice(0,6).map(x=>({k:x.k,v:x.g,r:pl(new Set(x.os.map(o=>o.ph||o.nk||o.no)).size,"cust.")})),fmt:rpM}},
        {w:1.3,title:"Who the buyers are",sub:"Share of the week's sales, %",chart:{type:"stack100",rows}}]}],notes});
    // Which orders make the story: every order of Rp50M+ (else the top 3), customers with more than one invoice this
    // week, and CRM successes that came from an interesting source (ads, social media, referral...) rather than Toling.
    const ckey=o=>o.ph||o.nk||null, BIG=50e6, big=O.filter(o=>o.gmv>=BIG), main=(big.length?big:O.slice(0,3)).slice(0,6);
    const multi=(()=>{ const m=new Map(); O.forEach(o=>{ const k=ckey(o); if(k) (m.get(k)||m.set(k,[]).get(k)).push(o); }); return [...m.values()].filter(os=>os.length>=2).sort((a,b)=>sumG(b)-sumG(a)); })();
    const OUTL=/ads|iklan|tiktok|instagram|facebook|\bfb\b|social|sosmed|referral|referensi|rekomendasi|webinar|event|\blive\b|komunitas|group/i, srcTxt=r=>[r.source,r.channel,r.detail].filter(Boolean).join(" ");
    const hi=ST.filter(x=>x.state==="matched"&&x.orders.length&&OUTL.test(srcTxt(x.r))).sort((a,b)=>b.sales-a.sales);
    const srcLabel=r=>{ const t=srcTxt(r); const m=t.match(/tiktok|instagram|facebook|ads|iklan|social media|sosmed|referral|referensi|rekomendasi|webinar|event|live|komunitas/i); return m?({iklan:"Ads",sosmed:"Social media",referensi:"Referral",rekomendasi:"Referral"}[m[0].toLowerCase()]||m[0].replace(/^./,c=>c.toUpperCase())):(r.source||r.channel); };
    const story=new Map(), add=(key,os,why,crm)=>{ const x=story.get(key); if(x){ if(!x.why.includes(why)) x.why.push(why); if(crm&&!x.crm) x.crm=crm; return; } story.set(key,{os,why:[why],crm}); };
    main.forEach(o=>add(ckey(o)&&multi.some(os=>ckey(os[0])===ckey(o))?"c:"+ckey(o):"o:"+o.no,multi.find(os=>ckey(os[0])===ckey(o))||[o],o.gmv>=BIG?"Rp50M+ order":"Top 3 order"));
    multi.forEach(os=>add("c:"+ckey(os[0]),os,`${os.length} invoices this week`));
    hi.forEach(x=>{ const o=x.orders[0], k=ckey(o)&&multi.some(os=>ckey(os[0])===ckey(o))?"c:"+ckey(o):"o:"+o.no; add(k,story.get(k)?.os||x.orders,`CRM: from ${srcLabel(x.r)}`,x.r); });
    const SR=[...story.values()].slice(0,9), bigG=sumG(big);
    const title=[big.length?`${pl(big.length,"order")} of Rp50M+ (${rp(bigG)}, ${share(bigG)}% of sales)`:`No order reached Rp50M; the top 3 bring ${rp(sumG(main))} (${share(sumG(main))}%)`,
      multi.length&&`${pl(multi.length,"customer")} bought more than once (${rp(multi.reduce((s,os)=>s+sumG(os),0))})`,
      hi.length&&`${hi.length} CRM ${hi.length===1?"win":"wins"} from ${andList([...new Set(hi.map(x=>srcLabel(x.r)))])}`].filter(Boolean).join("; ");
    S.push({kicker:pre+"Success story · the orders",title,
      rows:[{cards:[{title:"The stories behind this week's sales",sub:"Rp50M+ orders (else the top 3), repeat buyers, CRM wins from ads, social media or referrals"+(O.some(o=>o.lines.some(l=>/^P[0-9a-f]{8}$/.test(l.phone||"")))?". Sample: names hidden":""),
        table:(()=>{ const anon=v=>/^P[0-9a-f]{8}$/.test(v||"")||/^Customer [0-9A-F]{5}$/.test(v||""), shown=v=>!v?"–":anon(v)?"Hidden (sample)":v;
          const hid=O.some(o=>o.lines.some(l=>anon(l.phone)||anon(l.name))), picOf=os=>[...new Set(os.flatMap(o=>o.lines.map(l=>l.pic)).filter(Boolean))].join(", ")||"–";
          const who=(os,c)=>{ const l=os.flatMap(o=>o.lines).find(x=>x.name||x.phone)||{}; c=c||crmOf(os[0])||{}; return [shown(l.name||c.name),...(hid?[]:[shown(l.phone||c.phone)])]; };
          return {colW:[13,11,12,...(hid?[]:[9]),10,9,9,16,8,6,11],head:["Why it's a story","Order(s)","Customer name",...(hid?[]:["Phone"]),"PIC","Location","Category","Products (qty)","Sales","Status","CRM / source"],
            align:["l","l","l",...(hid?[]:["l"]),"l","l","l","l","r","l","l"],
            rows:SR.map(x=>{ const os=x.os, o=os[0], c=x.crm||crmOf(o); return [{v:x.why.join(" · "),bold:true},os.map(y=>y.no).join(", "),...who(os,c),picOf(os),regionOf(o),[...new Set(os.map(catOf))].join(", "),os.map(qtyTxt).join("; "),rp(sumG(os)),custOf(o),c?[c.id,srcLabel(c)||c.channel].filter(Boolean).join(" · "):"–"]; })}; })()}]}],
      notes:[hi.length&&`<b>CRM wins worth telling:</b> ${esc(hi.slice(0,3).map(x=>`${x.r.id} (${x.r.pic||"–"}) from ${srcLabel(x.r)}${x.r.channel?` via ${lc(x.r.channel)}`:""}, ${rp(x.sales)}`).join("; "))}.`,
        multi.length&&`<b>Repeat buyers this week:</b> ${esc(multi.slice(0,3).map(os=>`${os.length} invoices, ${rp(sumG(os))} (${regionOf(os[0])})`).join("; "))}.`,
        `<b>PIC:</b> ${esc(A.byPic.slice(0,4).map(x=>`${x.p} ${rp(x.g)} (${pl(x.n,"order")})`).join(", "))}.`,
        A.partial.length&&`<b>${rp(A.outstanding||A.partial.reduce((s,o)=>s+o.gmv,0))} still to collect</b> on ${pl(A.partial.length,"partly paid order")}; ${A.openOrders.length} of ${O.length} orders are still open.`].filter(Boolean)});
  }

  // Sales: last week vs the week before
  if(A.wow){
    const W=A.wow, c=W.c, p=W.p, chg=(a,b)=>b?`${a>b?"▲":a<b?"▼":"="} ${Math.abs(Math.round((a-b)/b*100))}%`:"new", DW=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
    S.push({kicker:pre+"Sales last week · vs the week before",title:N.wowTitle,rows:[{h:84,cards:[{kpiRow:[
        {v:rpParts(c.gmv)[0],u:rpParts(c.gmv)[1],l:`Sales, ${chg(c.gmv,p.gmv)} from ${rp(p.gmv)}`,hot:true},{v:String(c.orders),u:"",l:`orders, ${chg(c.orders,p.orders)} from ${p.orders}`},
        {v:rpParts(c.aov)[0],u:rpParts(c.aov)[1],l:`average order, ${chg(c.aov,p.aov)} from ${rp(p.aov)}`},{v:String(c.customers),u:"",l:`customers, ${chg(c.customers,p.customers)} from ${p.customers}`}]}]},
      {cards:[
        {w:1,title:"Sales by day of week",sub:`Week of ${fds(W.start)} vs week of ${fds(W.prevStart)}`,chart:{type:"line",cats:DW,series:[{name:"Last week",color:CAT[0],values:DW.map((_,i)=>c.days.get(String(i))||0)},{name:"Week before",color:"#9AA593",values:DW.map((_,i)=>p.days.get(String(i))||0)}],fmt:rpM,show:[]}},
        {w:1.05,title:"Customer bridge",sub:"Lost, returning and new customers",chart:{type:"waterfall",fmt:rpM,lblH:40,steps:[{k:"Week before",v:p.gmv,total:true,color:"#8E9C84"},{k:`Lost\n${W.lost.n} cust.`,v:-W.lost.gmv},
          {k:`Both weeks\n${W.retained.n} cust.`,v:W.retained.cur-W.retained.prev},{k:`New\n${W.gained.n} cust.`,v:W.gained.gmv},{k:"Last week",v:c.gmv,total:true}]}},
        {w:1,title:"What moved sales",sub:"Change by product type; hover for both weeks",chart:{type:"diverge",items:W.family.slice(0,6).map(x=>({k:x.k,v:x.d,tip:`${rp(x.prev)} → ${rp(x.cur)}`})),fmt:rpM}}]}],notes:N.wowNotes});
  }

  // Sales trend over the months in the export
  if(A.trend){
    const T=A.trend, F=T.F, Z=T.Z, M=T.M, ns=T.stopped.length, chg=(a,b)=>b?`${a>b?"▲":a<b?"▼":"="} ${Math.abs(Math.round((a-b)/b*100))}%`:"new";
    const pk=T.weeks.indexOf(T.peakWeek), MC=M.length<=3?["#B3CC9F","#5E8C47","#274E13"].slice(3-M.length):RAMP.slice(0,M.length).reverse();
    S.push({kicker:pre+`Sales trend · ${T.label}`,title:N.trTitle,rows:[{h:84,cards:[{kpiRow:[
        {v:rpParts(Z.gmv)[0],u:rpParts(Z.gmv)[1],l:`${Z.label} sales, ${chg(Z.gmv,F.gmv)} from ${rp(F.gmv)} in ${F.label}`,hot:true},{v:String(Z.orders),u:"",l:`orders in ${Z.label}, ${chg(Z.orders,F.orders)} from ${F.orders}`},
        {v:String(Z.customers),u:"",l:`customers, ${chg(Z.customers,F.customers)} from ${F.customers}`},{v:rpParts(Z.aov)[0],u:rpParts(Z.aov)[1],l:`average order, ${chg(Z.aov,F.aov)} from ${rp(F.aov)}`}]}]},
      {cards:[
        {w:.95,title:"Sales by month",sub:ns?`${T.acc} that stopped ordering vs everyone else`:"Orders under each column",chart:{type:"column",stacked:true,cats:M.map(x=>`${x.label}\n${pl(x.orders,"order")}`),
          series:ns?[{name:"All other customers",color:CAT[0],values:T.rest},{name:`${T.acc} that stopped`,color:CAT[3],values:T.stopBy}]:[{name:"Sales",color:CAT[0],values:M.map(x=>x.gmv)}],fmt:rpM,lblH:40}},
        {w:1.3,title:"Sales by week",sub:`Monday–Sunday weeks; best week and the last week labelled`,chart:{type:"line",cats:T.weeks.map(w=>fds(w.d)),series:[{name:"Sales",color:CAT[0],values:T.weeks.map(w=>w.gmv)}],fmt:rpM,area:true,show:[...new Set([pk,T.weeks.length-1])],xEvery:2}}]}],notes:N.trNotes});
    if(T.vol){ const V=T.vol, oth=(Z.gmv-Z.kgGmv)-(F.gmv-F.kgGmv), ml=M.map(x=>x.label);
      S.push({kicker:pre+`Sales trend · volume vs price`,title:N.tr6Title,rows:[{h:84,cards:[{kpiRow:[
          {v:V.t(Z.kg).replace("t",""),u:"t",l:`fertilizer sold in ${Z.label}, ${chg(Z.kg,F.kg)} from ${V.t(F.kg)}`,hot:true},{v:`Rp${nf.format(Math.round(Z.rpkg))}`,u:"",l:`Sales per kg, ${chg(Z.rpkg,F.rpkg)} from Rp${nf.format(Math.round(F.rpkg))}`},
          {v:rpParts(V.volume)[0],u:rpParts(V.volume)[1],l:`added by the extra volume`},{v:"−"+rpParts(-V.rate)[0],u:rpParts(-V.rate)[1],l:`lost to a lower sales per kg (mix ${sgn(V.mix)}, price ${sgn(V.price)})`}]}]},
        {cards:[
          {w:.75,title:"Fertilizer sold",sub:"Tonnes, from pack sizes in item names",chart:{type:"column",cats:ml,series:[{name:"Tonnes",values:M.map(x=>Math.round(x.kg/1000)),colors:M.map((_,i)=>i===M.length-1?CAT[0]:"#86AD6C")}],fmt:v=>`${nf.format(v)}t`,lblH:24}},
          {w:.75,title:"Sales per kg",sub:"Rupiah per kg sold",chart:{type:"column",cats:ml,series:[{name:"Rp per kg",values:M.map(x=>Math.round(x.rpkg)),colors:M.map((_,i)=>i===M.length-1?CAT[3]:"#D9B38F")}],fmt:v=>`Rp${nf.format(v)}`,lblH:24}},
          {w:1.2,title:`${F.label} → ${Z.label} sales: volume vs price`,sub:"Extra kg at the old price, then the effect of the lower price per kg",chart:{type:"waterfall",fmt:rpM,lblH:40,steps:[{k:F.label,v:F.gmv,total:true,color:"#8E9C84"},
            {k:"More kg",v:V.volume},{k:"Cheaper\nmix",v:V.mix},{k:"Lower\nprices",v:V.price},...(Math.abs(oth)>=F.gmv*.01?[{k:"Other\nitems",v:oth}]:[]),{k:Z.label,v:Z.gmv,total:true}]}}]}],notes:N.tr6Notes}); }
    const CD=T.cat.length?T.cat:T.family, B=T.bridge;
    S.push({kicker:pre+`Sales trend · what changed from ${F.label} to ${Z.label}`,title:N.tr2Title,rows:[{cards:[
      {w:1.05,title:"Customer bridge",sub:`${F.label} sales to ${Z.label} sales by customer`,chart:{type:"waterfall",fmt:rpM,lblH:40,steps:[{k:F.label,v:F.gmv,total:true,color:"#8E9C84"},{k:`Not in ${Z.label}\n${B.lost.n} cust.`,v:-B.lost.gmv},
        {k:`Both months\n${B.both.n} cust.`,v:B.both.cur-B.both.prev},{k:`Not in ${F.label}\n${B.gained.n} cust.`,v:B.gained.gmv},{k:Z.label,v:Z.gmv,total:true}]}},
      {w:1,title:"Change by PIC",sub:`${F.label} → ${Z.label} sales; hover for both months`,chart:{type:"diverge",items:T.pic.slice(0,6).map(x=>({k:x.k,v:x.d,tip:`${rp(x.prev)} → ${rp(x.cur)}`})),fmt:rpM}},
      {w:1,title:T.cat.length?"Change by product category":"Change by product type",sub:`${F.label} → ${Z.label} sales; hover for both months`,chart:{type:"diverge",items:CD.slice(0,6).map(x=>({k:x.k,v:x.d,tip:`${rp(x.prev)} → ${rp(x.cur)}`})),fmt:rpM}}]}],notes:N.tr2Notes});
    const cards=[{w:.85,title:"Orders by size",sub:"Orders per month, by order value (Rp)",chart:{type:"column",cats:["Under 5M","5–20M","20–50M","50–100M","100M+"],series:M.map((x,i)=>({name:x.label,color:MC[i],values:x.bands.map(b=>b.n)})),lblH:36}}];
    if(ns) cards.push({w:1.7,title:`${T.acc} that stopped ordering`,sub:"Names and phone numbers are left out; look accounts up by PIC and month",
      table:{colW:[10,20,22,...M.map(()=>10),10],head:["Account","PIC","Product · region",...M.map(x=>x.label),"Last order"],align:["l","l","l",...M.map(()=>"r"),"l"],rows:T.stopped.map(c=>[{v:c.label.replace("Account ",""),bold:true},c.pic||"–",[c.cat,c.region].filter(Boolean).join(" · ")||"–",...c.by.map(v=>v?rp(v):"–"),fds(c.last)])}});
    cards.push({w:.58,kpis:[{v:String(pct(T.retained.n,T.retained.of)),u:"%",l:`of ${F.label} customers ordered again in ${T.laterLabel} (${T.retained.n} of ${T.retained.of})`,hot:true},
      {v:String(T.fresh.n),u:"",l:`${Z.label} customers new to the period (${rp(T.fresh.gmv)})`},
      Z.openGmv?{v:rpParts(Z.openGmv)[0],u:rpParts(Z.openGmv)[1],l:`of ${Z.label} sales not completed yet (${pl(Z.openN,"order")})`}:{v:rpParts(Z.aov)[0],u:rpParts(Z.aov)[1],l:`average ${Z.label} order`}]});
    S.push({kicker:pre+`Sales trend · order size and accounts`,title:N.tr3Title,rows:[{cards}],notes:N.tr3Notes});
    // month by month: PIC and product category heat matrices, new vs repeat customers
    const picRows=[...new Set(M.flatMap(x=>[...x.pic.keys()]))].sort((a,b)=>M.reduce((s,x)=>s+(x.pic.get(b)||0),0)-M.reduce((s,x)=>s+(x.pic.get(a)||0),0)).slice(0,7);
    const catRows=[...new Set(M.flatMap(x=>[...(T.cat.length?x.cat:x.family).keys()]))].sort((a,b)=>M.reduce((s,x)=>s+((T.cat.length?x.cat:x.family).get(b)||0),0)-M.reduce((s,x)=>s+((T.cat.length?x.cat:x.family).get(a)||0),0)).slice(0,7);
    const hf=v=>v>=10?String(Math.round(v)):v?v.toFixed(1):"–", ml=M.map(x=>x.label);
    const mm=[{w:1.05,title:"Sales by PIC and month",sub:"Rp million; darker = more",chart:{type:"heat",rows:picRows,cols:ml,rowW:170,val:(r,c)=>(M[ml.indexOf(c)].pic.get(r)||0)/1e6,fmt:hf}},
      {w:1.05,title:T.cat.length?"Sales by product category and month":"Sales by product type and month",sub:"Rp million; darker = more",chart:{type:"heat",rows:catRows,cols:ml,rowW:150,val:(r,c)=>((T.cat.length?M[ml.indexOf(c)].cat:M[ml.indexOf(c)].family).get(r)||0)/1e6,fmt:hf}}];
    if(F.hasCust) mm.push({w:.8,title:"New vs repeat customers",sub:"Sales per month by customer status",chart:{type:"column",stacked:true,cats:ml,series:[{name:"Repeat",color:CAT[0],values:M.map(x=>x.gmv-x.newGmv)},{name:"New",color:CAT[1],values:M.map(x=>x.newGmv)}],fmt:rpM,lblH:24}});
    S.push({kicker:pre+`Sales trend · month by month`,title:N.tr4Title,rows:[{cards:mm}],notes:N.tr4Notes});
    // who to win back first: lapsed customers per PIC, with CRM activity when a CRM export is there
    { const K=T.crm, LS=T.lapsedSum, PP=T.lapsedPic.slice(0,5), eng=p=>K?(K.pics.find(x=>x.p===p)||{}):{};
      const months0=M.slice(0,-1).map(x=>x.label);
      S.push({kicker:pre+`Sales trend · who to win back first`,title:N.tr5Title,rows:[{h:84,cards:[{kpiRow:[
          {v:String(LS.n),u:"",l:`customers bought in ${T.preLabel} but not in ${Z.label} (${rp(LS.gmv)})`},{v:String(LS.rep),u:"",l:`of them repeat buyers, 2+ orders (${rp(LS.repGmv)})`,hot:true},
          K?{v:String(K.lapsedHit),u:`/${K.lapsed}`,l:`contacted in the CRM (${K.span})`}:{v:String(Math.round(T.gapMed||0)),u:" days",l:"median time between a customer's orders"},
          K?{v:String(K.stoppedHit),u:`/${T.stopped.length}`,l:"accounts that stopped ordering contacted"}:{v:`${T.bothUp}`,u:`/${T.bothUp+T.bothDown}`,l:`customers in both ${F.label} and ${Z.label} who spent more`}]}]},
        {cards:[{title:"Lapsed customers by PIC",sub:`${T.lapsedPic.length>PP.length?`Top ${PP.length} of ${T.lapsedPic.length} PICs by lapsed sales; `:""}PIC = the one on most of the customer's orders${K?`; CRM columns cover ${K.span}`:""}`,
          table:{head:["PIC",`Sales ${F.label} → ${Z.label}`,"Lapsed","Lapsed sales","Repeat buyers",...months0.map(m=>`Last order ${m}`),...(K?["CRM eng.","Contacted"]:[])],align:["l","r","r","r","r",...months0.map(()=>"r"),"r","r"],
            rows:PP.map(x=>{ const d=T.pic.find(y=>y.k===x.p), e=eng(x.p); return [{v:x.p,bold:true},d?{v:(d.d>=0?"+":"−")+rp(Math.abs(d.d)),pill:d.d<0&&K&&!e.eng}:"–",x.n,rp(x.gmv),x.rep?`${x.rep} (${rp(x.repGmv)})`:"–",...x.byMonth,...(K?[e.eng||0,`${e.lapsedHit||0} of ${x.n}`]:[])]; })}}]}],notes:N.tr5Notes}); }


  }

  // Sales: what sold
  if(A.has.sales){
    const Q=A.qtyTotal||1, F0=A.byFamily[0], sp=A.priceSpread[0], pair=A.pairs[0];
    const k3=[F0&&(A.unitsAnchor?{v:String(pct(F0.qty,Q)),u:"%",l:`of all units sold are ${F0.k} (${nf.format(F0.qty)} of ${nf.format(Q)})`,hot:true}:{v:String(pct(F0.gmv,A.gmv)),u:"%",l:`of sales is ${F0.k}${O.filter(o=>o.lines.some(l=>l.family===F0.k)).length===1?", from a single order":""}`,hot:true}),
      {v:A.itemsPerOrder.toFixed(1),u:"",l:`products per order; ${A.multiFamily} of ${O.length} orders mix product types${pair?`, most often ${pair[0]}`:""}`},
      sp&&sp.spread>=.05?{v:"+"+Math.round(sp.spread*100),u:"%",l:`price gap on ${sp.item} across ${sp.n} order lines (${rp(sp.min)}–${rp(sp.max)} per unit)`}:{v:rpParts(A.gmv/(O.length||1))[0],u:rpParts(A.gmv/(O.length||1))[1],l:"average order value"}].filter(Boolean);
    const cards=[{w:1.1,title:"Sales by product type",sub:"Grouped from item names; units in grey",chart:{type:"hbar",items:A.byFamily.slice(0,7).map(x=>({k:x.k,v:x.gmv,r:`${nf.format(x.qty)} units`})),fmt:rpM}}];
    if(A.byCat.length) cards.push({w:1.1,title:"Sales by product category",sub:"“product_cat”; orders under each column",chart:{type:"column",cats:A.byCat.slice(0,6).map(x=>`${x.k}\n${pl(x.orders,"order")}`),series:[{name:"Sales",color:CAT[2],values:A.byCat.slice(0,6).map(x=>x.gmv)}],fmt:rpM,lblH:46},foot:N.catLine||null});
    cards.push({w:.85,kpis:k3});
    S.push({kicker:pre+`${N.sk} · what sold`,title:N.soldTitle,rows:[{cards}]});
    // price tiers, cheapest to most expensive (Khusus Petani, Toling, Grosir, Retail)
    const PT=A.tiers;
    if(PT&&(PT.rows.length>=2||PT.gmv>=A.gmv*.5)){
      const R=PT.rows, top=R.slice().sort((a,b)=>b.gmv-a.gmv)[0], C=PT.cmp, cp=k=>C&&C.prices.find(p=>p.k===k), rt=R.find(r=>r.k==="Retail");
      // last week vs the week before, per tier (all four tiers, so a tier that dropped to zero still shows)
      const W=A.wow, TN=["Khusus Petani","Toling","Grosir","Retail"], pv=k=>W?W.p.tier.get(k)||0:0, cv=k=>W?W.c.tier.get(k)||0:(R.find(r=>r.k===k)||{}).gmv||0;
      const TT=TN.filter(k=>cv(k)||pv(k)), lead=k=>TT.slice().sort((a,b)=>k(b)-k(a))[0], cL=lead(cv), pL=W?lead(pv):null;
      const shift=W&&cL&&pL&&cL!==pL?`${cL} outsold ${pL} last week (${rp(cv(cL))} vs ${rp(cv(pL))}); the week before ${pL} led (${rp(pv(pL))} vs ${rp(pv(cL))})`
        :W&&cL?`${cL} led both weeks (${rp(pv(cL))} → ${rp(cv(cL))})${TT.length>1?`; ${TT.filter(k=>k!==cL).map(k=>`${k} ${rp(pv(k))} → ${rp(cv(k))}`).join(", ")}`:""}`:null;
      N.tierShift=shift;
      if(shift&&Array.isArray(N.wowNotes)&&!N.wowNotes.some(x=>/Price tiers:/.test(x))) N.wowNotes.push(`<b>Price tiers:</b> ${shift}.`);
      S.push({kicker:pre+`${N.sk} · price tiers`,title:shift||`${top.k} brings ${pct(top.gmv,A.gmv)}% of sales${R.length>1?`; ${R.length} price tiers, from ${R[0].k} (cheapest) to ${R[R.length-1].k}`:""}`,
        rows:[{cards:[
          {w:.9,title:"Sales by price tier",sub:`Cheapest at the top; ${W?"change vs the week before":"orders and customers"} in grey`,chart:{type:"hbar",items:TT.map(k=>{ const r=R.find(x=>x.k===k); return {k:`${TN.indexOf(k)+1}. ${k}`,v:cv(k),r:W?`${cv(k)>=pv(k)?"+":"−"}${rp(Math.abs(cv(k)-pv(k)))} (was ${rp(pv(k))})`:`${pl(r?r.orders:0,"order")} · ${r?r.cust:0} cust.`}; }),fmt:rpM}},
          {w:1.25,title:"The tiers, cheapest to most expensive",sub:C?`Avg price = average price per unit of ${C.item}, before shipping, this week`:"Last week",
            table:{colW:[13,27,8,8,12,...(W?[12]:[]),...(C?[12]:[])],head:["Tier","What it is","Orders","Cust.","Sales",...(W?["Week before"]:[]),...(C?["Avg price"]:[])],align:["l","l","r","r","r","r","r"],
              rows:TT.map(k=>{ const r=R.find(x=>x.k===k)||{orders:0,cust:0,desc:PRICE_TIERS.find(t=>t[0]===k)[2]}; return [{v:k,bold:true},r.desc,String(r.orders),String(r.cust),rp(cv(k)),...(W?[rp(pv(k))]:[]),...(C?[cp(k)?rp(cp(k).avg):"–"]:[])]; })}}]}],
        notes:[W&&TT.length>1&&`<b>Tier mix:</b> ${TT.map(k=>`${k} ${pct(pv(k),W.p.gmv)}% → ${pct(cv(k),W.c.gmv)}%`).join(", ")} of sales (week before → last week).`,`<b>Tier order, cheapest to most expensive:</b> Khusus Petani (farmer price, close to the subsidised price), Toling (mobile shop: sells at set stops, so the customer pays no shipping), Grosir (wholesale) and Retail.${PT.gmv<A.gmv*.98?` ${pct(A.gmv-PT.gmv,A.gmv)}% of sales is outside these tiers (seeds, crop protection, services).`:""}`,
          C&&C.inverted.length&&`<b>Price check:</b> ${esc(C.item)} sold for more in ${andList(C.inverted.map(x=>x[0]))} than in ${andList(C.inverted.map(x=>x[1]))} (${C.prices.map(p=>`${p.k} ${rp(p.avg)}`).join(", ")}), against the tier order. Check the price list or the category on those orders.`,
          C&&!C.inverted.length&&`<b>Same product across tiers (${esc(C.item)}):</b> ${C.prices.map(p=>`${p.k} ${rp(p.avg)}`).join(" → ")}.`,
          rt&&rt.farmersRetail&&`<b>${pl(rt.farmersRetail,"farmer")} bought at the Retail price.</b> Khusus Petani is cheaper for them; help them qualify (farm location, KTP) or point them to the next Toling stop.`].filter(Boolean)});
    }

  }

  // Sales: order size and timing
  if(N.oqNotes&&A.mode!=="trend"){
    const days=A.daily.filter(d=>d.orders), cum=[]; A.custAgg.reduce((s,c)=>{ s+=c.gmv; cum.push(Math.round(s/(A.gmv||1)*100)); return s; },0);
    const i80=cum.findIndex(v=>v>=80), nC=cum.length, BC=["Under Rp1M","Rp1–5M","Rp5–20M","Rp20–50M","Rp50M and up"];
    S.push({kicker:pre+`${N.sk} · order size and timing`,title:N.oqTitle,rows:[{cards:[
      {w:1.1,title:"Sales by day",sub:"Order date; orders under each column",chart:{type:"column",cats:days.map(d=>`${DAY[d.d.getDay()]} ${d.d.getDate()}\n${pl(d.orders,"order")}`),series:[{name:"Sales",color:CAT[0],values:days.map(d=>d.gmv)}],fmt:rpM,lblH:46}},
      {w:1,title:"Customer concentration",sub:`Cumulative % of sales, ${nC} customers ranked`,chart:{type:"line",cats:cum.map((_,i)=>`#${i+1}`),series:[{name:"Cumulative share of sales",color:CAT[0],values:cum}],max:100,fmt:v=>v+"%",
        ref:{v:80,label:i80>=0?`80% of sales = top ${i80+1} of ${nC}`:"80% of sales"},area:true,show:[...new Set([Math.min(2,nC-1),...(i80>=0?[i80]:[])])],xEvery:Math.max(1,Math.ceil(nC/7))}},
      {w:.85,title:"Orders by size",sub:"Number of orders; share of sales on top",chart:{type:"column",cats:A.bands.map(b=>b.k),series:[{name:"Orders",values:A.bands.map(b=>b.n),colors:A.bands.map(b=>RAMP[4-BC.indexOf(b.k)])}],vfmt:(v,i)=>`${v} · ${pct(A.bands[i].gmv,A.gmv)}%`,lblH:36}}]}],notes:N.oqNotes});
  }

  // Sales: where to grow
  if(N.wgNotes){
    const cards=[], Hm=A.heat;
    if(Hm){ const cols=Hm.cols.map(c=>appName(c)); cards.push({w:1.3,title:`Sales by product type and ${Hm.dim}`,sub:"Rp million; darker = more",chart:{type:"heat",rows:Hm.rows,cols,rowW:150,val:(r,c)=>Hm.v(r,Hm.cols[cols.indexOf(c)])/1e6,fmt:v=>v>=10?String(Math.round(v)):v.toFixed(1)}}); }
    if(A.cross&&A.cross.also.length) cards.push({w:1,title:"What else they bought",sub:`Share of the ${A.cross.n} ${A.cross.f.replace(/\s*\(.*\)/,"")} buyers`,chart:{type:"hbar",items:A.cross.also.map(x=>({k:x.k,v:pct(x.n,A.cross.n),r:`${x.n} of ${A.cross.n}`})),fmt:v=>v+"%",max:100,color:CAT[2]}});
    if(A.openOrders.length>=2&&A.aging.length) cards.push({w:.85,title:"Open orders by age",sub:`Still “NEW”, as of ${fds(A.asOf)}`,chart:{type:"column",cats:A.aging.map(a=>a.k),series:[{name:"Open orders",values:A.aging.map(a=>a.n),colors:["#86AD6C","#5E8C47","#D9A21B","#B85A28"]}],vfmt:(v,i)=>v?`${v} · ${rp(A.aging[i].gmv)}`:"0",lblH:24}});
    if(cards.length>=2) S.push({kicker:pre+`${N.sk} · where to grow`,title:N.wgTitle,rows:[{cards}],notes:N.wgNotes});
  }

  // Rejection reasons in detail
  if(A.reasonRows.length){
    const RL=A.reasonList.slice(0,7), dims=A.reasonDims, more=A.reasonList.length-RL.length;
    const cols=dims.flatMap(k=>countBy(A.reasonRows.filter(r=>r[k]),r=>r[k]).slice(0,3).map(([g])=>({k,g,lab:`${LABEL[k]}\n${g}`})));
    const cards=[{w:1,title:"Every reason given",sub:`${A.reasonRows.length} engagements that did not order${more>0?`; ${more} rarer reasons not shown`:""}; hover for the CRM wording`,
      chart:{type:"hbar",legend:[NI,WM,...(RL.some(r=>r.other)?[NS]:[])],items:RL.map(r=>({k:r.k,segs:[[r.lost,OUTC.lost,`${r.raw} · not interested: ${r.lost}`],[r.warm,OUTC.warm,`${r.raw} · considering / prospect: ${r.warm}`],[r.other,OUTC.none,`${r.raw} · no status: ${r.other}`]]})),rowH:44}}];
    if(cols.length) cards.push({w:1.05,title:`Reason by ${andList(dims.map(k=>lc(LABEL[k])))}`,sub:"Engagements per reason; darker = more",chart:{type:"heat",rows:RL.map(r=>r.k),cols:cols.map(c=>c.lab),rowW:170,headH:44,
      val:(r,lab)=>{ const c=cols.find(x=>x.lab===lab); return A.reasonRows.filter(x=>x.reason===r&&x[c.k]===c.g).length; }}});
    if(N.tplDominant){ const pics=countBy(A.reasonRows,r=>r.pic); cards.push({w:.9,title:"Who logged these",sub:"Engagements that did not order, by PIC; lead source in grey",
      chart:{type:"hbar",items:pics.slice(0,6).map(([p,n])=>({k:p,v:n,r:countBy(A.reasonRows.filter(r=>r.pic===p),r=>r.source)[0]?.[0]||"–"})),color:"#8E9C84"}}); }
    S.push({kicker:pre+N.rk,title:N.rrTitle,rows:[{cards}],notes:N.rrNotes});
  }
  // Rejection reasons: what the "Detail Pembahasan" notes say behind each reason
  if(A.reasonNotes&&A.reasonNotes.some(g=>g.notes)){
    const G=A.reasonNotes.filter(g=>g.notes).slice(0,6), all=A.reasonNotes.reduce((s,g)=>s+g.n,0), withN=A.reasonNotes.reduce((s,g)=>s+g.notes,0);
    const NOTE_ACT={"Asked the price":"Reply with the tier price that fits (Khusus Petani for farmers, Toling where the mobile shop stops, Grosir for shops), then ask quantity and timing",
      "Price sent, no reply":"Follow up within 48 hours with one concrete offer (tier price and delivery date), not the whole catalogue",
      "Template note (catalogue sent)":"Log what the lead actually asked; a catalogue-only note can't be followed up",
      "Khusus Petani price (HKP)":"Help the farmer finish HKP eligibility (farm location, KTP) so the cheapest price applies",
      "Shop / wholesale buyer":"Hand over to the Grosir offer with minimum order and margin",
      "Waiting for the mobile shop":"Share the next Toling date for that area, or the HKP price with delivery if no stop is planned",
      "Shipping cost or delivery":"Quote the landed cost; point to a Toling stop (no shipping) where there is one",
      "Warehouse pick-up":"Confirm the warehouse address and stock for pick-up",
      "Out of stock or SKU unavailable":"Call back when stock lands; fix products priced Rp0 in the app",
      "Payment terms or documents":"Explain payment options and document steps once, in writing",
      "Will decide later":"Book a follow-up date in the CRM",
      "Came from a TikTok comment":"Move the chat to WhatsApp to get a phone number and the need",
      "Could not be reached":"Retry at another time; log a reason only once the lead is reached"};
    const lead=G[0], t0=lead.themes[0], short=k=>k.replace(/, no clear interest to buy now/," (no clear interest)");
    const rows=G.map(g=>{ const t=g.themes.filter(([k])=>k!=="Asked the price"||g.themes.length===1).concat(g.themes.filter(([k])=>k==="Asked the price"&&g.themes.length>1)).slice(0,3);
      const pr=productsIn(g.rows).slice(0,3);
      return [{v:short(g.k),bold:true},`${g.n}${g.notes<g.n?` (${g.notes} with notes)`:""}`,t.length?t.map(([k,n])=>`${k} ${n}`).join(" · "):"No clear pattern",pr.length?pr.join(", "):"–",
        g.qtyN?`${g.qtyN} lead${g.qtyN>1?"s":""}, ~${(Math.round(g.qtyKg/100)/10).toLocaleString("en-US")} t`:"–",t.length?NOTE_ACT[t[0][0]]||"–":"Re-read and log a specific reason"]; });
    const askAll=A.reasonNotes.reduce((s,g)=>s+((g.themes.find(([k])=>k==="Asked the price")||[0,0])[1]),0), noRep=A.reasonNotes.reduce((s,g)=>s+((g.themes.find(([k])=>k==="Price sent, no reply")||[0,0])[1]),0);
    const tpl=A.reasonNotes.reduce((s,g)=>s+((g.themes.find(([k])=>k==="Template note (catalogue sent)")||[0,0])[1]),0), tok=A.reasonNotes.reduce((s,g)=>s+((g.themes.find(([k])=>k==="Waiting for the mobile shop")||[0,0])[1]),0);
    S.push({kicker:pre+"Rejection reasons · what the notes say",
      title:t0?`“${short(lead.k)}”: ${lc(t0[0])} in ${t0[1]} of ${lead.n} notes${askAll&&t0[0]!=="Asked the price"?`; ${askAll} leads asked the price`:""}`:`${withN} of ${all} rejection notes read`,
      rows:[{cards:[{title:"What the discussion notes show, by reason",sub:`Read from “Detail Pembahasan” for ${withN} of ${all} leads who didn't order; a note can show several things`,
        table:{colW:[15,11,27,13,9,25],head:["Reason","Leads","What the notes show","Products named","Need named","Next step"],align:["l","r","l","l","l","l"],rows}}]}],
      notes:[askAll&&`<b>${askAll} of ${withN} leads asked the price${noRep?` and ${noRep} went quiet after the price was sent`:""}.</b> These are open enquiries, not refusals: answer with the cheapest tier that fits the buyer and a delivery date.`,
        tok&&`<b>${tok} ${tok===1?"lead is":"leads are"} waiting for the mobile shop (Toling).</b> Publish the Toling schedule per area; Toling has no shipping cost, which is often the deciding point.`,
        tpl&&`<b>${tpl} notes only say a catalogue was sent.</b> They don't say what the lead needs, so they can't be followed up or sized.`,
        withN<all&&`<b>${all-withN} of ${all} leads have no discussion notes.</b>`].filter(Boolean)});
  }

  const LOSS_SHORT={"Out of stock or slow delivery":"Stock / delivery","Price or payment terms":"Price / terms","Still deciding, no reason given":"Still deciding","No clear reason":"No clear reason","Not buying yet":"Not buying yet","Buys elsewhere (shop, KUD, agent)":"Buys elsewhere","Not a fit":"Not a fit"};
  // Rejection reasons: potential sales or stated need of leads who didn't buy (as logged; nothing estimated)
  if(A.need&&A.need.leads.length){
    const ND=A.need, tons=kg=>`${(Math.round(kg/100)/10).toLocaleString("en-US")} t`;
    const prod=r=>r.product?prodShort(r.product)+(String(r.product).split(/,(?![^(]*\))/).length>1?` +${String(r.product).split(/,(?![^(]*\))/).length-1}`:""):productsIn([r]).slice(0,3).join(", ")||(r.need&&r.need.seeds?"Topaz seeds":"–");
    const cards=[];
    cards.push(ND.rows.length?{w:1,title:"Leads with potential sales or fertilizer need filled in",sub:"Only leads whose CRM potential sales or fertilizer need (kg) field is filled. Nothing is estimated",
      table:{colW:[9,12,16,9,10,17],head:["CRM ID","PIC","Product","Potential sales","Fertilizer need","What holds it back"],align:["l","l","l","r","l","l"],
        rows:ND.rows.slice(0,7).map(r=>[r.id||"–",r.pic||"–",prod(r),r.potential>0?rp(r.potential):"–",r.need?r.need.text:"–",r.barrier])},foot:ND.rows.length>7?`Top 7 of ${ND.rows.length}.`:null}
      :{w:1,title:"No potential or need logged",sub:"No lead has the potential sales or fertilizer need (kg) field filled",kpis:[{v:String(ND.leads.length),u:"",l:"leads who didn't buy have no potential sales and no fertilizer need filled",hot:true},{v:String(ND.zeroPot),u:"",l:"carry a potential of Rp0"}]});
    S.push({kicker:pre+"Rejection reasons · potential",title:N.needTitle,rows:[{h:84,cards:[{kpiRow:[
        {v:rpParts(ND.pot)[0]||"0",u:rpParts(ND.pot)[1],l:`potential sales logged (${pl(ND.nPot,"lead")})`,hot:true},
        {v:ND.kg?`~${tons(ND.kg).replace(" t","")}`:"0",u:" t",l:`fertilizer need filled for ${pl(ND.nNeed,"more lead")}`},
        ND.seeds?{v:nf.format(ND.seeds),u:"",l:"Topaz seeds requested"}:{v:String(ND.barriers.filter(([b])=>!/still inquiring/i.test(b)).reduce((s,[,n])=>s+n,0)),u:"",l:"leads with a named blocker"},
        {v:String(ND.none),u:`/${ND.leads.length}`,l:"leads with neither field filled"}]}]},{cards}],notes:N.needNotes});
  }

  // Customers chasing their orders (logged as leads)
  if(A.service.length>=3){
    const SV=A.service, iss=countBy(SV,r=>r.issue), sp=countBy(SV,r=>r.pic)[0], first=SV.filter(r=>r.first).length, open=new Set(A.orders.filter(o=>o.lines.some(l=>l.soStatus&&!/complete/i.test(l.soStatus))).map(o=>o.no.toUpperCase()));
    S.push({kicker:pre+"Customer service · orders customers are chasing",title:N.svTitle,rows:[{h:84,cards:[{kpiRow:[
        {v:String(SV.length),u:"",l:"engagements were customers asking about an order",hot:true},{v:String(A.svcRefs.length),u:"",l:"orders named in those conversations"},
        {v:String(A.svcSla),u:`/${SV.length}`,l:"mention the delivery SLA or a queue"},{v:String(first),u:"",l:first===1?"is a customer's first purchase":"are customers' first purchases"}]}]},
      {cards:[{w:.85,title:"What they asked about",sub:"Read from the discussion notes",chart:{type:"hbar",items:iss.map(([k,n])=>({k,v:n})),color:CAT[3]}},
        {w:1.5,title:"Orders named",sub:"Customer names and phone numbers are left out",table:{colW:[18,16,14,22,8],head:["Order(s)","PIC","Channel","Issue","Date"],
          rows:SV.slice().sort((a,b)=>(a.date||0)-(b.date||0)).slice(0,6).map(r=>[r.svcRefs.join(", ")||"–",r.pic||"–",r.channel||"–",r.first?{v:`${r.issue} · first order`,pill:true}:r.issue,r.date?fds(r.date):"–"])}}]}],notes:N.svNotes});
  }

  // Rejection reasons: who can be won back
  if(N.plan){
    const grp=[["Can be won back",A.notWon.filter(r=>r.recov)],["Closed for now",A.notWon.filter(r=>!r.recov)]];
    const groups=grp.flatMap(([g,rs])=>countBy(rs,r=>r.theme||"No reason given").map(([t,n])=>({k:t,n,grp:g,color:THEME_C[t]||OUTC.none})));
    const ser=[["Still inquiring",r=>r.theme==="Still inquiring",THEME_C["Still inquiring"]],["Locked in elsewhere",r=>r.theme==="Locked in elsewhere",THEME_C["Locked in elsewhere"]],["Other reasons",r=>r.theme!=="Still inquiring"&&r.theme!=="Locked in elsewhere",CAT[2]]];
    const row1=[{w:1.15,title:"Every lead that didn't order",sub:"One square per engagement, by reason",chart:{type:"waffle",groups,legendW:220}}];
    if(A.contacts.length>=2) row1.push({w:.9,title:"Contact outcome",sub:"Reasons by whether we actually talked",chart:{type:"column",stacked:true,cats:A.contacts,series:ser.map(([n,f,c])=>({name:n,color:c,values:A.contacts.map(k=>A.notWon.filter(r=>r.contact===k&&f(r)).length)})),lblH:30}});
    if(A.signals.length) row1.push({w:1,title:"What the notes say",sub:"Signals read from the discussion notes",chart:{type:"hbar",legend:[NI,WM],items:A.signals.slice(0,5).map(x=>({k:x.label,segs:[[x.lost,OUTC.lost,`not interested: ${x.lost}`],[x.warm,OUTC.warm,`considering / prospect: ${x.warm}`]]})),rowH:40}});
    S.push({kicker:pre+"Rejection reasons · who to call back",title:N.cbTitle,rows:[{cards:row1},{h:Math.min(220,64+N.plan.length*27),cards:[{table:{head:["Reason","Leads","Status","What to do","When"],align:["l","r","l","l","l"],rows:N.plan}}]}]});
  }

  // What separates winners
  if(N.driver){
    const D=N.driver, gs=A.best.groups.filter(x=>x.g!=="(not filled)");
    S.push({kicker:pre+"What separates winners",title:`${D.dim} decides the outcome. ${N.driverTitle}`,rows:[{cards:[
      {w:.9,title:`Share ${A.posLabel}, by ${lc(D.dim)}`,sub:`${A.crm.filter(r=>r.outcome).length} CRM engagements with a status`,chart:{type:"column",cats:gs.map(g=>`${g.g}\n${g.w} of ${g.n}`),series:[{name:"Rate",values:gs.map(g=>Math.round(g.rate*100)),colors:gs.map(g=>g===D.hi?OUTC.won:"#86AD6C")}],fmt:v=>v+"%",max:100,lblH:36}},
      {w:1.4,title:"Most common profile per cohort",sub:"Top value in each cohort and its share",table:{head:["",...A.cohorts.map(([c,rs])=>`${c} (${rs.length})`)],rows:A.profile.map(p=>[{v:LABEL[p.k],bold:true},...p.vals.map(v=>`${v.v} · ${Math.round(v.share*100)}%`)])}}]}],notes:[N.caveat]});
  }

  // Team performance
  if(N.pf){
    const hasS=A.has.sales, head=["PIC","CRM eng.","Reached","Won · warm · lost",...(hasS?["Orders","Sales"]:[])];
    const rows=A.picCard.slice(0,7).map(g=>[g.p,g.eng||"–",g.eng?`${pct(g.reached,g.eng)}%`:"–",g.eng?`${g.won} · ${g.warm} · ${g.lost}`:"–",...(hasS?[g.orders||"–",g.orders?rp(g.gmv):"–"]:[])]);
    S.push({kicker:pre+"Team performance · funnel and PIC scorecard",title:N.pfTitle,rows:[{cards:[
      {w:.85,title:"CRM funnel",sub:"Engagements at each step; step conversion at the right",chart:{type:"funnel",steps:A.funnel}},
      {w:1.5,title:"PIC scorecard",sub:`CRM activity next to the orders each PIC closed${A.picCard.length>7?`; top 7 of ${A.picCard.length}`:""}`,table:{head,align:["l","r","r","r","r","r","r"],rows}}]}],notes:N.pfNotes});
  }

  // Recoverable demand
  if(A.warm.length){
    const SL=Object.fromEntries(SIGNALS.map(s=>[s[0],s[1]])), rows=A.warm.slice().sort((a,b)=>b.signals.length-a.signals.length).slice(0,6);
    S.push({kicker:pre+"Recoverable demand",title:N.warmTitle,rows:[{h:104,cards:[{kpiRow:[{v:String(A.warm.length),u:"",l:"Considering or prospect",hot:true},{v:String(A.intentWarm.length),u:"",l:"Asked about warehouse, delivery or price"},
      {v:String(A.warm.filter(r=>/unable|tidak bisa/i.test(r.callResp||"")).length),u:"",l:"Could not be reached by phone"},{v:String(A.stockRows.length),u:"",l:"Stalled on stock or delivery time"}]}]},
      {cards:[{title:"Leads still in play",sub:`${A.warm.length>rows.length?`${rows.length} of ${A.warm.length} shown. `:""}Names and phone numbers are left out; look leads up by ID in the CRM`,
        table:{head:["ID","PIC","Channel","Status","What they asked or said"],rows:rows.map(r=>[r.id||"–",r.pic||"–",r.channel||"–",{v:r.status,pill:true},r.signals.map(s=>SL[s]).join("; ")||r.reason||"–"])}}]}]});
  }
  // Fixed order in every team section (the user's request): sales vs the week before and the other sales slides,
  // then the success stories, then the rejection reasons, then everything else. The sort is stable.
  const rank=k=>{ k=k.slice(pre.length); return /^Sales last week · vs/.test(k)?0:/^Sales /.test(k)?1:/^Success story/.test(k)?2:/^Rejection reasons|^Customer service/.test(k)?3:4; };
  return S.map((s,i)=>[rank(s.kicker||""),i,s]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
}
function teamSlides(A,N,pre,S,next){ teamSpecs(A,N,pre).forEach(sp=>S.push(panelSlide(next(),sp))); }

/* ================= Whole deck (one or more teams) ================= */
// Footer line on every content slide: what sales means, what is compared and the as-of date.
let FOOT_BASIS="SAWITPRO PROPRIETARY";
function basisOf(T,X){
  if(T[0].A.dop){ const Q=T[0].A.dop; return `DO leads from the CRM · status to ${fds(Q.today)} ${Q.today.getFullYear()}`; }
  if(T[0].A.acq){ const Q=T[0].A.acq; return `Farmers by registration week${Q.P?` · last week vs the week before`:""} · data to ${fds(Q.lastDate)} ${Q.lastDate.getFullYear()}`; }
  const tr=T.find(t=>t.A.trend)?.A.trend, sales=T.some(t=>t.A.has.sales), fc=T.find(t=>t.A.forecast)?.A.forecast, last=fc?fc.lastDate:X.dates[X.dates.length-1];
  const asOf=last?`data to ${fds(last)} ${last.getFullYear()}`:"";
  return [sales&&(fc&&!fc.shipShare?"Sales amount":"Sales incl. shipping, before discount"),fc?`target ${rp(fc.target)} a month · plan ${fcSpan(fc)}`:tr?`${tr.Z.label} vs ${tr.F.label}`:T.some(t=>t.A.wow)?"last week vs the week before":null,asOf].filter(Boolean).join(" · ")||"SAWITPRO PROPRIETARY";
}
function deckNarrative(T){
  if(T[0].A.dop){ const X=doNarrative(T); X.actions=draftActs(X.actions); X.basis=basisOf(T,X); FOOT_BASIS=X.basis; return X; }
  if(T[0].A.acq){ const X=acqNarrative(T); X.actions=draftActs(X.actions); X.basis=basisOf(T,X); FOOT_BASIS=X.basis; return X; }
  const X=deckNarrative0(T), fa=[];
  T.filter(t=>t.A.forecast).forEach(t=>{ const F=t.A.forecast, W=F.weeks, M=F.months, two=W.slice(0,2), ord=F.hasOrderNo?"orders":"order lines", team=X.multi?t.name:null;
    const sk=new Map(); two.forEach(w=>w.skus.forEach(x=>sk.set(x.name,(sk.get(x.name)||0)+x.bags))); const tops=[...sk].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,v])=>`${skuShort(n)} ${nf.format(v)} bags`).join(", ");
    const tw=two.reduce((s,w)=>s+w.mt,0);
    fa.push({t:`Stock ${mt0(tw)} MT for the first two weeks (${fds(two[0].a)} – ${fds(two[two.length-1].b)})`,d:`${tops} are the largest lines. Check stock on hand and supplier lead time against the weekly plan, then confirm the following weeks every Monday.`,o:"",w:"",team});
    fa.push({t:`Plan ${mt0(F.ordersNeeded)} ${ord} a month`,d:`${rp(F.target)} a month at the ${F.recentLabel} average of ${rp(F.aov)} needs ${mt0(F.ordersNeeded)} ${ord}; the team closed ${Math.round(F.ordersPerMonth)} a month in ${F.recentFullLabel}. Split the gap by week and area.`,o:"",w:"",team});
    const tot=new Map(); W.forEach(w=>w.skus.forEach(x=>tot.set(x.name,(tot.get(x.name)||0)+x.mt))); const big=[...tot].sort((a,b)=>b[1]-a[1])[0];
    if(big) fa.push({t:`Book ${mt0(big[1])} MT of ${skuShort(big[0])} to ${fds(F.end)}`,d:`The largest line in the plan (${pct(big[1],W.reduce((s,w)=>s+w.mt,0))}% of the tonnes). Confirm supplier allocation for ${andList(M.map(m=>MON[m.m%12]))} now, at about ${mt0(big[1]/W.length)} MT a week.`,o:"",w:"",team});
    if(F.unpriced.length) fa.push({t:`Add ${F.unpriced.length} SKU${F.unpriced.length===1?"":"s"} to the price list`,d:`${F.unpriced.slice(0,4).map(skuShort).join(", ")}${F.unpriced.length>4?" and others":""} ${F.unpriced.length===1?"sells but is":"sell but are"} not on the price list, so the plan uses their last selling price.`,o:"",w:"",team});
    if(F.inf.n) fa.push({t:`Fill the province on ${F.inf.n} order lines`,d:`${rp(F.inf.gmv)} of sales had no province; the plan took it from the customer's other orders. Fix it at the source so the area split stays right.`,o:"",w:"",team}); });
  if(fa.length) X.actions=fa.slice(0,6);
  // the cover says the deck carries a stock plan
  const fc0=T.find(t=>t.A.forecast)?.A.forecast;
  if(fc0){ const F=fc0, m=F.months, W=F.weeks, tg=F.target, totMt=m.reduce((s,x)=>s+x.mt,0), name=T.find(t=>t.A.forecast).name, ord=F.hasOrderNo?"orders":"order lines";
    const full=m.filter(x=>!x.partial), mMt=(full.length?full:m).reduce((s,x)=>s+x.mtMonth,0)/(full.length||m.length), wkMt=totMt/W.reduce((s,w)=>s+w.days,0)*7;
    const skT=new Map(); W.forEach(w=>w.skus.forEach(k=>skT.set(k.name,(skT.get(k.name)||0)+k.mt))); const top=[...skT].sort((a,b)=>b[1]-a[1]);
    X.forecast=true; X.gaps=[]; X.eyebrow="Stock Forecast"; X.title=`${name} · ${fcSpan(F)}`;
    X.period=`Sales history ${fds(F.hist[0]&&new Date(Math.floor(F.hist[0].m/12),F.hist[0].m%12,1))} – ${fds(F.lastDate)} ${F.lastDate.getFullYear()}`; X.meta=`target ${rp(tg)} a month · ${W.length} weeks`;
    X.headline=`${rp(tg)} a month needs ${mt0(totMt)} MT from ${fds(F.start)} to ${fds(F.end)}: about ${mt0(wkMt)} MT a week, ${(mMt*1000/F.bestKg.kg).toFixed(1)}× our best month`;
    X.kpis=[{v:mt0(totMt),u:" MT",l:`stock for ${fcSpan(F)} (${m.map(x=>`${x.partial?x.range:MON[x.m%12]} ${mt0(x.mt)}`).join(", ")})`,hot:true},
      {v:mt0(wkMt),u:" MT",l:`a week on average over ${W.length} weeks; the first full week ${mt0((W.find(w=>w.days===7)||W[0]).mt)} MT`},
      {v:rpParts(tg)[0],u:rpParts(tg)[1],l:`target a month: ${(tg/F.best.gmv).toFixed(1)}× the best month in this data (${rp(F.best.gmv)}, ${F.best.label})`},
      {v:mt0(F.ordersNeeded),u:"",l:`${ord} a month needed, vs ${Math.round(F.ordersPerMonth)} a month in ${F.recentFullLabel}`}];
    X.findings=[
      [`${rp(tg)} is a step up from this data`,`The best month in the file was ${rp(F.best.gmv)} (${F.best.label}); the last ${F.avgN} full months averaged ${rp(F.avg)}. The plan needs ${mt0(mMt)} MT a month against a record of ${mt0(F.bestKg.kg/1000)} t (${F.bestKg.label}).`],
      [`A few SKUs carry the plan`,`${top.slice(0,3).map(([n,v])=>`${skuShort(n)} ${mt0(v)} MT`).join(", ")} to ${fds(F.end)} (${pct(top.slice(0,3).reduce((s,x)=>s+x[1],0),totMt)}% of the tonnes). A stock-out of any of them stops the plan.`],
      [`${F.areas[0]} takes ${pct(F.share[F.areas[0]],1)}% of the stock`,`${F.areas.map(a=>`${a} ${pct(F.share[a],1)}%`).join(", ")} of fertilizer sales; ${W.length} weekly deliveries of about ${mt0(wkMt*F.share[F.areas[0]])} MT to ${F.areas[0]}.`],
      [`The gap is volume, not price`,`At the ${F.recentLabel} average of ${rp(F.aov)}, ${rp(tg)} needs ${mt0(F.ordersNeeded)} ${ord} a month; the team closed ${Math.round(F.ordersPerMonth)}.${F.priceMoves.length?` Today's prices are within ${Math.max(...F.priceMoves.map(x=>Math.abs(Math.round((x.now/x.was-1)*100))),0)}% of what the top SKUs sold for.`:""}`]];
    X.bottom={p:`Stock ${top.slice(0,2).map(([n])=>skuShort(n)).join(" and ")} first, about ${mt0(wkMt)} MT a week, and plan ${mt0(F.ordersNeeded)} ${ord} a month.`,
      s:`Stock required is the tonnage to sell at today's list prices; stock on hand and supplier lead times are not in the data.`}; }
  X.actions=draftActs(X.actions||[]); X.basis=basisOf(T,X); FOOT_BASIS=X.basis; return X;
}
function deckNarrative0(T){
  if(T.some(t=>t.A.mode==="trend"&&t.A.trend)) return trendNarrative(T);
  const X={multi:T.length>1}, all=T.map(t=>t.A);
  X.dates=all.flatMap(A=>A.dates).sort((a,b)=>a-b); X.period=span(X.dates);
  if(!X.multi){ const N=T[0].N; return Object.assign(X,{eyebrow:N.team,title:N.title,meta:N.meta,headline:N.headline,kpis:N.kpis,findings:N.findings,bottom:N.bottom,
      actions:N.actions.map(a=>({...a})),gaps:N.gaps}); }
  const gmv=all.reduce((s,A)=>s+A.gmv,0), orders=all.reduce((s,A)=>s+A.orders.length,0), crm=all.reduce((s,A)=>s+A.crm.length,0);
  const won=all.reduce((s,A)=>s+A.won.length,0), wonL=all.reduce((s,A)=>s+A.wonLinked.length,0);
  X.eyebrow="Weekly Sales Review"; X.title=`${andList(T.map(t=>t.name))} Last Week`;
  X.meta=[orders&&`${orders} orders`,crm&&`${crm} CRM engagements`,`${T.length} teams`].filter(Boolean).join(" · ");
  X.headline=gmv?`${rp(gmv)} in sales last week: ${T.map(t=>!t.A.has.sales?`${t.name} no sales file`:`${t.name} ${rp(t.A.gmv)}${t.A.wow&&t.A.wow.pc!=null?` (${t.A.wow.flat?"flat":(t.A.wow.up?"+":"−")+t.A.wow.pc+"%"})`:""}`).join(", ")}`:`${crm} CRM engagements across ${T.length} teams`;
  X.kpis=[{v:rpParts(gmv)[0],u:rpParts(gmv)[1],l:`Total sales from ${orders} orders`,hot:true},
    ...T.slice(0,2).map(t=>t.A.has.sales?{v:rpParts(t.A.gmv)[0],u:rpParts(t.A.gmv)[1],l:`${t.name}: ${t.A.orders.length} orders, ${pct(t.A.gmv,gmv)}% of sales`}:{v:"–",u:"",l:`${t.name}: no sales file uploaded`}),
    (()=>{ const c=all.reduce((s,A)=>s+(A.customers||0),0), nw=all.reduce((s,A)=>s+new Set((A.orders||[]).filter(o=>o.isNew).map(o=>o.ph||o.nk||o.no)).size,0); return {v:String(c),u:"",l:`customers bought${nw?`, ${nw} of them new`:""}`}; })()];
  // two findings per team, labelled with the team
  X.findings=T.flatMap(t=>t.N.findings.slice(0,T.length>2?1:2).map(f=>[`${t.name}: ${f[0]}`,f[1]])).slice(0,4);
  X.bottom={p:`${T[0].name}: ${T[0].N.bottom.p}`,s:T.slice(1).map(t=>`${t.name}: ${t.N.bottom.p}`).join(" ")};
  // actions: up to 4 from the first team, 2 from the others, then fill to 6
  const take=T.map((t,i)=>t.N.actions.map(a=>({...a,team:t.name})).slice(0,i===0?4:2)), rest=T.map((t,i)=>t.N.actions.map(a=>({...a,team:t.name})).slice(i===0?4:2));
  X.actions=draftActs([...take.flat(),...rest.flat()].slice(0,6));
  X.gaps=T.flatMap(t=>t.N.gaps.slice(0,2).map(g=>`${t.name}: ${g}`)).slice(0,4);
  // team comparison
  const cov=t=>t.A.orders.length?(t.A.orders.length-t.A.noCrm.length)/t.A.orders.length:null;
  const withCov=T.filter(t=>t.A.has.crm&&t.A.has.sales&&t.A.orders.length), best=withCov.slice().sort((a,b)=>cov(b)-cov(a));
  const lead=T.slice().sort((a,b)=>b.A.gmv-a.A.gmv)[0];
  X.cmpTitle=(T.some(t=>!t.A.has.sales)?`${T.filter(t=>t.A.has.sales).map(t=>t.name).join(", ")||"No team"} has sales data; ${T.filter(t=>!t.A.has.sales).map(t=>t.name).join(", ")} has CRM only`:`${lead.name} drives ${pct(lead.A.gmv,gmv)}% of sales`)+(false
    ?`; ${best[0].name} records ${best[0].A.orders.length-best[0].A.noCrm.length} of ${best[0].A.orders.length} orders in the CRM vs ${best[best.length-1].A.orders.length-best[best.length-1].A.noCrm.length} of ${best[best.length-1].A.orders.length}`:"");
  const F=(t)=>t.A.byFamily?.[0];
  X.cmpRows=[
    ["Sales",T.map(t=>t.A.has.sales?rp(t.A.gmv):"–")],
    ...(T.some(t=>t.A.wow)?[["Sales vs the week before",T.map(t=>t.A.wow?`${rp(t.A.wow.p.gmv)} → ${rp(t.A.wow.c.gmv)} (${t.A.wow.pc!=null?(t.A.wow.up?"+":"−")+t.A.wow.pc+"%":"new"})`:"–")]]:[]),
    ...(T.some(t=>t.A.trend)?[["Sales by month",T.map(t=>t.A.trend?`${t.A.trend.label}: ${t.A.trend.M.map(x=>rp(x.gmv)).join(" → ")}`:"–")]]:[]),
    ["Orders · customers",T.map(t=>t.A.has.sales?`${t.A.orders.length} · ${t.A.customers}`:"–")],
    ["Average order value",T.map(t=>t.A.orders.length?rp(t.A.gmv/t.A.orders.length):"–")],
    ["Top product type",T.map(t=>F(t)?`${F(t).k} (${pct(F(t).gmv,t.A.gmv)}%)`:"–")],
    ["Largest order share of sales",T.map(t=>t.A.orders.length?`${pct(t.A.orders[0].gmv,t.A.gmv)}%`:"–")],
    ["CRM engagements logged",T.map(t=>t.A.crm.length?`${t.A.crm.length} (${t.A.won.length} won, ${t.A.lost.length} not interested)`:"–")],
    ["Still unpaid",T.map(t=>t.A.has.sales?(t.A.outstanding?rp(t.A.outstanding):"Nothing"):"–")],
  ];
  return X;
}
// Trend review (multi-month export): the summary is about the change across the months, not last week.
function trendNarrative(T){
  const X={multi:T.length>1,trend:true}, R=T.filter(t=>t.A.trend), t0=R[0], A=t0.A, TR=A.trend, F=TR.F, Z=TR.Z, N=t0.N, down=TR.dG<0&&!TR.flat;
  X.dates=T.flatMap(t=>t.A.dates).sort((a,b)=>a-b); X.period=span(X.dates);
  X.eyebrow=down?"Sales Decline Review":"Sales Trend Review"; X.title=`${andList(T.map(t=>t.name))} Sales ${TR.label}`;
  const crmN=T.reduce((s,t)=>s+(t.C?t.C.crm.length:0),0);
  X.meta=[`${T.reduce((s,t)=>s+t.A.orders.length,0)} orders`,`${T.reduce((s,t)=>s+(t.A.customers||0),0)} customers`,crmN&&`${crmN} CRM engagements${t0.C?` (${crmSpan(t0.C)})`:""}`].filter(Boolean).join(" · ");
  X.headline=R.length>1?R.map(t=>`${t.name}: ${t.N.trTitle}`).join(". "):N.trTitle;
  const stopG=TR.stopBy[0], ns=TR.stopped.length;
  X.kpis=[{v:rpParts(Z.gmv)[0],u:rpParts(Z.gmv)[1],l:`${Z.label} sales, ${TR.flat?"flat":(TR.up?"▲ ":"▼ ")+TR.pc+"%"} vs ${rp(F.gmv)} in ${F.label}`,hot:true},
    {v:rpParts(TR.total)[0],u:rpParts(TR.total)[1],l:`total sales ${TR.label} from ${A.orders.length} orders`},
    ns?{v:rpParts(stopG)[0],u:rpParts(stopG)[1],l:`${F.label} sales from ${TR.acc} that stopped ordering (${pct(stopG,F.gmv)}%)`}:{v:rpParts(Z.aov)[0],u:rpParts(Z.aov)[1],l:`average order in ${Z.label} (${rp(F.aov)} in ${F.label})`},
    {v:String(pct(TR.retained.n,TR.retained.of)),u:"%",l:`of ${F.label} customers ordered again in ${TR.laterLabel} (${TR.retained.n} of ${TR.retained.of})`}];
  const f=[], sg=v=>(v>=0?"+":"−")+rp(Math.abs(v)), K=TR.crm, mid=TR.low!==F&&TR.low!==Z?TR.low:null;
  f.push([TR.flat?`Sales flat from ${F.label} to ${Z.label}`:`Sales ${TR.up?"up":"down"} ${TR.pc}% from ${F.label} to ${Z.label}`,`${M_(TR)}${mid?`, with ${mid.label} the low point`:""}.`]);
  if(ns) f.push([`${TR.acc} stopped ordering`,`${rp(stopG)} in ${F.label} (${pct(stopG,F.gmv)}% of the month), nothing in ${Z.label}; ${andList([...new Set(TR.stopped.map(c=>c.cat).filter(Boolean))])}, handled by ${andList([...new Set(TR.stopped.map(c=>c.pic).filter(Boolean))])}.`]);
  const V=TR.vol; if(V&&V.kgP>0&&V.rP<0) f.push([`More fertilizer sold, less per kg`,`${V.t(F.kg)} → ${V.t(Z.kg)} (+${V.kgP}%), but sales per kg fell ${-V.rP}%: a cheaper mix ${sg(V.mix)}${V.pd[0]?`, price cuts ${sg(V.price)} (${V.pd[0].k} ${pcs(V.pd[0].chg)})`:""}.`]);
  else if(ns&&TR.restPct!=null) f.push([`Everyone else ${TR.rest[TR.rest.length-1]>=TR.rest[0]?"grew":"fell"} ${Math.abs(Math.round(TR.restPct*100))}%`,`${rp(TR.rest[0])} → ${rp(TR.rest[TR.rest.length-1])}; orders ${F.orders} → ${Z.orders}, average order ${rp(F.aov)} → ${rp(Z.aov)}${TR.cat.find(x=>x.d>0)?`; ${TR.cat.find(x=>x.d>0).k} ${sg(TR.cat.find(x=>x.d>0).d)}`:""}.`]);
  if(K) f.push([`${TR.lapsedSum.n} customers lapsed, and the CRM isn't chasing them`,`${TR.lapsedSum.rep} were repeat buyers (${rp(TR.lapsedSum.repGmv)}); ${K.lapsedHit} of ${K.lapsed} lapsed customers and ${K.stoppedHit} of ${ns} stopped accounts were contacted (${K.span}).`]);
  else f.push([`Only ${pct(TR.retained.n,TR.retained.of)}% of ${F.label} customers came back`,`${TR.retained.n} of ${TR.retained.of} ordered again in ${TR.laterLabel}; ${TR.fresh.n} ${Z.label} customers are new to the period.`]);
  X.findings=f.slice(0,4);
  X.bottom={p:ns&&TR.explains?`The drop is ${TR.acc}, not the base: win them back and keep the ${Math.round(TR.restPct*100)}% growth everyone else delivered.`:down?`Find out what changed for the customers who stopped buying and win them back.`:`Keep what grew sales and widen the customer base.`,
    s:[Z.openGmv&&`${rp(Z.openGmv)} of ${Z.label} orders still need to be completed.`,K&&K.lapsed&&`Point the call list at the ${K.lapsed} lapsed customers.`].filter(Boolean).join(" ")};
  // actions: the trend's own first, then call lapsed customers, then the CRM team's own
  const act=[]; T.forEach(t=>{ const a=t.N.actions.filter(x=>/Win back|Close out/.test(x.t)).map(x=>({...x,team:X.multi?t.name:null})); act.push(...a);
    const k=t.A.trend&&t.A.trend.crm; if(k&&k.lapsed-k.lapsedHit>0) act.push({t:`Call the ${k.lapsed-k.lapsedHit} lapsed customers`,d:`They bought in ${t.A.trend.preLabel} (${rp(k.lapsedGmv)}) but not in ${t.A.trend.Z.label}, and ${k.lapsedHit?`only ${k.lapsedHit} ${k.lapsedHit===1?"is":"are"}`:"none are"} in the CRM. Put them at the top of each PIC's call list with their last order and product, and log every call.`,o:"Each PIC",w:"Next 2 weeks",team:X.multi?t.name:null});
    const tr=t.A.trend, up=tr&&tr.pic.filter(x=>x.d>0).slice(0,2), v=tr&&tr.vol;
    if(v&&v.rP<=-10) act.push({t:`Check what the ${-v.rP}% lower sales per kg costs in margin`,d:`${v.gain&&v.gain.d>.03?`${v.gain.f} grew to ${Math.round(v.gain.b*100)}% of kg sold. `:""}${v.pd.length?`Prices fell on ${v.pd.slice(0,2).map(x=>`${x.k} (${pcs(x.chg)})`).join(" and ")}. `:""}Confirm the margin per product and pair low-priced products with higher-value ones in each offer.`,o:"Pricing + sales lead",w:"Next 2 weeks",team:X.multi?t.name:null});
    if(up&&up.length) act.push({t:`Repeat what ${andList(up.map(x=>x.k.split(" ")[0]))} did`,d:`${up.map(x=>`${x.k} ${sg(x.d)}`).join(", ")} from ${tr.F.label} to ${tr.Z.label}${tr.cat.find(x=>x.d>0)?`, led by ${tr.cat.find(x=>x.d>0).k}`:""}. Share their customer list and offer with the team.`,o:"Team lead",w:"Next team meeting",team:X.multi?t.name:null});
    if(t.NC) act.push(...t.NC.actions.slice(0,2).map(x=>({...x,team:X.multi?t.name:null}))); });
  X.actions=draftActs(act.slice(0,6));
  X.gaps=T.flatMap(t=>t.NC?t.NC.gaps.map(g=>`${X.multi?t.name+": ":""}${g}`):[]);
  return X;
}
const pcs=v=>`${v<0?"−":"+"}${Math.abs(Math.round(v*100))}%`, sgn=v=>(v>=0?"+":"−")+rp(Math.abs(v));
const crmSpan=C=>span(C.crm.map(r=>r.date)).replace(/ \d{4}$/,"");
const M_=TR=>TR.M.map(x=>rp(x.gmv)).join(" → ");
function dividerSlide(no,label,title,meta){
  return `<div class="slide divider26"><img class="bg" src="${IMG.divider26}" alt=""><div class="txt"><p class="eyebrow">${esc(label)}</p><p class="title">${esc(title)}</p>${meta?`<p class="dmeta">${esc(meta)}</p>`:""}</div><div class="num">${String(no).padStart(2,"0")}</div></div>`;
}
function buildDeck(T,X){
  const S=[], next=()=>S.length+1;
  S.push(`<div class="slide cover26"><img class="bg" src="${IMG.cover26}" alt=""><div class="hdr">${esc(X.eyebrow)}</div>
    <div class="txt"><p class="title">${esc(X.title)}</p><p class="sub">${esc(X.period)}</p><p class="meta">${esc(X.meta)}</p></div></div>`);
  (X.preSpecs||[]).forEach(sp=>S.push(panelSlide(next(),sp)));
  if(!X.noSummary) S.push(contentSlide(next(),"Executive summary",X.headline,`
    <div class="kpis">${X.kpis.map(kpiHtml).join("")}</div>
    <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:18px;margin-top:18px">
      <div class="card"><div class="findings">${X.findings.map(f=>`<div class="find"><span class="mk"></span><div><b>${esc(f[0])}</b><p>${esc(f[1])}</p></div></div>`).join("")}</div></div>
      <div class="bottom"><span class="lb">Bottom line</span><p>${esc(X.bottom.p)}</p><small>${esc(X.bottom.s)}</small></div></div>`));
  if(X.multi&&!X.trend){
    const tot=T.reduce((s,t)=>s+t.A.gmv,0), TC=["#274E13","#D9A21B","#6E8F5A","#5B7F95"];
    S.push(contentSlide(next(),"Teams at a glance",X.cmpTitle,`
      ${tot?`<div class="card" style="padding:14px 18px;margin-bottom:14px"><h3 style="margin-bottom:8px">Share of sales</h3><div class="stack-big">${T.map((t,i)=>`<div class="seg" style="flex:${t.A.gmv||0.0001};background:${TC[i]}" data-tip="${esc(`${t.name}: ${rp(t.A.gmv)}`)}">${t.A.gmv/tot>.12?`${esc(t.name)} · ${rp(t.A.gmv)} (${pct(t.A.gmv,tot)}%)`:""}</div>`).join("")}</div>
        <div class="legend" style="margin:8px 0 0">${T.map((t,i)=>`<span><i style="background:${TC[i]}"></i>${esc(t.name)}: ${rp(t.A.gmv)} (${pct(t.A.gmv,tot)}%)</span>`).join("")}</div></div>`:""}
      <div class="card" style="padding:14px 16px"><table class="tbl cmp"><thead><tr><th></th>${T.map(t=>`<th>${esc(t.name)}</th>`).join("")}</tr></thead>
        <tbody>${X.cmpRows.map(([k,v])=>`<tr><td class="dim">${esc(k)}</td>${v.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`));
  }
  T.forEach((t,i)=>{
    if(X.multi) S.push(dividerSlide(i+1,`Team ${i+1}`,t.name,[t.A.has.sales&&`${rp(t.A.gmv)} from ${t.A.orders.length} orders`,t.A.crm.length&&`${t.A.crm.length} CRM engagements`].filter(Boolean).join(" · ")));
    teamSlides(t.A,t.N,X.multi?`${t.name} · `:"",S,next);
    if(t.C&&t.NC&&!t.A.forecast) teamSlides(t.C,t.NC,`${X.multi?`${t.name} · `:""}CRM ${crmSpan(t.C)} · `,S,next);
  });
  S.push(contentSlide(next(),"Next steps",`${X.actions.length} draft actions ${X.dop?"to move the DO pipeline":X.acq?"to grow farmer acquisition":X.forecast?"to deliver the stock plan":X.trend?"to recover sales":"for the coming week"}; owners and dates to be agreed`,`
    <div class="act${X.actions.length>4?" act3":""}">${X.actions.map((a,i)=>`<div class="card"><h3><span>${i+1}</span>${esc(a.t)}</h3><p>${esc(a.d)}</p><div class="meta">${a.team?`<span class="team">${esc(a.team)}</span>`:""}<span>Owner: ${esc(a.o)}</span><span class="when">${esc(a.w)}</span></div></div>`).join("")}</div>
    ${X.gaps.length?`<div class="gaps"><b>Also clean up in the CRM:</b> ${esc(X.gaps.join("; "))}.</div>`:""}`));
  S.push(`<div class="slide closing26"><img class="bg" src="${IMG.closing26}" alt=""><p class="ty">Terima Kasih</p><p class="tag">#TerusTumbuh</p></div>`);
  return S;
}
