import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiArrowLeft, FiEdit, FiTrash2 } from 'react-icons/fi'

const filterFields = [
  { key: 'account_type', label: 'Account Type' },
  { key: 'account_name', label: 'Account Name' },
  { key: 'equity_type', label: 'Equity Type' },
  { key: 'broker_name', label: 'Broker Name' },
]

const emptyFilters = () => ({
  fromDate: '',
  toDate: '',
  account_type: [],
  account_name: [],
  equity_type: [],
  broker_name: [],
})

const formatDate = (value) => {
  if (!value) return '-'
  const [year, month, day] = String(value).slice(0, 10).split('-')
  return year && month && day ? `${day}-${month}-${year}` : '-'
}

const formatNumber = (value) =>
  value === null || value === undefined || value === ''
    ? '-'
    : Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value)

const formatCompactCurrency = (value) => {
  const amount = Number(value) || 0
  const absoluteAmount = Math.abs(amount)

  if (absoluteAmount >= 100000) {
    return `₹${(amount / 100000).toFixed(1).replace(/\.0$/, '')}L`
  }
  if (absoluteAmount >= 1000) {
    return `₹${(amount / 1000).toFixed(1).replace(/\.0$/, '')}K`
  }
  return formatCurrency(amount)
}

function MultiSelectFilter({ label, options, selected, onChange }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div style={{ position: 'relative', minWidth: 0 }}>
      <label className="label">{label}</label>
      <button
        type="button"
        className="select"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        style={{
          width: '100%',
          minHeight: 42,
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          cursor: 'pointer',
        }}
      >
        <span>{selected.length ? `${selected.length} selected` : 'All'}</span>
        <span aria-hidden="true">{isOpen ? '▲' : '▼'}</span>
      </button>
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 20,
            maxHeight: 240,
            overflowY: 'auto',
            marginTop: 4,
            padding: '4px 0',
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: 8,
          }}
        >
          {options.length ? options.map((option) => (
            <label
              key={option}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                color: '#e5e7eb',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={selected.includes(option)}
                onChange={() => onChange(option)}
              />
              <span>{option}</span>
            </label>
          )) : (
            <div style={{ padding: '8px 12px', color: '#94a3b8' }}>No options available</div>
          )}
        </div>
      )}
    </div>
  )
}

export default function StockInsightPage({ backendBase = '' }) {
  const navigate = useNavigate()
  const [filters, setFilters] = useState(emptyFilters)
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters)
  const [options, setOptions] = useState({})
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showTransactions, setShowTransactions] = useState(false)
  const [showInvestmentChart, setShowInvestmentChart] = useState(false)
  const [transactionView, setTransactionView] = useState('active')
  const [editingTransaction, setEditingTransaction] = useState(null)
  const [editDraft, setEditDraft] = useState(null)
  const [mutatingTransactionId, setMutatingTransactionId] = useState(null)

  const fetchInsight = useCallback(async (nextFilters, view = 'active') => {
    const params = new URLSearchParams()
    params.set('date_field', view === 'closed' ? 'sell_date' : 'buy_date')
    if (nextFilters.fromDate) params.set('from_date', nextFilters.fromDate)
    if (nextFilters.toDate) params.set('to_date', nextFilters.toDate)
    filterFields.forEach(({ key }) => {
      nextFilters[key].forEach((value) => params.append(key, value))
    })

    const query = params.toString()
    const response = await fetch(`${backendBase}/api/order/stock-insight${query ? `?${query}` : ''}`)
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Failed to load stock insight')
    return data
  }, [backendBase])

  useEffect(() => {
    let isCurrent = true

    fetchInsight(emptyFilters(), 'active')
      .then((data) => {
        if (!isCurrent) return
        setOptions(data.options || {})
        setTransactions(Array.isArray(data.transactions) ? data.transactions : [])
      })
      .catch((fetchError) => {
        if (!isCurrent) return
        setError(fetchError.message || 'Failed to load stock insight')
      })
      .finally(() => {
        if (isCurrent) setLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [fetchInsight])

  const loadInsight = async (nextFilters, view = transactionView) => {
    setLoading(true)
    setError('')
    setNotice('')

    try {
      const data = await fetchInsight(nextFilters, view)
      setOptions(data.options || {})
      setTransactions(Array.isArray(data.transactions) ? data.transactions : [])
    } catch (fetchError) {
      setError(fetchError.message || 'Failed to load stock insight')
      setTransactions([])
    } finally {
      setLoading(false)
    }
  }

  const toggleFilterValue = (field, value) => {
    setFilters((current) => ({
      ...current,
      [field]: current[field].includes(value)
        ? current[field].filter((selected) => selected !== value)
        : [...current[field], value],
    }))
  }

  const handleApplyFilters = (event) => {
    event.preventDefault()
    setAppliedFilters(filters)
    loadInsight(filters, transactionView)
  }

  const handleResetFilters = () => {
    const resetFilters = emptyFilters()
    setFilters(resetFilters)
    setAppliedFilters(resetFilters)
    loadInsight(resetFilters, transactionView)
  }

  const handleToggleTransactionView = () => {
    const nextView = transactionView === 'active' ? 'closed' : 'active'
    setTransactionView(nextView)
    loadInsight(appliedFilters, nextView)
  }

  const handleOpenEdit = (transaction) => {
    setEditingTransaction(transaction)
    setEditDraft({
      stock_name: transaction.stock_name || '',
      buy_date: String(transaction.buy_date || '').slice(0, 10),
      sell_date: String(transaction.sell_date || '').slice(0, 10),
      quantity: transaction.quantity ?? '',
      buy_price: transaction.buy_price ?? '',
      sell_price: transaction.sell_price ?? '',
      account_type: transaction.account_type || '',
      account_name: transaction.account_name || '',
      equity_type: transaction.equity_type || '',
      broker_name: transaction.broker_name || '',
    })
  }

  const handleSaveTransaction = async (event) => {
    event.preventDefault()
    if (!editingTransaction || !editDraft) return

    setMutatingTransactionId(editingTransaction.id)
    setError('')
    setNotice('')

    try {
      const response = await fetch(
        `${backendBase}/api/order/stock-insight/transactions/${encodeURIComponent(editingTransaction.id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...editDraft,
            sell_date: editDraft.sell_date || null,
            quantity: Number(editDraft.quantity),
            buy_price: Number(editDraft.buy_price),
            sell_price: editDraft.sell_price === '' ? null : Number(editDraft.sell_price),
          }),
        }
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to update transaction')

      setEditingTransaction(null)
      setEditDraft(null)
      await loadInsight(appliedFilters)
      setNotice('Transaction updated successfully.')
    } catch (saveError) {
      setError(saveError.message || 'Failed to update transaction')
    } finally {
      setMutatingTransactionId(null)
    }
  }

  const handleDeleteTransaction = async (transaction) => {
    if (!window.confirm(`Delete the ${transaction.stock_name || 'selected'} transaction? This cannot be undone.`)) {
      return
    }

    setMutatingTransactionId(transaction.id)
    setError('')
    setNotice('')

    try {
      const response = await fetch(
        `${backendBase}/api/order/stock-insight/transactions/${encodeURIComponent(transaction.id)}`,
        { method: 'DELETE' }
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to delete transaction')

      await loadInsight(appliedFilters)
      setNotice('Transaction deleted successfully.')
    } catch (deleteError) {
      setError(deleteError.message || 'Failed to delete transaction')
    } finally {
      setMutatingTransactionId(null)
    }
  }

  const visibleTransactions = transactions.filter((transaction) =>
    transactionView === 'active' ? !transaction.sell_date : Boolean(transaction.sell_date)
  )
  const investedValue = visibleTransactions.reduce(
    (total, transaction) => total + (Number(transaction.quantity) || 0) * (Number(transaction.buy_price) || 0),
    0
  )
  const transactionValue = visibleTransactions.reduce(
    (total, transaction) => total + (Number(transaction.quantity) || 0) * (
      transactionView === 'active'
        ? (Number(transaction.cmp) || 0)
        : (Number(transaction.sell_price) || 0)
    ),
    0
  )
  const profitLoss = transactionValue - investedValue
  const profitLossPercent = investedValue > 0 ? (profitLoss / investedValue) * 100 : 0
  const monthlyInvestmentMap = new Map()
  visibleTransactions.forEach((transaction) => {
    const buyMonth = String(transaction.buy_date || '').slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(buyMonth)) return

    const investment = (Number(transaction.quantity) || 0) * (Number(transaction.buy_price) || 0)
    monthlyInvestmentMap.set(buyMonth, (monthlyInvestmentMap.get(buyMonth) || 0) + investment)
  })
  const monthlyInvestments = [...monthlyInvestmentMap.entries()]
    .sort(([firstMonth], [secondMonth]) => firstMonth.localeCompare(secondMonth))
    .map(([month, value]) => ({
      month,
      label: new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
      value,
    }))
  const maxMonthlyInvestment = Math.max(0, ...monthlyInvestments.map(({ value }) => value))
  const summaryCards = [
    {
      label: transactionView === 'active' ? 'Total Market Value' : 'Total Sell Value',
      value: formatCurrency(transactionValue),
      color: '#38bdf8',
    },
    { label: 'Total Invested Value', value: formatCurrency(investedValue), color: '#a78bfa' },
    { label: 'P/L', value: formatCurrency(profitLoss), color: profitLoss >= 0 ? '#4ade80' : '#f87171' },
    { label: 'P/L%', value: `${profitLossPercent.toFixed(2)}%`, color: profitLossPercent >= 0 ? '#4ade80' : '#f87171' },
  ]
  const isClosedView = transactionView === 'closed'
  const transactionHeaders = [
    'Stock',
    'Buy Date',
    ...(isClosedView ? ['Sell Date'] : []),
    'Quantity',
    'Buy Price',
    ...(!isClosedView ? ['CMP'] : []),
    ...(isClosedView ? ['Sell Price'] : []),
    'Account Type',
    'Account Name',
    'Equity Type',
    'Broker Name',
    'Invested Amount',
    isClosedView ? 'Sell Value' : 'Market Value',
    'P/L',
    'P/L%',
    'Actions',
  ]
  const editFields = [
    { key: 'stock_name', label: 'Stock Name', type: 'text' },
    { key: 'buy_date', label: 'Buy Date', type: 'date' },
    { key: 'sell_date', label: 'Sell Date', type: 'date' },
    { key: 'quantity', label: 'Quantity', type: 'number', step: 'any', min: '0' },
    { key: 'buy_price', label: 'Buy Price', type: 'number', step: 'any', min: '0' },
    { key: 'sell_price', label: 'Sell Price', type: 'number', step: 'any', min: '0' },
    { key: 'account_type', label: 'Account Type', type: 'text' },
    { key: 'account_name', label: 'Account Name', type: 'text' },
    { key: 'equity_type', label: 'Equity Type', type: 'text' },
    { key: 'broker_name', label: 'Broker Name', type: 'text' },
  ]

  return (
    <section className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 20 }}>
        <h1 style={{ margin: 0 }}>Stock Insight</h1>
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Back to Dashboard"
          title="Back to Dashboard"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 40,
            height: 40,
            flexShrink: 0,
            border: '1px solid rgba(148, 163, 184, 0.25)',
            borderRadius: 10,
            background: 'rgba(148, 163, 184, 0.12)',
            color: '#f8fafc',
            cursor: 'pointer',
          }}
        >
          <FiArrowLeft size={20} />
        </button>
      </div>

      <form onSubmit={handleApplyFilters}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div>
            <label className="label" htmlFor="stockInsightFromDate">
              From {transactionView === 'active' ? 'Buy' : 'Sell'} Date
            </label>
            <input
              id="stockInsightFromDate"
              type="date"
              className="input"
              value={filters.fromDate}
              max={filters.toDate || undefined}
              onChange={(event) => setFilters((current) => ({ ...current, fromDate: event.target.value }))}
            />
          </div>
          <div>
            <label className="label" htmlFor="stockInsightToDate">
              To {transactionView === 'active' ? 'Buy' : 'Sell'} Date
            </label>
            <input
              id="stockInsightToDate"
              type="date"
              className="input"
              value={filters.toDate}
              min={filters.fromDate || undefined}
              onChange={(event) => setFilters((current) => ({ ...current, toDate: event.target.value }))}
            />
          </div>
          {filterFields.map(({ key, label }) => (
            <MultiSelectFilter
              key={key}
              label={label}
              options={options[key] || []}
              selected={filters[key]}
              onChange={(value) => toggleFilterValue(key, value)}
            />
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 18, flexWrap: 'nowrap' }}>
          <button type="submit" className="button" disabled={loading} style={{ width: 'auto', whiteSpace: 'nowrap' }}>
            {loading ? 'Loading...' : 'Apply Filters'}
          </button>
          <button type="button" className="button" onClick={handleResetFilters} disabled={loading} style={{ width: 'auto', whiteSpace: 'nowrap' }}>
            Reset
          </button>
          <button
            type="button"
            className="button"
            onClick={handleToggleTransactionView}
            aria-label={`Show ${transactionView === 'active' ? 'closed' : 'active'} transactions`}
            title={`Switch to ${transactionView === 'active' ? 'closed' : 'active'} transactions`}
            style={{ width: 'auto', whiteSpace: 'nowrap' }}
          >
            {transactionView === 'active' ? 'Active' : 'Closed'}
          </button>
        </div>
      </form>

      <div style={{ overflowX: 'auto', marginTop: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(160px, 1fr))', gap: 12 }}>
          {summaryCards.map(({ label, value, color }) => (
            <div
              key={label}
              style={{
                minWidth: 160,
                padding: 16,
                borderRadius: 12,
                border: `1px solid ${color}55`,
                background: `linear-gradient(135deg, ${color}1c, rgba(15, 23, 42, 0.85))`,
              }}
            >
              <div style={{ color: '#94a3b8', fontSize: 13, marginBottom: 8 }}>{label}</div>
              <div style={{ color, fontSize: 20, fontWeight: 700, whiteSpace: 'nowrap' }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {error && <div className="status error" style={{ marginTop: 16 }}>{error}</div>}
      {notice && <div className="status success" style={{ marginTop: 16 }}>{notice}</div>}

      <div style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
            Transactions {!loading && `(${visibleTransactions.length})`}
          </h2>
          <button
            type="button"
            onClick={() => setShowTransactions((visible) => !visible)}
            aria-expanded={showTransactions}
            aria-label={showTransactions ? 'Hide transactions' : 'Show transactions'}
            style={{
              border: 0,
              padding: '4px 8px',
              background: 'transparent',
              color: '#cbd5e1',
              fontSize: 18,
              cursor: 'pointer',
            }}
          >
            <span aria-hidden="true">{showTransactions ? '▼' : '▶'}</span>
          </button>
        </div>
        {showTransactions && (loading ? (
          <p>Loading transactions...</p>
        ) : visibleTransactions.length ? (
          <div className="table-container">
            <table style={{ minWidth: 1400 }}>
              <thead>
                <tr>
                  {transactionHeaders.map((heading) => (
                    <th key={heading}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.map((transaction, index) => {
                  const quantity = Number(transaction.quantity) || 0
                  const buyPrice = Number(transaction.buy_price) || 0
                  const invested = quantity * buyPrice
                  const value = quantity * (isClosedView
                    ? (Number(transaction.sell_price) || 0)
                    : (Number(transaction.cmp) || 0))
                  const rowProfitLoss = value - invested
                  const rowProfitLossPercent = invested > 0 ? (rowProfitLoss / invested) * 100 : 0
                  const isMutating = mutatingTransactionId === transaction.id

                  return (
                    <tr key={transaction.id ?? `${transaction.stock_name}-${index}`}>
                      <td>{transaction.stock_name || '-'}</td>
                      <td>{formatDate(transaction.buy_date)}</td>
                      {isClosedView && <td>{formatDate(transaction.sell_date)}</td>}
                      <td>{formatNumber(transaction.quantity)}</td>
                      <td>{formatCurrency(buyPrice)}</td>
                      {!isClosedView && <td>{formatCurrency(Number(transaction.cmp) || 0)}</td>}
                      {isClosedView && <td>{formatCurrency(Number(transaction.sell_price) || 0)}</td>}
                      <td>{transaction.account_type || '-'}</td>
                      <td>{transaction.account_name || '-'}</td>
                      <td>{transaction.equity_type || '-'}</td>
                      <td>{transaction.broker_name || '-'}</td>
                      <td>{formatCurrency(invested)}</td>
                      <td>{formatCurrency(value)}</td>
                      <td style={{ color: rowProfitLoss >= 0 ? '#4ade80' : '#f87171' }}>{formatCurrency(rowProfitLoss)}</td>
                      <td style={{ color: rowProfitLossPercent >= 0 ? '#4ade80' : '#f87171' }}>{rowProfitLossPercent.toFixed(2)}%</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(transaction)}
                            title="Edit transaction"
                            aria-label={`Edit ${transaction.stock_name || 'transaction'}`}
                            disabled={!transaction.id || Boolean(mutatingTransactionId)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 6,
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                              borderRadius: 8,
                              background: 'rgba(56, 189, 248, 0.15)',
                              color: '#38bdf8',
                              cursor: 'pointer',
                            }}
                          >
                            <FiEdit size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTransaction(transaction)}
                            title="Delete transaction"
                            aria-label={`Delete ${transaction.stock_name || 'transaction'}`}
                            disabled={!transaction.id || Boolean(mutatingTransactionId)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 6,
                              border: '1px solid rgba(248, 113, 113, 0.3)',
                              borderRadius: 8,
                              background: 'rgba(248, 113, 113, 0.15)',
                              color: '#f87171',
                              cursor: 'pointer',
                            }}
                          >
                            <FiTrash2 size={16} />
                          </button>
                          {isMutating && <span aria-live="polite">Saving...</span>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{error ? 'Unable to display transactions.' : `No ${transactionView} transactions match the selected filters.`}</p>
        ))}
      </div>

      <div style={{ marginTop: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Monthly Investment</h2>
          <button
            type="button"
            onClick={() => setShowInvestmentChart((visible) => !visible)}
            aria-expanded={showInvestmentChart}
            aria-label={showInvestmentChart ? 'Hide monthly investment chart' : 'Show monthly investment chart'}
            style={{
              border: 0,
              padding: '4px 8px',
              background: 'transparent',
              color: '#cbd5e1',
              fontSize: 18,
              cursor: 'pointer',
            }}
          >
            <span aria-hidden="true">{showInvestmentChart ? '▼' : '▶'}</span>
          </button>
        </div>
        {showInvestmentChart && (
          loading ? (
            <p>Loading monthly investment data...</p>
          ) : monthlyInvestments.length ? (
            <div className="table-container">
              <div
                role="img"
                aria-label={`Monthly investment column chart for ${transactionView} transactions`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${monthlyInvestments.length}, minmax(68px, 1fr))`,
                  alignItems: 'end',
                  gap: 12,
                  minWidth: Math.max(monthlyInvestments.length * 80, 320),
                  minHeight: 250,
                  padding: '16px 8px 8px',
                  borderBottom: '1px solid rgba(148, 163, 184, 0.22)',
                }}
              >
                {monthlyInvestments.map(({ month, label, value }) => {
                  const barHeight = maxMonthlyInvestment > 0
                    ? Math.max((value / maxMonthlyInvestment) * 170, 2)
                    : 0

                  return (
                    <div
                      key={month}
                      title={`${label}: ${formatCurrency(value)}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: 8,
                        minHeight: 220,
                      }}
                    >
                      <span style={{ color: '#cbd5e1', fontSize: 11, whiteSpace: 'nowrap' }}>
                        {formatCompactCurrency(value)}
                      </span>
                      <div
                        style={{
                          width: 'min(100%, 42px)',
                          height: `${barHeight}px`,
                          minHeight: value > 0 ? 2 : 0,
                          borderRadius: '6px 6px 0 0',
                          background: 'linear-gradient(180deg, #38bdf8, #2563eb)',
                        }}
                      />
                      <span style={{ color: '#94a3b8', fontSize: 12, whiteSpace: 'nowrap' }}>{label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <p>{error ? 'Unable to display monthly investment data.' : 'No monthly investment data for the selected filters.'}</p>
          )
        )}
      </div>

      {editingTransaction && editDraft && (
        <div
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            display: 'grid',
            placeItems: 'center',
            padding: 16,
            background: 'rgba(2, 6, 23, 0.8)',
          }}
        >
          <form
            onSubmit={handleSaveTransaction}
            role="dialog"
            aria-modal="true"
            aria-labelledby="editStockTransactionTitle"
            style={{
              width: 'min(100%, 760px)',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 24,
              borderRadius: 16,
              border: '1px solid rgba(148, 163, 184, 0.2)',
              background: '#0f172a',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.45)',
            }}
          >
            <h2 id="editStockTransactionTitle" style={{ margin: '0 0 18px' }}>Edit Transaction</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              {editFields.map(({ key, label, type, step, min }) => (
                <div key={key}>
                  <label className="label" htmlFor={`editTransaction-${key}`}>{label}</label>
                  <input
                    id={`editTransaction-${key}`}
                    className="input"
                    type={type}
                    step={step}
                    min={min}
                    value={editDraft[key]}
                    onChange={(event) => setEditDraft((current) => ({ ...current, [key]: event.target.value }))}
                  />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
              <button
                type="button"
                className="button"
                onClick={() => {
                  setEditingTransaction(null)
                  setEditDraft(null)
                }}
                disabled={Boolean(mutatingTransactionId)}
                style={{ width: 'auto' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="button"
                disabled={Boolean(mutatingTransactionId)}
                style={{ width: 'auto' }}
              >
                {mutatingTransactionId ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
