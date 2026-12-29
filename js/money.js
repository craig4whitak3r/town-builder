'use strict';
/* Stage 2: the money display — Craig's coin + balance in one pill,
   top-left over the map. Display only for now; nothing spends or earns.

   Starting balance is 600, persisted in localStorage under its own key.
   The dormant game's save ('sunnyvale-town-v1' in js/game.js) is a full
   game state whose loader discards anything that isn't one, so writing
   a partial balance there would be wiped when that stage returns.
   When the economy stage lands, seed its coins from this key once,
   then remove it. */
(function () {
  var KEY = 'sunnyvale-town-money-v1';
  var START = 600;

  var pill = document.getElementById('money');
  var amount = document.getElementById('money-amount');
  var coin = document.getElementById('money-coin');

  function format(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw === null || String(raw).trim() === '') return null;
      var n = Number(raw);
      return isFinite(n) && n >= 0 ? Math.floor(n) : null;
    } catch (e) { return null; }
  }
  function persist() {
    try { localStorage.setItem(KEY, String(balance)); } catch (e) { /* session-only */ }
  }

  var balance = load();
  if (balance === null) { balance = START; persist(); }

  function render() {
    if (amount) amount.textContent = format(balance);
    if (pill) pill.setAttribute('aria-label', 'Money: ' + format(balance));
  }

  var data = window.SPRITE_DATA && window.SPRITE_DATA.coin;
  if (coin && data) coin.src = 'data:image/webp;base64,' + data;
  render();

  /* Small handle for tests and later stages (spending/earning land here). */
  window.TownMoney = {
    key: KEY,
    format: format,
    balance: function () { return balance; },
    set: function (n) {
      n = Number(n);
      if (!isFinite(n)) return balance;
      balance = Math.max(0, Math.floor(n));
      persist(); render();
      return balance;
    },
    add: function (n) { return this.set(balance + Number(n)); }
  };
})();
