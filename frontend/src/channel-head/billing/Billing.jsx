
import { useCallback, useEffect, useMemo, useState } from "react";
import "./billing.css";

const API = `${
  import.meta.env.VITE_API_URL || "http://localhost:5000"
}/api/channel-head/billing`;

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const getMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const getToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const getMonthLabel = (month) => {
  if (!month) return "";
  const [year, m] = month.split("-");
  return new Date(Number(year), Number(m) - 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
};

const formatDate = (date) => {
  if (!date) return "—";
  const value = String(date).slice(0, 10);
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}-${month}-${year}`;
};

const getAuthToken = () => {
  try {
    const user = JSON.parse(sessionStorage.getItem("emAxisUser") || "{}");
    return user.token || user.accessToken || user.data?.token || "";
  } catch {
    return "";
  }
};

const normalizeInvoice = (invoice) => ({
  ...invoice,
  id: invoice.invoice_id ?? invoice.id,
  staffId: invoice.employee_id ?? invoice.staffId,
  staffName:
    invoice.full_name ||
    invoice.employee_name ||
    invoice.staff_name ||
    invoice.staffName ||
    "—",
  role:
    String(invoice.employee_role || invoice.role || "").toLowerCase() === "reporter"
      ? "Reporter"
      : "Editor",
  month: String(invoice.billing_month || invoice.month || "").slice(0, 7),
  invoiceDate: invoice.invoice_date || invoice.invoiceDate,
  dueDate: invoice.due_date || invoice.dueDate,
  total: Number(invoice.total_amount ?? invoice.total ?? 0),
  paidAmount: Number(invoice.paid_amount ?? invoice.paidAmount ?? 0),
  remainingAmount: Number(
    invoice.remaining_amount ??
      invoice.remainingAmount ??
      Math.max(
        Number(invoice.total_amount ?? invoice.total ?? 0) -
          Number(invoice.paid_amount ?? invoice.paidAmount ?? 0),
        0
      )
  ),
  status: invoice.invoice_status || invoice.status || "Pending",
  items: invoice.items || [],
});

function Billing() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [month, setMonth] = useState(getMonth());

  const [summary, setSummary] = useState(null);
  const [reporters, setReporters] = useState([]);
  const [editors, setEditors] = useState([]);
  const [invoices, setInvoices] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [payments, setPayments] = useState([]);

  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(getToday());
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [transactionReference, setTransactionReference] = useState("");

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Common authenticated API request
  const request = useCallback(async (url, options = {}) => {
    const token = getAuthToken();

    if (!token) {
      throw new Error("Login session/token not found. Please login again.");
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || data.error || "Request failed.");
    }

    return data;
  }, []);

  // Fetch monthly summary
  const fetchSummary = useCallback(async () => {
    const data = await request(
      `${API}/summary?month=${encodeURIComponent(month)}`
    );
    setSummary(data.summary || null);
  }, [month, request]);

  // Fetch reporters from database
  const fetchReporters = useCallback(async () => {
    const data = await request(
      `${API}/reporters?month=${encodeURIComponent(month)}`
    );
    setReporters(data.reporters || []);
  }, [month, request]);

  // Fetch editors from database
  const fetchEditors = useCallback(async () => {
    const data = await request(
      `${API}/editors?month=${encodeURIComponent(month)}`
    );
    setEditors(data.editors || []);
  }, [month, request]);

  // Fetch actual invoices from database
  const fetchInvoices = useCallback(async () => {
    const data = await request(
      `${API}/invoices?month=${encodeURIComponent(month)}`
    );

    setInvoices((data.invoices || []).map(normalizeInvoice));
  }, [month, request]);

  // Load all billing data
  const loadBillingData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await Promise.all([
        fetchSummary(),
        fetchReporters(),
        fetchEditors(),
        fetchInvoices(),
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [fetchSummary, fetchReporters, fetchEditors, fetchInvoices]);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  const refreshData = async () => {
    await loadBillingData();
  };

  // Generate reporter invoice
  const generateReporterInvoice = async (reporterId) => {
    setActionLoading(true);
    setNotice("");
    setError("");

    try {
      const data = await request(`${API}/reporters/generate`, {
        method: "POST",
        body: JSON.stringify({
          reporter_id: Number(reporterId),
          month,
        }),
      });

      setNotice(data.message || "Reporter invoice generated successfully.");
      await refreshData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Generate editor invoice
  const generateEditorInvoice = async (editorId) => {
    setActionLoading(true);
    setNotice("");
    setError("");

    try {
      const data = await request(`${API}/editors/generate`, {
        method: "POST",
        body: JSON.stringify({
          editor_id: Number(editorId),
          month,
        }),
      });

      setNotice(
        data.email_sent === false
          ? `${data.message} Invoice is saved, but email was not sent.`
          : data.message || "Editor invoice generated successfully."
      );

      await refreshData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Generate all eligible invoices
  const generateAll = async () => {
    setActionLoading(true);
    setNotice("");
    setError("");

    try {
      const data = await request(`${API}/generate-all`, {
        method: "POST",
        body: JSON.stringify({ month }),
      });

      const generated = Number(data.generated_count || 0);
      const skipped = Number(data.skipped_count || 0);

      setNotice(
        data.message || `Generated: ${generated}, Skipped: ${skipped}.`
      );

      await refreshData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Fetch invoice details and payment history
  const openInvoice = async (invoice) => {
    setActionLoading(true);
    setError("");
    setPayments([]);
    setPaymentAmount("");
    setPaymentDate(getToday());
    setTransactionReference("");

    try {
      const data = await request(`${API}/invoices/${invoice.id}`);

      const invoiceData = data.invoice || data;

      const normalized = normalizeInvoice({
        ...invoice,
        ...invoiceData,
        items: data.items || invoiceData.items || [],
      });

      setSelectedInvoice(normalized);

      const rolePath =
        normalized.role.toLowerCase() === "reporter"
          ? "reporters"
          : "editors";

      const paymentsData = await request(
        `${API}/${rolePath}/${normalized.staffId}/payments`
      );

      setPayments(
        (paymentsData.payments || []).filter(
          (payment) =>
            Number(payment.invoice_id) === Number(normalized.id)
        )
      );
    } catch (err) {
      setSelectedInvoice(invoice);
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Record payment in database
  const recordPayment = async () => {
    if (!selectedInvoice) return;

    const amount = Number(paymentAmount);

    if (!amount || amount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    if (!paymentDate) {
      setError("Select payment date.");
      return;
    }

    if (amount > selectedInvoice.remainingAmount) {
      setError(
        `Payment cannot exceed remaining amount ${money(
          selectedInvoice.remainingAmount
        )}.`
      );
      return;
    }

    setActionLoading(true);
    setError("");
    setNotice("");

    try {
      const data = await request(`${API}/payments`, {
        method: "POST",
        body: JSON.stringify({
          invoice_id: Number(selectedInvoice.id),
          paid_amount: amount,
          payment_date: paymentDate,
          payment_method: paymentMethod,
          transaction_reference: transactionReference.trim() || null,
        }),
      });

      setNotice(
        data.email_sent === true
          ? "Payment recorded successfully and notification email sent."
          : data.email_sent === false
            ? "Payment recorded successfully, but notification email could not be sent."
            : data.message || "Payment recorded successfully."
      );

      setPaymentAmount("");
      setTransactionReference("");

      // Refresh database records
      await refreshData();

      // Reopen invoice to fetch updated balance and payment history
      await openInvoice({
        ...selectedInvoice,
        paidAmount: data.total_paid ?? selectedInvoice.paidAmount + amount,
        remainingAmount:
          data.remaining_amount ??
          selectedInvoice.remainingAmount - amount,
        status: data.invoice_status || selectedInvoice.status,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Search and filter actual invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const text = search.toLowerCase();

      const matchesSearch =
        String(invoice.staffName).toLowerCase().includes(text) ||
        String(invoice.id).toLowerCase().includes(text) ||
        String(invoice.staffId).toLowerCase().includes(text) ||
        String(invoice.invoice_number || "").toLowerCase().includes(text);

      const matchesStatus =
        statusFilter === "All" || invoice.status === statusFilter;

      const matchesRole =
        roleFilter === "All" || invoice.role === roleFilter;

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [invoices, search, statusFilter, roleFilter]);

  const totalReporterAmount = reporters.reduce(
    (sum, person) => sum + Number(person.total_amount || 0),
    0
  );

  const totalEditorAmount = editors.reduce(
    (sum, person) => sum + Number(person.salary_amount || 0),
    0
  );

  // Print invoice using fetched database information
  const printInvoice = (invoice) => {
    const rows = (invoice.items || [])
      .map((item) => {
        const format =
          item.news_format ||
          item.billing_component ||
          "Editor Salary";

        const quantity = Number(item.quantity || 1);
        const rate = Number(item.rate_amount || 0);
        const amount = Number(item.item_total || 0);

        return `
          <tr>
            <td>${format}</td>
            <td>${quantity}</td>
            <td>${money(rate)}</td>
            <td>${money(amount)}</td>
          </tr>`;
      })
      .join("");

    const printWindow = window.open("", "_blank", "width=900,height=700");

    if (!printWindow) {
      setError("Please allow pop-ups to print the invoice.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${invoice.invoice_number || invoice.id}</title>
        <style>
          body{font-family:Arial,sans-serif;padding:35px;color:#172554}
          .top{display:flex;justify-content:space-between;border-bottom:2px solid #2563eb;padding-bottom:15px}
          h1{margin:0;color:#1d4ed8}
          table{width:100%;border-collapse:collapse;margin-top:30px}
          th,td{padding:13px;border:1px solid #dbe3ef;text-align:left}
          th{background:#eff6ff}
          .total{text-align:right;margin-top:25px;font-size:22px;font-weight:bold}
          .muted{color:#64748b}
        </style>
      </head>
      <body>
        <div class="top">
          <div><h1>EM-AXIS</h1><p class="muted">Electronic Media Axis</p></div>
          <div><h2>INVOICE</h2><p>${invoice.invoice_number || invoice.id}</p></div>
        </div>
        <h3>Invoice Details</h3>
        <p><b>Name:</b> ${invoice.staffName}</p>
        <p><b>Employee ID:</b> ${invoice.staffId}</p>
        <p><b>Role:</b> ${invoice.role}</p>
        <p><b>Billing Month:</b> ${getMonthLabel(invoice.month)}</p>
        <p><b>Invoice Date:</b> ${formatDate(invoice.invoiceDate)}</p>
        <p><b>Due Date:</b> ${formatDate(invoice.dueDate)}</p>
        <table>
          <thead><tr><th>Description</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="total">Total: ${money(invoice.total)}</div>
        <p><b>Paid:</b> ${money(invoice.paidAmount)}</p>
        <p><b>Remaining:</b> ${money(invoice.remainingAmount)}</p>
        <p><b>Status:</b> ${invoice.status}</p>
        <script>window.onload=function(){window.print()}</script>
      </body>
      </html>
    `);

    printWindow.document.close();
  };

  // Reporter and Editor tables
  const renderStaffTable = (people, role) => {
    const isReporter = role === "Reporter";

    return (
      <div className="payment-table-wrap">
        <table className="payment-table">
          <thead>
            <tr>
              <th>Staff ID</th>
              <th>Name</th>
              <th>{isReporter ? "News Count" : "Salary Eligibility"}</th>
              <th>Total Amount</th>
              <th>Invoice Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {people.length ? (
              people.map((person) => {
                const staffId = isReporter
                  ? person.reporter_id
                  : person.editor_id;

                const invoice = invoices.find(
                  (item) =>
                    Number(item.staffId) === Number(staffId) &&
                    item.month === month &&
                    item.role === role
                );

                const invoiceStatus =
                  person.invoice_status || invoice?.status;

                const amount = isReporter
                  ? Number(person.total_amount || 0)
                  : Number(person.salary_amount || 0);

                return (
                  <tr key={staffId}>
                    <td>{staffId}</td>
                    <td>
                      <strong>{person.full_name}</strong>
                      <small>{person.email}</small>
                    </td>
                    <td>
                      {isReporter
                        ? Number(person.total_news || 0)
                        : person.salary_eligible
                          ? "Eligible"
                          : "Not Eligible"}
                    </td>
                    <td className="amount-cell">{money(amount)}</td>
                    <td>
                      {invoiceStatus ? (
                        <span className={`payment-status ${String(invoiceStatus).toLowerCase()}`}>
                          {invoiceStatus}
                        </span>
                      ) : (
                        <span className="payment-status not-generated">
                          Not Generated
                        </span>
                      )}
                    </td>
                    <td>
                      {invoice ? (
                        <button
                          className="payment-btn secondary small"
                          onClick={() => openInvoice(invoice)}
                          disabled={actionLoading}
                        >
                          View Invoice
                        </button>
                      ) : (
                        <button
                          className="payment-btn primary small"
                          disabled={
                            actionLoading ||
                            (isReporter && Number(person.total_news || 0) === 0) ||
                            (!isReporter && !person.salary_eligible)
                          }
                          onClick={() =>
                            isReporter
                              ? generateReporterInvoice(staffId)
                              : generateEditorInvoice(staffId)
                          }
                        >
                          Generate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="6" className="payment-empty">
                  No {role.toLowerCase()} records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="payment-page">
      <div className="payment-heading">
        <div>
          <h1>Billing Management</h1>
          <p>Manage reporter and editor payments, invoices and billing records.</p>
        </div>

        <div className="payment-heading-actions">
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="payment-month-input"
          />
          <button
            className="payment-btn secondary"
            onClick={refreshData}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="payment-notice">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {error && (
        <div className="payment-notice payment-error">
          <span>{error}</span>
          <button onClick={() => setError("")}>×</button>
        </div>
      )}

      {loading && <p className="payment-loading">Loading billing records...</p>}

      <div className="payment-tabs">
        {["Overview", "Reporter Billing", "Editor Billing", "All Invoices"].map(
          (tab) => (
            <button
              key={tab}
              className={activeTab === tab ? "active" : ""}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          )
        )}
      </div>

      {activeTab === "Overview" && (
        <>
          <div className="payment-summary-grid">
            <div className="payment-summary-card">
              <span className="summary-icon blue">₹</span>
              <div>
                <p>Total Billing</p>
                <h2>{money(summary?.total_amount)}</h2>
                <small>{summary?.total_invoices || 0} invoices</small>
              </div>
            </div>

            <div className="payment-summary-card">
              <span className="summary-icon purple">₹</span>
              <div>
                <p>Paid Amount</p>
                <h2>{money(summary?.paid_amount)}</h2>
                <small>{summary?.paid_invoices || 0} paid invoices</small>
              </div>
            </div>

            <div className="payment-summary-card">
              <span className="summary-icon orange">◷</span>
              <div>
                <p>Pending Amount</p>
                <h2>{money(summary?.pending_amount)}</h2>
                <small>{summary?.pending_invoices || 0} pending invoices</small>
              </div>
            </div>

            <div className="payment-summary-card">
              <span className="summary-icon green">!</span>
              <div>
                <p>Overdue Amount</p>
                <h2>{money(summary?.overdue_amount)}</h2>
                <small>{summary?.overdue_invoices || 0} overdue invoices</small>
              </div>
            </div>
          </div>

          <div className="payment-section-card">
            <div className="payment-section-heading">
              <div>
                <h2>Generate Monthly Invoices</h2>
                <p>
                  Generate invoices using backend billing rules for {getMonthLabel(month)}.
                </p>
              </div>
              <button
                className="payment-btn primary"
                onClick={generateAll}
                disabled={actionLoading}
              >
                {actionLoading ? "Processing..." : "Generate All Invoices"}
              </button>
            </div>

            <div className="payment-generate-grid">
              <div className="generate-card">
                <div className="generate-card-icon reporter-icon">R</div>
                <div>
                  <h3>Reporter Invoices</h3>
                  <p>Based on approved and published news.</p>
                  <strong>{money(totalReporterAmount)}</strong>
                </div>
                <button
                  className="payment-btn primary"
                  onClick={() => setActiveTab("Reporter Billing")}
                >
                  View Reporters
                </button>
              </div>

              <div className="generate-card">
                <div className="generate-card-icon editor-icon">E</div>
                <div>
                  <h3>Editor Invoices</h3>
                  <p>Fixed monthly salary of ₹30,000 for eligible editors.</p>
                  <strong>{money(totalEditorAmount)}</strong>
                </div>
                <button
                  className="payment-btn primary"
                  onClick={() => setActiveTab("Editor Billing")}
                >
                  View Editors
                </button>
              </div>
            </div>
          </div>

          <div className="payment-section-card">
            <div className="payment-section-heading">
              <div>
                <h2>Monthly Billing Summary</h2>
                <p>Staff-wise calculated billing for the selected month.</p>
              </div>
            </div>

            <div className="payment-summary-columns">
              <div>
                <h3>Reporter Summary</h3>
                {reporters.map((person) => (
                  <div className="payment-mini-row" key={person.reporter_id}>
                    <span>{person.full_name}</span>
                    <strong>{money(person.total_amount)}</strong>
                  </div>
                ))}
                {!reporters.length && <p>No reporter records.</p>}
              </div>

              <div>
                <h3>Editor Summary</h3>
                {editors.map((person) => (
                  <div className="payment-mini-row" key={person.editor_id}>
                    <span>{person.full_name}</span>
                    <strong>{money(person.salary_amount)}</strong>
                  </div>
                ))}
                {!editors.length && <p>No editor records.</p>}
              </div>
            </div>
          </div>
        </>
      )}

      {activeTab === "Reporter Billing" && (
        <div className="payment-section-card">
          <div className="payment-section-heading">
            <div>
              <h2>Reporter Billing</h2>
              <p>Reporter-wise eligible published news and calculated amount.</p>
            </div>
          </div>
          {renderStaffTable(reporters, "Reporter")}
        </div>
      )}

      {activeTab === "Editor Billing" && (
        <div className="payment-section-card">
          <div className="payment-section-heading">
            <div>
              <h2>Editor Billing</h2>
              <p>Fixed monthly salary for eligible active editors.</p>
            </div>
          </div>
          {renderStaffTable(editors, "Editor")}
        </div>
      )}

      {activeTab === "All Invoices" && (
        <div className="payment-section-card">
          <div className="payment-section-heading">
            <div>
              <h2>All Invoices</h2>
              <p>Search and view generated invoices.</p>
            </div>
            <span className="payment-count">{filteredInvoices.length} invoices</span>
          </div>

          <div className="payment-filters">
            <input
              type="search"
              placeholder="Search by name, staff ID or invoice ID..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="All">All Roles</option>
              <option value="Reporter">Reporter</option>
              <option value="Editor">Editor</option>
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="All">All Status</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>

          <div className="payment-table-wrap">
            <table className="payment-table">
              <thead>
                <tr>
                  <th>Invoice ID</th>
                  <th>Staff</th>
                  <th>Role</th>
                  <th>Month</th>
                  <th>Due Date</th>
                  <th>Amount</th>
                  <th>Paid</th>
                  <th>Remaining</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.length ? (
                  filteredInvoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td>
                        <strong>{invoice.invoice_number || invoice.id}</strong>
                      </td>
                      <td>
                        {invoice.staffName}
                        <small>{invoice.staffId}</small>
                      </td>
                      <td>{invoice.role}</td>
                      <td>{getMonthLabel(invoice.month)}</td>
                      <td>{formatDate(invoice.dueDate)}</td>
                      <td className="amount-cell">{money(invoice.total)}</td>
                      <td>{money(invoice.paidAmount)}</td>
                      <td>{money(invoice.remainingAmount)}</td>
                      <td>
                        <span className={`payment-status ${String(invoice.status).toLowerCase()}`}>
                          {invoice.status}
                        </span>
                      </td>
                      <td>
                        <button
                          className="payment-btn secondary small"
                          onClick={() => openInvoice(invoice)}
                          disabled={actionLoading}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="10" className="payment-empty">
                      No invoices found for this month.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedInvoice && (
        <div
          className="payment-modal-backdrop"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="payment-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="payment-modal-header">
              <div>
                <span className="payment-eyebrow">INVOICE DETAILS</span>
                <h2>{selectedInvoice.invoice_number || selectedInvoice.id}</h2>
              </div>
              <button
                className="payment-close"
                onClick={() => setSelectedInvoice(null)}
              >
                ×
              </button>
            </div>

            <div className="invoice-info-grid">
              <div>
                <small>Staff Name</small>
                <strong>{selectedInvoice.staffName}</strong>
              </div>
              <div>
                <small>Staff ID</small>
                <strong>{selectedInvoice.staffId}</strong>
              </div>
              <div>
                <small>Role</small>
                <strong>{selectedInvoice.role}</strong>
              </div>
              <div>
                <small>Billing Month</small>
                <strong>{getMonthLabel(selectedInvoice.month)}</strong>
              </div>
              <div>
                <small>Invoice Date</small>
                <strong>{formatDate(selectedInvoice.invoiceDate)}</strong>
              </div>
              <div>
                <small>Due Date</small>
                <strong>{formatDate(selectedInvoice.dueDate)}</strong>
              </div>
            </div>

            <div className="payment-table-wrap">
              <table className="payment-table invoice-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Rate</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedInvoice.items || []).length ? (
                    selectedInvoice.items.map((item, index) => (
                      <tr key={item.item_id || index}>
                        <td>
                          {item.news_format ||
                            item.billing_component ||
                            "Editor Salary"}
                        </td>
                        <td>{item.quantity || 1}</td>
                        <td>{money(item.rate_amount)}</td>
                        <td>{money(item.item_total)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="payment-empty">
                        Invoice item details are not available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="invoice-total">
              <span>Total Amount</span>
              <strong>{money(selectedInvoice.total)}</strong>
            </div>

            <div className="invoice-info-grid">
              <div>
                <small>Paid Amount</small>
                <strong>{money(selectedInvoice.paidAmount)}</strong>
              </div>
              <div>
                <small>Remaining Amount</small>
                <strong>{money(selectedInvoice.remainingAmount)}</strong>
              </div>
              <div>
                <small>Payment Status</small>
                <strong>{selectedInvoice.status}</strong>
              </div>
            </div>

            {selectedInvoice.remainingAmount > 0 && (
              <>
                <div className="payment-section-heading">
                  <div>
                    <h3>Record Payment</h3>
                    <p>Record full or partial payment for this invoice.</p>
                  </div>
                </div>

                <label className="payment-field-label">Payment Amount</label>
                <input
                  type="number"
                  min="1"
                  max={selectedInvoice.remainingAmount}
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  placeholder="Enter amount"
                />

                <label className="payment-field-label">Payment Date</label>
                <input
                  type="date"
                  value={paymentDate}
                  max={getToday()}
                  onChange={(event) => setPaymentDate(event.target.value)}
                />

                <label className="payment-field-label">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Other">Other</option>
                </select>

                <label className="payment-field-label">
                  Transaction Reference (optional)
                </label>
                <input
                  value={transactionReference}
                  onChange={(event) =>
                    setTransactionReference(event.target.value)
                  }
                  placeholder="Enter transaction reference"
                />

                <button
                  className="payment-btn primary"
                  onClick={recordPayment}
                  disabled={actionLoading}
                >
                  {actionLoading ? "Processing..." : "Record Payment"}
                </button>
              </>
            )}

            <div className="payment-section-heading">
              <div>
                <h3>Payment History</h3>
              </div>
            </div>

            <div className="payment-table-wrap">
              <table className="payment-table">
                <thead>
                  <tr>
                    <th>Payment Date</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.length ? (
                    payments.map((payment) => (
                      <tr key={payment.payment_id}>
                        <td>{formatDate(payment.payment_date)}</td>
                        <td>{money(payment.paid_amount)}</td>
                        <td>{payment.payment_method || "—"}</td>
                        <td>{payment.transaction_reference || "—"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="payment-empty">
                        No payment records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="payment-modal-actions">
              <button
                className="payment-btn secondary"
                onClick={() => printInvoice(selectedInvoice)}
              >
                Print / Save PDF
              </button>
              <button
                className="payment-btn primary"
                onClick={() => setSelectedInvoice(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Billing;
