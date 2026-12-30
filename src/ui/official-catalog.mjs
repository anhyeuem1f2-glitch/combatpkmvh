// SPDX-License-Identifier: MIT
// Search the canonical localization catalog, not a collection of aliases.
export const CATALOG_BUILD='official-simplified-v1';
export function mountOfficialCatalog(element){
 if(!element)return;const names=globalThis.PKMOfficialNames;
 if(names?.version!==CATALOG_BUILD)throw Error('Thành phần tra cứu tên chính thức không khớp danh mục.');
 element.innerHTML=`<summary>Tra cứu tên chính thức <span class="oc-tag">Việt / Trung / Anh</span></summary>
 <div class="oc-body"><p class="oc-note">Chỉ hiển thị tên chính thức. Tra thấy không đồng nghĩa có thể học hoặc mang theo; đội hình vẫn tuân theo bộ chiêu học được và phạm vi hỗ trợ của bộ máy.</p>
 <div class="oc-controls"><label>Loại <select class="oc-kind" aria-label="Loại tra cứu tên"><option value="moves">Chiêu thức</option><option value="items">Vật phẩm</option><option value="species">Pokémon</option></select></label>
 <input class="oc-query" type="search" autocomplete="off" placeholder="Nhập tên hoặc ID tiếng Anh" aria-label="Tìm tên chính thức"></div>
 <p class="oc-count" role="status" aria-live="polite"></p><div class="oc-results" role="list" aria-label="Kết quả tra cứu tên"></div>
 <p class="oc-selection" aria-live="polite">Bấm vào kết quả để xem hoặc sao chép tên chính xác.</p></div>`;
 const kind=element.querySelector('.oc-kind'),query=element.querySelector('.oc-query'),results=element.querySelector('.oc-results'),count=element.querySelector('.oc-count'),selected=element.querySelector('.oc-selection');
 function render(){
  const catalog=kind.value!=='species',rows=names.search(kind.value,query.value,{catalog,limit:80}),total=names.search(kind.value,query.value,{catalog,limit:5000}).length;
  count.textContent=total?`Tìm thấy ${total} mục${total>rows.length?`, đang hiện ${rows.length} mục đầu, hãy nhập thêm ký tự để lọc`:''}`:'Không tìm thấy. Hãy thử nhập tên chính thức hoặc ID tiếng Anh.';
  results.replaceChildren();
  for(const row of rows){
   const button=document.createElement('button');button.type='button';button.className='oc-result';button.setAttribute('role','listitem');button.dataset.kind=row.kind;button.dataset.id=row.id;button.dataset.supported=String(row.supported);
   const label=document.createElement('strong');label.textContent=row.name;
   const detail=document.createElement('small');detail.textContent=kind.value==='items'?(row.supported?'Bộ máy có hỗ trợ mang theo chiến đấu':'Mục Pokédex, không hỗ trợ mang theo chiến đấu'):(row.supported?'Bộ máy có hỗ trợ (cần đúng bộ chiêu học được)':'Mục Pokédex, bộ máy hiện chưa hỗ trợ');
   button.append(label,detail);button.onclick=async()=>{selected.textContent=`Tên chuẩn: ${row.name}. ${detail.textContent}.`;try{await navigator.clipboard.writeText(row.name);selected.textContent+=' Đã sao chép.';}catch{selected.textContent+=' Có thể bôi đen để sao chép thủ công.';}};
   results.appendChild(button);
  }
 }
 kind.addEventListener('change',render);query.addEventListener('input',render);render();
 return{render,search:(category,q)=>names.search(category,q,{catalog:category!=='species',limit:5000})};
}
