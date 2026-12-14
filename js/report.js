const Report = {
    // Mendukung format baru (habitLevels: { bangun: 2, ibadah: 1 }) maupun format lama (habits: ['bangun'])
    extractLevels(entry) {
        if (!entry) return {};
        if (entry.habitLevels && typeof entry.habitLevels === 'object') {
            return entry.habitLevels;
        }
        const map = {};
        (entry.habits || []).forEach(id => {
            map[id] = 2;
        });
        return map;
    },

    printStudentReport(targetStudentId = null) {
        const session = Storage.getSession();
        const studentId = targetStudentId || session?.studentId;
        const student = Storage.getStudents().find(s => s.id === studentId);
        if (!student) return;

        const profile = Storage.getTeacherProfile();
        const logs = Storage.getLogs();
        const entries = Object.entries(logs)
            .filter(([key]) => key.endsWith(`_${student.id}`))
            .map(([key, val]) => ({ date: key.split('_')[0], ...val }))
            .sort((a, b) => a.date.localeCompare(b.date));

        const totalDays = entries.length;
        const habitStats = CONFIG.HABITS.map((h, idx) => {
            let mandiriDays = 0;
            let dibantuDays = 0;
            let totalPts = 0;

            entries.forEach(e => {
                const lvls = this.extractLevels(e);
                const val = lvls[h.id] || 0;
                if (val === 2) mandiriDays++;
                else if (val === 1) dibantuDays++;
                totalPts += val;
            });

            const maxPts = Math.max(totalDays * 2, 1);
            const pct = totalDays ? Math.round((totalPts / maxPts) * 100) : 0;

            let predikat = 'Belum Ada Data';
            if (totalDays > 0) {
                if (pct >= 80) predikat = 'Mandiri Membudaya';
                else if (pct >= 50) predikat = 'Berkembang (Mulai Mandiri)';
                else predikat = 'Perlu Pendampingan Bertahap';
            }

            return {
                no: idx + 1,
                title: h.title,
                mandiriDays,
                dibantuDays,
                pct,
                predikat
            };
        });

        const latestReplies = entries
            .filter(e => e.balasanGuru)
            .slice(-3)
            .map(e => `<li><strong>${e.date}:</strong> ${e.balasanGuru}</li>`)
            .join('');

        const todayIndo = new Date().toLocaleDateString('id-ID', {
            day: 'numeric', month: 'long', year: 'numeric'
        });

        const nipLine = profile.nipGuru ? `<br><span style="font-size:9.5pt;">NIP. ${profile.nipGuru}</span>` : '';

        const printArea = document.getElementById('printReportArea');
        printArea.innerHTML = `
            <div class="rapor-sheet">
                <div class="rapor-kop">
                    <h2>${profile.schoolName.toUpperCase()}</h2>
                    <p>LAPORAN PERKEMBANGAN KEMANDIRIAN &amp; KARAKTER — 7 KEBIASAAN ANAK INDONESIA HEBAT</p>
                </div>

                <table class="rapor-meta">
                    <tr>
                        <td width="160">Nama Peserta Didik</td>
                        <td>: <strong>${student.nama}</strong></td>
                        <td width="150">Total Hari Pantauan</td>
                        <td>: ${totalDays} Hari</td>
                    </tr>
                    <tr>
                        <td>Kelas / Jenjang</td>
                        <td>: ${student.kelas}</td>
                        <td>Tanggal Cetak</td>
                        <td>: ${todayIndo}</td>
                    </tr>
                    <tr>
                        <td>Program Kekhususan</td>
                        <td colspan="3">: ${student.kategori || '-'}</td>
                    </tr>
                </table>

                <table class="rapor-table">
                    <thead>
                        <tr>
                            <th width="36" style="text-align:center;">No</th>
                            <th>Aspek 7 Kebiasaan Baik</th>
                            <th width="90" style="text-align:center;">Mandiri</th>
                            <th width="90" style="text-align:center;">Dibantu</th>
                            <th width="75" style="text-align:center;">Skor</th>
                            <th width="180">Keterangan Perkembangan</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${habitStats.map(st => `
                            <tr>
                                <td style="text-align:center;">${st.no}</td>
                                <td>${st.title}</td>
                                <td style="text-align:center;">${st.mandiriDays} hari</td>
                                <td style="text-align:center;">${st.dibantuDays} hari</td>
                                <td style="text-align:center;">${st.pct}%</td>
                                <td>${st.predikat}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div style="font-size:10.5pt; margin-bottom: 12px;">
                    <strong>Catatan Evaluasi Guru Wali Kelas:</strong>
                    <ul style="margin-left:18px; margin-top:4px;">
                        ${latestReplies || '<li>Terus pertahankan sinergi pembiasaan kemandirian positif antara sekolah dan keluarga di rumah.</li>'}
                    </ul>
                </div>

                <div class="rapor-signs">
                    <div>
                        <p>Mengetahui,<br>Kepala ${profile.schoolName}</p>
                        <div class="rapor-sign-space"></div>
                        <p><strong><u>${profile.namaKepsek}</u></strong></p>
                    </div>
                    <div>
                        <p>Orang Tua / Wali Murid</p>
                        <div class="rapor-sign-space" style="height:82px;"></div>
                        <p>( ........................................ )</p>
                    </div>
                    <div>
                        <p>Guru Wali Kelas</p>
                        <div class="rapor-sign-space" style="height:82px;"></div>
                        <p><strong><u>${profile.namaGuru}</u></strong>${nipLine}</p>
                    </div>
                </div>
            </div>
        `;

        window.print();
    }
};