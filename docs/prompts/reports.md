Create src/pages/Reports.tsx (default export `Reports`).
Screen: "Reports". page-head with title and ExportButton. A toolbar card with preset range buttons: Today, Last 7 days, Last 30 days (default), This month, plus two <input type="date"> custom From/To (apply on change). Convert to the `{from, to}` ISO strings required by `pos<Report>('reports.get', {from, to})` where `from` = local start of the first day (new Date(y,m,d).toISOString()) and `to` = local start of the day AFTER the last day (exclusive).
Show `.stats` of StatCards: Orders, Net revenue (excl. tax, after refunds: totals.netRevenue), Average order (totals.avgOrder), Profit (totals.profit, tone success), Units sold, Discounts given, Tax collected, Refunds.
Charts (use components from src/ui/Charts.tsx): a LineChart of daily revenue (label = day shown as "DD/MM", value = Math.round(revenue)); a DonutChart of revenue by payment method (labels Cash / Card / Mobile Wallet translated); a BarChart of revenue by category (rounded values).
Tables (plain `<table className="table">` inside `.card`): Top products (name, units, revenue), By category (category, units, revenue), By cashier (cashier, orders, total).
ExportButton: getData returns the daily breakdown {title, columns: date/orders/revenue, rows}.
Handle loading and empty ranges gracefully (show zeros, charts with no data show nothing crashing; Charts expect at least an empty array).
Note: this page is only reachable by admin/manager, no role check needed inside.
