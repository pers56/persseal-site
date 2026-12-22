const gallery = document.querySelector('.show');
gallery.querySelectorAll('button').forEach(button => {
  button.addEventListener('click', () => {
    const isFront = gallery.dataset.view === '0';
    gallery.dataset.view = isFront ? '1' : '0';
    gallery.querySelector('span').textContent = isFront ? '02 / 02' : '01 / 02';
  });
});

const calculator = document.querySelector('.fields');
const dimensions = [...calculator.querySelectorAll('input')];
calculator.addEventListener('input', () => {
  // One metre of joint with a 1 mm² cross-section takes 1 ml.
  const volume = dimensions.reduce((total, field) => total * field.valueAsNumber, 1);
  calculator.querySelector('output').value =
    dimensions.every(field => field.validity.valid && field.value)
      ? Math.ceil(volume / 310) : '—';
});
