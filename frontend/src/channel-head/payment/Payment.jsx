
import { useMemo, useState } from "react";
import HeadLayout from "../../layout/HeadLayout/HeadLayout";
import "./payment.css";

const TRANSACTIONS = [
  {
    id: "TXN202604261001",
    reporter: "Priya Sharma",
    reporterId: "REP-001",
    billId: "BILL-2026-017",
    date: "2026-04-26",
    time: "11:45 AM",
    method: "UPI",
    amount: 9000,
    status: "Successful",
  },
  {
    id: "TXN202604251002",
    reporter: "Aman Verma",
    reporterId: "REP-002",
    billId: "BILL-2026-016",
    date: "2026-04-25",
    time: "04:20 PM",
    method: "Net Banking",
    amount: 12000,
    status: "Pending",
  },
  {
    id: "TXN202604241003",
    reporter: "Sneha Iyer",
    reporterId: "REP-003",
    billId: "BILL-2026-015",
    date: "2026-04-24",
    time: "01:15 PM",
    method: "UPI",
    amount: 10000,
    status: "Successful",
  },
  {
    id: "TXN202604231004",
    reporter: "Vikram Rao",
    reporterId: "REP-004",
    billId: "BILL-2026-014",
    date: "2026-04-23",
    time: "03:30 PM",
    method: "Credit Card",
    amount: 8500,
    status: "Failed",
  },
  {
    id: "TXN202604221005",
    reporter: "Kavya Nair",
    reporterId: "REP-005",
    billId: "BILL-2026-013",
    date: "2026-04-22",
    time: "02:25 PM",
    method: "UPI",
    amount: 11000,
    status: "Successful",
  },
  {
    id: "TXN202604211006",
    reporter: "Rohan Desai",
    reporterId: "REP-006",
    billId: "BILL-2026-012",
    date: "2026-04-21",
    time: "12:40 PM",
    method: "Net Banking",
    amount: 7500,
    status: "Pending",
  },
];

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function StatusBadge({ status }) {
  const icons = {
    Successful: "✓",
    Pending: "◷",
    Failed: "✕",
  };

  return (
    <span className={`ph-status ${status.toLowerCase()}`}>
      <span>{icons[status]}</span>
      {status}
    </span>
  );
}

function Payment() {
  const [transactions] = useState(TRANSACTIONS);
  const [selected, setSelected] = useState(TRANSACTIONS[0]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All Methods");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(6);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((item) => {
      const query = search.toLowerCase().trim();

      const matchesSearch =
        !query ||
        item.reporter.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query) ||
        item.reporterId.toLowerCase().includes(query) ||
        item.billId.toLowerCase().includes(query);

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

  const downloadReceipt = (transaction) => {
    if (!transaction) return;

    const receipt = `
EM-AXIS
ELECTRONIC MEDIA AXIS
PAYMENT RECEIPT
--------------------------------
Transaction ID : ${transaction.id}
Reporter Name  : ${transaction.reporter}
Reporter ID    : ${transaction.reporterId}
Bill ID        : ${transaction.billId}
Payment Date   : ${formatDate(transaction.date)}
Payment Time   : ${transaction.time}
Payment Method : ${transaction.method}
Amount         : ${money(transaction.amount)}
Payment Status : ${transaction.status}
--------------------------------
This is a demo payment receipt.
No real payment has been processed.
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

  return (
   
      <div className="payment-history-page">

        {/* PAGE HEADING */}
        <div className="ph-heading">
          <div className="ph-heading-left">
            <div className="ph-title-icon">₹</div>

            <div>
              <div className="ph-eyebrow">
                FINANCE MANAGEMENT
              </div>

              <h1>Payment History</h1>

              <p>
                Track, monitor and manage all reporter payment transactions.
              </p>
            </div>
          </div>

          <div className="ph-heading-right">
            <span className="ph-live-indicator">
              <span></span>
              Transaction Overview
            </span>
          </div>
        </div>

        {/* SUMMARY CARDS */}
        <section className="ph-summary-grid">

          <div className="ph-summary-card blue">
            <div className="ph-summary-icon">▣</div>

            <div className="ph-summary-info">
              <small>TOTAL PAYMENTS</small>
              <h2>{money(totalPayments)}</h2>
              <p>All recorded transactions</p>
            </div>

            <div className="ph-summary-arrow">↗</div>
          </div>

          <div className="ph-summary-card green">
            <div className="ph-summary-icon">✓</div>

            <div className="ph-summary-info">
              <small>SUCCESSFUL PAYMENTS</small>
              <h2>{money(successfulTotal)}</h2>
              <p>Completed transactions</p>
            </div>

            <div className="ph-summary-arrow">↗</div>
          </div>

          <div className="ph-summary-card orange">
            <div className="ph-summary-icon">◷</div>

            <div className="ph-summary-info">
              <small>PENDING PAYMENTS</small>
              <h2>{money(pendingTotal)}</h2>
              <p>Awaiting confirmation</p>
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
                placeholder="Search reporter, transaction ID or bill ID..."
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
                {["All", "Successful", "Pending", "Failed"].map(
                  (status) => (
                    <button
                      type="button"
                      key={status}
                      className={statusFilter === status ? "active" : ""}
                      onClick={() => changeStatus(status)}
                    >
                      {status}
                    </button>
                  )
                )}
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
                <option>All Methods</option>
                <option>UPI</option>
                <option>Net Banking</option>
                <option>Credit Card</option>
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
                <p>Complete history of reporter payments</p>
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
                  <th>REPORTER NAME</th>
                  <th>REPORTER ID</th>
                  <th>BILL ID</th>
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
                      <span className="ph-method-label">
                        {item.method}
                      </span>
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

                {paginatedTransactions.length === 0 && (
                  <tr>
                    <td colSpan="9" className="ph-empty">
                      <span>⌕</span>
                      <strong>No transactions found</strong>
                      <p>Try changing your search or filters.</p>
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

                <div className="ph-detail-illustration">
                  ₹
                </div>

                <div className="ph-detail-column">
                  <div>
                    <span>Transaction ID</span>
                    <strong>{selected.id}</strong>
                  </div>

                  <div>
                    <span>Reporter Name</span>
                    <strong>{selected.reporter}</strong>
                  </div>

                  <div>
                    <span>Reporter ID</span>
                    <strong>{selected.reporterId}</strong>
                  </div>

                  <div>
                    <span>Bill ID</span>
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
              {transactions.slice(0, 3).map((item) => (
                <button
                  type="button"
                  className="ph-recent-item"
                  key={item.id}
                  onClick={() => selectTransaction(item)}
                >
                  <div className="ph-recent-avatar">
                    {item.reporter.charAt(0)}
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
              ))}
            </div>

          </div>

        </section>

        {/* DEMO NOTE */}
        <div className="ph-demo-note">
          <span>ⓘ</span>
          This page currently displays sample transaction records for demonstration.
          No real payment has been processed.
        </div>

      </div>
   
  );
}

export default Payment;
