const Storage = {
    PROFILE_KEY: 'slb_teacher_profile_v2',
    READABLE_KEY: 'slb_readable_v2',

    init() {
        const existing = this.getStudents();
        if (!existing || existing.length === 0) {
            this.saveStudents(CONFIG.DEFAULT_STUDENTS);
        }
    },

    getStudents() {
        try {
            return JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.STUDENTS)) || [];
        } catch {
            return [];
        }
    },

    saveStudents(students) {
        localStorage.setItem(CONFIG.STORAGE_KEYS.STUDENTS, JSON.stringify(students));
    },

    getTeacherProfile() {
        try {
            const saved = JSON.parse(localStorage.getItem(this.PROFILE_KEY));
            return {
                schoolName: saved?.schoolName || CONFIG.SCHOOL_NAME,
                namaGuru: saved?.namaGuru || CONFIG.TEACHER_ACCOUNT.namaGuru,
                nipGuru: saved?.nipGuru ?? CONFIG.TEACHER_ACCOUNT.nipGuru,
                namaKepsek: saved?.namaKepsek || CONFIG.TEACHER_ACCOUNT.namaKepsek
            };
        } catch {
            return {
                schoolName: CONFIG.SCHOOL_NAME,
                namaGuru: CONFIG.TEACHER_ACCOUNT.namaGuru,
                nipGuru: CONFIG.TEACHER_ACCOUNT.nipGuru,
                namaKepsek: CONFIG.TEACHER_ACCOUNT.namaKepsek
            };
        }
    },

    saveTeacherProfile(profile) {
        localStorage.setItem(this.PROFILE_KEY, JSON.stringify(profile));
    },

    getLogs() {
        try {
            return JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.LOGS)) || {};
        } catch {
            return {};
        }
    },

    saveLogs(logs) {
        localStorage.setItem(CONFIG.STORAGE_KEYS.LOGS, JSON.stringify(logs));
    },

    getSession() {
        try {
            return JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.SESSION));
        } catch {
            return null;
        }
    },

    saveSession(session) {
        localStorage.setItem(CONFIG.STORAGE_KEYS.SESSION, JSON.stringify(session));
    },

    clearSession() {
        localStorage.removeItem(CONFIG.STORAGE_KEYS.SESSION);
    },

    compressImage(file, maxWidth = 640, quality = 0.68) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => {
                const img = new Image();
                img.onload = () => {
                    const scale = Math.min(1, maxWidth / img.width);
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    exportBackupJSON() {
        const payload = {
            app: 'SLB Karya Asih - 7 Kebiasaan',
            exportedAt: new Date().toISOString(),
            profile: this.getTeacherProfile(),
            students: this.getStudents(),
            logs: this.getLogs()
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Backup_SLB_Karya_Asih_${new Date().toISOString().split('T')[0]}.json`;
        link.click();
    },

    importBackupJSON(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => {
                try {
                    const data = JSON.parse(e.target.result);
                    if (!Array.isArray(data.students) || typeof data.logs !== 'object') {
                        throw new Error('Format file backup tidak valid.');
                    }
                    this.saveStudents(data.students);
                    this.saveLogs(data.logs);
                    if (data.profile) this.saveTeacherProfile(data.profile);
                    resolve();
                } catch (err) {
                    reject(err);
                }
            };
            reader.readAsText(file);
        });
    }
};