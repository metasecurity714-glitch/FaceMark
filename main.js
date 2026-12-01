import './style.css';

const CAM = 'http://192.168.4.1';
const STREAM = 'http://192.168.4.1:81/stream';
const DB_NAME = 'FaceMarkDB';
const STORE = 'students';

let db;
let cameraOnline = false;
let currentPage = 'dashboard';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: 'registrationNumber' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getStudents() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function saveStudent(student) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(student);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
}

async function checkCamera() {
  const badge = document.querySelector('#cameraState');
  try {
    const response = await fetch(`${CAM}/status`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Camera not reachable');
    const data = await response.json();
    cameraOnline = data.camera === 'ready';
    if (badge) {
      badge.textContent = cameraOnline ? 'CAMERA CONNECTED' : 'CAMERA NOT READY';
      badge.className = `pill ${cameraOnline ? 'online' : 'offline'}`;
    }
    const detail = document.querySelector('#cameraDetail');
    if (detail) detail.textContent = `Camera: ${data.camera || 'unknown'} · OLED: ${data.oled || 'unknown'}`;
  } catch {
    cameraOnline = false;
    if (badge) {
      badge.textContent = 'CAMERA OFFLINE';
      badge.className = 'pill offline';
    }
    const detail = document.querySelector('#cameraDetail');
    if (detail) detail.textContent = 'Connect your phone to the FaceMark-CAM Wi-Fi network, then retry.';
  }
  return cameraOnline;
}

async function sendOLED(status, name = '', roll = '') {
  const response = await fetch(`${CAM}/display`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, name, roll })
  });
  if (!response.ok) throw new Error('OLED update failed');
}

function shell(content) {
  document.querySelector('#app').innerHTML = `
    <header class="topbar">
      <div class="brand"><span class="brand-mark">F</span><div><b>FaceMark</b><small>SMART ATTENDANCE</small></div></div>
      <span id="cameraState" class="pill offline">CHECKING CAMERA</span>
    </header>
    <div class="layout">
      <aside class="sidebar">
        <button data-page="dashboard" class="${currentPage==='dashboard'?'active':''}">▦ <span>Dashboard</span></button>
        <button data-page="register" class="${currentPage==='register'?'active':''}">＋ <span>Register student</span></button>
        <button data-page="attendance" class="${currentPage==='attendance'?'active':''}">◎ <span>Attendance</span></button>
        <button data-page="students" class="${currentPage==='students'?'active':''}">♙ <span>Students</span></button>
        <button data-page="export" class="${currentPage==='export'?'active':''}">⇩ <span>Export data</span></button>
      </aside>
      <main class="main">${content}</main>
    </div>`;
  document.querySelectorAll('[data-page]').forEach(btn => btn.addEventListener('click', () => {
    currentPage = btn.dataset.page;
    render();
  }));
  checkCamera();
}

async function renderDashboard() {
  const students = await getStudents();
  shell(`
    <div class="page-heading"><div><p class="eyebrow">OVERVIEW</p><h1>Dashboard</h1><p class="muted">Your classroom attendance workspace.</p></div><button class="primary" id="refresh">↻ Refresh camera</button></div>
    <div class="stats">
      <div class="stat"><span>Registered students</span><strong>${students.length}</strong><small>Saved on this phone</small></div>
      <div class="stat"><span>Attendance records</span><strong>0</strong><small>Recognition module not connected</small></div>
      <div class="stat"><span>Camera status</span><strong id="cameraStat">Checking</strong><small id="cameraDetail">Checking connection…</small></div>
    </div>
    <section class="panel"><div class="panel-head"><div><h2>Camera preview</h2><p class="muted">ESP32-CAM live stream</p></div><span class="dot"></span></div>
      <div class="stream-wrap"><img id="liveStream" alt="ESP32-CAM live stream" src="${STREAM}" /><div id="streamFallback" class="stream-fallback">Connect to FaceMark-CAM Wi-Fi to view the stream.</div></div>
      <p class="hint">Phone Wi-Fi: <b>FaceMark-CAM</b> · Camera address: <b>192.168.4.1</b></p>
    </section>
    <section class="notice"><b>Build status</b><p>Camera communication and OLED messaging are included. Face matching and automatic attendance are not enabled yet, so this build will not create attendance records from unverified faces.</p></section>
  `);
  const img = document.querySelector('#liveStream');
  img.onload = () => document.querySelector('#streamFallback').style.display = 'none';
  img.onerror = () => document.querySelector('#streamFallback').style.display = 'grid';
  document.querySelector('#refresh').onclick = async () => {
    await checkCamera();
    document.querySelector('#cameraStat').textContent = cameraOnline ? 'Online' : 'Offline';
  };
  await checkCamera();
  document.querySelector('#cameraStat').textContent = cameraOnline ? 'Online' : 'Offline';
}

function renderRegister() {
  shell(`
    <div class="page-heading"><div><p class="eyebrow">STUDENT DATABASE</p><h1>Register student</h1><p class="muted">Add student details. Face enrollment will be connected in the recognition stage.</p></div></div>
    <section class="panel form-panel">
      <form id="studentForm">
        <label>Registration number<input name="registrationNumber" required maxlength="40" placeholder="e.g. T202600001" /></label>
        <label>Roll number<input name="rollNumber" required maxlength="30" placeholder="e.g. 859" /></label>
        <label>Student name<input name="name" required maxlength="80" placeholder="Full name" /></label>
        <label>Branch<input name="branch" required maxlength="60" placeholder="e.g. CSE" /></label>
        <button class="primary" type="submit">Save student details</button>
        <p id="formMessage" class="form-message" aria-live="polite"></p>
      </form>
    </section>
  `);
  document.querySelector('#studentForm').onsubmit = async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const student = Object.fromEntries(form.entries());
    student.registrationNumber = student.registrationNumber.trim();
    student.rollNumber = student.rollNumber.trim();
    student.name = student.name.trim();
    student.branch = student.branch.trim();
    const students = await getStudents();
    if (students.some(s => s.registrationNumber.toLowerCase() === student.registrationNumber.toLowerCase() ||
                           s.rollNumber.toLowerCase() === student.rollNumber.toLowerCase())) {
      document.querySelector('#formMessage').textContent = 'Registration number or roll number already exists.';
      return;
    }
    student.createdAt = new Date().toISOString();
    await saveStudent(student);
    document.querySelector('#formMessage').textContent = 'Student details saved on this phone.';
    event.currentTarget.reset();
  };
}

function renderAttendance() {
  shell(`
    <div class="page-heading"><div><p class="eyebrow">CLASS SESSION</p><h1>Attendance</h1><p class="muted">Connect the camera and prepare a class session.</p></div></div>
    <section class="panel form-panel">
      <label>Class / session name<input id="sessionName" placeholder="e.g. BTech CSE - Applied Chemistry" /></label>
      <button class="primary" id="startSession">Start camera check</button>
      <div id="attendanceMessage" class="notice compact">No attendance will be marked until face recognition is integrated and verified.</div>
      <div class="camera-actions"><button class="secondary" id="testOLED">Test OLED message</button><button class="secondary" id="notRegistered">Show NOT REGISTERED</button></div>
    </section>
  `);
  document.querySelector('#startSession').onclick = async () => {
    const name = document.querySelector('#sessionName').value.trim();
    const message = document.querySelector('#attendanceMessage');
    if (!name) { message.textContent = 'Enter a class or session name first.'; return; }
    const ok = await checkCamera();
    message.textContent = ok ? `Camera is connected. Session "${name}" is ready for the recognition module.` : 'Camera is offline. Connect to FaceMark-CAM Wi-Fi and retry.';
  };
  document.querySelector('#testOLED').onclick = async () => {
    try { await sendOLED('READY', 'FaceMark', ''); document.querySelector('#attendanceMessage').textContent = 'OLED test message sent.'; }
    catch { document.querySelector('#attendanceMessage').textContent = 'Could not reach the ESP32-CAM OLED endpoint.'; }
  };
  document.querySelector('#notRegistered').onclick = async () => {
    try { await sendOLED('NOT_REGISTERED', '', ''); document.querySelector('#attendanceMessage').textContent = 'NOT REGISTERED message sent to OLED.'; }
    catch { document.querySelector('#attendanceMessage').textContent = 'Could not reach the ESP32-CAM OLED endpoint.'; }
  };
}

async function renderStudents() {
  const students = await getStudents();
  const rows = students.map(s => `<tr><td>${escapeHTML(s.registrationNumber)}</td><td>${escapeHTML(s.rollNumber)}</td><td>${escapeHTML(s.name)}</td><td>${escapeHTML(s.branch)}</td></tr>`).join('');
  shell(`
    <div class="page-heading"><div><p class="eyebrow">DATABASE</p><h1>Students</h1><p class="muted">${students.length} student record(s) stored locally.</p></div></div>
    <section class="panel table-wrap"><table><thead><tr><th>Registration no.</th><th>Roll no.</th><th>Name</th><th>Branch</th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="empty">No students registered yet.</td></tr>'}</tbody></table></section>
  `);
}

async function renderExport() {
  const students = await getStudents();
  shell(`
    <div class="page-heading"><div><p class="eyebrow">DATA</p><h1>Export</h1><p class="muted">Download student details stored on this device.</p></div></div>
    <section class="panel form-panel"><h2>Student list</h2><p class="muted">${students.length} records available.</p><button class="primary" id="exportStudents" ${students.length ? '' : 'disabled'}>Download students CSV</button><p class="hint">Attendance CSV/Excel export will be enabled after verified attendance recording is implemented.</p></section>
  `);
  document.querySelector('#exportStudents').onclick = () => {
    const columns = ['registrationNumber','rollNumber','name','branch'];
    const csv = [columns.join(','), ...students.map(s => columns.map(k => `"${String(s[k] ?? '').replaceAll('"','""')}"`).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'facemark_students.csv'; a.click();
    URL.revokeObjectURL(url);
  };
}

async function render() {
  if (!db) db = await openDB();
  if (currentPage === 'register') return renderRegister();
  if (currentPage === 'attendance') return renderAttendance();
  if (currentPage === 'students') return renderStudents();
  if (currentPage === 'export') return renderExport();
  return renderDashboard();
}

render().catch(error => {
  document.querySelector('#app').innerHTML = `<main class="error"><h1>FaceMark couldn't start</h1><p>${escapeHTML(error.message)}</p><p>Try reopening the app.</p></main>`;
});
