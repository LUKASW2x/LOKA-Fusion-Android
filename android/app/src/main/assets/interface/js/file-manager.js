/* LOKA Fusion — Standalone Project File Manager */
(() => {
  "use strict";
  const API = () => window.LokaAPI;
  let root, current = ".", entries = [], selected = new Map(), clipboard = null;
  let view = "list", query = "", sort = "name", ascending = true, busy = false;

  const labels = {
    ar: {title:"مدير الملفات", search:"بحث في الملفات…", refresh:"تحديث", folder:"مجلد جديد",
      file:"ملف جديد", rename:"إعادة تسمية", del:"حذف", copy:"نسخ", cut:"قص", paste:"لصق",
      list:"قائمة", grid:"شبكة", details:"التفاصيل", name:"الاسم", type:"النوع",
      size:"الحجم", modified:"آخر تعديل", folderType:"مجلد", fileType:"ملف",
      empty:"هذا المجلد فارغ", loading:"جارٍ تحميل الملفات…", failed:"تعذر تحميل الملفات",
      selected:"عنصر محدد", root:"المشروع", cancel:"إلغاء", save:"تأكيد",
      newName:"الاسم", newFolder:"اسم المجلد الجديد", newFile:"اسم الملف الجديد",
      confirmDelete:"هل تريد حذف العنصر المحدد؟ لا يمكن التراجع عن الحذف.",
      noSelection:"حدد عنصرًا أولاً.", done:"تمت العملية بنجاح", working:"جارٍ تنفيذ العملية…",
      back:"رجوع", sort:"ترتيب", chooseProject:"اختيار مجلد المشروع",
      noResults:"لا توجد نتائج مطابقة", unknown:"غير معروف",
      conflictTitle:"يوجد عنصر بالاسم نفسه", conflictMessage:"يوجد عنصر أو أكثر بالاسم نفسه في مجلد الوجهة. يمكنك الاحتفاظ بالنسختين باسمين مختلفين، أو إلغاء العملية.",
      keepBoth:"الاحتفاظ بالاثنين", conflictCancelled:"تم إلغاء عملية اللصق."},
    en: {title:"File Manager", search:"Search files…", refresh:"Refresh", folder:"New folder",
      file:"New file", rename:"Rename", del:"Delete", copy:"Copy", cut:"Cut", paste:"Paste",
      list:"List", grid:"Grid", details:"Details", name:"Name", type:"Type",
      size:"Size", modified:"Modified", folderType:"Folder", fileType:"File",
      empty:"This folder is empty", loading:"Loading files…", failed:"Could not load files",
      selected:"selected", root:"Project", cancel:"Cancel", save:"Confirm",
      newName:"Name", newFolder:"New folder name", newFile:"New file name",
      confirmDelete:"Delete the selected item? This cannot be undone.",
      noSelection:"Select an item first.", done:"Operation completed", working:"Working…",
      back:"Back", sort:"Sort", chooseProject:"Choose project folder",
      noResults:"No matching results", unknown:"Unknown",
      conflictTitle:"Name conflict detected", conflictMessage:"One or more items with the same name already exist in the destination. You can keep both under different names or cancel.",
      keepBoth:"Keep both", conflictCancelled:"Paste operation cancelled."}
  };
  const t = key => (labels[document.documentElement.lang === "en" ? "en" : "ar"][key] || key);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const iconButton = (symbol, label, action) => {
    const b = el("button", "lfm-icon-button", symbol);
    b.type = "button"; b.title = label; b.setAttribute("aria-label", label);
    b.addEventListener("click", action); return b;
  };
  const bytes = n => {
    if (n == null || n < 0) return "—";
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n/1024).toFixed(1)} KB`;
    if (n < 1073741824) return `${(n/1048576).toFixed(1)} MB`;
    return `${(n/1073741824).toFixed(2)} GB`;
  };
  const pathJoin = (a,b) => [a === "." ? "" : a, b].filter(Boolean).join("/");

  function mount(section) {
    if (section.dataset.lfmMounted === "true") return;
    section.dataset.lfmMounted = "true";
    section.querySelector(".welcome-panel")?.classList.add("lfm-legacy-hidden");
    section.querySelector(".editor-panel")?.classList.add("lfm-legacy-hidden");

    root = el("section", "lfm-shell");
    root.dir = "auto";
    const header = el("div", "lfm-header");
    const heading = el("h2", "lfm-title", t("title"));
    const headerActions = el("div", "lfm-header-actions");
    const chooseProject = el("button", "lfm-choose-project", "📂 " + t("chooseProject"));
    chooseProject.type = "button";
    chooseProject.addEventListener("click", () => {
      const legacyButton = document.getElementById("choose-project-folder");
      if (!legacyButton) {
        status(document.documentElement.lang === "en"
          ? "Project folder picker is unavailable in this build."
          : "زر اختيار مجلد المشروع غير متاح في هذا الإصدار.");
        return;
      }
      legacyButton.click();
    });
    const refresh = iconButton("↻", t("refresh"), () => load());
    headerActions.append(chooseProject, refresh);
    header.append(heading, headerActions);

    const tools = el("div", "lfm-toolbar");
    const search = el("input", "lfm-search");
    search.type = "search"; search.placeholder = t("search"); search.setAttribute("aria-label", t("search"));
    search.addEventListener("input", () => { query = search.value.trim().toLocaleLowerCase(); render(); });
    const sortPicker = el("select", "lfm-sort");
    sortPicker.setAttribute("aria-label", t("sort"));
    [["name",t("name")],["size",t("size")],["modified",t("modified")]].forEach(([value,label]) => {
      const option=el("option","",label); option.value=value; sortPicker.append(option);
    });
    sortPicker.addEventListener("change", () => { sort=sortPicker.value; render(); });
    const addFolder = iconButton("＋", t("folder"), () => create("folder"));
    const addFile = iconButton("▤", t("file"), () => create("file"));
    const listBtn = iconButton("☷", t("list"), () => { view="list"; render(); });
    const gridBtn = iconButton("▦", t("grid"), () => { view="grid"; render(); });
    tools.append(search, sortPicker, addFolder, addFile, listBtn, gridBtn);

    const crumbs = el("nav", "lfm-breadcrumb");
    crumbs.setAttribute("aria-label", "Breadcrumb");
    const actionbar = el("div", "lfm-actionbar");
    const count = el("span", "lfm-selection-count", "0");
    actionbar.append(count,
      iconButton("✎", t("rename"), rename),
      iconButton("⌫", t("del"), remove),
      iconButton("⧉", t("copy"), () => setClipboard("copy")),
      iconButton("✂", t("cut"), () => setClipboard("cut")),
      iconButton("▣", t("paste"), paste));
    const body = el("div", "lfm-body");
    const listing = el("div", "lfm-listing");
    const details = el("aside", "lfm-details", t("details"));
    const status = el("p", "lfm-status", "");
    body.append(listing, details);
    root.append(header, tools, crumbs, actionbar, body, status);
    section.append(root);
    updateLanguage();
    load();
    if (typeof window.onLokaFolderPicked === "function" &&
        !window.onLokaFolderPicked.__lfmWrapped) {
      const originalPickerCallback = window.onLokaFolderPicked;
      const wrappedPickerCallback = async result => {
        await originalPickerCallback(result);
        if (result && result.success === true) {
          current = ".";
          selected.clear();
          await load(".");
        }
      };
      wrappedPickerCallback.__lfmWrapped = true;
      window.onLokaFolderPicked = wrappedPickerCallback;
    }
    document.getElementById("language-toggle")?.addEventListener("click", () => setTimeout(updateLanguage, 0));
  }

  function updateLanguage() {
    if (!root) return;
    root.querySelector(".lfm-title").textContent = t("title");
    const chooseButton = root.querySelector(".lfm-choose-project");
    if (chooseButton) chooseButton.textContent = "📂 " + t("chooseProject");
    root.querySelector(".lfm-search").placeholder = t("search");
    root.querySelector(".lfm-status").textContent = "";
    render();
  }

  async function load(path = current) {
    const listing = root.querySelector(".lfm-listing");
    listing.replaceChildren(el("p", "lfm-empty", t("loading")));
    try {
      const result = await API().listFiles(path);
      current = result.path || ".";
      entries = Array.isArray(result.entries) ? result.entries : [];
      selected.clear();
      render();
      status("");
    } catch (error) {
      listing.replaceChildren(el("p", "lfm-error", `${t("failed")}: ${error.message || error}`));
    }
  }

  function renderCrumbs() {
    const nav = root.querySelector(".lfm-breadcrumb");
    nav.replaceChildren();
    const parts = current === "." ? [] : current.split("/");
    const add = (label, path) => {
      const b = el("button", "lfm-crumb", label);
      b.type = "button"; b.addEventListener("click", () => load(path)); nav.append(b);
    };
    add(t("root"), ".");
    let built = "";
    for (const part of parts) {
      nav.append(el("span", "lfm-crumb-separator", "›"));
      built = pathJoin(built || ".", part); add(part, built);
    }
  }

  function visibleEntries() {
    let data = entries.filter(x => !query || x.name.toLocaleLowerCase().includes(query));
    data.sort((a,b) => {
      if (!!a.is_directory !== !!b.is_directory) return a.is_directory ? -1 : 1;
      const av = sort === "size" ? (a.size || 0) : sort === "modified" ? (a.modified || 0) : a.name.toLocaleLowerCase();
      const bv = sort === "size" ? (b.size || 0) : sort === "modified" ? (b.modified || 0) : b.name.toLocaleLowerCase();
      return (av < bv ? -1 : av > bv ? 1 : 0) * (ascending ? 1 : -1);
    });
    return data;
  }

  function render() {
    if (!root) return;
    renderCrumbs();
    const listing = root.querySelector(".lfm-listing");
    listing.classList.toggle("is-grid", view === "grid");
    listing.replaceChildren();
    const data = visibleEntries();
    if (!data.length) {
      listing.append(el("p", "lfm-empty", entries.length ? t("noResults") : t("empty")));
    }
    for (const item of data) {
      const row = el("button", "lfm-entry" + (selected.has(item.path) ? " is-selected" : ""));
      row.type = "button";
      const glyph = el("span", "lfm-entry-icon", item.is_directory ? "📁" : "📄");
      const name = el("span", "lfm-entry-name", item.name);
      const meta = el("span", "lfm-entry-meta", item.is_directory ? t("folderType") : bytes(item.size));
      row.append(glyph, name, meta);
      row.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) {
          selected.has(item.path) ? selected.delete(item.path) : selected.set(item.path,item);
        } else if (item.is_directory) {
          load(item.path);
          return;
        } else {
          selected.clear();
          selected.set(item.path,item);
        }
        render();
      });
      row.addEventListener("contextmenu", event => {
        event.preventDefault(); selected.clear(); selected.set(item.path,item); render();
      });
      row.addEventListener("pointerdown", event => {
        if (event.pointerType !== "touch") return;
        const timer = setTimeout(() => { selected.clear(); selected.set(item.path,item); render(); }, 650);
        const stop = () => { clearTimeout(timer); row.removeEventListener("pointerup",stop); row.removeEventListener("pointercancel",stop); };
        row.addEventListener("pointerup",stop,{once:true}); row.addEventListener("pointercancel",stop,{once:true});
      }, {once:false});
      row.addEventListener("dblclick", () => { if (item.is_directory) load(item.path); else open(item); });
      listing.append(row);
    }
    root.querySelector(".lfm-selection-count").textContent = `${selected.size} ${t("selected")}`;
    root.querySelectorAll(".lfm-actionbar button").forEach(b => b.disabled = busy);
    if (selected.size === 1) showDetails(selected.values().next().value);
    else if (!selected.size) root.querySelector(".lfm-details").textContent = t("details");
  }

  function showDetails(item) {
    const panel = root.querySelector(".lfm-details");
    panel.replaceChildren(el("strong","",item.name));
    const lines = [[t("type"), item.is_directory ? t("folderType") : t("fileType")],
      [t("size"), item.is_directory ? "—" : bytes(item.size)],
      [t("modified"), item.modified ? new Date(item.modified).toLocaleString() : "—"],
      ["Path", item.path]];
    for (const [k,v] of lines) { const p=el("p","lfm-detail-line"); p.append(el("span","",k),el("b","",String(v))); panel.append(p); }
  }

  function status(value) { root.querySelector(".lfm-status").textContent = value; }
  function selectedOne() {
    if (selected.size !== 1) { status(t("noSelection")); return null; }
    return selected.values().next().value;
  }
  function modal(title, initial = "", danger = false) {
    return new Promise(resolve => {
      const overlay=el("div","lfm-modal-backdrop"), box=el("div","lfm-modal");
      const h=el("h3","",title), input=el("input","lfm-modal-input");
      input.value=initial; input.dir="auto";
      const buttons=el("div","lfm-modal-actions");
      const cancel=el("button","",t("cancel")), ok=el("button",danger?"is-danger":"",t("save"));
      cancel.type=ok.type="button";
      const finish=value=>{overlay.remove();resolve(value);};
      cancel.onclick=()=>finish(null); ok.onclick=()=>finish(input.value.trim());
      buttons.append(cancel,ok); box.append(h,input,buttons); overlay.append(box); root.append(overlay);
      input.focus(); input.select();
    });
  }

  function conflictDecision(conflicts) {
    return new Promise(resolve => {
      const overlay=el("div","lfm-modal-backdrop"), box=el("div","lfm-modal");
      const heading=el("h3","",t("conflictTitle"));
      const message=el("p","",t("conflictMessage") + " (" + conflicts.length + ")");
      const actions=el("div","lfm-modal-actions");
      const finish=value=>{overlay.remove();resolve(value);};
      const keep=el("button","",t("keepBoth"));
      const cancel=el("button","",t("cancel"));
      keep.type=cancel.type="button";
      keep.addEventListener("click",()=>finish("keep_both"));
      cancel.addEventListener("click",()=>finish("cancel"));
      actions.append(keep,cancel);
      box.append(heading,message,actions); overlay.append(box); root.append(overlay);
      keep.focus();
    });
  }

  async function create(kind) {
    const name = await modal(kind==="folder"?t("newFolder"):t("newFile"));
    if (!name) return;
    const path = pathJoin(current,name);
    try {
      busy=true; status(t("working"));
      if (kind==="folder") await API().createDirectory(path);
      else await API().newFile(path);
      await load(current); status(t("done"));
    } catch(e) { status(e.message || String(e)); }
    finally { busy=false; render(); }
  }
  async function rename() {
    const item=selectedOne(); if(!item) return;
    const name=await modal(t("rename"),item.name); if(!name || name===item.name) return;
    try { busy=true; await API().renameFile(item.path,name); await load(current); status(t("done")); }
    catch(e){status(e.message||String(e));} finally{busy=false;render();}
  }
  async function remove() {
    const item=selectedOne(); if(!item) return;
    const answer=await modal(t("confirmDelete"),item.name,true);
    if(answer===null) return;
    try { busy=true; await API().deleteFile(item.path); await load(current); status(t("done")); }
    catch(e){status(e.message||String(e));} finally{busy=false;render();}
  }
  function setClipboard(operation) {
    if(!selected.size){status(t("noSelection"));return;}
    clipboard={operation,items:[...selected.values()]}; status(`${operation}: ${clipboard.items.length}`);
  }
  async function paste() {
    if(!clipboard){status(t("noSelection"));return;}
    const existingNames=new Set(entries.map(item=>String(item.name).toLocaleLowerCase()));
    const conflicts=clipboard.items.filter(item=>existingNames.has(String(item.name).toLocaleLowerCase()));
    if(conflicts.length) {
      const decision=await conflictDecision(conflicts);
      if(decision!=="keep_both") { status(t("conflictCancelled")); return; }
      // The native transfer engine creates a unique "(2)", "(3)" name and never replaces
      // an existing destination item. This explicit confirmation authorizes that behavior.
    }
    try {
      busy=true; render(); status(t("working"));
      const start=await API().startTransfer(clipboard.operation==="cut"?"move":"copy",clipboard.items.map(x=>x.path),current==="."?"":current);
      let s=start;
      while(s.state!=="done" && s.state!=="failed" && s.state!=="cancelled") {
        await new Promise(r=>setTimeout(r,400)); s=await API().getTransferStatus(start.job_id);
      }
      if(s.state!=="done") throw new Error(s.message || s.state);
      if(clipboard.operation==="cut") clipboard=null;
      await load(current); status(t("done"));
    } catch(e){status(e.message||String(e));}
    finally{busy=false;render();}
  }
  function open(item) {
    const pathInput=document.getElementById("file-path");
    const openButton=document.getElementById("open-file");
    if (!pathInput || !openButton) { status(t("failed")); return; }
    pathInput.value=item.path;
    openButton.click();
  }

  const observer = new MutationObserver(() => {
    const section=document.getElementById("explorer");
    if(section) { observer.disconnect(); mount(section); }
  });
  observer.observe(document.getElementById("main-content") || document.body,{childList:true,subtree:true});
  window.LokaFileManager = Object.freeze({reload:()=>load(), getPath:()=>current});
})();