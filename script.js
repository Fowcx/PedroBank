/* PedroDólar app - completo
   - Dos versiones: physics / math (separadas en localStorage)
   - Admin: profesor / pedroAdmin2025 (saldo infinito)
   - Estudiantes: demo seeded
   - Funcionalidades: lista, selección múltiple, add/sub PD, reset, préstamos, tienda, historial, export/import
*/

/* ===== CONFIG ===== */
const ADMIN_CREDENTIALS = { username: 'profesor', password: 'pedroAdmin2025', name: 'Profesor PD' };
const MAX_LOAN = 600;

const SAMPLE_STUDENTS = [
  { id:'s9_1', name:'Andrea López', grade:9 },
  { id:'s9_2', name:'Mateo Ruiz', grade:9 },
  { id:'s9_3', name:'Catalina Vargas', grade:9 },
  { id:'s10_1', name:'Diego Gómez', grade:10 },
  { id:'s10_2', name:'Laura Torres', grade:10 },
  { id:'s10_3', name:'Samuel Peña', grade:10 },
  { id:'s11_1', name:'Camila Pérez', grade:11 },
  { id:'s11_2', name:'Santiago Ríos', grade:11 },
  { id:'s11_3', name:'Valentina Cruz', grade:11 }
];

const STORE_ITEMS = [
  { id:'it1', title:'Taller extra', price:30, desc:'Acceso a taller de refuerzo', img:null },
  { id:'it2', title:'Firma de tarea', price:5, desc:'Firma de entrega', img:null },
  { id:'it3', title:'Corrección personalizada', price:60, desc:'Corrección y feedback', img:null }
];

/* ===== HELPERS ===== */
function uid(prefix='u'){ return prefix + Math.random().toString(36).slice(2,9); }
function storageKey(version){ return `pedrodolar_data_${version}`; }

/* seed per version */
function seedIfNeeded(version){
  const key = storageKey(version);
  if(!localStorage.getItem(key)){
    const students = SAMPLE_STUDENTS.map(s => ({
      id: s.id,
      name: s.name,
      grade: s.grade,
      balance: 0,
      spent: 0,
      received: 0,
      loan: 0,
      history: []
    }));
    const admin = { id:'admin', name: ADMIN_CREDENTIALS.name, username: ADMIN_CREDENTIALS.username, balance: Infinity, isAdmin:true, history: [] };
    const data = { students, admin, transactions: [] };
    localStorage.setItem(key, JSON.stringify(data));
  }
}
function loadData(version){ seedIfNeeded(version); return JSON.parse(localStorage.getItem(storageKey(version))); }
function saveData(version, data){ localStorage.setItem(storageKey(version), JSON.stringify(data)); }

/* ===== STATE & DOM ===== */
let APP_VERSION = 'physics'; // 'physics' or 'math'
let CURRENT_USER = null;

const loginScreen = document.getElementById('login-screen');
const mainScreen = document.getElementById('main-screen');
const btnLogin = document.getElementById('btn-login');
const btnDemo = document.getElementById('btn-demo');
const btnLogout = document.getElementById('btn-logout');
const usernameInput = document.getElementById('login-username');
const passwordInput = document.getElementById('login-password');

const navBtns = document.querySelectorAll('.nav-btn');
const panels = document.querySelectorAll('.panel');
const appVersionSelect = document.getElementById('app-version');

const studentsTbody = document.querySelector('#students-table tbody');
const selectAll = document.getElementById('select-all');
const filterGrade = document.getElementById('filter-grade');
const searchStudent = document.getElementById('search-student');

const accountsList = document.getElementById('accounts-list');

const loanAmount = document.getElementById('loan-amount');
const loanMonths = document.getElementById('loan-months');
const btnSimulateLoan = document.getElementById('btn-simulate-loan');
const btnRequestLoan = document.getElementById('btn-request-loan');
const loanResult = document.getElementById('loan-result');

const storeGrid = document.getElementById('store-grid');

const historyList = document.getElementById('history-list');

const panelTitle = document.getElementById('panel-title');
const miniName = document.getElementById('mini-name');
const miniBalance = document.getElementById('mini-balance');

const btnExport = document.getElementById('btn-export');
const btnImportToggle = document.getElementById('btn-import-toggle');
const importTextarea = document.getElementById('import-json');
const btnDoImport = document.getElementById('btn-do-import');
const btnClearLocal = document.getElementById('btn-clear-local');
const btnExportAll = document.getElementById('btn-export-all');

const btnBulkAdd = document.getElementById('btn-bulk-add');
const btnBulkSub = document.getElementById('btn-bulk-sub');
const btnReset = document.getElementById('btn-reset');

/* ===== INIT ===== */
function init(){
  seedIfNeeded('physics'); seedIfNeeded('math');
  attachEvents();
  renderStore();
  updateStats();
}
function attachEvents(){
  btnLogin.addEventListener('click', handleLogin);
  btnDemo.addEventListener('click', ()=>{ usernameInput.value='s_demo'; passwordInput.value='demo'; handleLogin(); });
  btnLogout.addEventListener('click', ()=>{ CURRENT_USER=null; showScreen('login'); });

  navBtns.forEach(b=>b.addEventListener('click', ()=>switchPanel(b.dataset.panel)));
  appVersionSelect.addEventListener('change', (e)=>{ APP_VERSION = e.target.value; refreshAll(); });

  filterGrade.addEventListener('change', renderStudentsTable);
  searchStudent.addEventListener('input', renderStudentsTable);
  selectAll.addEventListener('change', ()=>{ document.querySelectorAll('.student-check').forEach(c=>c.checked = selectAll.checked); });

  btnBulkAdd.addEventListener('click', ()=>bulkChange(true));
  btnBulkSub.addEventListener('click', ()=>bulkChange(false));
  btnReset.addEventListener('click', handleReset);

  btnSimulateLoan.addEventListener('click', simulateLoan);
  btnRequestLoan.addEventListener('click', requestLoan);

  btnExport.addEventListener('click', handleExport);
  btnImportToggle.addEventListener('click', ()=>{ importTextarea.classList.toggle('hidden'); });
  btnDoImport.addEventListener('click', handleImport);
  btnClearLocal.addEventListener('click', ()=>{ if(confirm('Eliminar datos local para esta versión?')) { localStorage.removeItem(storageKey(APP_VERSION)); seedIfNeeded(APP_VERSION); refreshAll(); alert('Datos reiniciados.'); }});
  btnExportAll.addEventListener('click', exportAllVersions);
}

/* ===== UI / NAV ===== */
function showScreen(name){
  if(name === 'main'){
    loginScreen.classList.add('hidden');
    mainScreen.classList.remove('hidden');
    updateMiniUser();
    refreshAll();
  } else {
    loginScreen.classList.remove('hidden');
    mainScreen.classList.add('hidden');
    usernameInput.value=''; passwordInput.value='';
  }
}
function switchPanel(panel){
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  document.querySelector(`.nav-btn[data-panel='${panel}']`).classList.add('active');
  panels.forEach(p=>p.classList.remove('active-panel'));
  document.getElementById(panel).classList.add('active-panel');
  panelTitle.textContent = document.querySelector(`.nav-btn[data-panel='${panel}']`).textContent;
  if(panel === 'students') renderStudentsTable();
  if(panel === 'accounts') renderAccounts();
  if(panel === 'history') renderHistory();
}

/* ===== AUTH ===== */
function handleLogin(){
  const u = usernameInput.value.trim();
  const p = passwordInput.value.trim();
  const data = loadData(APP_VERSION);

  if(u === ADMIN_CREDENTIALS.username && p === ADMIN_CREDENTIALS.password){
    CURRENT_USER = data.admin;
    showScreen('main');
    alert('Has ingresado como Profesor (admin).');
    return;
  }

  // buscar estudiante
  const student = data.students.find(s=>s.name.toLowerCase()===u.toLowerCase());
  if(student && p === '1234'){
    CURRENT_USER = student;
    showScreen('main');
    return;
  }

  if(u.startsWith('s_')){
    CURRENT_USER = data.students[0];
    showScreen('main');
    return;
  }

  if(u && !p){
    const newId = uid('s');
    const newStudent = { id:newId, name:u, grade:9, balance:0, spent:0, received:0, loan:0, history:[] };
    data.students.push(newStudent); saveData(APP_VERSION,data);
    CURRENT_USER = newStudent; showScreen('main'); return;
  }

  alert('Credenciales inválidas. Usa profesor/pedroAdmin2025 o contraseña demo 1234 para estudiantes.');
}
function updateMiniUser(){
  miniName.textContent = CURRENT_USER ? CURRENT_USER.name : '';
  miniBalance.textContent = (CURRENT_USER && CURRENT_USER.isAdmin) ? '∞ PD' : `${CURRENT_USER ? CURRENT_USER.balance : 0} PD`;
}

/* ===== STUDENTS TABLE ===== */
function renderStudentsTable(){
  const data = loadData(APP_VERSION);
  const q = searchStudent.value.trim().toLowerCase();
  const gradeFilter = filterGrade.value;
  studentsTbody.innerHTML = '';
  data.students.filter(s => (gradeFilter==='all' || String(s.grade)===gradeFilter) && (!q || s.name.toLowerCase().includes(q))).forEach((s, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input class="student-check" data-id="${s.id}" type="checkbox"></td>
      <td>${s.name}</td>
      <td>${s.grade}</td>
      <td>${s.balance}</td>
      <td>${s.spent||0}</td>
      <td>${s.received||0}</td>
      <td>${s.loan||0}</td>
      <td>
        <button class="btn small" data-action="view" data-id="${s.id}">Ver</button>
        ${ (CURRENT_USER && CURRENT_USER.isAdmin) ? `<button class="btn small ghost" data-action="add" data-id="${s.id}">Añadir</button>` : '' }
      </td>
    `;
    studentsTbody.appendChild(tr);
  });

  document.querySelectorAll('[data-action="view"]').forEach(b=>b.addEventListener('click', e=>viewStudent(e.target.dataset.id)));
  document.querySelectorAll('[data-action="add"]').forEach(b=>b.addEventListener('click', e=>singleAdd(e.target.dataset.id)));
}
function viewStudent(id){
  const data = loadData(APP_VERSION);
  const s = data.students.find(x=>x.id===id);
  if(!s) return alert('Estudiante no encontrado.');
  let summary = `${s.name} - Grado ${s.grade}\nSaldo: ${s.balance} PD\nGastado: ${s.spent||0} PD\nRecibido: ${s.received||0} PD\nPréstamo: ${s.loan||0} PD\nMovimientos: ${s.history.length}\n\n¿Ver historial detallado?`;
  if(confirm(summary)) showHistoryFor(s);
}
function singleAdd(id){
  const data = loadData(APP_VERSION);
  if(!(CURRENT_USER && CURRENT_USER.isAdmin)) return alert('Solo el profesor puede añadir PD.');
  const st = data.students.find(x=>x.id===id);
  const amt = Number(prompt(`¿Cuántos PedroDólares añadir a ${st.name}?`, '50')) || 0;
  if(amt<=0) return;
  st.balance += amt; st.received = (st.received||0)+amt;
  const tx = { id: uid('t'), from:'profesor', to:st.id, amount:amt, date:new Date().toISOString(), note:'Añadido por profesor' };
  data.transactions.push(tx); st.history.push(tx); data.admin.history.push(tx);
  saveData(APP_VERSION,data); renderStudentsTable(); updateStats(); alert('PD añadidos.');
}

/* Bulk add/subtract selected */
function bulkChange(isAdd){
  const data = loadData(APP_VERSION);
  if(!(CURRENT_USER && CURRENT_USER.isAdmin)) return alert('Solo el profesor puede realizar esto.');
  const checks = Array.from(document.querySelectorAll('.student-check')).filter(c => c.checked);
  if(checks.length===0) return alert('Selecciona al menos un estudiante.');
  const val = Number(prompt(`${isAdd ? '¿Cuántos PD añadir a cada seleccionado?' : '¿Cuántos PD restar a cada seleccionado?'}`, isAdd ? '20' : '10')) || 0;
  if(val<=0) return;
  checks.forEach(c=>{
    const st = data.students.find(s=>s.id===c.dataset.id);
    if(isAdd){
      st.balance += val; st.received = (st.received||0)+val;
      const tx = { id: uid('t'), from:'profesor', to:st.id, amount: val, date:new Date().toISOString(), note:'Añadido (masivo) por profesor' };
      data.transactions.push(tx); st.history.push(tx); data.admin.history.push(tx);
    } else {
      // prevent negative balances? we allow negative (deuda) or clamp to 0 depending on requirement. We'll allow negative to simulate fines.
      st.balance -= val; st.spent = (st.spent||0)+val;
      const tx = { id: uid('t'), from:st.id, to:'profesor', amount: val, date:new Date().toISOString(), note:'Restado (masivo) por profesor' };
      data.transactions.push(tx); st.history.push(tx); data.admin.history.push(tx);
    }
  });
  saveData(APP_VERSION,data); renderStudentsTable(); updateStats(); alert(`Operación masiva completada (${checks.length} estudiantes).`);
}

/* Reset system */
function handleReset(){
  const data = loadData(APP_VERSION);
  if(!(CURRENT_USER && CURRENT_USER.isAdmin)) return alert('Solo el profesor puede reiniciar.');
  if(!confirm('¿Seguro? Esto pondrá a 0 a todos los estudiantes (el profesor conserva saldo infinito).')) return;
  data.students.forEach(s=>{ s.balance=0; s.spent=0; s.received=0; s.loan=0; s.history=[]; });
  data.transactions = []; saveData(APP_VERSION,data);
  renderStudentsTable(); renderAccounts(); renderHistory(); updateStats();
  alert('Sistema reiniciado.');
}

/* ===== ACCOUNTS ===== */
function renderAccounts(){
  const data = loadData(APP_VERSION);
  accountsList.innerHTML = '';
  const profCard = document.createElement('div'); profCard.className='card'; profCard.style.marginBottom='8px';
  profCard.innerHTML = `<h4>Profesor</h4><p>Saldo: ∞ PD</p><p class="muted">Cuenta del profesor con privilegios especiales.</p>`;
  accountsList.appendChild(profCard);
  data.students.forEach(s=>{
    const c = document.createElement('div'); c.className='card'; c.style.marginTop='8px';
    c.innerHTML = `<strong>${s.name}</strong> — ${s.grade} — ${s.balance} PD`;
    accountsList.appendChild(c);
  });
}

/* ===== STORE ===== */
function renderStore(){
  storeGrid.innerHTML = '';
  STORE_ITEMS.forEach(it=>{
    const d = document.createElement('div'); d.className='store-item card';
    d.innerHTML = `
      <div style="display:flex;gap:10px;align-items:center;">
        <div style="width:56px;height:56px;border-radius:10px;background:var(--accent-2);display:flex;align-items:center;justify-content:center;font-weight:700;">IMG</div>
        <div style="flex:1;">
          <strong>${it.title}</strong>
          <div class="muted" style="font-size:13px">${it.desc}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
        <div><strong>${it.price} PD</strong></div>
        <div><button class="btn small" data-buy="${it.id}">Comprar</button></div>
      </div>`;
    storeGrid.appendChild(d);
  });
  document.querySelectorAll('[data-buy]').forEach(b=>b.addEventListener('click', e=>buyItem(e.target.dataset.buy)));
}
function buyItem(itemId){
  const data = loadData(APP_VERSION);
  if(!CURRENT_USER) return alert('Inicia sesión.');
  if(CURRENT_USER.isAdmin) return alert('El profesor no compra (los estudiantes le pagan).');
  const item = STORE_ITEMS.find(i=>i.id===itemId);
  const st = data.students.find(s=>s.id===CURRENT_USER.id);
  if(!st) return alert('Error cuenta estudiante.');
  if(st.balance < item.price) return alert('Saldo insuficiente.');
  st.balance -= item.price; st.spent = (st.spent||0)+item.price;
  const tx = { id: uid('t'), from: st.id, to: 'profesor', amount: item.price, date: new Date().toISOString(), note: `Compra: ${item.title}` };
  data.transactions.push(tx); st.history.push(tx); data.admin.history.push(tx);
  saveData(APP_VERSION,data); updateMiniUser(); renderStudentsTable(); renderAccounts(); alert('Compra realizada.');
}

/* ===== LOANS ===== */
function simulateLoan(){
  const amt = Number(loanAmount.value);
  const months = Number(loanMonths.value);
  if(!amt || amt<=0) return alert('Monto inválido.');
  if(amt>MAX_LOAN) return alert(`Máximo ${MAX_LOAN} PD.`);
  if(!months || months<1) return alert('Plazo inválido.');
  const rate = 0.05;
  const total = Math.round(amt * (1 + rate * months));
  const perMonth = Math.round(total / months);
  const now = new Date();
  const finish = new Date(now.getFullYear(), now.getMonth()+months, now.getDate());
  loanResult.innerHTML = `Simulación: ${amt} PD — Plazo ${months} meses — Total: ${total} PD — Cuota aprox: ${perMonth} PD — Fecha estimada: ${finish.toLocaleDateString()}`;
}
function requestLoan(){
  if(!CURRENT_USER) return alert('Inicia sesión.');
  if(CURRENT_USER.isAdmin) return alert('Profesor no solicita préstamos.');
  const amt = Number(loanAmount.value);
  const months = Number(loanMonths.value);
  if(!amt || amt<=0) return alert('Monto inválido.');
  if(amt>MAX_LOAN) return alert(`Máximo ${MAX_LOAN} PD.`);
  if(!months || months<1) return alert('Plazo inválido.');
  simulateLoan();
  if(!confirm('¿Aceptar préstamo según simulación?')) return;
  const data = loadData(APP_VERSION);
  const st = data.students.find(s=>s.id===CURRENT_USER.id);
  st.balance += amt; st.loan = (st.loan||0)+amt; st.received = (st.received||0)+amt;
  const tx = { id: uid('t'), from:'banco', to: st.id, amount: amt, date: new Date().toISOString(), note: `Préstamo ${months}m` };
  data.transactions.push(tx); st.history.push(tx); data.admin.history.push(tx);
  saveData(APP_VERSION,data); updateMiniUser(); renderStudentsTable(); renderAccounts(); alert('Préstamo concedido.');
}

/* ===== HISTORY ===== */
function renderHistory(){
  const data = loadData(APP_VERSION);
  historyList.innerHTML = '';
  if(CURRENT_USER && CURRENT_USER.isAdmin){
    const grouped = {};
    data.students.forEach(s=>{ grouped[s.grade]=grouped[s.grade]||[]; grouped[s.grade].push(s); });
    Object.keys(grouped).sort().forEach(g=>{
      const header = document.createElement('h4'); header.textContent = `Grado ${g}`; historyList.appendChild(header);
      grouped[g].forEach(s=>{
        const d = document.createElement('div'); d.className='card'; d.style.marginBottom='8px';
        d.innerHTML = `<strong>${s.name}</strong> — Balance: ${s.balance} PD — Movimientos: ${s.history.length}`;
        const btn = document.createElement('button'); btn.className='btn small'; btn.textContent='Ver historial'; btn.addEventListener('click', ()=>showHistoryFor(s));
        d.appendChild(btn); historyList.appendChild(d);
      });
    });
  } else if(CURRENT_USER){
    showHistoryFor(CURRENT_USER);
  } else {
    historyList.textContent = 'Inicia sesión para ver historial.';
  }
}
function showHistoryFor(student){
  const data = loadData(APP_VERSION);
  const s = typeof student === 'string' ? data.students.find(x=>x.id===student) : (student.id?student:student);
  if(!s) return;
  if(s.history.length===0) return alert(`Historial de ${s.name}:\n\nSin movimientos`);
  const lines = s.history.map(h=>`[${new Date(h.date).toLocaleString()}] ${h.from} → ${h.to} : ${h.amount} PD — ${h.note}`).join('\n');
  alert(`Historial de ${s.name}:\n\n${lines}`);
}

/* ===== EXPORT / IMPORT ===== */
function handleExport(){
  const data = loadData(APP_VERSION);
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `pedrodolar_${APP_VERSION}.json`; a.click(); URL.revokeObjectURL(url);
}
function handleImport(){
  const raw = importTextarea.value.trim();
  if(!raw) return alert('Pega JSON primero.');
  try{
    const parsed = JSON.parse(raw);
    if(!parsed.students || !parsed.admin) return alert('JSON estructura inválida.');
    saveData(APP_VERSION, parsed);
    importTextarea.value=''; importTextarea.classList.add('hidden');
    refreshAll(); alert('Importado correctamente.');
  } catch(e){ alert('JSON inválido: ' + e.message); }
}
function exportAllVersions(){
  const p = loadData('physics'); const m = loadData('math');
  const all = { physics: p, math: m };
  const blob = new Blob([JSON.stringify(all,null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `pedrodolar_all_versions.json`; a.click(); URL.revokeObjectURL(url);
}

/* ===== STATS / UTIL ===== */
function updateStats(){
  const data = loadData(APP_VERSION);
  document.getElementById('stat-students').textContent = data.students.length;
  const totalMoney = data.students.reduce((s,x)=>s + (x.balance||0),0);
  document.getElementById('stat-money').textContent = `${totalMoney} PD`;
  document.getElementById('stat-trans').textContent = data.transactions.length;
  updateMiniUser();
}
function refreshAll(){
  renderStudentsTable(); renderAccounts(); renderHistory(); renderStore(); updateStats();
}

/* ===== START ===== */
init();

/* ===== Attach missing DOMs fallback (if DOM not present yet) ===== */
window.addEventListener('load', ()=>{ /* ensure UI ready */ });
