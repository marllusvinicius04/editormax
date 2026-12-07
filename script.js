// Cole aqui a URL /exec da implantação do Apps Script.
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzE9pB_3Y7AaqeWFO9p2T0v_rBxrTJsd2SEKOK3pk0jn73Rgr5NlHzK2thNR3TwGryQwA/exec';
async function requestMAX(url, request) {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) {
    throw new Error('Configure no JavaScript a URL /exec do Apps Script.');
  }
  let response;
  try {
    response = await fetch(url, {
      method:'POST', headers:{'Content-Type':'text/plain;charset=UTF-8'},
      body:JSON.stringify(request), credentials:'omit', redirect:'follow'
    });
  } catch {
    throw new Error('Falha na conexão. Confira a URL e o acesso público da implantação.');
  }
  if (!response.ok) throw new Error('A implantação respondeu com erro '+response.status+'.');
  try { return await response.json(); }
  catch { throw new Error('A implantação deve responder JSON. Confira a versão do Apps Script.'); }
}

;
(()=>{

'use strict';
// Opcional: fixe aqui a URL /exec da sua implantação. O login também aceita a URL.

const $ = id => document.getElementById('design-'+id);
const clone = value => JSON.parse(JSON.stringify(value));
const node = (tag,text,className) => {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const button = (label,action,className) => {
  const el = node('button',label,className); el.type = 'button'; el.onclick = action; return el;
};
const msg = (id,text,loading=false) => {
  $(id).textContent = text; $(id).classList.toggle('busy',loading);
};
const date = iso => iso ? new Date(iso).toLocaleString('pt-BR') : '';
const safeName = value => value.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/,'') || 'arquivo';
const format = height => height === 1920 ? 'Stories · 1080 × 1920' : 'Feed · 1080 × 1350';
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-');
const storage = (key,value) => {
  try {
    if (value === undefined) return localStorage.getItem(key) || '';
    if (value) localStorage.setItem(key,value); else localStorage.removeItem(key);
    return true;
  } catch { return value === undefined ? '' : false; }
};
function endpoint(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://script.google.com' && /^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname) && !url.search && !url.hash;
  } catch { return false; }
}
let accessKey = '';
async function api(action,fields={}) {
  const request = JSON.parse(JSON.stringify({action,key:accessKey,...fields}));
  const body = await requestMAX(APPS_SCRIPT_URL,request);
  if (!body.ok) throw Object.assign(new Error(body.error || 'Operação recusada.'),{code:body.code});
  return body.data;
}
function asBlob(file) {
  const text = atob(file.base64), bytes = new Uint8Array(text.length);
  for (let i=0;i<text.length;i++) bytes[i]=text.charCodeAt(i);
  return new Blob([bytes],{type:file.type});
}
function data64(file) {
  if (file.size > 12*1024*1024) return Promise.reject(new Error('Use arquivos de até 12 MB.'));
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}
function download(blob,name) {
  const url = URL.createObjectURL(blob), a = node('a');
  a.href=url; a.download=safeName(name); document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function copyText(value) {
  try { await navigator.clipboard.writeText(value); }
  catch {
    const control = node('textarea'); control.value=value; document.body.append(control); control.select();
    const copied = document.execCommand('copy'); control.remove();
    if (!copied) throw new Error('Não foi possível copiar. Selecione o texto manualmente.');
  }
}
const fonts=['Inter','DM Sans','Montserrat','Poppins','Oswald','Barlow Condensed','Playfair Display','Cormorant Garamond','Archivo Black','Georgia','Arial','Courier New','Verdana','Trebuchet MS'];
const modes={design:'Conteúdos',image:'Imagens',document:'Documentos',template:'Pré-designs'};
const defaultKit={colors:['#a51f35','#263746','#e5a648','#f5f3ed'],heading:'Archivo Black',body:'Inter',logo:'',notes:''};
const shapeNames={rect:'Retângulo',round:'Cartão',ellipse:'Elipse',triangle:'Triângulo',star:'Estrela',line:'Linha',arrow:'Seta',hex:'Hexágono',gradient:'Degradê',glow:'Blur colorido',softShadow:'Sombra suave',ring:'Anel',burst:'Selo',diamond:'Losango'};
let records=[], approvals=[], view='home', folder=null, art=null, doc=null, selected='', dirty=false, locked=false;
let history=[], future=[], drawing=null, renderPending=false, images=new Map(), generation=0;
const duotoneCache=new Map();
let draggedLayer='';
const canvas=$('canvas'), ctx=canvas.getContext('2d');
const get=(id,kind)=>records.find(item=>item.id===id && (!kind || item.kind===kind));
const byKind=kind=>records.filter(item=>item.kind===kind);
const companyOf=item=>get(item.company,'company');
const artItems=()=>byKind('art').filter(item=>item.parent===folder?.id);
let extraSelection=[];
const currentLayer=()=>doc?.layers.find(layer=>layer.id===selected);
const selection=()=>doc?.layers.filter(item=>item.id===selected || extraSelection.includes(item.id)) || [];
function selectItems(items){
  selected=items.at(-1)?.id || '';
  extraSelection=items.slice(0,-1).map(item=>item.id);
}
function selectLayer(item,add=false,preserve=false){
  if(!item){selectItems([]);return;}
  const items=selection(), members=item.group?doc.layers.filter(layer=>layer.group===item.group&&!layer.hidden):[item];
  const ids=new Set(members.map(layer=>layer.id));
  if(add)selectItems(members.every(layer=>items.includes(layer))?items.filter(layer=>!ids.has(layer.id)):
    [...items.filter(layer=>!ids.has(layer.id)),...members]);
  else if(!preserve || !items.includes(item))selectItems(members);
}
const editableSelection=()=>selection().filter(item=>!item.locked);
function groupSelected(split=false){
  const items=selection();
  if(!items.length || items.some(item=>item.locked) || (!split&&items.length<2))return;
  const groups=new Set(items.map(item=>item.group).filter(Boolean));
  const targets=doc.layers.filter(item=>items.includes(item)||groups.has(item.group));
  if(targets.some(item=>item.locked))return;
  change(()=>{
    const id=split?'':uid();
    targets.forEach(item=>{item.group=id;});
  });
}
function duplicateSelection(){
  const items=selection();if(!items.length)return;
  change(()=>{
    const groups=new Map();
    const copies=items.map(item=>{
      if(item.group&&!groups.has(item.group))groups.set(item.group,uid());
      return {...clone(item),id:uid(),group:groups.get(item.group)||'',x:item.x+24,y:item.y+24,locked:false};
    });
    doc.layers.push(...copies);selectItems(copies);
  });
}
function deleteSelection(){
  const items=editableSelection();
  if(!items.length){if(selection().length)msg('studioStatus','Destrave a camada para excluir.');return;}
  change(()=>{doc.layers=doc.layers.filter(item=>!items.includes(item));selectItems([]);});
}
function bounds(item){
  const r=item.rotation*Math.PI/180,c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r));
  const x=item.x+item.w/2,y=item.y+item.h/2,w=item.w*c+item.h*s,h=item.w*s+item.h*c;
  return {left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2};
}
function alignSelection(side){
  const items=editableSelection();if(!items.length)return;
  const boxes=items.map(bounds);
  const edges={left:Math.min(...boxes.map(b=>b.left)),right:Math.max(...boxes.map(b=>b.right)),top:Math.min(...boxes.map(b=>b.top)),bottom:Math.max(...boxes.map(b=>b.bottom))};
  if(items.length===1)Object.assign(edges,{left:0,right:doc.width,top:0,bottom:doc.height});
  change(()=>items.forEach((item,i)=>{
    const box=boxes[i];
    if(side==='center')item.x+=(edges.left+edges.right-box.left-box.right)/2;
    else if(side==='middle')item.y+=(edges.top+edges.bottom-box.top-box.bottom)/2;
    else if(side==='left'||side==='right')item.x+=edges[side]-box[side];
    else item.y+=edges[side]-box[side];
  }));
}
function centerSelection(){
  const items=editableSelection();
  if(!items.length)return;
  const reference=items.length>1?currentLayer():null;
  const fixed=reference?bounds(reference):{left:0,right:doc.width,top:0,bottom:doc.height};
  change(()=>items.forEach(item=>{
    if(item===reference)return;
    const box=bounds(item);
    item.x+=(fixed.left+fixed.right-box.left-box.right)/2;
    item.y+=(fixed.top+fixed.bottom-box.top-box.bottom)/2;
  }));
}
function fontGallery(item){
  const grid=node('div',null,'font-grid');
  for(const font of fonts){
    const choice=button('',()=>{
      change(()=>{item.font=font;item.fontRole='';});$('formDialog').close();
    },'font-tile');
    const preview=node('strong','Aa 123');preview.style.fontFamily=font;
    choice.append(preview,node('small',font));grid.append(choice);
  }
  dialog('Prévia das fontes',[grid]);
}
function editCanvasText(item,selectText=false){
  if(!item||item.type!=='text'||item.hidden||item.locked||locked)return;
  const field=$('inlineText'),scale=canvas.getBoundingClientRect().width/doc.width;
  if(!field.hidden && field.dataset.layer===item.id){field.focus();return;}
  if(!field.hidden)field.blur();
  const composition=doc;
  field.dataset.layer=item.id;
  field.maxLength=6500;
  const [red,green,blue]=hexRGB(item.color);
  const background=red*.2126+green*.7152+blue*.0722>145?'#21191c':'#fff';
  const place=()=>{
    Object.assign(field.style,{left:item.x*scale+'px',top:item.y*scale+'px',width:item.w*scale+'px',height:item.h*scale+'px',
      fontFamily:fontFor(item),fontSize:item.size*scale+'px',lineHeight:item.lineHeight,fontWeight:item.bold?'700':'400',
      fontStyle:item.italic?'italic':'normal',textAlign:item.align,letterSpacing:item.letterSpacing*scale+'px',color:item.color,background,
      transform:'rotate('+item.rotation+'deg)'});
  };
  place();field.value=item.text;field.hidden=false;
  field.onblur=()=>{
    if(field.hidden)return;
    field.hidden=true;
    if(doc!==composition || !doc.layers.includes(item) || field.value===item.text)return;
    record(currentSnapshot());item.text=field.value;
    renderLayers();refreshToolbar();queueRender();
  };
  field.onkeydown=event=>{
    if(event.key==='Escape'){event.preventDefault();field.hidden=true;canvas.focus();}
    if((event.ctrlKey||event.metaKey) && ['Enter','s','S'].includes(event.key)){
      event.preventDefault();field.blur();canvas.focus();
      if(event.key.toLowerCase()==='s')$('saveArt').click();
    }
  };
  field.focus({preventScroll:true});
  if(selectText)field.select();
}

const kit=(composition=doc)=>composition?.branding || (folder && companyOf(folder)?.kit) || defaultKit;
const opt=(value,label)=>new Option(label ?? value,value);
function setOptions(select,items,value) {
  select.replaceChildren(...items.map(item=>Array.isArray(item)?opt(...item):opt(item)));
  if (value != null) select.value=value;
}
function field(label,control) { const el=node('label',null,'field');el.append(node('span',label),control);return el; }
function input(type,value,props={}) { const el=node('input');Object.assign(el,{type,value,...props});return el; }
function select(items,value) { const el=node('select');setOptions(el,items,value);return el; }
function textArea(value,rows=3,maxLength=6500) { const el=node('textarea');Object.assign(el,{value,rows,maxLength});return el; }
function actions(...items) { const el=node('div',null,'row');el.append(...items);return el; }
function card(...items) {const el=node('article',null,'card stack');el.append(...items);return el;}
function titleBox(title,subtitle,...items) {
  const row=node('div',null,'row spread title'),text=node('div');text.append(node('h1',title));
  if(subtitle) text.append(node('p',subtitle,'muted'));row.append(text,actions(...items));return row;
}
function section(container,title,cards,empty) {
  const section=node('section',null,'stack section-gap'),grid=node('div',null,'grid');
  grid.append(...cards);section.append(node('h2',title),cards.length?grid:node('p',empty,'muted'));container.append(section);
}
function dialog(title,content,submit,run) {
  const dlg=$('formDialog');$('dialogTitle').textContent=title;$('dialogBody').replaceChildren(...content);
  msg('dialogStatus','');$('dialogActions').replaceChildren();$('closeDialog').disabled=false;
  $('dialogForm').onsubmit=event=>event.preventDefault();
  if(submit) {
    const commit=node('button',submit,'primary');commit.type='submit';$('dialogActions').append(commit);
    $('dialogForm').onsubmit=async event=>{
      event.preventDefault(); if(commit.disabled)return;
      commit.disabled=true;$('closeDialog').disabled=true;msg('dialogStatus','Processando…',true);
      try { const result=await run(); if(result!==false) dlg.close(); else msg('dialogStatus',''); }
      catch(error){msg('dialogStatus',error.message);}
      finally{commit.disabled=false;$('closeDialog').disabled=false;}
    };
  }
  if (!dlg.open) dlg.showModal();
}
let indexReady=false;
async function refresh() {
  const [index,status,published]=await Promise.all([api('list'),api('approvals'),api('model:status')]);modelIndex=published;
  records=index;approvals=status;indexReady=true;
}
async function withStatus(label,task,target='appStatus',clear=true) {
  if(locked)return;locked=true;msg(target,label,true);refreshToolbar();
  const overlay=document.getElementById('maxLoading');
  const show=overlay.hidden && !$('formDialog').open;
  if(show){document.getElementById('maxLoadingText').textContent=label;overlay.hidden=false;}
  try {const result=await task();if(clear)msg(target,'');return result;}
  catch(error){msg(target,error.message);return false;}
  finally{if(show)overlay.hidden=true;locked=false;refreshToolbar();}
}
function setView(next) {
  view=next;$('desk').hidden=next==='studio';$('studio').hidden=next!=='studio';
  for(const [id,tab] of [['navHome','home'],['navBrands','brands'],['navTemplates','templates'],['navApprovals','approvals']]){
    $(id).classList.toggle('active',next===tab || (next==='folder' && tab==='home'));
  }
  if(next!=='studio')renderDesk();
}
async function maybeSave() {
  if(locked)return false;
  if(!dirty)return true;
  return !!await withStatus('Salvando arte…',save,'studioStatus');
}
async function go(next) {
  if(!await maybeSave())return;
  if(next!=='studio'){doc=null;art=null;}
  setView(next);
}
function projectCard(item) {
  const count=records.filter(record=>record.parent===item.id && ['art','file'].includes(record.kind)).length;
  const published=approvals.filter(record=>record.parent===item.id);
  const approved=published.filter(record=>record.approved).length;
  return card(node('span',modes[item.mode],'pill'),node('h3',item.name),node('small',
    [companyOf(item)?.name,count+' '+(['design','template'].includes(item.mode)?'artes':'arquivos'),
      published.length?approved+'/'+published.length+' aprovadas':''].filter(Boolean).join(' · ')),
    button('Abrir pasta',()=>{if(locked)return;folder=item;setView('folder');}));
}
function renderDesk() {
  const root=$('desk');root.replaceChildren();
  if(view==='home' || view==='templates'){
    const templates=view==='templates';
    const items=byKind('folder').filter(item=>(item.mode==='template')===templates);
    root.append(titleBox(templates?'Modelos de arte':'Pastas',templates?'Crie coleções com cores, fontes e imagens substituíveis.':'Organize as artes e os materiais de cada empresa.',
      button('Atualizar',()=>withStatus('Atualizando…',async()=>{await refresh();renderDesk();})),
      button(templates?'＋ Nova categoria':'＋ Nova pasta',()=>folderDialog(templates),'primary')));
    if(templates)section(root,'Modelos',items.map(projectCard),'Nenhuma pasta de pré-design.');
    else for(const mode of ['design','image','document'])section(root,modes[mode],items.filter(item=>item.mode===mode).map(projectCard),'Nenhuma pasta nesta categoria.');
  }else if(view==='brands'){
    root.append(titleBox('Empresas','Kits de marca e chaves de acesso ao portal.',button('＋ Cadastrar empresa',()=>brandDialog(),'primary')));
    section(root,'Empresas cadastradas',byKind('company').map(item=>{
      const swatches=node('div',null,'swatches');
      for(const color of item.kit.colors){const swatch=node('span',null,'swatch');swatch.style.background=color;swatch.title=color;swatches.append(swatch);}
      return card(node('h3',item.name),swatches,node('small',item.kit.heading+' · '+item.kit.body),
        actions(button('Editar marca',()=>brandDialog(item)),button('Chaves',()=>keysDialog(item)),button('Excluir empresa',()=>deleteCompany(item),'danger')));
    }),'Cadastre a primeira empresa.');
  }else if(view==='approvals'){
    root.append(titleBox('Aprovações','Acompanhe a versão publicada de cada arte.',button('Atualizar',()=>withStatus('Atualizando…',async()=>{await refresh();renderDesk();}))));
    for(const approved of [true,false])section(root,approved?'Aprovadas':'Aguardando aprovação',approvals.filter(item=>!!item.approved===approved).map(item=>{
      const draft=get(item.art,'art');
      return card(node('h3',item.name),node('small',[companyOf(item)?.name,get(item.parent,'folder')?.name,'Versão '+item.version].filter(Boolean).join(' · ')),
        node('p',approved?'Por '+item.approvedBy+' · '+date(item.approved):'Publicada em '+date(item.updated)),
        draft?.version>item.version?node('small','Existe um rascunho mais recente.'):node('small',''),
        button('Abrir arte',()=>{folder=get(item.parent,'folder');openArt(draft);}));
    }),'Nenhuma arte nesta situação.');
  }else if(view==='folder' && folder)renderFolder(root);
}
function folderDialog(template) {
  const companies=byKind('company');
  if(!template&&!companies.length){setView('brands');msg('appStatus','Cadastre uma empresa para criar sua pasta.');return;}
  const name=input('text','',{required:true,maxLength:120});
  const client=select(companies.map(item=>[item.id,item.name]));
  const mode=select([['design','Conteúdos'],['image','Imagens'],['document','Documentos']]);
  dialog(template?'Nova categoria':'Nova pasta',[field(template?'Nome da categoria':'Nome da pasta',name),...(!template?[field('Empresa',client),field('Tipo de pasta',mode)]:[])],
    'Criar pasta',async()=>{
      const created=await api('folder',{name:name.value,company:template?'':client.value,mode:template?'template':mode.value});
      records.push(created);folder=created;setView('folder');
    });
}
function brandDialog(item) {
  const brand=item?.kit || defaultKit, name=input('text',item?.name || '',{required:true,maxLength:100});
  const heading=select(fonts,brand.heading),body=select(fonts,brand.body),notes=textArea(brand.notes || '',4,2500);
  const logo=input('file','',{accept:'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp'});
  const remove=input('checkbox','');
  dialog(item?'Editar kit de marca':'Cadastrar empresa',[field('Empresa',name),field('Fonte de título',heading),field('Fonte de corpo',body),
    field('Enviar logotipo',logo),...(brand.logo?[field('Remover logo atual',remove)]:[]),field('Diretrizes e observações',notes)],'Salvar empresa',async()=>{
    const uploaded=logo.files[0] ? await upload(logo.files[0]) : null;
    const saved=await api('company',{id:item?.id,name:name.value,kit:{colors:brand.colors || defaultKit.colors,heading:heading.value,body:body.value,
      logo:uploaded?.id || (remove.checked?'':brand.logo),notes:notes.value}});
    records=records.filter(record=>record.id!==saved.id);records.push(saved);renderDesk();
  });
}
function deleteCompany(item){
  const typed=input('text','',{required:true,autocomplete:'off'});
  dialog('Excluir empresa',[node('p','Os acessos, álbuns e materiais da empresa serão removidos. Seus arquivos irão para a lixeira do Drive.'),
    field('Digite '+item.name+' para confirmar',typed)],'Excluir empresa',async()=>{
      if(typed.value!==item.name)throw new Error('Digite o nome da empresa exatamente como aparece no cadastro.');
      await api('deleteCompany',{id:item.id});
      await refresh();renderDesk();
    });
}
function keysDialog(item,editing=null) {
  const label=input('text',editing?.name || '',{required:true,maxLength:100,placeholder:'Ex. Equipe de marketing'});
  const list=node('div',null,'stack');
  for(const key of byKind('key').filter(key=>key.company===item.id))list.append(actions(node('span',key.name+' · '+(key.revoked?'Revogada':'Ativa')),
    ...(!key.revoked?[button('Editar',()=>keysDialog(item,key)),button('Revogar',async()=>{
      if(!confirm('Revogar esta chave de acesso?'))return;
      try{const saved=await api('revokeKey',{id:key.id});records=records.map(record=>record.id===saved.id?saved:record);keysDialog(item);}
      catch(error){msg('dialogStatus',error.message);}
    },'danger')]:[])));
  const custom=input('text',editing?'':uid().replace(/-/g,''),{required:!editing,autocomplete:'off',spellcheck:false});
  dialog(editing?'Editar acesso':'Chaves de '+item.name,[list,field('Nome do acesso',label),
    field(editing?'Nova chave (opcional)':'Chave escolhida por você',custom),
    node('small',editing?'Deixe a nova chave em branco para manter a atual.':'O nome fica salvo no cadastro. Copie a chave para enviar à empresa.')],
    editing?'Salvar acesso':'Cadastrar chave',async()=>{
      const result=await api(editing?'editKey':'issueKey',{id:editing?.id,company:item.id,name:label.value,keyValue:custom.value});
      const {key,...record}=result;
      records=records.filter(entry=>entry.id!==record.id);records.push(record);
      if(!key){keysDialog(item);return false;}
      const secret=input('text',key,{readOnly:true,className:'key-display'});
      dialog('Chave salva',[node('p','Copie a chave para enviar à empresa.'),secret,
        button('Copiar chave',async()=>{try{await copyText(key);msg('dialogStatus','Chave copiada.');}catch(error){msg('dialogStatus',error.message);}}),
        button('Voltar às chaves',()=>keysDialog(item))]);
      return false;
    });
}
const artPreviewQueue=[];
const previewDocs=new Map();
let artPreviewRunning=false;
function queueArtPreview(item,frame,brand){
  artPreviewQueue.push({item,frame,brand});
  if(artPreviewRunning)return;
  artPreviewRunning=true;
  (async()=>{
    while(artPreviewQueue.length){
      const {item,frame,brand}=artPreviewQueue.shift();
      if(!frame.isConnected || !accessKey)continue;
      try{
        let entry=previewDocs.get(item.id);
        if(!entry || entry.version!==item.version){
          entry={version:item.version,doc:(await api('open',{id:item.id})).doc};
          if(!accessKey)continue;
          previewDocs.set(item.id,entry);
        }
        const composition=entry.doc;
        if(!frame.isConnected || !accessKey)continue;
        const designBrand=composition.branding || brand;
        const resources=composition.layers.filter(layer=>!layer.hidden&&layer.type==='image').map(layer=>requestImage(layerAsset(layer,designBrand)));
        if(document.fonts)for(const item of composition.layers.filter(layer=>!layer.hidden&&layer.type==='text'))resources.push(document.fonts.load(fontSpec(item,designBrand),item.text||'Aa'));
        await Promise.allSettled(resources);
        if(!frame.isConnected || !accessKey)continue;
        const thumb=node('canvas');thumb.width=270;thumb.height=Math.round(composition.height/4);
        const painter=thumb.getContext('2d');painter.scale(.25,.25);
        renderArt(painter,false,composition,designBrand);
        thumb.setAttribute('aria-label','Prévia de '+item.name);
        frame.replaceChildren(thumb);
      }catch{if(frame.isConnected)frame.replaceChildren(node('small','Prévia indisponível'));}
    }
    artPreviewRunning=false;
  })();
}
let modelIndex=[];
function renderFolder(root) {
  const isArt=['design','template'].includes(folder.mode),isTemplate=folder.mode==='template';
  const subtitle=[modes[folder.mode],companyOf(folder)?.name].filter(Boolean).join(' · ');
  const items=isArt?artItems():byKind('file').filter(item=>item.parent===folder.id);
  root.append(titleBox(folder.name,subtitle,button('← Voltar',()=>setView(isTemplate?'templates':'home')),
    button(isArt?'＋ Novo modelo':'＋ Enviar arquivos',isArt?()=>newArtDialog():()=>uploadFolderDialog(),'primary'),
    
    ...(folder.mode==='design'&&items.length?[button('Publicar pasta',()=>publishFolder('appStatus'),'primary')]:[])));
  if(!items.length)root.append(node('p',isArt?'Escolha Nova arte e defina Feed ou Stories para começar.':'Envie arquivos para a empresa acessar no portal.','hint'));
  const grid=node('div',null,'grid'),previews=[];
  for(const item of items){
    const publication=approvals.find(review=>review.art===item.id), model=modelIndex.find(entry=>entry.parent===item.id);
    const frame=isArt?button('',()=>openArt(item),'art-preview'):null;
    if(frame){frame.append(node('small','Carregando prévia…'));frame.setAttribute('aria-label','Abrir '+item.name);previews.push([item,frame,companyOf(folder)?.kit || defaultKit]);}
    grid.append(card(...(frame?[frame]:[]),node('h3',isTemplate?modelTitle(item.name):item.name),node('small',isArt?format(item.height):item.type),
      ...(isTemplate?[node('span',model?'Publicado · '+model.count+' foto(s)'+(model.version!==item.version?' · rascunho mais recente':''):'Rascunho','badge')]:isArt?[node('span',publication?(publication.approved?'Aprovada':'Aguardando aprovação')+(publication.version<item.version?' · Rascunho atualizado':''):'Rascunho','badge'+(publication?.approved?' approved':''))]:[]),
      actions(isArt?button('Abrir no editor',()=>openArt(item)):button('Baixar arquivo',()=>withStatus('Preparando download…',async()=>{const file=await api('download',{id:item.id});download(asBlob(file),file.name);})),button('Excluir',()=>removeContent(item),'danger'))));
  }
  if(items.length)root.append(grid);
  for(const entry of previews)queueArtPreview(...entry);
}
function removeContent(item){
  dialog(item.kind==='art'?'Excluir arte':'Excluir arquivo',[
    node('p','Excluir “'+item.name+'” da pasta?'),
    node('small',item.kind==='art'?'A arte e sua publicação, se houver, serão retiradas do portal.':'O arquivo será retirado do portal.')
  ],'Confirmar exclusão',async()=>{
    await api('deleteContent',{id:item.id,folder:folder.id});
    records=records.filter(record=>record.id!==item.id);
    approvals=approvals.filter(record=>record.art!==item.id);
    if(art?.id===item.id){doc=null;art=null;dirty=false;selectItems([]);setView('folder');}
    else renderDesk();
  });
}
async function upload(file,folderId='') {
  const item=await api('upload',{folder:folderId,name:file.name,type:file.type||'application/octet-stream',base64:await data64(file)});
  records.push(item);return item;
}
function uploadFolderDialog() {
  const control=input('file','',{multiple:true,required:true,accept:folder.mode==='image'?'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp':''});
  const target=folder.id, done=new Set();
  dialog('Enviar arquivos',[field('Arquivos de até 12 MB cada',control)],'Enviar',async()=>{
    const files=[...control.files], errors=[];
    for(const [i,file] of files.entries()){
      const key=[i,file.name,file.size,file.lastModified].join(':');if(done.has(key))continue;
      msg('dialogStatus','Enviando '+(i+1)+' de '+files.length+' · '+file.name,true);
      try{await upload(file,target);done.add(key);}catch(error){errors.push(file.name+' · '+error.message);}
    }
    renderDesk();
    if(errors.length)throw new Error(errors.join(' | '));
  });
}
function blankDoc(title,height) {
  return {title,height,width:1080,caption:'',background:'#ffffff',backgroundSlot:'',layers:[]};
}
function newArtDialog() {
  const name=input('text','',{required:true,maxLength:120});
  const type=select([['1350',format(1350)],['1920',format(1920)]]);
  dialog('Novo modelo',[field('Título',name),field('Formato',type)],'Criar e abrir',async()=>{
    if(dirty){await save();}
    const created=blankDoc(name.value.trim(),Number(type.value));
    const item=await api('save',{folder:folder.id,doc:created});
    records.push(item);startStudio(item,created);
  });
}
async function openArt(item) {
  if(!item || !await maybeSave())return;
  return withStatus('Abrindo arte…',async()=>{
    const result=await api('open',{id:item.id});
    folder=get(item.parent,'folder');startStudio(result.art,result.doc);
  });
}
const categorySeparator=' ⟦MAX:';
const modelTitle=value=>value.endsWith('⟧') && value.includes(categorySeparator) ? value.slice(0,value.lastIndexOf(categorySeparator)) : value;
function startStudio(item,documentData) {
  if(folder.mode==='template')documentData.title=modelTitle(documentData.title);
  art=item;doc=documentData;selectItems([]);$('inlineText').hidden=true;history=[];future=[];dirty=false;drawing=null;generation++;
  canvas.width=doc.width;canvas.height=doc.height;
  $('artTitle').value=doc.title;$('caption').value=doc.caption || '';
  $('captionField').hidden=false;
  $('artFormat').textContent=format(doc.height);
  $('templateTools').hidden=folder.mode!=='template';$('publishArt').hidden=folder.mode==='template';
  $('pageBackground').value=doc.background;
  $('zoom').value='fit';
  setView('studio');renderUI();
  requestAnimationFrame(fit);
  msg('studioStatus','');
}
function currentSnapshot(){return {doc:clone(doc),selected,extraSelection:[...extraSelection]};}
function record(snapshot) {
  history.push(snapshot);if(history.length>45)history.shift();future=[];dirty=true;
}
function change(action) {
  if(!doc || locked)return;
  const original=currentSnapshot();action();record(original);renderUI();
}
function undo(from,to) {
  if(locked || !from.length)return;
  to.push(currentSnapshot());const last=from.pop();doc=last.doc;selected=last.selected;extraSelection=last.extraSelection;dirty=true;
  $('artTitle').value=doc.title;$('caption').value=doc.caption || '';$('pageBackground').value=doc.background;
  renderUI();
}
async function save() {
  if(!doc || !art)return false;
  doc.title=$('artTitle').value.trim();
  if(!doc.title)throw new Error('Dê um título à arte.');
  const title=folder.mode==='template'?doc.title+categorySeparator+folder.name+'⟧':doc.title;
  if(title.length>120)throw new Error('O título da arte e o nome da categoria juntos ultrapassam o limite. Encurte o título.');
  if(!dirty && title===art.name)return true;
  const result=await api('save',{id:art.id,folder:folder.id,version:art.version,doc:{...doc,title}});
  art=result;records=records.map(item=>item.id===art.id?art:item);dirty=false;
  renderArtList();return true;
}
function refreshToolbar() {
  for (const id of ['withdrawModel']) {
    $(id).hidden = folder?.mode !== 'template';
    $(id).disabled = locked || !art;
  }
  for(const id of ['undo','redo','downloadArt','saveArt','removeArt','publishArt','newArt','backFolder','artTitle','caption','pageBackground','addImage','chooseImage','personalize']){
    $(id).disabled=locked;
  }
  $('undo').disabled ||= !history.length;$('redo').disabled ||= !future.length;
  $('deleteSelection').disabled=locked || !currentLayer();
  $('studio').setAttribute('aria-busy',String(locked));
  canvas.style.opacity=locked?'.75':'1';
  $('saveArt').textContent=folder?.mode==='template'?'Salvar modelo':dirty?'Salvar alterações':'Salvar';
}
function renderArtList() {
  $('artList').replaceChildren(...artItems().map(item=>button(modelTitle(item.name),()=>openArt(item),
    'art-row'+(item.id===art?.id?' active':''))));
}
function renderUI() {refreshToolbar();renderArtList();renderLayers();renderSelectionTools();renderProperties();queueRender();}
function labelFor(layer){return layer.label || (layer.type==='text' ? layer.text.split('\n')[0].slice(0,30) : shapeNames[layer.type] || (layer.type==='image'?'Imagem':'Grupo'));}
function renderLayers() {
  const rows=[...doc.layers].reverse().map(layer=>{
    const row=node('div',null,'layer-row');
    const label=button((layer.group?'◫ ':'')+labelFor(layer),event=>{selectLayer(layer,event.shiftKey||event.ctrlKey||event.metaKey);renderUI();},selection().includes(layer)?'active':'');
    label.title=labelFor(layer);
    const visibility=button(layer.hidden?'Mostrar':'Ocultar',()=>change(()=>{layer.hidden=!layer.hidden;}),'mini');
    const lock=button(layer.locked?'Destravar':'Travar',()=>change(()=>{layer.locked=!layer.locked;}),'mini');
    const grip=button('⠿',event=>{selectLayer(layer,event.shiftKey||event.ctrlKey||event.metaKey);renderUI();},'layer-grip');
    grip.title='Arraste para mudar a ordem';grip.setAttribute('aria-label','Reordenar '+labelFor(layer));
    row.draggable=!locked;
    row.ondragstart=event=>{
      if(locked){event.preventDefault();return;}
      draggedLayer=layer.id;event.dataTransfer.setData('text/plain',layer.id);event.dataTransfer.effectAllowed='move';
    };
    row.ondragover=event=>{
      if(!draggedLayer || draggedLayer===layer.id)return;
      event.preventDefault();event.dataTransfer.dropEffect='move';
      row.classList.toggle('drop-top',aboveRow(event,row));row.classList.toggle('drop-bottom',!aboveRow(event,row));
    };
    row.ondragleave=event=>{if(!row.contains(event.relatedTarget))row.classList.remove('drop-top','drop-bottom');};
    row.ondrop=event=>{
      event.preventDefault();
      const from=draggedLayer;draggedLayer='';
      if(from && from!==layer.id)reorderLayer(from,layer.id,aboveRow(event,row));
    };
    row.ondragend=()=>{draggedLayer='';row.classList.remove('drop-top','drop-bottom');};
    row.append(label,grip,visibility,lock);return row;
  });
  $('layers').replaceChildren(...(rows.length?rows:[node('small','Adicione elementos para criar camadas.')]));
}
function aboveRow(event,row){const box=row.getBoundingClientRect();return event.clientY<box.top+box.height/2;}
function reorderLayer(from,to,above) {
  const moving=doc.layers.find(item=>item.id===from);
  if(!moving || !doc.layers.some(item=>item.id===to))return;
  change(()=>{
    doc.layers=doc.layers.filter(item=>item.id!==from);
    doc.layers.splice(doc.layers.findIndex(item=>item.id===to)+(above?1:0),0,moving);
    selectItems([moving]);
  });
}
const limited=(n,min,max)=>Math.min(max,Math.max(min,n));
function layer(type,properties={}) {
  const base={id:uid(),type,x:100,y:150,w:430,h:260,rotation:0,opacity:100,color:'#a51f35',colorSlot:'',label:'',locked:false,hidden:false};
  if(type==='text')Object.assign(base,{text:'Seu título aqui',font:'Inter',fontRole:'heading',size:86,bold:true,italic:false,align:'left',lineHeight:1.14,letterSpacing:0,w:850,h:230});
  if(type==='image')Object.assign(base,{asset:'',slot:'',fit:'cover',w:600,h:480});
  if(type==='gradient'){base.color2='#e6b658';base.color2Slot='';}
  if(type==='glow')Object.assign(base,{color:'#f65f9b',w:650,h:480});
  if(type==='softShadow')Object.assign(base,{color:'#161c26',w:510,h:160,opacity:65});
  if(type==='line')Object.assign(base,{h:18,w:550});
  return {...base,...properties};
}
function addLayer(type,properties) {
  const item=layer(type,properties);
  change(()=>{doc.layers.push(item);selectItems([item]);});
  if(type==='text')editCanvasText(item,true);
}
function fontFor(item,brand=kit()) { return item.fontRole ? (brand[item.fontRole] || item.font) : item.font; }
function fontSpec(item,brand=kit()) { return [item.italic?'italic':'normal',item.bold?'700':'400',item.size+'px','"'+fontFor(item,brand)+'", sans-serif'].join(' '); }
function layerAsset(item,brand=kit()) { return item.slot==='logo' ? (brand.logo || item.asset) : item.asset; }
function requestImage(id) {
  if(!id)return Promise.resolve(null);
  if(!images.has(id)){
    const image=api('download',{id}).then(asBlob).then(blob=>createImageBitmap(blob));
    const entry={bitmap:null,error:null,image};
    image.then(bitmap=>{entry.bitmap=bitmap;queueRender();},error=>{entry.error=error;queueRender();});
    images.set(id,entry);
  }
  return images.get(id).image;
}
function queueRender(){
  if(renderPending)return;
  renderPending=true;requestAnimationFrame(()=>{renderPending=false;if(doc && view==='studio')renderArt(ctx,true);});
}
function wrappedLines(painter,text,maxWidth) {
  const lines=[];
  for(const paragraph of text.split('\n')){
    let line='';
    for(const word of paragraph.split(/\s+/)){
      const combined=line?line+' '+word:word;
      if(line && painter.measureText(combined).width>maxWidth){lines.push(line);line=word;}
      else line=combined;
    }
    lines.push(line);
  }
  return lines;
}
function polygon(painter,points) {
  painter.beginPath();points.forEach(([x,y],index)=>index?painter.lineTo(x,y):painter.moveTo(x,y));painter.closePath();
}
const hexRGB=color=>[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
function withDuotone(bitmap,asset,effect,max) {
  if(!effect?.enabled)return bitmap;
  const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
  const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
  const key=[asset,width,height,effect.dark,effect.light,effect.amount].join(':');
  if(duotoneCache.has(key))return duotoneCache.get(key);
  const work=node('canvas');work.width=width;work.height=height;
  const painter=work.getContext('2d',{willReadFrequently:true});
  painter.drawImage(bitmap,0,0,width,height);
  const pixels=painter.getImageData(0,0,width,height);
  const a=hexRGB(effect.dark),b=hexRGB(effect.light),amount=effect.amount/100;
  for(let i=0;i<pixels.data.length;i+=4){
    const l=(pixels.data[i]*.2126+pixels.data[i+1]*.7152+pixels.data[i+2]*.0722)/255;
    for(let c=0;c<3;c++)pixels.data[i+c]=pixels.data[i+c]*(1-amount)+(a[c]+(b[c]-a[c])*l)*amount;
  }
  painter.putImageData(pixels,0,0);
  if(duotoneCache.size>=8)duotoneCache.delete(duotoneCache.keys().next().value);
  duotoneCache.set(key,work);
  return work;
}
function drawLayer(painter,item,preview,brand=kit()) {
  const {w,h}=item;
  painter.save();painter.translate(item.x+w/2,item.y+h/2);painter.rotate(item.rotation*Math.PI/180);painter.scale(item.flipX?-1:1,item.flipY?-1:1);painter.translate(-w/2,-h/2);
  painter.globalAlpha=item.opacity/100;painter.fillStyle=item.color;
  if(item.shadow?.enabled){
    painter.shadowColor=item.shadow.color;painter.shadowBlur=item.shadow.blur;
    painter.shadowOffsetX=item.shadow.x;painter.shadowOffsetY=item.shadow.y;
  }
  if(item.type==='text'){
    painter.beginPath();painter.rect(0,0,w,h);painter.clip();
    painter.font=fontSpec(item,brand);painter.textAlign=item.align;painter.textBaseline='top';
    if('letterSpacing' in painter)painter.letterSpacing=item.letterSpacing+'px';
    const x=item.align==='center'?w/2:item.align==='right'?w:0;
    wrappedLines(painter,item.text,w).forEach((line,i)=>painter.fillText(line,x,i*item.size*item.lineHeight,w));
  }else if(item.type==='image'){
    const asset=layerAsset(item,brand);
    if(asset)requestImage(asset).catch(()=>{});
    const bitmap=images.get(asset)?.bitmap;
    const frame=imageFramePath(w,h,item.frame);
    if(bitmap){
      const scale=item.fit==='contain'?Math.min(w/bitmap.width,h/bitmap.height):Math.max(w/bitmap.width,h/bitmap.height);
      const iw=bitmap.width*scale,ih=bitmap.height*scale;
      const effect=item.duotone;
      const source=withDuotone(bitmap,asset,effect,Math.min(3072,Math.max(256,iw,ih)));
      if(item.blur)painter.filter='blur('+item.blur+'px)';
      if(item.shadow?.enabled){
        painter.fillStyle=item.shadow.color;painter.fill(frame);painter.shadowColor='transparent';
      }
      painter.clip(frame);painter.drawImage(source,(w-iw)/2,(h-ih)/2,iw,ih);
    }else if(preview){
      painter.clip(frame);
      painter.fillStyle='#d8e0e4';painter.fillRect(0,0,w,h);painter.fillStyle='#304656';
      painter.font='26px sans-serif';painter.textAlign='center';painter.textBaseline='middle';
      painter.fillText(images.get(asset)?.error?'Imagem indisponível':asset?'Carregando…':item.label || 'Espaço para imagem',w/2,h/2,w*.9);
    }
  }else{
    painter.beginPath();
    if(item.type==='ellipse')painter.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2);
    else if(item.type==='round'&&painter.roundRect)painter.roundRect(0,0,w,h,Math.min(48,w/3,h/3));
    else if(item.type==='ring'){
      painter.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2);
      painter.moveTo(w*.83,h/2);painter.ellipse(w/2,h/2,w*.33,h*.33,0,0,Math.PI*2,true);
    }
    else if(item.type==='diamond')polygon(painter,[[w/2,0],[w,h/2],[w/2,h],[0,h/2]]);
    else if(['glow','softShadow'].includes(item.type)){
      painter.save();painter.scale(w/2,h/2);
      const glow=painter.createRadialGradient(1,1,0,1,1,1);
      const [r,g,b]=hexRGB(item.color);
      glow.addColorStop(0,'rgba('+[r,g,b,1].join(',')+')');
      glow.addColorStop(.42,'rgba('+[r,g,b,.58].join(',')+')');
      glow.addColorStop(1,'rgba('+[r,g,b,0].join(',')+')');
      painter.fillStyle=glow;painter.fillRect(0,0,2,2);painter.restore();painter.restore();return;
    }
    else if(item.type==='triangle')polygon(painter,[[w/2,0],[w,h],[0,h]]);
    else if(item.type==='arrow')polygon(painter,[[0,h*.3],[w*.65,h*.3],[w*.65,0],[w,h/2],[w*.65,h],[w*.65,h*.7],[0,h*.7]]);
    else if(['star','hex','burst'].includes(item.type)){
      const n=item.type==='star'?10:item.type==='burst'?24:6;
      polygon(painter,Array.from({length:n},(_,i)=>{
        const angle=i*2*Math.PI/n-Math.PI/2, r=i%2 ? (n===10?.43:n===24?.78:1):1;
        return [w/2*(1+r*Math.cos(angle)),h/2*(1+r*Math.sin(angle))];
      }));
    }else{
      if(item.type==='gradient'){
        const gradient=painter.createLinearGradient(0,0,w,h);gradient.addColorStop(0,item.color);gradient.addColorStop(1,item.color2);
        painter.fillStyle=gradient;
      }
      painter.rect(0,0,w,h);
    }
    painter.fill();
  }
  painter.restore();
}
function renderArt(painter,preview,composition=doc,brand=kit(composition)) {
  painter.clearRect(0,0,composition.width,composition.height);
  painter.fillStyle=composition.background;
  painter.fillRect(0,0,composition.width,composition.height);
  for(const item of composition.layers)if(!item.hidden)drawLayer(painter,item,preview,brand);
  const chosen=preview?selection():[];
  for(const item of chosen.filter(item=>!item.hidden)){
    const scale=doc.width/(canvas.clientWidth || doc.width),edge=2*scale,handle=9*scale;
    painter.save();painter.translate(item.x+item.w/2,item.y+item.h/2);painter.rotate(item.rotation*Math.PI/180);painter.translate(-item.w/2,-item.h/2);
    painter.lineWidth=edge;painter.strokeStyle='#bc2945';painter.strokeRect(0,0,item.w,item.h);
    if(!item.locked && chosen.length===1){
      painter.fillStyle='#fff';
      for(const [x,y] of handles(item)){painter.fillRect(x-handle/2,y-handle/2,handle,handle);painter.strokeRect(x-handle/2,y-handle/2,handle,handle);}
    }
    painter.restore();
  }
}
function fit() {
  if(!doc || view!=='studio')return;
  const scale=$('zoom').value==='fit'?Math.max(.065,Math.min(($('stage').clientWidth-34)/doc.width,($('stage').clientHeight-34)/doc.height)):Number($('zoom').value);
  canvas.style.width=doc.width*scale+'px';canvas.style.height=doc.height*scale+'px';
  queueRender();
}
function canvasPoint(event) {
  const box=canvas.getBoundingClientRect();
  return {x:(event.clientX-box.left)*doc.width/box.width,y:(event.clientY-box.top)*doc.height/box.height};
}
function localPoint(item,point) {
  const dx=point.x-item.x-item.w/2,dy=point.y-item.y-item.h/2,r=-item.rotation*Math.PI/180;
  return {x:dx*Math.cos(r)-dy*Math.sin(r)+item.w/2,y:dx*Math.sin(r)+dy*Math.cos(r)+item.h/2};
}
const handleAxes=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
const handles=item=>handleAxes.map(([x,y])=>[(x+1)*item.w/2,(y+1)*item.h/2]);
function hitHandle(item,point,tolerance) {
  if(!item||item.hidden||item.locked)return -1;
  const local=localPoint(item,point);
  return handles(item).findIndex(([x,y])=>Math.abs(local.x-x)<tolerance&&Math.abs(local.y-y)<tolerance);
}
canvas.onpointerdown=event=>{
  if(!doc || locked || drawing || event.button!==0)return;
  canvas.focus({preventScroll:true});
  const point=canvasPoint(event),old=currentLayer(),tolerance=12*doc.width/canvas.clientWidth;
  const handle=selection().length===1?hitHandle(old,point,tolerance):-1;
  const found=handle>=0?old:[...doc.layers].reverse().find(item=>{
    if(item.hidden)return false;
    const p=localPoint(item,point);
    if(item.type==='image' && item.frame)return ctx.isPointInPath(imageFramePath(item.w,item.h,item.frame),p.x,p.y);
    return p.x>=0&&p.y>=0&&p.x<=item.w&&p.y<=item.h;
  });
  const add=event.shiftKey||event.ctrlKey||event.metaKey;
  selectLayer(found,add,true);renderUI();
  if(!found || add || !editableSelection().length)return;
  canvas.setPointerCapture(event.pointerId);
  drawing={point,item:found,start:clone(found),snapshot:currentSnapshot(),handle,pointer:event.pointerId,moved:false,items:editableSelection().map(item=>({item,x:item.x,y:item.y}))};
  canvas.style.cursor=handle>=0?'grabbing':'move';
};
function resizeItem(item,start,axis,dx,dy,keepRatio) {
  const [ax,ay]=axis, rad=start.rotation*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  let width=ax?Math.max(8,start.w+ax*(dx*c+dy*s)):start.w;
  let height=ay?Math.max(8,start.h+ay*(-dx*s+dy*c)):start.h;
  if((keepRatio || item.type==='text') && ax && ay){
    const factor=Math.abs(width/start.w-1)>Math.abs(height/start.h-1)?width/start.w:height/start.h;
    const fit=Math.max(factor,8/start.w,8/start.h);
    width=start.w*fit;height=start.h*fit;
    if(item.type==='text')item.size=Math.max(1,Math.round(start.size*fit*10)/10);
  }
  item.w=Math.round(width);item.h=Math.round(height);
  const dw=(item.w-start.w)/2,dh=(item.h-start.h)/2;
  item.x=Math.round(start.x+ax*dw*c-ay*dh*s-dw);
  item.y=Math.round(start.y+ax*dw*s+ay*dh*c-dh);
}
canvas.onpointermove=event=>{
  if(!doc || locked || (drawing && drawing.pointer!==event.pointerId))return;
  const p=canvasPoint(event);
  if(!drawing){
    const hit=selection().length===1?hitHandle(currentLayer(),p,12*doc.width/canvas.clientWidth):-1;
    canvas.style.cursor=hit<0?'default':['nwse-resize','ns-resize','nesw-resize','ew-resize'][hit%4];return;
  }
  const {point,item,start,handle}=drawing,dx=p.x-point.x,dy=p.y-point.y;
  if(!drawing.moved && Math.hypot(dx,dy)<2)return;
  drawing.moved=true;
  if(handle>=0)resizeItem(item,start,handleAxes[handle],dx,dy,event.shiftKey||item.type==='image'&&!event.altKey);
  else for(const entry of drawing.items){entry.item.x=Math.round(entry.x+dx);entry.item.y=Math.round(entry.y+dy);}
  queueRender();
};
function endDrag(event){
  if(!drawing || event.pointerId!==drawing.pointer)return;
  const {moved,snapshot,item,handle}=drawing;
  if(moved)record(snapshot);
  drawing=null;canvas.style.cursor='default';renderUI();
  if(!moved && handle<0 && event.type==='pointerup')editCanvasText(item);
}
canvas.onpointerup=endDrag;canvas.onpointercancel=endDrag;canvas.onlostpointercapture=endDrag;
function control(label,type,current,apply,options) {
  const el=type==='select'?select(options,current):type==='textarea'?textArea(current):input(type,current,options);
  el.onchange=()=>change(()=>apply(type==='number'?Number(el.value):type==='checkbox'?el.checked:el.value));
  if(type==='checkbox')el.checked=current;
  return field(label,el);
}
function moveLayer(item,delta) {
  const i=doc.layers.indexOf(item),next=i+delta;
  if(next>=0&&next<doc.layers.length)change(()=>{doc.layers.splice(i,1);doc.layers.splice(next,0,item);});
}
function setLayerColor(item,color,unifyGradient=false){
  item.color=color;
  item.colorSlot='';
  if(unifyGradient && item.type==='gradient'){
    item.color2=color;
    item.color2Slot='';
  }
}
function renderSelectionTools(){
  const root=$('selectionTools'),items=selection();
  if(!items.length){root.replaceChildren();return;}
  const colors=items.length>1 || items[0].group
    ? doc.layers.filter(layer=>!layer.locked && layer.type!=='image'
      && (items.includes(layer) || (layer.group && items.some(item=>item.group===layer.group))))
    : [];
  const groupColor=colors.length
    ? [control('Cor da seleção','color',colors[0].color,value=>colors.forEach(layer=>setLayerColor(layer,value,true)))]
    : [];
  const opacity=control('Opacidade da seleção %','number',items[0].opacity,value=>editableSelection().forEach(item=>{item.opacity=limited(value,0,100);}),{min:0,max:100});
  const scaleSelection=factor=>{
    const targets=editableSelection();if(!targets.length)return;
    const boxes=targets.map(bounds);
    const x=(Math.min(...boxes.map(box=>box.left))+Math.max(...boxes.map(box=>box.right)))/2;
    const y=(Math.min(...boxes.map(box=>box.top))+Math.max(...boxes.map(box=>box.bottom)))/2;
    change(()=>targets.forEach(item=>{
      const width=Math.max(8,item.w*factor),height=Math.max(8,item.h*factor);
      item.x=x+(item.x+item.w/2-x)*factor-width/2;
      item.y=y+(item.y+item.h/2-y)*factor-height/2;
      item.w=width;item.h=height;
      if(item.type==='text')item.size=limited(item.size*factor,8,400);
    }));
  };
  const command=actions(button('Duplicar',duplicateSelection),button('Agrupar',()=>groupSelected()),button('Desagrupar',()=>groupSelected(true)));
  command.classList.add('selection-actions');
  const align=actions(...[['left','Esquerda'],['center','Centro'],['right','Direita'],['top','Topo'],['middle','Meio'],['bottom','Base']].map(([side,label])=>button(label,()=>alignSelection(side))));
  align.classList.add('selection-actions');
  root.replaceChildren(node('small',items.length+' '+(items.length===1?'elemento selecionado':'elementos selecionados')),command,...groupColor,opacity,align,actions(button('Centralizar no alvo',centerSelection),button('− 10%',()=>scaleSelection(.9)),button('+ 10%',()=>scaleSelection(1.1))));
}
function renderProperties(){
  const root=$('properties'),item=currentLayer();
  if(!item || selection().length>1){root.replaceChildren(...(!item?[node('small','Selecione uma camada na arte.')]:[]));return;}
  const set=key=>value=>{item[key]=value;};
  const values=node('div',null,'twocol');
  for(const [label,key,min,max] of [['X','x',-5000,5000],['Y','y',-5000,5000],['Largura','w',8,8000],['Altura','h',8,8000],['Giro','rotation',-360,360],['Opacidade %','opacity',0,100]]){
    values.append(control(label,'number',item[key],value=>{item[key]=limited(value,min,max);},{min,max,step:1}));
  }
  const parts=[control('Nome da camada','text',item.label,set('label'),{maxLength:120}),values,
    actions(button('Girar −90°',()=>change(()=>{item.rotation=(item.rotation-90)%360;})),
      button('Girar +90°',()=>change(()=>{item.rotation=(item.rotation+90)%360;})))];
  if(item.type!=='image' && !item.group)parts.unshift(control('Cor do elemento','color',item.color,value=>setLayerColor(item,value)));
  if(item.type==='gradient')parts.push(
    control('Cor final do degradê','color',item.color2,value=>{item.color2=value;item.color2Slot='';}));
  if(item.type==='text')parts.push(button('Editar texto na arte',()=>editCanvasText(item)),button('Ver prévia das fontes',()=>fontGallery(item)),control('Fonte','select',item.font,value=>{item.font=value;item.fontRole='';},fonts),
    control('Fonte do kit','select',item.fontRole,set('fontRole'),[['','Fonte livre'],['heading','Títulos'],['body','Textos']]),
    control('Tamanho','number',item.size,value=>{item.size=limited(value,8,400);},{min:8,max:400}),
    control('Alinhamento','select',item.align,set('align'),[['left','Esquerda'],['center','Centro'],['right','Direita']]),
    control('Entrelinhas','number',item.lineHeight,value=>{item.lineHeight=limited(value,.7,3);},{min:.7,max:3,step:.05}),
    control('Espaçamento','number',item.letterSpacing,value=>{item.letterSpacing=limited(value,-8,50);},{min:-8,max:50,step:1}),
    actions(button(item.bold?'Remover negrito':'Negrito',()=>change(()=>{item.bold=!item.bold;})),button(item.italic?'Remover itálico':'Itálico',()=>change(()=>{item.italic=!item.italic;}))));
  if(item.type==='image')parts.push(control('Moldura da imagem','select',item.frame || '',set('frame'),imageFrames),actions(
    button('Espelhar H',()=>change(()=>{item.flipX=!item.flipX;})),
    button('Espelhar V',()=>change(()=>{item.flipY=!item.flipY;}))),
    control('Encaixe','select',item.fit,set('fit'),[['cover','Preencher'],['contain','Ajustar']]),
    control('Espaço substituível','select',item.slot,set('slot'),[['','Imagem fixa'],['photo','Foto substituível'],['logo','Logo da marca']]),
    actions(button('Trocar arquivo',()=>pickUpload(item)),button('Da biblioteca',()=>imageDialog(item))));
  const shadow=item.shadow || {enabled:false,color:'#222222',blur:24,x:0,y:16};
  const setShadow=key=>value=>{item.shadow={...shadow,[key]:value};};
  parts.push(node('h3','Efeitos'),control('Sombra projetada','checkbox',shadow.enabled,setShadow('enabled')));
  if(shadow.enabled)parts.push(control('Cor da sombra','color',shadow.color,value=>{item.shadow={...shadow,color:value,colorSlot:''};}),
    control('Suavidade da sombra','number',shadow.blur,value=>setShadow('blur')(limited(value,0,180)),{min:0,max:180}),
    control('Sombra horizontal','number',shadow.x,value=>setShadow('x')(limited(value,-260,260)),{min:-260,max:260}),
    control('Sombra vertical','number',shadow.y,value=>setShadow('y')(limited(value,-260,260)),{min:-260,max:260}));
  if(item.type==='image'){
    const tone=item.duotone || {enabled:false,dark:'#1d1a30',light:'#ff914f',amount:100};
    const applyTone=key=>value=>{item.duotone={...tone,[key]:value};};
    parts.push(control('Desfoque da foto','number',item.blur || 0,value=>{item.blur=limited(value,0,100);},{min:0,max:100}),
      control('Duotone','checkbox',tone.enabled,applyTone('enabled')));
    if(tone.enabled)parts.push(
      control('Cor das sombras','color',tone.dark,value=>{item.duotone={...tone,dark:value,darkSlot:''};}),
      control('Cor das luzes','color',tone.light,value=>{item.duotone={...tone,light:value,lightSlot:''};}),
      control('Intensidade %','number',tone.amount,value=>applyTone('amount')(limited(value,0,100)),{min:0,max:100}),
      actions(...[['Editorial','#24162f','#f6ad87'],['Esmeralda','#052523','#aee6b7'],['Noturno','#101336','#83c8ff']].map(([name,dark,light])=>
        button(name,()=>change(()=>{item.duotone={...tone,dark,light};})))));
  }
  parts.push(actions(button('Subir',()=>moveLayer(item,1)),button('Descer',()=>moveLayer(item,-1)),
    button('Duplicar',()=>duplicateLayer(item)),button('Excluir',()=>deleteLayer(item),'danger')));
  root.replaceChildren(...parts);
}
function duplicateLayer(item){if(selection().length===1 && currentLayer()===item)duplicateSelection();}
function deleteLayer(item){if(selection().length===1 && currentLayer()===item)deleteSelection();}
const availableImages=company=>records.filter(item=>item.kind==='file'&&item.company===company&&item.type.startsWith('image/'));
let uploadTarget=null;
function pickUpload(item){uploadTarget=item?.id || ''; $('editorImage').click();}
function addAsset(asset,replace='') {
  const existing=doc.layers.find(item=>item.id===replace);
  if(existing)change(()=>{existing.asset=asset.id; selectItems([existing]);});
  else addLayer('image',{asset:asset.id,label:asset.name});
}
$('editorImage').onchange=async()=>{
  const file=$('editorImage').files[0];$('editorImage').value='';
  if(!file||!doc)return;
  const target=uploadTarget,token=generation;
  const asset=await withStatus('Enviando imagem…',()=>upload(file),'studioStatus');
  if(asset && token===generation && doc)addAsset(asset,target);
};
function imageDialog(item) {
  const company=folder.company, images=availableImages(company);
  const brandLogo=companyOf(folder)?.kit.logo;
  const library=[...images,...(brandLogo&&get(brandLogo,'asset')?[get(brandLogo,'asset')]:[])];
  if(!library.length){dialog('Biblioteca de imagens',[node('p','Envie imagens para a pasta da empresa ou use Enviar imagem no editor.')]);return;}
  const choice=select(library.map(asset=>[asset.id,asset.name]));
  dialog('Biblioteca de imagens',[field('Arquivo',choice)],'Usar imagem',async()=>addAsset(get(choice.value),item?.id));
}
function customizeDialog(items) {
  const destinations=byKind('folder').filter(item=>item.mode==='design');
  if(!destinations.length){dialog('Personalizar',[node('p','Crie uma pasta de conteúdos de uma empresa primeiro.')]);return;}
  const destination=select(destinations.map(item=>[item.id,companyOf(item)?.name+' · '+item.name]));
  const panel=node('div',null,'stack'), title=input('text','',{maxLength:60,placeholder:'Opcional'});
  const copies=node('small',items.length+' '+(items.length===1?'arte será copiada.':'artes serão copiadas.'));
  let values=null,templates=null,savedIndexes=new Set(),customLogo=null,customImages=new Map();
  function build(){
    const target=get(destination.value,'folder'),brand=companyOf(target).kit;
    const logo=input('file','',{accept:'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp'});
    const heading=select(fonts,brand.heading), body=select(fonts,brand.body);
    const pictureInputs=[];
    const sharedNames=[...new Set(templates.flatMap(template=>template.layers.filter(item=>item.type==='image'&&item.slot==='photo').map(item=>item.label||'Foto substituível')))];
    for(const name of sharedNames){
      const source=select([['','Manter marcação ou imagem original'],...availableImages(target.company).map(item=>[item.id,item.name])]);
      const uploadInput=input('file','',{accept:'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp'});
      pictureInputs.push({name,source,uploadInput});
    }
    values={logo,heading,body,pictureInputs,target,brand};
    panel.replaceChildren(field('Fonte de títulos',heading),field('Fonte de textos',body),field('Logo alternativa',logo),
      ...(sharedNames.length?[node('h3','Imagens substituíveis')]:[]),...pictureInputs.flatMap(group=>[field(group.name,group.source),field('Ou envie arquivo para '+group.name,group.uploadInput)]));
  }
  destination.onchange=()=>{if(templates&&!savedIndexes.size){customLogo=null;customImages.clear();build();}};
  const loading=node('p','Carregando marcações dos modelos…','status busy');
  dialog('Personalizar pré-design',[copies,field('Pasta da empresa',destination),field('Prefixo dos títulos',title),panel,loading],
    'Criar artes na empresa',async()=>{
      if(!values)throw new Error('Aguarde o carregamento das marcações.');
      destination.disabled=true;title.disabled=true;
      const {logo,heading,body,target,brand,pictureInputs}=values;
      if(logo.files[0]&&!customLogo)customLogo=await upload(logo.files[0]);
      for(const {name,source,uploadInput} of pictureInputs){
        if(uploadInput.files[0]&&!customImages.has(name))customImages.set(name,(await upload(uploadInput.files[0])).id);
        else if(source.value&&!customImages.has(name))customImages.set(name,source.value);
      }
      const branding={...brand,heading:heading.value,body:body.value,logo:customLogo?.id || brand.logo};
      panel.querySelectorAll('input,select').forEach(el=>el.disabled=true);
      for(const [index,template] of templates.entries()){
        if(savedIndexes.has(index))continue;
        msg('dialogStatus','Copiando arte '+(index+1)+' de '+templates.length+'…',true);
        const converted=clone(template);converted.branding=branding;
        converted.title=[title.value.trim(),converted.title].filter(Boolean).join(' ').slice(0,120);
        for(const item of converted.layers)if(item.type==='image'&&item.slot==='photo')item.asset=customImages.get(item.label||'Foto substituível') || item.asset;
        records.push(await api('save',{folder:target.id,doc:converted}));savedIndexes.add(index);
      }
      const wasStudio=view==='studio';
      if(wasStudio){doc=null;art=null;dirty=false;}
      folder=target;setView('folder');
    });
  const dialogToken=$('dialogBody').firstChild;
  (async()=>{
    try{
      templates=[];
      for(const item of items)templates.push((await api('open',{id:item.id})).doc);
      if($('formDialog').open&&$('dialogBody').firstChild===dialogToken){loading.remove();build();}
    }catch(error){if($('dialogBody').firstChild===dialogToken){loading.remove();msg('dialogStatus',error.message);}}
  })();
}
async function makePNG(composition=doc) {
  if(!composition)throw new Error('Abra uma arte.');
  const brand=kit(composition);
  const shown=composition.layers.filter(layer=>!layer.hidden);
  const empty=shown.find(layer=>layer.type==='image'&&!layerAsset(layer,brand));
  if(empty)throw new Error('Preencha ou oculte a camada '+labelFor(empty)+' antes de exportar.');
  const pending=shown.filter(layer=>layer.type==='image').map(layer=>requestImage(layerAsset(layer,brand)));
  if(document.fonts){
    for(const item of shown.filter(layer=>layer.type==='text'))pending.push(document.fonts.load(fontSpec(item,brand),item.text || 'Aa'));
  }
  await Promise.all(pending);
  const output=node('canvas');output.width=composition.width;output.height=composition.height;
  renderArt(output.getContext('2d'),false,composition);
  const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('Não foi possível exportar a arte.');
  return blob;
}

async function publishFolder(target='studioStatus') {
  if(locked || folder?.mode!=='design')return;
  const count=artItems().length;
  if(!count){msg(target,'Crie uma arte antes de publicar.');return;}
  if(!confirm('Publicar a pasta “'+folder.name+'” e todas as suas artes para a empresa?'))return;
  const result=await withStatus('Preparando a pasta…',async()=>{
    if(dirty)await save();
    const folderId=folder.id;
    await refresh();
    const batch=byKind('art').filter(item=>item.parent===folderId), pending=[];
    if(!batch.length)throw new Error('A pasta não tem artes para publicar.');
    for(const [index,item] of batch.entries()){
      if(approvals.some(record=>record.art===item.id&&record.version===item.version))continue;
      msg(target,'Preparando '+(index+1)+' de '+batch.length+' · '+item.name,true);
      try{
        const opened=await api('open',{id:item.id});
        pending.push({item:opened.art,png:await makePNG(opened.doc)});
      }catch(error){throw new Error(item.name+' · '+error.message);}
    }
    let sent=0;
    try{
      for(const [index,{item,png}] of pending.entries()){
        msg(target,'Publicando '+(index+1)+' de '+pending.length+' · '+item.name,true);
        const publication=await api('publish',{id:item.id,version:item.version,base64:await data64(png)});
        approvals=approvals.filter(record=>record.id!==publication.id);approvals.push(publication);sent++;
      }
    }catch(error){throw new Error(sent+' de '+pending.length+' atualizadas. '+error.message+' Você pode tentar novamente.');}
    if(view==='folder')renderDesk();
    else renderArtList();
    return {total:batch.length,sent};
  },target);
  if(result)msg(target,result.sent?'Pasta publicada · '+result.total+' artes disponíveis no portal.':'As '+result.total+' artes da pasta já estão publicadas.');
}
$('undo').onclick=()=>undo(history,future);$('redo').onclick=()=>undo(future,history);
$('newArt').onclick=newArtDialog;
$('backFolder').onclick=()=>go('folder');
$('saveArt').onclick=async()=>{
  if(folder.mode==='template') {
    await withStatus('Salvando modelo…',saveAndPublish,'studioStatus',false);
  } else if(await withStatus('Salvando arte…',save,'studioStatus'))msg('studioStatus','Arte salva.');
};
$('downloadArt').onclick=()=>withStatus('Exportando PNG…',async()=>download(await makePNG(),doc.title+'.png'),'studioStatus');
$('publishArt').onclick=()=>publishFolder();
$('removeArt').onclick=()=>{if(art&&!locked)removeContent(art);};
$('personalize').onclick=async()=>{if(await maybeSave())customizeDialog([art]);};
$('deleteSelection').onclick=deleteSelection;
$('clearSelection').onclick=()=>{selectItems([]);renderUI();};
document.addEventListener('pointerdown',event=>{
  if(view!=='studio'||!selection().length||drawing||$('formDialog').open)return;
  if(!event.target.closest('.tools,.workbar,.canvas-frame,.stage-tools,#design-formDialog')){
    if(!$('inlineText').hidden)$('inlineText').blur();
    selectItems([]);renderUI();
  }
});
$('zoom').onchange=fit;
new ResizeObserver(fit).observe($('stage'));
for(const [id,key] of [['artTitle','title'],['caption','caption'],['pageBackground','background']]){
  $(id).onchange=()=>change(()=>{doc[key]=$(id).value;if(key==='background')doc.backgroundSlot='';});
}
$('addImage').onclick=()=>pickUpload();$('chooseImage').onclick=()=>imageDialog();
const imageFrames=[['','Retângulo'],['circle','Círculo'],['ellipse','Elipse'],['rounded','Cantos arredondados'],['diamond','Losango']];
const gallery=[
  ['Texto','Texto','text',{text:'Aa',fontRole:'',font:'Georgia'}],
  ['Subtítulo','Texto','text',{text:'Abc',fontRole:'body',size:48,bold:false,h:160}],
  ...Object.entries(shapeNames).map(([type,label])=>[label,['gradient','glow','softShadow'].includes(type)?'Efeitos':'Formas',type,{}]),
  ['Espaço de foto','Imagem','image',{slot:'photo',label:'Foto principal'}],
  ...imageFrames.slice(1).map(([frame,name])=>[name,'Imagem','image',{slot:'photo',label:'Foto · '+name,frame,w:520,h:frame==='ellipse'?360:520}]),
  ['Logo do kit','Imagem','image',{slot:'logo',fit:'contain',label:'Logotipo',w:260,h:170}],
  ['Fundo com foto','Imagem','image',{slot:'photo',label:'Foto de fundo'},true]
];
function drawGallery(){
  const category=$('elementCategory').value;
  const cards=gallery.filter(item=>!category||item[1]===category).map(([label,,type,props,background])=>{
    const tile=button('',()=>{
      if(!doc || locked)return;
      if(background){
        change(()=>{
          const item=layer('image',{...props,x:0,y:0,w:doc.width,h:doc.height});
          doc.layers.unshift(item);selectItems([item]);
        });
      }else addLayer(type,type==='text'&&label==='Texto'?{}:props);
    },'element-card');
    tile.title='Adicionar '+label;
    const preview=node('canvas');preview.width=152;preview.height=103;preview.setAttribute('aria-hidden','true');
    const p=preview.getContext('2d');
    const sample=layer(type,{...props,x:23,y:16,w:106,h:type==='line'?10:69});
    if(type==='line')sample.y=46;
    if(type==='text')Object.assign(sample,{x:13,y:10,w:126,h:82,size:label==='Texto'?60:37,align:'center'});
    if(type==='image'){sample.asset='';sample.slot='';sample.label=props.slot==='logo'?'LOGO':'FOTO';}
    drawLayer(p,sample,true,defaultKit);
    tile.append(preview,node('span',label));return tile;
  });
  $('tools').replaceChildren(...cards);
}
$('elementCategory').onchange=drawGallery;
drawGallery();
for(const [id,view] of [['navHome','home'],['navBrands','brands'],['navTemplates','templates'],['navApprovals','approvals']])$(id).onclick=async()=>{
  if(!await maybeSave())return;
  doc=null;art=null;setView(view);
  if(view==='approvals'||view==='home')await withStatus('Atualizando…',async()=>{await refresh();renderDesk();});
};
window.addEventListener('keydown',event=>{
  if(view!=='studio'||locked||$('formDialog').open||event.target.matches('input,textarea,select,[contenteditable=true]'))return;
  const modifier=event.ctrlKey||event.metaKey,key=event.key.toLowerCase();
  if(modifier&&key==='z'){event.preventDefault();event.shiftKey?undo(future,history):undo(history,future);return;}
  if(modifier&&key==='s'){event.preventDefault();$('saveArt').click();return;}
  if(!selection().length)return;
  if(modifier&&key==='c'&&!window.getSelection()?.toString()){event.preventDefault();centerSelection();return;}
  if(modifier&&key==='d'){event.preventDefault();duplicateSelection();return;}
  if(modifier&&key==='g'){event.preventDefault();groupSelected(event.shiftKey);return;}
  if(modifier&&(key==='l'||key==='r')){event.preventDefault();alignSelection(key==='l'?'left':'right');return;}
  if(event.key==='Escape'){selectItems([]);renderUI();return;}
  if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();deleteSelection();return;}
  const offset={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
  if(offset&&editableSelection().length){event.preventDefault();const step=event.shiftKey?10:1;change(()=>editableSelection().forEach(item=>{item.x+=offset[0]*step;item.y+=offset[1]*step;}));}
});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
$('closeDialog').onclick=()=>$('formDialog').close();
$('formDialog').addEventListener('cancel',event=>{if($('closeDialog').disabled)event.preventDefault();});
document.fonts?.ready.then(queueRender);
async function saveAndPublish() {
  await save();
  const images=doc.layers.filter(layer=>!layer.hidden && layer.type==='image');
  if(!images.some(layer=>layer.slot==='photo')) {
    msg('studioStatus','Rascunho salvo. Adicione um espaço de foto para publicar na galeria.');
    return;
  }
  if(images.some(layer=>!layer.slot && !layer.asset)) {
    msg('studioStatus','Rascunho salvo. Preencha as imagens fixas ou marque-as como substituíveis.');
    return;
  }
  let published;
  try { published=await api('model:publish',{id:art.id,version:art.version}); }
  catch(error){throw new Error('Rascunho salvo. Falha ao publicar: '+error.message);}
  modelIndex=modelIndex.filter(entry=>entry.parent!==art.id);modelIndex.push(published);
  msg('studioStatus','Modelo salvo na galeria · '+published.count+' foto(s).');
  renderArtList();
}
$('withdrawModel').onclick=()=>withStatus('Retirando modelo…',async()=>{
  await api('model:withdraw',{id:art.id});
  modelIndex=modelIndex.filter(entry=>entry.parent!==art.id);
  msg('studioStatus','Modelo retirado do portal.');
},'studioStatus',false);

const surface = document.getElementById('designPanel');
function setPanel(open) {
  surface.hidden=!open;
  document.getElementById('photoPanel').hidden=open;
  const [photoRules,designRules]=document.getElementById('maxStyles').sheet.cssRules;
  photoRules.media.mediaText=open?'not all':'all';
  designRules.media.mediaText=open?'all':'not all';
}
window.maxDesign = {
  async open(key,section) {
    if (!await maybeSave()) return false;
    accessKey=key;
    if (!indexReady) await refresh();
    $('app').hidden=false;
    setPanel(true);
    setView(section);
    return true;
  },
  async close() {
    if(!await maybeSave())return false;
    doc=null;art=null;folder=null;view='templates';
    setPanel(false);
    return true;
  },
  reset() {
    for(const entry of images.values())entry.image.then(bitmap=>bitmap.close(),()=>{});
    images.clear();duotoneCache.clear();indexReady=false;previewDocs.clear();
    records=[];approvals=[];modelIndex=[];doc=null;art=null;folder=null;accessKey='';view='templates';
    $('desk').replaceChildren();
  }
};
})();
;
(()=>{

'use strict';
const $ = id => document.getElementById(id);
const controls = [
  ['exposure','Exposição',-2,2,.05], ['contrast','Contraste',-100,100,1],
  ['highlights','Altas luzes',-100,100,1], ['shadows','Sombras',-100,100,1],
  ['temperature','Temperatura',-100,100,1], ['tint','Matiz',-100,100,1],
  ['saturation','Saturação',-100,100,1], ['vibrance','Vibrância',-100,100,1],
  ['sharpness','Nitidez',0,100,1], ['vignette','Vinheta',0,100,1],
  ['fade','Pretos foscos',0,100,1], ['grain','Granulação',0,100,1]
];
const neutral = Object.fromEntries(controls.map(([key]) => [key,0]));
const initial = () => ({tone:{...neutral}, preset:'Original',angle:0,flip:false,crop:''});
const scenes = {
  'Filtros coringa': [
    ['Natural MAX',{highlights:-24,shadows:24,vibrance:12}],
    ['Luz de vitrine',{exposure:.2,highlights:-28,shadows:18,sharpness:14}],
    ['Pele natural',{contrast:-10,tint:4,highlights:-18,shadows:13,saturation:-5}],
    ['Branco limpo',{exposure:.15,temperature:-12,highlights:-21,shadows:12}],
    ['Produto em destaque',{contrast:15,vibrance:18,sharpness:20,highlights:-18}],
    ['Comida apetitosa',{temperature:14,saturation:9,vibrance:18,shadows:13}],
    ['Editorial neutro',{contrast:10,saturation:-15,fade:13,highlights:-25}],
    ['Drama suave',{contrast:21,saturation:-8,shadows:11,vignette:18}],
    ['Filme quente',{temperature:20,tint:6,fade:22,grain:10,highlights:-15}],
    ['Frio urbano',{temperature:-22,tint:7,vibrance:11,contrast:12}],
    ['Retrato luminoso',{exposure:.25,contrast:-12,shadows:27,highlights:-27}],
    ['Monocromático suave',{saturation:-100,contrast:-3,fade:10,shadows:23}]
  ],
  'Dia e sol': [
    ['Sol suave',{highlights:-33,shadows:20,contrast:-8,vibrance:10}],
    ['Cores vivas',{contrast:16,highlights:-25,shadows:15,saturation:9,vibrance:24}],
    ['Contraluz',{exposure:.2,highlights:-43,shadows:55,contrast:-10}]
  ],
  'Tarde e pôr do sol': [
    ['Hora dourada',{temperature:34,highlights:-25,shadows:14,vibrance:17,vignette:12}],
    ['Fim de tarde',{temperature:15,tint:15,contrast:13,highlights:-34,shadows:18}],
    ['Pôr do sol intenso',{temperature:28,tint:13,contrast:19,highlights:-35,vibrance:28}]
  ],
  'Noite e eventos': [
    ['Noite equilibrada',{exposure:.35,shadows:38,highlights:-30,saturation:-8}],
    ['Palco e LED',{highlights:-48,shadows:23,tint:-18,saturation:-16,vibrance:9}],
    ['Cidade à noite',{exposure:.15,contrast:15,temperature:-17,highlights:-35,vignette:16}]
  ],
  'Ambiente interno': [
    ['Luz amarela',{temperature:-38,tint:8,exposure:.15,shadows:20}],
    ['Fluorescente',{tint:36,temperature:9,saturation:-9,shadows:16}],
    ['Janela suave',{highlights:-39,shadows:35,contrast:-6,vibrance:11}]
  ],
  'Nublado e sombra': [
    ['Sombra aberta',{exposure:.2,temperature:22,shadows:30,vibrance:12}],
    ['Nublado vivo',{contrast:21,temperature:12,vibrance:24,highlights:-22}]
  ],
  'Retrato e estúdio': [
    ['Retrato suave',{contrast:-12,highlights:-22,shadows:20,temperature:8,saturation:-6}],
    ['Editorial',{contrast:18,highlights:-15,shadows:10,saturation:-14,sharpness:12}],
    ['Preto e branco',{saturation:-100,contrast:16,highlights:-20,shadows:14}]
  ]
};
Object.entries({
  'Dia e sol': [
    ['Sol de praia',{highlights:-47,shadows:28,temperature:-8,vibrance:25}],
    ['Branco luminoso',{exposure:.24,highlights:-26,shadows:23,contrast:-17,saturation:-8}],
    ['Verde natural',{highlights:-19,shadows:13,tint:5,temperature:9,vibrance:29}],
    ['Sol cinematográfico',{highlights:-36,contrast:24,temperature:17,saturation:-16,vignette:14}],
    ['Fachada nítida',{highlights:-29,shadows:23,contrast:11,sharpness:28}]
  ],
  'Tarde e pôr do sol': [
    ['Âmbar',{exposure:.08,temperature:43,tint:8,highlights:-30,saturation:-9}],
    ['Crepúsculo rosa',{temperature:13,tint:27,highlights:-24,shadows:21,contrast:-8}],
    ['Fim de tarde pastel',{exposure:.19,contrast:-21,temperature:15,tint:8,saturation:-15}],
    ['Hora azul',{temperature:-31,tint:11,highlights:-22,shadows:26,vibrance:18}],
    ['Silhueta',{contrast:28,shadows:-42,highlights:-35,temperature:21,vibrance:22}]
  ],
  'Noite e eventos': [
    ['Flash de festa',{highlights:-44,shadows:22,contrast:12,temperature:8}],
    ['Neon urbano',{temperature:-19,tint:18,contrast:22,vibrance:32,highlights:-23}],
    ['Luz de vela',{exposure:.22,temperature:27,highlights:-31,shadows:29,saturation:-12}],
    ['Evento elegante',{exposure:.18,shadows:32,highlights:-31,saturation:-22,contrast:7}],
    ['Noturno em P&B',{saturation:-100,exposure:.16,shadows:21,contrast:24,vignette:22}]
  ],
  'Ambiente interno': [
    ['LED frio',{temperature:24,tint:7,highlights:-25,shadows:24}],
    ['Luz mista',{temperature:-12,tint:19,saturation:-12,highlights:-31,shadows:24}],
    ['Interior branco',{exposure:.18,highlights:-37,shadows:25,saturation:-19,contrast:-5}],
    ['Restaurante',{temperature:8,tint:9,highlights:-28,shadows:26,vignette:15}],
    ['Ambiente clean',{exposure:.22,temperature:-7,shadows:28,contrast:-13,vibrance:13}]
  ],
  'Nublado e sombra': [
    ['Cinza cinematográfico',{contrast:20,shadows:7,saturation:-25,temperature:-11,vignette:10}],
    ['Verde suave',{contrast:-12,temperature:10,tint:-9,vibrance:18,highlights:-14}],
    ['Céu frio',{temperature:-21,highlights:-34,shadows:21,vibrance:20}],
    ['Sombra quente',{temperature:32,tint:6,exposure:.21,contrast:8,shadows:21}],
    ['Depois da chuva',{contrast:26,highlights:-26,shadows:12,vibrance:27,sharpness:16}]
  ],
  'Retrato e estúdio': [
    ['Pele quente',{temperature:17,tint:8,highlights:-20,saturation:-12,contrast:-7}],
    ['Estúdio luminoso',{exposure:.24,contrast:-8,highlights:-29,shadows:23}],
    ['Retrato clássico',{contrast:17,highlights:-22,shadows:10,vignette:17,sharpness:10}],
    ['Retrato pastel',{contrast:-22,exposure:.2,highlights:-17,tint:9,saturation:-20}],
    ['P&B suave',{saturation:-100,contrast:-8,shadows:26,highlights:-23}]
  ]
}).forEach(([scene,options]) => scenes[scene].push(...options));
Object.entries({
  'Dia e sol': [
    ['Natural',{highlights:-29,shadows:19,vibrance:16},'Lightroom'],
    ['Vivid · Vívido',{contrast:13,highlights:-35,shadows:14,vibrance:34,saturation:8},'Lightroom'],
    ['A6',{contrast:-14,highlights:-23,temperature:5,saturation:-13,fade:12,grain:6},'VSCO'],
    ['C1',{temperature:13,tint:-7,vibrance:31,saturation:14,highlights:-22},'VSCO'],
    ['Clarendon',{contrast:24,highlights:10,shadows:10,temperature:-13,vibrance:22},'Instagram'],
    ['Lark',{exposure:.12,temperature:-18,saturation:-6,vibrance:16,highlights:-13},'Instagram'],
    ['Pop',{contrast:11,shadows:17,vibrance:19,sharpness:14},'Snapseed'],
    ['Portrait · Retrato',{contrast:-10,highlights:-20,shadows:21,temperature:7,saturation:-7},'Snapseed']
  ],
  'Noite e eventos': [
    ['HB2',{exposure:.12,contrast:26,temperature:-26,saturation:-17,highlights:-22},'VSCO'],
    ['M5',{exposure:-.12,contrast:8,temperature:14,saturation:-23,fade:14,vignette:17},'VSCO'],
    ['High Contrast · Alto contraste',{contrast:40,highlights:-18,shadows:-19,sharpness:11},'Lightroom'],
    ['Matte · Fosco',{fade:36,contrast:-17,shadows:14,saturation:-16,highlights:-17},'Lightroom'],
    ['Juno',{temperature:15,tint:10,vibrance:30,contrast:15,highlights:-19},'Instagram'],
    ['Moon',{saturation:-100,contrast:23,shadows:19,highlights:-22,fade:8},'Instagram'],
    ['Vintage',{temperature:26,tint:7,contrast:16,fade:13,grain:21,vignette:17},'Tezza'],
    ['Mood',{temperature:8,tint:13,shadows:-16,saturation:-24,grain:13,vignette:25},'Tezza']
  ],
  'Coringas': [
    ['A4',{temperature:17,contrast:-8,saturation:-15,fade:12},'VSCO'],
    ['G3',{temperature:12,tint:6,highlights:-19,shadows:18,vibrance:8},'VSCO'],
    ['Auto · Automático',null,'Referência Lightroom'],
    ['Aden',{contrast:-23,temperature:-4,tint:12,saturation:-25,fade:19},'Instagram'],
    ['Gingham',{contrast:-19,temperature:8,saturation:-20,fade:22},'Instagram'],
    ['Dust',{temperature:11,fade:14,saturation:-13,grain:36},'PREQUEL'],
    ['Cinema',{contrast:21,temperature:-8,tint:9,highlights:-21,vignette:17,grain:13},'PREQUEL']
  ]
}).forEach(([scene,options]) => (scenes[scene] ||= []).push(...options));

const autoPreset = 'Auto · Automático';
function autoTone(image) {
  const sample = document.createElement('canvas');
  sample.width = sample.height = 56;
  const ctx = sample.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,56,56);
  const data = ctx.getImageData(0,0,56,56).data;
  const histogram = new Uint32Array(256);
  let count = 0, sum = 0;
  for (let i=0;i<data.length;i+=4) {
    if (data[i+3] < 128) continue;
    const light = Math.round(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722);
    histogram[light]++; count++; sum += light;
  }
  if (!count) return {...neutral};
  let cumulative = 0, low = 0, median = 0, high = 255;
  for (let i=0;i<256;i++) {
    cumulative += histogram[i];
    if (cumulative < count*.1) low = i;
    if (cumulative < count*.5) median = i;
    if (cumulative >= count*.93) { high = i; break; }
  }
  const light = (median+sum/count)/2;
  const target = clamp(Math.log2(120/Math.max(light,26)), -.65,.85);
  return {...neutral,exposure:Math.round(target*20)/20,
    highlights:Math.round(clamp((218-high)*.9,-37,18)),
    shadows:Math.round(clamp((51-low)*.9,-12,41)),
    contrast:Math.round(clamp((150-(high-low))*.15,-18,24)),
    vibrance:8};
}

async function applyAutoBatch() {
  const results = new Map();
  const targets = [...photos];
  importing = true; refreshControls();
  try {
    for (const [index,photo] of targets.entries()) {
      status('Ajuste automático · '+(index+1)+' de '+targets.length);
      const image = await new Promise((resolve,reject) => {
        const preview = new Image();
        preview.onload = () => resolve(preview);
        preview.onerror = () => reject(new Error('Não foi possível ler a miniatura de '+photo.file.name));
        preview.src = photo.thumb;
      });
      results.set(photo,autoTone(image));
    }
    edit(targets,state => state,photo => ({preset:autoPreset,tone:results.get(photo)}));
  } catch (error) {
    importing = false; refreshControls(); status(error.message); return;
  }
  importing = false; refreshControls(); status('Ajuste automático calculado em '+targets.length+' foto(s).');
}

const photos = [], undoStack = [], redoStack = [], sliders = new Map();
let previewFailed = false;
let active = null, comparing = false, frame = 0, source = null, previewToken = 0;
let catalogFrame = 0, catalogKey = '', catalogSource = null;
let importing = false, exporting = false, cancelled = false;
const canvas = $('canvas'), stage = $('stage');
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const status = message => $('status').textContent = message;



let cloudKey = '', currentProject = null, projects = [], projectFilter = 'all';
let projectBusy = false, projectListBusy = false, projectToFinish = null, pendingCreate = null;
let dirty = new Set(), saveJob = null, saveTimer = 0, saveInFlight = null, syncMessage = '';
let syncConflict = false, queuedExport = null;
let cachedOriginal = null;
const activeUploads = new Map();

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]&15)|64; bytes[8] = (bytes[8]&63)|128;
  const hex = [...bytes].map(value => value.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}

async function cloud(action,fields={}) {
  const response = await requestMAX(APPS_SCRIPT_URL,{action:'photo:'+action,key:cloudKey,...fields});
  if (!response?.ok) {
    const error = new Error(response?.error || 'Não foi possível concluir a operação.');
    error.code = response?.code;
    throw error;
  }
  return response.data;
}

function note(id,message,working=false) {
  const element = $(id);
  element.classList.toggle('busy',working);
  element.textContent = message;
}

function humanDate(date) {
  if (!date) return '';
  return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(date));
}

let companies = [], selectedCompany = null;
function drawProjects() {
  const container = $('projects');
  $('deskTitle').textContent = selectedCompany?.name || 'Empresas';
  $('backCompanies').hidden = !selectedCompany;
  $('newProject').hidden = !selectedCompany;
  const filters = document.querySelector('.home-filters');
  filters.hidden = !selectedCompany;
  if (!selectedCompany) {
    const cards = companies.map(company => {
      const button = document.createElement('button');
      button.className = 'project-card company-card';
      const albums=projects.filter(album=>album.company===company.id);
      const latest=[...albums].sort((a,b)=>String(b.created).localeCompare(String(a.created))).find(album=>album.cover);
      const cover=document.createElement('span');cover.className='project-cover';
      if(latest){
        const image=document.createElement('img');image.src=latest.cover;image.alt='';image.decoding='async';cover.append(image);
      } else cover.textContent='Sem fotos';
      const caption=document.createElement('strong');caption.textContent=company.name+' · '+albums.length+' álbuns';
      button.append(cover,caption);
      button.onclick = () => { selectedCompany = company; projectFilter = 'all'; updateFilters(); };
      return button;
    });
    if (!cards.length) {
      const message = document.createElement('p');
      message.textContent = 'Cadastre o primeiro mensalista em Cadastros e chaves.';
      cards.push(message);
    }
    container.replaceChildren(...cards);
    return;
  }
  const visible = projects.filter(project => project.company === selectedCompany.id).filter(project => projectFilter === 'all' ||
    (projectFilter === 'exported' ? !!project.exported : !project.exported));
  const cards = visible.map(project => {
    const card = document.createElement('article'); card.className = 'project-card';
    const open = document.createElement('button'); open.className = 'project-open';
    open.disabled = projectBusy || project.state === 'Finalizando';
    open.onclick = () => openProject(project);
    const cover = document.createElement('div'); cover.className = 'project-cover';
    if (project.cover) {
      const image = document.createElement('img'); image.src = project.cover; image.alt = ''; image.loading = 'eager'; image.decoding = 'async';
      cover.append(image);
    } else cover.textContent = 'Sem fotos';
    const caption = document.createElement('div'); caption.className = 'project-caption';
    const name = document.createElement('strong'); name.textContent = project.name; name.title = project.name;
    const detail = document.createElement('small');
    const state = project.state === 'Finalizando' ? 'Exclusão pendente' : project.exported ? 'Publicado' : 'Em edição';
    detail.textContent = project.count+' '+(project.count === 1 ? 'foto' : 'fotos')+' · '+state;
    const date = document.createElement('small');
    date.textContent = project.exported ? project.exportFormat+' · '+humanDate(project.exported) : humanDate(project.created);
    caption.append(name,detail,date); open.append(cover,caption);
    const menu = document.createElement('details'); menu.className = 'project-menu';
    const trigger = document.createElement('summary'); trigger.textContent = '⋯'; trigger.setAttribute('aria-label','Opções de '+project.name);
    const finish = document.createElement('button'); finish.textContent = 'Excluir álbum'; finish.disabled = projectBusy;
    finish.onclick = () => {
      menu.open = false; projectToFinish = project;
      $('finishName').textContent = '“'+project.name+'”';
      note('finishNote',''); $('finishDialog').showModal();
    };
    menu.append(trigger,finish); card.append(open,menu);
    return card;
  });
  if (!cards.length && !projectBusy && !projectListBusy) {
    const empty = document.createElement('p'); empty.className = 'muted';
    empty.textContent = projectFilter === 'all' ? 'Nenhum álbum cadastrado.' : 'Nenhum álbum nesta categoria.';
    cards.push(empty);
  }
  container.replaceChildren(...cards);
}

function updateDeskControls() {
  for (const id of ['reloadHome','logout','newProject']) $(id).disabled = projectBusy || projectListBusy;
  drawProjects();
}

async function listProjects() {
  projectListBusy = true;
  updateDeskControls();
  note('homeNote','Carregando álbuns…',true);
  try {
    ({albums:projects,companies} = await cloud('list'));
    note('homeNote','');
  } catch (error) { note('homeNote',error.message); }
  finally { projectListBusy = false; updateDeskControls(); }
}

function showDesk(loggedIn) {
  $('desk').hidden = false; $('editorTop').hidden = true; $('editor').hidden = true;
  $('loginBox').hidden = loggedIn; $('homeBox').hidden = !loggedIn;
  $('maxDashboard').hidden = !loggedIn;
  $('photoDeskBrand').hidden = loggedIn;
  if (loggedIn) drawProjects();
}

const REMEMBER_LOGIN_KEY = 'max-estudio.login:' + APPS_SCRIPT_URL;

function savedLogin() {
  try { return localStorage.getItem(REMEMBER_LOGIN_KEY) || ''; }
  catch { return ''; }
}

function rememberKey(key) {
  try {
    if (key) localStorage.setItem(REMEMBER_LOGIN_KEY,key);
    else localStorage.removeItem(REMEMBER_LOGIN_KEY);
    return true;
  } catch { return false; }
}

function login(event) {
  event.preventDefault();
  return signIn($('key').value,$('rememberLogin').checked);
}

async function signIn(key,remember,restoring=false) {
  if (!key || $('loginButton').disabled) return;
  cloudKey = key;
  const controls = [$('key'),$('rememberLogin'),$('loginButton')];
  controls.forEach(control => control.disabled = true);
  note('loginNote',restoring ? 'Restaurando seu acesso…' : 'Conectando ao seu estúdio…',true);
  try {
    ({albums:projects,companies} = await cloud('list'));
    try { sessionStorage.setItem('max-estudio-admin',key); } catch {}
    const stored = rememberKey(remember ? key : '');
    $('key').value = '';
    note('loginNote',''); showDesk(true);
    if (remember && !stored) note('homeNote','O navegador bloqueou o salvamento do login.');
  } catch (error) {
    cloudKey = '';
    if (restoring && error.code === 'AUTH') {
      rememberKey('');
      $('rememberLogin').checked = false;
      note('loginNote','A chave salva não é mais válida. Digite sua chave atual.');
    } else {
      if (restoring) $('key').value = key;
      note('loginNote',error.message);
    }
  } finally { controls.forEach(control => control.disabled = false); }
}

function fromRemote(item,file) {
  const edits = item.edits || initial();
  return {id:item.id,file:file || {name:item.name,type:item.type},local:!!file,width:item.width,height:item.height,
    thumb:item.thumb,edits:{...initial(),...edits,tone:{...neutral,...edits.tone}},version:item.version};
}

function fileBase64(file) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('Falha ao ler '+file.name));
    reader.readAsDataURL(file);
  });
}

async function photoFile(photo) {
  if (photo.local) return photo.file;
  if (cachedOriginal?.id === photo.id) return cachedOriginal.file;
  const id = currentProject?.id;
  if (!id) throw new Error('Abra o álbum para acessar o original.');
  const response = await cloud('original',{id,photoId:photo.id});
  const decoded = atob(response.base64);
  const bytes = Uint8Array.from(decoded,char => char.charCodeAt(0));
  const file = new File([bytes],photo.file.name,{type:response.type});
  if (currentProject?.id === id) cachedOriginal = {id:photo.id,file};
  return file;
}

async function uploadPhoto(project,file,photoId) {
  if (file.size > 20*1024*1024) throw new Error('arquivo acima de 20 MB');
  const image = await bitmap(file);
  let thumb,width,height;
  try { thumb = thumbnail(image); width = image.width; height = image.height; }
  finally { image.close(); }
  const extension = file.name.split('.').pop().toLowerCase();
  const inferred = {jpg:'jpeg',jpeg:'jpeg',png:'png',webp:'webp',avif:'avif',gif:'gif',bmp:'bmp',tiff:'tiff'}[extension] || 'jpeg';
  const type = file.type.startsWith('image/') ? file.type : 'image/'+inferred;
  return fromRemote(await cloud('upload',{id:project.id,photoId,name:file.name,type,width,height,thumb,
    base64:await fileBase64(file)}),file);
}

function uploadEntries(files,matching) {
  const occurrences = new Map();
  return files.map(file => {
    const signatureBase = JSON.stringify([file.name,file.size,file.lastModified]);
    const occurrence = (occurrences.get(signatureBase) || 0)+1;
    occurrences.set(signatureBase,occurrence);
    const signature = signatureBase+'#'+occurrence;
    const old = matching?.get(signature);
    const entry = old || {id:uuid(),finished:false};
    matching?.set(signature,entry);
    return {file,entry};
  });
}

async function uploadBatch(project,entries,onProgress,onSuccess) {
  const failures = [];
  for (const [index,{file,entry}] of entries.entries()) {
    if (entry.finished) continue;
    onProgress(index+1,entries.length,file.name);
    try {
      const result = await uploadPhoto(project,file,entry.id);
      entry.finished = true;
      onSuccess(result);
    } catch (error) { failures.push(file.name+' · '+error.message); }
  }
  onProgress(entries.length,entries.length,'');
  return failures;
}

async function createProject(event) {
  event.preventDefault();
  if (projectBusy) return;
  const name = $('projectName').value.trim(), files = [...$('projectFiles').files];
  if (!name || !files.length) { note('createNote','Preencha o nome e escolha as fotos.'); return; }
  if (!pendingCreate) pendingCreate = {id:uuid(),name,entries:uploadEntries(files)};
  projectBusy = true; updateDeskControls();
  const options = ['projectName','projectFiles','createButton','closeCreate'];
  options.forEach(id => $(id).disabled = true);
  const progress = $('createProgress');
  progress.hidden = false; progress.max = pendingCreate.entries.length; progress.value = 0;
  $('createButton').textContent = 'Salvando…';
  note('createNote','Criando o álbum…',true);
  try {
    const project = await cloud('create',{id:pendingCreate.id,name:pendingCreate.name,company:selectedCompany.id});
    const failures = await uploadBatch(project,pendingCreate.entries,(index,total,filename) => {
      progress.value = filename ? index-1 : index;
      if (filename) note('createNote','Enviando '+index+' de '+total+' · '+filename,true);
    },() => {});
    if (failures.length) {
      note('createNote','Algumas fotos não foram enviadas. Você pode tentar novamente ou abrir o álbum para completar depois. '+failures.join(' | '));
      $('createButton').textContent = 'Tentar fotos pendentes';
      await listProjects();
      return;
    }
    pendingCreate = null;
    $('createDialog').close(); $('createForm').reset();
    projectFilter = 'all'; updateFilters();
    await listProjects();
  } catch (error) { note('createNote',error.message); $('createButton').textContent = 'Tentar novamente'; }
  finally {
    projectBusy = false; updateDeskControls();
    options.forEach(id => $(id).disabled = false);
    if (pendingCreate) { $('projectName').disabled = true; $('projectFiles').disabled = true; }
  }
}

async function openProject(project) {
  if (projectBusy || projectListBusy) return;
  projectBusy = true; updateDeskControls();
  $('maxLoadingText').textContent='Abrindo '+project.name+'…';$('maxLoading').hidden=false;
  note('homeNote','Abrindo '+project.name+'…',true);
  try {
    const loaded = [];
    let offset = 0;
    do {
      const page = await cloud('open',{id:project.id,offset});
      loaded.push(...page.photos.map(item => fromRemote(item)));
      offset = page.next;
      if (offset !== null) note('homeNote','Carregando galeria · '+loaded.length+' fotos…',true);
    } while (offset != null);
    currentProject = project;
    if(!project.cover && loaded[0]?.thumb)project.cover=loaded[0].thumb;
    photos.push(...loaded);
    $('currentName').textContent = project.name;
    $('proofTitle').value = project.name;
    $('scope').value = 'one'; $('zoom').value = 'fit';
    $('angle').value = '0';
    showPanel(true);
    $('desk').hidden = true; $('editorTop').hidden = false; $('editor').hidden = false;
    refreshGallery(); refreshControls(); updateSync();
    if (photos.length) await selectPhoto(photos[0]);
    else status('Adicione fotos a este álbum.');
    note('homeNote','');
  } catch (error) { note('homeNote',error.message); }
  finally { $('maxLoading').hidden=true; projectBusy = false; updateDeskControls(); refreshControls(); }
}

function updateSync() {
  const pending = dirty.size || saveJob || queuedExport;
  const badge = $('syncState');
  badge.textContent = syncMessage || (pending ? 'Alterações pendentes' : 'Sincronizado');
  badge.classList.toggle('busy',!!saveInFlight && !syncConflict);
  $('retrySave').hidden = !syncMessage || !!saveInFlight;
  $('retrySave').textContent = syncConflict ? 'Recarregar' : 'Tentar salvar';
}

function markDirty(changes) {
  if (!currentProject || !changes.length) return;
  for (const {photo} of changes) dirty.add(photo);
  updateSync();
  clearTimeout(saveTimer);
  if (!syncConflict) saveTimer = setTimeout(flushSave,850);
}

async function flushSave() {
  clearTimeout(saveTimer);
  if (saveInFlight) return saveInFlight;
  if (!currentProject || syncConflict) return false;
  if (!dirty.size && !saveJob && !queuedExport) return true;
  const id = currentProject.id;
  syncMessage = '';
  saveInFlight = (async () => {
    try {
      while (dirty.size || saveJob) {
        if (!saveJob) {
          const batch = [...dirty].slice(0,100);
          for (const photo of batch) dirty.delete(photo);
          saveJob = {batch,operation:uuid(),patches:batch.map(photo => ({id:photo.id,version:photo.version,edits:photo.edits}))};
        }
        const versions = await cloud('save',{id,operation:saveJob.operation,patches:saveJob.patches});
        for (const photo of saveJob.batch) photo.version = versions.find(item => item.id === photo.id).version;
        saveJob = null;
      }
      while (queuedExport) {
        const job = queuedExport;
        await cloud('exported',{id,format:job.format,operation:job.operation});
        if (queuedExport === job) queuedExport = null;
      }
      return true;
    } catch (error) {
      syncConflict = error.code === 'CONFLICT' || error.code === 'MISSING';
      syncMessage = error.message;
      return false;
    }
  })();
  updateSync();
  const result = await saveInFlight;
  saveInFlight = null; updateSync();
  if (result && (dirty.size || queuedExport)) return flushSave();
  return result;
}

function registerExport(format) {
  if (!currentProject) return;
  queuedExport = {format,operation:uuid()};
  flushSave();
}

async function leaveEditor(discard=false) {
  if (projectBusy || exporting || importing || !currentProject) return;
  projectBusy = true; refreshControls();
  try {
    if (!discard && !(await flushSave())) { status('Os ajustes precisam ser sincronizados antes de voltar.'); return; }
    clearTimeout(saveTimer);
    currentProject = null; cachedOriginal = null; activeUploads.clear();
    dirty.clear(); saveJob = null; queuedExport = null; syncConflict = false; syncMessage = '';
    photos.length = undoStack.length = redoStack.length = 0;
    await selectPhoto(null);
    showPanel(true); showDesk(true); await listProjects();
  } finally { projectBusy = false; updateDeskControls(); refreshControls(); }
}

async function finishProject(event) {
  event.preventDefault();
  if (!projectToFinish || projectBusy) return;
  projectBusy = true; updateDeskControls();
  $('finishButton').disabled = $('closeFinish').disabled = true;
  note('finishNote','Excluindo álbum…',true);
  try {
    await cloud('delete',{id:projectToFinish.id});
    projectToFinish = null;
    $('finishDialog').close();
    await listProjects();
  } catch (error) { note('finishNote',error.message); }
  finally {
    projectBusy = false; updateDeskControls();
    $('finishButton').disabled = $('closeFinish').disabled = false;
  }
}

function updateFilters() {
  for (const button of document.querySelectorAll('[data-project-filter]')) {
    button.setAttribute('aria-pressed',String(button.dataset.projectFilter === projectFilter));
  }
  drawProjects();
}

function setupCloud() {
  $('loginForm').onsubmit = login;
  $('reloadHome').onclick = listProjects;
  const message = $('maxMessage');
  const loading = $('maxLoading');
  const labels={openPhotos:'Abrindo álbuns…',openDesigns:'Abrindo modelos…',openCompanies:'Abrindo empresas e chaves…'};
  const choose = id => {
    for(const item of ['openPhotos','openDesigns','openCompanies']) {
      if(item===id) $(item).setAttribute('aria-current','page');
      else $(item).removeAttribute('aria-current');
    }
  };
  for(const [id,section] of [['openPhotos',''],['openDesigns','templates'],['openCompanies','brands']]) {
    $(id).onclick=async()=>{
      if(projectBusy || projectListBusy || importing || exporting)return;
      message.textContent='';
      $('maxLoadingText').textContent=labels[id];
      loading.hidden=false;
      try {
        if(section && currentProject) {
          await leaveEditor();
          if(currentProject)return;
        }
        if(!section && currentProject) { await leaveEditor(); return; }
        projectBusy=true;updateDeskControls();
        const opened=section ? await window.maxDesign.open(cloudKey,section) : await window.maxDesign.close();
        if(opened) {
          choose(id);
          if(!section) {
            drawProjects();
            void listProjects();
          }
        }
      } catch(error){message.textContent=error.message;}
      finally{loading.hidden=true;projectBusy=false;updateDeskControls();}
    };
  }
  $('logout').onclick = async () => {
    if(currentProject) {await leaveEditor();if(currentProject)return;}
    if(!await window.maxDesign.close())return;
    choose('openPhotos');
    message.textContent='';
    window.maxDesign.reset();
    const cleared = rememberKey('');
    cloudKey = ''; projects = []; companies = []; selectedCompany = null; pendingCreate = null;
    try { sessionStorage.removeItem('max-estudio-admin'); } catch {}
    $('key').value = ''; $('rememberLogin').checked = false;
    note('loginNote',cleared ? '' : 'O navegador impediu apagar o login salvo. Limpe os dados deste site.');
    showDesk(false);
  };
  $('newProject').onclick = () => {
    if (!pendingCreate) {
      $('createForm').reset(); $('createProgress').hidden = true;
      $('projectName').disabled = $('projectFiles').disabled = false;
      $('createButton').textContent = 'Salvar álbum';
      note('createNote','');
    }
    $('createDialog').showModal();
  };
  $('closeCreate').onclick = () => {
    if (pendingCreate && !confirm('Fechar a importação? As fotos já enviadas ficam salvas no álbum.')) return;
    pendingCreate = null; $('createDialog').close();
  };
  $('closeFinish').onclick = () => $('finishDialog').close();
  $('createDialog').addEventListener('cancel',event => { event.preventDefault(); if (!projectBusy) $('closeCreate').click(); });
  $('finishDialog').addEventListener('cancel',event => { if (projectBusy) event.preventDefault(); });
  $('deliver').onclick = publishAlbum;
  $('publishDismiss').onclick=()=>$('publishProgress').close();
  $('publishProgress').addEventListener('cancel',event=>{if(exporting)event.preventDefault();});
  $('createForm').onsubmit = createProject;
  $('finishForm').onsubmit = finishProject;
  $('homeBack').onclick = () => leaveEditor();
  $('retrySave').onclick = async () => {
    if (!syncConflict) { await flushSave(); return; }
    if (!confirm('Recarregar os dados do servidor e descartar os ajustes locais que ainda não foram sincronizados?')) return;
    const project = currentProject;
    await leaveEditor(true);
    const latest = projects.find(item => item.id === project.id);
    if (latest) await openProject(latest);
  };
  for (const button of document.querySelectorAll('[data-project-filter]')) button.onclick = () => {
    projectFilter = button.dataset.projectFilter; updateFilters();
  };
  showDesk(false);
  let transient = '';
  try { transient = sessionStorage.getItem('max-estudio-admin') || ''; } catch {}
  const key = savedLogin() || transient;
  if (key) {
    $('rememberLogin').checked = !!savedLogin();
    return signIn(key,!!savedLogin(),true);
  }
}

function bitmap(file) {
  return createImageBitmap(file, {imageOrientation:'from-image'});
}

function geometry(width,height,edits) {
  const radians = edits.angle * Math.PI / 180;
  const cosine = Math.abs(Math.cos(radians)), sine = Math.abs(Math.sin(radians));
  const fullWidth = width * cosine + height * sine;
  const fullHeight = width * sine + height * cosine;
  const ratio = Number(edits.crop);
  return {
    radians,
    width: Math.max(1,Math.ceil((ratio ? Math.min(fullWidth,fullHeight*ratio) : fullWidth)-1e-8)),
    height: Math.max(1,Math.ceil((ratio ? Math.min(fullHeight,fullWidth/ratio) : fullHeight)-1e-8))
  };
}

function grade(ctx,out,width,height,tone,scale) {
  if (Object.values(tone).every(value => value === 0)) return;
  const exposure = 2 ** tone.exposure, contrast = 1 + tone.contrast * .008;
  const saturation = 1 + tone.saturation / 100;
  const warmth = tone.temperature * .45, tint = tone.tint * .26;
  const sharpen = tone.sharpness * .006;
  const fade = tone.fade*.005, grain = tone.grain*.15;
  const radius = Math.max(1, Math.round(scale));
  for (let start = 0; start < height; start += 128) {
    const rows = Math.min(128,height-start);
    const from = Math.max(0,start-radius), end = Math.min(height,start+rows+radius);
    // Read neighbouring rows from the untouched source canvas.
    const input = ctx.getImageData(0,from,width,end-from).data;
    const strip = ctx.createImageData(width,rows);
    const output = strip.data;
    for (let row=0; row<rows; row++) {
      const y = row+start, iy = y-from;
      for (let x=0; x<width; x++) {
        const i = (iy*width+x)*4, j = (row*width+x)*4;
        const alpha = input[i+3];
        output[j+3] = alpha;
        if (!alpha) continue;
        let r=input[i],g=input[i+1],b=input[i+2];
        const luminance = (r*.2126+g*.7152+b*.0722)/255;
        const lift = tone.shadows*.85*(1-luminance)**3 + tone.highlights*.85*luminance**3;
        const intensity = saturation * (1 + tone.vibrance*.009*(1-(Math.max(r,g,b)-Math.min(r,g,b))/255));
        const vignette = 1-tone.vignette*.007*clamp(((x/width-.5)**2+(y/height-.5)**2-.04)*2.2,0,1);
        const gray = (r*.2126+g*.7152+b*.0722)*exposure;
        r = (gray+(r*exposure-gray)*intensity-127.5)*contrast+127.5+lift+warmth+tint;
        g = (gray+(g*exposure-gray)*intensity-127.5)*contrast+127.5+lift-tint;
        b = (gray+(b*exposure-gray)*intensity-127.5)*contrast+127.5+lift-warmth+tint;
        if (sharpen) {
          const neighbours = [
            (iy*width+Math.max(0,x-radius))*4, (iy*width+Math.min(width-1,x+radius))*4,
            (Math.max(0,y-radius)-from)*width*4+x*4, (Math.min(height-1,y+radius)-from)*width*4+x*4
          ];
          for (const n of neighbours) {
            if (!input[n+3]) continue;
            r += (input[i]-input[n])*sharpen;
            g += (input[i+1]-input[n+1])*sharpen;
            b += (input[i+2]-input[n+2])*sharpen;
          }
        }
        let noise = 0;
        if (grain) {
          const hash = Math.imul(x+397,73856093) ^ Math.imul(y+101,19349663);
          noise = (((Math.imul(hash ^ (hash >>> 15),0x45d9f3b) >>> 16) / 65535)-.5)*grain*2;
        }
        output[j] = (r+fade*Math.max(0,68-r)+noise)*vignette;
        output[j+1] = (g+fade*Math.max(0,68-g)+noise)*vignette;
        output[j+2] = (b+fade*Math.max(0,68-b)+noise)*vignette;
      }
    }
    out.putImageData(strip,0,start);
  }
}

function render(target,image,edits,scale=1,background=false) {
  const width = image.width*scale, height = image.height*scale;
  const frame = geometry(width,height,edits);
  target.width = frame.width; target.height = frame.height;
  const graded = Object.values(edits.tone).some(Boolean);
  const original = graded ? document.createElement('canvas') : target;
  original.width = frame.width; original.height = frame.height;
  const ctx = original.getContext('2d',{willReadFrequently:graded || !!edits.retouch?.some(([tool])=>tool==='auto')});
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(frame.width/2,frame.height/2);
  ctx.rotate(frame.radians);
  ctx.scale(edits.flip ? -1 : 1,1);
  ctx.drawImage(image,-width/2,-height/2,width,height);
  ctx.restore();
  const automatic=edits.retouch?.find(([tool])=>tool==='auto');
  if(automatic)healRetouchSpots(ctx,automatic[3],width,height,(x,y)=>retouchPoint(x,y,frame,width,height,edits.flip));
  const out = target.getContext('2d');
  if (graded) {
    try { grade(ctx,out,frame.width,frame.height,edits.tone,scale); }
    finally { original.width = original.height = 1; }
  }
  if (edits.retouch) applyRetouch(out,edits.retouch,frame,width,height,edits.flip);
  if (background) {
    out.globalCompositeOperation = 'destination-over';
    out.fillStyle = '#ffffff';
    out.fillRect(0,0,target.width,target.height);
    out.globalCompositeOperation = 'source-over';
  }
}

// Coordinates are stored in the original bitmap, independent of zoom and crop.
function retouchPoint(x,y,frame,width,height,flip,inverse=false) {
  const cosine=Math.cos(frame.radians),sine=Math.sin(frame.radians);
  if(inverse){
    const dx=x-frame.width/2,dy=y-frame.height/2;
    return [((dx*cosine+dy*sine)*(flip?-1:1))/width+.5,(-dx*sine+dy*cosine)/height+.5];
  }
  const dx=(x-.5)*width*(flip?-1:1),dy=(y-.5)*height;
  return [frame.width/2+dx*cosine-dy*sine,frame.height/2+dx*sine+dy*cosine];
}
function lassoPixels(path,frame,width,height,flip) {
  const points=[];
  for(let i=0;i+3<path.length;i+=4){
    const x=parseInt(path.slice(i,i+2),36)/1295,y=parseInt(path.slice(i+2,i+4),36)/1295;
    points.push(retouchPoint(x,y,frame,width,height,flip));
  }
  return points;
}
function traceLasso(ctx,points,x=0,y=0,close=true) {
  ctx.beginPath();
  for(const [index,[px,py]] of points.entries()){
    if(index===0)ctx.moveTo(px-x,py-y);else ctx.lineTo(px-x,py-y);
  }
  if(close)ctx.closePath();
}
function applyLassoEffect(out,tool,strength,path,frame,width,height,flip) {
  const points=lassoPixels(path,frame,width,height,flip);
  if(points.length<3)return;
  const xs=points.map(point=>point[0]),ys=points.map(point=>point[1]);
  const x=Math.max(0,Math.floor(Math.min(...xs))),y=Math.max(0,Math.floor(Math.min(...ys)));
  const w=Math.min(frame.width,Math.ceil(Math.max(...xs)))-x,h=Math.min(frame.height,Math.ceil(Math.max(...ys)))-y;
  if(w<1 || h<1)return;
  const patch=document.createElement('canvas');patch.width=w;patch.height=h;
  const ctx=patch.getContext('2d');
  const blur=Math.min(14,Math.max(.7,Math.min(width,height)*.0023));
  ctx.filter=({s:'blur('+blur+'px)',h:'blur('+blur*1.65+'px) contrast(1.04)',l:'brightness(1.24)',d:'brightness(.76)',c:'contrast(1.29)'})[tool] || 'none';
  traceLasso(ctx,points,x,y);ctx.clip('evenodd');
  ctx.drawImage(out.canvas,-x,-y);ctx.filter='none';
  if(tool==='r'){
    const image=ctx.getImageData(0,0,w,h);
    for(let i=0;i<image.data.length;i+=4)if(image.data[i+3]){
      const red=image.data[i],green=image.data[i+1],blue=image.data[i+2];
      const excess=Math.max(0,red-Math.max(green,blue)-12);
      image.data[i]=red-excess*.44;image.data[i+1]=green+excess*.23;
    }
    ctx.putImageData(image,0,0);
  }
  out.save();out.globalAlpha=strength/100;out.drawImage(patch,x,y);out.restore();
}
function applyRetouch(out,strokes,frame,width,height,flip){
  const surface=out.canvas;
  const patch=document.createElement('canvas'),mask=document.createElement('canvas');
  for(const [tool,size,strength,path] of strokes){
    if(tool==='auto')continue;
    if(tool.startsWith('a:')){applyLassoEffect(out,tool.slice(2),strength,path,frame,width,height,flip);continue;}
    const radius=Math.max(1,size*Math.min(width,height)/1000);
    const side=Math.ceil(radius*2);
    patch.width=mask.width=side;patch.height=mask.height=side;
    const effect=patch.getContext('2d'),feather=mask.getContext('2d');
    const gradient=feather.createRadialGradient(side/2,side/2,0,side/2,side/2,side/2);
    gradient.addColorStop(0,'#fff');gradient.addColorStop(.48,'#fff');gradient.addColorStop(1,'#fff0');
    feather.fillStyle=gradient;feather.fillRect(0,0,side,side);
    const point=index=>{
      const x=parseInt(path.slice(index,index+2),36),y=parseInt(path.slice(index+2,index+4),36);
      return retouchPoint(x/1295,y/1295,frame,width,height,flip);
    };
    const stamp=(x,y)=>{
      const left=Math.round(x-side/2),top=Math.round(y-side/2);
      effect.clearRect(0,0,side,side);
      effect.save();
      if(tool==='s')effect.filter='blur('+Math.max(1,radius*.12)+'px)';
      if(tool==='l'||tool==='d')effect.filter=tool==='l'?'brightness(1.35)':'brightness(.66)';
      if(tool==='c')effect.filter='contrast(1.35)';
      const shift=tool==='h'?Math.round(radius*1.6)*(x+radius*3<frame.width?1:-1):0;
      effect.drawImage(surface,-left-shift,-top);
      effect.restore();
      if(tool==='r'){
        effect.globalCompositeOperation='source-atop';effect.fillStyle='#70a48255';effect.fillRect(0,0,side,side);effect.globalCompositeOperation='source-over';
      }
      effect.globalCompositeOperation='destination-in';effect.drawImage(mask,0,0);effect.globalCompositeOperation='source-over';
      out.save();out.globalAlpha=strength/100;out.drawImage(patch,left,top);out.restore();
    };
    let previous=point(0);stamp(...previous);
    for(let index=4;index<path.length;index+=4){
      const next=point(index),count=Math.ceil(Math.hypot(next[0]-previous[0],next[1]-previous[1])/Math.max(1,radius*.55));
      for(let step=1;step<=count;step++)stamp(previous[0]+(next[0]-previous[0])*step/count,previous[1]+(next[1]-previous[1])*step/count);
      previous=next;
    }
  }
}
let brushStroke=null, zoomMode=false, lassoMode=true, lassoPath='', lassoClosed=false;
function clearLasso(){
  lassoPath='';lassoClosed=false;updateLasso();
}
function setRetouchMode(freehand){
  lassoMode=freehand;setZoomMode(false);clearLasso();
  $('brushMode').setAttribute('aria-pressed',String(!freehand));
  $('lassoMode').setAttribute('aria-pressed',String(freehand));
  $('lassoHint').hidden=!freehand;$('brushHint').hidden=freehand;
  $('brushSize').closest('label').hidden=freehand;
  $('retouchTool').closest('label').hidden=freehand;
  $('brushRing').hidden=true;
}
function updateLasso(){
  $('lassoActions').hidden=!lassoPath;
  $('closeLasso').hidden=lassoClosed;
  $('closeLasso').disabled=lassoPath.length<12;
  $('applyLasso').hidden=!lassoClosed;
  $('retouchTool').closest('label').hidden=lassoMode && !lassoClosed;
  $('lassoStatus').textContent=lassoClosed?'Área selecionada. Escolha um efeito e aplique.':
    lassoPath?'Pontos marcados: '+lassoPath.length/4+'.':'';
  schedulePreview();
}
function closeLasso(){
  if(!lassoMode || lassoClosed || lassoPath.length<12 || zoomMode || comparing || importing || exporting || projectBusy)return;
  const points=lassoPixels(lassoPath,{width:1,height:1,radians:0},1,1,false);
  const [x,y]=points[0];
  if(!points.some(([px,py],i)=>i>1 && Math.abs((points[1][0]-x)*(py-y)-(points[1][1]-y)*(px-x))>1e-7)){
    $('lassoStatus').textContent='Marque pontos que contornem uma área.';
    return;
  }
  lassoClosed=true;updateLasso();
}
$('closeLasso').onclick=closeLasso;
canvas.addEventListener('keydown',event=>{
  if(event.key==='Escape' && lassoPath){event.preventDefault();clearLasso();}
});
$('brushMode').onclick=()=>setRetouchMode(false);
$('lassoMode').onclick=()=>setRetouchMode(true);
$('clearLasso').onclick=()=>setRetouchMode(true);
$('applyLasso').onclick=()=>{
  if(!active || !lassoClosed || comparing || importing || exporting || projectBusy)return;
  const entry=['a:'+$('retouchTool').value,0,Number($('brushStrength').value),lassoPath];
  const updated={...active.edits,retouch:[...(active.edits.retouch || []),entry]};
  if(JSON.stringify(updated).length>3900){$('lassoStatus').textContent='Limite de retoques atingido. Desfaça um ajuste e tente novamente.';return;}
  edit([active],()=>updated);
  setRetouchMode(true);
  $('lassoStatus').textContent='Retoque aplicado à área selecionada. Use Desfazer para voltar.';
};
const zoomLevels=[.5,.75,1,1.5,2,3,4];
function stepZoom(direction,event){
  if(!source || canvas.hidden)return;
  const box=canvas.getBoundingClientRect(), bounds=stage.getBoundingClientRect();
  const scale=box.width/geometry(source.width,source.height,active.edits).width;
  const next=direction>0?zoomLevels.find(value=>value>scale+.015):zoomLevels.findLast(value=>value<scale-.015);
  if(!next)return;
  const x=event?.clientX ?? bounds.left+bounds.width/2,y=event?.clientY ?? bounds.top+bounds.height/2;
  const fx=clamp((x-box.left)/box.width,0,1),fy=clamp((y-box.top)/box.height,0,1);
  $('zoom').value=String(next);
  schedulePreview();
  requestAnimationFrame(()=>{
    const updated=canvas.getBoundingClientRect();
    stage.scrollBy(updated.left+fx*updated.width-x,updated.top+fy*updated.height-y);
  });
}
function brushPoint(event,snap=false){
  const box=canvas.getBoundingClientRect(),shape=geometry(source.width,source.height,active.edits);
  let [x,y]=retouchPoint((event.clientX-box.left)*shape.width/box.width,(event.clientY-box.top)*shape.height/box.height,shape,source.width,source.height,active.edits.flip,true);
  if(snap && !event.shiftKey){
    [x,y]=snapLassoEdge(x,y,shape.width/box.width);
  }
  const pack=value=>Math.round(clamp(value,0,1)*1295).toString(36).padStart(2,'0');
  return pack(x)+pack(y);
}
function snapLassoEdge(x,y,scale){
  // Analyze a small patch of the original image to avoid snapping to the overlay.
  const radius=Math.max(1,Math.min(24,scale*8));
  const side=21, half=10;
  const left=x*source.width-radius,top=y*source.height-radius;
  if(left<0 || top<0 || left+2*radius>source.width || top+2*radius>source.height)return [x,y];
  const patch=document.createElement('canvas');patch.width=patch.height=side;
  const ctx=patch.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,left,top,2*radius,2*radius,0,0,side,side);
  const {data}=ctx.getImageData(0,0,side,side);
  const difference=(a,b)=>Math.hypot(data[a]-data[b],data[a+1]-data[b+1],data[a+2]-data[b+2]);
  let best=26,offsetX=0,offsetY=0;
  for(let dy=-8;dy<=8;dy++){
    for(let dx=-8;dx<=8;dx++){
      const distance=Math.hypot(dx,dy);
      if(distance>8)continue;
      const i=((dy+half)*side+dx+half)*4;
      const score=Math.max(difference(i-4,i+4),difference(i-side*4,i+side*4))-distance*4;
      if(score>best){best=score;offsetX=dx;offsetY=dy;}
    }
  }
  return [x+offsetX*2*radius/(side*source.width),y+offsetY*2*radius/(side*source.height)];
}
function markLassoPoint(event){
  if(lassoClosed)clearLasso();
  if(lassoPath.length>=12){
    const box=canvas.getBoundingClientRect(),shape=geometry(source.width,source.height,active.edits);
    const [[x,y]]=lassoPixels(lassoPath.slice(0,4),shape,source.width,source.height,active.edits.flip);
    if(Math.hypot(event.clientX-box.left-x*box.width/shape.width,event.clientY-box.top-y*box.height/shape.height)<12){
      closeLasso();return;
    }
  }
  if(lassoPath.length>=1600){
    $('lassoStatus').textContent='Feche o contorno para aplicar o retoque.';return;
  }
  const point=brushPoint(event,true);
  if(lassoPath.slice(-4)!==point){lassoPath+=point;updateLasso();}
}
function addBrushPoint(event){
  const point=brushPoint(event),path=brushStroke[3];
  if(path.endsWith(point))return;
  const next=[...brushStroke];next[3]+=point;
  if(JSON.stringify({...active.edits,retouch:[...(active.edits.retouch || []),next]}).length>3900)return;
  brushStroke=next;schedulePreview();
}
function finishBrush(){
  if(!brushStroke)return;
  const stroke=brushStroke;brushStroke=null;
  if(stroke[3])edit([active],edits=>({...edits,retouch:[...(edits.retouch || []),stroke]}));
  $('brushRing').hidden=true;
}
canvas.addEventListener('pointerdown',event=>{
  if(!active || !source || exporting || importing || projectBusy)return;
  if(zoomMode){stepZoom(event.shiftKey || event.button===2?-1:1,event);return;}
  if($('retouch').hidden || event.button!==0 || comparing)return;
  if(lassoMode){canvas.focus({preventScroll:true});markLassoPoint(event);return;}
  brushStroke=[$('retouchTool').value,Number($('brushSize').value),Number($('brushStrength').value),''];
  canvas.setPointerCapture(event.pointerId);addBrushPoint(event);
  if(!brushStroke[3]){brushStroke=null;status('Limite de retoques da foto atingido. Desfaça um traço para continuar.');}
});
canvas.addEventListener('pointermove',event=>{
  if(!source || $('retouch').hidden || zoomMode || comparing)return;
  if(lassoMode)return;
  const box=canvas.getBoundingClientRect(),stageBox=stage.getBoundingClientRect();
  const frame=geometry(source.width,source.height,active.edits);
  const size=2*Number($('brushSize').value)*Math.min(source.width,source.height)/1000*box.width/frame.width;
  const ring=$('brushRing');ring.hidden=false;
  Object.assign(ring.style,{width:size+'px',height:size+'px',left:event.clientX-stageBox.left+stage.scrollLeft+'px',top:event.clientY-stageBox.top+stage.scrollTop+'px'});
  if(brushStroke)addBrushPoint(event);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finishBrush);
canvas.addEventListener('pointerleave',()=>{$('brushRing').hidden=true;});
canvas.addEventListener('contextmenu',event=>{if(zoomMode)event.preventDefault();});
$('zoomIn').onclick=()=>stepZoom(1);
$('zoomOut').onclick=()=>stepZoom(-1);
function setZoomMode(enabled){
  zoomMode=enabled;$('zoomTool').setAttribute('aria-pressed',String(enabled));
  canvas.classList.toggle('zoom-mode',enabled);$('brushRing').hidden=true;
  schedulePreview();
}
$('zoomTool').onclick=()=>setZoomMode(!zoomMode);
for(const id of ['brushSize','brushStrength'])$(id).oninput=()=>{$(id+'Value').value=$(id).value+(id==='brushStrength'?'%':'');};
$('clearRetouch').onclick=()=>edit([active],edits=>{const next={...edits};delete next.retouch;return next;});

async function autoRetouch(targets) {
  if(!active || importing || exporting || projectBusy)return;
  const report=$('autoRetouchStatus'), results=new Map(), failures=[];
  const project=currentProject;
  importing=true;refreshControls();report.hidden=false;
  try {
    for(const [index,photo] of targets.entries()){
      report.textContent='Analisando '+(index+1)+' de '+targets.length+' · '+photo.file.name;
      await new Promise(resolve=>setTimeout(resolve,25));
      let image;
      try {
        image=await bitmap(await photoFile(photo));
        const path=detectRetouchSpots(image);
        const next={...photo.edits};
        const strokes=(next.retouch || []).filter(([tool])=>tool!=='auto');
        if(path)strokes.unshift(['auto',0,0,path]);
        if(strokes.length)next.retouch=strokes;
        else delete next.retouch;
        if(JSON.stringify(next).length>3900)throw new Error('limite de retoques da foto');
        results.set(photo,next);
      } catch(error) {
        failures.push(photo.file.name+' ('+error.message+')');
      } finally {image?.close();}
    }
    if(currentProject!==project)return;
    edit([...results.keys()],(_state,photo)=>results.get(photo));
    const corrected=[...results.values()].filter(edits=>edits.retouch?.some(([tool])=>tool==='auto')).length;
    report.textContent=results.size+' foto(s) analisada(s) · '+corrected+' com retoque automático'+
      (failures.length?' · '+failures.length+' falharam: '+failures.join(' | '):'.');
  } finally {
    importing=false;refreshControls();
  }
}
$('autoRetouchOne').onclick=()=>autoRetouch([active]);
$('autoRetouchAll').onclick=()=>autoRetouch([...photos]);

function schedulePreview() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (!active || !source) return;
    const edits = comparing ? initial() : brushStroke?.[3] ? {...active.edits,retouch:[...(active.edits.retouch || []),brushStroke]} : active.edits;
    const full = geometry(source.width,source.height,edits);
    const zoom = $('zoom').value;
    if (!stage.clientWidth || !stage.clientHeight) return;
    const {paddingLeft, paddingRight, paddingTop, paddingBottom} = getComputedStyle(stage);
    const availableWidth = Math.max(1, stage.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - 1);
    const availableHeight = Math.max(1, stage.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom) - 1);
    const displayScale = zoom === 'fit'
      ? Math.min(availableWidth / full.width, availableHeight / full.height, 1)
      : Number(zoom);
    const renderScale = Math.min(1,displayScale*devicePixelRatio,(zoom === 'fit' ? 1900 : 3600)/Math.max(full.width,full.height));
    render(canvas,source,edits,renderScale);
    if(lassoPath && lassoMode && !zoomMode && !comparing && !$('retouch').hidden){
      const ctx=canvas.getContext('2d'),width=source.width*renderScale,height=source.height*renderScale;
      const points=lassoPixels(lassoPath,geometry(width,height,edits),width,height,edits.flip);
      const complete=lassoClosed;
      traceLasso(ctx,points,0,0,complete);
      ctx.save();
      if(complete){ctx.fillStyle='#f52c3422';ctx.fill('evenodd');}
      ctx.lineWidth=3;ctx.strokeStyle='#000';ctx.stroke();
      ctx.lineWidth=1.5;ctx.setLineDash([5,4]);ctx.strokeStyle='#fff';ctx.stroke();
      ctx.setLineDash([]);
      if(!complete)points.forEach(([x,y],index)=>{
        ctx.beginPath();ctx.arc(x,y,(index===0?5:3)*renderScale/displayScale,0,Math.PI*2);
        ctx.fillStyle=index===0?'#f52c34':'#fff';ctx.fill();ctx.strokeStyle='#25191c';ctx.stroke();
      });
      ctx.restore();
    }
    canvas.style.width = Math.max(1,Math.round(full.width*displayScale))+'px';
    canvas.style.height = Math.max(1,Math.round(full.height*displayScale))+'px';
    if (zoom === 'fit') stage.scrollTo(0, 0);
  });
}

function refreshGallery() {
  $('count').textContent = photos.length + (photos.length === 1 ? ' foto' : ' fotos');
  $('galleryEmpty').hidden = photos.length > 0;
  const entries = photos.map(photo => {
    const button = document.createElement('button');
    button.className = 'photo'; button.title = photo.file.name;
    button.setAttribute('aria-current',String(photo === active));
    const img = document.createElement('img');
    img.alt = ''; img.src = photo.thumb; img.loading = 'lazy';
    const label = document.createElement('span'); label.textContent = photo.file.name;
    button.append(img,label);
    button.onclick = () => selectPhoto(photo);
    return button;
  });
  $('gallery').replaceChildren(...entries);
}

function refreshControls() {
  document.querySelectorAll('[data-needs-photo]').forEach(button => button.disabled = !active || exporting || importing || projectBusy);
  $('homeBack').disabled = exporting || importing || projectBusy;
  for (const button of $('gallery').children) button.disabled = exporting || importing || projectBusy;
  $('undo').disabled ||= !undoStack.length;
  $('redo').disabled ||= !redoStack.length;
  $('previous').disabled ||= photos.indexOf(active)<=0;
  $('next').disabled ||= !active || photos.indexOf(active)>=photos.length-1;
  $('import').disabled = importing || exporting || projectBusy;
  $('start').disabled = importing || exporting || projectBusy;
  $('export').disabled ||= importing;
  $('proof').disabled ||= importing;
  $('empty').hidden = !!active;
  canvas.hidden = !active || !source;
  $('photoLoading').hidden = !active || !!source || previewFailed;
  $('compare').textContent = comparing ? 'Ver edição' : 'Ver original';
  $('compare').setAttribute('aria-pressed',String(comparing));
  const edits = active ? active.edits : initial();
  $('presetEmpty').hidden = !!source;
  $('presets').hidden = !source;
  scheduleCatalog();
  $('presetName').textContent = edits.preset;
  $('crop').value = edits.crop;
  for (const [key,{input,output}] of sliders) {
    input.value = edits.tone[key];
    output.value = edits.tone[key];
  }
  for (const button of $('presets').children) {
    button.disabled = !catalogSource || exporting || importing || projectBusy;
    const selected = button.dataset.preset === edits.preset;
    button.classList.toggle('active',selected);
    button.setAttribute('aria-pressed',String(selected));
  }
  if (active && source) {
    const size = geometry(active.width,active.height,comparing ? initial() : edits);
    status(active.file.name + ' · ' + size.width + ' × ' + size.height + ' px' + (comparing ? ' · Original' : ''));
  }
  schedulePreview();
}

async function selectPhoto(photo) {
  if (active === photo && (source || !photo)) return;
  finishBrush();
  if(lassoMode)setRetouchMode(true);
  active = photo; comparing = false; previewFailed = false;
  const token = ++previewToken;
  source?.close(); source = null; catalogSource = null;
  refreshGallery(); refreshControls();
  if (!photo) { status('Pronto para importar'); return; }
  status('Abrindo ' + photo.file.name + '…');
  try {
    const image = await bitmap(await photoFile(photo));
    if (token !== previewToken) { image.close(); return; }
    source = image;
    catalogSource = document.createElement('canvas');
    const scale = Math.min(1,200/Math.max(image.width,image.height));
    catalogSource.width = Math.max(1,Math.round(image.width*scale));
    catalogSource.height = Math.max(1,Math.round(image.height*scale));
    catalogSource.getContext('2d').drawImage(image,0,0,catalogSource.width,catalogSource.height);
    refreshControls();
  } catch (error) {
    if (token === previewToken) { previewFailed = true; refreshControls(); status('Não foi possível abrir '+photo.file.name+' · '+error.message); }
  }
}

function thumbnail(image,max=100) {
  const thumb = document.createElement('canvas');
  const scale = Math.min(1,max/Math.max(image.width,image.height));
  thumb.width = Math.max(1,Math.round(image.width*scale));
  thumb.height = Math.max(1,Math.round(image.height*scale));
  thumb.getContext('2d').drawImage(image,0,0,thumb.width,thumb.height);
  let result = thumb.toDataURL('image/jpeg',.8);
  for (let quality=.7; result.length>24000 && quality>=.2; quality-=.1) {
    result = thumb.toDataURL('image/jpeg',quality);
  }
  return result;
}

async function importPhotos(files) {
  if (!currentProject || !files.length || importing || exporting || projectBusy) return;
  importing = true; refreshControls();
  let imported = 0;
  const entries = uploadEntries(files,activeUploads);
  const failures = await uploadBatch(currentProject,entries,(index,total,filename) => {
    if (filename) status('Enviando '+index+' de '+total+' · '+filename+'…');
  },photo => {
    if (!photos.some(item => item.id === photo.id)) { photos.push(photo); imported++; }
  });
  for (const [signature,entry] of activeUploads) if (entry.finished) activeUploads.delete(signature);
  if (!active && photos.length) await selectPhoto(photos[0]);
  importing = false; refreshGallery(); refreshControls();
  status(imported+' foto(s) importada(s)'+(failures.length ? ' · '+failures.join(' | ') : ''));
}

function record(changes) {
  if (!changes.length) return;
  undoStack.push(changes);
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
  markDirty(changes);
}

function edit(targets,update,perPhoto) {
  if (!active || exporting || projectBusy) return;
  const changes = targets.map(photo => {
    const before = photo.edits, after = perPhoto ? {...before,...perPhoto(photo)} : update(before,photo);
    photo.edits = after;
    return {photo,before,after};
  });
  record(changes.filter(({before,after}) => JSON.stringify(before) !== JSON.stringify(after)));
  comparing = false; refreshControls();
}

function history(from,to,key) {
  if (importing || exporting || !from.length) return;
  const changes = from.pop();
  for (const change of changes) change.photo.edits = change[key];
  to.push(changes);
  markDirty(changes);
  comparing = false; refreshControls();
}

function scheduleCatalog() {
  if (!active || !catalogSource || $('catalog').hidden) return;
  const {angle,flip,crop} = active.edits;
  const key = JSON.stringify([active.id,$('scene').value,angle,flip,crop]);
  if (key === catalogKey) return;
  cancelAnimationFrame(catalogFrame);
  catalogFrame = requestAnimationFrame(() => {
    if (!catalogSource || $('catalog').hidden) return;
    const surface = document.createElement('canvas');
    for (const card of $('presets').children) {
      const tile = card.firstElementChild;
      if (!tile) continue;
      render(surface,catalogSource,{angle,flip,crop,tone:card.previewTone || autoTone(catalogSource)},1);
      const ctx = tile.getContext('2d');
      ctx.fillStyle = '#303030';
      ctx.fillRect(0,0,tile.width,tile.height);
      const fit = Math.min(tile.width/surface.width,tile.height/surface.height);
      const width = surface.width*fit, height = surface.height*fit;
      ctx.drawImage(surface,(tile.width-width)/2,(tile.height-height)/2,width,height);
    }
    catalogKey = key;
  });
}

function showPresets() {
  catalogKey = '';
  const entries = [['Original',{}],...scenes[$('scene').value]];
  $('presets').replaceChildren(...entries.map(([name,adjustments,reference]) => {
    const button = document.createElement('button');
    const tile = document.createElement('canvas');
    tile.width = 192; tile.height = 144;
    tile.setAttribute('aria-hidden','true');
    const label = document.createElement('span');
    label.textContent = name;
    if (reference) {
      const credit = document.createElement('small'); credit.textContent = reference;
      label.append(credit);
    }
    button.append(tile,label);
    button.dataset.preset = name;
    const tone = adjustments === null ? null : {...neutral,...adjustments};
    button.previewTone = tone;
    button.onclick = () => {
      if (!catalogSource) return;
      edit([active],state => ({...state,preset:name,tone:tone ? {...tone} : autoTone(catalogSource)}));
    };
    return button;
  }));
  refreshControls();
}

function showPanel(catalogVisible) {
  $('catalog').hidden = !catalogVisible;
  $('adjustments').hidden = catalogVisible;
  $('retouch').hidden = true;
  clearLasso();
  $('retouchTab').setAttribute('aria-pressed','false');
  canvas.classList.remove('brush-mode');$('brushRing').hidden=true;
  $('catalogTab').setAttribute('aria-pressed',String(catalogVisible));
  $('adjustTab').setAttribute('aria-pressed',String(!catalogVisible));
  scheduleCatalog();
}

function setupSliders() {
  for (const [key,title,min,max,step] of controls) {
    const label = document.createElement('label');
    label.className = 'slider';
    const name = document.createElement('span'); name.textContent = title;
    const output = document.createElement('output');
    const input = document.createElement('input');
    Object.assign(input,{type:'range',min,max,step});
    input.dataset.needsPhoto = '';
    label.append(name,output,input);
    $('sliders').append(label);
    sliders.set(key,{input,output});
    let pending = null;
    input.oninput = () => {
      if (!active || exporting) return;
      if (!pending || pending.photo !== active) pending = {photo:active,before:active.edits};
      active.edits = {...active.edits,preset:'Personalizado',tone:{...active.edits.tone,[key]:Number(input.value)}};
      comparing = false; refreshControls();
    };
    const commit = () => {
      if (!pending) return;
      record([{...pending,after:pending.photo.edits}]);
      pending = null; refreshControls();
    };
    input.onchange = commit;
    input.onblur = commit;
  }
}

function transforms() { return $('scope').value === 'all' ? photos : [active]; }
function rotate(delta) {
  edit(transforms(),state => ({...state,angle:((state.angle+delta)%360+360)%360}));
}

const checksumTable = Uint32Array.from({length:256},(_,index) => {
  let crc = index;
  for (let bit=0;bit<8;bit++) crc = crc&1 ? 0xedb88320 ^ (crc>>>1) : crc>>>1;
  return crc;
});

async function crc32(blob) {
  const reader = blob.stream().getReader();
  let crc = 0xffffffff;
  while (true) {
    const {done,value} = await reader.read();
    if (done) return (crc ^ 0xffffffff) >>> 0;
    for (const byte of value) crc = checksumTable[(crc^byte)&255] ^ (crc>>>8);
  }
}

function zipHeader(size,values) {
  const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  for (const [offset,value,width] of values) {
    if (width === 4) view.setUint32(offset,value,true);
    else view.setUint16(offset,value,true);
  }
  return bytes;
}

class ZipArchive {
  constructor() {
    this.files = []; this.directory = []; this.offset = 0; this.directorySize = 0; this.count = 0;
    const now = new Date();
    this.date = ((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
    this.time = (now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
  }
  async add(filename,blob) {
    const name = new TextEncoder().encode(filename), size = blob.size;
    const next = this.offset+30+name.length+size;
    const directorySize = this.directorySize+46+name.length;
    if (this.count >= 65534 || next+directorySize+22 >= 0xffffffff) {
      throw new Error('O ZIP excede o limite de 4 GB ou de arquivos. Divida o lote.');
    }
    const crc = await crc32(blob);
    // Images are already encoded, so archive entries use the ZIP store method.
    const local = zipHeader(30,[[0,0x04034b50,4],[4,20],[6,0x800],[10,this.time],[12,this.date],[14,crc,4],[18,size,4],[22,size,4],[26,name.length]]);
    const central = zipHeader(46,[[0,0x02014b50,4],[4,20],[6,20],[8,0x800],[12,this.time],[14,this.date],[16,crc,4],[20,size,4],[24,size,4],[28,name.length],[42,this.offset,4]]);
    this.files.push(local,name,blob);
    this.directory.push(central,name);
    this.offset = next; this.directorySize = directorySize; this.count++;
  }
  finish() {
    const tail = zipHeader(22,[[0,0x06054b50,4],[8,this.count],[10,this.count],[12,this.directorySize,4],[16,this.offset,4]]);
    return new Blob([...this.files,...this.directory,tail],{type:'application/zip'});
  }
}

async function encode(photo,type,quality) {
  const image = await bitmap(await photoFile(photo)), target = document.createElement('canvas');
  try {
    render(target,image,photo.edits,1,type === 'image/jpeg');
    const blob = await new Promise(resolve => target.toBlob(resolve,type,quality));
    if (!blob || blob.type !== type) throw new Error('O navegador não conseguiu gerar o arquivo nas dimensões e no formato escolhidos.');
    return blob;
  } finally {
    image.close();
    target.width = target.height = 1;
  }
}

function downloadFile(blob,name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.append(link);
  link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url),60000);
}

function exportName(file,extension,used,stripExtension=true) {
  const stem = stripExtension ? file.name.replace(/\.[^.]+$/,'') : file.name;
  const base = stem.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,180) || 'foto';
  let name = base+'-editada.'+extension;
  for (let number=2;used.has(name.toLowerCase());number++) name = base+'-editada-'+number+'.'+extension;
  used.add(name.toLowerCase());
  return name;
}

async function exportPhotos(event) {
  event.preventDefault();
  if (exporting || !active) return;
  exporting = true; cancelled = false;
  const zip = $('exportScope').value === 'all' ? new ZipArchive() : null;
  const targets = zip ? [...photos] : [active];
  const type = $('format').value, quality = Number($('quality').value)/100;
  const extension = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[type];
  const used = new Set(), progress = $('progress');
  const options = [$('download'),$('closeExport'),$('format'),$('exportScope'),$('quality')];
  options.forEach(control => control.disabled = true);
  $('cancel').hidden = false; $('cancel').disabled = false;
  progress.hidden = false; progress.max = targets.length; progress.value = 0;
  refreshControls();
  try {
    for (const [index,photo] of targets.entries()) {
      $('exportNote').textContent = 'Processando '+(index+1)+' de '+targets.length+' · '+photo.file.name;
      await new Promise(resolve => setTimeout(resolve,30));
      if (cancelled) break;
      let blob;
      try { blob = await encode(photo,type,quality); }
      catch (error) { throw new Error(photo.file.name+' · '+error.message); }
      if (cancelled) break;
      const name = exportName(photo.file,extension,used);
      if (zip) await zip.add(name,blob);
      else downloadFile(blob,name);
      progress.value = index+1;
    }
    if (!cancelled && zip) downloadFile(zip.finish(),exportName({name:currentProject.name},'zip',new Set(),false));
    if (!cancelled) registerExport(zip ? 'ZIP' : 'Foto individual');
    $('exportNote').textContent = cancelled ? 'Exportação cancelada.' : 'Download iniciado.';
  } catch (error) { $('exportNote').textContent = error.message; }
  finally {
    exporting = false; $('cancel').hidden = true;
    options.forEach(control => control.disabled = false);
    refreshControls();
  }
}

function watermark(target,text) {
  const ctx = target.getContext('2d');
  const size = Math.min(target.width,target.height);
  const diagonal = Math.hypot(target.width,target.height);
  ctx.save();
  ctx.translate(target.width/2,target.height/2);
  ctx.rotate(-Math.PI/6);
  const rowSize = Math.max(10,size*.039);
  ctx.font = '700 '+rowSize+'px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const interval = Math.max(diagonal/38,size*.33,Math.min(ctx.measureText(text).width,size*.65)+size*.085);
  const rowHeight = Math.max(28,diagonal/38,size*.19);
  ctx.lineWidth = Math.max(1,rowSize*.06);
  ctx.strokeStyle = 'rgba(0,0,0,.47)';
  ctx.fillStyle = 'rgba(255,255,255,.52)';
  for (let row=-Math.ceil(diagonal/rowHeight);row<=Math.ceil(diagonal/rowHeight);row++) {
    for (let column=-Math.ceil(diagonal/interval);column<=Math.ceil(diagonal/interval);column++) {
      const x = (column+(Math.abs(row)%2)*.5)*interval;
      const y = row*rowHeight;
      ctx.strokeText(text,x,y,size*.65);
      ctx.fillText(text,x,y,size*.65);
    }
  }
  ctx.font = '800 '+Math.max(14,size*.085)+'px system-ui,sans-serif';
  ctx.lineWidth = Math.max(1,size*.003);
  ctx.fillStyle = 'rgba(255,255,255,.65)';
  ctx.strokeText(text,0,0,size*.86);
  ctx.fillText(text,0,0,size*.86);
  ctx.restore();
}

async function proofImage(photo,text) {
  const image = await bitmap(await photoFile(photo)), target = document.createElement('canvas');
  try {
    const bounds = geometry(image.width,image.height,photo.edits);
    render(target,image,photo.edits,Math.min(1,1599/Math.max(bounds.width,bounds.height)),true);
    watermark(target,text);
    return target.toDataURL('image/jpeg',.82);
  } finally {
    image.close();
    target.width = target.height = 1;
  }
}

function escapeHtml(value) {
  const entities = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  return value.replace(/[&<>"']/g,char => entities[char]);
}

function proofHeader(title,total) {
  const safeTitle = escapeHtml(title);
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f0efeb;color:#22211d;font:15px system-ui,sans-serif}
header,main{max-width:1280px;margin:auto;padding:24px clamp(16px,4vw,52px)}
header{border-bottom:1px solid #d7d4ca}h1{font:normal clamp(28px,5vw,54px) Georgia,serif;margin:9px 0;overflow-wrap:anywhere}small{color:#58554c}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(220px,100%),1fr));gap:14px}
button{cursor:pointer;color:inherit;font:inherit}button:focus-visible{outline:3px solid #5172ac;outline-offset:3px}
.photo{display:grid;gap:8px;background:#faf9f5;border:1px solid #dad7cd;padding:7px;text-align:left}
.photo img{width:100%;aspect-ratio:4/3;object-fit:contain;background:#292825}
.photo span{padding:0 4px 3px}
img{display:block;user-select:none;-webkit-user-drag:none}
dialog{width:min(96vw,1200px);padding:10px;background:#222;color:#fff;border:1px solid #68645b}
dialog::backdrop{background:#0e0e0eea}dialog img{max-width:100%;width:auto;height:auto;max-height:78dvh;margin:auto}
nav{display:flex;gap:8px;justify-content:center;align-items:center;padding:9px}nav button{background:#373633;border:1px solid #64615b;padding:7px 12px}
</style>
<header><small>GALERIA DE PROVAS</small><h1>${safeTitle}</h1><small>${total} ${total === 1 ? 'foto' : 'fotos'} · Clique para ampliar</small></header>
<main id="grid">`;
}

function proofFooter() {
  return `</main>
<dialog id="viewer" aria-label="Visualizar foto">
  <img id="large" alt="" draggable="false">
  <nav><button id="back" aria-label="Foto anterior">←</button><span id="position" aria-live="polite"></span><button id="forward" aria-label="Próxima foto">→</button><button id="close">Fechar</button></nav>
</dialog>
<script>
const viewer=document.getElementById('viewer'), large=document.getElementById('large');
const photos=[...document.querySelectorAll('.photo')];
let current=0;
function show(index){
  current=(index+photos.length)%photos.length;
  const image=photos[current].querySelector('img');
  large.src=image.src;
  large.alt=image.alt;
  document.getElementById('position').textContent=(current+1)+' / '+photos.length;
}
document.getElementById('grid').addEventListener('click',event=>{
  const button=event.target.closest('.photo');
  if(button){show(Number(button.dataset.index));viewer.showModal()}
});
document.getElementById('back').onclick=()=>show(current-1);
document.getElementById('forward').onclick=()=>show(current+1);
document.getElementById('close').onclick=()=>viewer.close();
viewer.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault();show(current+(event.key==='ArrowLeft'?-1:1));
  }
});
for(const type of ['contextmenu','dragstart']){
  document.addEventListener(type,event=>{if(event.target instanceof HTMLImageElement)event.preventDefault()});
}
<\/script></html>`;
}

async function exportProof(event) {
  event.preventDefault();
  if (exporting || importing || !photos.length) return;
  const title = $('proofTitle').value.trim(), mark = $('proofMark').value.trim();
  const note = $('proofNote'), progress = $('proofProgress');
  if (!title || !mark) { note.textContent = 'Preencha o título e o texto da marca d’água.'; return; }
  exporting = true; cancelled = false;
  const options = [$('proofTitle'),$('proofMark'),$('downloadProof'),$('closeProof')];
  options.forEach(control => control.disabled = true);
  $('cancelProof').hidden = false; $('cancelProof').disabled = false;
  progress.hidden = false; progress.max = photos.length; progress.value = 0;
  refreshControls();
  const parts = [proofHeader(title,photos.length)];
  try {
    for (const [index,photo] of photos.entries()) {
      const label = 'Foto '+String(index+1).padStart(2,'0');
      note.textContent = 'Preparando '+label+' de '+photos.length+'…';
      await new Promise(resolve => setTimeout(resolve,30));
      if (cancelled) break;
      let image;
      try { image = await proofImage(photo,mark); }
      catch (error) { throw new Error(photo.file.name+' · '+error.message); }
      if (!image.startsWith('data:image/jpeg;base64,')) throw new Error('Não foi possível gerar a prévia de '+photo.file.name);
      parts.push(`<button class="photo" data-index="${index}"><img src="${image}" alt="${label}" loading="lazy" decoding="async" draggable="false"><span aria-hidden="true">${label}</span></button>`);
      progress.value = index+1;
    }
    if (!cancelled) {
      parts.push(proofFooter());
      downloadFile(new Blob(parts,{type:'text/html;charset=utf-8'}),exportName({name:title},'html',new Set(),false));
      registerExport('Galeria HTML');
    }
    note.textContent = cancelled ? 'Exportação cancelada.' : 'Download da galeria iniciado.';
  } catch (error) { note.textContent = error.message; }
  finally {
    exporting = false; $('cancelProof').hidden = true;
    options.forEach(control => control.disabled = false);
    refreshControls();
  }
}

$('import').onclick = $('start').onclick = () => $('files').click();
$('files').onchange = () => {
  const files = [...$('files').files];
  $('files').value = '';
  importPhotos(files);
};
window.addEventListener('dragover',event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault(); stage.classList.toggle('drag',stage.contains(event.target));
});
window.addEventListener('dragleave',event => {
  if (!stage.contains(event.relatedTarget)) stage.classList.remove('drag');
});
window.addEventListener('drop',event => {
  if (!event.dataTransfer.files.length) return;
  event.preventDefault(); stage.classList.remove('drag');
  importPhotos([...event.dataTransfer.files]);
});
$('previous').onclick = () => selectPhoto(photos[photos.indexOf(active)-1]);
$('next').onclick = () => selectPhoto(photos[photos.indexOf(active)+1]);
$('undo').onclick = () => history(undoStack,redoStack,'before');
$('redo').onclick = () => history(redoStack,undoStack,'after');
window.addEventListener('keydown',event => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' || $('exportDialog').open || $('proofDialog').open || event.target.matches('input,textarea,select,[contenteditable]')) return;
  event.preventDefault();
  (event.shiftKey ? $('redo') : $('undo')).click();
});
$('compare').onclick = () => { comparing = !comparing; refreshControls(); };
$('zoom').onchange = schedulePreview;
new ResizeObserver(schedulePreview).observe(stage);
$('scope').onchange = () => {
  $('crop').value = active.edits.crop;
};
$('left').onclick = () => rotate(-90);
$('right').onclick = () => rotate(90);
$('rotate').onclick = () => {
  if ($('angle').value !== '' && $('angle').reportValidity()) rotate(Number($('angle').value));
};
$('flip').onclick = () => edit(transforms(),state => ({...state,flip:!state.flip}));
$('crop').onchange = event => {
  const crop = event.target.value;
  edit(transforms(),state => ({...state,crop}));
};
$('syncTone').onclick = () => {
  const {tone,preset} = active.edits;
  if (preset === autoPreset) { applyAutoBatch(); return; }
  edit(photos,state => ({...state,tone:{...tone},preset}));
  status('Ajustes aplicados a '+photos.length+' foto(s).');
};
$('reset').onclick = () => edit([active],initial);
$('remove').onclick = async () => {
  if (!active || !confirm('Remover esta foto do álbum e mover o original para a lixeira do Drive?')) return;
  importing = true; refreshControls();
  const removing = active;
  try {
    if (!(await flushSave())) throw new Error('Sincronize os ajustes antes de remover a foto.');
    await cloud('remove',{id:currentProject.id,photoId:removing.id});
  } catch (error) {
    importing = false; refreshControls(); status(error.message); return;
  }
  importing = false;
  if (cachedOriginal?.id === removing.id) cachedOriginal = null;
  const removed = removing, index = photos.indexOf(removed);
  photos.splice(index,1);
  for (const stack of [undoStack,redoStack]) {
    for (let i=stack.length-1;i>=0;i--) {
      stack[i] = stack[i].filter(change => change.photo !== removed);
      if (!stack[i].length) stack.splice(i,1);
    }
  }
  await selectPhoto(photos[Math.min(index,photos.length-1)] || null);
};
$('export').onclick = () => {
  $('progress').hidden = true; $('exportNote').textContent = '';
  $('exportDialog').showModal();
};
$('closeExport').onclick = () => $('exportDialog').close();
$('cancel').onclick = () => { cancelled = true; $('cancel').disabled = true; $('exportNote').textContent = 'Cancelando…'; };
$('exportDialog').addEventListener('cancel',event => { if (exporting) event.preventDefault(); });
$('format').onchange = () => $('qualityField').hidden = $('format').value === 'image/png';
$('quality').oninput = () => $('qualityValue').value = $('quality').value+'%';
$('exportForm').onsubmit = exportPhotos;
$('proof').onclick = () => {
  $('proofProgress').hidden = true; $('proofNote').textContent = '';
  $('proofDialog').showModal();
};
$('closeProof').onclick = () => $('proofDialog').close();
$('cancelProof').onclick = () => {
  cancelled = true; $('cancelProof').disabled = true; $('proofNote').textContent = 'Cancelando…';
};
$('proofDialog').addEventListener('cancel',event => { if (exporting) event.preventDefault(); });
$('proofForm').onsubmit = exportProof;
$('catalogTab').onclick = () => showPanel(true);
$('adjustTab').onclick = () => showPanel(false);
$('retouchTab').onclick=()=>{
  showPanel(false);$('adjustments').hidden=true;$('retouch').hidden=false;
  $('adjustTab').setAttribute('aria-pressed','false');$('retouchTab').setAttribute('aria-pressed','true');
  canvas.classList.add('brush-mode');
  setRetouchMode(lassoMode);
};
window.addEventListener('beforeunload',event => { if (dirty.size || saveJob || exporting || importing || projectBusy || queuedExport) { event.preventDefault(); event.returnValue = ''; } });

setupSliders();
for (const name of Object.keys(scenes)) $('scene').add(new Option(name,name));
$('scene').onchange = showPresets;
showPresets();
window.maxPhotos={refresh:listProjects};
setupCloud();

async function publishAlbum() {
  if (!currentProject || exporting || importing || projectBusy) return;
  exporting = true;
  refreshControls();
  const progress=$('publishProgress'),meter=$('publishMeter'),total=photos.length;
  const update=(done,message)=>{meter.value=done;$('publishCount').textContent=message+' · '+done+'/'+total;};
  progress.classList.remove('success','failed');$('publishIndicator').className='max-spinner';$('publishIndicator').textContent='';
  $('publishTitle').textContent='Publicando no Portal';$('publishDismiss').hidden=true;
  meter.max=Math.max(1,total);update(0,'Salvando ajustes');progress.showModal();
  try {
    if (!await flushSave()) throw new Error('Sincronize os ajustes antes de publicar.');
    const id = currentProject.id;
    const {missing} = await cloud('prepare',{id});
    const work = photos.filter(photo => missing.includes(photo.id));
    const staged=total-work.length;update(staged,'Enviando fotos');
    for (const [index,photo] of work.entries()) {
      status('Preparando '+(index+1)+' de '+work.length+' fotos para o portal…');
      const original=JSON.stringify(photo.edits)===JSON.stringify(initial());
      if(original) {
        await cloud('stage',{id,photoId:photo.id,version:photo.version,useOriginal:true});
        update(staged+index+1,'Enviando fotos');
        continue;
      }
      const blob = await encode(photo,'image/jpeg',1);
      if (blob.size > 20*1024*1024) throw new Error(photo.file.name+' ultrapassou 20 MB após a edição.');
      const preview = await bitmap(blob);
      try {
        await cloud('stage',{id,photoId:photo.id,version:photo.version,width:preview.width,
          height:preview.height,thumb:thumbnail(preview,300),base64:await fileBase64(blob)});
      } finally { preview.close(); }
      update(staged+index+1,'Enviando fotos');
    }
    update(total,'Confirmando publicação');
    const result = await cloud('publish',{id});
    currentProject.exported = result.updated;
    status(result.count+' fotos publicadas em resolução integral no Portal MAX.');
    progress.classList.add('success');$('publishTitle').textContent='Finalizado';$('publishIndicator').className='publish-result';$('publishIndicator').textContent='✓';update(total,'Fotos publicadas');
    await new Promise(resolve=>setTimeout(resolve,1200));progress.close();
  } catch (error) {
    status(error.message);progress.classList.add('failed');$('publishTitle').textContent='Publicação interrompida';$('publishIndicator').className='publish-result';$('publishIndicator').textContent='!';$('publishCount').textContent=error.message;$('publishDismiss').hidden=false;
  }
  finally {
    const message = $('status').textContent;
    exporting = false;
    refreshControls();
    status(message);
  }
}

})();
