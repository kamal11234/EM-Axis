import { useEffect, useMemo, useState } from "react";
import HeadLayout from "../../layout/HeadLayout/HeadLayout";
import "./payment.css";

const STORAGE_KEY = "emaxis_billing_invoices";
const RATES_KEY = "emaxis_billing_rates";

const FORMATS = ["AV", "AVB", "WKT", "PKG", "One-to-One", "TikTak"];

const DEFAULT_RATES = {
  reporter: {
    AV: 700,
    AVB: 900,
    WKT: 1100,
    PKG: 1300,
    "One-to-One": 1500,
    TikTak: 100,
  },
  editor: {
    AV: 300,
    AVB: 400,
    WKT: 450,
    PKG: 500,
    "One-to-One": 500,
    TikTak: 100,
  },
};

const REPORTERS = [
  { id: "R001", name: "Tanavi Vanjare", role: "Reporter" },
  { id: "R002", name: "Kamal Vadar", role: "Reporter" },
  { id: "R003", name: "Vaishnavi Patil", role: "Reporter" },
  { id: "R004", name: "Tanashri Sawant", role: "Reporter" },
];

const EDITORS = [
  { id: "E001", name: "Aarav Naik", role: "Editor" },
  { id: "E002", name: "Sakshi Raut", role: "Editor" },
  { id: "E003", name: "Om Sawant", role: "Editor" },
];

const DEMO_NEWS = [
  { id: "N001", title: "Local Development Update", date: "2026-04-02", format: "AV", reporterId: "R001", editorIds: ["E001"] },
  { id: "N002", title: "Education News", date: "2026-04-03", format: "AVB", reporterId: "R002", editorIds: ["E001", "E002"] },
  { id: "N003", title: "Sports Update", date: "2026-04-04", format: "WKT", reporterId: "R003", editorIds: ["E002"] },
  { id: "N004", title: "Special Report", date: "2026-04-05", format: "PKG", reporterId: "R001", editorIds: ["E001", "E003"] },
  { id: "N005", title: "Interview", date: "2026-04-06", format: "One-to-One", reporterId: "R004", editorIds: ["E003"] },
  { id: "N006", title: "Breaking News", date: "2026-04-08", format: "AV", reporterId: "R002", editorIds: ["E001"] },
  { id: "N007", title: "City News", date: "2026-04-09", format: "TikTak", reporterId: "R003", editorIds: ["E002"] },
  { id: "N008", title: "Business Update", date: "2026-04-10", format: "AVB", reporterId: "R004", editorIds: ["E001", "E002"] },
  { id: "N009", title: "Weather Report", date: "2026-04-11", format: "WKT", reporterId: "R001", editorIds: ["E003"] },
  { id: "N010", title: "Ground Report", date: "2026-04-12", format: "PKG", reporterId: "R002", editorIds: ["E001"] },
  { id: "N011", title: "Public Interview", date: "2026-04-14", format: "One-to-One", reporterId: "R003", editorIds: ["E002", "E003"] },
  { id: "N012", title: "Ticker Update", date: "2026-04-15", format: "TikTak", reporterId: "R004", editorIds: ["E001"] },
  { id: "N013", title: "Technology News", date: "2026-04-16", format: "AV", reporterId: "R001", editorIds: ["E002"] },
  { id: "N014", title: "Political Update", date: "2026-04-18", format: "AVB", reporterId: "R002", editorIds: ["E003"] },
  { id: "N015", title: "Weekly Report", date: "2026-04-20", format: "WKT", reporterId: "R003", editorIds: ["E001", "E002"] },
  { id: "N016", title: "Special Package", date: "2026-04-21", format: "PKG", reporterId: "R004", editorIds: ["E003"] },
  { id: "N017", title: "Expert Interview", date: "2026-04-22", format: "One-to-One", reporterId: "R001", editorIds: ["E001"] },
  { id: "N018", title: "Ticker News", date: "2026-04-24", format: "TikTak", reporterId: "R002", editorIds: ["E002"] },
  { id: "N019", title: "Community News", date: "2026-04-25", format: "AV", reporterId: "R003", editorIds: ["E003"] },
  { id: "N020", title: "District News", date: "2026-04-27", format: "AVB", reporterId: "R004", editorIds: ["E001", "E002"] },
];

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

const getMonthLabel = (month) => {
  if (!month) return "";
  const [year, m] = month.split("-");
  return new Date(Number(year), Number(m) - 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
};

const getDueDate = (date) => {
  const due = new Date(date);
  due.setDate(due.getDate() + 15);
  return due.toISOString().slice(0, 10);
};

const getInvoiceStatus = (invoice) => {
  if (invoice.status === "Paid") return "Paid";
  if (new Date(`${invoice.dueDate}T23:59:59`) < new Date()) return "Overdue";
  return "Pending";
};

const readStorage = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

function Payment() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [month, setMonth] = useState(getMonth());
  const [selectedStaff, setSelectedStaff] = useState("all");
  const [invoices, setInvoices] = useState(() =>
    readStorage(STORAGE_KEY, []),
  );
  const [rates, setRates] = useState(() =>
    readStorage(RATES_KEY, DEFAULT_RATES),
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [showRates, setShowRates] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(invoices));
  }, [invoices]);

  useEffect(() => {
    localStorage.setItem(RATES_KEY, JSON.stringify(rates));
  }, [rates]);

  const allStaff = [...REPORTERS, ...EDITORS];

  const monthNews = useMemo(
    () => DEMO_NEWS.filter((news) => news.date.startsWith(month)),
    [month],
  );

  const reporterSummary = useMemo(() => {
    return REPORTERS.map((person) => {
      const records = monthNews.filter(
        (news) => news.reporterId === person.id,
      );
      const total = records.reduce(
        (sum, news) => sum + Number(rates.reporter[news.format] || 0),
        0,
      );
      return { ...person, count: records.length, total, records };
    });
  }, [monthNews, rates]);

  const editorSummary = useMemo(() => {
    return EDITORS.map((person) => {
      const records = monthNews.filter((news) =>
        (news.editorIds || []).includes(person.id),
      );

      const total = records.reduce((sum, news) => {
        const assigned = news.editorIds?.length || 1;
        return sum + Number(rates.editor[news.format] || 0) / assigned;
      }, 0);

      return {
        ...person,
        count: records.length,
        total: Math.round(total),
        records,
      };
    });
  }, [monthNews, rates]);

  const totalReporterAmount = reporterSummary.reduce(
    (sum, item) => sum + item.total,
    0,
  );

  const totalEditorAmount = editorSummary.reduce(
    (sum, item) => sum + item.total,
    0,
  );

  const monthInvoices = invoices.filter((invoice) => invoice.month === month);

  const totalPaid = monthInvoices
    .filter((invoice) => invoice.status === "Paid")
    .reduce((sum, invoice) => sum + invoice.total, 0);

  const totalPending = monthInvoices
    .filter((invoice) => getInvoiceStatus(invoice) !== "Paid")
    .reduce((sum, invoice) => sum + invoice.total, 0);

  const createInvoice = (person, role) => {
    const alreadyExists = invoices.some(
      (invoice) =>
        invoice.staffId === person.id && invoice.month === month,
    );

    if (alreadyExists) {
      setNotice(`All ${role} invoices for this month have already been generated.`);
      return;
    }

    const records = monthNews.filter((news) =>
      role === "Reporter"
        ? news.reporterId === person.id
        : (news.editorIds || []).includes(person.id),
    );

    const grouped = FORMATS.map((format) => {
      const matching = records.filter((news) => news.format === format);
      const quantity = matching.length;
      const rate = Number(rates[role.toLowerCase()][format] || 0);

      let amount = 0;

      if (role === "Reporter") {
        amount = quantity * rate;
      } else {
        amount = matching.reduce((sum, news) => {
          const editorCount = news.editorIds?.length || 1;
          return sum + rate / editorCount;
        }, 0);
      }

      return {
        format,
        quantity,
        rate,
        amount: Math.round(amount),
        newsIds: matching.map((news) => news.id),
      };
    }).filter((item) => item.quantity > 0);

    const total = grouped.reduce((sum, item) => sum + item.amount, 0);
    const invoiceDate = new Date().toISOString().slice(0, 10);

    const newInvoice = {
      id: `EMX-${month.replace("-", "")}-${Date.now().toString().slice(-6)}`,
      staffId: person.id,
      staffName: person.name,
      role,
      month,
      invoiceDate,
      dueDate: getDueDate(invoiceDate),
      items: grouped,
      total,
      status: "Pending",
      createdAt: new Date().toISOString(),
    };

    setInvoices((previous) => [newInvoice, ...previous]);
    setNotice(`Invoice successfully generated for ${person.name}.`);
  };

  const generateAll = (role) => {
    const people = role === "Reporter" ? REPORTERS : EDITORS;
    const existing = invoices.map(
      (invoice) => `${invoice.staffId}-${invoice.month}`,
    );

    const newInvoices = people
      .filter((person) => !existing.includes(`${person.id}-${month}`))
      .map((person) => {
        const records = monthNews.filter((news) =>
          role === "Reporter"
            ? news.reporterId === person.id
            : (news.editorIds || []).includes(person.id),
        );

        const items = FORMATS.map((format) => {
          const matching = records.filter((news) => news.format === format);
          const quantity = matching.length;
          const rate = Number(rates[role.toLowerCase()][format] || 0);
          const amount =
            role === "Reporter"
              ? quantity * rate
              : matching.reduce(
                  (sum, news) =>
                    sum + rate / (news.editorIds?.length || 1),
                  0,
                );

          return {
            format,
            quantity,
            rate,
            amount: Math.round(amount),
            newsIds: matching.map((news) => news.id),
          };
        }).filter((item) => item.quantity > 0);

        const total = items.reduce((sum, item) => sum + item.amount, 0);
        const invoiceDate = new Date().toISOString().slice(0, 10);

        return {
          id: `EMX-${month.replace("-", "")}-${person.id}-${Date.now().toString().slice(-4)}`,
          staffId: person.id,
          staffName: person.name,
          role,
          month,
          invoiceDate,
          dueDate: getDueDate(invoiceDate),
          items,
          total,
          status: "Pending",
          createdAt: new Date().toISOString(),
        };
      });

    if (!newInvoices.length) {
     setNotice(`All ${role} invoices for this month have already been generated.`);
      return;
    }

    setInvoices((previous) => [...newInvoices, ...previous]);
    setNotice(`${newInvoices.length} ${role} invoices generated successfully.`);
  };

  const updateInvoiceStatus = (invoiceId, status) => {
    setInvoices((previous) =>
      previous.map((invoice) =>
        invoice.id === invoiceId ? { ...invoice, status } : invoice,
      ),
    );

    setSelectedInvoice((previous) =>
      previous?.id === invoiceId ? { ...previous, status } : previous,
    );
  };

  const deleteInvoice = (invoiceId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this invoice?",
    );

    if (!confirmed) return;

    setInvoices((previous) =>
      previous.filter((invoice) => invoice.id !== invoiceId),
    );
    setSelectedInvoice(null);
    setNotice("Invoice deleted successfully.");
  };

  const saveEditedInvoice = () => {
    if (!editingInvoice) return;

    setInvoices((previous) =>
      previous.map((invoice) =>
        invoice.id === editingInvoice.id ? editingInvoice : invoice,
      ),
    );

    setEditingInvoice(null);
    setNotice("Invoice updated successfully.");
  };

  const updateRate = (role, format, value) => {
    setRates((previous) => ({
      ...previous,
      [role]: {
        ...previous[role],
        [format]: Math.max(0, Number(value) || 0),
      },
    }));
  };

  const filteredInvoices = invoices.filter((invoice) => {
    const matchesSearch =
      invoice.staffName.toLowerCase().includes(search.toLowerCase()) ||
      invoice.id.toLowerCase().includes(search.toLowerCase()) ||
      invoice.staffId.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "All" ||
      getInvoiceStatus(invoice) === statusFilter;

    const matchesRole =
      roleFilter === "All" || invoice.role === roleFilter;

    return matchesSearch && matchesStatus && matchesRole;
  });

  const printInvoice = (invoice) => {
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      setNotice("Please allow pop-ups to print the invoice.");
      return;
    }

    const rows = invoice.items
      .map(
        (item) => `
          <tr>
            <td>${item.format}</td>
            <td>${item.quantity}</td>
            <td>₹${item.rate}</td>
            <td>₹${item.amount}</td>
          </tr>`,
      )
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${invoice.id}</title>
        <style>
          body{font-family:Arial,sans-serif;padding:35px;color:#172554}
          .top{display:flex;justify-content:space-between;border-bottom:2px solid #2563eb;padding-bottom:15px}
          h1{margin:0;color:#1d4ed8} table{width:100%;border-collapse:collapse;margin-top:30px}
          th,td{padding:13px;border:1px solid #dbe3ef;text-align:left}
          th{background:#eff6ff}.total{text-align:right;margin-top:25px;font-size:22px;font-weight:bold}
          .muted{color:#64748b}.footer{margin-top:50px;border-top:1px solid #ddd;padding-top:15px}
        </style>
      </head>
      <body>
        <div class="top">
          <div><h1>EM-AXIS</h1><p class="muted">Electronic Media Axis</p></div>
          <div><h2>INVOICE</h2><p>${invoice.id}</p></div>
        </div>
        <h3>Invoice Details</h3>
        <p><b>Name:</b> ${invoice.staffName}</p>
        <p><b>Staff ID:</b> ${invoice.staffId}</p>
        <p><b>Role:</b> ${invoice.role}</p>
        <p><b>Billing Month:</b> ${getMonthLabel(invoice.month)}</p>
        <p><b>Invoice Date:</b> ${invoice.invoiceDate}</p>
        <p><b>Due Date:</b> ${invoice.dueDate}</p>
        <table>
          <thead><tr><th>Format</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="total">Total: ${money(invoice.total)}</div>
        <p><b>Status:</b> ${getInvoiceStatus(invoice)}</p>
        <div class="footer"><p>Generated by EM-AXIS Billing Management System</p></div>
        <script>window.onload=function(){window.print()}</script>
      </body>
      </html>
    `);

    printWindow.document.close();
  };

  const renderStaffTable = (people, role) => {
    const summary = role === "Reporter" ? reporterSummary : editorSummary;

    return (
      <div className="payment-table-wrap">
        <table className="payment-table">
          <thead>
            <tr>
              <th>Staff ID</th>
              <th>Name</th>
              <th>News Count</th>
              <th>Total Amount</th>
              <th>Invoice Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {summary.map((person) => {
              const invoice = invoices.find(
                (item) =>
                  item.staffId === person.id && item.month === month,
              );

              return (
                <tr key={person.id}>
                  <td>{person.id}</td>
                  <td>
                    <strong>{person.name}</strong>
                    <small>{person.role}</small>
                  </td>
                  <td>{person.count}</td>
                  <td className="amount-cell">{money(person.total)}</td>
                  <td>
                    {invoice ? (
                      <span className={`payment-status ${getInvoiceStatus(invoice).toLowerCase()}`}>
                        {getInvoiceStatus(invoice)}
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
                        onClick={() => setSelectedInvoice(invoice)}
                      >
                        View Invoice
                      </button>
                    ) : (
                      <button
                        className="payment-btn primary small"
                        onClick={() => createInvoice(person, role)}
                      >
                        Generate
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <HeadLayout>
      <div className="payment-page">
        <div className="payment-heading">
          <div>
            <span className="payment-eyebrow">CHANNEL HEAD / FINANCE</span>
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
              onClick={() => setShowRates(true)}
            >
              Manage Rates
            </button>
          </div>
        </div>

        {notice && (
          <div className="payment-notice">
            <span>{notice}</span>
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}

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
            ),
          )}
        </div>

        {activeTab === "Overview" && (
          <>
            <div className="payment-summary-grid">
              <div className="payment-summary-card">
                <span className="summary-icon blue">₹</span>
                <div>
                  <p>Total Reporter Billing</p>
                  <h2>{money(totalReporterAmount)}</h2>
                  <small>{reporterSummary.reduce((s, p) => s + p.count, 0)} news entries</small>
                </div>
              </div>

              <div className="payment-summary-card">
                <span className="summary-icon purple">₹</span>
                <div>
                  <p>Total Editor Billing</p>
                  <h2>{money(totalEditorAmount)}</h2>
                  <small>{editorSummary.reduce((s, p) => s + p.count, 0)} assigned news entries</small>
                </div>
              </div>

              <div className="payment-summary-card">
                <span className="summary-icon green">✓</span>
                <div>
                  <p>Paid Invoices</p>
                  <h2>{money(totalPaid)}</h2>
                  <small>{monthInvoices.filter((i) => i.status === "Paid").length} paid invoices</small>
                </div>
              </div>

              <div className="payment-summary-card">
                <span className="summary-icon orange">◷</span>
                <div>
                  <p>Pending / Overdue</p>
                  <h2>{money(totalPending)}</h2>
                  <small>{monthInvoices.filter((i) => getInvoiceStatus(i) !== "Paid").length} unpaid invoices</small>
                </div>
              </div>
            </div>

            <div className="payment-section-card">
              <div className="payment-section-heading">
                <div>
                  <h2>Generate Monthly Invoices</h2>
                  <p>Automatically calculate bills from news records for {getMonthLabel(month)}.</p>
                </div>
              </div>

              <div className="payment-generate-grid">
                <div className="generate-card">
                  <div className="generate-card-icon reporter-icon">R</div>
                  <div>
                    <h3>Reporter Invoices</h3>
                    <p>Generate individual bills for all reporters.</p>
                    <strong>{money(totalReporterAmount)}</strong>
                  </div>
                  <button className="payment-btn primary" onClick={() => generateAll("Reporter")}>
                    Generate All
                  </button>
                </div>

                <div className="generate-card">
                  <div className="generate-card-icon editor-icon">E</div>
                  <div>
                    <h3>Editor Invoices</h3>
                    <p>Calculate editor shares and generate individual bills.</p>
                    <strong>{money(totalEditorAmount)}</strong>
                  </div>
                  <button className="payment-btn primary" onClick={() => generateAll("Editor")}>
                    Generate All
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
                  {reporterSummary.map((person) => (
                    <div className="payment-mini-row" key={person.id}>
                      <span>{person.name}</span>
                      <strong>{money(person.total)}</strong>
                    </div>
                  ))}
                </div>

                <div>
                  <h3>Editor Summary</h3>
                  {editorSummary.map((person) => (
                    <div className="payment-mini-row" key={person.id}>
                      <span>{person.name}</span>
                      <strong>{money(person.total)}</strong>
                    </div>
                  ))}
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
                <p>Reporter-wise news count and automatically calculated amount.</p>
              </div>
              <button className="payment-btn primary" onClick={() => generateAll("Reporter")}>
                Generate All Invoices
              </button>
            </div>
            {renderStaffTable(REPORTERS, "Reporter")}
          </div>
        )}

        {activeTab === "Editor Billing" && (
          <div className="payment-section-card">
            <div className="payment-section-heading">
              <div>
                <h2>Editor Billing</h2>
                <p>Editor-wise billing with equal split for multiple assigned editors.</p>
              </div>
              <button className="payment-btn primary" onClick={() => generateAll("Editor")}>
                Generate All Invoices
              </button>
            </div>
            {renderStaffTable(EDITORS, "Editor")}
          </div>
        )}

        {activeTab === "All Invoices" && (
          <div className="payment-section-card">
            <div className="payment-section-heading">
              <div>
                <h2>All Invoices</h2>
                <p>Search, filter and manage generated invoices.</p>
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

              <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                <option value="All">All Roles</option>
                <option value="Reporter">Reporter</option>
                <option value="Editor">Editor</option>
              </select>

              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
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
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.length ? (
                    filteredInvoices.map((invoice) => (
                      <tr key={invoice.id}>
                        <td><strong>{invoice.id}</strong></td>
                        <td>{invoice.staffName}<small>{invoice.staffId}</small></td>
                        <td>{invoice.role}</td>
                        <td>{getMonthLabel(invoice.month)}</td>
                        <td>{invoice.dueDate}</td>
                        <td className="amount-cell">{money(invoice.total)}</td>
                        <td>
                          <span className={`payment-status ${getInvoiceStatus(invoice).toLowerCase()}`}>
                            {getInvoiceStatus(invoice)}
                          </span>
                        </td>
                        <td>
                          <div className="payment-action-group">
                            <button title="View" onClick={() => setSelectedInvoice(invoice)}>View</button>
                            <button title="Edit" onClick={() => setEditingInvoice({ ...invoice })}>Edit</button>
                            <button title="Delete" className="delete-action" onClick={() => deleteInvoice(invoice.id)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan="8" className="payment-empty">No invoices found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {selectedInvoice && (
          <div className="payment-modal-backdrop" onClick={() => setSelectedInvoice(null)}>
            <div className="payment-modal" onClick={(event) => event.stopPropagation()}>
              <div className="payment-modal-header">
                <div>
                  <span className="payment-eyebrow">INVOICE DETAILS</span>
                  <h2>{selectedInvoice.id}</h2>
                </div>
                <button className="payment-close" onClick={() => setSelectedInvoice(null)}>×</button>
              </div>

              <div className="invoice-info-grid">
                <div><small>Staff Name</small><strong>{selectedInvoice.staffName}</strong></div>
                <div><small>Staff ID</small><strong>{selectedInvoice.staffId}</strong></div>
                <div><small>Role</small><strong>{selectedInvoice.role}</strong></div>
                <div><small>Billing Month</small><strong>{getMonthLabel(selectedInvoice.month)}</strong></div>
                <div><small>Invoice Date</small><strong>{selectedInvoice.invoiceDate}</strong></div>
                <div><small>Due Date</small><strong>{selectedInvoice.dueDate}</strong></div>
              </div>

              <div className="payment-table-wrap">
                <table className="payment-table invoice-table">
                  <thead>
                    <tr><th>Format</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr>
                  </thead>
                  <tbody>
                    {selectedInvoice.items.map((item) => (
                      <tr key={item.format}>
                        <td>{item.format}</td>
                        <td>{item.quantity}</td>
                        <td>{money(item.rate)}</td>
                        <td>{money(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="invoice-total">
                <span>Total Amount</span>
                <strong>{money(selectedInvoice.total)}</strong>
              </div>

              <div className="invoice-status-control">
                <label>Payment Status</label>
                <select
                  value={selectedInvoice.status}
                  onChange={(event) => updateInvoiceStatus(selectedInvoice.id, event.target.value)}
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
                <span className={`payment-status ${getInvoiceStatus(selectedInvoice).toLowerCase()}`}>
                  {getInvoiceStatus(selectedInvoice)}
                </span>
              </div>

              <div className="payment-modal-actions">
                <button className="payment-btn secondary" onClick={() => printInvoice(selectedInvoice)}>
                  Print / Save PDF
                </button>
                <button className="payment-btn primary" onClick={() => setSelectedInvoice(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {editingInvoice && (
          <div className="payment-modal-backdrop" onClick={() => setEditingInvoice(null)}>
            <div className="payment-modal edit-modal" onClick={(event) => event.stopPropagation()}>
              <div className="payment-modal-header">
                <div><span className="payment-eyebrow">EDIT INVOICE</span><h2>{editingInvoice.id}</h2></div>
                <button className="payment-close" onClick={() => setEditingInvoice(null)}>×</button>
              </div>

              <label className="payment-field-label">Staff Name</label>
              <input
                value={editingInvoice.staffName}
                onChange={(event) => setEditingInvoice({ ...editingInvoice, staffName: event.target.value })}
              />

              <label className="payment-field-label">Invoice Date</label>
              <input
                type="date"
                value={editingInvoice.invoiceDate}
                onChange={(event) => setEditingInvoice({
                  ...editingInvoice,
                  invoiceDate: event.target.value,
                  dueDate: getDueDate(event.target.value),
                })}
              />

              <label className="payment-field-label">Payment Status</label>
              <select
                value={editingInvoice.status}
                onChange={(event) => setEditingInvoice({ ...editingInvoice, status: event.target.value })}
              >
                <option value="Pending">Pending</option>
                <option value="Paid">Paid</option>
              </select>

              <div className="payment-modal-actions">
                <button className="payment-btn secondary" onClick={() => setEditingInvoice(null)}>Cancel</button>
                <button className="payment-btn primary" onClick={saveEditedInvoice}>Save Changes</button>
              </div>
            </div>
          </div>
        )}

        {showRates && (
          <div className="payment-modal-backdrop" onClick={() => setShowRates(false)}>
            <div className="payment-modal rates-modal" onClick={(event) => event.stopPropagation()}>
              <div className="payment-modal-header">
                <div><span className="payment-eyebrow">BILLING CONFIGURATION</span><h2>Manage Billing Rates</h2></div>
                <button className="payment-close" onClick={() => setShowRates(false)}>×</button>
              </div>

              <p className="payment-help-text">
                Rates apply to newly generated invoices. Previously generated invoices keep their saved amounts.
              </p>

              <div className="payment-rates-grid">
                {["reporter", "editor"].map((role) => (
                  <div key={role}>
                    <h3>{role === "reporter" ? "Reporter Rates" : "Editor Rates"}</h3>
                    {FORMATS.map((format) => (
                      <label className="payment-rate-row" key={`${role}-${format}`}>
                        <span>{format}</span>
                        <div>
                          <span>₹</span>
                          <input
                            type="number"
                            min="0"
                            value={rates[role][format]}
                            onChange={(event) => updateRate(role, format, event.target.value)}
                          />
                        </div>
                      </label>
                    ))}
                  </div>
                ))}
              </div>

              <div className="payment-modal-actions">
                <button className="payment-btn secondary" onClick={() => setRates(DEFAULT_RATES)}>Reset Default Rates</button>
                <button className="payment-btn primary" onClick={() => setShowRates(false)}>Save Rates</button>
              </div>
            </div>
          </div>
        )}

        <div className="payment-demo-note">
          <strong>Demo Mode:</strong> This page currently uses sample news records and browser localStorage.
          It does not process real payments or fetch live backend records.
        </div>
      </div>
    </HeadLayout>
  );
}

export default Payment;