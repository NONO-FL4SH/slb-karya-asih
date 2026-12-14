const App = {
    session: null,
    currentTab: '',
    habitLevels: {}, // { bangun: 2 (Mandiri), ibadah: 1 (Dibantu), ... }
    selectedMood: '',
    tempPhotoBase64: '',
    lastAnimatedHabitId: null,
    isNavDragging: false,
    suppressNavClick: false,
    deferredInstallPrompt: null,

    init() {
        Storage.init();
        this.registerPWA();

        const savedTheme = localStorage.getItem(CONFIG.STORAGE_KEYS.THEME);
        if (savedTheme === 'dark') document.body.classList.add('dark-theme');

        const savedReadable = localStorage.getItem(Storage.READABLE_KEY);
        if (savedReadable === '1') {
            document.documentElement.classList.add('readable-mode');
            document.body.classList.add('readable-mode');
            document.getElementById('btnToggleReadable')?.classList.add('is-active');
        }

        const today = new Date().toISOString().split('T')[0];
        document.getElementById('tanggalInput').value = today;

        this.applySchoolBranding();
        this.initDraggableDocks();

        const savedSession = Storage.getSession();
        if (savedSession) {
            this.session = savedSession;
            this.openApp();
        }

        window.addEventListener('resize', () => {
            if (this.session) this.positionGlider();
        });
    },

    // Helper membaca level kemandirian (kompatibel dengan data lama)
    getEntryLevels(entry) {
        if (!entry) return {};
        if (entry.habitLevels && typeof entry.habitLevels === 'object') {
            return { ...entry.habitLevels };
        }
        const map = {};
        (entry.habits || []).forEach(id => {
            map[id] = 2;
        });
        return map;
    },

    getEntryScore(entry) {
        const lvls = this.getEntryLevels(entry);
        let points = 0;
        let activeCount = 0;
        Object.values(lvls).forEach(v => {
            if (v > 0) {
                points += v;
                activeCount++;
            }
        });
        return { points, activeCount };
    },

    getMoodLabel(moodId) {
        const found = CONFIG.MOOD_OPTIONS.find(m => m.id === moodId);
        return found ? `${found.icon} ${found.label}` : '';
    },

    speakText(text, event) {
        if (event) event.stopPropagation();
        if (!('speechSynthesis' in window)) {
            this.showToast('Perangkat tidak mendukung suara otomatis');
            return;
        }
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'id-ID';
        utter.rate = 0.95;
        window.speechSynthesis.speak(utter);
    },

    registerPWA() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        }
        window.addEventListener('beforeinstallprompt', e => {
            e.preventDefault();
            this.deferredInstallPrompt = e;
            document.getElementById('btnInstallPWA')?.classList.remove('hidden');
        });
    },

    async installPWA() {
        if (!this.deferredInstallPrompt) return;
        this.deferredInstallPrompt.prompt();
        const { outcome } = await this.deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
            document.getElementById('btnInstallPWA')?.classList.add('hidden');
            this.showToast('Aplikasi dipasang ke layar utama');
        }
        this.deferredInstallPrompt = null;
    },

    applySchoolBranding() {
        const profile = Storage.getTeacherProfile();
        const topbarSchool = document.getElementById('topbarSchoolName');
        if (topbarSchool) topbarSchool.textContent = profile.schoolName;
    },

    toggleTheme() {
        const isDark = document.body.classList.toggle('dark-theme');
        localStorage.setItem(CONFIG.STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    },

    toggleReadableMode() {
        const isOn = document.documentElement.classList.toggle('readable-mode');
        document.body.classList.toggle('readable-mode', isOn);
        document.getElementById('btnToggleReadable')?.classList.toggle('is-active', isOn);
        localStorage.setItem(Storage.READABLE_KEY, isOn ? '1' : '0');
        requestAnimationFrame(() => this.positionGlider());
        this.showToast(isOn ? 'Mode Ramah Baca aktif' : 'Ukuran teks normal');
    },

    formatTanggalIndo(dateStr) {
        if (!dateStr) return '-';
        const [y, m, d] = dateStr.split('-').map(Number);
        const dateObj = new Date(y, m - 1, d);
        return dateObj.toLocaleDateString('id-ID', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });
    },

    getGreeting() {
        const hour = new Date().getHours();
        if (hour < 11) return 'Selamat Pagi';
        if (hour < 15) return 'Selamat Siang';
        if (hour < 18) return 'Selamat Sore';
        return 'Selamat Malam';
    },

    animateCounter(el, target, duration = 420) {
        if (!el) return;
        const start = parseInt(el.textContent, 10) || 0;
        if (start === target) {
            el.textContent = target;
            return;
        }
        const t0 = performance.now();
        const step = now => {
            const p = Math.min((now - t0) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(start + (target - start) * eased);
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    },

    // Draggable Liquid Glass Nav Pill
    positionGlider() {
        if (!this.session || this.isNavDragging) return;
        const selector = this.session.role === 'guru' ? '#menuGuru' : '#menuOrtu';
        const dock = document.querySelector(selector);
        if (!dock || dock.classList.contains('hidden')) return;

        const glider = dock.querySelector('.nav-glider');
        const activeBtn = dock.querySelector('.nav-pill.active');
        if (!glider || !activeBtn) return;

        glider.style.width = `${activeBtn.offsetWidth}px`;
        glider.style.height = `${activeBtn.offsetHeight}px`;
        glider.style.transform = `translate(${activeBtn.offsetLeft - 5}px, ${activeBtn.offsetTop - 5}px)`;
    },

    initDraggableDocks() {
        document.querySelectorAll('.glass-nav-dock').forEach(dock => {
            const glider = dock.querySelector('.nav-glider');
            if (!glider) return;

            let isDown = false;
            let moved = false;
            let pointerId = null;
            let startX = 0;
            let startLeft = 0;
            let curX = 0;

            dock.addEventListener('click', e => {
                if (this.suppressNavClick) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    this.suppressNavClick = false;
                }
            }, true);

            dock.addEventListener('pointerdown', e => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                const activeBtn = dock.querySelector('.nav-pill.active');
                if (!activeBtn) return;

                isDown = true;
                moved = false;
                pointerId = e.pointerId;
                startX = e.clientX;
                startLeft = activeBtn.offsetLeft - 5;
                curX = startLeft;
            });

            dock.addEventListener('pointermove', e => {
                if (!isDown || e.pointerId !== pointerId) return;
                const dx = e.clientX - startX;

                if (!moved) {
                    if (Math.abs(dx) <= 6) return;
                    moved = true;
                    this.isNavDragging = true;
                    dock.classList.add('is-dragging');
                    dock.setPointerCapture(e.pointerId);
                }

                const buttons = Array.from(dock.querySelectorAll('.nav-pill'));
                const maxX = dock.clientWidth - glider.offsetWidth - 10;
                curX = Math.max(0, Math.min(startLeft + dx, maxX));

                const center = curX + 5 + glider.offsetWidth / 2;
                let closest = buttons[0];
                let minDist = Infinity;

                buttons.forEach(btn => {
                    const dist = Math.abs(center - (btn.offsetLeft + btn.offsetWidth / 2));
                    if (dist < minDist) {
                        minDist = dist;
                        closest = btn;
                    }
                });

                glider.style.width = `${closest.offsetWidth}px`;
                glider.style.height = `${closest.offsetHeight}px`;
                glider.style.transform = `translate(${curX}px, ${closest.offsetTop - 5}px) scale(1.03)`;
                buttons.forEach(btn => btn.classList.toggle('active', btn === closest));
            });

            const finish = e => {
                if (!isDown || e.pointerId !== pointerId) return;
                isDown = false;
                this.isNavDragging = false;
                dock.classList.remove('is-dragging');
                if (dock.hasPointerCapture(e.pointerId)) dock.releasePointerCapture(e.pointerId);

                if (moved) {
                    this.suppressNavClick = true;
                    setTimeout(() => { this.suppressNavClick = false; }, 80);

                    const buttons = Array.from(dock.querySelectorAll('.nav-pill'));
                    const center = curX + 5 + glider.offsetWidth / 2;
                    let closest = buttons[0];
                    let minDist = Infinity;

                    buttons.forEach(btn => {
                        const dist = Math.abs(center - (btn.offsetLeft + btn.offsetWidth / 2));
                        if (dist < minDist) {
                            minDist = dist;
                            closest = btn;
                        }
                    });
                    this.switchTab(closest.dataset.tab);
                }
            };

            dock.addEventListener('pointerup', finish);
            dock.addEventListener('pointercancel', finish);
        });
    },

    // Auth
    fillDemo(user, pass) {
        document.getElementById('usernameInput').value = user;
        document.getElementById('passwordInput').value = pass;
        document.getElementById('loginError').classList.add('hidden');
    },

    handleLogin(e) {
        e.preventDefault();
        const user = document.getElementById('usernameInput').value.trim().toLowerCase();
        const pass = document.getElementById('passwordInput').value.trim();
        const err = document.getElementById('loginError');

        if (user === CONFIG.TEACHER_ACCOUNT.username && pass === CONFIG.TEACHER_ACCOUNT.password) {
            this.session = { role: 'guru' };
            Storage.saveSession(this.session);
            err.classList.add('hidden');
            this.openApp();
            return;
        }

        const student = Storage.getStudents().find(
            s => s.username.toLowerCase() === user && s.password === pass
        );
        if (student) {
            this.session = { role: 'ortu', studentId: student.id };
            Storage.saveSession(this.session);
            err.classList.add('hidden');
            this.openApp();
            return;
        }
        err.classList.remove('hidden');
    },

    handleLogout() {
        this.session = null;
        Storage.clearSession();
        document.getElementById('loginForm').reset();
        document.getElementById('appView').classList.add('hidden');
        document.getElementById('loginView').classList.remove('hidden');
    },

    openApp() {
        document.getElementById('loginView').classList.add('hidden');
        document.getElementById('appView').classList.remove('hidden');
        this.applySchoolBranding();

        if (this.session.role === 'guru') {
            document.getElementById('loggedUserLabel').textContent = 'Guru Wali Kelas';
            document.getElementById('menuGuru').classList.remove('hidden');
            document.getElementById('menuOrtu').classList.add('hidden');
            this.populateClassFilter();
            this.switchTab('guru-harian');
        } else {
            const student = Storage.getStudents().find(s => s.id === this.session.studentId);
            if (!student) return this.handleLogout();
            document.getElementById('loggedUserLabel').textContent = `Wali: ${student.nama}`;
            document.getElementById('menuOrtu').classList.remove('hidden');
            document.getElementById('menuGuru').classList.add('hidden');
            this.switchTab('ortu-harian');
        }
    },

    switchTab(tabId) {
        this.currentTab = tabId;
        document.querySelectorAll('.sub-view').forEach(el => el.classList.add('hidden'));

        const target = document.getElementById(`tab-${tabId}`);
        if (target) {
            target.classList.remove('hidden');
            target.querySelectorAll('.stagger-item').forEach(item => {
                item.style.animation = 'none';
                void item.offsetWidth;
                item.style.animation = '';
            });
        }

        const menuSelector = this.session.role === 'guru' ? '#menuGuru' : '#menuOrtu';
        document.querySelectorAll(`${menuSelector} .nav-pill`).forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabId);
        });

        requestAnimationFrame(() => this.positionGlider());

        const hideDate = ['ortu-riwayat', 'ortu-panduan', 'guru-siswa'].includes(tabId);
        document.getElementById('datePickerWrapper').classList.toggle('hidden', hideDate);

        this.render();
    },

    render() {
        if (!this.session) return;
        const tanggal = document.getElementById('tanggalInput').value;
        document.getElementById('formattedDateText').textContent = this.formatTanggalIndo(tanggal);

        if (this.session.role === 'ortu') {
            const student = Storage.getStudents().find(s => s.id === this.session.studentId);
            if (!student) return;
            document.getElementById('greetingTitle').textContent = `${this.getGreeting()}, Ayah/Bunda ${student.nama.split(' ')[0]}`;

            if (this.currentTab === 'ortu-harian') this.renderOrtuHarian(student);
            else if (this.currentTab === 'ortu-riwayat') this.renderOrtuRiwayat(student);
            else if (this.currentTab === 'ortu-panduan') this.renderOrtuPanduan();
        } else {
            const profile = Storage.getTeacherProfile();
            document.getElementById('greetingTitle').textContent = `${this.getGreeting()}, ${profile.namaGuru}`;
            if (this.currentTab === 'guru-harian') this.renderGuruHarian();
            else if (this.currentTab === 'guru-mingguan') this.renderGuruMingguan();
            else if (this.currentTab === 'guru-siswa') this.renderGuruSiswa();
        }
    },

    // ==================== ORANG TUA ====================
    renderOrtuHarian(student) {
        const tanggal = document.getElementById('tanggalInput').value;
        const logs = Storage.getLogs();
        const data = logs[`${tanggal}_${student.id}`];

        document.getElementById('ortuNamaSiswa').textContent = student.nama;
        document.getElementById('ortuKelasSiswa').textContent = student.kelas;
        document.getElementById('ortuKategoriBadge').textContent = student.kategori || 'Siswa SLB';
        document.getElementById('ortuAvatar').textContent = student.nama.charAt(0).toUpperCase();

        this.habitLevels = this.getEntryLevels(data);
        this.selectedMood = data?.mood || '';
        const { points } = this.getEntryScore({ habitLevels: this.habitLevels });

        const badge = document.getElementById('ortuStatusBadge');
        if (data && (points > 0 || data.catatanOrtu || data.photo || data.mood)) {
            badge.textContent = data.savedAt ? `Tersimpan (${data.savedAt})` : 'Sudah Dilaporkan';
            badge.className = 'report-status status-saved';
        } else {
            badge.textContent = 'Belum Dilaporkan';
            badge.className = 'report-status status-unfilled';
        }

        document.getElementById('catatanOrtuInput').value = data?.catatanOrtu || '';
        this.tempPhotoBase64 = data?.photo || '';
        this.updatePhotoPreviewUI();

        const replyBox = document.getElementById('balasanGuruBox');
        if (data?.balasanGuru) {
            replyBox.classList.remove('hidden');
            document.getElementById('teksBalasanGuru').textContent = data.balasanGuru;
        } else {
            replyBox.classList.add('hidden');
        }

        this.lastAnimatedHabitId = null;
        this.renderMoodChips();
        this.renderHabitRows();
        this.updateProgressUI();
        this.renderWeeklyDots(student.id, tanggal, logs);
    },

    renderMoodChips() {
        const container = document.getElementById('moodChipsContainer');
        container.innerHTML = '';
        CONFIG.MOOD_OPTIONS.forEach(m => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `mood-chip ${this.selectedMood === m.id ? 'is-selected' : ''}`;
            btn.innerHTML = `<span>${m.icon}</span><span>${m.label}</span>`;
            btn.onclick = () => {
                this.selectedMood = this.selectedMood === m.id ? '' : m.id;
                this.renderMoodChips();
            };
            container.appendChild(btn);
        });
    },

    copyYesterdayHabits() {
        const tanggal = document.getElementById('tanggalInput').value;
        const siswaId = this.session.studentId;
        if (!tanggal || !siswaId) return;

        const [y, m, d] = tanggal.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        dt.setDate(dt.getDate() - 1);
        const yesterdayISO = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

        const logs = Storage.getLogs();
        const yesterdayData = logs[`${yesterdayISO}_${siswaId}`];
        const yLevels = this.getEntryLevels(yesterdayData);

        if (Object.keys(yLevels).length === 0) {
            this.showToast('Belum ada data kebiasaan di hari kemarin');
            return;
        }

        this.habitLevels = yLevels;
        this.renderHabitRows();
        this.updateProgressUI();
        this.showToast('Menyalin tingkat kemandirian dari kemarin');
    },

    renderWeeklyDots(siswaId, selectedDateStr, logs) {
        const container = document.getElementById('weeklyDots');
        container.innerHTML = '';
        const [y, m, d] = selectedDateStr.split('-').map(Number);
        const baseDate = new Date(y, m - 1, d);
        const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

        for (let i = 6; i >= 0; i--) {
            const dt = new Date(baseDate);
            dt.setDate(baseDate.getDate() - i);
            const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
            const { activeCount } = this.getEntryScore(logs[`${iso}_${siswaId}`]);

            let cls = 'day-dot';
            if (activeCount === 7) cls += ' full';
            else if (activeCount > 0) cls += ' part';
            if (iso === selectedDateStr) cls += ' is-selected';

            const item = document.createElement('div');
            item.className = 'day-dot-item';
            item.innerHTML = `<div class="${cls}" title="Klik untuk buka tanggal ${iso}">${activeCount > 0 ? activeCount : '-'}</div><span>${dayNames[dt.getDay()]}</span>`;
            item.onclick = () => {
                document.getElementById('tanggalInput').value = iso;
                this.render();
            };
            container.appendChild(item);
        }
    },

    renderHabitRows() {
        const container = document.getElementById('habitsContainer');
        container.innerHTML = '';

        const levelMeta = {
            0: { label: 'Belum', cls: 'lvl-0' },
            1: { label: 'Dibantu (1)', cls: 'lvl-1' },
            2: { label: 'Mandiri (2)', cls: 'lvl-2' }
        };

        CONFIG.HABITS.forEach((h, idx) => {
            const lvl = this.habitLevels[h.id] || 0;
            const meta = levelMeta[lvl];
            const justChecked = lvl > 0 && this.lastAnimatedHabitId === h.id;

            const row = document.createElement('div');
            row.className = `habit-row ${meta.cls} ${justChecked ? 'just-checked' : ''}`;
            row.onclick = () => this.cycleHabitLevel(h.id);

            row.innerHTML = `
                <div class="habit-left">
                    <div class="habit-visual-tile" aria-hidden="true">${h.icon || idx + 1}</div>
                    <div class="habit-text">
                        <h4>${idx + 1}. ${h.title}</h4>
                        <p>${h.desc}</p>
                    </div>
                </div>
                <div class="habit-controls-right">
                    <button type="button" class="btn-tts-speak" title="Dengarkan panduan suara" onclick="App.speakText('${h.title}. ${h.desc}', event)">🔊</button>
                    <span class="level-pill ${meta.cls}">${meta.label}</span>
                </div>
            `;
            container.appendChild(row);
        });
    },

    // Putar level: Belum (0) -> Mandiri (2) -> Dibantu (1) -> Belum (0)
    cycleHabitLevel(id) {
        const cur = this.habitLevels[id] || 0;
        let next = 0;
        if (cur === 0) next = 2;
        else if (cur === 2) next = 1;
        else next = 0;

        if (next === 0) {
            delete this.habitLevels[id];
            this.lastAnimatedHabitId = null;
        } else {
            this.habitLevels[id] = next;
            this.lastAnimatedHabitId = id;
        }

        this.renderHabitRows();
        this.updateProgressUI();
    },

    updateProgressUI() {
        const { points, activeCount } = this.getEntryScore({ habitLevels: this.habitLevels });
        const maxPoints = CONFIG.HABITS.length * 2;
        const pct = Math.round((points / maxPoints) * 100);
        document.getElementById('ortuScoreText').textContent = `${points} / ${maxPoints} poin (${activeCount}/7 kebiasaan)`;
        document.getElementById('ortuProgressFill').style.width = `${pct}%`;
    },

    async handlePhotoSelect(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            this.tempPhotoBase64 = await Storage.compressImage(file);
            this.updatePhotoPreviewUI();
            this.showToast('Foto siap dilampirkan');
        } catch {
            this.showToast('Gagal memproses foto');
        }
    },

    removeSelectedPhoto() {
        this.tempPhotoBase64 = '';
        document.getElementById('fotoKegiatanInput').value = '';
        this.updatePhotoPreviewUI();
    },

    updatePhotoPreviewUI() {
        const wrapper = document.getElementById('photoPreviewWrapper');
        const img = document.getElementById('photoPreviewImg');
        const btnDel = document.getElementById('btnHapusFoto');
        if (this.tempPhotoBase64) {
            img.src = this.tempPhotoBase64;
            wrapper.classList.remove('hidden');
            btnDel.classList.remove('hidden');
        } else {
            img.src = '';
            wrapper.classList.add('hidden');
            btnDel.classList.add('hidden');
        }
    },

    simpanLaporanOrtu() {
        const tanggal = document.getElementById('tanggalInput').value;
        const siswaId = this.session.studentId;
        const catatanOrtu = document.getElementById('catatanOrtuInput').value.trim();

        const logs = Storage.getLogs();
        const key = `${tanggal}_${siswaId}`;
        const existing = logs[key] || {};
        const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

        // Simpan baik habitLevels (baru) maupun array habits (kompatibilitas)
        const activeIds = Object.keys(this.habitLevels).filter(k => this.habitLevels[k] > 0);

        logs[key] = {
            habitLevels: { ...this.habitLevels },
            habits: activeIds,
            mood: this.selectedMood,
            catatanOrtu,
            photo: this.tempPhotoBase64,
            balasanGuru: existing.balasanGuru || '',
            savedAt: nowTime
        };

        Storage.saveLogs(logs);
        this.render();
        this.showToast('Laporan harian berhasil disimpan');
    },

    shareSummaryWA() {
        const student = Storage.getStudents().find(s => s.id === this.session.studentId);
        if (!student) return;
        const tanggal = this.formatTanggalIndo(document.getElementById('tanggalInput').value);
        const { points, activeCount } = this.getEntryScore({ habitLevels: this.habitLevels });
        const moodText = this.getMoodLabel(this.selectedMood) || 'Belum dipilih';
        const catatan = document.getElementById('catatanOrtuInput').value.trim();

        const rincian = CONFIG.HABITS.map((h, i) => {
            const v = this.habitLevels[h.id] || 0;
            const st = v === 2 ? '✅ Mandiri' : v === 1 ? '🤝 Dibantu' : '⬜ Belum';
            return `${i + 1}. ${h.title}: ${st}`;
        }).join('\n');

        const text = `*Laporan Harian 7 Kebiasaan — ${student.nama}*\n` +
            `Tanggal: ${tanggal}\n` +
            `Kondisi Anak: ${moodText}\n` +
            `Capaian: ${activeCount}/7 kebiasaan (${points}/14 poin)\n\n` +
            `${rincian}` +
            (catatan ? `\n\nCatatan Orang Tua: "${catatan}"` : '');

        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    },

    renderOrtuRiwayat(student) {
        const logs = Storage.getLogs();
        const entries = Object.entries(logs)
            .filter(([key]) => key.endsWith(`_${student.id}`))
            .map(([key, val]) => ({ date: key.split('_')[0], ...val }))
            .sort((a, b) => b.date.localeCompare(a.date));

        let totalPoints = 0;
        let perfectDays = 0;
        let mandiriTotalCount = 0;
        const habitPoints = {};
        CONFIG.HABITS.forEach(h => (habitPoints[h.id] = 0));

        entries.forEach(e => {
            const lvls = this.getEntryLevels(e);
            const { points, activeCount } = this.getEntryScore({ habitLevels: lvls });
            totalPoints += points;
            if (activeCount === 7) perfectDays++;

            Object.entries(lvls).forEach(([id, v]) => {
                if (habitPoints[id] !== undefined) habitPoints[id] += v;
                if (v === 2) mandiriTotalCount++;
            });
        });

        this.animateCounter(document.getElementById('ortuTotalStars'), totalPoints);
        this.animateCounter(document.getElementById('ortuTotalDays'), entries.length);
        this.animateCounter(document.getElementById('ortuPerfectDays'), perfectDays);

        // Render Papan Lencana & Bintang Prestasi
        this.renderBadgesGrid(entries.length, totalPoints, perfectDays, mandiriTotalCount, habitPoints);

        const maxHabitPts = Math.max(entries.length * 2, 1);
        const chartItems = CONFIG.HABITS.map((h, idx) => {
            const pts = habitPoints[h.id];
            const pct = entries.length ? Math.round((pts / maxHabitPts) * 100) : 0;
            return { label: `${idx + 1}. ${h.title}`, pct, valueText: `${pct}%` };
        });
        Charts.renderHorizontalBars(document.getElementById('ortuChartContainer'), chartItems);

        const feed = document.getElementById('ortuHistoryFeed');
        feed.innerHTML = '';
        if (entries.length === 0) {
            feed.innerHTML = `<p style="font-size:0.86rem; color:var(--text-sub);">Belum ada riwayat laporan tersimpan.</p>`;
            return;
        }

        entries.slice(0, 10).forEach(entry => {
            const { points, activeCount } = this.getEntryScore(entry);
            const moodTag = entry.mood ? `<span class="mood-tag-mini">${this.getMoodLabel(entry.mood)}</span>` : '';
            const item = document.createElement('div');
            item.className = 'feed-item';
            const photoHtml = entry.photo
                ? `<img src="${entry.photo}" class="feed-thumb" alt="Foto kegiatan" onclick="App.openLightbox('${entry.photo}')">`
                : '';
            const replyHtml = entry.balasanGuru
                ? `<div class="guru-reply-preview">Tanggapan Guru: ${entry.balasanGuru}</div>`
                : '';
            item.innerHTML = `
                <div class="feed-top">
                    <strong>${this.formatTanggalIndo(entry.date)}</strong>
                    <span class="status-pill ${activeCount === 7 ? 'st-done' : 'st-part'}">${activeCount}/7 (${points} poin)</span>
                </div>
                ${moodTag}
                <p class="feed-note" style="margin-top:4px;">${entry.catatanOrtu ? `"${entry.catatanOrtu}"` : '<span style="color:var(--text-sub)">Tidak ada catatan tambahan</span>'}</p>
                ${photoHtml}
                ${replyHtml}
            `;
            feed.appendChild(item);
        });
    },

    renderBadgesGrid(totalDays, totalPoints, perfectDays, mandiriCount, habitPoints) {
        const container = document.getElementById('badgesContainer');
        if (!container) return;

        const badges = [
            {
                icon: '🌟',
                title: 'Langkah Pertama',
                desc: 'Mengisi laporan harian pertama kali',
                unlocked: totalDays >= 1
            },
            {
                icon: '🚀',
                title: 'Pejuang Mandiri',
                desc: 'Melakukan kebiasaan mandiri minimal 10 kali',
                unlocked: mandiriCount >= 10
            },
            {
                icon: '🏆',
                title: 'Hari Sempurna',
                desc: 'Menyelesaikan 7/7 kebiasaan dalam sehari',
                unlocked: perfectDays >= 1
            },
            {
                icon: '🌅',
                title: 'Bintang Pagi',
                desc: 'Mengumpulkan 6+ poin Bangun Pagi',
                unlocked: (habitPoints['bangun'] || 0) >= 6
            },
            {
                icon: '👑',
                title: 'Juara 50 Poin',
                desc: 'Mengumpulkan total 50 poin kemandirian',
                unlocked: totalPoints >= 50
            },
            {
                icon: '💎',
                title: 'Keluarga Hebat',
                desc: 'Rutin melapor minimal 7 hari',
                unlocked: totalDays >= 7
            }
        ];

        container.innerHTML = badges.map(b => `
            <div class="badge-card ${b.unlocked ? 'unlocked' : 'locked'}">
                <span class="badge-icon">${b.icon}</span>
                <h4>${b.title}</h4>
                <p>${b.desc}</p>
                <span class="badge-status-tag">${b.unlocked ? 'Tercapai!' : 'Terkunci'}</span>
            </div>
        `).join('');
    },

    renderOrtuPanduan() {
        const container = document.getElementById('panduanContainer');
        container.innerHTML = '';
        CONFIG.HABITS.forEach((h, idx) => {
            const card = document.createElement('div');
            card.className = 'panduan-item stagger-item';
            card.style.setProperty('--stagger', idx);
            card.innerHTML = `<h4>${h.icon || ''} ${idx + 1}. ${h.title}</h4><p>${h.guide}</p>`;
            container.appendChild(card);
        });
    },

    // ==================== GURU ====================
    populateClassFilter() {
        const select = document.getElementById('filterKelasGuru');
        if (!select) return;
        const currentVal = select.value;
        const classes = [...new Set(Storage.getStudents().map(s => s.kelas))].sort();
        select.innerHTML = `<option value="all">Semua Kelas</option>` +
            classes.map(cls => `<option value="${cls}">${cls}</option>`).join('');
        if (classes.includes(currentVal)) select.value = currentVal;
    },

    renderGuruHarian() {
        const tanggal = document.getElementById('tanggalInput').value;
        const keyword = (document.getElementById('searchSiswaInput')?.value || '').trim().toLowerCase();
        const classFilter = document.getElementById('filterKelasGuru')?.value || 'all';
        const statusFilter = document.getElementById('filterStatusGuru')?.value || 'all';

        const students = Storage.getStudents();
        const logs = Storage.getLogs();

        let filledCount = 0;
        let unreadCount = 0;
        const tbody = document.getElementById('guruTableBody');
        tbody.innerHTML = '';

        students.forEach(s => {
            const data = logs[`${tanggal}_${s.id}`];
            const { points } = this.getEntryScore(data);
            if (data && (points > 0 || data.catatanOrtu || data.photo || data.mood)) filledCount++;
            if (data && data.catatanOrtu && !data.balasanGuru) unreadCount++;
        });

        const badge = document.getElementById('badgeUnreadGuru');
        badge.textContent = unreadCount;
        badge.classList.toggle('hidden', unreadCount === 0);

        const filtered = students.filter(s => {
            const data = logs[`${tanggal}_${s.id}`];
            const { points } = this.getEntryScore(data);
            const hasReported = data && (points > 0 || data.catatanOrtu || data.photo || data.mood);
            const hasUnreadNote = data && data.catatanOrtu && !data.balasanGuru;

            const matchSearch = s.nama.toLowerCase().includes(keyword) ||
                s.kelas.toLowerCase().includes(keyword) ||
                (s.kategori || '').toLowerCase().includes(keyword);

            const matchClass = classFilter === 'all' || s.kelas === classFilter;

            let matchStatus = true;
            if (statusFilter === 'sudah') matchStatus = Boolean(hasReported);
            else if (statusFilter === 'belum') matchStatus = !hasReported;
            else if (statusFilter === 'unread') matchStatus = Boolean(hasUnreadNote);

            return matchSearch && matchClass && matchStatus;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-sub); padding:20px;">Tidak ada data siswa yang cocok dengan filter.</td></tr>`;
        }

        filtered.forEach((s, rowIdx) => {
            const data = logs[`${tanggal}_${s.id}`];
            const lvls = this.getEntryLevels(data);
            const { points, activeCount } = this.getEntryScore({ habitLevels: lvls });
            const hasReported = data && (points > 0 || data.catatanOrtu || data.photo || data.mood);
            const hasUnreadNote = data && data.catatanOrtu && !data.balasanGuru;

            let pill = `<span class="status-pill st-none">Belum</span>`;
            if (hasReported) {
                pill = activeCount === 7
                    ? `<span class="status-pill st-done">Lengkap</span>`
                    : `<span class="status-pill st-part">Sebagian</span>`;
            }

            const moodBadge = data?.mood
                ? `<div><span class="mood-tag-mini">${this.getMoodLabel(data.mood)}</span></div>`
                : '';

            const miniHtml = CONFIG.HABITS.map((h, idx) => {
                const v = lvls[h.id] || 0;
                const cls = v === 2 ? 'done' : v === 1 ? 'assisted' : '';
                const stText = v === 2 ? 'Mandiri' : v === 1 ? 'Dibantu' : 'Belum';
                return `<span class="mini-box ${cls}" title="${idx + 1}. ${h.title} (${stText})">${idx + 1}</span>`;
            }).join('');

            const noteHtml = data?.catatanOrtu
                ? `"${data.catatanOrtu}"`
                : '<span style="color:var(--text-sub)">Tidak ada catatan</span>';

            const photoBtn = data?.photo
                ? `<div style="margin-top:6px;"><button type="button" class="btn-glass-subtle" style="padding:3px 9px; font-size:0.74rem;" onclick="App.openLightbox('${data.photo}')">Lihat Foto Bukti</button></div>`
                : '';

            const replyHtml = data?.balasanGuru
                ? `<div class="guru-reply-preview">Tanggapan Anda: ${data.balasanGuru}</div>`
                : '';

            const waBtn = (!hasReported && s.wa)
                ? `<button type="button" class="btn-glass-subtle" title="Ingatkan via WhatsApp" onclick="App.remindViaWA('${s.id}')">Ingatkan WA</button>`
                : '';

            const tr = document.createElement('tr');
            tr.style.setProperty('--row-idx', rowIdx);
            tr.innerHTML = `
                <td class="student-cell">
                    <strong>${s.nama}</strong>
                    <span>${s.kelas} &bull; ${s.kategori || 'SLB'}</span>
                </td>
                <td data-label="Status"><div>${pill}${moodBadge}</div></td>
                <td data-label="Kemandirian">
                    <div>
                        <div class="mini-habits">${miniHtml}</div>
                        <span class="score-caption">${points}/14 poin (${activeCount}/7 aktif)</span>
                    </div>
                </td>
                <td data-label="Catatan" class="note-block-mobile">${noteHtml}${photoBtn}${replyHtml}</td>
                <td>
                    <div class="action-stack">
                        ${waBtn}
                        <button type="button" class="btn-reply-glass" onclick="App.bukaModalTanggapan('${s.id}')">
                            Tanggapi ${hasUnreadNote ? '<span class="unread-dot" title="Catatan baru belum dibalas"></span>' : ''}
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });

        this.animateCounter(document.getElementById('statTotalSiswa'), students.length);
        this.animateCounter(document.getElementById('statSudahLapor'), filledCount);
        this.animateCounter(document.getElementById('statBelumLapor'), students.length - filledCount);
    },

    remindViaWA(siswaId) {
        const student = Storage.getStudents().find(s => s.id === siswaId);
        const profile = Storage.getTeacherProfile();
        const tanggal = this.formatTanggalIndo(document.getElementById('tanggalInput').value);
        if (!student?.wa) return;
        const msg = encodeURIComponent(
            `Assalamu'alaikum / Selamat pagi Ayah/Bunda ${student.nama}. Mohon berkenan mengisi Buku Penghubung 7 Kebiasaan Baik untuk tanggal ${tanggal}. Terima kasih - ${profile.namaGuru} (${profile.schoolName}).`
        );
        window.open(`https://wa.me/${student.wa}?text=${msg}`, '_blank');
    },

    getLast7DatesISO(baseDateStr) {
        const [y, m, d] = baseDateStr.split('-').map(Number);
        const base = new Date(y, m - 1, d);
        const arr = [];
        for (let i = 6; i >= 0; i--) {
            const dt = new Date(base);
            dt.setDate(base.getDate() - i);
            arr.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`);
        }
        return arr;
    },

    renderGuruMingguan() {
        const baseDateStr = document.getElementById('tanggalInput').value;
        const dates = this.getLast7DatesISO(baseDateStr);
        const students = Storage.getStudents();
        const logs = Storage.getLogs();

        document.getElementById('weeklyRangeLabel').textContent =
            `Periode: ${this.formatTanggalIndo(dates[0])} s/d ${this.formatTanggalIndo(dates[6])}`;

        const tbody = document.getElementById('guruWeeklyTableBody');
        tbody.innerHTML = '';
        const chartData = [];

        students.forEach((s, rowIdx) => {
            let daysReported = 0;
            let totalPoints = 0;

            dates.forEach(dStr => {
                const entry = logs[`${dStr}_${s.id}`];
                const { points } = this.getEntryScore(entry);
                if (entry && (points > 0 || entry.catatanOrtu || entry.mood)) {
                    daysReported++;
                    totalPoints += points;
                }
            });

            const pct = Math.round((totalPoints / 98) * 100);
            chartData.push({ label: s.nama, pct, valueText: `${totalPoints}/98` });

            const avg = (totalPoints / 7).toFixed(1);
            let badge = `<span class="status-pill st-none">Perlu Pendampingan</span>`;
            if (totalPoints >= 75) badge = `<span class="status-pill st-done">Mandiri Sangat Baik</span>`;
            else if (totalPoints >= 40) badge = `<span class="status-pill st-part">Berkembang Baik</span>`;

            const tr = document.createElement('tr');
            tr.style.setProperty('--row-idx', rowIdx);
            tr.innerHTML = `
                <td class="student-cell"><strong>${s.nama}</strong><span>${s.kelas}</span></td>
                <td data-label="Hari Lapor"><strong>${daysReported}</strong> / 7 hari</td>
                <td data-label="Skor Kemandirian"><strong>${totalPoints}</strong> / 98 poin</td>
                <td data-label="Rata-rata">${avg} poin/hari</td>
                <td data-label="Predikat">${badge}</td>
            `;
            tbody.appendChild(tr);
        });

        Charts.renderHorizontalBars(document.getElementById('guruWeeklyChart'), chartData);
    },

    renderGuruSiswa() {
        const profile = Storage.getTeacherProfile();
        document.getElementById('teacherProfileSummary').textContent =
            `${profile.schoolName} • Wali: ${profile.namaGuru} • Kepsek: ${profile.namaKepsek}`;

        const keyword = (document.getElementById('searchDataSiswaInput')?.value || '').trim().toLowerCase();
        const students = Storage.getStudents().filter(s =>
            s.nama.toLowerCase().includes(keyword) ||
            s.kelas.toLowerCase().includes(keyword) ||
            (s.kategori || '').toLowerCase().includes(keyword) ||
            s.username.toLowerCase().includes(keyword)
        );

        const tbody = document.getElementById('guruStudentsTableBody');
        tbody.innerHTML = '';

        if (students.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-sub); padding:20px;">Data siswa tidak ditemukan.</td></tr>`;
            return;
        }

        students.forEach((s, rowIdx) => {
            const tr = document.createElement('tr');
            tr.style.setProperty('--row-idx', rowIdx);
            tr.innerHTML = `
                <td class="student-cell">
                    <strong>${s.nama}</strong>
                    <span>${s.kategori || 'SLB'}</span>
                </td>
                <td data-label="Kelas">${s.kelas}</td>
                <td data-label="Akun Ortu"><code>${s.username}</code> / <code>${s.password}</code></td>
                <td data-label="WhatsApp">${s.wa || '-'}</td>
                <td>
                    <div class="action-stack">
                        <button type="button" class="btn-glass-subtle" onclick="App.openStudentModal('${s.id}')">Edit</button>
                        <button type="button" class="btn-glass-accent" onclick="Report.printStudentReport('${s.id}')">Rapor</button>
                        <button type="button" class="btn-glass-danger" onclick="App.hapusSiswa('${s.id}', '${s.nama}')">Hapus</button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    },

    hapusSiswa(id, nama) {
        if (!confirm(`Hapus data siswa ${nama} beserta akun orang tuanya?`)) return;
        const updated = Storage.getStudents().filter(s => s.id !== id);
        Storage.saveStudents(updated);
        this.populateClassFilter();
        this.renderGuruSiswa();
        this.showToast('Data siswa dihapus');
    },

    // Modals
    toggleModal(modalId, show) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        modal.classList.toggle('is-open', show);
        modal.setAttribute('aria-hidden', !show);
    },

    closeModalBackdrop(event, modalId) {
        if (event.target.id === modalId) this.toggleModal(modalId, false);
    },

    openLightbox(src) {
        if (!src) return;
        document.getElementById('lightboxImg').src = src;
        this.toggleModal('modalLightbox', true);
    },

    openStudentModal(editId = '') {
        const isEdit = Boolean(editId);
        document.getElementById('editStudentId').value = editId;
        document.getElementById('studentModalTag').textContent = isEdit ? 'Edit Data' : 'Data Baru';
        document.getElementById('studentModalTitle').textContent = isEdit
            ? 'Edit Profil Siswa & Akun'
            : 'Tambah Siswa & Akun Orang Tua';

        if (isEdit) {
            const s = Storage.getStudents().find(item => item.id === editId);
            if (!s) return;
            document.getElementById('newNama').value = s.nama;
            document.getElementById('newKelas').value = s.kelas;
            document.getElementById('newKategori').value = s.kategori || 'Hambatan Pendengaran';
            document.getElementById('newWa').value = s.wa || '';
            document.getElementById('newUser').value = s.username;
            document.getElementById('newPass').value = s.password;
        } else {
            document.getElementById('newNama').value = '';
            document.getElementById('newKelas').value = '';
            document.getElementById('newWa').value = '';
            document.getElementById('newUser').value = '';
            document.getElementById('newPass').value = '';
        }

        this.toggleModal('modalSiswa', true);
    },

    simpanDataSiswa(e) {
        e.preventDefault();
        const editId = document.getElementById('editStudentId').value;
        const nama = document.getElementById('newNama').value.trim();
        const kelas = document.getElementById('newKelas').value.trim();
        const kategori = document.getElementById('newKategori').value;
        const wa = document.getElementById('newWa').value.trim().replace(/[^0-9]/g, '');
        const username = document.getElementById('newUser').value.trim().toLowerCase();
        const password = document.getElementById('newPass').value.trim();

        const students = Storage.getStudents();
        const duplicateUser = username === CONFIG.TEACHER_ACCOUNT.username ||
            students.some(s => s.username.toLowerCase() === username && s.id !== editId);

        if (duplicateUser) {
            alert('Username sudah dipakai akun lain, silakan pilih username berbeda.');
            return;
        }

        if (editId) {
            const idx = students.findIndex(s => s.id === editId);
            if (idx !== -1) {
                students[idx] = { ...students[idx], nama, kelas, kategori, wa, username, password };
            }
        } else {
            students.push({
                id: 'S' + String(Date.now()).slice(-4),
                nama, kelas, kategori, wa, username, password
            });
        }

        Storage.saveStudents(students);
        this.populateClassFilter();
        this.toggleModal('modalSiswa', false);
        this.render();
        this.showToast(editId ? 'Data siswa berhasil diperbarui' : 'Siswa baru berhasil ditambahkan');
    },

    openTeacherProfileModal() {
        const profile = Storage.getTeacherProfile();
        document.getElementById('profSchoolName').value = profile.schoolName;
        document.getElementById('profTeacherName').value = profile.namaGuru;
        document.getElementById('profTeacherNip').value = profile.nipGuru || '';
        document.getElementById('profPrincipalName').value = profile.namaKepsek;
        this.toggleModal('modalProfilGuru', true);
    },

    saveTeacherProfile(e) {
        e.preventDefault();
        const profile = {
            schoolName: document.getElementById('profSchoolName').value.trim(),
            namaGuru: document.getElementById('profTeacherName').value.trim(),
            nipGuru: document.getElementById('profTeacherNip').value.trim(),
            namaKepsek: document.getElementById('profPrincipalName').value.trim()
        };
        Storage.saveTeacherProfile(profile);
        this.applySchoolBranding();
        this.toggleModal('modalProfilGuru', false);
        this.render();
        this.showToast('Profil guru & kop rapor diperbarui');
    },

    bukaModalTanggapan(siswaId) {
        const tanggal = document.getElementById('tanggalInput').value;
        const student = Storage.getStudents().find(s => s.id === siswaId);
        if (!student) return;

        const data = Storage.getLogs()[`${tanggal}_${siswaId}`] || {};
        document.getElementById('replyTargetStudentId').value = siswaId;
        document.getElementById('replyModalStudentName').textContent = `${student.nama} (${student.kelas})`;

        const moodEl = document.getElementById('replyModalMoodBadge');
        if (data.mood) {
            moodEl.innerHTML = `<span class="mood-tag-mini">${this.getMoodLabel(data.mood)}</span>`;
            moodEl.classList.remove('hidden');
        } else {
            moodEl.classList.add('hidden');
        }

        document.getElementById('replyModalParentNote').textContent = data.catatanOrtu
            ? `"${data.catatanOrtu}"`
            : 'Orang tua belum menulis catatan khusus hari ini.';
        document.getElementById('replyTextarea').value = data.balasanGuru || '';

        const photoBox = document.getElementById('replyModalPhotoBox');
        const photoImg = document.getElementById('replyModalPhotoImg');
        if (data.photo) {
            photoImg.src = data.photo;
            photoBox.classList.remove('hidden');
        } else {
            photoBox.classList.add('hidden');
        }

        this.toggleModal('modalTanggapan', true);
        setTimeout(() => document.getElementById('replyTextarea').focus(), 140);
    },

    insertQuickReply(text) {
        const textarea = document.getElementById('replyTextarea');
        textarea.value = text;
        textarea.focus();
    },

    simpanTanggapanModal(e) {
        e.preventDefault();
        const tanggal = document.getElementById('tanggalInput').value;
        const siswaId = document.getElementById('replyTargetStudentId').value;
        const replyText = document.getElementById('replyTextarea').value.trim();

        const logs = Storage.getLogs();
        const key = `${tanggal}_${siswaId}`;
        if (!logs[key]) logs[key] = { habitLevels: {}, habits: [], catatanOrtu: '', balasanGuru: replyText };
        else logs[key].balasanGuru = replyText;

        Storage.saveLogs(logs);
        this.toggleModal('modalTanggapan', false);
        this.renderGuruHarian();
        this.showToast('Tanggapan guru tersimpan');
    },

    async handleRestoreBackup(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            await Storage.importBackupJSON(file);
            this.populateClassFilter();
            this.applySchoolBranding();
            this.render();
            this.showToast('Data backup berhasil dipulihkan');
        } catch (err) {
            alert(err.message);
        }
        event.target.value = '';
    },

    exportCSV() {
        const tanggal = document.getElementById('tanggalInput').value;
        const students = Storage.getStudents();
        const logs = Storage.getLogs();
        let csv = 'Tanggal,Nama Siswa,Kelas,Kekhususan,Kondisi Anak,Skor Kemandirian,Rincian,Catatan Orang Tua,Tanggapan Guru\n';

        students.forEach(s => {
            const data = logs[`${tanggal}_${s.id}`] || {};
            const lvls = this.getEntryLevels(data);
            const { points } = this.getEntryScore({ habitLevels: lvls });
            const moodStr = this.getMoodLabel(data.mood) || '-';
            const detail = CONFIG.HABITS.map(h => {
                const v = lvls[h.id] || 0;
                return `${h.title} (${v === 2 ? 'Mandiri' : v === 1 ? 'Dibantu' : 'Belum'})`;
            }).join('; ');

            csv += `"${tanggal}","${s.nama}","${s.kelas}","${s.kategori || ''}","${moodStr}","${points}/14","${detail}","${data.catatanOrtu || ''}","${data.balasanGuru || ''}"\n`;
        });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        link.download = `Rekap_Harian_SLB_Karya_Asih_${tanggal}.csv`;
        link.click();
    },

    exportWeeklyCSV() {
        const baseDateStr = document.getElementById('tanggalInput').value;
        const dates = this.getLast7DatesISO(baseDateStr);
        const students = Storage.getStudents();
        const logs = Storage.getLogs();
        let csv = 'Periode,Nama Siswa,Kelas,Hari Melapor (dari 7),Total Poin Kemandirian (dari 98),Rata-rata Harian\n';

        students.forEach(s => {
            let daysReported = 0;
            let totalPoints = 0;
            dates.forEach(dStr => {
                const entry = logs[`${dStr}_${s.id}`];
                const { points } = this.getEntryScore(entry);
                if (entry && (points > 0 || entry.catatanOrtu || entry.mood)) {
                    daysReported++;
                    totalPoints += points;
                }
            });
            csv += `"${dates[0]} s/d ${dates[6]}","${s.nama}","${s.kelas}","${daysReported}/7","${totalPoints}/98","${(totalPoints / 7).toFixed(1)}"\n`;
        });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        link.download = `Rekap_Mingguan_SLB_Karya_Asih_${baseDateStr}.csv`;
        link.click();
    },

    showToast(msg) {
        const toast = document.getElementById('toast');
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2200);
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());