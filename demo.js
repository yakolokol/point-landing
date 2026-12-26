import {offsetProfile} from './assets/geometry.js';

const profile = window.pointSample.profile;
const slider = document.querySelector('#distance');
const scaleX = 712 / profile.at(-1).x;
const scaleY = 1.55;
const path = (points, sign = 1) => points.map(({x,y}, index) =>
  (index ? 'L' : 'M') + (24 + x * scaleX).toFixed(2) + ' ' + (202 - y * scaleY * sign).toFixed(2)).join('');
document.querySelector('#base-curve').setAttribute('d', path(profile));
document.querySelector('#mirror-curve').setAttribute('d', path(profile, -1));
function update() {
  const distance = Number(slider.value);
  document.querySelector('#distance-value').textContent = distance.toLocaleString('ru-RU') + ' мм';
  document.querySelector('#offset-curve').setAttribute('d', path(offsetProfile(profile, distance)));
}
slider.addEventListener('input', update);
update();
