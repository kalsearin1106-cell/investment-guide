// Older mock reports can contain the one-page emergency placeholder. Check
// the actual saved file before offering it, even after reopening the library.
const checked=new WeakSet();
async function validate(link){
 checked.add(link);
 const href=link.href;
 const local=document.documentElement.lang!=='en';
 const caption=link.textContent;
 link.removeAttribute('href');
 link.setAttribute('aria-disabled','true');
 link.textContent=local?'PDF 본문 확인 중…':'Checking PDF…';
 try{
  const response=await fetch(href,{cache:'no-store'});
  if(!response.ok)throw new Error();
  const bytes=await response.arrayBuffer();
  const text=new TextDecoder('latin1').decode(bytes);
  if(!text.startsWith('%PDF-')||!text.includes('%%EOF')||text.includes('EXAMPLE DATA - NOT A REAL REPORT'))throw new Error();
  link.title=(bytes.byteLength/1024).toFixed(1)+' KB · PDF';
  link.href=href;
  link.removeAttribute('aria-disabled');
  link.textContent=caption;
 }catch{
  link.removeAttribute('download');
  link.className='cr-warn';
  link.setAttribute('role','status');
  link.textContent=local?'PDF 본문을 확인할 수 없습니다. Markdown에서 본문을 확인한 뒤 PDF 생성 환경을 점검하고 다시 생성해 주세요.':'PDF content unavailable. Read the Markdown and check the PDF tools before regenerating.';
 }
}
let previousToc;
function chapterFinder(){
 const toc=document.querySelector('#toc');
 const first=toc?.querySelector('[data-toc]');
 if(first===previousToc)return;
 previousToc=first;
 document.querySelector('#chapterFinder')?.remove();
 if(!first)return;
 const links=Array.from(toc.querySelectorAll('[data-toc]'));
 const box=document.createElement('div'),query=document.createElement('input'),count=document.createElement('small');
 box.id='chapterFinder';
 query.type='search';query.maxLength=80;
 query.placeholder=document.documentElement.lang==='en'?'Search chapters':'목차에서 찾기';
 query.setAttribute('aria-label',query.placeholder);
 query.style.cssText='box-sizing:border-box;width:100%;min-width:0;padding:7px;border:1px solid currentColor;border-radius:5px;color:inherit;background:transparent;font-size:14px';
 count.setAttribute('role','status');
 box.append(query,count);toc.before(box);
 function filter(){
  const phrase=query.value.trim().toLowerCase().replace(/\s/g,'');
  let n=0;
  for(const link of links){
   const match=link.textContent.toLowerCase().replace(/\s/g,'').includes(phrase);
   link.closest('li').style.display=match?'':'none';
   if(match)n++;
  }
  count.textContent=phrase?n+' / '+links.length:'';
 }
 query.oninput=filter;
 query.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){
    const link=links.find(x=>x.closest('li').style.display!=='none');
    if(link){e.preventDefault();link.click()}
  }
 };
}
function scan(){chapterFinder();for(const a of document.querySelectorAll('.cr-downloads a[download][href*="kind=pdf"]'))if(!checked.has(a))validate(a)}
if(typeof document!=='undefined'){new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});scan()}
