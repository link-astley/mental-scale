// ============================================
// 主应用逻辑 — Alpine.js
// ============================================

function app() {
    return {
        darkMode: localStorage.getItem('darkMode') === 'true',
        mobileMenu: false,
        currentPage: 'home',
        currentScale: null,
        userGender: null,
        questions: [],
        answers: {},
        currentQuestionIndex: 0,
        currentPageIndex: 0,
        pageSize: 15,
        reportData: null,
        historyList: [],

        init() {
            this.loadHistory();
            this.$watch('darkMode', val => localStorage.setItem('darkMode', val));
        },

        get scalesList() { return Object.values(SCALES_META); },

        get answeredCount() {
            let count = 0;
            for (const q of this.questions) {
                if (this.answers[q.id] !== undefined && this.answers[q.id] !== null) count++;
            }
            return count;
        },

        get totalPages() { return Math.ceil(this.questions.length / this.pageSize); },
        get currentPageQuestions() {
            const start = this.currentPageIndex * this.pageSize;
            return this.questions.slice(start, start + this.pageSize);
        },

        get isMMPI() {
            return this.currentScale && (this.currentScale.id === 'mmpi' || this.currentScale.id === 'mmpi_short');
        },

        get isYBOCS() {
            return this.currentScale && this.currentScale.id === 'ybocs';
        },

        get needsGender() {
            return this.currentScale && (this.currentScale.id === 'mmpi' || this.currentScale.id === 'mmpi_short');
        },

        navigateTo(page) { this.currentPage = page; window.scrollTo({ top: 0, behavior: 'smooth' }); },
        toggleDark() { this.darkMode = !this.darkMode; },

        selectScale(scaleId) {
            this.currentScale = SCALES_META[scaleId];
            this.currentPage = 'scale-intro';
        },

        startAssessment() {
            const scaleId = this.currentScale.id;
            this.answers = {};
            this.currentQuestionIndex = 0;
            this.currentPageIndex = 0;

            if (scaleId === 'sds') this.questions = SDS_QUESTIONS;
            else if (scaleId === 'sas') this.questions = SAS_QUESTIONS;
            else if (scaleId === 'scl90') this.questions = SCL90_QUESTIONS;
            else if (scaleId === 'phq9') this.questions = PHQ9_QUESTIONS;
            else if (scaleId === 'gad7') this.questions = GAD7_QUESTIONS;
            else if (scaleId === 'ybocs') this.questions = YBOCS_QUESTIONS;
            else if (scaleId === 'ocir') this.questions = OCIR_QUESTIONS;
            else if (scaleId === 'mmpi' || scaleId === 'mmpi_short') {
                if (typeof MMPI_QUESTIONS !== 'undefined') {
                    if (scaleId === 'mmpi_short' && typeof MINI_MULT_ITEM_IDS !== 'undefined') {
                        this.questions = MINI_MULT_ITEM_IDS.map(id => MMPI_QUESTIONS.find(q => q.id === id)).filter(Boolean);
                    } else {
                        this.questions = MMPI_QUESTIONS.slice(0, 399);
                    }
                } else { alert('MMPI题库正在加载中，请稍候'); return; }
            }
            this.currentPage = 'assessment';
        },

        setAnswer(questionId, value) {
            this.answers = { ...this.answers, [questionId]: value };
            this.saveProgress();
        },

        prevPage() { if (this.currentPageIndex > 0) { this.currentPageIndex--; window.scrollTo({ top: 0, behavior: 'smooth' }); } },
        nextPage() { if (this.currentPageIndex < this.totalPages - 1) { this.currentPageIndex++; window.scrollTo({ top: 0, behavior: 'smooth' }); } },

        saveProgress() {
            if (!this.currentScale) return;
            localStorage.setItem('progress_' + this.currentScale.id, JSON.stringify({
                scaleId: this.currentScale.id, answers: this.answers,
                currentQuestionIndex: this.currentQuestionIndex, currentPageIndex: this.currentPageIndex,
                gender: this.userGender, timestamp: Date.now(),
            }));
        },

        submitAssessment() {
            if (this.answeredCount < this.questions.length) {
                const missing = this.questions.length - this.answeredCount;
                if (!confirm('还有 ' + missing + ' 题未作答，确定提交吗？')) return;
            }
            const scaleId = this.currentScale.id;
            let result;
            if (scaleId === 'sds') result = ScoringEngine.scoreSDS(this.answers);
            else if (scaleId === 'sas') result = ScoringEngine.scoreSAS(this.answers);
            else if (scaleId === 'scl90') result = ScoringEngine.scoreSCL90(this.answers);
            else if (scaleId === 'phq9') result = ScoringEngine.scorePHQ9(this.answers);
            else if (scaleId === 'gad7') result = ScoringEngine.scoreGAD7(this.answers);
            else if (scaleId === 'ybocs') result = ScoringEngine.scoreYBOCS(this.answers);
            else if (scaleId === 'ocir') result = ScoringEngine.scoreOCIR(this.answers);
            else if (scaleId === 'mmpi' || scaleId === 'mmpi_short') {
                result = ScoringEngine.scoreMMPI(this.answers, this.userGender, scaleId === 'mmpi_short' ? 71 : 399);
            }
            this.reportData = result;
            this.currentPage = 'report';
            this.saveToHistory(result);
            localStorage.removeItem('progress_' + scaleId);
            this.$nextTick(() => this.renderCharts());
        },

        // ---- 是否使用仪表盘类报告（含 gaugeConfig 的量表） ----
        get isGaugeReport() {
            return this.reportData && this.reportData.gaugeConfig;
        },

        renderCharts() {
            if (!this.reportData) return;
            if (this.reportData.gaugeConfig) this.renderGaugeChart();
            if (this.reportData.type === 'scl90') this.renderRadarChart();
            if (this.reportData.type === 'mmpi') this.renderProfileChart();
            if (this.reportData.type === 'ocir') this.renderOCIRBarChart();
        },

        renderGaugeChart() {
            const container = document.getElementById('gaugeBar');
            if (!container) return;

            const cfg = this.reportData.gaugeConfig;
            const { score, thresholds } = cfg;

            // 计算总单位和各区间占比
            const data = thresholds.map(t => t.max - t.min + 1);
            const totalUnits = data.reduce((s, v) => s + v, 0);

            // 当前所在区间
            const currentBand = thresholds.find(t => score >= t.min && score <= t.max) || thresholds[thresholds.length - 1];

            // 计算指针百分比位置
            let unitsBeforeScore = 0;
            for (const t of thresholds) {
                if (score > t.max) {
                    unitsBeforeScore += (t.max - t.min + 1);
                } else {
                    unitsBeforeScore += Math.max(0, score - t.min);
                    break;
                }
            }
            const pct = Math.max(1, Math.min(99, (unitsBeforeScore / totalUnits) * 100));

            // 构建条状图 HTML
            let html = '';
            // 分段条
            html += '<div class="gauge-bar-track">';
            let accumulated = 0;
            thresholds.forEach((t, i) => {
                const w = (data[i] / totalUnits) * 100;
                const isFirst = i === 0;
                const isLast = i === thresholds.length - 1;
                const radius = isFirst ? 'border-radius:100px 0 0 100px;' : isLast ? 'border-radius:0 100px 100px 0;' : '';
                html += '<div class="gauge-bar-segment" style="width:' + w + '%;background:' + t.color + ';' + radius + '" title="' + t.label + ' (' + t.min + '-' + t.max + ')"></div>';
                accumulated += w;
            });
            html += '</div>';

            // 指针标记
            html += '<div class="gauge-bar-needle" style="left:' + pct + '%;border-bottom-color:' + currentBand.color + '"></div>';
            html += '<div class="gauge-bar-needle-line" style="left:' + pct + '%;background:' + currentBand.color + '"></div>';

            // 标签（左端=最小值，右端=最大值）
            const globalMin = thresholds[0].min;
            const globalMax = thresholds[thresholds.length - 1].max;
            html += '<div class="gauge-bar-labels">';
            html += '<span class="gauge-bar-label-edge">' + globalMin + '</span>';
            // 区间分界标签
            thresholds.forEach((t, i) => {
                if (i < thresholds.length - 1) {
                    const pos = data.slice(0, i + 1).reduce((s, v) => s + v, 0) / totalUnits * 100;
                    html += '<span class="gauge-bar-label-tick" style="left:' + pos + '%">' + (t.max + 1) + '</span>';
                }
            });
            html += '<span class="gauge-bar-label-edge">' + globalMax + '</span>';
            html += '</div>';

            // 图例
            html += '<div class="gauge-bar-legend">';
            thresholds.forEach(t => {
                html += '<div class="gauge-bar-legend-item"><span class="gauge-bar-legend-dot" style="background:' + t.color + '"></span>' + t.label + ' (' + t.min + '-' + t.max + ')</div>';
            });
            html += '</div>';

            container.innerHTML = html;
        },

        renderRadarChart() {
            const canvas = document.getElementById('radarChart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (canvas._chart) canvas._chart.destroy();
            const factors = this.reportData.factors;
            const isDark = this.darkMode;
            canvas._chart = new Chart(ctx, {
                type: 'radar',
                data: {
                    labels: factors.map(f => f.name),
                    datasets: [{ label: '因子分', data: factors.map(f => f.score), fill: true, backgroundColor: 'rgba(52,144,252,0.15)', borderColor: '#3490fc', pointBackgroundColor: '#3490fc', pointBorderColor: '#fff', pointRadius: 5, borderWidth: 2 }]
                },
                options: {
                    responsive: true, maintainAspectRatio: true,
                    scales: { r: { beginAtZero: true, max: 5, ticks: { stepSize: 1, color: isDark ? '#9ca3af' : '#6b7280', backdropColor: 'transparent', font: { size: 11 } }, grid: { color: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }, angleLines: { color: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }, pointLabels: { font: { size: 13, weight: '500' }, color: isDark ? '#d1d5db' : '#374151' } } },
                    plugins: { legend: { display: false } },
                },
            });
        },

        renderProfileChart() {
            const canvas = document.getElementById('profileChart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (canvas._chart) canvas._chart.destroy();
            const rows = this.reportData.scaleRows;
            const data = rows.map(r => r.tScore);
            const isDark = this.darkMode;
            canvas._chart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: rows.map(r => r.code),
                    datasets: [{ label: 'T分', data, fill: false, borderColor: '#3490fc', backgroundColor: '#3490fc', pointBackgroundColor: data.map(d => d >= 60 ? '#ef4444' : '#3490fc'), pointBorderColor: '#fff', pointRadius: 6, pointHoverRadius: 8, borderWidth: 2.5, tension: 0.3 }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    scales: { y: { min: 20, max: 100, ticks: { stepSize: 10, color: isDark ? '#9ca3af' : '#6b7280', font: { size: 11 } }, grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' } }, x: { ticks: { color: isDark ? '#d1d5db' : '#374151', font: { size: 12, weight: '500' } }, grid: { display: false } } },
                    plugins: { legend: { display: false } },
                },
                plugins: [{ id: 'warningLine', afterDraw(chart) { const yScale = chart.scales.y; const y60 = yScale.getPixelForValue(60); const c = chart.ctx; c.save(); c.beginPath(); c.setLineDash([6,4]); c.strokeStyle = '#ef4444'; c.lineWidth = 1.5; c.moveTo(chart.chartArea.left, y60); c.lineTo(chart.chartArea.right, y60); c.stroke(); c.setLineDash([]); c.font = '11px Inter, sans-serif'; c.fillStyle = '#ef4444'; c.textAlign = 'right'; c.fillText('T=60', chart.chartArea.right, y60 - 5); c.restore(); } }]
            });
        },

        renderOCIRBarChart() {
            const canvas = document.getElementById('ocirBarChart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (canvas._chart) canvas._chart.destroy();
            const factors = this.reportData.factors;
            const isDark = this.darkMode;
            canvas._chart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: factors.map(f => f.name),
                    datasets: [{ label: '维度得分', data: factors.map(f => f.score), backgroundColor: factors.map(f => f.score >= 5 ? 'rgba(239,68,68,0.7)' : 'rgba(52,144,252,0.6)'), borderRadius: 8, barPercentage: 0.6 }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    scales: { y: { min: 0, max: 12, ticks: { stepSize: 3, color: isDark ? '#9ca3af' : '#6b7280' }, grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' } }, x: { ticks: { color: isDark ? '#d1d5db' : '#374151', font: { size: 13, weight: '500' } }, grid: { display: false } } },
                    plugins: { legend: { display: false } },
                },
            });
        },

        saveToHistory(result) {
            const list = JSON.parse(localStorage.getItem('assessment_history') || '[]');
            list.unshift(result);
            if (list.length > 50) list.pop();
            localStorage.setItem('assessment_history', JSON.stringify(list));
            this.historyList = list;
        },
        loadHistory() { this.historyList = JSON.parse(localStorage.getItem('assessment_history') || '[]'); },
        viewHistoryReport(index) {
            this.reportData = this.historyList[index];
            this.currentPage = 'report';
            this.$nextTick(() => this.renderCharts());
        },

        // ---- 保存报告为图片 ----
        saveReportAsImage() {
            const el = document.getElementById('reportCapture');
            if (!el) return;

            // 临时隐藏操作按钮区域
            const btnArea = el.querySelector('.mt-8.flex.flex-col');
            if (btnArea) btnArea.style.display = 'none';

            const isDark = this.darkMode;

            html2canvas(el, {
                scale: 2,
                useCORS: true,
                backgroundColor: isDark ? '#030712' : '#f9fafb',
                logging: false,
                onclone: function(doc) {
                    // 确保克隆的文档里暗色模式样式正确应用
                    if (isDark) {
                        doc.documentElement.classList.add('dark');
                    }
                }
            }).then(canvas => {
                // 恢复按钮
                if (btnArea) btnArea.style.display = '';

                // 下载图片
                const link = document.createElement('a');
                const scaleName = this.reportData.scaleName || '测评报告';
                const date = new Date().toISOString().slice(0, 10);
                link.download = scaleName + '_' + date + '.png';
                link.href = canvas.toDataURL('image/png');
                link.click();
            }).catch(err => {
                if (btnArea) btnArea.style.display = '';
                console.error('截图失败:', err);
                alert('保存失败，请尝试截屏保存');
            });
        },
    };
}
