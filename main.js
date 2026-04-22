// --- Data Store & Persistence ---
let sales = JSON.parse(localStorage.getItem('sales')) || [];

function saveSales() {
    localStorage.setItem('sales', JSON.stringify(sales));
    renderAll();
}

// --- DOM Elements ---
const views = document.querySelectorAll('.view');
const navLinks = document.querySelectorAll('.nav-links li');
const modal = document.getElementById('sale-modal');
const saleForm = document.getElementById('sale-form');
const salesBody = document.getElementById('sales-body');
const viewTitle = document.getElementById('view-title');
const currentDateEl = document.getElementById('current-date');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Lucide Icons
    lucide.createIcons();
    
    // Set current date
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.textContent = new Date().toLocaleDateString('es-ES', options);
    
    // Setup Event Listeners
    setupEventListeners();
    
    // Initial Render
    renderAll();
});

function setupEventListeners() {
    // Navigation
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const viewId = link.getAttribute('data-view');
            switchView(viewId);
        });
    });

    // Modal
    document.getElementById('add-sale-btn').addEventListener('click', () => {
        openModal();
    });

    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', closeModal);
    });

    window.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    // Form Submission
    saleForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleFormSubmit();
    });

    // Search & Filter
    document.getElementById('search-sales').addEventListener('input', renderTable);
    document.getElementById('filter-status').addEventListener('change', renderTable);
    document.getElementById('search-debtors').addEventListener('input', renderDebtors);

    // Export
    document.getElementById('export-btn').addEventListener('click', exportToExcel);
}

// --- View Logic ---
function switchView(viewId) {
    views.forEach(view => {
        view.classList.remove('active');
        if (view.id === `${viewId}-view`) view.classList.add('active');
    });

    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('data-view') === viewId) link.classList.add('active');
    });

    const titleMap = {
        'dashboard': 'Dashboard',
        'sales': 'Registro de Ventas',
        'debtors': 'Gestión de Deudores'
    };
    viewTitle.textContent = titleMap[viewId] || 'Ventas';
}

// --- Modal Logic ---
let editingId = null;

function openModal(editData = null) {
    modal.classList.add('active');
    if (editData) {
        document.getElementById('modal-title').textContent = 'Editar Venta';
        document.getElementById('customer-name').value = editData.customer;
        document.getElementById('product-name').value = editData.product;
        document.getElementById('purchase-date').value = editData.date;
        document.getElementById('payment-date').value = editData.paymentDate || '';
        document.getElementById('total-amount').value = editData.amount;
        document.getElementById('paid-amount').value = editData.paid;
        document.getElementById('sale-status').value = editData.status;
        editingId = editData.id;
    } else {
        document.getElementById('modal-title').textContent = 'Agregar Nueva Venta';
        saleForm.reset();
        editingId = null;
    }
}

function closeModal() {
    modal.classList.remove('active');
}

function handleFormSubmit() {
    const saleData = {
        id: editingId || Date.now(),
        customer: document.getElementById('customer-name').value,
        product: document.getElementById('product-name').value,
        date: document.getElementById('purchase-date').value,
        paymentDate: document.getElementById('payment-date').value,
        amount: parseFloat(document.getElementById('total-amount').value),
        paid: parseFloat(document.getElementById('paid-amount').value),
        status: document.getElementById('sale-status').value
    };

    if (editingId) {
        sales = sales.map(s => s.id === editingId ? saleData : s);
    } else {
        sales.push(saleData);
    }

    saveSales();
    closeModal();
}

// --- Rendering Logic ---
function renderAll() {
    renderStats();
    renderTable();
    renderDebtors();
    updateCharts();
}

function formatCurrency(amount) {
    return `$${Math.round(amount).toLocaleString('es-ES')}`;
}

function renderStats() {
    const total = sales.reduce((sum, s) => sum + s.amount, 0);
    const paid = sales.reduce((sum, s) => sum + s.paid, 0);
    const pending = total - paid;
    const customers = new Set(sales.map(s => s.customer)).size;

    document.getElementById('total-sales').textContent = formatCurrency(total);
    document.getElementById('total-pending').textContent = formatCurrency(pending);
    document.getElementById('total-paid').textContent = formatCurrency(paid);
    document.getElementById('total-customers').textContent = customers;
}

function renderTable() {
    const searchTerm = document.getElementById('search-sales').value.toLowerCase();
    const filterStatus = document.getElementById('filter-status').value;

    const filtered = sales.filter(s => {
        const matchesSearch = s.customer.toLowerCase().includes(searchTerm) || 
                              s.product.toLowerCase().includes(searchTerm);
        const matchesStatus = filterStatus === 'all' || s.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    salesBody.innerHTML = filtered.map(s => `
        <tr>
            <td data-label="Cliente"><strong>${s.customer}</strong></td>
            <td data-label="Producto">${s.product}</td>
            <td data-label="Fecha Compra">${s.date}</td>
            <td data-label="Costo">${formatCurrency(s.amount)}</td>
            <td data-label="Abono">${formatCurrency(s.paid)}</td>
            <td data-label="Pendiente">${formatCurrency(s.amount - s.paid)}</td>
            <td data-label="Estado"><span class="status-badge status-${s.status}">${s.status}</span></td>
            <td data-label="Acciones">
                <div class="table-actions">
                    <button class="btn-icon" onclick="editSale(${s.id})"><i data-lucide="edit-3"></i></button>
                    <button class="btn-icon text-danger" onclick="deleteSale(${s.id})"><i data-lucide="trash-2"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
    
    lucide.createIcons(); // Re-render icons in table
}

function renderDebtors() {
    const searchTerm = document.getElementById('search-debtors').value.toLowerCase();
    
    // Group sales by customer
    const debtorsMap = {};
    sales.forEach(s => {
        if (!debtorsMap[s.customer]) {
            debtorsMap[s.customer] = {
                customer: s.customer,
                total: 0,
                paid: 0,
                pending: 0
            };
        }
        debtorsMap[s.customer].total += s.amount;
        debtorsMap[s.customer].paid += s.paid;
        debtorsMap[s.customer].pending += (s.amount - s.paid);
    });

    const debtorsList = Object.values(debtorsMap).filter(d => 
        d.customer.toLowerCase().includes(searchTerm)
    );

    const debtorsBody = document.getElementById('debtors-body');
    debtorsBody.innerHTML = debtorsList.map(d => {
        const globalStatus = d.pending <= 0 ? 'pagado' : 'pendiente';
        return `
            <tr>
                <td data-label="Cliente"><strong>${d.customer}</strong></td>
                <td data-label="Total Comprado">${formatCurrency(d.total)}</td>
                <td data-label="Total Abonado">${formatCurrency(d.paid)}</td>
                <td data-label="Total Pendiente" class="${d.pending > 0 ? 'text-danger' : ''}">
                    <strong>${formatCurrency(d.pending)}</strong>
                </td>
                <td data-label="Estado General"><span class="status-badge status-${globalStatus}">${globalStatus}</span></td>
            </tr>
        `;
    }).join('');
}

// --- Actions ---
window.editSale = (id) => {
    const sale = sales.find(s => s.id === id);
    if (sale) openModal(sale);
};

window.deleteSale = (id) => {
    if (confirm('¿Estás seguro de eliminar esta venta?')) {
        sales = sales.filter(s => s.id !== id);
        saveSales();
    }
};

// --- Charts Logic (Placeholder until charts.js is loaded) ---
let statusChart = null;
let trendsChart = null;

function updateCharts() {
    const ctxStatus = document.getElementById('statusChart').getContext('2d');
    const ctxTrends = document.getElementById('salesTrendsChart').getContext('2d');

    const statusCounts = {
        'pagado': sales.filter(s => s.status === 'pagado').length,
        'pendiente': sales.filter(s => s.status === 'pendiente').length,
        'abono': sales.filter(s => s.status === 'abono').length
    };

    // Chart.js Data
    if (statusChart) statusChart.destroy();
    statusChart = new Chart(ctxStatus, {
        type: 'doughnut',
        data: {
            labels: ['Pagado', 'Pendiente', 'Abonado'],
            datasets: [{
                data: [statusCounts.pagado, statusCounts.pendiente, statusCounts.abono],
                backgroundColor: ['#10b981', '#ef4444', '#f59e0b'],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: {
                legend: { 
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        padding: 20,
                        font: { size: 12 }
                    }
                }
            }
        }
    });

    // Trends Chart (Simple version by month)
    const monthlySales = {};
    sales.forEach(s => {
        const month = s.date.substring(0, 7); // YYYY-MM
        monthlySales[month] = (monthlySales[month] || 0) + s.amount;
    });

    const labels = Object.keys(monthlySales).sort();
    const data = labels.map(l => monthlySales[l]);

    if (trendsChart) trendsChart.destroy();
    trendsChart = new Chart(ctxTrends, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Ventas ($)',
                data: data,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                fill: true,
                tension: 0.4,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false } // Hide legend to save space
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    grid: { display: false },
                    ticks: { font: { size: 10 } }
                },
                x: {
                    grid: { display: false },
                    ticks: { font: { size: 10 } }
                }
            }
        }
    });
}

// --- Export Logic ---
function exportToExcel() {
    if (sales.length === 0) {
        alert('No hay datos para exportar.');
        return;
    }

    const worksheet = XLSX.utils.json_to_sheet(sales.map(s => ({
        'Cliente': s.customer,
        'Producto': s.product,
        'Fecha Compra': s.date,
        'Fecha Pago': s.paymentDate,
        'Total': s.amount,
        'Abono': s.paid,
        'Pendiente': s.amount - s.paid,
        'Estado': s.status
    })));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ventas");
    
    // Generate file and download
    XLSX.writeFile(workbook, `Ventas_${new Date().toISOString().split('T')[0]}.xlsx`);
}
