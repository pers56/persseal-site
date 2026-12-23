'use strict';

const get = id => document.getElementById(id);
const lang = document.documentElement.lang;
const number = new Intl.NumberFormat(lang);
const data = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
const product = data['@graph'].find(item => item['@type'] === 'Product');
const offer = product.offers[0];
const pack = offer.eligibleQuantity.value;
const price = offer.priceSpecification.price;
const qty = get('qty');

function updateOrder() {
  get('minus').disabled = qty.valueAsNumber <= pack;
  get('plus').disabled = qty.valueAsNumber >= Number(qty.max);
  get('sum').value = qty.validity.valid ? number.format(qty.valueAsNumber * price) + ' ₽' : '—';
}

get('minus').onclick = () => { qty.stepDown(); updateOrder(); };
get('plus').onclick = () => { qty.stepUp(); updateOrder(); };
qty.oninput = updateOrder;
updateOrder();

const dimensions = ['length', 'width', 'depth'].map(get);
function calculate() {
  const values = dimensions.map(field => field.valueAsNumber);
  const volume = values.reduce((a, b) => a * b);
  const valid = values.every(v => v > 0) && Number.isFinite(volume) && volume > 0;
  const packs = Math.ceil(Number((volume / (310 * pack)).toPrecision(14)));
  const count = packs * pack;
  const transfer = get('use-calc');
  transfer.disabled = !valid || count > Number(qty.max);
  transfer.dataset.quantity = transfer.disabled ? '' : String(count);
  transfer.textContent = transfer.disabled
    ? (lang === 'ru' ? 'Проверьте размеры шва' : 'Check joint dimensions')
    : (lang === 'ru' ? 'Перенести в заказ ' + number.format(count) + ' шт. ↑' : 'Use ' + number.format(count) + ' cartridges ↑');
  get('packs').value = valid ? number.format(packs * pack) : '—';
  get('volume').textContent = valid ? number.format(volume) + (lang === 'ru' ? ' мл' : ' ml') : '—';
}
dimensions.forEach(input => input.oninput = calculate);
calculate();

get('use-calc').onclick = event => {
  qty.value = event.currentTarget.dataset.quantity;
  updateOrder();
  get('order').scrollIntoView({block: 'center'});
  get('quote').focus({preventScroll: true});
};

const gallery = document.querySelector('.show');
for (const button of gallery.querySelectorAll('button')) {
  button.onclick = () => {
    const next = 1 - Number(gallery.dataset.view);
    gallery.dataset.view = next;
    gallery.querySelector('span').textContent = next ? '02 / 02' : '01 / 02';
  };
}

const quoteButton = get('quote');
const statusBox = get('quote-status');
function quoteStatus(message = '') {
  statusBox.hidden = !message;
  statusBox.textContent = message;
}
get('order').addEventListener('submit', async event => {
  event.preventDefault();
  if (quoteButton.disabled || !qty.reportValidity()) return;
  const count = qty.valueAsNumber;
  quoteButton.disabled = true;
  quoteStatus(lang === 'ru' ? 'Готовим PDF…' : 'Preparing PDF…');
  try {
    const { bytes, number } = await window.persInvoice.create(count, offer, product.sku);
    const url = URL.createObjectURL(new Blob([bytes], {type: 'application/pdf'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'PERS-' + number + '.pdf';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    quoteStatus();
  } catch (error) {
    console.error(error);
    quoteStatus(lang === 'ru' ? 'Не удалось создать PDF. Повторите попытку или напишите нам.' : 'PDF creation failed. Please retry or email us.');
  } finally {
    quoteButton.disabled = false;
  }
});
quoteButton.disabled = false;
if (window.persInvoice) {
  const preload = () => window.persInvoice.prepare().catch(() => {});
  if (window.requestIdleCallback) window.requestIdleCallback(preload, {timeout: 2000});
  else setTimeout(preload, 500);
}
