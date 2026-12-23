(() => {
  'use strict';
  const base = new URL('.', document.currentScript.src);
  const loaded = new Map();

  function load(file) {
    if (!loaded.has(file)) {
      loaded.set(file, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = new URL(file, base).href;
        script.onload = () => resolve();
        script.onerror = () => {
          loaded.delete(file);
          script.remove();
          reject(new Error('Cannot load ' + file));
        };
        document.head.append(script);
      }));
    }
    return loaded.get(file);
  }

  function prepare() {
    return Promise.all(['vendor/pdf-lib.min.js', 'vendor/fontkit.umd.min.js', 'invoice-data.js'].map(load));
  }

  function invoiceId(now) {
    const digits = new Uint32Array(2);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(digits);
    } else {
      digits[0] = Date.now();
      digits[1] = Math.floor(Math.random() * 4294967296);
    }
    const suffix = Array.from(digits, n => String(n % 100000).padStart(5, '0')).join('');
    return now.toISOString().slice(2, 10).replace(/-/g, '') + '-' + suffix;
  }

  const formatDate = d => d.toISOString().slice(0, 10).split('-').reverse().join('.');

  async function create(count, offer, sku) {
    const pack = Number(offer.eligibleQuantity.value);
    const unit = Number(offer.priceSpecification.price);
    if (!Number.isSafeInteger(count) || count < 6 || count > 999996 || pack !== 6 ||
        count % pack || unit <= 0 || unit * pack !== Number(offer.price)) {
      throw new RangeError('Invalid order');
    }
    await prepare();
    const now = new Date(Date.now() + 3 * 3600000);
    const number = invoiceId(now);
    const date = formatDate(now);
    const until = formatDate(new Date(now.getTime() + 6 * 86400000));
    const total = (unit * count).toFixed(2);
    const data = window.persInvoiceData;
    const doc = await PDFLib.PDFDocument.create();
    doc.registerFontkit(window.fontkit);
    doc.setTitle('КП-счёт ПЕРС № ' + number);
    doc.setAuthor('ООО «ПЕРС»');
    doc.setProducer('PERS');
    doc.setCreator('PERS');
    const [regular, bold, logo, stamp] = await Promise.all([
      doc.embedFont(data.Regular, { subset: true }),
      doc.embedFont(data.Bold, { subset: true }),
      doc.embedJpg(data.logo),
      doc.embedJpg(data.stamp)
    ]);
    const height = 841.89;
    const page = doc.addPage([595.28, height]);
    function text(x, y, value, size = 11, font = regular, align = 'left', max = 520) {
      const str = String(value);
      const width = font.widthOfTextAtSize(str, size);
      if (width > max) size *= max / width;
      const offset = align === 'right' ? 1 : align === 'center' ? 0.5 : 0;
      page.drawText(str, { x: x - offset * Math.min(max, width), y: height - y, size, font });
    }
    function line(x1, y1, x2, y2, thickness = 0.65) {
      page.drawLine({start: {x:x1, y:height-y1}, end: {x:x2, y:height-y2}, thickness});
    }
    function table(xs, ys) {
      for (const x of xs) line(x, ys[0], x, ys[ys.length-1]);
      for (const y of ys) line(xs[0], y, xs[xs.length-1], y);
    }

    page.drawImage(logo, {x:36, y:height-68, width:217.5, height:51.75});
    text(565, 34, 'Страница 1 из 1', 9, regular, 'right');
    text(565, 58, 'Общество с ограниченной ответственностью', 14, regular, 'right', 302);
    text(565, 82, '«ПЕРС»', 21, bold, 'right');
    line(7, 99, 589, 99, 1.3);
    text(54, 111, 'Юр. адрес: РФ, 141308, Московская область, г. Сергиев Посад, мкр Семхоз, Клементьевская ул., двлд. 17а', 8.5, bold);
    text(54, 122, 'E-mail: persiyanov2015@gmail.com     Тел./факс: +7 (925) 000-90-40', 8.5, bold);
    text(54, 143, 'Наименование: ООО «ПЕРС»');
    text(54, 157, 'ИНН 5042158197');
    text(313, 186, 'Коммерческое предложение (счёт) № ' + number + ' от ' + date, 14, bold, 'center', 515);
    text(75, 210, 'ООО «ПЕРС» предлагает к поставке следующую продукцию:', 12);

    const columns = [54, 116, 331, 403, 476, 573];
    table(columns, [222, 245, 290, 313]);
    ['Артикул', 'Наименование', 'Кол-во, шт.', 'Цена, руб.', 'Сумма, руб.'].forEach((label, i) =>
      text(columns[i]+4, 237, label, 10.5, bold));
    text(58, 267, sku, 11, regular, 'left', 54);
    text(120, 259, 'Герметик полиуретановый', 10.7);
    text(120, 272, 'однокомпонентный PERS PU 1K,', 10.7);
    text(120, 285, 'бежевый, 310 мл', 10.7);
    text(398, 270, count, 11, regular, 'right');
    text(471, 270, unit.toFixed(2), 11, regular, 'right');
    text(568, 270, total, 11, regular, 'right');
    text(471, 306, 'Итого к оплате, руб.', 11, bold, 'right');
    text(568, 306, total, 11, bold, 'right');
    text(54, 334, 'Коммерческое предложение действительно до ' + until + ' включительно.');

    text(54, 357, 'Банковские реквизиты ООО «ПЕРС»', 12, bold);
    const bank = [
      ['Получатель', 'ООО «ПЕРС»'],
      ['ИНН', '5042158197'],
      ['КПП', '504201001'],
      ['Расчётный счёт', '40702810701070001537'],
      ['Банк получателя', 'АО «АЛЬФА-БАНК»'],
      ['БИК', '044525593'],
      ['Корреспондентский счёт', '30101810200000000593']
    ];
    table([54,228,573], Array.from({length:bank.length+1}, (_,i) => 366+i*20));
    bank.forEach(([key, value], i) => {
      text(60, 380+i*20, key);
      text(235, 380+i*20, value, 11.5);
    });
    text(54, 528, 'Назначение платежа:', 11, bold);
    text(54, 544, 'Оплата товара по счёту № ' + number + ' от ' + date + '. Герметик PERS PU 1K.');
    page.drawImage(stamp, {x:189, y:height-697, width:182.25, height:137.21});
    text(54, 594, 'Президент', 12, bold);
    text(54, 609, 'ООО «ПЕРС»', 12, bold);
    text(573, 609, 'Персиянов Андрей Станиславович', 11.5, bold, 'right', 198);
    text(54, 641, number, 10, bold);
    line(7, 705, 589, 705, 1.3);
    text(54, 722, 'Условия поставки и оплаты', 12, bold);
    [
      'Настоящее коммерческое предложение является основанием для прямой оплаты заказа.',
      'Оплатите 100 % суммы по указанным реквизитам. Отдельный счёт не требуется.',
      'Доставка транспортной компанией за счёт покупателя. Закрывающие документы выдаём при отгрузке.',
      'Для отправки сообщите номер счёта, адрес и контакты получателя на persiyanov2015@gmail.com.'
    ].forEach((value,i) => text(54, 740+i*15, value, 10.5, i ? regular : bold, 'left', 517));
    return {number, bytes: await doc.save({useObjectStreams:false})};
  }

  window.persInvoice = { create, prepare };
})();
