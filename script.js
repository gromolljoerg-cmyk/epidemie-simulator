// ============================================================
//  EPIDEMIE-SIMULATOR — script.js
// ============================================================

let animationId       = null;
let simulationRunning = false;
let isFirstStart      = true;

let activeModel       = 'sir-model';
let activeView        = 'agent-view';
let activeSimulationParams = null; 

let sirAgents  = [];
let abmAgents  = [];
let simTick    = 0;

let liveDataHistory = [];

const FPS         = 60;
const MS_PER_TICK = 1000 / FPS;
let lastTimestamp = 0;
let timeBuffer    = 0;

let epicenterChart   = null;

// Meilenstein Tracker
let theoryPeakPoint = null;
let theoryHerdPoint = null;
let liveMaxI = -1;
let livePeakPoint = null;
let liveHerdPoint = null;

let tutorialStep = 0;

// DOM Elemente Haupt-App
const canvas       = document.getElementById('simulationCanvas');
const ctx          = canvas.getContext('2d');
const startBtn     = document.getElementById('startBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const paramNotice  = document.getElementById('paramNotice');

const resetBtn     = document.getElementById('resetBtn');

// DOM Elemente Landing Page & Tutorial
const landingPage        = document.getElementById('landingPage');
const mainContainer      = document.getElementById('mainContainer');
const chooseTutorialBtn  = document.getElementById('chooseTutorialBtn');
const chooseFreeBtn      = document.getElementById('chooseFreeBtn');
const backToMenuBtn      = document.getElementById('backToMenuBtn');
const modeBadge          = document.getElementById('modeBadge');
const tutorialOverlay    = document.getElementById('tutorialOverlay');
const tutStepNum         = document.getElementById('tutStepNum');
const tutStepTotal       = document.getElementById('tutStepTotal');
const tutTitle           = document.getElementById('tutTitle');
const tutText            = document.getElementById('tutText');
const tutPrevBtn         = document.getElementById('tutPrevBtn');
const tutNextBtn         = document.getElementById('tutNextBtn');

// Definition der Tutorial-Schritte (7 Schritte inklusive ABM und Situation)
const ALL  = ['grpInfected', 'grpVaccinated', 'cardRates', 'spatialParameters', 'tabSpatialDropdown', 'formulaLabBox'];
const BASE = ['grpInfected', 'cardRates', 'formulaLabBox'];
const RAUM = ['grpInfected', 'cardRates', 'spatialParameters', 'tabSpatialDropdown'];
const SCENARIO = { population: 600, infected: 3, infRate: 40, recTime: 8, mobility: 2.5, radius: 12 };

const tutorialSteps = [
    {
        title: "Willkommen beim Epidemie-Simulator! 👋",
        text: "In diesem Tutorial lernst du Schritt für Schritt, wie sich Infektionen mathematisch und räumlich ausbreiten. Wir fangen ganz einfach an. Schau dir die Sidebar links an: Aktuell kannst du nur die Populationsgröße (N) einstellen, alles andere ist voreingestellt. Klicke auf 'Simulation starten' und beobachte die Punkte.",
        model: 'sir-model', show: []
    },
    {
        title: "Die Keimzelle: Start-Infizierte (I₀) 🦠",
        text: "Jetzt schalten wir das Eingabefeld für die 'Start-Infizierten' frei. Ohne infizierte Personen kann sich keine Krankheit ausbreiten. Stelle ruhig mal 5 oder 10 Personen ein und klicke auf Start. Du siehst rote infektiöse Punkte, die gesunde blaue Punkte anstecken!",
        model: 'sir-model', show: ['grpInfected']
    },
    {
        title: "Dynamik: Ansteckung & Genesung 📈",
        text: "Nun kommen die Kernraten ins Spiel. Die Ansteckungsrate (β) steuert, wie infektiös die Krankheit ist. Die Genesungsdauer gibt an, wie viele Sekunden ein Punkt im Durchschnitt rot bleibt, bevor er grün (genesen und immun) wird. Manche genesen schneller, manche langsamer. Jetzt ist auch die 'Live-Mathematik' unten aktiv, die dir zeigt, wie viele Menschen pro Sekunde ihren Zustand wechseln.",
        model: 'sir-model', show: BASE
    },
    {
        title: "Die Auswertung verstehen 📊",
        text: "Wechsle oben im Menü über den Reiter 'Klassisches SIR-Modell' auf den Unterpunkt 'Auswertung: Diagramm'. Dort siehst du die Kurven live wachsen! Achte besonders auf den goldenen Punkt (Infektions-Peak) und den lila Kreis (Schwelle zur Herdenimmunität).",
        model: 'sir-model', show: BASE
    },
    {
        title: "Der Realitätscheck: Das Raum-Zeit-Modell 🏃‍♂️",
        text: "Das klassische Modell nimmt an, dass jeder jeden sofort anstecken kann. In der Realität bewegen wir uns aber! Du bist jetzt oben im zweiten Hauptreiter 'Raum-Zeit-Modell'. In diesem Agenten-basierten Modell (ABM) bewegen sich die Punkte in einem echten Koordinatensystem und stecken andere nur bei direktem Abstand an.",
        model: 'spatial-model', show: RAUM
    },
    {
        title: "Zufall vs. Perfekte Mathematik ⚖️",
        text: "Starte das Raum-Zeit-Modell und wechsle in die Auswertung (Diagramm). Fällt dir etwas auf? Die gestrichelten Linien (Live-Simulation) weichen von den durchgezogenen dünnen Linien (theoretische Berechnung) ab! Durch räumliche Ballung und den Faktor Zufall verhalten sich echte Populationen oft anders als die reine Labor-Formel.",
        model: 'spatial-model', show: [...RAUM, 'formulaLabBox']
    },
    {
        title: "🔬 Dein Forschungsauftrag: Die Schul-Grippe",
        text: "Simuliere nun folgende Situation im 'Raum-Zeit-Modell': Eine Grippewelle bricht an einer Schule aus. Parameter: N=600 Schüler, I₀=3 Infizierte, Ansteckungsrate=40%, Genesungsdauer=8s. Erforsche zwei Szenarien: 1) Hohe Mobilität (Klassisches Pausengetümmel: Mobilität 2.5). 2) Lockdown (Strikte Trennung: Mobilität 0.3). Beobachte im Diagramm, wie sich der goldene Peak verändert!",
        model: 'spatial-model', show: ALL
    }
];

function showOnly(ids) {
    ALL.forEach(id => document.getElementById(id).classList.toggle('id-hidden', !ids.includes(id)));
}

function setModelUI(modelType) {
    activeModel = modelType;
    const isSpatial = modelType === 'spatial-model';
    document.querySelectorAll('.main-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.model === modelType));
    document.getElementById('spatialParameters').classList.toggle('hidden', !isSpatial);
    document.getElementById('sidebarTitle').textContent = isSpatial ? 'ABM Parameter' : 'SIR Parameter';
}

function updateSliderLabels() {
    ['vaccinated', 'infRate', 'radius'].forEach(id => document.getElementById(id + 'Val').textContent = document.getElementById(id).value);
    document.getElementById('mobilityVal').textContent = parseFloat(document.getElementById('mobility').value).toFixed(1);
}

function enterFreeMode() {
    tutorialOverlay.classList.add('hidden');
    modeBadge.textContent = 'Freies Simulieren';
    modeBadge.style.backgroundColor = '#10b981';
    showOnly(ALL);
    resetSimulation();
}

// LANDING PAGE EVENT LISTENERS
chooseFreeBtn.addEventListener('click', () => {
    landingPage.classList.add('hidden');
    mainContainer.classList.remove('hidden');
    enterFreeMode();
});

chooseTutorialBtn.addEventListener('click', () => {
    landingPage.classList.add('hidden');
    mainContainer.classList.remove('hidden');
    tutorialOverlay.classList.remove('hidden');
    modeBadge.textContent = 'Tutorial-Modus';
    modeBadge.style.backgroundColor = '#3b82f6';
    // Standardwerte, damit keine versteckten Einstellungen weiterwirken
    document.querySelectorAll('.sidebar input').forEach(i => i.value = i.defaultValue);
    tutorialStep = 0;
    updateTutorialStep();
});

backToMenuBtn.addEventListener('click', () => {
    stopSimulation();
    mainContainer.classList.add('hidden');
    tutorialOverlay.classList.add('hidden');
    landingPage.classList.remove('hidden');
});

// TUTORIAL NAVIGATION LISTENERS
tutNextBtn.addEventListener('click', () => {
    if (tutorialStep < tutorialSteps.length - 1) {
        tutorialStep++;
        updateTutorialStep();
    } else {
        enterFreeMode();
    }
});

tutPrevBtn.addEventListener('click', () => {
    if (tutorialStep > 0) {
        tutorialStep--;
        updateTutorialStep();
    }
});

function updateTutorialStep() {
    const stepData = tutorialSteps[tutorialStep];
    tutStepNum.textContent = tutorialStep + 1;
    tutStepTotal.textContent = tutorialSteps.length;
    tutTitle.textContent = stepData.title;
    tutText.textContent = stepData.text;
    
    tutPrevBtn.disabled = (tutorialStep === 0);
    if (tutorialStep === tutorialSteps.length - 1) {
        tutNextBtn.textContent = "In den freien Modus wechseln 🚀";
    } else {
        tutNextBtn.textContent = "Weiter";
    }
    
    setModelUI(stepData.model);
    showOnly(stepData.show);
    if (tutorialStep === tutorialSteps.length - 1) {
        Object.entries(SCENARIO).forEach(([id, v]) => document.getElementById(id).value = v);
    }
    updateSliderLabels();
    resetSimulation();
}

// PARAMETER LIVE-ABFRAGE
function readNumber(id, fallback) {
    const el = document.getElementById(id);
    let v = parseFloat(el.value);
    if (!Number.isFinite(v)) v = fallback;
    v = Math.min(Number(el.max), Math.max(Number(el.min), v));
    if (el.step === '' || el.step === '1') v = Math.round(v);
    el.value = v;
    return v;
}

function readLiveGUIParams() {
    const p = {
        N:          readNumber('population', 1000),
        I0:         readNumber('infected', 5),
        vaccPct:    readNumber('vaccinated', 0),
        beta:       readNumber('infRate', 30) / 100,
        recSeconds: readNumber('recTime', 6),
        roomW:      readNumber('roomWidth', 600),
        roomH:      readNumber('roomHeight', 400),
        mobility:   readNumber('mobility', 2),
        radius:     readNumber('radius', 12),
    };
    p.gamma = 1 / p.recSeconds;
    p.R_init = Math.round(p.N * p.vaccPct / 100);
    p.I_init = Math.min(p.I0, p.N - p.R_init);
    p.S_init = p.N - p.I_init - p.R_init;
    // Im Raummodell: effektive Rate aus der mittleren Zahl der Kontakte
    p.betaModel = activeModel === 'sir-model' ? p.beta : p.beta * Math.PI * p.radius * p.radius * p.N / (p.roomW * p.roomH);
    return p;
}

const allInputs = document.querySelectorAll('.sidebar input');
allInputs.forEach(input => {
    input.addEventListener('input', () => {
        if (!isFirstStart) { 
            paramNotice.classList.remove('hidden');
            input.classList.add('unlinked-input');
        }
    });
});

function clearInputHighlights() {
    document.querySelectorAll('.sidebar input').forEach(i => i.classList.remove('unlinked-input'));
}

['vaccinated', 'infRate', 'mobility', 'radius'].forEach(id => document.getElementById(id).addEventListener('input', updateSliderLabels));

function switchModel(modelType) {
    if (activeModel === modelType) return;
    setModelUI(modelType);
    resetSimulation();
}

document.querySelectorAll('.main-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        switchModel(btn.dataset.model);
    });
});

document.querySelectorAll('.sub-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const parentDropdown = btn.closest('.tab-dropdown');
        const associatedModel = parentDropdown.querySelector('.main-tab-btn').dataset.model;
        
        switchModel(associatedModel);

        activeView = btn.dataset.view;
        
        document.querySelectorAll('.sub-tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll(`.sub-tab-btn[data-view="${activeView}"]`).forEach(b => b.classList.add('active'));
        
        document.querySelectorAll('.view-content').forEach(v => v.classList.remove('active'));
        document.getElementById(activeView).classList.add('active');
        
        if (!epicenterChart) showPreview();
        updateChartView();
        btn.blur();
    });
});

startBtn.addEventListener('click', () => { if (simulationRunning) stopSimulation(); else startSimulation(); });
resetBtn.addEventListener('click', resetSimulation);
exportCsvBtn.addEventListener('click', exportToCSV);

// Vorschau der erwarteten Kurven, solange noch kein Durchlauf gezeichnet ist
function showPreview() {
    if (activeView !== 'graph-view' || liveDataHistory.length > 0) return;
    activeSimulationParams = readLiveGUIParams();
    initChart(computeSIRTheoryAndHighlights(activeSimulationParams));
}

document.querySelectorAll('.sidebar input').forEach(i => i.addEventListener('change', showPreview));

function startSimulation() {
    simulationRunning = true;
    startBtn.textContent = 'Simulation stoppen';
    startBtn.style.backgroundColor = '#ef4444'; 
    lastTimestamp = 0;
    timeBuffer = 0;

    if (isFirstStart) {
        activeSimulationParams = readLiveGUIParams();
        liveMaxI = -1;
        livePeakPoint = null;
        liveHerdPoint = null;
        liveDataHistory = []; 
        
        exportCsvBtn.classList.add('disabled');
        exportCsvBtn.disabled = true;

        clearInputHighlights();
        paramNotice.classList.add('hidden');
        
        isFirstStart = false;
        initSimulation();
    }
    animationId = requestAnimationFrame(loop);
}

function stopSimulation() {
    simulationRunning = false;
    startBtn.textContent = 'Simulation fortsetzen';
    startBtn.style.backgroundColor = '#10b981';
    if (animationId) { cancelAnimationFrame(animationId); animationId = null; }
    
    if (liveDataHistory.length > 0) {
        exportCsvBtn.classList.remove('disabled');
        exportCsvBtn.disabled = false;
    }
}

function resetSimulation() {
    stopSimulation();
    clearInputHighlights();
    paramNotice.classList.add('hidden');
    startBtn.textContent = 'Simulation starten';
    exportCsvBtn.classList.add('disabled');
    exportCsvBtn.disabled = true;
    isFirstStart = true;
    liveDataHistory = [];
    if (epicenterChart) { epicenterChart.destroy(); epicenterChart = null; }
    resetMathDashboard();
    sirAgents = []; abmAgents = [];
    document.getElementById('chartHint').classList.remove('hidden');
    drawPlaceholder();
    showPreview();
}

function resetMathDashboard() {
    ['mathDs', 'mathDi', 'mathDr'].forEach(id => document.getElementById(id).textContent = '0.0');
    const reffEl = document.getElementById('mathReff');
    reffEl.textContent = '0.00';
    reffEl.style.color = '';
}

function updateMathDashboard(S, I, R, beta, gamma) {
    const N = S + I + R;
    if (N === 0) return;
    const R_eff = gamma > 0 ? (S / N) * (beta / gamma) : 0;
    const dS_dt = -(beta * S * I) / N;
    const dI_dt =  (beta * S * I) / N - gamma * I;
    const dR_dt =  gamma * I;

    document.getElementById('mathReff').textContent = R_eff.toFixed(2);
    document.getElementById('mathDs').textContent   = (dS_dt >= 0 ? '+' : '') + dS_dt.toFixed(1);
    document.getElementById('mathDi').textContent   = (dI_dt >= 0 ? '+' : '') + dI_dt.toFixed(1);
    document.getElementById('mathDr').textContent   = (dR_dt >= 0 ? '+' : '') + dR_dt.toFixed(1);

    const reffEl = document.getElementById('mathReff');
    if (R_eff > 1.0) { reffEl.style.color = '#ef4444'; } else if (R_eff > 0.01) { reffEl.style.color = '#f59e0b'; } else { reffEl.style.color = '#10b981'; }
}

function initChart(theoryData) {
    if (epicenterChart) { epicenterChart.destroy(); epicenterChart = null; }
    if (typeof Chart === 'undefined') { // Simulation läuft auch ohne Diagramm
        document.getElementById('chartError').classList.remove('hidden');
        return;
    }
    const chartCanvas = document.getElementById('epicenterChart');

    const theoryDatasets = [
        { label: 'S - Erwartung', data: theoryData.S.map((v,i) => ({ x: theoryData.time[i], y: v })), borderColor: '#3b82f6', borderWidth: 1.5, pointRadius: 0, tension: 0.1, fill: false, order: 3 },
        { label: 'I - Erwartung', data: theoryData.I.map((v,i) => ({ x: theoryData.time[i], y: v })), borderColor: '#ef4444', borderWidth: 1.5, pointRadius: 0, tension: 0.1, fill: false, order: 3 },
        { label: 'R - Erwartung', data: theoryData.R.map((v,i) => ({ x: theoryData.time[i], y: v })), borderColor: '#10b981', borderWidth: 1.5, pointRadius: 0, tension: 0.1, fill: false, order: 3 },
    ];

    const highlightDatasets = [
        { label: 'Theorie: Peak', data: theoryPeakPoint ? [theoryPeakPoint] : [], borderColor: '#ca8a04', backgroundColor: '#ca8a04', pointRadius: 5, borderWidth: 0, showLine: false, order: 1 },
        { label: 'Theorie: Herdenimmunität', data: theoryHerdPoint ? [theoryHerdPoint] : [], borderColor: '#7e22ce', backgroundColor: 'transparent', pointRadius: 11, borderWidth: 3, showLine: false, order: 1 },
        { label: 'Live-Sim: Peak', data: [], borderColor: '#f59e0b', backgroundColor: '#f59e0b', pointRadius: 5, borderWidth: 0, showLine: false, order: 1 },
        { label: 'Live-Sim: Herdenimmunität', data: [], borderColor: '#a855f7', backgroundColor: 'transparent', pointRadius: 11, borderWidth: 3, showLine: false, order: 1 }
    ];

    const simColors = ['#60a5fa', '#f87171', '#34d399'];
    const simLabels = ['S - Realität', 'I - Realität', 'R - Realität'];
    const simDatasets = ['S','I','R'].map((k, i) => ({
        label: simLabels[i], data: [], borderColor: simColors[i], borderWidth: 3, borderDash: [3, 3], pointRadius: 0, tension: 0.2, fill: false, order: 2
    }));

    document.getElementById('chartHint').classList.add('hidden');
    epicenterChart = new Chart(chartCanvas, {
        type: 'line',
        data: { datasets: [...highlightDatasets, ...theoryDatasets, ...simDatasets] },
        options: {
            responsive: true, maintainAspectRatio: false, animation: false, parsing: false, normalized: true,
            interaction: { mode: 'nearest', intersect: true },
            plugins: { 
                legend: { labels: { color: '#e2e8f0', font: { size: 10 }, usePointStyle: true } },
                tooltip: {
                    callbacks: {
                        title: function(context) {
                            const label = context[0].dataset.label || '';
                            if (label.includes('Peak')) return '📈 Infektions-Peak (Flatten the Curve)';
                            if (label.includes('Herdenimmunität')) return '🛡️ Schwelle zur Herdenimmunität';
                            return 'Messwert';
                        },
                        label: function(context) {
                            const label = context.dataset.label || '';
                            const x = context.parsed.x.toFixed(1);
                            const y = Math.round(context.parsed.y);
                            if (label === 'Theorie: Peak') return [`Zeitpunkt: ${x}s | Erkrankte: ${y}`, `Bedeutung: Höchste gleichzeitige Belastung.`, `Hier gilt mathematisch exakt: Reff = 1.0`];
                            if (label === 'Live-Sim: Peak') return [`Zeitpunkt: ${x}s | Erkrankte: ${y}`, `Höchster Wert in diesem Durchlauf.`];
                            if (label.includes('Herdenimmunität')) return [`Zeitpunkt: ${x}s | Infizierte bei Eintritt: ${y}`, `Bedeutung: S sinkt unter kritischen Wert.`, `Ab hier flaut die Epidemie dauerhaft ab.`];
                            return `${label}: ${y} Personen (bei ${x}s)`;
                        }
                    }
                }
            },
            scales: {
                x: { type: 'linear', title: { display: true, text: 'Simulations-Zeit (s)', color: '#94a3b8' }, ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
                y: { title: { display: true, text: 'Anzahl Personen', color: '#94a3b8' }, ticks: { color: '#94a3b8' }, grid: { color: '#334155' }, beginAtZero: true }
            }
        }
    });
}

function pushChartPoint(t, S, I, R, beta, gamma) {
    liveDataHistory.push({ time: t.toFixed(2), S, I, R });
    if (!epicenterChart) return;
    const ds = epicenterChart.data.datasets;

    if (I > liveMaxI) { liveMaxI = I; livePeakPoint = { x: t, y: I }; ds[2].data = [livePeakPoint]; }
    const SKrit = beta > 0 ? (S + I + R) * (gamma / beta) : 0;
    if (!liveHerdPoint && S <= SKrit && I > 0) { liveHerdPoint = { x: t, y: I }; ds[3].data = [liveHerdPoint]; }

    const offset = ds.length - 3;
    ds[offset    ].data.push({ x: t, y: S });
    ds[offset + 1].data.push({ x: t, y: I });
    ds[offset + 2].data.push({ x: t, y: R });
}

function exportToCSV() {
    if (liveDataHistory.length === 0) return;
    let csvContent = "Zeitpunkt_s;Gesunde_S;Infizierte_I;Genesene_R\r\n";
    liveDataHistory.forEach(row => {
        csvContent += `${row.time.replace('.', ',')};${row.S};${row.I};${row.R}\r\n`;
    });
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const modelName = activeModel === 'sir-model' ? "klassisches_SIR" : "Raum_Zeit_ABM";
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", `simulationsdaten_${modelName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
}

function computeSIRTheoryAndHighlights(p) {
    const beta = p.betaModel, gamma = p.gamma;
    let S = p.S_init, I = p.I_init, R = p.R_init;
    const data = { S: [], I: [], R: [], time: [] };
    const dt = 0.05;
    const SKrit = beta > 0 ? p.N * (gamma / beta) : 0;
    theoryPeakPoint = null; theoryHerdPoint = null;
    let maxI = -1;

    // mindestens 90 s, bei langsamen Epidemien länger (höchstens 600 s)
    for (let step = 0; step <= 12000; step++) {
        const t = +(step * dt).toFixed(2);
        if (I > maxI) { maxI = I; theoryPeakPoint = { x: t, y: Math.round(I) }; }
        if (!theoryHerdPoint && S <= SKrit && I > 0.5) theoryHerdPoint = { x: t, y: Math.round(I) };
        if (step % 10 === 0) {
            data.time.push(t); data.S.push(Math.round(S)); data.I.push(Math.round(I)); data.R.push(Math.round(R));
            if (t >= 90 && I < 0.5) break;
        }
        const inf = (beta * S * I) / p.N, rec = gamma * I;
        S = Math.max(0, S - inf * dt); I = Math.max(0, I + (inf - rec) * dt); R = Math.min(p.N, R + rec * dt);
    }
    return data;
}

function createAgent(i, p, x, y) {
    const state = i < p.S_init ? 'S' : i < p.S_init + p.I_init ? 'I' : 'R';
    return { x, y, state };
}

function initSimulation() {
    const p = activeSimulationParams;
    const isSpatial = activeModel === 'spatial-model';
    simTick = 0; sirAgents = []; abmAgents = [];
    initChart(computeSIRTheoryAndHighlights(p));

    for (let i = 0; i < p.N; i++) {
        if (isSpatial) {
            const agent = createAgent(i, p, Math.random() * p.roomW, Math.random() * p.roomH);
            const angle = Math.random() * Math.PI * 2;
            const speed = p.mobility * (0.6 + Math.random() * 0.8);
            agent.vx = Math.cos(angle) * speed; agent.vy = Math.sin(angle) * speed;
            abmAgents.push(agent);
        } else {
            sirAgents.push(createAgent(i, p, 10 + Math.random() * 580, 10 + Math.random() * 380));
        }
    }
    record(p.S_init, p.I_init, p.R_init);
    render(p.S_init, p.I_init, p.R_init);
}

function loop(timestamp) {
    if (!simulationRunning) return;
    if (!lastTimestamp) lastTimestamp = timestamp;
    // Zeitpuffer: gleiches Tempo auf Bildschirmen mit 30, 60 oder 144 Hz
    timeBuffer += Math.min(timestamp - lastTimestamp, 3 * MS_PER_TICK);
    lastTimestamp = timestamp;

    let counts = null, finished = false;
    while (timeBuffer >= MS_PER_TICK && !finished) {
        timeBuffer -= MS_PER_TICK;
        counts = activeModel === 'sir-model' ? tickSIR() : tickABM();
        finished = counts.I === 0;
        if (simTick % 5 === 0 || finished) { record(counts.S, counts.I, counts.R); updateChartView(); }
    }
    if (counts) {
        const p = activeSimulationParams;
        updateMathDashboard(counts.S, counts.I, counts.R, p.betaModel, p.gamma);
        render(counts.S, counts.I, counts.R);
    }

    const agents = activeModel === 'sir-model' ? sirAgents : abmAgents;
    if (finished || !agents.some(a => a.state === 'I')) finishSimulation();
    else animationId = requestAnimationFrame(loop);
}

function finishSimulation() {
    stopSimulation();
    updateChartView();
    isFirstStart = true;
    startBtn.textContent = 'Neu starten';
}

function record(S, I, R) {
    const p = activeSimulationParams;
    pushChartPoint(simTick / FPS, S, I, R, p.betaModel, p.gamma);
}

function updateChartView() {
    if (activeView === 'graph-view' && epicenterChart) epicenterChart.update('none');
}

function countStates(agents) {
    const c = { S: 0, I: 0, R: 0 };
    for (const ag of agents) { if (ag.state === 'New_I') ag.state = 'I'; c[ag.state]++; }
    return c;
}

function tickSIR() {
    const p = activeSimulationParams;
    const pRecover = p.gamma / FPS; // zufällige Genesung wie in der Differentialgleichung
    simTick++;
    let I_count = 0;
    for (const ag of sirAgents) {
        if (ag.state !== 'I') continue;
        I_count++;
        if (Math.random() < pRecover) ag.state = 'R';
    }
    const pInfect = (p.beta * I_count) / (p.N * FPS);
    for (const ag of sirAgents) { if (ag.state === 'S' && Math.random() < pInfect) ag.state = 'I'; }
    return countStates(sirAgents);
}

function tickABM() {
    const p = activeSimulationParams;
    const pRecover = p.gamma / FPS, pContact = p.beta / FPS, r2 = p.radius * p.radius;
    simTick++;

    for (const ag of abmAgents) {
        if (p.mobility > 0) {
            if (Math.random() < 0.01) { const a = Math.random() * Math.PI * 2; const spd = Math.hypot(ag.vx, ag.vy); ag.vx = Math.cos(a) * spd; ag.vy = Math.sin(a) * spd; }
            ag.x += ag.vx; ag.y += ag.vy;
            if (ag.x < 0) { ag.x = 0; ag.vx *= -1; } if (ag.x > p.roomW) { ag.x = p.roomW; ag.vx *= -1; }
            if (ag.y < 0) { ag.y = 0; ag.vy *= -1; } if (ag.y > p.roomH) { ag.y = p.roomH; ag.vy *= -1; }
        }
        if (ag.state === 'I' && Math.random() < pRecover) ag.state = 'R';
    }

    for (const infected of abmAgents) {
        if (infected.state !== 'I') continue;
        for (const other of abmAgents) {
            if (other.state !== 'S') continue;
            const dx = infected.x - other.x, dy = infected.y - other.y;
            if (dx * dx + dy * dy <= r2 && Math.random() < pContact) other.state = 'New_I';
        }
    }
    return countStates(abmAgents);
}

// Zoom: Der Raum wird als Ganzes so groß wie möglich in die Anzeigefläche eingepasst.
// Gerechnet wird weiter in Raum-Koordinaten, nur die Darstellung wird skaliert.
const EDGE = 4.5; // Rand in Punktgröße, damit kein Punkt über die Wand ragt
const viewport = document.querySelector('.canvas-viewport');

function zoomToRoom(W, H) {
    const boxW = viewport.clientWidth - 8, boxH = viewport.clientHeight - 8;
    if (boxW <= 0 || boxH <= 0) return null; // Ansicht ist gerade ausgeblendet
    const zoom = Math.min(boxW / (W + 2 * EDGE), boxH / (H + 2 * EDGE));
    const cssW = Math.floor((W + 2 * EDGE) * zoom), cssH = Math.floor((H + 2 * EDGE) * zoom);
    const dpr = window.devicePixelRatio || 1;
    const pxW = Math.round(cssW * dpr), pxH = Math.round(cssH * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW; canvas.height = pxH;
        canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, cssW, cssH);
    return { zoom, dpr, cssW, cssH };
}

function redraw() {
    if (isFirstStart && !(sirAgents.length || abmAgents.length)) { drawPlaceholder(); return; }
    const c = countStates(activeModel === 'spatial-model' ? abmAgents : sirAgents);
    render(c.S, c.I, c.R);
}

function render(S, I, R) {
    const p = activeSimulationParams;
    const isSpatial = activeModel === 'spatial-model';
    const agents = isSpatial ? abmAgents : sirAgents;
    const COLOR = { S: '#3b82f6', I: '#ef4444', R: '#10b981' };
    const W = isSpatial ? p.roomW : 600, H = isSpatial ? p.roomH : 400;
    const view = zoomToRoom(W, H);
    if (!view) return;
    const maxR = Math.min(W, H) / 2; // ein Punkt ist nie größer als der Raum
    const s = view.zoom * view.dpr;
    ctx.setTransform(s, 0, 0, s, EDGE * s, EDGE * s);
    ctx.strokeStyle = 'rgba(239,68,68,0.12)';
    for (const ag of agents) {
        ctx.beginPath(); ctx.arc(ag.x, ag.y, Math.min(ag.state === 'I' ? 4.5 : 3, maxR), 0, Math.PI * 2); ctx.fillStyle = COLOR[ag.state]; ctx.fill();
        if (isSpatial && ag.state === 'I') { ctx.beginPath(); ctx.arc(ag.x, ag.y, p.radius, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); // Anzeige oben bleibt gleich groß
    drawHUD(view.cssW, view.cssH, S, I, R);
}

function drawHUD(W, H, S, I, R) {
    ctx.font = 'bold 12px Segoe UI';
    [{ label: 'S: ' + S, color: '#3b82f6', x: 10 }, { label: 'I: ' + I, color: '#ef4444', x: 100 }, { label: 'R: ' + R, color: '#10b981', x: 190 }].forEach(h => {
        ctx.fillStyle = 'rgba(15,23,42,0.8)'; ctx.fillRect(h.x - 4, 6, 80, 22); ctx.fillStyle = h.color; ctx.fillText(h.label, h.x, 21);
    });
    ctx.fillStyle = 'rgba(15,23,42,0.8)'; ctx.fillRect(W - 90, 6, 80, 22); ctx.fillStyle = '#94a3b8'; ctx.fillText('t = ' + (simTick / FPS).toFixed(1) + 's', W - 83, 21);
}

function drawPlaceholder() {
    const view = zoomToRoom(600, 400);
    if (!view) return;
    ctx.fillStyle = '#475569'; ctx.font = '16px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText('Werte einstellen & Simulation starten.', view.cssW / 2, view.cssH / 2); ctx.textAlign = 'left';
}

const modal = document.getElementById('explanationModal');
const modalBtn = document.getElementById('infoModalBtn');
const closeModal = document.querySelector('.close-modal');
modalBtn.addEventListener('click', () => modal.classList.remove('hidden'));
closeModal.addEventListener('click', () => modal.classList.add('hidden'));
window.addEventListener('click', e => { if (e.target === modal) modal.classList.add('hidden'); });

// zeichnet neu, wenn sich Fenstergröße oder Ansicht ändern (und einmal beim Laden)
new ResizeObserver(redraw).observe(viewport);
