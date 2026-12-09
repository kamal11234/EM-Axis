
import { useCallback, useEffect, useMemo, useState } from "react";
import "./payment.css";

const API = `${
  import.meta.env.VITE_API_URL || "http://localhost:5000"
}/api/channel-head/billing`;

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) return "—";

  const value = String(date).slice(0, 10);
  const [year, month, day] = value.split("-");

  if (!year || !month || !day) return value;

  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  ).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (date) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getAuthToken = () => {
  try {
    const user = JSON.parse(
      sessionStorage.getItem("emAxisUser") || "{}"
    );

    return user.token || user.accessToken || user.data?.token || "";
  } catch {
    return "";
  }
};

const getPaymentStatus = (payment) => {
  const status = String(
    payment.payment_status || payment.status || "Successful"
  ).toLowerCase();

  if (status === "pending") return "Pending";
  if (status === "failed") return "Failed";

  return "Successful";
};

const normalizePayment = (payment, invoice) => {
  const paymentDate =
    payment.payment_date ||
    payment.created_at ||
    payment.paid_at ||
    "";

  return {
    id: payment.payment_id ?? payment.id,
    reporter: invoice.staffName,
    reporterId: invoice.staffId,
    billId: invoice.invoice_number || invoice.id,
    invoiceId: invoice.id,
    date: String(paymentDate).slice(0, 10),
    time: formatTime(paymentDate),
    method: payment.payment_method || "—",
    amount: Number(payment.paid_amount || 0),
    status: getPaymentStatus(payment),
    reference: payment.transaction_reference || "—",
  };
};

function StatusBadge({ status }) {
  const icons = {
    Successful: "✓",
    Pending: "◷",
    Failed: "✕",
  };

  return (
    <span className={`ph-status ${String(status).toLowerCase()}`}>
      <span>{icons[status] || "•"}</span>
      {status}
    </span>
  );
}

function Payment() {
  const [transactions, setTransactions] = useState([]);
  const [selected, setSelected] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All Methods");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(6);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Authenticated backend request
  const request = useCallback(async (url) => {
    const token = getAuthToken();

    if (!token) {
      throw new Error("Login session expired. Please login again.");
    }

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || data.error || "Unable to fetch payment records."
      );
    }

    return data;
  }, []);

  // Fetch all invoices and their employee payment histories
  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      // No month filter: request invoice history from backend.
      const invoiceResponse = await request(`${API}/invoices`);

      const invoiceList = (
        invoiceResponse.invoices || []
      ).map((invoice) => ({
        ...invoice,
        id: invoice.invoice_id ?? invoice.id,
        staffId: invoice.employee_id,
        staffName:
          invoice.full_name ||
          invoice.employee_name ||
          invoice.staff_name ||
          "—",
        role:
          String(invoice.employee_role || "").toLowerCase() === "reporter"
            ? "reporter"
            : "editor",
        invoice_number: invoice.invoice_number,
      }));

      // One history request per employee and role.
      const employees = new Map();

      invoiceList.forEach((invoice) => {
        if (!invoice.staffId || !invoice.id) return;

        const key = `${invoice.role}-${invoice.staffId}`;

        if (!employees.has(key)) {
          employees.set(key, {
            staffId: invoice.staffId,
            role: invoice.role,
          });
        }
      });

      const paymentResults = await Promise.allSettled(
        Array.from(employees.values()).map(async (employee) => {
          const rolePath =
            employee.role === "reporter" ? "reporters" : "editors";

          const response = await request(
            `${API}/${rolePath}/${employee.staffId}/payments`
          );

          return {
            employee,
            payments: response.payments || [],
          };
        })
      );

      const paymentRecords = [];

      paymentResults.forEach((result) => {
        if (result.status !== "fulfilled") return;

        const { employee, payments } = result.value;

        payments.forEach((payment) => {
          const invoice = invoiceList.find(
            (item) =>
              Number(item.id) === Number(payment.invoice_id) &&
              Number(item.staffId) === Number(employee.staffId) &&
              item.role === employee.role
          );

          if (!invoice) return;

          paymentRecords.push(normalizePayment(payment, invoice));
        });
      });

      // Latest payment first.
      paymentRecords.sort((a, b) => {
        const dateCompare = String(b.date).localeCompare(String(a.date));

        if (dateCompare !== 0) return dateCompare;

        return Number(b.id || 0) - Number(a.id || 0);
      });

      setTransactions(paymentRecords);

      setSelected((previous) => {
        if (!paymentRecords.length) return null;

        if (previous) {
          return (
            paymentRecords.find(
              (item) => Number(item.id) === Number(previous.id)
            ) || paymentRecords[0]
          );
        }

        return paymentRecords[0];
      });

      if (paymentResults.some((result) => result.status === "rejected")) {
        setError(
          "Some employee payment histories could not be loaded. Please refresh to try again."
        );
      }
    } catch (err) {
      setError(err.message);
      setTransactions([]);
      setSelected(null);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  // Filter actual database payment records
  const filteredTransactions = useMemo(() => {
    return transactions.filter((item) => {
      const query = search.toLowerCase().trim();

      const matchesSearch =
        !query ||
        String(item.reporter).toLowerCase().includes(query) ||
        String(item.id).toLowerCase().includes(query) ||
        String(item.reporterId).toLowerCase().includes(query) ||
        String(item.billId).toLowerCase().includes(query) ||
        String(item.reference).toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;

      const matchesMethod =
        methodFilter === "All Methods" || item.method === methodFilter;

      const matchesFrom = !fromDate || item.date >= fromDate;
      const matchesTo = !toDate || item.date <= toDate;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesMethod &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [
    transactions,
    search,
    statusFilter,
    methodFilter,
    fromDate,
    toDate,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / rowsPerPage)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedTransactions = filteredTransactions.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  // Summary values calculated from actual payment records
  const totalPayments = transactions.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  const successfulTotal = transactions
    .filter((item) => item.status === "Successful")
    .reduce((sum, item) => sum + item.amount, 0);

  const pendingTotal = transactions
    .filter((item) => item.status === "Pending")
    .reduce((sum, item) => sum + item.amount, 0);

  const failedTotal = transactions
    .filter((item) => item.status === "Failed")
    .reduce((sum, item) => sum + item.amount, 0);

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setMethodFilter("All Methods");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const changeStatus = (status) => {
    setStatusFilter(status);
    setPage(1);
  };

  // Download receipt for an actual recorded payment
  const downloadReceipt = (transaction) => {
    if (!transaction) return;

    const receipt = `
EM-AXIS
ELECTRONIC MEDIA AXIS
PAYMENT RECEIPT
--------------------------------
Transaction ID : ${transaction.id}
Employee Name  : ${transaction.reporter}
Employee ID    : ${transaction.reporterId}
Invoice Number : ${transaction.billId}
Payment Date   : ${formatDate(transaction.date)}
Payment Time   : ${transaction.time}
Payment Method : ${transaction.method}
Transaction Ref: ${transaction.reference}
Amount         : ${money(transaction.amount)}
Payment Status : ${transaction.status}
--------------------------------
This receipt is generated from the recorded EM-AXIS payment history.
`;

    const blob = new Blob([receipt], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `EM-AXIS-Receipt-${transaction.id}.txt`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const selectTransaction = (transaction) => {
    setSelected(transaction);
  };

  const recentTransactions = transactions.slice(0, 3);

  return (
    <div className="payment-history-page">

      {/* PAGE HEADING */}
      <div className="ph-heading">
        <div className="ph-heading-left">
          <div className="ph-title-icon">₹</div>

          <div>
            <h1>Payment History</h1>
            <p>
              Track, monitor and manage all reporter and editor payment transactions.
            </p>
          </div>
        </div>

        <div className="ph-heading-right">
          <button
            type="button"
            className="ph-reset-button"
            onClick={fetchPayments}
            disabled={loading}
          >
            {loading ? "Loading..." : "↻ Refresh"}
          </button>

          <span className="ph-live-indicator">
            <span></span>
            Transaction Overview
          </span>
        </div>
      </div>

      {error && (
        <div className="payment-notice payment-error">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      {loading && (
        <p className="payment-loading">Loading payment records...</p>
      )}

      {/* SUMMARY CARDS */}
      <section className="ph-summary-grid">
        <div className="ph-summary-card blue">
          <div className="ph-summary-icon">▣</div>
          <div className="ph-summary-info">
            <small>TOTAL PAYMENTS</small>
            <h2>{money(totalPayments)}</h2>
            <p>{transactions.length} recorded transactions</p>
          </div>
          <div className="ph-summary-arrow">↗</div>
        </div>

        <div className="ph-summary-card green">
          <div className="ph-summary-icon">✓</div>
          <div className="ph-summary-info">
            <small>SUCCESSFUL PAYMENTS</small>
            <h2>{money(successfulTotal)}</h2>
            <p>
              {transactions.filter((item) => item.status === "Successful").length}
              {" "}completed transactions
            </p>
          </div>
          <div className="ph-summary-arrow">↗</div>
        </div>

        <div className="ph-summary-card orange">
          <div className="ph-summary-icon">◷</div>
          <div className="ph-summary-info">
            <small>PENDING PAYMENTS</small>
            <h2>{money(pendingTotal)}</h2>
            <p>
              {transactions.filter((item) => item.status === "Pending").length}
              {" "}pending transactions
            </p>
          </div>
          <div className="ph-summary-arrow">↗</div>
        </div>
      </section>

      {/* FILTER SECTION */}
      <section className="ph-filter-card">
        <div className="ph-filter-title">
          <div>
            <h2>Find Transactions</h2>
            <p>Search and filter your payment records</p>
          </div>
          <span className="ph-filter-icon">☷</span>
        </div>

        <div className="ph-filter-top">
          <div className="ph-search-box">
            <span>⌕</span>

            <input
              type="text"
              placeholder="Search employee, transaction ID or invoice ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />

            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="ph-status-filter">
            <strong>Payment Status</strong>

            <div className="ph-status-tabs">
              {["All", "Successful", "Pending", "Failed"].map((status) => (
                <button
                  type="button"
                  key={status}
                  className={statusFilter === status ? "active" : ""}
                  onClick={() => changeStatus(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <label className="ph-method-filter">
            <strong>Payment Method</strong>

            <select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All Methods">All Methods</option>
              {[...new Set(transactions.map((item) => item.method))]
                .filter((method) => method && method !== "—")
                .map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className="ph-filter-bottom">
          <div className="ph-date-filters">
            <strong>▦ Date Range</strong>

            <label>
              <span>From</span>
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
              />
            </label>

            <label>
              <span>To</span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>

          <button
            type="button"
            className="ph-reset-button"
            onClick={resetFilters}
          >
            ↻ Reset Filters
          </button>
        </div>
      </section>

      {/* TRANSACTION TABLE */}
      <section className="ph-table-card">
        <div className="ph-table-heading">
          <div className="ph-table-title">
            <div className="ph-table-title-icon">▤</div>

            <div>
              <h2>Transaction Records</h2>
              <p>Complete history of recorded payments</p>
            </div>
          </div>

          <span className="ph-record-count">
            {filteredTransactions.length} Transactions
          </span>
        </div>

        <div className="ph-table-scroll">
          <table className="ph-table">
            <thead>
              <tr>
                <th>TRANSACTION ID</th>
                <th>EMPLOYEE NAME</th>
                <th>EMPLOYEE ID</th>
                <th>INVOICE ID</th>
                <th>PAYMENT DATE</th>
                <th>PAYMENT METHOD</th>
                <th>AMOUNT (₹)</th>
                <th>PAYMENT STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {paginatedTransactions.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selected?.id === item.id ? "selected-row" : ""
                  }
                  onClick={() => selectTransaction(item)}
                >
                  <td>
                    <strong className="ph-transaction-id">
                      {item.id}
                    </strong>
                  </td>

                  <td>
                    <strong>{item.reporter}</strong>
                  </td>

                  <td>{item.reporterId}</td>

                  <td>{item.billId}</td>

                  <td>
                    <div className="ph-date-cell">
                      <strong>{formatDate(item.date)}</strong>
                      <small>{item.time}</small>
                    </div>
                  </td>

                  <td>
                    <span className="ph-method-label">{item.method}</span>
                  </td>

                  <td>
                    <strong className="ph-amount">
                      {money(item.amount)}
                    </strong>
                  </td>

                  <td>
                    <StatusBadge status={item.status} />
                  </td>

                  <td>
                    <button
                      type="button"
                      className="ph-action-button"
                      title="View payment details"
                      aria-label="View payment details"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectTransaction(item);
                      }}
                    >
                      ⋮
                    </button>
                  </td>
                </tr>
              ))}

              {!paginatedTransactions.length && (
                <tr>
                  <td colSpan="9" className="ph-empty">
                    <span>⌕</span>
                    <strong>
                      {loading
                        ? "Loading transactions..."
                        : "No transactions found"}
                    </strong>
                    <p>
                      {transactions.length
                        ? "Try changing your search or filters."
                        : "No payment records are available in the database."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className="ph-pagination">
          <div className="ph-pagination-left">
            <span>Rows per page:</span>

            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value="6">6</option>
              <option value="10">10</option>
              <option value="20">20</option>
            </select>

            <span className="ph-showing-text">
              Showing{" "}
              {filteredTransactions.length === 0
                ? 0
                : (currentPage - 1) * rowsPerPage + 1}
              –
              {Math.min(
                currentPage * rowsPerPage,
                filteredTransactions.length
              )}{" "}
              of {filteredTransactions.length} transactions
            </span>
          </div>

          <div className="ph-pagination-buttons">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ‹ Previous
            </button>

            <span>{currentPage}</span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() =>
                setPage((p) => Math.min(totalPages, p + 1))
              }
            >
              Next ›
            </button>
          </div>
        </div>
      </section>

      {/* BOTTOM DETAILS */}
      <section className="ph-bottom-grid">
        {/* PAYMENT DETAILS */}
        <div className="ph-details-card">
          <div className="ph-bottom-heading">
            <div className="ph-heading-icon">▤</div>

            <div>
              <h2>Payment Details</h2>
              <p>Selected transaction information</p>
            </div>

            {selected && (
              <span className="ph-detail-tag">Selected</span>
            )}
          </div>

          {selected ? (
            <div className="ph-detail-content">
              <div className="ph-detail-illustration">₹</div>

              <div className="ph-detail-column">
                <div>
                  <span>Transaction ID</span>
                  <strong>{selected.id}</strong>
                </div>

                <div>
                  <span>Employee Name</span>
                  <strong>{selected.reporter}</strong>
                </div>

                <div>
                  <span>Employee ID</span>
                  <strong>{selected.reporterId}</strong>
                </div>

                <div>
                  <span>Invoice ID</span>
                  <strong>{selected.billId}</strong>
                </div>
              </div>

              <div className="ph-detail-column">
                <div>
                  <span>Payment Amount</span>
                  <strong>{money(selected.amount)}</strong>
                </div>

                <div>
                  <span>Payment Method</span>
                  <strong>{selected.method}</strong>
                </div>

                <div>
                  <span>Payment Date</span>
                  <strong>
                    {formatDate(selected.date)}, {selected.time}
                  </strong>
                </div>

                <div>
                  <span>Transaction Reference</span>
                  <strong>{selected.reference}</strong>
                </div>

                <div>
                  <span>Payment Status</span>
                  <StatusBadge status={selected.status} />
                </div>
              </div>

              <div className="ph-receipt-action">
                <button
                  type="button"
                  onClick={() => downloadReceipt(selected)}
                >
                  ↓ Download Receipt
                </button>
              </div>
            </div>
          ) : (
            <div className="ph-no-selection">
              Select a transaction to view its details.
            </div>
          )}
        </div>

        {/* RECENT PAYMENTS */}
        <div className="ph-recent-card">
          <div className="ph-bottom-heading">
            <div className="ph-heading-icon">◷</div>

            <div>
              <h2>Recent Payments</h2>
              <p>Latest transaction activity</p>
            </div>
          </div>

          <div className="ph-recent-list">
            {recentTransactions.length ? (
              recentTransactions.map((item) => (
                <button
                  type="button"
                  className="ph-recent-item"
                  key={item.id}
                  onClick={() => selectTransaction(item)}
                >
                  <div className="ph-recent-avatar">
                    {String(item.reporter).charAt(0)}
                  </div>

                  <div className="ph-recent-info">
                    <strong>{item.reporter}</strong>
                    <span>{money(item.amount)}</span>
                  </div>

                  <div className="ph-recent-date">
                    <strong>{formatDate(item.date)}</strong>
                    <small>{item.time}</small>
                  </div>
                </button>
              ))
            ) : (
              <p className="ph-empty">
                No recent payments available.
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="ph-demo-note">
        <span>ⓘ</span>
        Payment history displays recorded transactions retrieved from the EM-AXIS database.
      </div>
    </div>
  );
}

export default Payment;
