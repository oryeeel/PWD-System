const form = document.querySelector('form');
const address = document.querySelector('#address');
const status = document.querySelector('#status');
const connect = document.querySelector('button');

window.officeSettings.onInitial(({serverOrigin,message}) => {
  address.value = serverOrigin || '';
  status.textContent = message;
});
window.officeSettings.onError(message => {
  status.textContent = message;
  connect.disabled = false;
});
form.addEventListener('submit',async event => {
  event.preventDefault();
  connect.disabled = true;
  status.textContent = 'Connecting…';
  try {
    await window.officeSettings.save(address.value);
  } catch {
    status.textContent = 'Could not save the server address. Enter its HTTPS address without a page path.';
    connect.disabled = false;
  }
});
