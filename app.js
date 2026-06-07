let simChart = null;
let fitChart = null;
let uploadedDataArray = [];

// =========================================================================
// 1. MANEJO DE PESTAÑAS (TABS)
// =========================================================================
function switchTab(panelId) {
    document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(panelId).classList.add('active');
    event.currentTarget.classList.add('active');
    
    if (panelId === 'c8-simulation') updateSimulation();
    if (panelId === 'c9-fitting' && uploadedDataArray.length > 0) processAndFitData();
}

function toggleDataInputFields() {
    const mode = document.getElementById('data-input-mode').value;
    document.getElementById('wrapper-paste-data').style.display = (mode === 'paste') ? 'block' : 'none';
    document.getElementById('wrapper-file-data').style.display = (mode === 'file') ? 'block' : 'none';
}

// =========================================================================
// 2. MATEMÁTICAS FUNDAMENTALES DE LAS 5 DISTRIBUCIONES (PDF)
// =========================================================================
function getPDF(x, dist) {
    if (dist.type === 'uniform') {
        if (x >= dist.a && x <= dist.b) return 1 / (dist.b - dist.a);
        return 0;
    }
    if (dist.type === 'triangular') {
        if (x < dist.a || x > dist.b) return 0;
        if (x <= dist.c) {
            return (2 * (x - dist.a)) / ((dist.b - dist.a) * (dist.c - dist.a));
        } else {
            return (2 * (dist.b - x)) / ((dist.b - dist.a) * (dist.b - dist.c));
        }
    }
    if (dist.type === 'linear') {
        if (x < dist.a || x > dist.b) return 0;
        // Fórmula lineal genérica normalizada en [a, b]: f(x) = m*x + n. 
        // Para asegurar área = 1 y flexibilidad sin alturas negativas, soportamos creciente estándar:
        if (dist.slopeMode === 'increasing') {
            return (2 * (x - dist.a)) / Math.pow(dist.b - dist.a, 2);
        } else {
            return (2 * (dist.b - x)) / Math.pow(dist.b - dist.a, 2);
        }
    }
    if (dist.type === 'piecewise') {
        if (x < dist.a || x > dist.b) return 0;
        if (x <= dist.m) {
            return dist.h1;
        } else {
            return dist.h2;
        }
    }
    if (dist.type === 'normal') {
        const term1 = 1 / (dist.sigma * Math.sqrt(2 * Math.PI));
        const term2 = Math.exp(-Math.pow(x - dist.mu, 2) / (2 * Math.pow(dist.sigma, 2)));
        return term1 * term2;
    }
    return 0;
}

// =========================================================================
// 3. CAMPOS DINÁMICOS EN LA INTERFAZ
// =========================================================================
function updateDistFields() {
    const type = document.getElementById('dist-type').value;
    const container = document.getElementById('dynamic-params-fields');
    let html = '';
    
    if (type === 'uniform') {
        html = `
            <div class="form-group"><label>Lower Bound (a)</label><input type="number" id="param-a" value="10" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>Upper Bound (b)</label><input type="number" id="param-b" value="20" step="any" oninput="updateSimulation()"></div>
        `;
    } else if (type === 'triangular') {
        html = `
            <div class="form-group"><label>Min (a)</label><input type="number" id="param-a" value="10" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>Max (b)</label><input type="number" id="param-b" value="30" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>Mode (c)</label><input type="number" id="param-c" value="15" step="any" oninput="updateSimulation()"></div>
        `;
    } else if (type === 'linear') {
        html = `
            <div class="form-group"><label>Interval Start (a)</label><input type="number" id="param-a" value="0" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>Interval End (b)</label><input type="number" id="param-b" value="10" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>Slope Orientation</label>
                <select id="param-slopeMode" onchange="updateSimulation()">
                    <option value="increasing">Increasing (Creciente)</option>
                    <option value="decreasing">Decreasing (Decreciente)</option>
                </select>
            </div>
        `;
    } else if (type === 'piecewise') {
        html = `
            <div class="form-group"><label>Start (a)</label><input type="number" id="param-a" value="0" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>Split Point (m)</label><input type="number" id="param-m" value="5" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>End (b)</label><input type="number" id="param-b" value="10" step="any" oninput="updateSimulation()"></div>
            <p style="font-size:11px; color:var(--text-muted);">Heights h1 & h2 scale automatically to enforce Area = 1 based on an adjustable split ratio. (Default ratio: 0.6 for interval 1)</p>
        `;
    } else if (type === 'normal') {
        html = `
            <div class="form-group"><label>Mean (μ)</label><input type="number" id="param-mu" value="50" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>Std Dev (σ)</label><input type="number" id="param-sigma" value="10" step="any" oninput="updateSimulation()"></div>
        `;
    }
    container.innerHTML = html;
}

function updateProbFields() {
    const mode = document.getElementById('prob-mode').value;
    const container = document.getElementById('dynamic-prob-fields');
    let html = '';
    
    if (mode === 'less') {
        html = `<div class="form-group"><label>Upper Limit (x)</label><input type="number" id="prob-x1" value="12" step="any" oninput="updateSimulation()"></div>`;
    } else if (mode === 'greater') {
        html = `<div class="form-group"><label>Lower Limit (x)</label><input type="number" id="prob-x1" value="12" step="any" oninput="updateSimulation()"></div>`;
    } else if (mode === 'between') {
        html = `
            <div class="form-group"><label>From (x1)</label><input type="number" id="prob-x1" value="12" step="any" oninput="updateSimulation()"></div>
            <div class="form-group"><label>To (x2)</label><input type="number" id="prob-x2" value="17" step="any" oninput="updateSimulation()"></div>
        `;
    }
    container.innerHTML = html;
}

// =========================================================================
// 4. MOTOR DE SIMULACIÓN Y SUMA DE RIEMANN (C8)
// =========================================================================
function updateSimulation() {
    const type = document.getElementById('dist-type').value;
    if (!document.getElementById('param-a') && !document.getElementById('param-mu')) return;

    let dist = { type: type };
    let minX, maxX;

    if (type === 'uniform') {
        dist.a = parseFloat(document.getElementById('param-a').value);
        dist.b = parseFloat(document.getElementById('param-b').value);
        minX = dist.a - (dist.b - dist.a) * 0.2;
        maxX = dist.b + (dist.b - dist.a) * 0.2;
    } else if (type === 'triangular') {
        dist.a = parseFloat(document.getElementById('param-a').value);
        dist.b = parseFloat(document.getElementById('param-b').value);
        dist.c = parseFloat(document.getElementById('param-c').value);
        minX = dist.a - (dist.b - dist.a) * 0.1;
        maxX = dist.b + (dist.b - dist.a) * 0.1;
    } else if (type === 'linear') {
        dist.a = parseFloat(document.getElementById('param-a').value);
        dist.b = parseFloat(document.getElementById('param-b').value);
        dist.slopeMode = document.getElementById('param-slopeMode').value;
        minX = dist.a - (dist.b - dist.a) * 0.1;
        maxX = dist.b + (dist.b - dist.a) * 0.1;
    } else if (type === 'piecewise') {
        dist.a = parseFloat(document.getElementById('param-a').value);
        dist.m = parseFloat(document.getElementById('param-m').value);
        dist.b = parseFloat(document.getElementById('param-b').value);
        
        let w1 = dist.m - dist.a;
        let w2 = dist.b - dist.m;
        let p1 = 0.6; 
        dist.h1 = p1 / w1;
        dist.h2 = (1 - p1) / w2;
        
        minX = dist.a - (dist.b - dist.a) * 0.1;
        maxX = dist.b + (dist.b - dist.a) * 0.1;
    } else if (type === 'normal') {
        dist.mu = parseFloat(document.getElementById('param-mu').value);
        dist.sigma = parseFloat(document.getElementById('param-sigma').value);
        minX = dist.mu - 4 * dist.sigma;
        maxX = dist.mu + 4 * dist.sigma;
    }

    const probMode = document.getElementById('prob-mode').value;
    const x1_val = parseFloat(document.getElementById('prob-x1').value);
    const x2_val = document.getElementById('prob-x2') ? parseFloat(document.getElementById('prob-x2').value) : null;

    let targetMin = minX, targetMax = maxX;
    if (probMode === 'less') { targetMin = minX; targetMax = x1_val; }
    else if (probMode === 'greater') { targetMin = x1_val; targetMax = maxX; }
    else if (probMode === 'between') { targetMin = x1_val; targetMax = x2_val; }

    // Integración numérica mediante Suma de Riemann (4000 pasos para alta precisión)
    let area = 0;
    const steps = 4000;
    if (targetMax > targetMin) {
        const dx = (targetMax - targetMin) / steps;
        for (let i = 0; i < steps; i++) {
            const xEval = targetMin + (i + 0.5) * dx;
            area += getPDF(xEval, dist) * dx;
        }
    }
    if (area < 0) area = 0;
    if (area > 1) area = 1;
    document.getElementById('probability-output').innerText = area.toFixed(4);

    // Generar datasets de la gráfica
    const graphPoints = 200;
    let labels = [];
    let yPoints = [];
    let yShaded = [];
    const stepGraph = (maxX - minX) / graphPoints;

    for (let i = 0; i <= graphPoints; i++) {
        let curX = minX + i * stepGraph;
        labels.push(curX.toFixed(2));
        let valY = getPDF(curX, dist);
        yPoints.push(valY);

        let isInside = false;
        if (probMode === 'less' && curX <= x1_val) isInside = true;
        if (probMode === 'greater' && curX >= x1_val) isInside = true;
        if (probMode === 'between' && curX >= x1_val && curX <= x2_val) isInside = true;

        yShaded.push(isInside ? valY : null);
    }

    if (simChart) simChart.destroy();
    const ctx = document.getElementById('simChart').getContext('2d');
    simChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'PDF Curve',
                    data: yPoints,
                    borderColor: '#2c5282',
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: 'Region de Probabilidad',
                    data: yShaded,
                    backgroundColor: 'rgba(35, 78, 82, 0.35)',
                    borderColor: 'transparent',
                    pointRadius: 0,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { title: { display: true, text: 'Random Variable X' } },
                y: { title: { display: true, text: 'Density f(x)' }, beginAtZero: true }
            }
        }
    });
}

// =========================================================================
// 5. AJUSTE DE DATOS MULTI-MODELO SIMULTÁNEO (C9 & REQUERIMIENTOS C10)
// =========================================================================
function processAndFitData() {
    const mode = document.getElementById('data-input-mode').value;
    let rawText = "";

    if (mode === 'paste') {
        rawText = document.getElementById('raw-data-input').value;
    } else {
        const fileInput = document.getElementById('file-data-input');
        if (fileInput.files.length === 0 && uploadedDataArray.length === 0) {
            alert("Please select a file first or paste text.");
            return;
        }
        if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            const reader = new FileReader();
            reader.onload = function(e) {
                rawText = e.target.result;
                executeFittingLattice(rawText);
            };
            reader.readAsText(file);
            return;
        }
    }
    executeFittingLattice(rawText);
}

function executeFittingLattice(text) {
    // Limpieza de datos
    let tokens = text.split(/[\s,\n\r]+/);
    let data = tokens.map(t => parseFloat(t)).filter(num => !isNaN(num));

    if (data.length < 5) {
        alert("At least 5 valid numerical values are required for distribution calibration.");
        return;
    }
    uploadedDataArray = data;

    // Métricas descriptivas base
    const n = data.length;
    const minVal = Math.min(...data);
    const maxVal = Math.max(...data);
    const sum = data.reduce((a, b) => a + b, 0);
    const mu = sum / n;
    const variance = data.reduce((a, b) => a + Math.pow(b - mu, 2), 0) / (n - 1);
    const sigma = Math.sqrt(variance);

    // 1. Estimación de Parámetros de los Modelos Exigidos en C10
    // Modelo Normal
    let normDist = { type: 'normal', mu: mu, sigma: sigma };

    // Modelo Lineal Creciente por Defecto
    let linDist = { type: 'linear', a: minVal, b: maxVal, slopeMode: 'increasing' };

    // Modelo Piecewise Uniform
    let mid = (minVal + maxVal) / 2;
    let countLower = data.filter(x => x <= mid).length;
    let w1 = mid - minVal;
    let w2 = maxVal - mid;
    let p1 = countLower / n;
    if(p1 <= 0.05) p1 = 0.5; // Calibración de seguridad contra outliers masivos
    let piecewiseDist = { type: 'piecewise', a: minVal, m: mid, b: maxVal, h1: p1 / w1, h2: (1 - p1) / w2 };

    // Construcción del histograma empírico común
    const binCount = Math.max(5, Math.round(Math.sqrt(n)));
    const binWidth = (maxVal - minVal) / binCount;
    let bins = new Array(binCount).fill(0);

    data.forEach(x => {
        let idx = Math.floor((x - minVal) / binWidth);
        if (idx >= binCount) idx = binCount - 1;
        if (idx < 0) idx = 0;
        bins[idx]++;
    });

    // Puntos del gráfico unificado (Eje X Lineal de Chart.js para superposición perfecta)
    let combinedLabels = [];
    let histogramSeries = [];
    let normSeries = [];
    let linSeries = [];
    let pieceSeries = [];

    const graphSteps = 150;
    const paddingRange = (maxVal - minVal) * 0.15;
    const startGraphX = minVal - paddingRange;
    const endGraphX = maxVal + paddingRange;
    const graphDx = (endGraphX - startGraphX) / graphSteps;

    // Riemann auxiliar para C10 para cada modelo ajustado
    function calculateRiemann(minR, maxR, model) {
        let areaR = 0;
        const stepsR = 1000;
        const dxR = (maxR - minR) / stepsR;
        for(let i=0; i<stepsR; i++) {
            areaR += getPDF(minR + (i+0.5)*dxR, model) * dxR;
        }
        return areaR;
    }

    // Cálculos obligatorios de C10 para cada modelo
    // 1. P(mu - sigma < X < mu + sigma)
    // 2. P(X < mu - 2*sigma o X > mu + 2*sigma) = 1 - P(mu - 2*sigma < X < mu + 2*sigma)
    let p1_norm = calculateRiemann(mu - sigma, mu + sigma, normDist);
    let p2_norm = 1 - calculateRiemann(mu - 2*sigma, mu + 2*sigma, normDist);

    let p1_lin = calculateRiemann(mu - sigma, mu + sigma, linDist);
    let p2_lin = 1 - calculateRiemann(mu - 2*sigma, mu + 2*sigma, linDist);

    let p1_piece = calculateRiemann(mu - sigma, mu + sigma, piecewiseDist);
    let p2_piece = 1 - calculateRiemann(mu - 2*sigma, mu + 2*sigma, piecewiseDist);

    for (let i = 0; i <= graphSteps; i++) {
        let currentX = startGraphX + i * graphDx;
        combinedLabels.push(currentX.toFixed(2));

        // Encontrar la densidad del histograma en este punto X
        let densityHist = 0;
        if (currentX >= minVal && currentX <= maxVal) {
            let bIdx = Math.floor((currentX - minVal) / binWidth);
            if (bIdx >= binCount) bIdx = binCount - 1;
            if (bIdx >= 0) {
                densityHist = bins[bIdx] / (n * binWidth);
            }
        }
        histogramSeries.push(densityHist);
        normSeries.push(getPDF(currentX, normDist));
        linSeries.push(getPDF(currentX, linDist));
        pieceSeries.push(getPDF(currentX, piecewiseDist));
    }

    // Renderizar gráfico con todas las curvas superpuestas al mismo tiempo
    if (fitChart) fitChart.destroy();
    const ctx = document.getElementById('fitChart').getContext('2d');
    fitChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: combinedLabels,
            datasets: [
                {
                    label: 'Empirical Histogram (Density)',
                    data: histogramSeries,
                    backgroundColor: 'rgba(113, 128, 150, 0.25)',
                    borderColor: '#718096',
                    borderWidth: 1,
                    fill: true,
                    stepped: true,
                    order: 4
                },
                {
                    label: 'Fitted Normal Model',
                    data: normSeries,
                    borderColor: '#2b6cb0',
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: false,
                    order: 1
                },
                {
                    label: 'Fitted Linear Model',
                    data: linSeries,
                    borderColor: '#dd6b20',
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: false,
                    order: 2
                },
                {
                    label: 'Fitted Piecewise Uniform',
                    data: pieceSeries,
                    borderColor: '#319795',
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: false,
                    order: 3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { title: { display: true, text: 'Data Dimension Values' } },
                y: { title: { display: true, text: 'Probability Density' }, beginAtZero: true }
            }
        }
    });

    // Impresión detallada de parámetros y cálculos C10 listos para el informe escrito
    let outputHTML = `<strong>📊 DATA DESCRIPTIVE METRICS:</strong>\n`;
    outputHTML += `Sample Size (n): ${n} | Mean (μ): ${mu.toFixed(4)} | Std Dev (σ): ${sigma.toFixed(4)}\n`;
    outputHTML += `Sample Range: [${minVal.toFixed(2)}, ${maxVal.toFixed(2)}]\n\n`;
    
    outputHTML += `<strong>🤖 1. NORMAL MODEL PARAMETERS:</strong>\n`;
    outputHTML += `   μ = ${mu.toFixed(4)}, σ = ${sigma.toFixed(4)}\n`;
    outputHTML += `   • P(μ - σ < X < μ + σ): ${p1_norm.toFixed(4)}\n`;
    outputHTML += `   • P(X < μ - 2σ or X > μ + 2σ): ${p2_norm.toFixed(4)}\n\n`;

    outputHTML += `<strong>🍊 2. LINEAR MODEL PARAMETERS:</strong>\n`;
    outputHTML += `   Interval = [${minVal.toFixed(2)}, ${maxVal.toFixed(2)}], Mode = ${linDist.slopeMode}\n`;
    outputHTML += `   • P(μ - σ < X < μ + σ): ${p1_lin.toFixed(4)}\n`;
    outputHTML += `   • P(X < μ - 2σ or X > μ + 2σ): ${p2_lin.toFixed(4)}\n\n`;

    outputHTML += `<strong>🟢 3. PIECEWISE UNIFORM PARAMETERS:</strong>\n`;
    outputHTML += `   a = ${minVal.toFixed(2)}, m = ${mid.toFixed(2)}, b = ${maxVal.toFixed(2)}\n`;
    outputHTML += `   h1 (Left Height) = ${piecewiseDist.h1.toFixed(4)}, h2 (Right Height) = ${piecewiseDist.h2.toFixed(4)}\n`;
    outputHTML += `   • P(μ - σ < X < μ + σ): ${p1_piece.toFixed(4)}\n`;
    outputHTML += `   • P(X < μ - 2σ or X > μ + 2σ): ${p2_piece.toFixed(4)}\n\n`;
    
    outputHTML += `<em>💡 Todo listo. Usa estas métricas directas y la gráfica para tu informe escrito C10.</em>`;

    document.getElementById('fit-interpretation').innerHTML = outputHTML.replace(/\n/g, "<br>");
}

function exportFittingPDF() {
    if (!fitChart) {
        alert("Compute data modeling configurations prior to PDF generation.");
        return;
    }
    const base64Img = fitChart.toBase64Image();
    const interp = document.getElementById('fit-interpretation').innerHTML;
    
    const element = document.createElement('div');
    element.style.padding = "20px";
    element.innerHTML = `
        <h2 style="color: #2c5282; border-bottom: 2px solid #2c5282; padding-bottom: 5px;">Continuous Probability Suite — Fitting Diagnostics</h2>
        <div style="margin: 15px 0;">
            <h3>1. Multi-Model Statistical Metrics & Calibration</h3>
            <div style="background: #f7fafc; border-left: 4px solid #234e52; padding: 12px; font-family: monospace; font-size: 13px; line-height: 1.4;">
                ${interp}
            </div>
            <h3>2. Visual Assessment (Histogram vs. 3 Fitted Curves)</h3>
            <div style="text-align: center; margin: 15px 0; border: 1px solid #eee; padding: 10px;">
                <img src="${base64Img}" style="width: 100%; max-height: 380px;" />
            </div>
        </div>
    `;
    html2pdf().set({ 
        margin: 15, 
        filename: `Multi_Model_Calibrations.pdf`, 
        image: { type: 'jpeg', quality: 0.98 }, 
        html2canvas: { scale: 2 }, 
        jsPDF: { format: 'a4', orientation: 'portrait' } 
    }).from(element).save();
}

// =========================================================================
// 6. DISPARADORES E INICIALIZACIÓN GLOBAL
// =========================================================================
document.getElementById('dist-type').addEventListener('change', () => {
    updateDistFields();
    updateSimulation();
});

// Inicialización del entorno al arranque
updateDistFields();
updateProbFields();
updateSimulation();
