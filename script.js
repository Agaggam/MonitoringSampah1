// --- KONFIGURASI API ---
const URL_SCRIPT = "https://script.google.com/macros/s/AKfycbzs3xFD2U2REsEq18Kb0UDq0emmOdwa-Ha_B6zwHQn5uAKZOBK_MLqyCGyPyHPhoR1mpg/exec";

// --- VARIABEL NOTIFIKASI ---
let hasNotified = false; 

// --- CHART JS SETUP (DIPINDAH KE ATAS BIAR TIDAK ERROR) ---
const ctx = document.getElementById('myChart').getContext('2d');
let gradient = ctx.createLinearGradient(0, 0, 0, 400);
gradient.addColorStop(0, 'rgba(255, 127, 80, 0.5)');
gradient.addColorStop(1, 'rgba(0,0,0,0)');

// Kita buat Chart-nya DULUAN sebelum dipanggil fungsi lain
const myChart = new Chart(ctx, {
    type: 'line',
    data: {
        labels: [],
        datasets: [{
            label: 'Kapasitas (%)',
            data: [],
            borderColor: '#FF7F50',
            backgroundColor: gradient,
            borderWidth: 3,
            fill: true,
            tension: 0.4,
            pointRadius: 3,
            pointBackgroundColor: '#FF7F50'
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            y: { beginAtZero: true, max: 100, grid: { color: 'rgba(0,0,0,0.05)' } },
            x: { grid: { display: false } }
        },
        plugins: { legend: { display: false } }
    }
});

// --- FUNGSI UPDATE WARNA CHART ---
function updateChartColor(theme) {
    // Sekarang aman dipanggil karena myChart sudah ada di atas
    const color = theme === 'dark' ? '#FFB74D' : '#FF7F50';
    myChart.data.datasets[0].borderColor = color;
    myChart.data.datasets[0].pointBackgroundColor = color;
    myChart.options.scales.y.grid.color = theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    myChart.update();
}

// --- FUNGSI 1: IZIN & TES NOTIFIKASI ---
function requestNotificationPermission() {
    if (!("Notification" in window)) {
        alert("Browser ini tidak mendukung notifikasi.");
    } else {
        Notification.requestPermission().then(permission => {
            if (permission === "granted") {
                new Notification("Sistem Siap!", { 
                    body: "Notifikasi aktif. Anda akan diberitahu jika tong penuh.",
                    icon: "https://cdn-icons-png.flaticon.com/512/3299/3299908.png"
                });
                const audio = document.getElementById('alarm-sound');
                if(audio) audio.play().catch(e => console.log("Audio perlu interaksi user"));
            } else {
                alert("Izin ditolak. Silakan cek pengaturan browser.");
            }
        });
    }
}

// --- FUNGSI 2: KIRIM NOTIFIKASI & ALARM ---
function sendAlert(level) {
    if (Notification.permission === "granted") {
        const notif = new Notification("PERINGATAN SAMPAH!", {
            body: `Kapasitas Tong: ${level}%! Harap segera diangkut.`,
            icon: "https://cdn-icons-png.flaticon.com/512/1214/1214594.png",
            vibrate: [200, 100, 200]
        });
        notif.onclick = function() { window.focus(); notif.close(); };
    }
    
    const audio = document.getElementById('alarm-sound');
    if(audio) {
        audio.currentTime = 0;
        audio.play().catch(e => console.log("Error Audio:", e));
    }
}

// --- FUNGSI 3: TEMA DARK/LIGHT ---
function toggleTheme() {
    const html = document.documentElement;
    const icon = document.getElementById('theme-icon');
    
    if (html.getAttribute('data-theme') === 'light') {
        html.setAttribute('data-theme', 'dark');
        icon.className = 'fas fa-moon';
        localStorage.setItem('theme', 'dark');
        updateChartColor('dark');
    } else {
        html.setAttribute('data-theme', 'light');
        icon.className = 'fas fa-sun';
        localStorage.setItem('theme', 'light');
        updateChartColor('light');
    }
}

// Cek tema terakhir user (DITARUH DI BAWAH CHART SETUP AGAR TIDAK ERROR)
if (localStorage.getItem('theme') === 'dark') toggleTheme();


// --- FUNGSI UTAMA (FETCH DATA) ---
async function fetchData() {
    try {
        const response = await fetch(URL_SCRIPT + "?action=baca_semua");
        
        if (!response.ok) throw new Error("Gagal Konek: " + response.status);

        const data = await response.json();

        if (data && data.length > 0) {
            const latest = data[data.length - 1];
            
            updateDashboard(latest);
            updateChartData(data.slice(-15));
            updateTableData(data.slice(-30).reverse());
            
            document.getElementById("footer-msg").innerHTML = `<i class="fas fa-check-circle"></i> Terhubung. Update: ${new Date().toLocaleTimeString()}`;

            // Notifikasi
            if (latest.kapasitas >= 80 && !hasNotified) {
                sendAlert(latest.kapasitas);
                hasNotified = true; 
            }
            if (latest.kapasitas < 75) {
                hasNotified = false;
            }
        }
    } catch (error) {
        console.error("Gagal mengambil data:", error);
        document.getElementById("val-status").innerText = "ERROR";
        document.getElementById("val-status").className = "card-value status-bahaya";
        document.getElementById("footer-msg").innerText = "Gagal: Cek Console Browser (F12)";
    }
}

function updateDashboard(data) {
    document.getElementById("val-kapasitas").innerText = data.kapasitas + "%";
    document.getElementById("val-jarak").innerText = data.jarak;
    
    const bar = document.getElementById("progress-bar");
    bar.style.width = data.kapasitas + "%";
    
    const elStatus = document.getElementById("val-status");
    elStatus.innerText = data.status_tong;
    
    // Status Warna
    if (data.status_tong.includes("PENUH") || data.kapasitas > 80) {
        elStatus.className = "card-value status-bahaya";
        bar.style.backgroundColor = "var(--danger)";
    } else if (data.kapasitas > 50) {
        elStatus.className = "card-value status-warn";
        bar.style.backgroundColor = "var(--warning)";
    } else {
        elStatus.className = "card-value status-aman";
        bar.style.backgroundColor = "var(--success)";
    }

    // Lingkungan
    document.getElementById("val-cahaya").innerText = data.nilai_cahaya;
    const badgeWaktu = document.getElementById("badge-waktu");
    
    if(data.status_waktu == "MALAM") {
        badgeWaktu.className = "badge bg-night";
        badgeWaktu.innerHTML = '<i class="fas fa-moon"></i> MALAM';
    } else {
        badgeWaktu.className = "badge bg-yellow";
        badgeWaktu.innerHTML = '<i class="fas fa-sun"></i> SIANG';
    }

    const dateObj = new Date(data.waktu);
    document.getElementById("val-jam").innerText = dateObj.toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'});
    document.getElementById("val-tanggal").innerText = dateObj.toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'});
}

function updateChartData(history) {
    const labels = history.map(d => {
        const t = new Date(d.waktu);
        return t.getHours() + ":" + (t.getMinutes()<10?'0':'') + t.getMinutes();
    });
    myChart.data.labels = labels;
    myChart.data.datasets[0].data = history.map(d => d.kapasitas);
    myChart.update();
}

function updateTableData(history) {
    const tbody = document.querySelector("#history-table tbody");
    tbody.innerHTML = "";
    history.forEach(row => {
        const dateObj = new Date(row.waktu);
        const timeStr = dateObj.toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'});
        
        let badgeClass = "bg-green";
        if(row.status_tong.includes("PENUH")) badgeClass = "bg-red";
        else if(row.status_tong.includes("SETENGAH")) badgeClass = "bg-yellow";

        let modeIcon = row.status_waktu == "MALAM" ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
        
        const tr = `<tr><td>${timeStr}</td><td><b>${row.kapasitas}%</b></td><td><span class="badge ${badgeClass}">${row.status_tong}</span></td><td>${modeIcon}</td></tr>`;
        tbody.innerHTML += tr;
    });
}

// Jalankan
fetchData();
setInterval(fetchData, 5000);