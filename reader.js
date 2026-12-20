// Local, private study annotations. No backend or account required.
const readStore=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
let bookmarks=new Set(readStore("aifg-bookmarks",[])),highlights=readStore("aifg-highlights",[]);
if(!Array.isArray(highlights))highlights=[];
let currentLesson=null,readingBlocks=[],pendingSelection=[];
function persistNotes(){try{localStorage.setItem("aifg-bookmarks",JSON.stringify([...bookmarks]));localStorage.setItem("aifg-highlights",JSON.stringify(highlights));return true}catch{return false}}
function notesCount(){return bookmarks.size+highlights.length}
function renderBookmarkButton(){const b=$("bookmark");if(!b||!currentLesson)return;const saved=bookmarks.has(currentLesson);b.textContent=saved?"✓ Bookmarked":"☆ Bookmark lesson";b.setAttribute("aria-pressed",String(saved))}
function announceReader(message){const el=$("readerStatus");if(el)el.textContent=message}
function updateReviewNav(){const b=$("reviewCount");if(b)b.textContent=notesCount()}
function noteChanged(){let ok=persistNotes();updateReviewNav();renderBookmarkButton();return ok}
function startReader(l,focusId){
 currentLesson=l.id;readingBlocks=Array.from(document.querySelectorAll("[data-reading]"));pendingSelection=[];
 readingBlocks.forEach(el=>el.dataset.original=el.textContent);
 // A revised paragraph may move a passage. Re-anchor exact, unique excerpts;
 // otherwise retain the original excerpt in the notebook without guessing.
 let moved=false;
 for(const h of highlights.filter(h=>h.lesson===currentLesson)){
   const el=readingBlocks.find(b=>b.dataset.reading===h.block);
   if(!el||!h.text)continue;
   const full=el.dataset.original;
   if(full.slice(h.start,h.end)===h.text)continue;
   const at=full.indexOf(h.text);
   if(at>=0&&at===full.lastIndexOf(h.text)){h.start=at;h.end=at+h.text.length;moved=true}
 }
 if(moved)persistNotes();
 applyHighlights();renderBookmarkButton();
 $("bookmark").onclick=()=>{if(bookmarks.has(l.id))bookmarks.delete(l.id);else bookmarks.add(l.id);const ok=noteChanged();announceReader(ok?(bookmarks.has(l.id)?"Lesson bookmarked.":"Bookmark removed."):"Browser storage is unavailable; changes may not persist.")};
 $("saveHighlight").addEventListener("pointerdown",e=>e.preventDefault());
 $("saveHighlight").onclick=()=>captureHighlight();
 if(focusId){requestAnimationFrame(()=>{let m=[...document.querySelectorAll("mark[data-hid]")].find(x=>x.dataset.hid===focusId);if(m){m.scrollIntoView({behavior:"instant",block:"center"});m.classList.add("located");m.focus({preventScroll:true})}else announceReader("The original passage may have changed. Your saved excerpt remains in Study notebook.")})}
}
function endReader(){currentLesson=null;readingBlocks=[];pendingSelection=[]}
function textOffset(el,node,offset){let r=document.createRange();r.selectNodeContents(el);r.setEnd(node,offset);return r.toString().length}
function selectedPassages(){
 const s=window.getSelection();if(!s||!s.rangeCount||s.isCollapsed||!currentLesson)return [];
 const range=s.getRangeAt(0);
 return readingBlocks.flatMap(el=>{
  if(!range.intersectsNode(el))return [];
  const full=el.dataset.original;let start=el.contains(range.startContainer)?textOffset(el,range.startContainer,range.startOffset):0;
  let end=el.contains(range.endContainer)?textOffset(el,range.endContainer,range.endOffset):full.length;
  while(start<end&&/\s/.test(full[start]))start++;while(end>start&&/\s/.test(full[end-1]))end--;
  return end>start?[{lesson:currentLesson,block:el.dataset.reading,start,end,text:full.slice(start,end)}]:[];
 });
}
document.addEventListener("selectionchange",()=>{
 if(!currentLesson)return;const b=$("saveHighlight");if(!b)return;const selected=selectedPassages();
 if(selected.length){pendingSelection=selected;b.classList.add("selection-ready");b.textContent="Highlight selected text";b.disabled=false}
 else {pendingSelection=[];b.classList.remove("selection-ready");b.textContent="Highlight text";b.disabled=true}
});
function captureHighlight(){
 const selected=selectedPassages();const items=selected.length?selected:pendingSelection;if(!items.length)return;
 for(const item of items){
  const overlaps=highlights.filter(h=>h.lesson===item.lesson&&h.block===item.block&&h.start<=item.end&&h.end>=item.start);
  const ids=new Set(overlaps.map(h=>h.id));
  const start=Math.min(item.start,...overlaps.map(h=>h.start)),end=Math.max(item.end,...overlaps.map(h=>h.end));
  const el=readingBlocks.find(e=>e.dataset.reading===item.block),full=el?.dataset.original||item.text;
  highlights=highlights.filter(h=>!ids.has(h.id));
  highlights.push({...item,start,end,text:full.slice(start,end),id:"h"+Date.now().toString(36)+Math.random().toString(36).slice(2,8)});
 }
 window.getSelection()?.removeAllRanges();pendingSelection=[];applyHighlights();
 const ok=noteChanged();announceReader(ok?"Highlight saved to Study notebook.":"Browser storage unavailable; highlights may not persist.");
}
function applyHighlights(){
 readingBlocks.forEach(el=>{
  const full=el.dataset.original;const list=highlights.filter(h=>h.lesson===currentLesson&&h.block===el.dataset.reading&&full.slice(h.start,h.end)===h.text).sort((a,b)=>a.start-b.start);
  if(!list.length){el.textContent=full;return}
  const frag=document.createDocumentFragment();let cursor=0;
  for(const h of list){if(h.start<cursor)continue;frag.append(full.slice(cursor,h.start));let m=document.createElement("mark");m.textContent=h.text;m.dataset.hid=h.id;m.tabIndex=0;m.title="Saved highlight. Click to remove.";m.setAttribute("aria-label","Saved highlight; activate to remove: "+h.text);m.onclick=()=>{if(window.getSelection()?.toString())return;removeHighlight(h.id)};m.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();removeHighlight(h.id)}};frag.append(m);cursor=h.end}
  frag.append(full.slice(cursor));el.replaceChildren(frag)
 })
}
function removeHighlight(id){highlights=highlights.filter(h=>h.id!==id);const ok=noteChanged();if(currentLesson){applyHighlights();announceReader(ok?"Highlight removed.":"Browser storage unavailable.")}else notebook()}
function notebook(){
 endReader();let saved=lessons.filter(l=>bookmarks.has(l.id));const annotated=lessons.filter(l=>highlights.some(h=>h.lesson===l.id));
 $("main").innerHTML='<div class="crumb"><a href="#home">Course overview</a> / Study notebook</div><div class="lessonhead"><h1>Study notebook</h1><p class="lead">Your saved lessons and passages, ready for revision.</p><p class="note">Saved in this browser on this device. Export a copy before clearing browser data.</p><button class="secondary" id="exportNotes">Export notebook (.md)</button></div><section class="section"><h2>Bookmarked lessons <small class="countpill">'+saved.length+'</small></h2>'+(saved.length?saved.map(l=>'<div class="reviewrow"><a href="#'+l.id+'"><b>'+escapeHTML(l.title)+'</b><small>'+escapeHTML(l.g)+'</small></a><button class="secondary removebookmark" data-id="'+l.id+'">Remove</button></div>').join(""):'<div class="box"><p>Bookmark a lesson while reading to keep it here.</p><a class="secondary" href="#home">Browse lessons</a></div>')+'</section><section class="section"><h2>Highlighted passages <small class="countpill">'+highlights.length+'</small></h2>'+(annotated.length?annotated.map(l=>'<div class="reviewgroup"><h3><a href="#'+l.id+'">'+escapeHTML(l.title)+'</a></h3>'+highlights.filter(h=>h.lesson===l.id).map(h=>'<div class="reviewpassage"><blockquote>'+escapeHTML(h.text)+'</blockquote><div class="reviewactions"><a class="secondary" href="#'+l.id+'~'+escapeHTML(h.id)+'">Read in context</a><button class="secondary removehighlight" data-id="'+escapeHTML(h.id)+'">Remove</button></div></div>').join("")+'</div>').join(""):'<div class="box"><p>Select text in any lesson and choose Highlight selected text. Your passages will appear here.</p></div>')+'</section>';
 document.querySelectorAll(".removebookmark").forEach(b=>b.onclick=()=>{bookmarks.delete(b.dataset.id);noteChanged();notebook()});document.querySelectorAll(".removehighlight").forEach(b=>b.onclick=()=>removeHighlight(b.dataset.id));
 $("exportNotes").onclick=()=>{let md="# AI Engineering Study Notebook\n\n## Bookmarks\n"+saved.map(l=>"- ["+l.title+"]("+location.origin+location.pathname+"#"+l.id+")").join("\n")+"\n\n## Highlights\n"+annotated.map(l=>"### "+l.title+"\n"+highlights.filter(h=>h.lesson===l.id).map(h=>"> "+h.text.replace(/\n/g,"\n> ")+"\n\n[Read in context]("+location.origin+location.pathname+"#"+l.id+")\n").join("\n")).join("\n");let url=URL.createObjectURL(new Blob([md],{type:"text/markdown"}));let a=document.createElement("a");a.href=url;a.download="ai-engineering-notebook.md";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
}
