// ============================================
// 计分引擎 — 全量表
// ============================================

const ScoringEngine = {

    // ==========================================
    // 通用：逐条分析辅助方法
    // ==========================================
    _analyzeItems(answers, questions, options, reverseItems, scaleType) {
        const highItems = []; // 得分≥3的条目（4分制为3-4，5分制为4-5）
        const threshold = options.length >= 5 ? 4 : 3;
        for (const q of questions) {
            let val = answers[q.id];
            if (val === undefined || val === null) continue;
            // 反向计分题：用户选的是原始值，但展示原始选项文本
            const isReverse = reverseItems.includes(q.id);
            const displayVal = val; // 用户实际选的值
            const scoredVal = isReverse ? (options.length + 1 - val) : val;
            if (scoredVal >= threshold) {
                highItems.push({
                    id: q.id,
                    text: q.text,
                    selected: options[displayVal - 1],
                    score: scoredVal,
                    isReverse,
                });
            }
        }
        return highItems;
    },

    _buildItemAnalysisHtml(highItems, label) {
        if (highItems.length === 0) return '';
        let html = '<div class="mt-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-900/40">';
        html += '<h4 class="font-semibold text-gray-800 dark:text-gray-200 mb-3">' + label + '</h4>';
        html += '<div class="space-y-2">';
        for (const item of highItems) {
            html += '<div class="flex items-start gap-2 text-sm">';
            html += '<span class="text-red-500 font-medium flex-shrink-0">第' + item.id + '题</span>';
            html += '<span class="text-gray-700 dark:text-gray-300">"' + item.text + '" — 你选择了<strong class="text-red-600 dark:text-red-400">"' + item.selected + '"</strong>';
            if (item.isReverse) html += ' <span class="text-xs text-gray-400">(反向计分)</span>';
            html += '</span></div>';
        }
        html += '</div></div>';
        return html;
    },

    // ==========================================
    // SDS 抑郁自评
    // ==========================================
    scoreSDS(answers) {
        const reverseItems = SCALES_META.sds.reverseItems;
        let rawTotal = 0;
        for (let i = 1; i <= 20; i++) {
            let val = answers[i] || 1;
            if (reverseItems.includes(i)) val = 5 - val;
            rawTotal += val;
        }
        const standardScore = Math.floor(rawTotal * 1.25);
        let severity, severityLabel, severityColor;
        if (standardScore < 53) {
            severity = 'normal'; severityLabel = '正常范围'; severityColor = 'bg-calm-100 text-calm-700 dark:bg-calm-900/30 dark:text-calm-300';
        } else if (standardScore <= 62) {
            severity = 'mild'; severityLabel = '轻度抑郁'; severityColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
        } else if (standardScore <= 72) {
            severity = 'moderate'; severityLabel = '中度抑郁'; severityColor = 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
        } else {
            severity = 'severe'; severityLabel = '重度抑郁'; severityColor = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
        }

        // 逐条分析
        const highItems = this._analyzeItems(answers, SDS_QUESTIONS, SCALES_META.sds.options, reverseItems, 'sds');

        let interpretation = '';
        if (severity === 'normal') {
            interpretation = '<p>你的 SDS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>正常范围</strong>（<53分），表明近一周内没有明显的抑郁症状。</p>';
        } else if (severity === 'mild') {
            interpretation = '<p>你的 SDS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>轻度抑郁</strong>范围（53~62分）。</p><p>你可能在近期感到情绪低落、兴趣减退或轻度疲倦。这些感受在面对压力时较为常见，但如果持续超过两周，建议关注自身状态，适当寻求支持。</p>';
        } else if (severity === 'moderate') {
            interpretation = '<p>你的 SDS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>中度抑郁</strong>范围（63~72分）。</p><p>你可能正经历较为明显的情绪困扰，包括持续的低落情绪、精力下降、睡眠或食欲改变等。建议认真对待当前状态，考虑寻求专业心理咨询师的帮助。</p>';
        } else {
            interpretation = '<p>你的 SDS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>重度抑郁</strong>范围（≥73分）。</p><p>这表明你可能正经历严重的情绪困扰。<strong>强烈建议尽快寻求专业精神科医生或心理咨询师的帮助。</strong></p><p>如果你有伤害自己的想法，请立即拨打24小时心理援助热线：<strong>400-161-9995</strong>。</p>';
        }
        interpretation += this._buildItemAnalysisHtml(highItems, '以下条目得分较高，反映了你近期较突出的困扰：');

        return {
            type: 'sds', scaleName: 'SDS 抑郁自评量表',
            rawScore: rawTotal, standardScore, severity, severityLabel, severityColor, interpretation,
            // 仪表盘数据
            gaugeConfig: {
                score: standardScore, maxScore: 100,
                thresholds: [
                    { label: '正常', min: 0, max: 52, color: '#1dc960' },
                    { label: '轻度', min: 53, max: 62, color: '#f59e0b' },
                    { label: '中度', min: 63, max: 72, color: '#f97316' },
                    { label: '重度', min: 73, max: 100, color: '#ef4444' },
                ],
            },
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: standardScore + '分', highlightLabel: severityLabel,
            highlightColor: severity === 'normal' ? 'text-calm-600 dark:text-calm-400' : severity === 'mild' ? 'text-amber-600 dark:text-amber-400' : severity === 'moderate' ? 'text-orange-600 dark:text-orange-400' : 'text-red-600 dark:text-red-400',
        };
    },

    // ==========================================
    // SAS 焦虑自评
    // ==========================================
    scoreSAS(answers) {
        const reverseItems = SCALES_META.sas.reverseItems;
        let rawTotal = 0;
        for (let i = 1; i <= 20; i++) {
            let val = answers[i] || 1;
            if (reverseItems.includes(i)) val = 5 - val;
            rawTotal += val;
        }
        const standardScore = Math.floor(rawTotal * 1.25);
        let severity, severityLabel, severityColor;
        if (standardScore < 50) {
            severity = 'normal'; severityLabel = '正常范围'; severityColor = 'bg-calm-100 text-calm-700 dark:bg-calm-900/30 dark:text-calm-300';
        } else if (standardScore <= 59) {
            severity = 'mild'; severityLabel = '轻度焦虑'; severityColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
        } else if (standardScore <= 69) {
            severity = 'moderate'; severityLabel = '中度焦虑'; severityColor = 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
        } else {
            severity = 'severe'; severityLabel = '重度焦虑'; severityColor = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
        }

        const highItems = this._analyzeItems(answers, SAS_QUESTIONS, SCALES_META.sas.options, reverseItems, 'sas');

        let interpretation = '';
        if (severity === 'normal') {
            interpretation = '<p>你的 SAS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>正常范围</strong>（<50分），表明近一周内没有明显的焦虑症状。</p>';
        } else if (severity === 'mild') {
            interpretation = '<p>你的 SAS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>轻度焦虑</strong>范围（50~59分）。</p><p>你可能在近期感到紧张、不安或担忧增多。如果已影响日常生活，建议学习放松技巧或寻求支持。</p>';
        } else if (severity === 'moderate') {
            interpretation = '<p>你的 SAS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>中度焦虑</strong>范围（60~69分）。</p><p>你可能正经历较明显的焦虑症状，如持续紧张、心悸、呼吸不适等。建议重视当前状况，考虑寻求专业心理咨询。</p>';
        } else {
            interpretation = '<p>你的 SAS 标准分为 <strong>' + standardScore + '</strong> 分（粗分 ' + rawTotal + ' × 1.25），处于<strong>重度焦虑</strong>范围（≥70分）。</p><p><strong>建议尽快就医，寻求精神科医生或心理咨询师的专业评估。</strong></p>';
        }
        interpretation += this._buildItemAnalysisHtml(highItems, '以下条目得分较高，反映了你近期较突出的困扰：');

        return {
            type: 'sas', scaleName: 'SAS 焦虑自评量表',
            rawScore: rawTotal, standardScore, severity, severityLabel, severityColor, interpretation,
            gaugeConfig: {
                score: standardScore, maxScore: 100,
                thresholds: [
                    { label: '正常', min: 0, max: 49, color: '#1dc960' },
                    { label: '轻度', min: 50, max: 59, color: '#f59e0b' },
                    { label: '中度', min: 60, max: 69, color: '#f97316' },
                    { label: '重度', min: 70, max: 100, color: '#ef4444' },
                ],
            },
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: standardScore + '分', highlightLabel: severityLabel,
            highlightColor: severity === 'normal' ? 'text-calm-600 dark:text-calm-400' : severity === 'mild' ? 'text-amber-600 dark:text-amber-400' : severity === 'moderate' ? 'text-orange-600 dark:text-orange-400' : 'text-red-600 dark:text-red-400',
        };
    },

    // ==========================================
    // PHQ-9
    // ==========================================
    scorePHQ9(answers) {
        let total = 0;
        for (let i = 1; i <= 9; i++) total += ((answers[i] || 1) - 1); // 0-3分
        let severity, severityLabel, severityColor;
        if (total <= 4) {
            severity = 'minimal'; severityLabel = '没有抑郁 (0-4)'; severityColor = 'bg-calm-100 text-calm-700 dark:bg-calm-900/30 dark:text-calm-300';
        } else if (total <= 9) {
            severity = 'mild'; severityLabel = '轻度抑郁 (5-9)'; severityColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
        } else if (total <= 14) {
            severity = 'moderate'; severityLabel = '中度抑郁 (10-14)'; severityColor = 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
        } else if (total <= 19) {
            severity = 'moderately_severe'; severityLabel = '中重度抑郁 (15-19)'; severityColor = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
        } else {
            severity = 'severe'; severityLabel = '重度抑郁 (20-27)'; severityColor = 'bg-red-200 text-red-800 dark:bg-red-900/40 dark:text-red-200';
        }

        // 逐条分析：PHQ-9得分是0-3，高分≥2(一半以上天数)
        const highItems = [];
        const opts = SCALES_META.phq9.options;
        for (const q of PHQ9_QUESTIONS) {
            const val = (answers[q.id] || 1) - 1;
            if (val >= 2) {
                highItems.push({ id: q.id, text: q.text, selected: opts[val], score: val });
            }
        }

        let interpretation = '<p>你的 PHQ-9 总分为 <strong>' + total + '</strong> 分（满分27分），评定为<strong>' + severityLabel + '</strong>。</p>';
        if (severity === 'minimal') {
            interpretation += '<p>目前没有明显的抑郁症状表现。</p>';
        } else if (severity === 'mild') {
            interpretation += '<p>存在轻微抑郁症状，建议观察情绪变化。如果症状持续两周以上，可考虑咨询。</p>';
        } else if (severity === 'moderate') {
            interpretation += '<p>存在中度抑郁症状，建议寻求专业心理咨询评估，考虑心理治疗。</p>';
        } else {
            interpretation += '<p><strong>存在较严重的抑郁症状，强烈建议尽快寻求专业精神科或心理咨询帮助。</strong></p>';
        }
        // 特别关注第9题（自伤）
        const q9val = (answers[9] || 1) - 1;
        if (q9val >= 1) {
            interpretation += '<p class="text-red-600 dark:text-red-400 font-medium mt-2">⚠ 你在第9题"有不如死掉或用某种方式伤害自己的念头"有得分。无论总分如何，<strong>请立即寻求专业帮助</strong>。24小时心理援助热线：<strong>400-161-9995</strong>。</p>';
        }
        interpretation += this._buildItemAnalysisHtml(highItems, '以下症状在过去两周内出现频率较高：');

        return {
            type: 'phq9', scaleName: 'PHQ-9 患者健康问卷',
            rawScore: total, standardScore: total, severity, severityLabel, severityColor, interpretation,
            gaugeConfig: {
                score: total, maxScore: 27,
                thresholds: [
                    { label: '无抑郁', min: 0, max: 4, color: '#1dc960' },
                    { label: '轻度', min: 5, max: 9, color: '#f59e0b' },
                    { label: '中度', min: 10, max: 14, color: '#f97316' },
                    { label: '中重度', min: 15, max: 19, color: '#ef4444' },
                    { label: '重度', min: 20, max: 27, color: '#b91c1c' },
                ],
            },
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: total + '分', highlightLabel: severityLabel,
            highlightColor: total <= 4 ? 'text-calm-600 dark:text-calm-400' : total <= 9 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400',
        };
    },

    // ==========================================
    // GAD-7
    // ==========================================
    scoreGAD7(answers) {
        let total = 0;
        for (let i = 1; i <= 7; i++) total += ((answers[i] || 1) - 1);
        let severity, severityLabel, severityColor;
        if (total <= 4) {
            severity = 'minimal'; severityLabel = '没有焦虑 (0-4)'; severityColor = 'bg-calm-100 text-calm-700 dark:bg-calm-900/30 dark:text-calm-300';
        } else if (total <= 9) {
            severity = 'mild'; severityLabel = '轻度焦虑 (5-9)'; severityColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
        } else if (total <= 14) {
            severity = 'moderate'; severityLabel = '中度焦虑 (10-14)'; severityColor = 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
        } else {
            severity = 'severe'; severityLabel = '重度焦虑 (15-21)'; severityColor = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
        }

        const highItems = [];
        const opts = SCALES_META.gad7.options;
        for (const q of GAD7_QUESTIONS) {
            const val = (answers[q.id] || 1) - 1;
            if (val >= 2) highItems.push({ id: q.id, text: q.text, selected: opts[val], score: val });
        }

        let interpretation = '<p>你的 GAD-7 总分为 <strong>' + total + '</strong> 分（满分21分），评定为<strong>' + severityLabel + '</strong>。</p>';
        if (severity === 'minimal') {
            interpretation += '<p>目前没有明显的焦虑症状表现。</p>';
        } else if (severity === 'mild') {
            interpretation += '<p>存在轻微焦虑症状，建议关注并学习压力管理技巧。</p>';
        } else if (severity === 'moderate') {
            interpretation += '<p>存在中度焦虑症状，建议考虑寻求专业心理咨询评估。</p>';
        } else {
            interpretation += '<p><strong>存在较严重的焦虑症状，建议尽快寻求专业评估和治疗。</strong></p>';
        }
        interpretation += this._buildItemAnalysisHtml(highItems, '以下症状在过去两周内出现频率较高：');

        return {
            type: 'gad7', scaleName: 'GAD-7 广泛性焦虑障碍量表',
            rawScore: total, standardScore: total, severity, severityLabel, severityColor, interpretation,
            gaugeConfig: {
                score: total, maxScore: 21,
                thresholds: [
                    { label: '无焦虑', min: 0, max: 4, color: '#1dc960' },
                    { label: '轻度', min: 5, max: 9, color: '#f59e0b' },
                    { label: '中度', min: 10, max: 14, color: '#f97316' },
                    { label: '重度', min: 15, max: 21, color: '#ef4444' },
                ],
            },
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: total + '分', highlightLabel: severityLabel,
            highlightColor: total <= 4 ? 'text-calm-600 dark:text-calm-400' : total <= 9 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400',
        };
    },

    // ==========================================
    // Y-BOCS
    // ==========================================
    scoreYBOCS(answers) {
        let totalScore = 0;
        let obsessionScore = 0; // 强迫思维（题1-5）
        let compulsionScore = 0; // 强迫行为（题6-10）
        for (let i = 1; i <= 5; i++) obsessionScore += ((answers[i] || 1) - 1);
        for (let i = 6; i <= 10; i++) compulsionScore += ((answers[i] || 1) - 1);
        totalScore = obsessionScore + compulsionScore;

        let severity, severityLabel, severityColor;
        if (totalScore <= 7) {
            severity = 'subclinical'; severityLabel = '亚临床 (0-7)'; severityColor = 'bg-calm-100 text-calm-700 dark:bg-calm-900/30 dark:text-calm-300';
        } else if (totalScore <= 15) {
            severity = 'mild'; severityLabel = '轻度 (8-15)'; severityColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
        } else if (totalScore <= 23) {
            severity = 'moderate'; severityLabel = '中度 (16-23)'; severityColor = 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
        } else if (totalScore <= 31) {
            severity = 'severe'; severityLabel = '重度 (24-31)'; severityColor = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
        } else {
            severity = 'extreme'; severityLabel = '极重度 (32-40)'; severityColor = 'bg-red-200 text-red-800 dark:bg-red-900/40 dark:text-red-200';
        }

        let interpretation = '<p>你的 Y-BOCS 总分为 <strong>' + totalScore + '</strong> 分（满分40分），评定为<strong>' + severityLabel + '</strong>。</p>';
        interpretation += '<p>其中强迫思维分 = ' + obsessionScore + '（满分20），强迫行为分 = ' + compulsionScore + '（满分20）。</p>';

        if (severity === 'subclinical') {
            interpretation += '<p>强迫症状处于亚临床水平，无需特别干预。</p>';
        } else if (severity === 'mild') {
            interpretation += '<p>存在轻度强迫症状，日常功能受到轻微影响。可通过自我调节来管理。</p>';
        } else if (severity === 'moderate') {
            interpretation += '<p>存在中度强迫症状，日常功能已受到明确影响。建议寻求专业评估，考虑认知行为治疗（CBT）。</p>';
        } else {
            interpretation += '<p><strong>存在严重的强迫症状，日常功能受到显著损害。强烈建议寻求精神科或心理治疗专业帮助。</strong></p>';
        }

        // 逐题分析
        const highItems = [];
        for (const q of YBOCS_QUESTIONS) {
            const val = (answers[q.id] || 1) - 1;
            if (val >= 2) {
                highItems.push({ id: q.id, text: q.text, selected: q.options[val], score: val, category: q.category });
            }
        }
        if (highItems.length > 0) {
            interpretation += '<div class="mt-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-900/40">';
            interpretation += '<h4 class="font-semibold text-gray-800 dark:text-gray-200 mb-3">以下方面得分较高：</h4><div class="space-y-2">';
            for (const item of highItems) {
                interpretation += '<div class="flex items-start gap-2 text-sm"><span class="text-red-500 font-medium flex-shrink-0">' + item.category + '</span>';
                interpretation += '<span class="text-gray-700 dark:text-gray-300">"' + item.text + '" — <strong class="text-red-600 dark:text-red-400">"' + item.selected + '"</strong></span></div>';
            }
            interpretation += '</div></div>';
        }

        return {
            type: 'ybocs', scaleName: 'Y-BOCS 耶鲁-布朗强迫症量表',
            rawScore: totalScore, standardScore: totalScore,
            obsessionScore, compulsionScore,
            severity, severityLabel, severityColor, interpretation,
            gaugeConfig: {
                score: totalScore, maxScore: 40,
                thresholds: [
                    { label: '亚临床', min: 0, max: 7, color: '#1dc960' },
                    { label: '轻度', min: 8, max: 15, color: '#f59e0b' },
                    { label: '中度', min: 16, max: 23, color: '#f97316' },
                    { label: '重度', min: 24, max: 31, color: '#ef4444' },
                    { label: '极重度', min: 32, max: 40, color: '#b91c1c' },
                ],
            },
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: totalScore + '分', highlightLabel: severityLabel,
            highlightColor: totalScore <= 7 ? 'text-calm-600 dark:text-calm-400' : totalScore <= 15 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400',
        };
    },

    // ==========================================
    // OCI-R
    // ==========================================
    scoreOCIR(answers) {
        let total = 0;
        for (let i = 1; i <= 18; i++) total += ((answers[i] || 1) - 1); // 0-4分

        // 因子分
        const factors = SCALES_META.ocir.factors;
        const factorNames = ['清洗','检查','排序','强迫思维','囤积','中和'];
        const factorResults = [];
        for (const name of factorNames) {
            const items = factors[name];
            let sum = 0;
            for (const id of items) sum += ((answers[id] || 1) - 1);
            factorResults.push({ name, score: sum, maxScore: 12 });
        }

        // 分界值：总分≥21为临床显著
        let severity, severityLabel, severityColor;
        if (total <= 20) {
            severity = 'normal'; severityLabel = '正常范围 (0-20)'; severityColor = 'bg-calm-100 text-calm-700 dark:bg-calm-900/30 dark:text-calm-300';
        } else if (total <= 35) {
            severity = 'mild'; severityLabel = '轻度强迫倾向 (21-35)'; severityColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
        } else if (total <= 50) {
            severity = 'moderate'; severityLabel = '中度强迫倾向 (36-50)'; severityColor = 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
        } else {
            severity = 'severe'; severityLabel = '重度强迫倾向 (51-72)'; severityColor = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
        }

        let interpretation = '<p>你的 OCI-R 总分为 <strong>' + total + '</strong> 分（满分72分），评定为<strong>' + severityLabel + '</strong>。</p>';
        if (total >= 21) {
            interpretation += '<p>总分≥21分达到临床显著水平，建议进一步评估。</p>';
        }

        // 因子分析
        const highFactors = factorResults.filter(f => f.score >= 5);
        if (highFactors.length > 0) {
            interpretation += '<p><strong>得分较高的维度：</strong></p><ul class="list-disc list-inside space-y-1 ml-2">';
            for (const f of highFactors) {
                interpretation += '<li><strong>' + f.name + '</strong>：' + f.score + ' / ' + f.maxScore + ' 分</li>';
            }
            interpretation += '</ul>';
        }

        // 逐条高分
        const highItems = [];
        const opts = SCALES_META.ocir.options;
        for (const q of OCIR_QUESTIONS) {
            const val = (answers[q.id] || 1) - 1;
            if (val >= 3) highItems.push({ id: q.id, text: q.text, selected: opts[val], score: val });
        }
        interpretation += this._buildItemAnalysisHtml(highItems, '以下条目得分较高：');

        return {
            type: 'ocir', scaleName: 'OCI-R 强迫量表修订版',
            rawScore: total, standardScore: total, severity, severityLabel, severityColor, interpretation,
            factors: factorResults,
            gaugeConfig: {
                score: total, maxScore: 72,
                thresholds: [
                    { label: '正常', min: 0, max: 20, color: '#1dc960' },
                    { label: '轻度', min: 21, max: 35, color: '#f59e0b' },
                    { label: '中度', min: 36, max: 50, color: '#f97316' },
                    { label: '重度', min: 51, max: 72, color: '#ef4444' },
                ],
            },
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: total + '分', highlightLabel: severityLabel,
            highlightColor: total <= 20 ? 'text-calm-600 dark:text-calm-400' : total <= 35 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400',
        };
    },

    // ==========================================
    // SCL-90（保持不变）
    // ==========================================
    scoreSCL90(answers) {
        const factors = SCALES_META.scl90.factors;
        const factorNames = ['躯体化','强迫症状','人际关系敏感','抑郁','焦虑','敌对','恐怖','偏执','精神病性'];
        let totalScore = 0, positiveCount = 0, negativeCount = 0;
        for (let i = 1; i <= 90; i++) {
            const v = answers[i] || 1;
            totalScore += v;
            if (v >= 2) positiveCount++;
            if (v === 1) negativeCount++;
        }
        const meanScore = (totalScore / 90).toFixed(2);
        const positiveMean = positiveCount > 0 ? ((totalScore - negativeCount) / positiveCount).toFixed(2) : '0.00';
        const factorResults = [];
        for (const name of factorNames) {
            const items = factors[name];
            let sum = 0;
            for (const itemId of items) sum += (answers[itemId] || 1);
            factorResults.push({ name, score: sum / items.length, itemCount: items.length });
        }
        const isPositiveByTotal = totalScore > 160;
        const isPositiveByCount = positiveCount > 43;
        const highFactors = factorResults.filter(f => f.score >= 2);
        const severeFactors = factorResults.filter(f => f.score >= 3);
        let interpretation = '';
        if (!isPositiveByTotal && !isPositiveByCount && highFactors.length === 0) {
            interpretation = '<p>你的 SCL-90 各项指标均在正常范围内，没有明显的心理健康问题表现。</p>';
        } else {
            interpretation = '<p><strong>整体情况：</strong>';
            if (isPositiveByTotal) interpretation += '总分 ' + totalScore + ' 超过 160 分筛查阳性标准。';
            if (isPositiveByCount) interpretation += '阳性项目数 ' + positiveCount + ' 超过 43 项标准。';
            interpretation += '</p>';
            if (severeFactors.length > 0) {
                interpretation += '<p><strong>较明显问题因子（≥3分）：</strong>' + severeFactors.map(f => f.name + '（' + f.score.toFixed(2) + '）').join('、') + '。这些维度的症状较为突出。</p>';
            }
            if (highFactors.length > severeFactors.length) {
                const mildHighs = highFactors.filter(f => f.score < 3);
                interpretation += '<p><strong>需关注因子（≥2分）：</strong>' + mildHighs.map(f => f.name + '（' + f.score.toFixed(2) + '）').join('、') + '。</p>';
            }
            interpretation += '<p>如果上述症状已持续一段时间并影响日常生活，建议寻求专业心理咨询评估。</p>';
        }
        return {
            type: 'scl90', scaleName: 'SCL-90 症状自评量表',
            totalScore, meanScore, positiveCount, negativeCount, positiveMean, factors: factorResults, interpretation,
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: totalScore + '分', highlightLabel: isPositiveByTotal ? '筛查阳性' : '正常',
            highlightColor: isPositiveByTotal ? 'text-red-600 dark:text-red-400' : 'text-calm-600 dark:text-calm-400',
        };
    },

    // ==========================================
    // MMPI（保持不变）
    // ==========================================
    scoreMMPI(answers, gender, questionCount) {
        const isMiniMult = questionCount === 71;
        const validItemIds = isMiniMult ? new Set(MINI_MULT_ITEM_IDS) : null;
        const excludedScales = isMiniMult ? ['Mf', 'Si'] : [];
        const rawScores = {};
        let qScore = 0;
        if (isMiniMult) {
            for (const qid of MINI_MULT_ITEM_IDS) { if (answers[qid] === undefined || answers[qid] === null || answers[qid] === 'skip') qScore++; }
        } else {
            for (let i = 1; i <= 399; i++) { if (answers[i] === undefined || answers[i] === null || answers[i] === 'skip') qScore++; }
        }
        rawScores['Q'] = qScore;
        const scaleKeys = MMPI_SCALE_KEYS;
        for (const [scaleName, keyDef] of Object.entries(scaleKeys)) {
            if (excludedScales.includes(scaleName)) continue;
            let score = 0;
            const isItemValid = (qid) => isMiniMult ? validItemIds.has(qid) : qid <= 399;
            if (keyDef.yes) { for (const qid of keyDef.yes) { if (isItemValid(qid) && answers[qid] === true) score++; } }
            if (keyDef.no) { for (const qid of keyDef.no) { if (isItemValid(qid) && answers[qid] === false) score++; } }
            rawScores[scaleName] = score;
        }
        const kScore = rawScores['K'] || 0;
        const correctedScores = { ...rawScores };
        const kCorrections = { 'Hs': 0.5, 'Pd': 0.4, 'Pt': 1.0, 'Sc': 1.0, 'Ma': 0.2 };
        for (const [scale, factor] of Object.entries(kCorrections)) {
            if (correctedScores[scale] !== undefined) correctedScores[scale] = Math.round(correctedScores[scale] + factor * kScore);
        }
        const tScores = {};
        const normTable = gender === 'male' ? MMPI_NORMS_MALE : MMPI_NORMS_FEMALE;
        const allScaleNames = isMiniMult ? ['L','F','K','Hs','D','Hy','Pd','Pa','Pt','Sc','Ma'] : ['L','F','K','Hs','D','Hy','Pd','Mf','Pa','Pt','Sc','Ma','Si'];
        for (const s of allScaleNames) {
            const raw = correctedScores[s];
            if (normTable[s]) { tScores[s] = normTable[s][raw] !== undefined ? normTable[s][raw] : this._interpolateTScore(normTable[s], raw); }
            else { tScores[s] = 50; }
        }
        tScores['Q'] = rawScores['Q'];
        let validityHtml = '';
        const qValid = rawScores['Q'] <= 22;
        validityHtml += '<div class="flex items-center gap-2 ' + (qValid ? 'text-calm-600 dark:text-calm-400' : 'text-red-600 dark:text-red-400') + '">' + (qValid ? '✓' : '✗') + ' <span><strong>Q 量表</strong>：原始分 ' + rawScores['Q'] + '，' + (qValid ? '≤22分，答卷有效' : '>22分，答卷可能无效') + '</span></div>';
        validityHtml += '<div class="flex items-center gap-2 ' + (tScores['L'] >= 60 ? 'text-amber-600 dark:text-amber-400' : 'text-calm-600 dark:text-calm-400') + '">' + (tScores['L'] >= 60 ? '⚠' : '✓') + ' <span><strong>L 量表</strong>（说谎）：T=' + tScores['L'] + '，' + (tScores['L'] >= 60 ? '可能掩饰' : '正常') + '</span></div>';
        validityHtml += '<div class="flex items-center gap-2 ' + (tScores['F'] >= 60 ? 'text-amber-600 dark:text-amber-400' : 'text-calm-600 dark:text-calm-400') + '">' + (tScores['F'] >= 60 ? '⚠' : '✓') + ' <span><strong>F 量表</strong>（诈病）：T=' + tScores['F'] + '，' + (tScores['F'] >= 60 ? '可能夸大/随机' : '正常') + '</span></div>';
        const kInfo = tScores['K'] >= 60 ? '偏高，可能有防御性' : tScores['K'] <= 40 ? '偏低，可能过度坦率' : '正常';
        validityHtml += '<div class="flex items-center gap-2 ' + ((tScores['K'] >= 60 || tScores['K'] <= 40) ? 'text-amber-600 dark:text-amber-400' : 'text-calm-600 dark:text-calm-400') + '">' + ((tScores['K'] >= 60 || tScores['K'] <= 40) ? '⚠' : '✓') + ' <span><strong>K 量表</strong>（校正）：T=' + tScores['K'] + '，' + kInfo + '</span></div>';
        const scaleFullNames = { 'L':'说谎','F':'诈病','K':'校正','Hs':'疑病','D':'抑郁','Hy':'癔症','Pd':'精神病态','Mf':'男性化-女性化','Pa':'偏执','Pt':'精神衰弱','Sc':'精神分裂','Ma':'轻躁狂','Si':'社会内向' };
        const scaleRows = allScaleNames.map(code => ({ code, name: scaleFullNames[code] || code, rawScore: rawScores[code], correctedScore: correctedScores[code], tScore: tScores[code] }));
        const highScaleDescriptions = {
            'Hs': '对自身健康过度关注，容易出现躯体不适的主诉。', 'D': '可能存在情绪低落、悲观、缺乏活力。',
            'Hy': '可能倾向通过躯体症状表达心理困扰。', 'Pd': '可能反映社会适应不良、冲动性增强。',
            'Mf': gender === 'male' ? '兴趣范围较广，审美敏感性较强。' : '兴趣偏向传统男性领域，行事果断。',
            'Pa': '可能多疑、敏感，对他人动机警觉。', 'Pt': '可能反映焦虑、紧张、强迫性思维。',
            'Sc': '思维方式特殊、社会疏离感。不等于精神分裂症。', 'Ma': '精力充沛但可能伴随冲动。', 'Si': '社交退缩，偏好独处。',
        };
        const clinicalScales = isMiniMult ? ['Hs','D','Hy','Pd','Pa','Pt','Sc','Ma'] : ['Hs','D','Hy','Pd','Mf','Pa','Pt','Sc','Ma','Si'];
        const elevatedScales = clinicalScales.filter(s => tScores[s] !== undefined && tScores[s] >= 60);
        let interpretation = '';
        if (elevatedScales.length === 0) {
            interpretation = '<p>全部临床量表 T 分均在正常范围内（<60分）。</p>';
        } else {
            interpretation = '<p>以下临床量表 T ≥ 60：</p>';
            for (const s of elevatedScales) interpretation += '<p>• <strong>' + scaleFullNames[s] + '（' + s + '）T=' + tScores[s] + '</strong>：' + (highScaleDescriptions[s] || '') + '</p>';
            interpretation += '<p class="mt-2">MMPI 的解读需综合考虑量表间的关系模式，单一量表高分不应孤立解读。</p>';
        }
        if (isMiniMult) interpretation += '<p class="mt-2 text-amber-600 dark:text-amber-400"><strong>⚠ Mini-Mult 版本提示：</strong>71题快速筛查版不含 Mf 和 Si，信效度低于完整版，仅供初筛参考。</p>';
        return {
            type: 'mmpi', scaleName: questionCount === 71 ? 'Mini-Mult 快速筛查版（71题）' : 'MMPI 完整版（399题）',
            tScores, rawScores, correctedScores, validityHtml, scaleRows, interpretation,
            completedAt: new Date().toLocaleString('zh-CN'),
            highlightValue: (qValid ? '有效' : '无效'),
            highlightLabel: '效度: ' + (elevatedScales.length > 0 ? elevatedScales.length + '个量表偏高' : '全部正常'),
            highlightColor: elevatedScales.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-calm-600 dark:text-calm-400',
        };
    },

    _interpolateTScore(normMap, raw) {
        const keys = Object.keys(normMap).map(Number).sort((a, b) => a - b);
        if (raw <= keys[0]) return normMap[keys[0]];
        if (raw >= keys[keys.length - 1]) return normMap[keys[keys.length - 1]];
        for (let i = 0; i < keys.length - 1; i++) {
            if (raw >= keys[i] && raw <= keys[i + 1]) {
                const ratio = (raw - keys[i]) / (keys[i + 1] - keys[i]);
                return Math.round(normMap[keys[i]] + ratio * (normMap[keys[i + 1]] - normMap[keys[i]]));
            }
        }
        return 50;
    }
};
