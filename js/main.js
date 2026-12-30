// main.js - Wrapper de todas as funções principais da página

// ==========================================
// 1. Funções de cálculo de juros
// ==========================================

function calculateCompoundInterest({
    principal, annualRate, years, compoundFreq,
    depositAmount = 0, depositFreq = 12, depositAtEnd = true,
    taxRate = 0, taxAnnually = false
}) {
    const rateDecimal = annualRate / 100;
    const taxDecimal = taxRate / 100;
    
    let schedule = [];
    let currentBalance = principal;
    let totalPrincipal = principal;
    let totalInterest = 0;
    let totalTaxPaid = 0;
    
    const simPeriods = years * 12; 
    let reportIntervalMonths = 12;
    if (simPeriods <= 24) reportIntervalMonths = 1;
    
    for (let month = 1; month <= simPeriods; month++) {
        let interestThisMonth = 0;
        let depositThisMonth = 0;
        
        let isDepositMonth = (month % (12 / depositFreq)) === 0;
        if (isDepositMonth && !depositAtEnd) {
            currentBalance += depositAmount;
            depositThisMonth += depositAmount;
            totalPrincipal += depositAmount;
        }
        
        let effectiveMonthlyRate = Math.pow(1 + rateDecimal / compoundFreq, compoundFreq / 12) - 1;
        interestThisMonth = currentBalance * effectiveMonthlyRate;
        currentBalance += interestThisMonth;
        totalInterest += interestThisMonth;
        
        if (isDepositMonth && depositAtEnd) {
            currentBalance += depositAmount;
            depositThisMonth += depositAmount;
            totalPrincipal += depositAmount;
        }
        
        let taxThisMonth = 0;
        let isYearEnd = (month % 12) === 0;
        if (taxAnnually && isYearEnd) {
            let interestThisYear = totalInterest - (schedule.length > 0 ? schedule[schedule.length-1].cumulativeInterest : 0);
            taxThisMonth = interestThisYear * taxDecimal;
            currentBalance -= taxThisMonth;
            totalTaxPaid += taxThisMonth;
        }

        let isReportMonth = (month % reportIntervalMonths) === 0;
        if (isReportMonth || month === simPeriods) {
            schedule.push({
                month: month,
                year: month / 12,
                balance: currentBalance,
                totalPrincipal: totalPrincipal,
                cumulativeInterest: totalInterest,
                cumulativeTax: totalTaxPaid
            });
        }
    }

    if (!taxAnnually && taxRate > 0) {
        let finalTax = totalInterest * taxDecimal;
        currentBalance -= finalTax;
        totalTaxPaid = finalTax;
        
        let lastPoint = schedule[schedule.length - 1];
        lastPoint.balance = currentBalance;
        lastPoint.cumulativeTax = totalTaxPaid;
    }

    return {
        totalBalance: currentBalance,
        totalPrincipal: totalPrincipal,
        totalInterest: totalInterest,
        totalTax: totalTaxPaid,
        schedule: schedule
    };
}

function calculateSimpleInterest(principal, annualRate, years, depositAmount = 0, depositFreq = 12) {
    const rateDecimal = annualRate / 100;
    let schedule = [];
    let currentPrincipal = principal;
    let totalInterest = 0;
    
    // simulação mensal
    const simPeriods = Math.round(years * 12); 
    const monthlyRate = rateDecimal / 12;
    
    let reportIntervalMonths = 12;
    if (simPeriods <= 24) reportIntervalMonths = 1;
    
    // valor inicial para zero anos/meses
    if (simPeriods === 0) {
        schedule.push({ month: 0, year: 0, balance: principal, totalPrincipal: principal, cumulativeInterest: 0, cumulativeTax: 0 });
    }

    for (let month = 1; month <= simPeriods; month++) {
        // Juros sobre o capítal inicial apenas
        let interestThisMonth = currentPrincipal * monthlyRate;
        totalInterest += interestThisMonth;
        
        // Aportes mensais
        let isDepositMonth = (month % (12 / depositFreq)) === 0;
        if (isDepositMonth) {
            currentPrincipal += depositAmount;
        }

        let isReportMonth = (month % reportIntervalMonths) === 0;
        if (isReportMonth || month === simPeriods) {
            schedule.push({
                month: month,
                year: month / 12,
                balance: currentPrincipal + totalInterest,
                totalPrincipal: currentPrincipal,
                cumulativeInterest: totalInterest,
                cumulativeTax: 0
            });
        }
    }

    return {
        totalBalance: currentPrincipal + totalInterest,
        totalPrincipal: currentPrincipal,
        totalInterest: totalInterest,
        schedule: schedule
    };
}

function calculateTimeToGoal(target, principal, depositAmount, depositFreq, annualRate, taxEnabled = false, taxPreset = 'manual', taxRateVal = 0) {
    let balance = principal;
    let months = 0;
    const monthlyRate = (annualRate / 100) / 12;
    
    // Verificar se o saldo é suficiente para bater a meta
    if (balance * monthlyRate + (depositAmount * (depositFreq / 12)) <= 0 && target > principal) {
        return -1; 
    }

    while (months < 1200) {
        let currentTaxRate = 0;
        if (taxEnabled) {
            let years = months / 12;
            let avgYears = years;
            if (taxPreset === 'br-regressiva') {
                if (depositAmount > 0) {
                    const totalDep = depositAmount * (months / (12/depositFreq));
                    if (principal + totalDep > 0) {
                        avgYears = (principal * years + totalDep * (years / 2)) / (principal + totalDep);
                    }
                }
                if (avgYears <= 0.5) currentTaxRate = 0.225;
                else if (avgYears <= 1.0) currentTaxRate = 0.200;
                else if (avgYears <= 2.0) currentTaxRate = 0.175;
                else currentTaxRate = 0.150;
            } else {
                currentTaxRate = taxRateVal / 100;
            }
        }
        
        let totalPrincipal = principal + depositAmount * Math.floor(months / (12/depositFreq));
        let totalInterest = balance - totalPrincipal;
        if (totalInterest < 0) totalInterest = 0;
        let netBalance = balance - (totalInterest * currentTaxRate);
        
        if (netBalance >= target) break;
        
        balance += balance * monthlyRate;
        if (months % (12 / depositFreq) === 0) {
            balance += depositAmount;
        }
        months++;
    }

    return months / 12; 
}

function calculateRateToGoal(target, principal, depositAmount, depositFreq, years, taxEnabled = false, taxPreset = 'manual', taxRateVal = 0) {
    const totalMonths = years * 12;
    // Verifica se não será depositado mais do que a meta (não precisa de juros)
    if (target <= principal + (depositAmount * depositFreq * years)) {
        return 0;
    }

    let lowRate = 0;
    let highRate = 1.0; 
    let estimatedRate = 0.05;
    
    let currentTaxRate = 0;
    if (taxEnabled) {
        let avgYears = years;
        if (taxPreset === 'br-regressiva') {
            if (depositAmount > 0) {
                const totalDep = depositAmount * depositFreq * years;
                if (principal + totalDep > 0) {
                    avgYears = (principal * years + totalDep * (years / 2)) / (principal + totalDep);
                }
            }
            if (avgYears <= 0.5) currentTaxRate = 0.225;
            else if (avgYears <= 1.0) currentTaxRate = 0.200;
            else if (avgYears <= 2.0) currentTaxRate = 0.175;
            else currentTaxRate = 0.150;
        } else {
            currentTaxRate = taxRateVal / 100;
        }
    }
    
    for (let i = 0; i < 50; i++) { 
        estimatedRate = (lowRate + highRate) / 2;
        let monthlyRate = estimatedRate / 12;
        
        let balance = principal;
        let totalPrincipal = principal;
        for (let m = 0; m < totalMonths; m++) {
            balance += balance * monthlyRate;
            if (m % (12 / depositFreq) === 0) {
                balance += depositAmount;
                totalPrincipal += depositAmount;
            }
        }
        
        let totalInterest = balance - totalPrincipal;
        if (totalInterest < 0) totalInterest = 0;
        let netBalance = balance - (totalInterest * currentTaxRate);
        
        if (netBalance > target) {
            highRate = estimatedRate;
        } else {
            lowRate = estimatedRate;
        }
    }
    
    return estimatedRate * 100; 
}


// ==========================================
// 2. Renderização dos gráficos
// ==========================================

let growthChartInstance = null;
let breakdownChartInstance = null;

function renderCharts(schedule, breakdown) {
    const growthCtx = document.getElementById('growthChart');
    const breakdownCtx = document.getElementById('breakdownChart');
    
    if (!growthCtx || !breakdownCtx) return;

    const style = getComputedStyle(document.body);
    const colorSecondary = style.getPropertyValue('--text-secondary').trim() || '#94a3b8';

    const lastItem = schedule[schedule.length - 1];
    const useMonths = lastItem && lastItem.month !== undefined && lastItem.month <= 24;

    const labels = schedule.map(item => {
        if (item.month === 0 || item.year === 0) return "Início";
        if (useMonths) {
            return `Mês ${item.month}`;
        }
        return `Ano ${Math.round(item.year)}`;
    });
    
    const principalData = schedule.map(item => item.totalPrincipal);
    const interestData = schedule.map(item => item.cumulativeInterest);

    if (growthChartInstance) {
        growthChartInstance.destroy();
    }

    Chart.defaults.color = colorSecondary;
    Chart.defaults.font.family = "'Outfit', sans-serif";

    growthChartInstance = new Chart(growthCtx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Total Investido',
                    data: principalData,
                    backgroundColor: 'rgba(60, 110, 255, 0.85)',
                    borderColor: 'rgba(60, 110, 255, 1)',
                    borderWidth: 1,
                    stack: 'Stack 0',
                },
                {
                    label: 'Juros Acumulados',
                    data: interestData,
                    backgroundColor: 'rgba(0, 120, 85, 0.85)',
                    borderColor: 'rgba(0, 120, 85, 1)',
                    borderWidth: 1,
                    stack: 'Stack 0',
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) label += ': ';
                            if (context.parsed.y !== null) {
                                label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y);
                            }
                            return label;
                        }
                    }
                },
                legend: {
                    position: 'top',
                }
            },
            scales: {
                x: { stacked: true, grid: { color: 'rgba(255,255,255,0.05)' } },
                y: { 
                    stacked: true, 
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: {
                        callback: function(value) {
                            return 'R$ ' + value.toLocaleString('pt-BR');
                        }
                    }
                }
            }
        }
    });

    if (breakdownChartInstance) {
        breakdownChartInstance.destroy();
    }

    breakdownChartInstance = new Chart(breakdownCtx, {
        type: 'doughnut',
        data: {
            labels: [
                `Investimento: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(breakdown.principal)}`, 
                `Juros Líquidos: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(breakdown.interest)}`, 
                `Impostos: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(breakdown.tax)}`
            ],
            datasets: [{
                data: [breakdown.principal, breakdown.interest, breakdown.tax],
                backgroundColor: [
                    'rgba(60, 110, 255, 0.85)', 
                    'rgba(0, 120, 85, 0.85)', 
                    'rgba(225, 120, 40, 0.85)'  
                ],
                borderColor: [
                    'rgba(60, 110, 255, 1)',
                    'rgba(0, 120, 85, 1)',
                    'rgba(225, 120, 40, 1)'
                ],
                borderWidth: 1,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: { position: 'bottom' },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let value = context.parsed;
                            return ' ' + new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
                        }
                    }
                }
            }
        }
    });
}


// ==========================================
// 3. Lógica de UI e calls de API
// ==========================================

const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

const marketRates = {
    cdi: 10.4, // Fallback
    selic: 10.5, // Fallback
    ipca: 4.5, // Fallback
    fetched: false
};

function loadCachedMarketRates() {
    const cachedStr = localStorage.getItem('cachedMarketRates');
    if (!cachedStr) return false;
    try {
        const cachedRates = JSON.parse(cachedStr);
        if (typeof cachedRates.cdi === 'number') marketRates.cdi = cachedRates.cdi;
        if (typeof cachedRates.selic === 'number') marketRates.selic = cachedRates.selic;
        if (typeof cachedRates.ipca === 'number') marketRates.ipca = cachedRates.ipca;
        marketRates.fetched = true;
        return true;
    } catch (e) {
        return false;
    }
}

async function fetchMarketRates() {
    const banner = document.getElementById('market-rates-banner');
    const triggerActiveRecalc = () => {
        const activeForm = document.querySelector('.calculator-form.active');
        if (activeForm && activeForm.checkValidity()) {
            activeForm.dispatchEvent(new Event('submit'));
        }
    };

    try {
        const cdiUrl = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json';
        const selicUrl = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json';
        const ipcaUrl = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.13522/dados/ultimos/1?formato=json';

        const [cdiRes, selicRes, ipcaRes] = await Promise.allSettled([
            fetch(cdiUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
            fetch(selicUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
            fetch(ipcaUrl).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        ]);

        let updatedCount = 0;
        if (cdiRes.status === 'fulfilled' && cdiRes.value && cdiRes.value[0]) {
            marketRates.cdi = parseFloat(cdiRes.value[0].valor);
            updatedCount++;
        }
        if (selicRes.status === 'fulfilled' && selicRes.value && selicRes.value[0]) {
            marketRates.selic = parseFloat(selicRes.value[0].valor);
            updatedCount++;
        }
        if (ipcaRes.status === 'fulfilled' && ipcaRes.value && ipcaRes.value[0]) {
            marketRates.ipca = parseFloat(ipcaRes.value[0].valor);
            updatedCount++;
        }

        if (updatedCount === 0) {
            throw new Error('Nenhuma taxa pôde ser obtida do BCB');
        }

        marketRates.fetched = true;
        localStorage.setItem('cachedMarketRates', JSON.stringify(marketRates));
        localStorage.setItem('cachedMarketRatesTime', new Date().getTime());

        if (banner) {
            banner.innerHTML = `<span class="pulse-dot success"></span> SELIC: ${marketRates.selic.toFixed(2).replace('.',',')}% | CDI: ${marketRates.cdi.toFixed(2).replace('.',',')}% | IPCA: ${marketRates.ipca.toFixed(2).replace('.',',')}%`;
        }

        triggerActiveRecalc();
    } catch (error) {
        console.error("Erro ao buscar taxas do BCB:", error);

        if (loadCachedMarketRates()) {
            if (banner) {
                banner.innerHTML = `<span class="pulse-dot warning" style="background-color: #f59e0b; box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7);"></span> Modo Offline (Cache) - SELIC: ${marketRates.selic.toFixed(2).replace('.',',')}% | CDI: ${marketRates.cdi.toFixed(2).replace('.',',')}% | IPCA: ${marketRates.ipca.toFixed(2).replace('.',',')}%`;
            }
            triggerActiveRecalc();
            return;
        }

        if (banner) {
            banner.innerHTML = `<span class="pulse-dot error"></span> Offline. Usando taxas estimadas - SELIC: ${marketRates.selic.toFixed(2).replace('.',',')}% | CDI: ${marketRates.cdi.toFixed(2).replace('.',',')}% | IPCA: ${marketRates.ipca.toFixed(2).replace('.',',')}%`;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    
    // Service Worker para PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('Service Worker Registrado!', reg))
            .catch(err => console.error('Erro no Service Worker', err));
    }
    
    loadCachedMarketRates();
    fetchMarketRates();

    // --- Config and State for UI Enhancements ---
    let lastCalculationResult = null;

    function parseCurrencyToFloat(str) {
        if (!str) return 0;
        const cleanStr = str.replace(/\D/g, '');
        if (!cleanStr) return 0;
        return parseFloat(cleanStr) / 100;
    }

    function formatCurrencyBRL(value) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    }

    const currencyInputIds = [
        'ci-principal', 'ci-deposit',
        'si-principal', 'si-deposit',
        'tg-target', 'tg-principal', 'tg-deposit',
        'rg-target', 'rg-principal', 'rg-deposit'
    ];

    currencyInputIds.forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            const initialVal = parseFloat(input.value) || 0;
            input.value = formatCurrencyBRL(initialVal);
            
            input.addEventListener('input', (e) => {
                let digits = e.target.value.replace(/\D/g, '');
                if (!digits) digits = '0';
                const floatVal = parseFloat(digits) / 100;
                e.target.value = formatCurrencyBRL(floatVal);
            });
        }
    });

    const calculatorDetails = {
        'compound-interest': {
            title: "Juros Compostos",
            info: "Calcula o crescimento de um investimento onde os juros de cada período são somados ao capital e passam a render juros no período seguinte (efeito bola de neve). Ideal para investimentos de médio e longo prazo, como Tesouro Direto, CDB e poupança."
        },
        'simple-interest': {
            title: "Juros Simples",
            info: "Calcula o rendimento onde os juros incidem apenas sobre o valor inicial (capital principal) ao longo de todo o tempo. A taxa não se acumula sobre os juros anteriores. Comum em empréstimos de curto prazo e parcelamentos simples."
        },
        'time-to-goal': {
            title: "Tempo para Meta",
            info: "Descobre quanto tempo (em meses e anos) será necessário poupar e investir para atingir um valor final desejado (sua meta), considerando o seu capital inicial, aportes periódicos e taxa de rentabilidade estimada."
        },
        'rate-to-goal': {
            title: "Taxa para Meta",
            info: "Calcula qual deve ser a taxa de juros necessária (anual ou mensal) para alcançar o seu objetivo financeiro dentro do prazo estipulado, considerando seu capital inicial e aportes periódicos."
        },
        'rate-converter': {
            title: "Conversor de Taxas",
            info: "Converte taxas entre diferentes frequências (anual, semestral, trimestral, bimestral, mensal e diária) nos regimes composto (equivalente) e simples (proporcional). Também permite descontar Imposto de Renda e comparar investimentos isentos (LCI/LCA) com tributados (CDB/Tesouro) em % do CDI e % da SELIC."
        }
    };

    // --- Abas ---
    const navBtns = document.querySelectorAll('.nav-btn');
    const forms = document.querySelectorAll('.calculator-form');
    const goalPanel = document.getElementById('goal-result-panel');
    const summaryCards = document.querySelector('.results-section > .summary-cards');
    const chartsContainer = document.querySelector('.charts-container');
    const converterResults = document.getElementById('converter-results');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            navBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const targetKey = btn.getAttribute('data-target');
            const targetId = targetKey + '-form';
            forms.forEach(f => {
                if (f.id === targetId) f.classList.add('active');
                else f.classList.remove('active');
                f.classList.remove('hidden');
            });

            if (targetKey === 'rate-converter') {
                if (summaryCards) summaryCards.classList.add('hidden');
                if (goalPanel) goalPanel.classList.add('hidden');
                if (chartsContainer) chartsContainer.classList.add('hidden');
                if (converterResults) converterResults.classList.remove('hidden');
            } else {
                if (converterResults) converterResults.classList.add('hidden');
                if (chartsContainer) chartsContainer.classList.remove('hidden');
                if (targetId.includes('goal')) {
                    if (summaryCards) summaryCards.classList.add('hidden');
                    if (goalPanel) goalPanel.classList.remove('hidden');
                } else {
                    if (summaryCards) summaryCards.classList.remove('hidden');
                    if (goalPanel) goalPanel.classList.add('hidden');
                }
            }

            // Update Current Title
            const titleEl = document.getElementById('current-calculator-title');
            if (titleEl && calculatorDetails[targetKey]) {
                titleEl.textContent = calculatorDetails[targetKey].title;
            }

            // Reset Info Card visibility on switch
            const infoCard = document.getElementById('calculator-info-card');
            if (infoCard) {
                infoCard.classList.add('hidden');
            }

            document.getElementById(targetId).dispatchEvent(new Event('submit'));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });

    // --- Info Button / Card Toggle ---
    const btnInfo = document.getElementById('btn-info-calculator');
    const infoCard = document.getElementById('calculator-info-card');
    const infoText = document.getElementById('calculator-info-text');

    if (btnInfo && infoCard && infoText) {
        btnInfo.addEventListener('click', () => {
            const activeBtn = document.querySelector('.nav-btn.active');
            if (activeBtn) {
                const targetKey = activeBtn.getAttribute('data-target');
                if (calculatorDetails[targetKey]) {
                    infoText.textContent = calculatorDetails[targetKey].info;
                    infoCard.classList.toggle('hidden');
                }
            }
        });
    }

    // --- Formulários ---
    const ciForm = document.getElementById('compound-interest-form');
    const siForm = document.getElementById('simple-interest-form');
    const tgForm = document.getElementById('time-to-goal-form');
    const rgForm = document.getElementById('rate-to-goal-form');
    const rcForm = document.getElementById('rate-converter-form');

    [ciForm, siForm, tgForm, rgForm, rcForm].forEach(form => {
        if (!form) return;
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            handleCalculation(form.id);
        });
        
        const inputs = form.querySelectorAll('input, select');
        inputs.forEach(input => {
            const triggerCalc = () => {
                if (form.checkValidity()) {
                    handleCalculation(form.id);
                }
            };
            input.addEventListener('input', triggerCalc);
            input.addEventListener('change', triggerCalc);
        });
    });

    // --- Aportes ---
    ['ci', 'si', 'tg', 'rg'].forEach(prefix => {
        const checkbox = document.getElementById(`${prefix}-has-deposit`);
        const section = document.getElementById(`${prefix}-deposit-section`);
        if(checkbox && section) {
            const updateVisibility = () => {
                section.style.display = checkbox.checked ? 'block' : 'none';
            };
            checkbox.addEventListener('change', () => {
                updateVisibility();
                const formId = prefix === 'ci' ? 'compound-interest-form' : 
                               prefix === 'si' ? 'simple-interest-form' : 
                               prefix === 'tg' ? 'time-to-goal-form' : 'rate-to-goal-form';
                if(document.getElementById(formId).checkValidity()) handleCalculation(formId);
            });
            updateVisibility();
        }
    });

    // --- Dedução de impostos na fonte (p/ juros simples e compostos) ---
    document.getElementById('ci-tax-preset').addEventListener('change', (e) => {
        const rateGroup = document.getElementById('ci-tax-rate-group');
        const annualGroup = document.getElementById('ci-tax-annual-group');
        const presetGroup = e.target.closest('.form-group');
        if (e.target.value === 'manual') {
            rateGroup.style.display = 'flex';
            annualGroup.style.display = 'flex';
            if (presetGroup) presetGroup.classList.remove('full-width');
        } else {
            rateGroup.style.display = 'none';
            annualGroup.style.display = 'none';
            if (presetGroup) presetGroup.classList.add('full-width');
        }
        if (ciForm.checkValidity()) handleCalculation(ciForm.id);
    });

    // --- Dedução de impostos na fonte (p/ meta de tempo e taxa) ---
    ['tg', 'rg'].forEach(prefix => {
        const checkbox = document.getElementById(`${prefix}-has-tax`);
        const section = document.getElementById(`${prefix}-tax-section`);
        const preset = document.getElementById(`${prefix}-tax-preset`);
        const rateGroup = document.getElementById(`${prefix}-tax-rate-group`);
        const formId = prefix === 'tg' ? 'time-to-goal-form' : 'rate-to-goal-form';

        if (checkbox && section) {
            checkbox.addEventListener('change', () => {
                section.style.display = checkbox.checked ? 'block' : 'none';
                if(document.getElementById(formId).checkValidity()) handleCalculation(formId);
            });
        }
        if (preset && rateGroup) {
            preset.addEventListener('change', (e) => {
                const presetGroup = e.target.closest('.form-group');
                if (e.target.value === 'manual') {
                    rateGroup.style.display = 'flex';
                    if (presetGroup) presetGroup.classList.remove('full-width');
                } else {
                    rateGroup.style.display = 'none';
                    if (presetGroup) presetGroup.classList.add('full-width');
                }
                if(document.getElementById(formId).checkValidity()) handleCalculation(formId);
            });
        }
    });

    // --- Controle de exibição da Frequência da Taxa conforme indexador escolhido ---
    const updateRateTypeVisibility = (prefix) => {
        const rateTypeSelect = document.getElementById(`${prefix}-rate-type`);
        if (!rateTypeSelect) return;
        
        const rateType = rateTypeSelect.value;
        const freqGroup = document.getElementById(`${prefix}-rate-freq`).closest('.form-group');
        const rateInput = document.getElementById(`${prefix}-rate`);
        const rateGroup = rateInput.closest('.form-group');
        const rateLabel = document.getElementById(`${prefix}-rate-label`);
        const formId = prefix === 'ci' ? 'compound-interest-form' : 'simple-interest-form';
        const form = document.getElementById(formId);

        if (rateType === 'fixed') {
            if (freqGroup) freqGroup.style.display = 'flex';
            if (rateGroup) rateGroup.classList.remove('full-width');
            if (rateLabel) rateLabel.textContent = 'Valor (%)';
        } else {
            if (freqGroup) freqGroup.style.display = 'none';
            if (rateGroup) rateGroup.classList.add('full-width');
            
            if (rateLabel) {
                if (rateType === 'cdi') {
                    rateLabel.textContent = '% do CDI';
                } else if (rateType === 'selic') {
                    rateLabel.textContent = prefix === 'ci' ? 'Taxa Fixa (% a.a.)' : '% da SELIC';
                } else if (rateType === 'ipca') {
                    rateLabel.textContent = 'Taxa Fixa (% a.a.)';
                }
            }
        }
        if (form && form.classList.contains('active') && form.checkValidity()) {
            handleCalculation(formId);
        }
    };

    ['ci', 'si'].forEach(prefix => {
        const select = document.getElementById(`${prefix}-rate-type`);
        if (select) {
            select.addEventListener('change', () => updateRateTypeVisibility(prefix));
            // Trigger initially to align with values on load
            updateRateTypeVisibility(prefix);
        }
    });

    // --- Controles do Conversor de Taxas ---
    const rcRateType = document.getElementById('rc-rate-type');
    const rcSourceFreqGroup = document.getElementById('rc-source-freq-group');
    const rcRateGroup = document.getElementById('rc-rate-group');
    const rcRateLabel = document.getElementById('rc-rate-label');
    const rcHasTax = document.getElementById('rc-has-tax');
    const rcTaxSection = document.getElementById('rc-tax-section');
    const rcTaxPreset = document.getElementById('rc-tax-preset');
    const rcTaxPresetGroup = document.getElementById('rc-tax-preset-group');
    const rcTaxRateGroup = document.getElementById('rc-tax-rate-group');

    const updateRcRateTypeVisibility = () => {
        if (!rcRateType) return;
        const type = rcRateType.value;
        if (type === 'fixed') {
            if (rcSourceFreqGroup) rcSourceFreqGroup.style.display = 'flex';
            if (rcRateGroup) rcRateGroup.classList.remove('full-width');
            if (rcRateLabel) rcRateLabel.textContent = 'Valor (%)';
        } else {
            if (rcSourceFreqGroup) rcSourceFreqGroup.style.display = 'none';
            if (rcRateGroup) rcRateGroup.classList.add('full-width');
            if (rcRateLabel) {
                rcRateLabel.textContent = type === 'cdi' ? '% do CDI' : '% da SELIC';
            }
        }
    };

    const updateRcTaxVisibility = () => {
        if (rcTaxSection && rcHasTax) {
            rcTaxSection.style.display = rcHasTax.checked ? 'block' : 'none';
        }
        if (rcTaxPreset && rcTaxRateGroup && rcTaxPresetGroup) {
            if (rcTaxPreset.value === 'manual') {
                rcTaxRateGroup.style.display = 'flex';
                rcTaxPresetGroup.classList.remove('full-width');
            } else {
                rcTaxRateGroup.style.display = 'none';
                rcTaxPresetGroup.classList.add('full-width');
            }
        }
    };

    if (rcRateType) {
        rcRateType.addEventListener('change', () => {
            updateRcRateTypeVisibility();
            if (rcForm && rcForm.classList.contains('active') && rcForm.checkValidity()) {
                handleCalculation(rcForm.id);
            }
        });
        updateRcRateTypeVisibility();
    }

    if (rcHasTax) {
        rcHasTax.addEventListener('change', () => {
            updateRcTaxVisibility();
            if (rcForm && rcForm.classList.contains('active') && rcForm.checkValidity()) {
                handleCalculation(rcForm.id);
            }
        });
    }

    if (rcTaxPreset) {
        rcTaxPreset.addEventListener('change', () => {
            updateRcTaxVisibility();
            if (rcForm && rcForm.classList.contains('active') && rcForm.checkValidity()) {
                handleCalculation(rcForm.id);
            }
        });
    }
    updateRcTaxVisibility();

    function formatPctBR(value, decimals = 2) {
        return value.toLocaleString('pt-BR', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }) + '%';
    }

    function calculateAndRenderRateConverter() {
        const regime = document.getElementById('rc-regime').value; // 'compound' | 'simple'
        const rateType = document.getElementById('rc-rate-type').value; // 'fixed' | 'cdi' | 'selic'
        const inputRate = parseFloat(document.getElementById('rc-rate').value) || 0;
        const srcFreq = rateType === 'fixed' ? parseInt(document.getElementById('rc-source-freq').value, 10) : 1;

        const hasTax = document.getElementById('rc-has-tax').checked;
        const taxPreset = document.getElementById('rc-tax-preset').value;
        let taxRatePct = 0;
        if (hasTax) {
            taxRatePct = taxPreset === 'manual'
                ? (parseFloat(document.getElementById('rc-tax-rate').value) || 0)
                : parseFloat(taxPreset);
        }
        const taxDecimal = Math.max(0, Math.min(100, taxRatePct)) / 100;

        // Taxa anual bruta (em decimal)
        let grossAnnualDec = 0;
        if (rateType === 'cdi') {
            grossAnnualDec = (inputRate / 100) * (marketRates.cdi / 100);
        } else if (rateType === 'selic') {
            grossAnnualDec = (inputRate / 100) * (marketRates.selic / 100);
        } else {
            const rDec = inputRate / 100;
            if (regime === 'compound') {
                grossAnnualDec = Math.pow(1 + rDec, srcFreq) - 1;
            } else {
                grossAnnualDec = rDec * srcFreq;
            }
        }

        // Taxa anual líquida (em decimal)
        const netAnnualDec = grossAnnualDec * (1 - taxDecimal);

        const convertFromAnnual = (annualDec, targetFreq) => {
            if (regime === 'compound') {
                return (Math.pow(1 + annualDec, 1 / targetFreq) - 1) * 100;
            }
            return (annualDec / targetFreq) * 100;
        };

        const grossAnnualPct = grossAnnualDec * 100;
        const netAnnualPct = netAnnualDec * 100;
        const netMonthlyPct = convertFromAnnual(netAnnualDec, 12);

        const cdiEquivPct = marketRates.cdi > 0 ? (netAnnualPct / marketRates.cdi) * 100 : 0;
        const selicEquivPct = marketRates.selic > 0 ? (netAnnualPct / marketRates.selic) * 100 : 0;

        // Atualiza cards de resumo
        document.getElementById('rc-res-gross-annual').textContent = formatPctBR(grossAnnualPct, 2);
        document.getElementById('rc-res-net-annual').textContent = formatPctBR(netAnnualPct, 2);
        document.getElementById('rc-res-net-monthly').textContent = formatPctBR(netMonthlyPct, 3);
        document.getElementById('rc-res-cdi-equiv').textContent = formatPctBR(cdiEquivPct, 2);
        document.getElementById('rc-res-selic-equiv').textContent = formatPctBR(selicEquivPct, 2);
        document.getElementById('rc-res-regime').textContent = regime === 'compound' ? 'Composta' : 'Simples';

        const taxBadge = document.getElementById('rc-res-tax-badge');
        if (taxBadge) {
            if (hasTax && taxRatePct > 0) {
                taxBadge.textContent = `IR aplicado: ${taxRatePct.toFixed(1).replace('.0', '')}%`;
                taxBadge.classList.remove('hidden');
            } else {
                taxBadge.textContent = 'Isento de IR';
                taxBadge.classList.remove('hidden');
            }
        }

        // Tabela por frequência
        const freqSubtitle = document.getElementById('rc-freq-subtitle');
        if (freqSubtitle) {
            freqSubtitle.textContent = regime === 'compound'
                ? 'Taxas equivalentes (juros compostos)'
                : 'Taxas proporcionais (juros simples)';
        }

        const colNetHeader = document.getElementById('rc-col-net-header');
        if (colNetHeader) {
            colNetHeader.textContent = hasTax && taxRatePct > 0
                ? `Taxa Líquida (IR ${taxRatePct.toFixed(1).replace('.0', '')}%)`
                : 'Taxa Líquida (Isenta)';
        }

        const frequencies = [
            { freq: 1, label: 'Anual (a.a.)', decimals: 2 },
            { freq: 2, label: 'Semestral (a.s.)', decimals: 2 },
            { freq: 4, label: 'Trimestral (a.t.)', decimals: 2 },
            { freq: 6, label: 'Bimestral (a.b.)', decimals: 2 },
            { freq: 12, label: 'Mensal (a.m.)', decimals: 3 },
            { freq: 252, label: 'Diária útil (252 d.u.)', decimals: 4 },
            { freq: 365, label: 'Diária corrida (365 dias)', decimals: 4 }
        ];

        const freqBody = document.getElementById('rc-freq-table-body');
        if (freqBody) {
            freqBody.innerHTML = '';
            frequencies.forEach(item => {
                const tr = document.createElement('tr');
                if (item.freq === srcFreq) tr.classList.add('is-source-row');

                const grossVal = convertFromAnnual(grossAnnualDec, item.freq);
                const netVal = convertFromAnnual(netAnnualDec, item.freq);

                tr.innerHTML = `
                    <td>${item.label}</td>
                    <td>${formatPctBR(grossVal, item.decimals)}</td>
                    <td>${formatPctBR(netVal, item.decimals)}</td>
                `;
                freqBody.appendChild(tr);
            });
        }

        // Tabela de equivalência (Gross-up para títulos tributados)
        const explEl = document.getElementById('rc-equiv-explanation');
        if (explEl) {
            if (hasTax && taxRatePct > 0) {
                explEl.textContent = `Sua taxa líquida de ${formatPctBR(netAnnualPct, 2)} a.a. equivale a um investimento isento de IR (LCI/LCA/CRI/CRA) pagando ${formatPctBR(cdiEquivPct, 2)} do CDI ou ${formatPctBR(selicEquivPct, 2)} da SELIC (com CDI em ${formatPctBR(marketRates.cdi, 2)} e SELIC em ${formatPctBR(marketRates.selic, 2)}).`;
            } else {
                explEl.textContent = `Considerando isenção de IR, sua taxa líquida de ${formatPctBR(netAnnualPct, 2)} a.a. (${formatPctBR(cdiEquivPct, 2)} do CDI) equivale aos seguintes títulos tributados (CDB/Tesouro) em cada faixa de prazo:`;
            }
        }

        const brackets = [
            { label: 'Até 180 dias (22,5%)', rate: 0.225 },
            { label: '181 a 360 dias (20,0%)', rate: 0.20 },
            { label: '361 a 720 dias (17,5%)', rate: 0.175 },
            { label: 'Acima de 720 dias (15,0%)', rate: 0.15 }
        ];

        const grossupBody = document.getElementById('rc-grossup-table-body');
        if (grossupBody) {
            grossupBody.innerHTML = '';
            brackets.forEach(b => {
                const eqGrossAnnualPct = netAnnualPct / (1 - b.rate);
                const eqCdiPct = marketRates.cdi > 0 ? (eqGrossAnnualPct / marketRates.cdi) * 100 : 0;
                const eqSelicPct = marketRates.selic > 0 ? (eqGrossAnnualPct / marketRates.selic) * 100 : 0;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${b.label}</td>
                    <td>${formatPctBR(eqGrossAnnualPct, 2)}</td>
                    <td>${formatPctBR(eqCdiPct, 2)}</td>
                    <td>${formatPctBR(eqSelicPct, 2)}</td>
                `;
                grossupBody.appendChild(tr);
            });
        }
    }

    // --- Calcula tudo ---
    function handleCalculation(formId) {
        if (formId === 'rate-converter-form') {
            calculateAndRenderRateConverter();
            return;
        }
        if (formId === 'compound-interest-form') {
            const principal = parseCurrencyToFloat(document.getElementById('ci-principal').value);
            const rateType = document.getElementById('ci-rate-type').value;
            let userRate = parseFloat(document.getElementById('ci-rate').value);
            
            if (rateType === 'cdi') {
                // para investimentos % do CDI
                userRate = (userRate / 100) * marketRates.cdi;
            } else if (rateType === 'selic') {
                // para investimentos Selic + Fixa
                userRate = ((1 + marketRates.selic / 100) * (1 + userRate / 100) - 1) * 100;
            } else if (rateType === 'ipca') {
                // Para investimentos IPCA + Fixa
                userRate = ((1 + marketRates.ipca / 100) * (1 + userRate / 100) - 1) * 100;
            }

            let rateFreq = parseInt(document.getElementById('ci-rate-freq').value);
            if (rateType !== 'fixed') {
                rateFreq = 1;
            }
            const rate = userRate * rateFreq; // Converter para taxa nominal anual
            const userYears = parseFloat(document.getElementById('ci-years').value);
            const timeFreq = parseInt(document.getElementById('ci-time-freq').value);
            const years = userYears / timeFreq;
            const compoundFreq = parseInt(document.getElementById('ci-compound-freq').value);
            const hasDeposit = document.getElementById('ci-has-deposit').checked;
            const depositAmount = hasDeposit ? (parseCurrencyToFloat(document.getElementById('ci-deposit').value) || 0) : 0;
            const depositFreq = parseInt(document.getElementById('ci-deposit-freq').value);
            const depositTiming = document.getElementById('ci-deposit-timing').checked;
            
            const taxPreset = document.getElementById('ci-tax-preset').value;
            let taxRate = 0;
            let taxAnnually = false;

            if (taxPreset === 'manual') {
                taxRate = parseFloat(document.getElementById('ci-tax-rate').value) || 0;
                taxAnnually = document.getElementById('ci-tax-annual').checked;
            } else if (taxPreset === 'br-regressiva') {
                // Cálculo aproximado usando prazo médio ponderado
                let avgYears = years; 
                if (depositAmount > 0) {
                    const totalDep = depositAmount * depositFreq * years;
                    if (principal + totalDep > 0) {
                        avgYears = (principal * years + totalDep * (years / 2)) / (principal + totalDep);
                    }
                }
                
                // Tabela Regressiva IR
                if (avgYears <= 0.5) taxRate = 22.5;
                else if (avgYears <= 1.0) taxRate = 20.0;
                else if (avgYears <= 2.0) taxRate = 17.5;
                else taxRate = 15.0;
                
                taxAnnually = false; // IR é descontado no resgate
            }

            const result = calculateCompoundInterest({
                principal, annualRate: rate, years, compoundFreq, 
                depositAmount, depositFreq, depositAtEnd: depositTiming, 
                taxRate, taxAnnually
            });

            updateSummaryUI({
                netBalance: result.totalBalance,
                grossBalance: result.totalPrincipal + result.totalInterest,
                netInterest: result.totalInterest - result.totalTax,
                initialPrincipal: principal,
                totalDeposits: result.totalPrincipal - principal,
                tax: result.totalTax,
                taxRate: taxRate
            });
            renderCharts(result.schedule, {
                principal: result.totalPrincipal,
                interest: result.totalInterest - result.totalTax,
                tax: result.totalTax
            });

            lastCalculationResult = {
                title: "Juros Compostos",
                schedule: result.schedule
            };

        } else if (formId === 'simple-interest-form') {
            const principal = parseCurrencyToFloat(document.getElementById('si-principal').value);
            const rateType = document.getElementById('si-rate-type').value;
            let userRate = parseFloat(document.getElementById('si-rate').value);
            
            if (rateType === 'cdi') {
                userRate = (userRate / 100) * marketRates.cdi;
            } else if (rateType === 'selic') {
                userRate = (userRate / 100) * marketRates.selic;
            } else if (rateType === 'ipca') {
                userRate = ((1 + marketRates.ipca / 100) * (1 + userRate / 100) - 1) * 100;
            }

            let rateFreq = parseInt(document.getElementById('si-rate-freq').value);
            if (rateType !== 'fixed') {
                rateFreq = 1;
            }
            const rate = userRate * rateFreq;
            const userYears = parseFloat(document.getElementById('si-years').value);
            const timeFreq = parseInt(document.getElementById('si-time-freq').value);
            const years = userYears / timeFreq;
            const hasDeposit = document.getElementById('si-has-deposit').checked;
            const depositAmount = hasDeposit ? (parseCurrencyToFloat(document.getElementById('si-deposit').value) || 0) : 0;
            const depositFreq = parseInt(document.getElementById('si-deposit-freq').value);

            const result = calculateSimpleInterest(principal, rate, years, depositAmount, depositFreq);
            updateSummaryUI({
                netBalance: result.totalBalance,
                grossBalance: result.totalBalance,
                netInterest: result.totalInterest,
                initialPrincipal: principal,
                totalDeposits: result.totalPrincipal - principal,
                tax: 0,
                taxRate: 0
            });
            
            renderCharts(result.schedule, { principal: result.totalPrincipal, interest: result.totalInterest, tax: 0 });

            lastCalculationResult = {
                title: "Juros Simples",
                schedule: result.schedule
            };

        } else if (formId === 'time-to-goal-form') {
            const target = parseCurrencyToFloat(document.getElementById('tg-target').value);
            const principal = parseCurrencyToFloat(document.getElementById('tg-principal').value);
            const hasDeposit = document.getElementById('tg-has-deposit').checked;
            const deposit = hasDeposit ? (parseCurrencyToFloat(document.getElementById('tg-deposit').value) || 0) : 0;
            const depositFreq = parseInt(document.getElementById('tg-deposit-freq').value);
            const userRate = parseFloat(document.getElementById('tg-rate').value);
            const rateFreq = parseInt(document.getElementById('tg-rate-freq').value);
            const rate = userRate * rateFreq;
            
            const taxEnabled = document.getElementById('tg-has-tax').checked;
            const taxPreset = document.getElementById('tg-tax-preset').value;
            const taxRateVal = parseFloat(document.getElementById('tg-tax-rate').value) || 0;

            const years = calculateTimeToGoal(target, principal, deposit, depositFreq, rate, taxEnabled, taxPreset, taxRateVal);
            const goalValue = document.getElementById('goal-result-value');
            const goalTitle = document.getElementById('goal-result-title');
            
            goalTitle.textContent = "Tempo Estimado";
            if (years === -1) {
                goalValue.textContent = "Inalcançável";
            } else {
                goalValue.textContent = `${years.toFixed(1)} Anos (${Math.ceil(years * 12)} Meses)`;
                
                let taxRateToChart = 0;
                if (taxEnabled) {
                    let avgYears = years;
                    if (taxPreset === 'br-regressiva') {
                        if (deposit > 0) {
                            const totalDep = deposit * depositFreq * years;
                            avgYears = (principal * years + totalDep * (years / 2)) / (principal + totalDep);
                        }
                        if (avgYears <= 0.5) taxRateToChart = 22.5;
                        else if (avgYears <= 1.0) taxRateToChart = 20.0;
                        else if (avgYears <= 2.0) taxRateToChart = 17.5;
                        else taxRateToChart = 15.0;
                    } else {
                        taxRateToChart = taxRateVal;
                    }
                }

                const result = calculateCompoundInterest({
                    principal, annualRate: rate, years: Math.ceil(years), compoundFreq: 12, 
                    depositAmount: deposit, depositFreq: depositFreq, depositAtEnd: true, 
                    taxRate: taxRateToChart, taxAnnually: false
                });
                updateSummaryUI({
                    netBalance: result.totalBalance,
                    grossBalance: result.totalPrincipal + result.totalInterest,
                    netInterest: result.totalInterest - result.totalTax,
                    initialPrincipal: principal,
                    totalDeposits: result.totalPrincipal - principal,
                    tax: result.totalTax,
                    taxRate: taxRateToChart
                });
                renderCharts(result.schedule, {
                    principal: result.totalPrincipal,
                    interest: result.totalInterest - result.totalTax,
                    tax: result.totalTax
                });
                
                lastCalculationResult = {
                    title: "Tempo para Meta",
                    schedule: result.schedule
                };
            }

        } else if (formId === 'rate-to-goal-form') {
            const target = parseCurrencyToFloat(document.getElementById('rg-target').value);
            const principal = parseCurrencyToFloat(document.getElementById('rg-principal').value);
            const hasDeposit = document.getElementById('rg-has-deposit').checked;
            const deposit = hasDeposit ? (parseCurrencyToFloat(document.getElementById('rg-deposit').value) || 0) : 0;
            const depositFreq = parseInt(document.getElementById('rg-deposit-freq').value);
            const userYears = parseFloat(document.getElementById('rg-years').value);
            const timeFreq = parseInt(document.getElementById('rg-time-freq').value);
            const years = userYears / timeFreq;
            const rateDisplayFreq = parseInt(document.getElementById('rg-rate-freq').value);
            
            const taxEnabled = document.getElementById('rg-has-tax').checked;
            const taxPreset = document.getElementById('rg-tax-preset').value;
            const taxRateVal = parseFloat(document.getElementById('rg-tax-rate').value) || 0;

            const annualRate = calculateRateToGoal(target, principal, deposit, depositFreq, years, taxEnabled, taxPreset, taxRateVal);
            const displayRate = annualRate / rateDisplayFreq;

            const goalTitle = document.getElementById('goal-result-title');
            const goalValue = document.getElementById('goal-result-value');

            goalTitle.textContent = rateDisplayFreq === 12 ? "Taxa Mensal Necessária" : "Taxa Anual Necessária";
            goalValue.textContent = displayRate.toFixed(2) + "%";

            let taxRateToChart = 0;
            if (taxEnabled) {
                let avgYears = years;
                if (taxPreset === 'br-regressiva') {
                    if (deposit > 0) {
                        const totalDep = deposit * depositFreq * years;
                        avgYears = (principal * years + totalDep * (years / 2)) / (principal + totalDep);
                    }
                    if (avgYears <= 0.5) taxRateToChart = 22.5;
                    else if (avgYears <= 1.0) taxRateToChart = 20.0;
                    else if (avgYears <= 2.0) taxRateToChart = 17.5;
                    else taxRateToChart = 15.0;
                } else {
                    taxRateToChart = taxRateVal;
                }
            }

            const result = calculateCompoundInterest({
                principal, annualRate: annualRate, years, compoundFreq: 12, 
                depositAmount: deposit, depositFreq: depositFreq, depositAtEnd: true, 
                taxRate: taxRateToChart, taxAnnually: false
            });
            updateSummaryUI({
                netBalance: result.totalBalance,
                grossBalance: result.totalPrincipal + result.totalInterest,
                netInterest: result.totalInterest - result.totalTax,
                initialPrincipal: principal,
                totalDeposits: result.totalPrincipal - principal,
                tax: result.totalTax,
                taxRate: taxRateToChart
            });
            renderCharts(result.schedule, {
                principal: result.totalPrincipal,
                interest: result.totalInterest - result.totalTax,
                tax: result.totalTax
            });
            
            lastCalculationResult = {
                title: "Taxa para Meta",
                schedule: result.schedule
            };
        }
        
        populatePrintParameters(formId);
        if (lastCalculationResult && lastCalculationResult.schedule) {
            populatePrintTable(lastCalculationResult.schedule);
        }
    }

    function populatePrintParameters(formId) {
        const form = document.getElementById(formId);
        const list = document.getElementById('print-parameters-list');
        list.innerHTML = '';
        
        const groups = form.querySelectorAll('.form-group');
        groups.forEach(group => {
            if (group.style.display === 'none' || group.closest('.hidden') && group.closest('.hidden') !== form) return;
            
            const label = group.querySelector('label');
            if (!label) return;
            
            const input = group.querySelector('input, select');
            if (!input) return;
            
            let val = '';
            if (input.tagName === 'SELECT') {
                val = input.options[input.selectedIndex].text;
            } else if (input.type === 'checkbox') {
                val = input.checked ? 'Sim' : 'Não';
            } else {
                val = input.value;
            }
            
            if (val !== '') {
                const li = document.createElement('li');
                li.innerHTML = `<strong>${label.textContent}:</strong> ${val}`;
                list.appendChild(li);
            }
        });

        const dateEl = document.getElementById('print-date');
        const now = new Date();
        dateEl.textContent = `Gerado em: ${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR')}`;
    }

    function populatePrintTable(schedule) {
        const tbody = document.getElementById('print-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        const lastItem = schedule[schedule.length - 1];
        const useMonths = lastItem && lastItem.month !== undefined && lastItem.month <= 24;

        schedule.forEach(item => {
            const tr = document.createElement('tr');
            
            let periodLabel = '';
            if (item.month === 0 || item.year === 0) {
                periodLabel = 'Início';
            } else if (useMonths) {
                periodLabel = `Mês ${item.month}`;
            } else {
                periodLabel = `Ano ${Math.round(item.year)}`;
            }

            const principal = formatCurrency(item.totalPrincipal);
            const interest = formatCurrency(item.cumulativeInterest);
            const tax = formatCurrency(item.cumulativeTax || 0);
            const balance = formatCurrency(item.balance);

            tr.innerHTML = `
                <td>${periodLabel}</td>
                <td>${principal}</td>
                <td>${interest}</td>
                <td>${tax}</td>
                <td>${balance}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    function updateSummaryUI(data) {
        document.getElementById('result-net-balance').textContent = formatCurrency(data.netBalance);
        document.getElementById('result-gross-balance').textContent = formatCurrency(data.grossBalance);
        document.getElementById('result-net-interest').textContent = formatCurrency(data.netInterest);
        document.getElementById('result-initial-principal').textContent = formatCurrency(data.initialPrincipal);
        document.getElementById('result-deposits').textContent = formatCurrency(data.totalDeposits);
        document.getElementById('result-tax').textContent = formatCurrency(data.tax);
        
        const rateEl = document.getElementById('result-tax-rate');
        if (data.taxRate > 0) {
            // Números inteiros tratados como inteiros
            rateEl.textContent = `Alíquota Aplicada: ${data.taxRate.toFixed(1).replace('.0', '')}%`;
            rateEl.classList.remove('hidden');
        } else {
            rateEl.classList.add('hidden');
        }
    }

    document.getElementById('btn-export-pdf').addEventListener('click', () => {
        if (growthChartInstance) {
            growthChartInstance.options.plugins.tooltip.enabled = false;
            growthChartInstance.setActiveElements([]);
            if (growthChartInstance.tooltip) {
                growthChartInstance.tooltip.setActiveElements([], { x: 0, y: 0 });
            }
            growthChartInstance.update('none');
        }
        if (breakdownChartInstance) {
            breakdownChartInstance.options.plugins.tooltip.enabled = false;
            breakdownChartInstance.setActiveElements([]);
            if (breakdownChartInstance.tooltip) {
                breakdownChartInstance.tooltip.setActiveElements([], { x: 0, y: 0 });
            }
            breakdownChartInstance.update('none');
        }
        setTimeout(() => {
            window.print();
            
            if (growthChartInstance) {
                growthChartInstance.options.plugins.tooltip.enabled = true;
                growthChartInstance.update('none');
            }
            if (breakdownChartInstance) {
                breakdownChartInstance.options.plugins.tooltip.enabled = true;
                breakdownChartInstance.update('none');
            }
        }, 150);
    });

    // --- CSV Export Functionality ---
    function exportToCSV() {
        if (!lastCalculationResult || !lastCalculationResult.schedule || lastCalculationResult.schedule.length === 0) {
            alert("Nenhum dado disponível para exportação. Faça uma simulação primeiro.");
            return;
        }

        const title = lastCalculationResult.title;
        const schedule = lastCalculationResult.schedule;

        let csvContent = "\ufeff"; // BOM for UTF-8 compatibility in Excel
        csvContent += `Relatorio:;${title}\n`;
        csvContent += `Gerado em:;${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR')}\n\n`;
        csvContent += "Periodo;Ano;Capital Investido (R$);Juros Acumulados (R$);Imposto Acumulado (R$);Saldo Liquido (R$)\n";

        schedule.forEach(item => {
            const periodLabel = item.month !== undefined ? `Mes ${item.month}` : `Ano ${Math.round(item.year)}`;
            const yearVal = item.year !== undefined ? item.year.toFixed(2).replace('.', ',') : (item.month / 12).toFixed(2).replace('.', ',');
            const principal = item.totalPrincipal.toFixed(2).replace('.', ',');
            const interest = item.cumulativeInterest.toFixed(2).replace('.', ',');
            const tax = (item.cumulativeTax || 0).toFixed(2).replace('.', ',');
            const balance = item.balance.toFixed(2).replace('.', ',');

            csvContent += `${periodLabel};${yearVal};${principal};${interest};${tax};${balance}\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `simulacao-${title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '-')}-${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    const btnExportCSV = document.getElementById('btn-export-csv');
    if (btnExportCSV) {
        btnExportCSV.addEventListener('click', exportToCSV);
    }

    // --- About Modal and Sharing Logic ---
    const btnAbout = document.getElementById('btn-about');
    const aboutModal = document.getElementById('about-modal');
    const modalClose = document.getElementById('modal-close');
    const btnShare = document.getElementById('modal-btn-share');

    if (btnAbout && aboutModal && modalClose) {
        // Open Modal
        btnAbout.addEventListener('click', () => {
            aboutModal.classList.add('active');
        });

        // Close Modal via button
        modalClose.addEventListener('click', () => {
            aboutModal.classList.remove('active');
        });

        // Close Modal by clicking outside content
        aboutModal.addEventListener('click', (e) => {
            if (e.target === aboutModal) {
                aboutModal.classList.remove('active');
            }
        });
    }

    if (btnShare) {
        btnShare.addEventListener('click', () => {
            const shareData = {
                title: 'Calculadora de Juros Compostos',
                text: 'Confira esta calculadora de juros simples, compostos e simulação de metas financeira, 100% offline e sem anúncios!',
                url: window.location.origin + window.location.pathname
            };

            if (navigator.share) {
                navigator.share(shareData)
                    .catch((err) => console.log('Erro ao compartilhar:', err));
            } else {
                // Fallback: Copy link to clipboard
                const shareUrl = window.location.origin + window.location.pathname;
                navigator.clipboard.writeText(shareUrl).then(() => {
                    const originalText = btnShare.textContent;
                    btnShare.textContent = "Link Copiado!";
                    btnShare.style.backgroundColor = "var(--accent-success)";
                    btnShare.style.borderColor = "var(--accent-success)";
                    
                    setTimeout(() => {
                        btnShare.textContent = originalText;
                        btnShare.style.backgroundColor = "";
                        btnShare.style.borderColor = "";
                    }, 2000);
                }).catch(err => {
                    console.error("Erro ao copiar link:", err);
                });
            }
        });
    }

    // --- PWA Installation Prompt ---
    let deferredPrompt = null;
    const btnInstall = document.getElementById('modal-btn-install');

    window.addEventListener('beforeinstallprompt', (e) => {
        // Prevent Chrome 67 and earlier from automatically showing the prompt
        e.preventDefault();
        // Stash the event so it can be triggered later.
        deferredPrompt = e;
        // Update UI notify the user they can install the PWA
        if (btnInstall) {
            btnInstall.classList.remove('hidden');
        }
    });

    if (btnInstall) {
        btnInstall.addEventListener('click', () => {
            if (deferredPrompt) {
                // Show the install prompt
                deferredPrompt.prompt();
                // Wait for the user to respond to the prompt
                deferredPrompt.userChoice.then((choiceResult) => {
                    if (choiceResult.outcome === 'accepted') {
                        console.log('User accepted the install prompt');
                    } else {
                        console.log('User dismissed the install prompt');
                    }
                    deferredPrompt = null;
                    btnInstall.classList.add('hidden');
                });
            }
        });
    }

    window.addEventListener('appinstalled', (evt) => {
        console.log('PWA foi instalado com sucesso!');
        if (btnInstall) {
            btnInstall.classList.add('hidden');
        }
    });

    handleCalculation('compound-interest-form');
    goalPanel.classList.add('hidden');
});
