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

async function fetchMarketRates() {
    const banner = document.getElementById('market-rates-banner');
    try {
        // CDI (Taxa DI, a.a.)
        const cdiUrl = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json';
        const cdiRes = await fetch(cdiUrl);
        if (!cdiRes.ok) throw new Error(`HTTP error! status: ${cdiRes.status}`);
        const cdiData = await cdiRes.json();
        if (cdiData && cdiData[0]) marketRates.cdi = parseFloat(cdiData[0].valor);

        // Taxa Selic (a.a.)
        const selicUrl = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json';
        const selicRes = await fetch(selicUrl);
        if (!selicRes.ok) throw new Error(`HTTP error! status: ${selicRes.status}`);
        const selicData = await selicRes.json();
        if (selicData && selicData[0]) marketRates.selic = parseFloat(selicData[0].valor);

        // IPCA (a.a.)
        const ipcaUrl = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.13522/dados/ultimos/1?formato=json';
        const ipcaRes = await fetch(ipcaUrl);
        if (!ipcaRes.ok) throw new Error(`HTTP error! status: ${ipcaRes.status}`);
        const ipcaData = await ipcaRes.json();
        if (ipcaData && ipcaData[0]) marketRates.ipca = parseFloat(ipcaData[0].valor);

        marketRates.fetched = true;
        
        // Armazena localmente para usar offline
        localStorage.setItem('cachedMarketRates', JSON.stringify(marketRates));
        localStorage.setItem('cachedMarketRatesTime', new Date().getTime());

        if (banner) {
            banner.innerHTML = `<span class="pulse-dot success"></span> SELIC: ${marketRates.selic.toFixed(2).replace('.',',')}% | CDI: ${marketRates.cdi.toFixed(2).replace('.',',')}% | IPCA: ${marketRates.ipca.toFixed(2).replace('.',',')}%`;
        }
        
        // recalcula tudo com novas taxas caso exista
        const activeForm = document.querySelector('.calculator-form.active');
        if (activeForm && activeForm.checkValidity()) {
            activeForm.dispatchEvent(new Event('submit'));
        }
    } catch (error) {
        console.error("Erro ao buscar taxas do BCB:", error);
        
        // Busca do LocalStorage
        const cachedStr = localStorage.getItem('cachedMarketRates');
        if (cachedStr) {
            try {
                const cachedRates = JSON.parse(cachedStr);
                marketRates.cdi = cachedRates.cdi || marketRates.cdi;
                marketRates.selic = cachedRates.selic || marketRates.selic;
                marketRates.ipca = cachedRates.ipca || marketRates.ipca;
                marketRates.fetched = true;
                
                if (banner) {
                    banner.innerHTML = `<span class="pulse-dot warning" style="background-color: #f59e0b; box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7);"></span> Modo Offline (Cache) - SELIC: ${marketRates.selic.toFixed(2).replace('.',',')}% | CDI: ${marketRates.cdi.toFixed(2).replace('.',',')}% | IPCA: ${marketRates.ipca.toFixed(2).replace('.',',')}%`;
                }
                
                const activeForm = document.querySelector('.calculator-form.active');
                if (activeForm && activeForm.checkValidity()) {
                    activeForm.dispatchEvent(new Event('submit'));
                }
                return;
            } catch(e) { }
        }
        
        if (banner) {
            banner.innerHTML = `<span class="pulse-dot error"></span> Offline. Usando taxas estimadas - SELIC: ${marketRates.selic}% | CDI: ${marketRates.cdi}% | IPCA: ${marketRates.ipca}%`;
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
        }
    };

    // --- Abas ---
    const navBtns = document.querySelectorAll('.nav-btn');
    const forms = document.querySelectorAll('.calculator-form');
    const goalPanel = document.getElementById('goal-result-panel');
    const summaryCards = document.querySelector('.summary-cards');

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
            
            if (targetId.includes('goal')) {
                summaryCards.classList.add('hidden');
                goalPanel.classList.remove('hidden');
            } else {
                summaryCards.classList.remove('hidden');
                goalPanel.classList.add('hidden');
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

    [ciForm, siForm, tgForm, rgForm].forEach(form => {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            handleCalculation(form.id);
        });
        
        const inputs = form.querySelectorAll('input, select');
        inputs.forEach(input => {
            input.addEventListener('input', () => {
                if (form.checkValidity()) {
                    handleCalculation(form.id);
                }
            });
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
        if (form && form.checkValidity()) handleCalculation(formId);
    };

    ['ci', 'si'].forEach(prefix => {
        const select = document.getElementById(`${prefix}-rate-type`);
        if (select) {
            select.addEventListener('change', () => updateRateTypeVisibility(prefix));
            // Trigger initially to align with values on load
            updateRateTypeVisibility(prefix);
        }
    });

    // --- Calcula tudo ---
    function handleCalculation(formId) {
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
