
import { useEffect, useState } from "react";
import "./MyBilling.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function MyBilling() {
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  const user = JSON.parse(sessionStorage.getItem("emAxisUser") || "{}");
  const token = user?.token || user?.accessToken || user?.data?.token;

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const formatAmount = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    });

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  };

  const formatMonth = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError("");

      if (!token) {
        setError("Login session not found. Please login again.");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/my-billing/invoices`,
        { headers }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch invoices.");
      }

      setInvoices(data.invoices || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const viewInvoice = async (invoiceId) => {
    try {
      setDetailLoading(true);
      setSelectedInvoice(null);
      setReceipt(null);

      const response = await fetch(
        `${API_URL}/api/my-billing/invoices/${invoiceId}`,
        { headers }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch invoice details.");
      }

      setSelectedInvoice(data);
    } catch (err) {
      alert(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const viewReceipt = async (paymentId) => {
    try {
      const response = await fetch(
        `${API_URL}/api/my-billing/payments/${paymentId}/receipt`,
        { headers }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch receipt.");
      }

      setReceipt(data.receipt);
    } catch (err) {
      alert(err.message);
    }
  };

  const closeDetails = () => {
    setSelectedInvoice(null);
    setReceipt(null);
  };

  const totalAmount = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.total_amount || 0),
    0
  );

  const totalPaid = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.paid_amount || 0),
    0
  );

  const remaining = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.remaining_amount || 0),
    0
  );

  if (loading) {
    return <div className="mybilling-loading">Loading billing details...</div>;
  }

  return (
    <div className="mybilling-page">
      
          {/* PAGE HEADER */}
          <div className="mybilling-header">
            <div className="mybilling-title-group">

              <div className="mybilling-title-row">
                <div className="mybilling-heading-icon">
                  💳
                </div>

                <h1>My Billing</h1>
              </div>

              <p>View your invoices and payment history.</p>

            </div>

            <button className="billing-refresh" onClick={fetchInvoices}>
              ↻ Refresh
            </button>
          </div>


      {error && <div className="billing-error">{error}</div>}

      <div className="billing-summary">
        <div className="billing-card">
          <span>Total Invoices</span>
          <h3>{invoices.length}</h3>
        </div>

        <div className="billing-card">
          <span>Total Amount</span>
          <h3>{formatAmount(totalAmount)}</h3>
        </div>

        <div className="billing-card">
          <span>Paid Amount</span>
          <h3>{formatAmount(totalPaid)}</h3>
        </div>

        <div className="billing-card">
          <span>Remaining Amount</span>
          <h3>{formatAmount(remaining)}</h3>
        </div>
      </div>

      <div className="billing-section">
        <h3>My Invoices</h3>

        {invoices.length === 0 ? (
          <div className="billing-empty">
            No invoices available yet.
          </div>
        ) : (
          <div className="billing-table-wrapper">
            <table className="billing-table">
              <thead>
                <tr>
                  <th>Invoice Number</th>
                  <th>Billing Month</th>
                  <th>Invoice Date</th>
                  <th>Due Date</th>
                  <th>Total Amount</th>
                  <th>Paid</th>
                  <th>Remaining</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.invoice_id}>
                    <td>{invoice.invoice_number}</td>
                    <td>{formatMonth(invoice.billing_month)}</td>
                    <td>{formatDate(invoice.invoice_date)}</td>
                    <td>{formatDate(invoice.due_date)}</td>
                    <td>{formatAmount(invoice.total_amount)}</td>
                    <td>{formatAmount(invoice.paid_amount)}</td>
                    <td>{formatAmount(invoice.remaining_amount)}</td>
                    <td>
                      <span
                        className={`billing-status ${String(
                          invoice.invoice_status || "pending"
                        ).toLowerCase()}`}
                      >
                        {invoice.invoice_status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="billing-view-btn"
                        onClick={() => viewInvoice(invoice.invoice_id)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailLoading && (
        <div className="billing-loading">Loading invoice details...</div>
      )}

      {selectedInvoice && (
        <div className="billing-section billing-details">
          <div className="billing-details-header">
            <h3>Invoice Details</h3>
            <button className="billing-close" onClick={closeDetails}>
              ✕ Close
            </button>
          </div>

          <div className="billing-invoice-info">
            <p>
              <strong>Invoice Number:</strong>{" "}
              {selectedInvoice.invoice.invoice_number}
            </p>
            <p>
              <strong>Billing Month:</strong>{" "}
              {formatMonth(selectedInvoice.invoice.billing_month)}
            </p>
            <p>
              <strong>Invoice Date:</strong>{" "}
              {formatDate(selectedInvoice.invoice.invoice_date)}
            </p>
            <p>
              <strong>Due Date:</strong>{" "}
              {formatDate(selectedInvoice.invoice.due_date)}
            </p>
            <p>
              <strong>Total Amount:</strong>{" "}
              {formatAmount(selectedInvoice.invoice.total_amount)}
            </p>
            <p>
              <strong>Paid Amount:</strong>{" "}
              {formatAmount(selectedInvoice.invoice.paid_amount)}
            </p>
            <p>
              <strong>Remaining Amount:</strong>{" "}
              {formatAmount(selectedInvoice.invoice.remaining_amount)}
            </p>
            <p>
              <strong>Status:</strong>{" "}
              {selectedInvoice.invoice.invoice_status}
            </p>
          </div>

          <h4>Invoice Items</h4>

          <div className="billing-table-wrapper">
            <table className="billing-table">
              <thead>
                <tr>
                  <th>Format / Component</th>
                  <th>Rate</th>
                  <th>Quantity</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {selectedInvoice.items.map((item) => (
                  <tr key={item.item_id}>
                    <td>{item.news_format || item.billing_component}</td>
                    <td>{formatAmount(item.rate_amount)}</td>
                    <td>{item.quantity}</td>
                    <td>{formatAmount(item.item_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4>Payment History</h4>

          {selectedInvoice.payments.length === 0 ? (
            <div className="billing-empty">
              No payments recorded yet.
            </div>
          ) : (
            <div className="billing-table-wrapper">
              <table className="billing-table">
                <thead>
                  <tr>
                    <th>Payment Date</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Transaction Reference</th>
                    <th>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoice.payments.map((payment) => (
                    <tr key={payment.payment_id}>
                      <td>{formatDate(payment.payment_date)}</td>
                      <td>{formatAmount(payment.paid_amount)}</td>
                      <td>{payment.payment_method || "-"}</td>
                      <td>{payment.transaction_reference || "-"}</td>
                      <td>
                        <button
                          className="billing-view-btn"
                          onClick={() => viewReceipt(payment.payment_id)}
                        >
                          View Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {receipt && (
        <div className="billing-receipt-overlay">
          <div className="billing-receipt">
            <div className="billing-details-header">
              <h3>Payment Receipt</h3>
              <button
                className="billing-close"
                onClick={() => setReceipt(null)}
              >
                ✕
              </button>
            </div>

            <p><strong>Invoice:</strong> {receipt.invoice_number}</p>
            <p><strong>Employee:</strong> {receipt.employee_name}</p>
            <p><strong>Payment ID:</strong> {receipt.payment_id}</p>
            <p><strong>Payment Date:</strong> {formatDate(receipt.payment_date)}</p>
            <p><strong>Amount Paid:</strong> {formatAmount(receipt.paid_amount)}</p>
            <p><strong>Payment Method:</strong> {receipt.payment_method || "-"}</p>
            <p>
              <strong>Transaction Reference:</strong>{" "}
              {receipt.transaction_reference || "-"}
            </p>

            <button
              className="billing-refresh"
              onClick={() => setReceipt(null)}
            >
              Close Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyBilling;
