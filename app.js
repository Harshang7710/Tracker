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
  const addMonths = (iso, amount, anchorDay) => {
    const d=new Date(iso+"T12:00:00");
    if(Number.isNaN(d.getTime()))return iso;
    const day=Math.min(31,Math.max(1,Number(anchorDay)||d.getDate()));
    d.setDate(1);d.setMonth(d.getMonth()+amount);
    const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    d.setDate(Math.min(day,last));
    return toISO(d);
  };
  const isValidISODate = value => {
    if(typeof value!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value))return false;
    const d=new Date(value+"T12:00:00");
    return !Number.isNaN(d.getTime())&&toISO(d)===value;
  };
  const formatDate = iso => { if(!isValidISODate(iso))return ""; const d=new Date(iso+"T12:00:00"); return d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:d.getFullYear()!==new Date().getFullYear()?"numeric":undefined}); };
  const safeRead = (key, fallback) => { try { const v=JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
  const DEFAULT_CATEGORIES=["Personal","Work","Study"];
  const VALID_PRIORITIES=["high","medium","low"];
  const VALID_REPEATS=["none","daily","weekdays","weekly","monthly","yearly","custom"];
  const VALID_UNITS=["days","weeks","months"];
  const createId = () => window.crypto?.randomUUID ? window.crypto.randomUUID() : String(Date.now())+"-"+Math.random().toString(16).slice(2);
  const normalizeCategories = value => {
    const source=Array.isArray(value)?value:DEFAULT_CATEGORIES;
    const seen=new Set(),result=[];
    for(const item of source){
      if(typeof item!=="string")continue;
      const name=item.trim().slice(0,24),key=name.toLowerCase();
      if(!name||seen.has(key))continue;
      seen.add(key);result.push(name);
      if(result.length>=30)break;
    }
    return result.length?result:DEFAULT_CATEGORIES.slice();
  };
  const normalizeTasks = value => {
    if(!Array.isArray(value))return [];
    const ids=new Set(),result=[];
    for(const item of value.slice(0,5000)){
      if(!item||typeof item!=="object"||Array.isArray(item)||typeof item.title!=="string"||!item.title.trim()||!isValidISODate(item.dueDate))continue;
      let id=typeof item.id==="string"?item.id.trim():"";
      if(!id||ids.has(id))id=createId();
      while(ids.has(id))id=createId();
      ids.add(id);
      const interval=Number(item.interval);
      const recurrenceDay=Number(item.recurrenceDay);
      const createdAt=Number(item.createdAt);
      const lastCompletedDate=isValidISODate(item.lastCompletedDate)?item.lastCompletedDate:null;
      const completionHistory=Array.isArray(item.completionHistory)?item.completionHistory.filter(isValidISODate):[];
      if(lastCompletedDate)completionHistory.push(lastCompletedDate);
      result.push({
        id,title:item.title.trim().slice(0,100),
        notes:typeof item.notes==="string"?item.notes.slice(0,500):"",
        dueDate:item.dueDate,
        priority:VALID_PRIORITIES.includes(item.priority)?item.priority:"medium",
        category:typeof item.category==="string"?item.category.trim().slice(0,24)||"Personal":"Personal",
        repeat:VALID_REPEATS.includes(item.repeat)?item.repeat:"none",
        interval:Number.isFinite(interval)?Math.min(365,Math.max(1,Math.floor(interval))):2,
        unit:VALID_UNITS.includes(item.unit)?item.unit:"days",
        recurrenceDay:Number.isInteger(recurrenceDay)&&recurrenceDay>=1&&recurrenceDay<=31?recurrenceDay:Number(item.dueDate.slice(-2)),
        done:Boolean(item.done),
        createdAt:Number.isFinite(createdAt)&&createdAt>0?createdAt:Date.now(),
        completedAt:Number.isFinite(Number(item.completedAt))?Number(item.completedAt):null,
        completedOccurrences:Number.isFinite(Number(item.completedOccurrences))?Math.max(0,Math.floor(Number(item.completedOccurrences))):0,
        lastCompletedDate,
        completionHistory:[...new Set(completionHistory)].sort().slice(-365)
      });
    }
    return result;
  };
  let tasks = normalizeTasks(safeRead(STORE, []));
  let categories = normalizeCategories(safeRead(CATEGORY_STORE, DEFAULT_CATEGORIES));
  let currentView = "overview";
  let calendarMonth = new Date(new Date().getFullYear(),new Date().getMonth(),1,12);
  let calendarSelectedDate = todayISO();
  let editingId = null;
  let sortNewest = false;
  let toastTimer;
  const persist = () => { localStorage.setItem(STORE,JSON.stringify(tasks)); localStorage.setItem(CATEGORY_STORE,JSON.stringify(categories)); };
  const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const showToast = message => { const el=$("toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2300); };
  const normalizeTitle = value => String(value||"").trim().replace(/\s+/g," ").toLocaleLowerCase();
  const refreshRecurringCompletions = () => {
    const today=todayISO();let changed=false;
    for(const task of tasks){if(task.repeat!=="none"&&task.done&&task.lastCompletedDate&&task.lastCompletedDate<today){task.done=false;task.completedAt=null;changed=true;}}
    if(changed)persist();
  };
  const dueLabel = task => { if(task.dueDate===todayISO())return "Today"; if(task.dueDate<todayISO())return "Overdue · "+formatDate(task.dueDate); return formatDate(task.dueDate); };
  const repeatLabel = task => ({daily:"Daily",weekdays:"Weekdays",weekly:"Weekly",monthly:"Monthly",yearly:"Yearly",custom:"Every "+task.interval+" "+task.unit})[task.repeat] || "";
  const nextDate = task => {
    if(task.repeat==="daily") return addDays(task.dueDate,1);
    if(task.repeat==="weekdays"){ let d=addDays(task.dueDate,1); while([0,6].includes(new Date(d+"T12:00:00").getDay()))d=addDays(d,1); return d; }
    if(task.repeat==="weekly") return addDays(task.dueDate,7);
    if(task.repeat==="monthly") return addMonths(task.dueDate,1,task.recurrenceDay);
    if(task.repeat==="yearly") return addMonths(task.dueDate,12,task.recurrenceDay);
    if(task.repeat==="custom"){ const n=Math.max(1,Number(task.interval)||1); return task.unit==="weeks"?addDays(task.dueDate,n*7):task.unit==="months"?addMonths(task.dueDate,n,task.recurrenceDay):addDays(task.dueDate,n); }
    return null;
  };
  const visibleTasks = () => {
    let list=[...tasks];const today=todayISO();
    if(currentView==="today"||currentView==="overview")list=list.filter(t=>t.dueDate===today||t.lastCompletedDate===today);
    else if(currentView==="upcoming")list=list.filter(t=>!t.done&&t.dueDate>today);
    else if(currentView==="recurring")list=list.filter(t=>t.repeat!=="none");
    else if(currentView==="completed")list=list.filter(t=>t.done);
    else if(currentView==="calendar")list=list.filter(t=>t.dueDate===calendarSelectedDate||(t.repeat!=="none"&&t.lastCompletedDate===calendarSelectedDate));
    else if(currentView==="category")list=list.filter(t=>t.category===window.selectedCategory);
    const priority=$("priorityFilter").value;
    const status=$("statusFilter").value;
    if(priority!=="all")list=list.filter(t=>t.priority===priority);
    if(status==="open")list=list.filter(t=>!t.done);
    list.sort((a,b)=>sortNewest?b.createdAt-a.createdAt:a.dueDate.localeCompare(b.dueDate));
    return list;
  };
  const renderCalendar = () => {
    const year=calendarMonth.getFullYear(),month=calendarMonth.getMonth();
    $("calendarMonthLabel").textContent=calendarMonth.toLocaleDateString(undefined,{month:"long",year:"numeric"});
    const first=new Date(year,month,1,12),start=(first.getDay()+6)%7;
    const daysInMonth=new Date(year,month+1,0).getDate(),prevDays=new Date(year,month,0).getDate();
    const cells=[];
    for(let i=0;i<42;i++){
      let day,cellMonth=month,cellYear=year,muted=false;
      if(i<start){day=prevDays-start+i+1;cellMonth--;muted=true;}
      else if(i>=start+daysInMonth){day=i-start-daysInMonth+1;cellMonth++;muted=true;}
      else day=i-start+1;
      if(cellMonth<0){cellMonth=11;cellYear--;}else if(cellMonth>11){cellMonth=0;cellYear++;}
      const date=toISO(new Date(cellYear,cellMonth,day,12));
      const dateTasks=tasks.filter(t=>t.dueDate===date||(t.repeat!=="none"&&t.lastCompletedDate===date)),count=dateTasks.length,done=dateTasks.filter(t=>t.repeat!=="none"?t.lastCompletedDate===date:t.done).length;
      cells.push(`<button type="button" class="calendar-cell ${muted?"is-muted":""} ${date===todayISO()?"is-today":""} ${date===calendarSelectedDate?"is-selected":""}" data-calendar-date="${date}" aria-label="${new Date(date+"T12:00:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}, ${count} task${count===1?"":"s"}"><span>${day}</span>${count?`<small>${done===count?"✓":count}</small>`:""}</button>`);
    }
    $("calendarGrid").innerHTML=cells.join("");
    $("calendarSelectionLabel").textContent="Tasks for "+new Date(calendarSelectedDate+"T12:00:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
  };
  const renderTasks = () => {
    const list=visibleTasks();
    $("taskList").innerHTML=list.map(t=>{
      const calendarDue=currentView==="calendar"&&t.repeat!=="none"&&t.dueDate===calendarSelectedDate;
      const calendarCompleted=currentView==="calendar"&&t.repeat!=="none"&&t.lastCompletedDate===calendarSelectedDate&&!calendarDue;
      const rowDone=calendarCompleted?true:calendarDue?false:t.done;
      const locked=(t.repeat!=="none"&&(rowDone||t.dueDate>todayISO()))||(currentView==="calendar"&&calendarSelectedDate>todayISO());
      const dateText=rowDone?(t.repeat!=="none"?"Completed today":"Completed"):dueLabel(t);
      return `
      <div class="task-row ${rowDone?"is-done":""}">
        <input class="task-check" type="checkbox" data-complete="${esc(t.id)}" ${rowDone?"checked":""} ${locked?"disabled":""} aria-label="Complete ${esc(t.title)}">
        <div class="task-main"><div class="task-title">${esc(t.title)}</div>${t.notes?'<div class="task-notes">'+esc(t.notes)+'</div>':""}
          <div class="task-meta"><span class="task-date">${dateText}</span><span class="priority-tag priority-${["high","medium","low"].includes(t.priority)?t.priority:"medium"}">${esc(t.priority)}</span>${t.repeat!=="none"?'<span class="repeat-tag">↻ '+esc(repeatLabel(t))+'</span>':""}<span class="task-date">${esc(t.category)}</span></div>
        </div><div class="task-actions"><button data-edit="${esc(t.id)}" title="Edit task" aria-label="Edit task">✎</button><button data-delete="${esc(t.id)}" title="Delete task" aria-label="Delete task">×</button></div>
      </div>`;
    }).join("");
    $("taskList").classList.toggle("hidden",list.length===0);
    $("emptyState").classList.toggle("hidden",list.length!==0);
    $("taskFooter").textContent=(currentView==="calendar"?$("calendarSelectionLabel").textContent+": ":"Showing ")+list.length+" task"+(list.length===1?"":"s");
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
    const list=tasks.filter(t=>t.repeat!=="none").sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
    $("routineList").innerHTML=list.length?list.map(t=>{
      const activity=Array.from({length:7},(_,index)=>{
        const date=new Date();date.setDate(date.getDate()-(6-index));
        const iso=toISO(date),completed=t.completionHistory.includes(iso);
        const label=date.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
        return {completed,label,weekday:date.toLocaleDateString(undefined,{weekday:"short"}).slice(0,1)};
      });
      const days=activity.map(day=>`<span class="routine-day ${day.completed?"is-complete":""}" title="${day.label}: ${day.completed?"completed":"no completion recorded"}"><i></i><small>${day.weekday}</small></span>`).join("");
      const completedToday=t.lastCompletedDate===todayISO();
      const nextLabel=completedToday?"Completed today · Next ":"Next ";
      const count=t.completedOccurrences+" completion"+(t.completedOccurrences===1?"":"s");
      const activityLabel=activity.map(day=>`${day.label}: ${day.completed?"completed":"no completion recorded"}`).join("; ");
      return `<div class="routine-item"><div class="routine-summary"><strong title="${esc(t.title)}">${esc(t.title)}</strong><small>${esc(repeatLabel(t))} · ${count}<br>${nextLabel}${formatDate(t.dueDate)}</small></div><div class="routine-activity" role="img" aria-label="Recent activity for ${esc(t.title)} over the last 7 days: ${esc(activityLabel)}">${days}</div></div>`;
    }).join(""):'<div class="routine-empty">Your repeating tasks will show up here.</div>';
  };
  const renderCategories = () => {
    if($("categoryList")) $("categoryList").innerHTML=categories.map((c,i)=>'<button class="nav-item category-item '+(currentView==="category"&&window.selectedCategory===c?"active":"")+'" data-category="'+esc(c)+'"><span class="category-dot '+["dot-lilac","dot-blue","dot-amber","dot-lilac","dot-blue"][i%5]+'"></span><span class="nav-text">'+esc(c)+'</span></button>').join("");
    if($("taskCategory")) $("taskCategory").innerHTML=categories.map(c=>'<option>'+esc(c)+'</option>').join("");
  };
  const titles={overview:["Overview","A little progress goes a long way.","Keep your plans close and your day moving.","Today’s tasks","Pending and completed tasks for today."],calendar:["Calendar","See your schedule at a glance.","Choose a day to see its tasks.","Calendar schedule","Select a date to review tasks."],all:["All tasks","Everything you want to keep track of.","One list, without the clutter.","All open tasks","Your current to-do list."],today:["Today","Make today count, one thing at a time.","Here’s what you’ve got lined up for today.","Due today","A clear view of what’s on for today."],upcoming:["Upcoming","A little planning makes room to breathe.","See what’s coming up next.","Coming up","Tasks scheduled for another day."],recurring:["Recurring tasks","Good routines are built one repeat at a time.","Keep the regular things from slipping through.","Your routines","Tasks that repeat on a schedule."],completed:["Completed","Look at what you’ve already moved forward.","Every checked-off task is progress.","Completed tasks","A record of what you’ve finished."]};
  const updateListHeading = () => {
    if(currentView!=="all")return;
    const showingAll=$("statusFilter").value==="all";
    $("listHeading").textContent=showingAll?"All tasks":"All open tasks";
    $("listDescription").textContent=showingAll?"Open and completed tasks.":"Your current to-do list.";
  };
  const setView = view => {
    currentView=view;
    const info=view==="category"?["Your lists","A place for the things that belong together.","Keep this list moving.",window.selectedCategory, "Tasks in this list."]:titles[view]||titles.overview;
    if($("breadcrumbTitle"))$("breadcrumbTitle").textContent=info[0]; $("pageTitle").innerHTML=esc(info[1]).replace("goes a long way.","goes a long way<span>.</span>"); $("pageSubtitle").textContent=info[2]; $("listHeading").textContent=info[3]; $("listDescription").textContent=info[4];
    document.querySelectorAll(".main-nav .nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    document.querySelectorAll(".category-item").forEach(b=>b.classList.toggle("active",view==="category"&&b.dataset.category===window.selectedCategory));
    $("filterRow").classList.add("hidden"); $("priorityFilter").value="all"; $("statusFilter").value=["completed","overview","today","calendar"].includes(view)?"all":"open";
    $("calendarPanel").classList.toggle("hidden",view!=="calendar");
    $("taskList").classList.toggle("calendar-list",view==="calendar");
    if(view==="calendar"){calendarMonth=new Date(calendarSelectedDate+"T12:00:00");calendarMonth.setDate(1);renderCalendar();}
    updateListHeading();renderTasks();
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
    if(t.repeat!=="none"){
      if(t.done)return;
      if(t.dueDate>todayISO()){showToast("This task is available on "+formatDate(t.dueDate)+".");return;}
      const completedDate=todayISO();let next=nextDate(t),guard=0;
      while(next&&next<=completedDate&&guard++<5000)next=nextDate({...t,dueDate:next});
      if(!next){showToast("Could not calculate the next occurrence");return;}
      t.done=true;t.completedAt=Date.now();t.lastCompletedDate=completedDate;t.completionHistory=[...new Set([...(t.completionHistory||[]),completedDate])].sort().slice(-365);t.dueDate=next;t.completedOccurrences=(t.completedOccurrences||0)+1;
      persist();render();showToast("Done for today — next occurrence "+formatDate(t.dueDate)+".");
    } else {t.done=!t.done;t.completedAt=t.done?Date.now():null;persist();render();showToast(t.done?"Task completed":"Task reopened");}
  };
  const render = () => { refreshRecurringCompletions();renderStats();renderCalendar();renderTasks();renderRoutines();renderCategories(); };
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
    if(tasks.some(t=>t.id!==editingId&&normalizeTitle(t.title)===normalizeTitle(title))){showToast("A task with that name already exists");$("taskTitle").focus();return;}
    const dueDate=$("taskDate").value;
    if(!isValidISODate(dueDate)){showToast("Choose a valid due date");return;}
    const repeat=$("taskRepeat").value;
    const existing=editingId?tasks.find(x=>x.id===editingId):null;
    const keepAnchor=existing&&existing.dueDate===dueDate&&existing.repeat===repeat&&Number.isInteger(Number(existing.recurrenceDay));
    const data={title,notes:$("taskNotes").value.trim(),dueDate,priority:$("taskPriority").value,category:$("taskCategory").value,repeat,interval:Number($("repeatEvery").value)||2,unit:$("repeatUnit").value,recurrenceDay:["monthly","yearly","custom"].includes(repeat)?(keepAnchor?Number(existing.recurrenceDay):Number(dueDate.slice(-2))):null};
    if(editingId){if(!existing){showToast("That task is no longer available");return;}const scheduleChanged=existing.dueDate!==dueDate||existing.repeat!==repeat;Object.assign(existing,data);if(scheduleChanged){existing.done=false;existing.lastCompletedDate=null;existing.completedAt=null;}showToast("Task updated");}
    else{tasks.push({id:createId(),...data,done:false,createdAt:Date.now(),completedAt:null,completedOccurrences:0,lastCompletedDate:null});showToast("Task created");}
    persist();closeModal();render();
  });
  document.addEventListener("click",e=>{
    const complete=e.target.closest("[data-complete]");if(complete){completeTask(complete.dataset.complete);return;}
    const edit=e.target.closest("[data-edit]");if(edit){const t=tasks.find(x=>x.id===edit.dataset.edit);if(t)openModal(t);return;}
    const del=e.target.closest("[data-delete]");if(del){const t=tasks.find(x=>x.id===del.dataset.delete);if(t&&confirm('Delete "'+t.title+'" from your tasks?')){tasks=tasks.filter(x=>x.id!==t.id);persist();render();showToast("Task deleted");}return;}
    const calendarDay=e.target.closest("[data-calendar-date]");if(calendarDay){calendarSelectedDate=calendarDay.dataset.calendarDate;calendarMonth=new Date(calendarSelectedDate+"T12:00:00");calendarMonth.setDate(1);renderCalendar();renderTasks();return;}
    const nav=e.target.closest("[data-view]");if(nav){setView(nav.dataset.view);return;}
    const cat=e.target.closest("[data-category]");if(cat){window.selectedCategory=cat.dataset.category;setView("category");return;}
  });
  $("filterButton").addEventListener("click",()=>$("filterRow").classList.toggle("hidden"));
  $("priorityFilter").addEventListener("change",renderTasks);
  $("statusFilter").addEventListener("change",()=>{updateListHeading();renderTasks();});
  $("clearFilter").addEventListener("click",()=>{$("priorityFilter").value="all";$("statusFilter").value="all";updateListHeading();renderTasks();});
  $("sortButton").addEventListener("click",()=>{sortNewest=!sortNewest;$("sortButton").textContent=sortNewest?"Sort: Recently added⌄":"Sort: Due date⌄";renderTasks();});
  $("calendarPrev").addEventListener("click",()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1,12);calendarSelectedDate=toISO(calendarMonth);renderCalendar();renderTasks();});
  $("calendarNext").addEventListener("click",()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1,12);calendarSelectedDate=toISO(calendarMonth);calendarMonth.setDate(1);renderCalendar();renderTasks();});
  $("calendarToday").addEventListener("click",()=>{calendarSelectedDate=todayISO();calendarMonth=new Date(calendarSelectedDate+"T12:00:00");calendarMonth.setDate(1);renderCalendar();renderTasks();});
  $("addCategory")?.addEventListener("click",()=>{const name=prompt("Name your new list:");if(!name||!name.trim())return;const clean=name.trim().slice(0,24);if(categories.some(c=>c.toLowerCase()===clean.toLowerCase())){showToast("That list already exists");return;}if(categories.length>=30){showToast("You can create up to 30 lists");return;}categories.push(clean);persist();renderCategories();showToast("List created");});
  $("settingsButton")?.addEventListener("click",()=>$("settingsModal").classList.remove("hidden"));
  $("closeSettings").addEventListener("click",()=>$("settingsModal").classList.add("hidden"));$("doneSettings").addEventListener("click",()=>$("settingsModal").classList.add("hidden"));
  const applyTheme = dark => {
    document.body.classList.toggle("dark", dark);
    const button=$("themeToggle"),label=dark?"Switch to light mode":"Switch to dark mode";
    button.textContent=dark?"☀":"☾";
    button.title=label;
    button.setAttribute("aria-label",label);
    button.setAttribute("aria-pressed",String(dark));
  };
  applyTheme(localStorage.getItem("daymark.dark")==="1");
  $("themeToggle").addEventListener("click",()=>{
    const dark=!document.body.classList.contains("dark");
    localStorage.setItem("daymark.dark",dark?"1":"0");
    applyTheme(dark);
  });
  $("profileButton").addEventListener("click",()=>{
    const menu=$("profileMenu"),open=menu.classList.contains("hidden");menu.classList.toggle("hidden",!open);
    const account=window.daymarkCloud?.getUser?.();
    $("profileEmail").textContent=account?.email||"Local device account";
    $("profileState").textContent=account?"Cloud account connected":"Sign in to enable cloud sync";
    $("profileSignIn").classList.toggle("hidden",!!account);
    $("profileSignOut").classList.toggle("hidden",!account);
  });
  $("profileSignIn").addEventListener("click",()=>{$("profileMenu").classList.add("hidden");window.daymarkCloud?.open?.();});
  $("profileSettings").addEventListener("click",()=>{$("profileMenu").classList.add("hidden");$("settingsModal").classList.remove("hidden");});
  $("profileSignOut").addEventListener("click",()=>{$("profileMenu").classList.add("hidden");window.daymarkCloud?.logout?.();});
  document.addEventListener("click",e=>{if(!e.target.closest("#profileMenu,#profileButton,#sidebarProfile"))$("profileMenu").classList.add("hidden");});
  $("exportButton").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({version:1,tasks,categories},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="daymark-backup-"+todayISO()+".json";a.click();URL.revokeObjectURL(url);showToast("Backup downloaded");});
  $("importInput").addEventListener("change",async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      const data=JSON.parse(await file.text());
      if(!data||!Array.isArray(data.tasks)||data.tasks.length>5000)throw new Error("Invalid backup");
      if(data.tasks.some(t=>!t||typeof t!=="object"||Array.isArray(t)||typeof t.title!=="string"||!t.title.trim()||!isValidISODate(t.dueDate)))throw new Error("Invalid task");
      const imported=normalizeTasks(data.tasks);
      if(imported.length!==data.tasks.length)throw new Error("Invalid task data");
      if(new Set(imported.map(t=>normalizeTitle(t.title))).size!==imported.length)throw new Error("Duplicate task names");
      let importedCategories=normalizeCategories(data.categories,categories);
      for(const task of imported){
        if(!importedCategories.some(c=>c.toLowerCase()===task.category.toLowerCase())&&importedCategories.length<30)importedCategories.push(task.category);
      }
      if(!confirm("Import will replace the tasks currently saved in this browser. Continue?"))return;
      tasks=imported;categories=importedCategories;persist();render();showToast("Backup restored");
    }catch{showToast("That file doesn't look like a valid Daymark backup");}
    finally{e.target.value="";}
  });
  $("mobileMenu").addEventListener("click",()=>{
    const open=$("mainNav").classList.toggle("open");
    $("mobileMenu").setAttribute("aria-expanded",String(open));
    $("mobileMenu").setAttribute("aria-label",open?"Close navigation":"Open navigation");
  });
  document.addEventListener("click",e=>{
    if(e.target.closest("#mainNav [data-view]")){
      $("mainNav").classList.remove("open");
      $("mobileMenu").setAttribute("aria-expanded","false");
      $("mobileMenu").setAttribute("aria-label","Open navigation");
    }
    if(!e.target.closest("#profileMenu,#profileButton"))$("profileMenu").classList.add("hidden");
    if(!e.target.closest("#siteHeader")&&window.innerWidth<=800){
      $("mainNav").classList.remove("open");
      $("mobileMenu").setAttribute("aria-expanded","false");
      $("mobileMenu").setAttribute("aria-label","Open navigation");
    }
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal();$("settingsModal").classList.add("hidden");$("profileMenu").classList.add("hidden");$("mainNav").classList.remove("open");$("mobileMenu").setAttribute("aria-expanded","false");$("mobileMenu").setAttribute("aria-label","Open navigation");}});
  let renderedDay=todayISO();
  setInterval(()=>{const currentDay=todayISO();if(currentDay!==renderedDay){renderedDay=currentDay;calendarSelectedDate=currentDay;calendarMonth=new Date(currentDay+"T12:00:00");calendarMonth.setDate(1);render();setView(currentView);}},30000);
  render();setView("overview");
})();