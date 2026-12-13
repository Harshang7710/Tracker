(() => {
  const STORE = "daymark.tasks.v1";
  const CATEGORY_STORE = "daymark.categories.v1";
  const $ = (id) => document.getElementById(id);
  const todayISO = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
  };
  const addDays = (iso, amount) => { const d = new Date(iso+"T12:00:00"); d.setDate(d.getDate()+amount); return toISO(d); };
  const toISO = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const addMonths = (iso, amount) => { const d=new Date(iso+"T12:00:00"); const day=d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+amount); const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(); d.setDate(Math.min(day,last)); return toISO(d); };
  const formatDate = iso => { if(!iso)return ""; const d=new Date(iso+"T12:00:00"); return d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:d.getFullYear()!==new Date().getFullYear()?"numeric":undefined}); };
  const safeRead = (key, fallback) => { try { const v=JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
  let tasks = safeRead(STORE, []);
  let categories = safeRead(CATEGORY_STORE, ["Personal","Work","Study"]);
  let currentView = "overview";
  let editingId = null;
  let sortNewest = false;
  let toastTimer;
  const persist = () => { localStorage.setItem(STORE,JSON.stringify(tasks)); localStorage.setItem(CATEGORY_STORE,JSON.stringify(categories)); };
  const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const showToast = message => { const el=$("toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2300); };
  const dueLabel = task => { if(task.dueDate===todayISO())return "Today"; if(task.dueDate<todayISO())return "Overdue · "+formatDate(task.dueDate); return formatDate(task.dueDate); };
  const repeatLabel = task => ({daily:"Daily",weekdays:"Weekdays",weekly:"Weekly",monthly:"Monthly",yearly:"Yearly",custom:"Every "+task.interval+" "+task.unit})[task.repeat] || "";
  const nextDate = task => {
    if(task.repeat==="daily") return addDays(task.dueDate,1);
    if(task.repeat==="weekdays"){ let d=addDays(task.dueDate,1); while([0,6].includes(new Date(d+"T12:00:00").getDay()))d=addDays(d,1); return d; }
    if(task.repeat==="weekly") return addDays(task.dueDate,7);
    if(task.repeat==="monthly") return addMonths(task.dueDate,1);
    if(task.repeat==="yearly") return addMonths(task.dueDate,12);
    if(task.repeat==="custom"){ const n=Math.max(1,Number(task.interval)||1); return task.unit==="weeks"?addDays(task.dueDate,n*7):task.unit==="months"?addMonths(task.dueDate,n):addDays(task.dueDate,n); }
    return null;
  };
  const visibleTasks = () => {
    let list=[...tasks];
    if(currentView==="today")list=list.filter(t=>!t.done&&t.dueDate===todayISO());
    else if(currentView==="upcoming")list=list.filter(t=>!t.done&&t.dueDate>todayISO());
    else if(currentView==="recurring")list=list.filter(t=>!t.done&&t.repeat!=="none");
    else if(currentView==="completed")list=list.filter(t=>t.done);
    else if(currentView==="category")list=list.filter(t=>t.category===window.selectedCategory);
    else if(currentView==="all")list=list.filter(t=>!t.done);
    else if(currentView==="overview")list=list.filter(t=>!t.done);
    const priority=$("priorityFilter").value;
    const status=$("statusFilter").value;
    if(priority!=="all")list=list.filter(t=>t.priority===priority);
    if(status==="open")list=list.filter(t=>!t.done);
    list.sort((a,b)=>sortNewest?b.createdAt-a.createdAt:a.dueDate.localeCompare(b.dueDate));
    return list;
  };
  const renderTasks = () => {
    const list=visibleTasks();
    $("taskList").innerHTML=list.map(t=>`
      <div class="task-row ${t.done?"is-done":""}">
        <input class="task-check" type="checkbox" data-complete="${esc(t.id)}" ${t.done?"checked":""} aria-label="Complete ${esc(t.title)}">
        <div class="task-main"><div class="task-title">${esc(t.title)}</div>${t.notes?'<div class="task-notes">'+esc(t.notes)+'</div>':""}
          <div class="task-meta"><span class="task-date">${t.done?"Completed":dueLabel(t)}</span><span class="priority-tag priority-${["high","medium","low"].includes(t.priority)?t.priority:"medium"}">${esc(t.priority)}</span>${t.repeat!=="none"?'<span class="repeat-tag">↻ '+esc(repeatLabel(t))+'</span>':""}<span class="task-date">${esc(t.category)}</span></div>
        </div><div class="task-actions"><button data-edit="${esc(t.id)}" title="Edit task" aria-label="Edit task">✎</button><button data-delete="${esc(t.id)}" title="Delete task" aria-label="Delete task">×</button></div>
      </div>`).join("");
    $("taskList").classList.toggle("hidden",list.length===0);
    $("emptyState").classList.toggle("hidden",list.length!==0);
    $("taskFooter").textContent="Showing "+list.length+" task"+(list.length===1?"":"s");
    $("allCount").textContent=tasks.filter(t=>!t.done).length;
  };
  const renderStats = () => {
    const open=tasks.filter(t=>!t.done),done=tasks.filter(t=>t.done);
    $("openStat").textContent=open.length;
    $("doneStat").textContent=done.length;
    $("todayStat").textContent=open.filter(t=>t.dueDate===todayISO()).length;
    $("overdueStat").textContent=open.filter(t=>t.dueDate<todayISO()).length;
    $("doneFoot").textContent=done.length?"You're making progress":"A fresh start";
  };
  const renderRoutines = () => {
    const list=tasks.filter(t=>!t.done&&t.repeat!=="none").sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,4);
    $("routineList").innerHTML=list.length?list.map(t=>'<div class="routine-item"><span class="routine-bullet"></span><div><strong>'+esc(t.title)+'</strong><small>'+esc(repeatLabel(t))+' · Next '+formatDate(t.dueDate)+'</small></div></div>').join(""):'<div class="routine-empty">Your repeating tasks will show up here.</div>';
  };
  const renderCategories = () => {
    $("categoryList").innerHTML=categories.map((c,i)=>'<button class="nav-item category-item '+(currentView==="category"&&window.selectedCategory===c?"active":"")+'" data-category="'+esc(c)+'"><span class="category-dot '+["dot-lilac","dot-blue","dot-amber","dot-lilac","dot-blue"][i%5]+'"></span>'+esc(c)+'</button>').join("");
    $("taskCategory").innerHTML=categories.map(c=>'<option>'+esc(c)+'</option>').join("");
  };
  const titles={overview:["Overview","A little progress goes a long way.","Keep your plans close and your day moving.","Your tasks","The next things on your mind."],all:["All tasks","Everything you want to keep track of.","One list, without the clutter.","All open tasks","Your current to-do list."],today:["Today","Make today count, one thing at a time.","Here’s what you’ve got lined up for today.","Due today","A clear view of what’s on for today."],upcoming:["Upcoming","A little planning makes room to breathe.","See what’s coming up next.","Coming up","Tasks scheduled for another day."],recurring:["Recurring tasks","Good routines are built one repeat at a time.","Keep the regular things from slipping through.","Your routines","Tasks that repeat on a schedule."],completed:["Completed","Look at what you’ve already moved forward.","Every checked-off task is progress.","Completed tasks","A record of what you’ve finished."]};
  const setView = view => {
    currentView=view;
    const info=view==="category"?["Your lists","A place for the things that belong together.","Keep this list moving.",window.selectedCategory, "Tasks in this list."]:titles[view]||titles.overview;
    $("breadcrumbTitle").textContent=info[0]; $("pageTitle").innerHTML=esc(info[1]).replace("goes a long way.","goes a long way<span>.</span>"); $("pageSubtitle").textContent=info[2]; $("listHeading").textContent=info[3]; $("listDescription").textContent=info[4];
    document.querySelectorAll(".main-nav .nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    document.querySelectorAll(".category-item").forEach(b=>b.classList.toggle("active",view==="category"&&b.dataset.category===window.selectedCategory));
    $("filterRow").classList.add("hidden"); $("priorityFilter").value="all"; $("statusFilter").value=view==="completed"?"all":"open";
    renderTasks();
  };
  const openModal = task => {
    editingId=task?.id??null;
    $("modalTitle").textContent=task?"Edit task":"Create a task";
    $("taskTitle").value=task?.title??""; $("taskNotes").value=task?.notes??"";
    $("taskDate").value=task?.dueDate??todayISO(); $("taskPriority").value=task?.priority??"medium";
    $("taskCategory").value=task?.category??categories[0]??"Personal"; $("taskRepeat").value=task?.repeat??"none";
    $("repeatEvery").value=task?.interval??2; $("repeatUnit").value=task?.unit??"days";
    $("customRepeat").classList.toggle("hidden",$("taskRepeat").value!=="custom");
    $("taskModal").classList.remove("hidden"); setTimeout(()=>$("taskTitle").focus(),50);
  };
  const closeModal = ()=>$("taskModal").classList.add("hidden");
  const completeTask = id => {
    const t=tasks.find(x=>x.id===id); if(!t)return;
    if(t.repeat!=="none"&&!t.done){ const previous=t.dueDate; t.dueDate=nextDate(t); t.completedOccurrences=(t.completedOccurrences||0)+1; persist(); render(); showToast("Nice work — next occurrence set for "+formatDate(t.dueDate)+"."); }
    else { t.done=!t.done; t.completedAt=t.done?Date.now():null; persist(); render(); showToast(t.done?"Task completed":"Task reopened"); }
  };
  const render = () => { renderStats();renderTasks();renderRoutines();renderCategories(); };
  $("dateChip").textContent=new Date().toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short"});
  $("welcomeDate").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"}).toUpperCase();
  $("newTaskButton").addEventListener("click",()=>openModal());
  $("emptyAdd").addEventListener("click",()=>openModal());
  $("closeModal").addEventListener("click",closeModal); $("cancelTask").addEventListener("click",closeModal);
  $("taskModal").addEventListener("click",e=>{if(e.target===$("taskModal"))closeModal();});
  $("taskRepeat").addEventListener("change",e=>$("customRepeat").classList.toggle("hidden",e.target.value!=="custom"));
  $("taskForm").addEventListener("submit",e=>{
    e.preventDefault();
    const title=$("taskTitle").value.trim(); if(!title)return;
    const data={title,notes:$("taskNotes").value.trim(),dueDate:$("taskDate").value,priority:$("taskPriority").value,category:$("taskCategory").value,repeat:$("taskRepeat").value,interval:Number($("repeatEvery").value)||2,unit:$("repeatUnit").value};
    if(editingId){const t=tasks.find(x=>x.id===editingId);Object.assign(t,data);showToast("Task updated");}
    else{tasks.push({...data,id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),done:false,createdAt:Date.now(),completedOccurrences:0});showToast("Task added to your list");}
    persist();closeModal();render();
  });
  document.addEventListener("click",e=>{
    const complete=e.target.closest("[data-complete]");if(complete){completeTask(complete.dataset.complete);return;}
    const edit=e.target.closest("[data-edit]");if(edit){const t=tasks.find(x=>x.id===edit.dataset.edit);if(t)openModal(t);return;}
    const del=e.target.closest("[data-delete]");if(del){const t=tasks.find(x=>x.id===del.dataset.delete);if(t&&confirm('Delete "'+t.title+'" from your tasks?')){tasks=tasks.filter(x=>x.id!==t.id);persist();render();showToast("Task deleted");}return;}
    const nav=e.target.closest("[data-view]");if(nav){setView(nav.dataset.view);return;}
    const cat=e.target.closest("[data-category]");if(cat){window.selectedCategory=cat.dataset.category;setView("category");return;}
  });
  $("filterButton").addEventListener("click",()=>$("filterRow").classList.toggle("hidden"));
  $("priorityFilter").addEventListener("change",renderTasks);$("statusFilter").addEventListener("change",renderTasks);
  $("clearFilter").addEventListener("click",()=>{$("priorityFilter").value="all";$("statusFilter").value="all";renderTasks();});
  $("sortButton").addEventListener("click",()=>{sortNewest=!sortNewest;$("sortButton").textContent=sortNewest?"Sort: Recently added⌄":"Sort: Due date⌄";renderTasks();});
  $("addCategory").addEventListener("click",()=>{const name=prompt("Name your new list:");if(!name||!name.trim())return;const clean=name.trim().slice(0,24);if(categories.some(c=>c.toLowerCase()===clean.toLowerCase())){showToast("That list already exists");return;}categories.push(clean);persist();renderCategories();showToast("List created");});
  $("settingsButton").addEventListener("click",()=>$("settingsModal").classList.remove("hidden"));
  $("closeSettings").addEventListener("click",()=>$("settingsModal").classList.add("hidden"));$("doneSettings").addEventListener("click",()=>$("settingsModal").classList.add("hidden"));
  $("themeToggle").addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("daymark.dark",document.body.classList.contains("dark")?"1":"0");});
  if(localStorage.getItem("daymark.dark")==="1")document.body.classList.add("dark");
  $("exportButton").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({version:1,tasks,categories},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="daymark-backup-"+todayISO()+".json";a.click();URL.revokeObjectURL(url);showToast("Backup downloaded");});
  $("importInput").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||!Array.isArray(data.tasks))throw new Error("Invalid backup");const allowedRepeat=["none","daily","weekdays","weekly","monthly","yearly","custom"];const allowedPriority=["high","medium","low"];const imported=data.tasks.map(t=>{if(!t||typeof t!=="object"||typeof t.title!=="string"||!t.title.trim()||typeof t.dueDate!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(t.dueDate))throw new Error("Invalid task");return {...t,id:typeof t.id==="string"&&t.id?t.id:(crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random())),title:t.title.trim().slice(0,100),notes:typeof t.notes==="string"?t.notes.slice(0,500):"",priority:allowedPriority.includes(t.priority)?t.priority:"medium",category:typeof t.category==="string"?t.category.slice(0,24):"Personal",repeat:allowedRepeat.includes(t.repeat)?t.repeat:"none",interval:Math.min(365,Math.max(1,Number(t.interval)||2)),unit:["days","weeks","months"].includes(t.unit)?t.unit:"days",done:Boolean(t.done),createdAt:Number(t.createdAt)||Date.now()};});const importedCategories=Array.isArray(data.categories)?data.categories.filter(c=>typeof c==="string"&&c.trim()).map(c=>c.trim().slice(0,24)).slice(0,30):[];if(!confirm("Import will replace the tasks currently saved in this browser. Continue?"))return;tasks=imported;categories=importedCategories.length?importedCategories:categories;persist();render();showToast("Backup restored");}catch{showToast("That file doesn't look like a valid Daymark backup");}e.target.value="";});
  $("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  document.addEventListener("click",e=>{if(window.innerWidth<=800&&!e.target.closest("#sidebar")&&!e.target.closest("#mobileMenu"))$("sidebar").classList.remove("open");});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal();$("settingsModal").classList.add("hidden");}});
  render();setView("overview");
})();