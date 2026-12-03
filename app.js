(() => {
  'use strict';

  const STORAGE_KEY = 'future-innovators-lms-students-v1';
  const SEQUENCE_KEY = 'future-innovators-lms-student-sequence-v1';
  const AUTH_SESSION_KEY = 'future-innovators-lms-admin-session-v1';
  const ADMIN_LOGIN_ID = 'AIROBO';
  const ADMIN_PASSWORD = '12345';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const GST_RATE = 18;
  const monthFormatter = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
  const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  let students = loadStudents();
  let activeFilter = 'all';
  let activeView = 'students';
  let sortByName = true;
  let toastTimer;
  let appInitialized = false;

  const icons = {
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z"/></svg>',
    receipt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-3-1.7-3 1.7-3-1.7-3 1.7v-17Z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    pay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16v12H4zM4 10h16M8 15h3"/><path d="M7 3.5h10"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9 7V4.5h6V7M7 7l.8 13h8.4L17 7M10 10.5v6M14 10.5v6"/></svg>'
  };

  const campusSlides = [
    { src: './assets/classroom-1.jpeg', title: 'Building ideas together', description: 'Hands-on robotics projects turn curiosity into confidence.', alt: 'Students collaborating on a robotics project in class.' },
    { src: './assets/classroom-2.jpeg', title: 'Learning through teamwork', description: 'Creative problem-solving starts when young minds build together.', alt: 'Students gathered around a hands-on classroom project.' },
    { src: './assets/IMG_5415.HEIC', title: 'Ideas taking shape', description: 'Young creators explore new ideas by building together.', alt: 'Students taking part in a hands-on classroom activity.' },
    { src: './assets/IMG_5946.HEIC', title: 'Learning in action', description: 'Curiosity grows through experiments, teamwork, and practice.', alt: 'Learners working together during a classroom activity.' },
    { src: './assets/IMG_5063.HEIC', title: 'Creating together', description: 'Every project is a chance to discover what is possible.', alt: 'Students collaborating on a learning project.' }
  ];
  let campusSlideIndex = 0;
  let campusSlideTimer = null;

  function localDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function currentMonth() {
    return localDate().slice(0, 7);
  }

  function loadStudents() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === 'object' && item.id) : [];
    } catch (error) {
      return [];
    }
  }

  function saveStudents() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
      updateDashboard();
    } catch (error) {
      showToast('Could not save in this browser. Check available storage.', true);
    }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  }

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
  }

  function studentSequence() {
    const saved = Number(localStorage.getItem(SEQUENCE_KEY)) || 1;
    const largest = students.reduce((max, student) => {
      const match = String(student.code || '').match(/-(\d+)$/);
      return match ? Math.max(max, Number(match[1]) + 1) : max;
    }, 1);
    return Math.max(saved, largest);
  }

  function createStudentCode() {
    const sequence = studentSequence();
    localStorage.setItem(SEQUENCE_KEY, String(sequence + 1));
    return `FI-${new Date().getFullYear()}-${String(sequence).padStart(4, '0')}`;
  }

  function createId() {
    return window.crypto?.randomUUID ? window.crypto.randomUUID() : `fi-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function isCleared(student) {
    return (Number(student.feePaid) || 0) >= totalDueOf(student);
  }

  function gstOf(student) {
    const fee = Math.max(0, Number(student.feeDue) || 0);
    return Math.round(fee * GST_RATE / 100);
  }

  function totalDueOf(student) {
    return Math.max(0, Number(student.feeDue) || 0) + gstOf(student);
  }

  function balanceOf(student) {
    return Math.max(0, totalDueOf(student) - (Number(student.feePaid) || 0));
  }

  function formatMoney(amount) {
    return currency.format(Number(amount) || 0);
  }

  function formatMonth(month) {
    if (!month) return 'Not set';
    const parsed = new Date(`${month}-01T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? month : monthFormatter.format(parsed);
  }

  function formatDate(date) {
    if (!date) return '—';
    const parsed = new Date(`${date}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? date : dateFormatter.format(parsed);
  }

  function showToast(message, isError = false) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.toggle('error', isError);
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }

  function showCampusSlide(index) {
    campusSlideIndex = (index + campusSlides.length) % campusSlides.length;
    const slide = campusSlides[campusSlideIndex];
    const host = $('#showcase-photo');
    const image = document.createElement('img');
    image.className = 'showcase-photo-image';
    image.alt = slide.alt;
    image.onerror = () => {
      if (slide.fallback && !image.dataset.fallbackApplied) {
        image.dataset.fallbackApplied = 'true';
        image.src = slide.fallback;
      } else {
        image.remove();
      }
    };
    image.src = slide.src;
    host.replaceChildren(image);
    $('#showcase-title').textContent = slide.title;
    $('#showcase-description').textContent = slide.description;
    $('#showcase-count').textContent = `${String(campusSlideIndex + 1).padStart(2, '0')} / ${String(campusSlides.length).padStart(2, '0')}`;
    $$('.showcase-dot').forEach((dot, dotIndex) => {
      const active = dotIndex === campusSlideIndex;
      dot.classList.toggle('active', active);
      dot.setAttribute('aria-pressed', String(active));
    });
  }

  function stopCampusSlider() {
    if (campusSlideTimer) clearInterval(campusSlideTimer);
    campusSlideTimer = null;
  }

  function startCampusSlider() {
    stopCampusSlider();
    if (document.hidden || $('#login-screen').hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    campusSlideTimer = setInterval(() => showCampusSlide(campusSlideIndex + 1), 3000);
  }

  function initCampusSlider() {
    const dots = $('#showcase-dots');
    dots.replaceChildren(...campusSlides.map((slide, index) => {
      const button = document.createElement('button');
      button.className = `showcase-dot${index === 0 ? ' active' : ''}`;
      button.type = 'button';
      button.setAttribute('aria-label', `Show photo ${index + 1}: ${slide.title}`);
      button.setAttribute('aria-pressed', String(index === 0));
      button.addEventListener('click', () => {
        showCampusSlide(index);
        startCampusSlider();
      });
      return button;
    }));
    $('#showcase-prev').addEventListener('click', () => {
      showCampusSlide(campusSlideIndex - 1);
      startCampusSlider();
    });
    $('#showcase-next').addEventListener('click', () => {
      showCampusSlide(campusSlideIndex + 1);
      startCampusSlider();
    });
    const showcase = $('#campus-showcase');
    showcase.addEventListener('mouseenter', stopCampusSlider);
    showcase.addEventListener('mouseleave', startCampusSlider);
    showcase.addEventListener('focusin', stopCampusSlider);
    showcase.addEventListener('focusout', event => {
      if (!showcase.contains(event.relatedTarget)) startCampusSlider();
    });
    document.addEventListener('visibilitychange', () => document.hidden ? stopCampusSlider() : startCampusSlider());
    showCampusSlide(0);
    startCampusSlider();
  }

  function updateDashboard() {
    const total = students.length;
    const cleared = students.filter(isCleared).length;
    const pending = total - cleared;
    const balance = students.reduce((sum, student) => sum + balanceOf(student), 0);
    $('#total-stat').textContent = total;
    $('#cleared-stat').textContent = cleared;
    $('#pending-stat').textContent = pending;
    $('#outstanding-stat').textContent = formatMoney(balance);
    $('#student-nav-count').textContent = total;
    $('#fee-nav-dot').style.display = pending ? 'block' : 'none';
    $('#all-tab-count').textContent = total;
    $('#cleared-tab-count').textContent = cleared;
    $('#pending-tab-count').textContent = pending;
    renderStudents();
  }

  function renderStudents() {
    const search = $('#student-search').value.trim().toLowerCase();
    let list = [...students];
    if (activeView === 'fees' || activeFilter === 'pending') list = list.filter(student => !isCleared(student));
    if (activeFilter === 'cleared') list = list.filter(isCleared);
    if (search) {
      list = list.filter(student => [student.name, student.code, student.course, student.phone, student.guardian, student.email].some(value => String(value || '').toLowerCase().includes(search)));
    }
    list.sort((a, b) => sortByName ? String(a.name || '').localeCompare(String(b.name || '')) : String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

    const tbody = $('#student-rows');
    const empty = $('#empty-state');
    const isActuallyEmpty = students.length === 0;
    tbody.innerHTML = list.map((student, index) => {
      const cleared = isCleared(student);
      const balance = balanceOf(student);
      const tone = index % 5;
      return `<tr>
        <td><div class="student-cell"><span class="student-avatar tone-${tone}">${escapeHtml(initials(student.name))}</span><span class="student-info"><strong>${escapeHtml(student.name)}</strong><small>${escapeHtml(student.code)}</small></span></div></td>
        <td><span class="program-cell"><strong>${escapeHtml(student.course || 'Program not set')}</strong><small>${escapeHtml(student.phone || 'No phone added')}</small></span></td>
        <td><span class="cycle-label">${escapeHtml(formatMonth(student.feeMonth))}</span></td>
        <td><span class="fee-badge ${cleared ? 'cleared' : 'pending'}">${cleared ? 'Cleared' : 'Pending'}</span></td>
        <td><span class="balance-cell ${balance === 0 ? 'zero' : ''}">${balance === 0 ? '—' : escapeHtml(formatMoney(balance))}</span></td>
        <td><div class="row-actions">
          <button class="row-action" type="button" title="Generate student slip" aria-label="Generate slip for ${escapeHtml(student.name)}" data-action="slip" data-id="${escapeHtml(student.id)}">${icons.receipt}</button>
          <button class="row-action payment" type="button" title="Record fee payment" aria-label="Record payment for ${escapeHtml(student.name)}" data-action="payment" data-id="${escapeHtml(student.id)}">${icons.pay}</button>
          <button class="row-action" type="button" title="Edit student" aria-label="Edit ${escapeHtml(student.name)}" data-action="edit" data-id="${escapeHtml(student.id)}">${icons.edit}</button>
          <button class="row-action delete" type="button" title="Delete student" aria-label="Delete ${escapeHtml(student.name)}" data-action="delete" data-id="${escapeHtml(student.id)}">${icons.trash}</button>
        </div></td>
      </tr>`;
    }).join('');

    empty.hidden = list.length > 0;
    if (isActuallyEmpty) {
      $('#empty-title').textContent = 'Your student list is ready';
      $('#empty-copy').textContent = 'Add your first learner to start tracking records and fee payments.';
      $('#empty-add-button').hidden = false;
      $('#sample-data-button').hidden = false;
    } else if (!list.length) {
      $('#empty-title').textContent = search ? 'No matching students' : 'No students in this view';
      $('#empty-copy').textContent = search ? 'Try another name, student ID, phone, or program.' : 'Change the fee status filter to see more students.';
      $('#empty-add-button').hidden = true;
      $('#sample-data-button').hidden = true;
    }
    const label = list.length === 1 ? 'student' : 'students';
    $('#table-summary').textContent = `Showing ${list.length} ${label}${search ? ` for “${search}”` : ''}`;
  }

  function setView(view) {
    activeView = view;
    if (view === 'fees') activeFilter = 'pending';
    else activeFilter = 'all';
    $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.view === view));
    $$('.filter-tab').forEach(item => {
      const active = item.dataset.filter === activeFilter;
      item.classList.toggle('active', active);
      item.setAttribute('aria-selected', String(active));
    });
    const title = view === 'fees' ? 'Fee management' : 'Students';
    $('#breadcrumb-current').textContent = title;
    $('#page-title').textContent = view === 'fees' ? 'Fee management' : 'Student records';
    $('#page-subtitle').textContent = view === 'fees' ? 'Review pending balances and record fee payments for each learner.' : 'Manage your learners, track fees, and keep every record in one place.';
    $('#records-title').textContent = view === 'fees' ? 'Pending fee records' : activeFilter === 'all' ? 'All students' : activeFilter === 'cleared' ? 'Fee cleared' : 'Fee pending';
    $('#records-description').textContent = view === 'fees' ? 'Students with a balance due for their recorded fee cycle.' : 'A quick view of every enrolled student and their current fee status.';
    renderStudents();
  }

  function renderStudentForm(student = null) {
    const isEdit = Boolean(student);
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + 7);
    const defaults = {
      name: '', course: '', phone: '', guardian: '', email: '', admissionDate: localDate(),
      feeMonth: currentMonth(), feeDue: '', feePaid: '0', dueDate: localDate(nextDue)
    };
    const values = { ...defaults, ...(student || {}) };
    const root = $('#dialog-root');
    root.innerHTML = `<div class="modal-backdrop" data-dismiss="true">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="student-form-title">
        <form id="student-form">
          <div class="modal-head"><div><h2 id="student-form-title">${isEdit ? 'Update student' : 'Add a student'}</h2><p>${isEdit ? `Edit the record for ${escapeHtml(student.name)}.` : 'Enter a few details to create a student record.'}</p></div><button class="modal-close" type="button" data-close-modal aria-label="Close dialog">×</button></div>
          <div class="modal-body"><div class="form-grid">
            <div class="form-field full"><label for="student-name">Student name <span class="required">*</span></label><input id="student-name" name="name" value="${escapeHtml(values.name)}" placeholder="e.g. Aanya Sharma" required maxlength="80" autocomplete="name" /></div>
            <div class="form-field"><label for="student-course">Program / course <span class="required">*</span></label><input id="student-course" name="course" value="${escapeHtml(values.course)}" placeholder="e.g. Robotics Foundation" required maxlength="80" /></div>
            <div class="form-field"><label for="student-phone">Phone number</label><input id="student-phone" name="phone" value="${escapeHtml(values.phone)}" placeholder="e.g. +91 98765 43210" maxlength="24" inputmode="tel" /></div>
            <div class="form-field"><label for="student-guardian">Parent / guardian</label><input id="student-guardian" name="guardian" value="${escapeHtml(values.guardian)}" placeholder="Guardian name" maxlength="80" /></div>
            <div class="form-field"><label for="student-email">Email address</label><input id="student-email" name="email" type="email" value="${escapeHtml(values.email)}" placeholder="parent@example.com" maxlength="100" /></div>
            <div class="form-field"><label for="admission-date">Admission date</label><input id="admission-date" name="admissionDate" type="date" value="${escapeHtml(values.admissionDate)}" /></div>
            <div class="form-section-title">CURRENT FEE CYCLE</div>
            <div class="form-field"><label for="fee-month">Fee month <span class="required">*</span></label><input id="fee-month" name="feeMonth" type="month" value="${escapeHtml(values.feeMonth)}" required /></div>
            <div class="form-field"><label for="fee-due">Fee before GST (₹) <span class="required">*</span></label><input id="fee-due" name="feeDue" type="number" min="0" step="1" value="${escapeHtml(values.feeDue)}" placeholder="e.g. 2500" required /></div>
            <div class="fee-calculation full" aria-live="polite"><div><span>GST (18%)</span><strong id="fee-gst-preview">${escapeHtml(formatMoney(gstOf(values)))}</strong></div><div class="fee-calculation-total"><span>Total bill (fee + GST)</span><strong id="fee-total-preview">${escapeHtml(formatMoney(totalDueOf(values)))}</strong></div></div>
            ${isEdit ? `<div class="form-field"><label for="fee-paid">Already paid incl. GST (₹)</label><input id="fee-paid" name="feePaid" type="number" min="0" step="1" value="${escapeHtml(values.feePaid)}" /><small class="form-help">Use “Record payment” on a student row to add a payment and create its receipt.</small></div>` : `<div class="form-field"><label for="fee-paid">Already paid incl. GST (₹)</label><input id="fee-paid" name="feePaid" type="number" min="0" step="1" value="${escapeHtml(values.feePaid)}" /><small class="form-help">Enter 0 if none has been paid. Recorded payments include GST.</small></div>`}
            <div class="form-field"><label for="fee-due-date">Payment due date</label><input id="fee-due-date" name="dueDate" type="date" value="${escapeHtml(values.dueDate)}" /></div>
            <div class="form-field full"><small class="form-help">Student information is saved in this browser on this device. Download the Excel file to keep an offline copy.</small></div>
          </div></div>
          <div class="modal-footer"><button class="button button-quiet" type="button" data-close-modal>Cancel</button><button class="button button-primary" type="submit">${isEdit ? 'Save changes' : 'Create student'}</button></div>
        </form>
      </section>
    </div>`;
    const feeDueInput = $('#fee-due');
    feeDueInput.addEventListener('input', () => {
      const enteredFee = Number(feeDueInput.value);
      const fee = Number.isFinite(enteredFee) && enteredFee >= 0 ? enteredFee : 0;
      const preview = { feeDue: fee };
      $('#fee-gst-preview').textContent = formatMoney(gstOf(preview));
      $('#fee-total-preview').textContent = formatMoney(totalDueOf(preview));
    });
    $('#student-name').focus();
    $('#student-form').addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const feeDue = Number(data.get('feeDue'));
      const feePaid = Number(data.get('feePaid')) || 0;
      if (!Number.isFinite(feeDue) || feeDue < 0 || !Number.isFinite(feePaid) || feePaid < 0) {
        showToast('Enter a fee of zero or more and a non-negative payment.', true);
        return;
      }
      const updatedAt = new Date().toISOString();
      if (isEdit) {
        const index = students.findIndex(item => item.id === student.id);
        if (index === -1) return closeModal();
        students[index] = {
          ...students[index],
          name: String(data.get('name')).trim(), course: String(data.get('course')).trim(), phone: String(data.get('phone')).trim(),
          guardian: String(data.get('guardian')).trim(), email: String(data.get('email')).trim(), admissionDate: data.get('admissionDate'),
          feeMonth: data.get('feeMonth'), feeDue, feePaid, dueDate: data.get('dueDate'), updatedAt
        };
        showToast('Student record updated.');
      } else {
        students.push({
          id: createId(), code: createStudentCode(), name: String(data.get('name')).trim(), course: String(data.get('course')).trim(),
          phone: String(data.get('phone')).trim(), guardian: String(data.get('guardian')).trim(), email: String(data.get('email')).trim(),
          admissionDate: data.get('admissionDate'), feeMonth: data.get('feeMonth'), feeDue, feePaid, dueDate: data.get('dueDate'),
          payments: [], createdAt: updatedAt, updatedAt
        });
        showToast('Student added successfully.');
      }
      closeModal();
      saveStudents();
    });
  }

  function renderPaymentForm(student) {
    const outstanding = balanceOf(student);
    if (outstanding <= 0) {
      showToast('This student has no outstanding balance.');
      return;
    }
    const root = $('#dialog-root');
    root.innerHTML = `<div class="modal-backdrop" data-dismiss="true"><section class="modal modal-small" role="dialog" aria-modal="true" aria-labelledby="payment-title">
      <form id="payment-form"><div class="modal-head"><div><h2 id="payment-title">Record a payment</h2><p>${escapeHtml(student.name)} · ${escapeHtml(student.code)}</p></div><button class="modal-close" type="button" data-close-modal aria-label="Close dialog">×</button></div>
      <div class="modal-body"><div class="payment-summary"><div><small>Remaining balance incl. GST</small><strong class="amount">${escapeHtml(formatMoney(outstanding))}</strong></div><div><small>Fee cycle</small><strong>${escapeHtml(formatMonth(student.feeMonth))}</strong></div></div>
        <div class="form-grid"><div class="form-field full"><label for="payment-amount">Payment amount (₹) <span class="required">*</span></label><input id="payment-amount" name="amount" type="number" min="1" max="${outstanding}" step="1" value="${outstanding}" required /></div>
        <div class="form-field"><label for="payment-date">Payment date</label><input id="payment-date" name="date" type="date" value="${localDate()}" required /></div>
        <div class="form-field"><label for="payment-method">Payment method</label><select id="payment-method" name="method"><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Card</option><option>Other</option></select></div></div>
      </div><div class="modal-footer"><button class="button button-quiet" type="button" data-close-modal>Cancel</button><button class="button button-primary" type="submit">Save &amp; generate slip</button></div></form>
    </section></div>`;
    $('#payment-amount').focus();
    $('#payment-form').addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const amount = Number(data.get('amount'));
      const target = students.find(item => item.id === student.id);
      if (!target || !amount || amount < 1 || amount > balanceOf(target)) {
        showToast('Enter an amount up to the remaining balance.', true);
        return;
      }
      const payment = {
        id: createId(), amount, date: data.get('date'), method: data.get('method'),
        month: target.feeMonth, receiptNo: createReceiptNumber(), createdAt: new Date().toISOString()
      };
      target.feePaid = (Number(target.feePaid) || 0) + amount;
      target.payments = [...(target.payments || []), payment];
      target.updatedAt = new Date().toISOString();
      closeModal();
      saveStudents();
      showReceipt(target, payment);
    });
  }

  function createReceiptNumber() {
    const date = new Date();
    const stamp = `${String(date.getFullYear()).slice(-2)}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `FI-${stamp}-${suffix}`;
  }

  function showReceipt(student, payment = null) {
    const latest = payment || [...(student.payments || [])].reverse().find(item => item.month === student.feeMonth) || null;
    const receiptNo = latest?.receiptNo || createReceiptNumber();
    const paidThisCycle = Number(student.feePaid) || 0;
    const baseFee = Math.max(0, Number(student.feeDue) || 0);
    const gstAmount = gstOf(student);
    const totalFee = totalDueOf(student);
    const status = isCleared(student);
    const issueDate = latest?.date || localDate();
    const root = $('#dialog-root');
    root.innerHTML = `<div class="modal-backdrop" data-dismiss="true"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
      <div class="modal-head"><div><h2 id="receipt-title">Student fee slip</h2><p>Print this slip or save it as a PDF.</p></div><button class="modal-close" type="button" data-close-modal aria-label="Close dialog">×</button></div>
      <div class="receipt-wrap"><article class="receipt-paper">
        <div class="receipt-brand"><span class="brand-mark"><svg viewBox="0 0 40 40" fill="none"><path d="M20 3.5 35.5 12v16L20 36.5 4.5 28V12L20 3.5Z" fill="currentColor" opacity=".14"/><path d="m20 8 10.2 5.7v12.6L20 32l-10.2-5.7V13.7L20 8Z" stroke="currentColor" stroke-width="2.2"/><path d="m14.3 21 3.7 3.7 8-9" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"/></svg></span><span class="receipt-brand-copy"><strong>The Future Innovators</strong><small>Student fee record</small></span></div>
        <div class="receipt-title-row"><h3>${latest ? 'Fee receipt' : 'Fee slip'}</h3><span class="receipt-kind">${latest ? 'PAYMENT' : 'FEE STATUS'}</span></div>
        <div class="receipt-number">Receipt no. ${escapeHtml(receiptNo)} <span style="float:right">${escapeHtml(formatDate(issueDate))}</span></div><hr class="receipt-divider" />
        <div class="receipt-student">
          <div><div class="receipt-label">STUDENT</div><div class="receipt-value">${escapeHtml(student.name)}</div></div>
          <div><div class="receipt-label">STUDENT ID</div><div class="receipt-value">${escapeHtml(student.code)}</div></div>
          <div><div class="receipt-label">PROGRAM</div><div class="receipt-value">${escapeHtml(student.course)}</div></div>
          <div><div class="receipt-label">FEE CYCLE</div><div class="receipt-value">${escapeHtml(formatMonth(student.feeMonth))}</div></div>
          ${student.guardian ? `<div><div class="receipt-label">PARENT / GUARDIAN</div><div class="receipt-value">${escapeHtml(student.guardian)}</div></div>` : ''}
          ${student.phone ? `<div><div class="receipt-label">CONTACT</div><div class="receipt-value">${escapeHtml(student.phone)}</div></div>` : ''}
        </div><hr class="receipt-divider" />
        <div class="receipt-amount-row"><span>Fee before GST</span><strong>${escapeHtml(formatMoney(baseFee))}</strong></div>
        <div class="receipt-amount-row"><span>GST (${GST_RATE}%)</span><strong>${escapeHtml(formatMoney(gstAmount))}</strong></div>
        <div class="receipt-amount-row total"><span>Total bill incl. GST</span><strong>${escapeHtml(formatMoney(totalFee))}</strong></div>
        <div class="receipt-amount-row"><span>${latest ? `Received (${escapeHtml(latest.method || 'Payment')})` : 'Amount received this cycle'}</span><strong>${escapeHtml(formatMoney(latest ? latest.amount : paidThisCycle))}</strong></div>
        <div class="receipt-amount-row"><span>Total paid this cycle</span><strong>${escapeHtml(formatMoney(paidThisCycle))}</strong></div>
        <div class="receipt-amount-row total"><span>Balance remaining incl. GST</span><strong>${escapeHtml(formatMoney(balanceOf(student)))}</strong></div>
        <div class="receipt-status"><span>PAYMENT STATUS</span><strong class="${status ? 'cleared' : 'pending'}">${status ? 'Fee cleared' : 'Balance pending'}</strong></div>
        <p class="receipt-note">Thank you · The Future Innovators</p>
        <div class="receipt-authority"><div class="receipt-signatory"><div class="receipt-sign-line"></div><span>Authorized Signatory</span></div><div class="receipt-stamp">Stamp</div></div>
      </article></div>
      <div class="modal-footer"><button class="button button-quiet" type="button" data-close-modal>Close</button><button class="button button-primary" type="button" id="print-slip-button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M7 14h10v6H7z"/></svg>Print slip</button></div>
    </section></div>`;
    $('#print-slip-button').addEventListener('click', () => window.print());
  }

  function confirmDelete(student) {
    const root = $('#dialog-root');
    root.innerHTML = `<div class="modal-backdrop" data-dismiss="true"><section class="modal modal-small" role="dialog" aria-modal="true" aria-labelledby="delete-title"><div class="modal-head"><div><h2 id="delete-title">Delete student?</h2><p>This removes the record from this browser.</p></div><button class="modal-close" type="button" data-close-modal aria-label="Close dialog">×</button></div><div class="modal-body"><p class="delete-copy">Delete <strong>${escapeHtml(student.name)}</strong> (${escapeHtml(student.code)}) and their local fee history? This cannot be undone.</p></div><div class="modal-footer"><button class="button button-quiet" type="button" data-close-modal>Cancel</button><button class="button button-danger" type="button" id="confirm-delete-button">Delete record</button></div></section></div>`;
    $('#confirm-delete-button').addEventListener('click', () => {
      students = students.filter(item => item.id !== student.id);
      closeModal();
      saveStudents();
      showToast('Student record deleted.');
    });
  }

  function closeModal() {
    $('#dialog-root').innerHTML = '';
  }

  function xmlEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);
  }

  function columnName(index) {
    let name = '';
    while (index > 0) {
      const remainder = (index - 1) % 26;
      name = String.fromCharCode(65 + remainder) + name;
      index = Math.floor((index - 1) / 26);
    }
    return name;
  }

  function crc32(bytes) {
    let crc = -1;
    for (let index = 0; index < bytes.length; index += 1) {
      crc ^= bytes[index];
      for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }

  function createZip(files) {
    const encoder = new TextEncoder();
    const chunks = [];
    const centralParts = [];
    let offset = 0;
    const date = new Date();
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const u16 = (view, byteOffset, value) => view.setUint16(byteOffset, value, true);
    const u32 = (view, byteOffset, value) => view.setUint32(byteOffset, value, true);

    for (const [path, content] of Object.entries(files)) {
      const filename = encoder.encode(path);
      const data = encoder.encode(content);
      const checksum = crc32(data);
      const local = new Uint8Array(30 + filename.length);
      const localView = new DataView(local.buffer);
      u32(localView, 0, 0x04034b50); u16(localView, 4, 20); u16(localView, 6, 0); u16(localView, 8, 0);
      u16(localView, 10, dosTime); u16(localView, 12, dosDate); u32(localView, 14, checksum);
      u32(localView, 18, data.length); u32(localView, 22, data.length); u16(localView, 26, filename.length); u16(localView, 28, 0);
      local.set(filename, 30);
      chunks.push(local, data);

      const central = new Uint8Array(46 + filename.length);
      const centralView = new DataView(central.buffer);
      u32(centralView, 0, 0x02014b50); u16(centralView, 4, 20); u16(centralView, 6, 20); u16(centralView, 8, 0); u16(centralView, 10, 0);
      u16(centralView, 12, dosTime); u16(centralView, 14, dosDate); u32(centralView, 16, checksum);
      u32(centralView, 20, data.length); u32(centralView, 24, data.length); u16(centralView, 28, filename.length);
      u16(centralView, 30, 0); u16(centralView, 32, 0); u16(centralView, 34, 0); u16(centralView, 36, 0);
      u32(centralView, 38, 0); u32(centralView, 42, offset); central.set(filename, 46);
      centralParts.push(central);
      offset += local.length + data.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    centralParts.forEach(part => { chunks.push(part); centralSize += part.length; });
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    u32(endView, 0, 0x06054b50); u16(endView, 4, 0); u16(endView, 6, 0);
    u16(endView, 8, centralParts.length); u16(endView, 10, centralParts.length);
    u32(endView, 12, centralSize); u32(endView, 16, centralOffset); u16(endView, 20, 0);
    chunks.push(end);
    return new Blob(chunks, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  function exportExcel() {
    const headers = ['Student ID', 'Student Name', 'Program / Course', 'Phone', 'Parent / Guardian', 'Email', 'Admission Date', 'Fee Cycle', 'Fee Before GST (INR)', 'GST 18% (INR)', 'Total Due incl. GST (INR)', 'Amount Paid (INR)', 'Balance incl. GST (INR)', 'Fee Status', 'Payment Due Date'];
    const rows = [headers, ...students.map(student => [
      student.code, student.name, student.course, student.phone, student.guardian, student.email, student.admissionDate,
      formatMonth(student.feeMonth), Number(student.feeDue) || 0, gstOf(student), totalDueOf(student), Number(student.feePaid) || 0, balanceOf(student),
      isCleared(student) ? 'Cleared' : 'Pending', student.dueDate
    ])];
    const sheetRows = rows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, columnIndex) => {
      const ref = `${columnName(columnIndex + 1)}${rowIndex + 1}`;
      if (typeof value === 'number') return `<c r="${ref}"><v>${value}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:O${rows.length}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols><col min="1" max="1" width="17" customWidth="1"/><col min="2" max="3" width="25" customWidth="1"/><col min="4" max="6" width="22" customWidth="1"/><col min="7" max="8" width="18" customWidth="1"/><col min="9" max="15" width="22" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:O${rows.length}"/></worksheet>`;
    const files = {
      '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Students" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': sheet
    };
    const blob = createZip(files);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `future-innovators-students-${localDate()}.xlsx`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Excel workbook downloaded.');
  }

  function loadDemoRecords() {
    if (students.length) return;
    const demo = [
      { name: 'Aanya Sharma', course: 'Robotics Foundation', phone: '+91 98765 43210', guardian: 'Rohit Sharma', email: 'rohit.sharma@example.com', paid: 4500, due: 4500, days: 5 },
      { name: 'Vihaan Patel', course: 'Creative Coding', phone: '+91 98123 45670', guardian: 'Meera Patel', email: 'meera.patel@example.com', paid: 2000, due: 3500, days: -3 },
      { name: 'Ira Nair', course: 'AI Explorers', phone: '+91 98980 11223', guardian: 'Sanjay Nair', email: 'sanjay.nair@example.com', paid: 0, due: 4000, days: 9 },
      { name: 'Arjun Rao', course: 'Robotics Foundation', phone: '+91 98220 70707', guardian: 'Kavita Rao', email: 'kavita.rao@example.com', paid: 5000, due: 5000, days: 2 },
      { name: 'Myra Das', course: 'Digital Design Lab', phone: '+91 97654 12345', guardian: 'Ananya Das', email: 'ananya.das@example.com', paid: 1000, due: 3000, days: -1 }
    ];
    const today = new Date();
    students = demo.map(item => {
      const due = new Date();
      due.setDate(due.getDate() + item.days);
      const admission = new Date();
      admission.setMonth(Math.max(0, admission.getMonth() - 2));
      return {
        id: createId(), code: createStudentCode(), name: item.name, course: item.course, phone: item.phone,
        guardian: item.guardian, email: item.email, admissionDate: localDate(admission), feeMonth: currentMonth(),
        feeDue: item.due, feePaid: item.paid, dueDate: localDate(due), payments: [], createdAt: today.toISOString(), updatedAt: today.toISOString()
      };
    });
    saveStudents();
    showToast('Sample records loaded. You can edit or delete them.');
  }

  function init() {
    $('#today-label').textContent = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
    $('#add-student-button').addEventListener('click', () => renderStudentForm());
    $('#empty-add-button').addEventListener('click', () => renderStudentForm());
    $('#sample-data-button').addEventListener('click', loadDemoRecords);
    $('#export-button').addEventListener('click', exportExcel);
    $('#student-search').addEventListener('input', renderStudents);
    $('#sort-button').addEventListener('click', () => {
      sortByName = !sortByName;
      renderStudents();
      showToast(sortByName ? 'Sorted by student name.' : 'Sorted by recently updated.');
    });
    $$('.nav-item').forEach(item => item.addEventListener('click', () => setView(item.dataset.view)));
    $$('.filter-tab').forEach(item => item.addEventListener('click', () => {
      activeView = 'students';
      activeFilter = item.dataset.filter;
      $$('.nav-item').forEach(nav => nav.classList.toggle('active', nav.dataset.view === 'students'));
      $$('.filter-tab').forEach(tab => {
        const active = tab.dataset.filter === activeFilter;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      $('#breadcrumb-current').textContent = 'Students';
      $('#page-title').textContent = 'Student records';
      $('#records-title').textContent = activeFilter === 'all' ? 'All students' : activeFilter === 'cleared' ? 'Fee cleared' : 'Fee pending';
      renderStudents();
    }));

    $('#student-rows').addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const student = students.find(item => item.id === button.dataset.id);
      if (!student) return;
      if (button.dataset.action === 'edit') renderStudentForm(student);
      if (button.dataset.action === 'payment') renderPaymentForm(student);
      if (button.dataset.action === 'slip') showReceipt(student);
      if (button.dataset.action === 'delete') confirmDelete(student);
    });

    $('#dialog-root').addEventListener('click', event => {
      if (event.target.matches('[data-close-modal]') || (event.target === event.currentTarget.firstElementChild && event.target.dataset.dismiss)) closeModal();
    });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
    updateDashboard();
  }

  function showLms() {
    stopCampusSlider();
    $('#login-screen').hidden = true;
    $('#app-shell').hidden = false;
    if (!appInitialized) {
      init();
      appInitialized = true;
    } else startCampusSlider();
  }

  function signOut() {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    stopCampusSlider();
    closeModal();
    $('#app-shell').hidden = true;
    $('#login-screen').hidden = false;
    $('#login-form').reset();
    $('#login-error').textContent = '';
    $('#login-error').classList.remove('visible');
    startCampusSlider();
    $('#login-id').focus();
  }

  function startLogin() {
    const form = $('#login-form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(form);
      const loginId = String(data.get('loginId') || '').trim();
      const password = String(data.get('password') || '');
      const error = $('#login-error');
      if (loginId === ADMIN_LOGIN_ID && password === ADMIN_PASSWORD) {
        sessionStorage.setItem(AUTH_SESSION_KEY, 'authenticated');
        error.textContent = '';
        error.classList.remove('visible');
        form.reset();
        showLms();
      } else {
        error.textContent = 'Login ID or password is incorrect. Please try again.';
        error.classList.add('visible');
        $('#login-password').value = '';
        $('#login-password').focus();
      }
    });
    $('#logout-button').addEventListener('click', signOut);
    initCampusSlider();

    if (sessionStorage.getItem(AUTH_SESSION_KEY) === 'authenticated') showLms();
    else {
      $('#app-shell').hidden = true;
      $('#login-screen').hidden = false;
      $('#login-id').focus();
    }
  }

  startLogin();
})();
