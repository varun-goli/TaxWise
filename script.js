
/* =========================================================
   TAXWISE - INDIAN INCOME TAX CALCULATOR
   Financial Year: FY 2025-26 | Assessment Year: AY 2026-27

   Educational prototype.
   Tax slabs follow the values displayed on the TaxWise
   Tax Rules page. Review the assumptions before using
   this for an actual tax return.
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const $ = (id) => document.getElementById(id);

    // -----------------------------------------------------
    // 1. GENERAL HELPERS
    // -----------------------------------------------------

    const money = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(Math.round(Number(amount) || 0));
    };

    const numberValue = (id) => {
        const field = $(id);
        return field ? Math.max(0, Number(field.value) || 0) : 0;
    };

    const escapeHTML = (value) => {
        return String(value).replace(/[&<>"']/g, (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    };

    const today = () => new Date().toLocaleDateString("en-IN");

    // -----------------------------------------------------
    // 2. APPLICATION STATE
    // -----------------------------------------------------

    let currentResult = null;
    let savedScenarios = [];

    try {
        savedScenarios = JSON.parse(
            localStorage.getItem("taxwiseScenarios") || "[]"
        );

        if (!Array.isArray(savedScenarios)) {
            savedScenarios = [];
        }
    } catch (error) {
        savedScenarios = [];
    }

    // -----------------------------------------------------
    // 3. PAGE NAVIGATION
    // -----------------------------------------------------

    const pageNames = {
        dashboard: "Dashboard",
        calculator: "Tax Calculator",
        results: "Tax Results",
        comparison: "Regime Comparison",
        scenarios: "Saved Scenarios",
        rules: "Tax Rules",
        about: "About Project"
    };

    function showPage(pageName) {
        const target = $(pageName);

        if (!target) return;

        document.querySelectorAll(".page-section").forEach((section) => {
            section.classList.remove("active");
        });

        target.classList.add("active");

        document.querySelectorAll(".nav-link").forEach((link) => {
            link.classList.toggle(
                "active",
                link.dataset.page === pageName
            );
        });

        if ($("pageTitle")) {
            $("pageTitle").textContent = pageNames[pageName] || pageName;
        }

        if (pageName === "dashboard") {
            updateDashboard();
        }

        if (pageName === "scenarios") {
            renderScenarios();
        }

        if (pageName === "comparison") {
            renderComparison();
        }

        const sidebar = document.querySelector(".sidebar");
        if (sidebar) sidebar.classList.remove("show");

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    document.querySelectorAll(".nav-link").forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();
            showPage(link.dataset.page);
        });
    });

    // Buttons and cards that use data-go
    document.addEventListener("click", (event) => {
        const navigationTarget = event.target.closest("[data-go]");

        if (navigationTarget) {
            showPage(navigationTarget.dataset.go);
        }
    });

    // Dashboard navigation buttons
    ["startCalculation", "heroCalculate", "helpButton"].forEach((id) => {
        if ($(id)) {
            $(id).addEventListener("click", () => {
                showPage("calculator");
            });
        }
    });

    // Mobile menu
    if ($("mobileMenu")) {
        $("mobileMenu").addEventListener("click", () => {
            const sidebar = document.querySelector(".sidebar");
            if (sidebar) sidebar.classList.toggle("show");
        });
    }

    // -----------------------------------------------------
    // 4. READ FORM INPUTS
    // -----------------------------------------------------

    function getFormData() {
        const selectedRegime = document.querySelector(
            'input[name="regime"]:checked'
        );

        return {
            residency: $("residency")?.value || "resident",
            age: $("age")?.value || "below60",

            basicSalary: numberValue("basicSalary"),
            hra: numberValue("hra"),
            otherAllowances: numberValue("otherAllowances"),
            otherIncome: numberValue("otherIncome"),

            section80c: Math.min(numberValue("section80c"), 150000),
            section80d: numberValue("section80d"),
            hraExemption: numberValue("hraExemption"),
            otherDeductions: numberValue("otherDeductions"),

            regime: selectedRegime ? selectedRegime.value : "new"
        };
    }

    // -----------------------------------------------------
    // 5. TAX CALCULATION FUNCTIONS
    // -----------------------------------------------------

    function calculateSlabTax(income, slabs) {
        let tax = 0;

        for (const slab of slabs) {
            if (income <= slab.from) continue;

            const taxableInSlab = Math.min(
                income,
                slab.to
            ) - slab.from;

            tax += taxableInSlab * slab.rate;
        }

        return tax;
    }

    function getOldRegimeSlabs(age) {
        let exemption = 250000;

        if (age === "60to79") {
            exemption = 300000;
        } else if (age === "80plus") {
            exemption = 500000;
        }

        return {
            exemption,
            slabs: [
                { from: exemption, to: 500000, rate: 0.05 },
                { from: 500000, to: 1000000, rate: 0.20 },
                { from: 1000000, to: Infinity, rate: 0.30 }
            ]
        };
    }

    function calculateNewRegime(data) {
        const grossIncome =
            data.basicSalary +
            data.hra +
            data.otherAllowances +
            data.otherIncome;

        // Standard deduction assumed for salaried individuals.
        const standardDeduction = 75000;

        const taxableIncome = Math.max(
            0,
            grossIncome - standardDeduction
        );

        const slabs = [
            { from: 400000, to: 800000, rate: 0.05 },
            { from: 800000, to: 1200000, rate: 0.10 },
            { from: 1200000, to: 1600000, rate: 0.15 },
            { from: 1600000, to: 2000000, rate: 0.20 },
            { from: 2000000, to: 2400000, rate: 0.25 },
            { from: 2400000, to: Infinity, rate: 0.30 }
        ];

        const slabTax = calculateSlabTax(taxableIncome, slabs);

        // Section 87A rebate assumption for FY 2025-26.
        let rebate = 0;

        if (taxableIncome <= 1200000) {
            rebate = Math.min(slabTax, 60000);
        } else {
            // Marginal relief above ₹12 lakh.
            const maximumTaxAfterRelief = taxableIncome - 1200000;
            rebate = Math.max(0, slabTax - maximumTaxAfterRelief);
        }

        const taxAfterRebate = Math.max(0, slabTax - rebate);
        const cess = taxAfterRebate * 0.04;
        const finalTax = taxAfterRebate + cess;

        return {
            regime: "New Regime",
            grossIncome,
            standardDeduction,
            otherDeductions: 0,
            taxableIncome,
            slabTax,
            rebate,
            taxAfterRebate,
            cess,
            finalTax
        };
    }

    function calculateOldRegime(data) {
        const grossIncome =
            data.basicSalary +
            data.hra +
            data.otherAllowances +
            data.otherIncome;

        // Standard deduction assumed for salaried individuals.
        const standardDeduction = 50000;

        const eligibleDeductions =
            data.section80c +
            data.section80d +
            data.hraExemption +
            data.otherDeductions;

        const taxableIncome = Math.max(
            0,
            grossIncome -
            standardDeduction -
            eligibleDeductions
        );

        const oldRules = getOldRegimeSlabs(data.age);

        const slabTax = calculateSlabTax(
            taxableIncome,
            oldRules.slabs
        );

        // Section 87A rebate assumption for the old regime.
        const rebate = taxableIncome <= 500000
            ? Math.min(slabTax, 12500)
            : 0;

        const taxAfterRebate = Math.max(0, slabTax - rebate);
        const cess = taxAfterRebate * 0.04;
        const finalTax = taxAfterRebate + cess;

        return {
            regime: "Old Regime",
            grossIncome,
            standardDeduction,
            otherDeductions: eligibleDeductions,
            taxableIncome,
            slabTax,
            rebate,
            taxAfterRebate,
            cess,
            finalTax
        };
    }

    // -----------------------------------------------------
    // 6. VALIDATE FORM
    // -----------------------------------------------------

    function validateForm(data) {
        const errorBox = $("formError");

        if (errorBox) {
            errorBox.textContent = "";
            errorBox.style.display = "none";
        }

        if (data.residency !== "resident") {
            return "This prototype currently supports resident individuals only.";
        }

        const grossIncome =
            data.basicSalary +
            data.hra +
            data.otherAllowances +
            data.otherIncome;

        if (grossIncome <= 0) {
            return "Please enter at least one salary or income amount.";
        }

        if (data.section80c > 150000) {
            return "Section 80C deduction cannot exceed ₹1,50,000.";
        }

        if (data.hraExemption > grossIncome) {
            return "HRA exemption cannot be greater than your total income.";
        }

        return "";
    }

    // -----------------------------------------------------
    // 7. CALCULATE BUTTON
    // -----------------------------------------------------

    if ($("calculateTax")) {
        $("calculateTax").addEventListener("click", () => {
            const data = getFormData();
            const error = validateForm(data);

            if (error) {
                if ($("formError")) {
                    $("formError").textContent = error;
                    $("formError").style.display = "block";
                }
                return;
            }

            const newResult = calculateNewRegime(data);
            const oldResult = calculateOldRegime(data);

            currentResult = {
                id: Date.now(),
                date: today(),
                data,
                newResult,
                oldResult,
                selectedRegime: data.regime
            };

            renderResults();
            renderComparison();
            updateDashboard();

            showPage("results");
        });
    }

    // -----------------------------------------------------
    // 8. RESULTS DISPLAY
    // -----------------------------------------------------

    function resultCard(title, value, description = "") {
        return `
            <div class="stat-card">
                <div class="stat-top">
                    <span>${title}</span>
                </div>
                <h2>${money(value)}</h2>
                <small>${description}</small>
            </div>
        `;
    }

    function renderBreakdown(result) {
        return `
            <div class="form-card">
                <h3>${result.regime} - Tax Breakdown</h3>

                <div class="table-wrap">
                    <table>
                        <tbody>
                            <tr>
                                <td>Gross Annual Income</td>
                                <td>${money(result.grossIncome)}</td>
                            </tr>
                            <tr>
                                <td>Standard Deduction</td>
                                <td>- ${money(result.standardDeduction)}</td>
                            </tr>
                            <tr>
                                <td>Other Eligible Deductions</td>
                                <td>- ${money(result.otherDeductions)}</td>
                            </tr>
                            <tr>
                                <td><strong>Taxable Income</strong></td>
                                <td><strong>${money(result.taxableIncome)}</strong></td>
                            </tr>
                            <tr>
                                <td>Tax Before Rebate</td>
                                <td>${money(result.slabTax)}</td>
                            </tr>
                            <tr>
                                <td>Rebate / Marginal Relief</td>
                                <td>- ${money(result.rebate)}</td>
                            </tr>
                            <tr>
                                <td>Tax After Rebate</td>
                                <td>${money(result.taxAfterRebate)}</td>
                            </tr>
                            <tr>
                                <td>Health & Education Cess (4%)</td>
                                <td>${money(result.cess)}</td>
                            </tr>
                            <tr>
                                <td><strong>Final Estimated Tax</strong></td>
                                <td><strong>${money(result.finalTax)}</strong></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function renderResults() {
        if (!currentResult || !$("resultsContent")) return;

        const { newResult, oldResult, selectedRegime } = currentResult;

        let selectedResult = newResult;

        if (selectedRegime === "old") {
            selectedResult = oldResult;
        } else if (selectedRegime === "both") {
            selectedResult = newResult.finalTax <= oldResult.finalTax
                ? newResult
                : oldResult;
        }

        const difference = Math.abs(
            newResult.finalTax - oldResult.finalTax
        );

        let comparisonMessage = "";

        if (newResult.finalTax < oldResult.finalTax) {
            comparisonMessage = "The New Regime has the lower estimated tax.";
        } else if (oldResult.finalTax < newResult.finalTax) {
            comparisonMessage = "The Old Regime has the lower estimated tax.";
        } else {
            comparisonMessage = "Both regimes have the same estimated tax.";
        }

        $("resultsContent").innerHTML = `
            <div class="stats-grid">
                ${resultCard(
                    "Gross Annual Income",
                    selectedResult.grossIncome,
                    "Total entered income"
                )}

                ${resultCard(
                    "Taxable Income",
                    selectedResult.taxableIncome,
                    selectedResult.regime
                )}

                ${resultCard(
                    "Estimated Tax",
                    selectedResult.finalTax,
                    "Including 4% cess"
                )}
            </div>

            ${renderBreakdown(selectedResult)}

            <div class="form-card">
                <h3>Old vs New Regime Summary</h3>
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Details</th>
                                <th>New Regime</th>
                                <th>Old Regime</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Taxable Income</td>
                                <td>${money(newResult.taxableIncome)}</td>
                                <td>${money(oldResult.taxableIncome)}</td>
                            </tr>
                            <tr>
                                <td>Final Estimated Tax</td>
                                <td>${money(newResult.finalTax)}</td>
                                <td>${money(oldResult.finalTax)}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p>${comparisonMessage}</p>
                <p>Difference between regimes: <strong>${money(difference)}</strong></p>
            </div>

            <div class="form-actions">
                <button class="secondary-button" id="editCalculation">
                    Edit Details
                </button>
                <button class="primary-button" id="openSaveModal">
                    Save Scenario
                </button>
                <button class="secondary-button" id="printResults">
                    Print Results
                </button>
            </div>
        `;

        $("editCalculation")?.addEventListener("click", () => {
            showPage("calculator");
        });

        $("openSaveModal")?.addEventListener("click", openSaveModal);

        $("printResults")?.addEventListener("click", () => {
            window.print();
        });
    }

    // -----------------------------------------------------
    // 9. REGIME COMPARISON
    // -----------------------------------------------------

    function renderComparison() {
        if (!$("comparisonContent")) return;

        if (!currentResult) {
            $("comparisonContent").innerHTML = `
                <div class="empty-state">
                    <h3>Comparison not available</h3>
                    <p>Complete a tax calculation to compare both regimes.</p>
                    <button class="primary-button" data-go="calculator">
                        Calculate Now
                    </button>
                </div>
            `;
            return;
        }

        const newer = currentResult.newResult;
        const older = currentResult.oldResult;

        let betterRegime = "Both regimes are equal";
        let saving = 0;

        if (newer.finalTax < older.finalTax) {
            betterRegime = "New Regime";
            saving = older.finalTax - newer.finalTax;
        } else if (older.finalTax < newer.finalTax) {
            betterRegime = "Old Regime";
            saving = newer.finalTax - older.finalTax;
        }

        $("comparisonContent").innerHTML = `
            <div class="stats-grid">
                ${resultCard(
                    "New Regime Tax",
                    newer.finalTax,
                    "Including cess"
                )}

                ${resultCard(
                    "Old Regime Tax",
                    older.finalTax,
                    "Including cess"
                )}

                ${resultCard(
                    "Difference",
                    saving,
                    "Estimated tax difference"
                )}
            </div>

            <div class="form-card">
                <h3>Regime Comparison Report</h3>
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Details</th>
                                <th>New Regime</th>
                                <th>Old Regime</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Gross Income</td>
                                <td>${money(newer.grossIncome)}</td>
                                <td>${money(older.grossIncome)}</td>
                            </tr>
                            <tr>
                                <td>Standard Deduction</td>
                                <td>${money(newer.standardDeduction)}</td>
                                <td>${money(older.standardDeduction)}</td>
                            </tr>
                            <tr>
                                <td>Other Deductions</td>
                                <td>${money(newer.otherDeductions)}</td>
                                <td>${money(older.otherDeductions)}</td>
                            </tr>
                            <tr>
                                <td>Taxable Income</td>
                                <td>${money(newer.taxableIncome)}</td>
                                <td>${money(older.taxableIncome)}</td>
                            </tr>
                            <tr>
                                <td>Tax Before Rebate</td>
                                <td>${money(newer.slabTax)}</td>
                                <td>${money(older.slabTax)}</td>
                            </tr>
                            <tr>
                                <td>Rebate</td>
                                <td>${money(newer.rebate)}</td>
                                <td>${money(older.rebate)}</td>
                            </tr>
                            <tr>
                                <td>Cess</td>
                                <td>${money(newer.cess)}</td>
                                <td>${money(older.cess)}</td>
                            </tr>
                            <tr>
                                <td><strong>Final Tax</strong></td>
                                <td><strong>${money(newer.finalTax)}</strong></td>
                                <td><strong>${money(older.finalTax)}</strong></td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div class="disclaimer">
                    <strong>Lower estimated tax: ${betterRegime}</strong>
                    <p>Estimated difference: ${money(saving)}. This is based on the information entered in the calculator.</p>
                </div>
            </div>

            <div class="form-actions">
                <button class="primary-button" data-go="calculator">
                    Edit Calculation
                </button>
                <button class="secondary-button" id="saveComparison">
                    Save Scenario
                </button>
            </div>
        `;

        $("saveComparison")?.addEventListener("click", openSaveModal);
    }

    // -----------------------------------------------------
    // 10. SAVE SCENARIOS
    // -----------------------------------------------------

    function persistScenarios() {
        try {
            localStorage.setItem(
                "taxwiseScenarios",
                JSON.stringify(savedScenarios)
            );
        } catch (error) {
            alert("Unable to save this scenario in your browser.");
        }

        updateDashboard();
    }

    function openSaveModal() {
        if (!currentResult) return;

        if ($("scenarioName")) {
            $("scenarioName").value = "";
        }

        if ($("saveModal")) {
            $("saveModal").classList.add("active");
        }

        $("scenarioName")?.focus();
    }

    function closeSaveModal() {
        $("saveModal")?.classList.remove("active");
    }

    $("closeModal")?.addEventListener("click", closeSaveModal);

    $("saveModal")?.addEventListener("click", (event) => {
        if (event.target === $("saveModal")) {
            closeSaveModal();
        }
    });

    $("saveScenario")?.addEventListener("click", () => {
        if (!currentResult) return;

        const name = $("scenarioName")?.value.trim();

        if (!name) {
            alert("Please enter a name for your scenario.");
            $("scenarioName")?.focus();
            return;
        }

        const scenario = {
            ...JSON.parse(JSON.stringify(currentResult)),
            id: Date.now(),
            name,
            savedDate: today()
        };

        savedScenarios.unshift(scenario);
        persistScenarios();
        closeSaveModal();
        renderScenarios();

        alert("Your tax scenario has been saved successfully!");
    });

    // -----------------------------------------------------
    // 11. DISPLAY SAVED SCENARIOS
    // -----------------------------------------------------

    function renderScenarios() {
        const container = $("scenariosContent");
        if (!container) return;

        if (savedScenarios.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>No saved scenarios yet</h3>
                    <p>Calculate your tax and save a scenario to see it here.</p>
                    <button class="primary-button" data-go="calculator">
                        New Calculation
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="form-card">
                <h3>Your Saved Calculations (${savedScenarios.length})</h3>

                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Scenario Name</th>
                                <th>Date Saved</th>
                                <th>New Regime Tax</th>
                                <th>Old Regime Tax</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${savedScenarios.map((scenario) => `
                                <tr>
                                    <td>${escapeHTML(scenario.name)}</td>
                                    <td>${escapeHTML(scenario.savedDate || "")}</td>
                                    <td>${money(scenario.newResult.finalTax)}</td>
                                    <td>${money(scenario.oldResult.finalTax)}</td>
                                    <td>
                                        <button class="secondary-button"
                                            data-action="open"
                                            data-id="${scenario.id}">
                                            Open
                                        </button>
                                        <button class="secondary-button"
                                            data-action="rename"
                                            data-id="${scenario.id}">
                                            Rename
                                        </button>
                                        <button class="secondary-button"
                                            data-action="delete"
                                            data-id="${scenario.id}">
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // Scenario actions
    $("scenariosContent")?.addEventListener("click", (event) => {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        const id = Number(button.dataset.id);
        const action = button.dataset.action;

        const scenario = savedScenarios.find((item) => item.id === id);
        if (!scenario) return;

        if (action === "open") {
            currentResult = JSON.parse(JSON.stringify(scenario));

            // Restore the form fields
            Object.entries(currentResult.data).forEach(([key, value]) => {
                const field = $(key);
                if (field) field.value = value;
            });

            const radio = document.querySelector(
                `input[name="regime"][value="${currentResult.selectedRegime}"]`
            );

            if (radio) radio.checked = true;

            renderResults();
            renderComparison();
            showPage("results");
        }

        if (action === "rename") {
            const newName = prompt(
                "Enter a new name for this scenario:",
                scenario.name
            );

            if (newName && newName.trim()) {
                scenario.name = newName.trim();
                persistScenarios();
                renderScenarios();
            }
        }

        if (action === "delete") {
            const confirmed = confirm(
                `Are you sure you want to delete "${scenario.name}"?`
            );

            if (confirmed) {
                savedScenarios = savedScenarios.filter(
                    (item) => item.id !== id
                );

                persistScenarios();
                renderScenarios();
            }
        }
    });

    // -----------------------------------------------------
    // 12. DASHBOARD STATISTICS
    // -----------------------------------------------------

    function updateDashboard() {
        if ($("totalCalculations")) {
            $("totalCalculations").textContent = savedScenarios.length;
        }

        const latest = currentResult || savedScenarios[0];

        if (latest) {
            const selected = latest.selectedRegime === "old"
                ? latest.oldResult
                : latest.newResult;

            if ($("lastIncome")) {
                $("lastIncome").textContent = money(selected.taxableIncome);
            }

            if ($("lastTax")) {
                $("lastTax").textContent = money(selected.finalTax);
            }
        } else {
            if ($("lastIncome")) $("lastIncome").textContent = money(0);
            if ($("lastTax")) $("lastTax").textContent = money(0);
        }
    }

    // -----------------------------------------------------
    // 13. RESET FORM
    // -----------------------------------------------------

    if ($("resetForm")) {
        $("resetForm").addEventListener("click", () => {
            const confirmed = confirm(
                "Are you sure you want to clear all entered details?"
            );

            if (!confirmed) return;

            [
                "basicSalary",
                "hra",
                "otherAllowances",
                "otherIncome",
                "section80c",
                "section80d",
                "hraExemption",
                "otherDeductions"
            ].forEach((id) => {
                if ($(id)) $(id).value = "";
            });

            if ($("residency")) $("residency").value = "resident";
            if ($("age")) $("age").value = "below60";

            const newRegimeRadio = document.querySelector(
                'input[name="regime"][value="new"]'
            );

            if (newRegimeRadio) newRegimeRadio.checked = true;

            if ($("formError")) {
                $("formError").textContent = "";
                $("formError").style.display = "none";
            }

            currentResult = null;
        });
    }

    // -----------------------------------------------------
    // 14. INITIAL APPLICATION SETUP
    // -----------------------------------------------------

    updateDashboard();
    renderScenarios();

    console.log("TaxWise application loaded successfully.");
});
