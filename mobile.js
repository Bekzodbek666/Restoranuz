'use strict';
const tashkent = [41.3111,69.2797];
const mapMarkers = new Map();
let mapQuery = '';
let fitResults = false;
let userPoint;
let mapMessage = '';
let cityMap;
let mapView;
let fitUser = false;
let cameraStream;
let cameraFrame;
let cameraRequest = 0;

function distanceKm(a,b) {
  const radians = Math.PI / 180;
  const lat = Math.sin((b[0]-a[0])*radians/2);
  const lon = Math.sin((b[1]-a[1])*radians/2);
  const h = lat*lat + Math.cos(a[0]*radians)*Math.cos(b[0]*radians)*lon*lon;
  return 12742 * Math.asin(Math.sqrt(Math.min(1,h)));
}
function mappedVenues() {
  const query = mapQuery.toLowerCase();
  return service.venues.filter(r => r.point && [r.name,r.address,r.area,r.cuisine,r.desc,...(r.features || [])]
    .join(' ').toLowerCase().includes(query));
}
function nearbyRestaurants() {
  const origin = userPoint || tashkent;
  return mappedVenues().map(r => ({r,dist:distanceKm(origin,r.point)})).sort((a,b) => a.dist-b.dist);
}
const mapSource = 'https://www.openstreetmap.org/#map=13/41.3111/69.2797';
const mapDistance = dist => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(dist) + ' км по прямой';
function directions(r) {
  return '<a class="pill secondary" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&amp;destination=' +
    r.point.join(',') + '">Маршрут ↗</a>';
}
function callVenue(r) {
  return '<a href="tel:' + r.phone.replace(/ /g,'') + '">' + esc(r.phone) + '</a>';
}
function mobileMaps() {
  const nearby = nearbyRestaurants();
  return '<section class="map-screen" aria-labelledby="map-title">' +
    '<div id="city-map" class="city-map" aria-label="Интерактивная карта Ташкента"></div>' +
    '<div class="map-top"><div class="map-heading"><h1 id="map-title">Ташкент</h1>' +
    '<form data-form="map-search"><input type="search" name="q" aria-label="Поиск на карте" placeholder="Кухня, район, место" value="' + esc(mapQuery) + '">' +
    '<button>Найти</button></form></div>' +
    '<button type="button" id="locate-me">Моя локация</button></div>' +
    '<p id="map-status" class="map-status" role="status"' + (mapMessage ? '' : ' hidden') + '>' + esc(mapMessage) + '</p>' +
    '<details class="map-drawer"' + (mapQuery ? ' open' : '') + '><summary>Рестораны поблизости · ' + nearby.length + '</summary><div class="map-list">' +
    (mapQuery ? action('Все заведения','map-reset','','quiet') : '') +
    '<p class="muted">' + (!nearby.length ? 'По запросу ничего не найдено.' : userPoint ? 'Ближайшие к вам · синяя метка — вы здесь' : 'Ближайшие к центру Ташкента') + '</p>' +
    nearby.map(({r,dist},i) => '<article class="map-list-item"><div><h3>' + (i+1) + '. ' + link(esc(r.name),'restaurant/' + r.id) +
      '</h3><small>' + esc(r.cuisine) + ' · ' + mapDistance(dist) + '<br>' + esc(r.address) + '</small></div>' +
      (location.protocol === 'file:' ? directions(r) : action('На карте','map-focus',r.id,'quiet')) + '</article>').join('') + '</div></details></section>';
}
function searchMap(value) {
  mapQuery = value.trim();
  mapMessage = '';
  fitResults = true;
  if (path()[1]) location.hash = 'maps';
  else render();
}
function focusVenue(id) {
  const marker = mapMarkers.get(id);
  if (!marker || !cityMap) return;
  document.querySelector('.map-drawer').open = false;
  cityMap.setView(marker.getLatLng(),17,{animate:false});
  marker.openPopup();
}
function unmountCityMap() {
  if (!cityMap) return;
  mapView = {center:cityMap.getCenter(),zoom:cityMap.getZoom()};
  mapMarkers.clear();
  cityMap.remove();
  cityMap = undefined;
  if (path()[0] !== 'maps') {
    mapQuery = '';
    mapView = undefined;
  }
}
function mountCityMap() {
  const host = document.querySelector('#city-map');
  if (!host) return;
  if (location.protocol === 'file:') {
    host.innerHTML = '<iframe class="map-embed" title="Карта Ташкента OpenStreetMap" src="https://www.openstreetmap.org/export/embed.html?bbox=69.181%2C41.246%2C69.373%2C41.381&amp;layer=mapnik"></iframe>';
    showMapStatus('Карта города доступна здесь. Для меток Restoranuz запустите Start-Mobile-Demo.cmd.');
    return;
  }
  const L = window.L;
  if (!L) { showMapStatus('Не удалось открыть встроенную карту.',true); return; }
  cityMap = L.map(host,{zoomControl:false});
  L.control.zoom({position:'bottomright',zoomInTitle:'Приблизить',zoomOutTitle:'Отдалить'}).addTo(cityMap);
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(cityMap);
  let loadedTile = false;
  tiles.on('tileload', () => {
    loadedTile = true;
    if (!mapMessage) showMapStatus('');
  });
  tiles.on('load', () => {
    if (!loadedTile) showMapStatus('Улицы не загрузились. Проверьте подключение к интернету.',true);
  });
  const selected = path()[1];
  const nearby = nearbyRestaurants();
  for (const [i,{r,dist}] of nearby.entries()) {
    const icon = L.divIcon({className:'restaurant-marker',html:String(i+1),iconSize:[36,36],iconAnchor:[18,18]});
    const marker = L.marker(r.point,{icon,title:r.name,alt:r.name})
      .bindPopup('<strong>' + esc(r.name) + '</strong><br>' + esc(r.cuisine + ' · ' + r.area) +
        '<br>' + esc(r.address) + '<br>' + mapDistance(dist) + '<br>' + esc(r.hours) + '<br>' + callVenue(r) +
        '<div class="actions spaced">' + link('Подробнее','restaurant/' + r.id,'pill secondary') + directions(r) + '</div>',
        {autoPanPaddingTopLeft:[12,120],autoPanPaddingBottomRight:[12,85]})
      .addTo(cityMap);
    mapMarkers.set(r.id,marker);
  }
  if (userPoint) {
    const icon = L.divIcon({className:'you-pin',iconSize:[21,21],iconAnchor:[10,10]});
    L.marker(userPoint,{icon,title:'Вы здесь',alt:'Вы здесь',zIndexOffset:1000})
      .bindTooltip('Вы здесь').addTo(cityMap);
  }
  if (selected && mapMarkers.has(selected) && !fitUser) {
    focusVenue(selected);
  } else if (fitUser && userPoint && nearby.length) {
    const closest = nearby[0].r.point;
    cityMap.fitBounds([userPoint,closest],{padding:[68,115],maxZoom:16});
  } else if (mapView && !fitResults) {
    cityMap.setView(mapView.center,mapView.zoom);
  } else {
    const venues = nearby.length ? nearby.map(item => item.r) : service.venues.filter(r => r.point);
    cityMap.fitBounds(venues.map(r => r.point),{padding:[35,110],maxZoom:16});
  }
  fitResults = false;
  fitUser = false;
}
function showMapStatus(message,external = false) {
  const status = document.querySelector('#map-status');
  if (!status) return;
  status.textContent = message;
  status.hidden = !message;
  if (external) {
    const mapLink = document.createElement('a');
    mapLink.href = mapSource;
    mapLink.textContent = 'Открыть OpenStreetMap';
    mapLink.target = '_blank';
    mapLink.rel = 'noopener';
    status.append(' ',mapLink);
  }
}
function locateMe() {
  if (!navigator.geolocation || !window.isSecureContext) {
    mapMessage = 'Для доступа к геопозиции откройте сайт по HTTPS или через localhost.';
    showMapStatus(mapMessage);
    return;
  }
  mapMessage = 'Определяем местоположение…';
  showMapStatus(mapMessage);
  navigator.geolocation.getCurrentPosition(({coords}) => {
    userPoint = [coords.latitude,coords.longitude];
    fitUser = true;
    mapMessage = 'Местоположение определено.';
    if (path()[0] === 'maps') render();
  }, error => {
    mapMessage = error.code === 1 ? 'Доступ к геопозиции не разрешён. Проверьте настройки браузера.' : 'Не удалось определить местоположение. Попробуйте ещё раз.';
    if (path()[0] === 'maps') showMapStatus(mapMessage);
  },{enableHighAccuracy:true,timeout:10000,maximumAge:30000});
}
function mobileScanner() {
  return '<section class="scan-panel" aria-labelledby="scan-title"><div class="scan-preview"><video id="qr-video" playsinline muted hidden></video><div class="scan-target" aria-hidden="true"></div></div>' +
    '<div class="scan-heading"><a class="scan-close" href="#home" aria-label="Закрыть сканер">×</a><h1 id="scan-title">QR-сканер</h1><p>Наведите камеру на QR-код меню</p></div>' +
    '<div class="scan-controls"><p id="qr-result" role="status">Для камеры потребуется разрешение браузера.</p>' +
    '<div class="actions"><button id="start-camera" type="button">Включить камеру</button><button id="stop-camera" class="secondary" type="button" hidden>Остановить</button>' +
    '<label class="pill secondary scan-upload">Из фото<input id="qr-photo" type="file" accept="image/*"></label><button type="button" class="secondary" id="qr-demo">Демо-код</button></div></div></section>';
}
function qrRestaurant(value) {
  const content = value.trim();
  const match = content.match(/^(?:restoranuz:|#restaurant\/)([a-z0-9-]+)$/i);
  if (match) return service.restaurant(match[1].toLowerCase());
  try {
    const url = new URL(content);
    const route = url.hash.match(/^#restaurant\/([a-z0-9-]+)$/i);
    if (/^https?:$/.test(url.protocol) && route) return service.restaurant(route[1].toLowerCase());
  } catch { /* The result can be plain text. */ }
}
function qrMessage(message) {
  const result = document.querySelector('#qr-result');
  if (result) result.textContent = message;
}
function handleQr(value) {
  stopCamera();
  const r = qrRestaurant(value);
  if (r) { location.hash = 'restaurant/' + r.id; return; }
  qrMessage('Код прочитан. Содержимое: ' + value.slice(0,500));
}
function stopCamera() {
  cameraRequest++;
  if (cameraFrame !== undefined) cancelAnimationFrame(cameraFrame);
  cameraFrame = undefined;
  cameraStream?.getTracks().forEach(track => track.stop());
  cameraStream = undefined;
  const video = document.querySelector('#qr-video');
  if (video) {
    video.srcObject = null;
    video.hidden = true;
    document.querySelector('#stop-camera').hidden = true;
    document.querySelector('#start-camera').disabled = false;
  }
}
function readQr(image,width,height,canvas) {
  const scale = Math.min(1,900/Math.max(width,height));
  canvas.width = Math.max(1,Math.round(width*scale));
  canvas.height = Math.max(1,Math.round(height*scale));
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
  return window.jsQR(pixels.data,pixels.width,pixels.height)?.data;
}
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    qrMessage('Камера доступна по HTTPS или через localhost. Здесь можно загрузить фото QR-кода.');
    return;
  }
  if (!window.jsQR) { qrMessage('Распознаватель QR недоступен.'); return; }
  stopCamera();
  const attempt = cameraRequest;
  const video = document.querySelector('#qr-video');
  document.querySelector('#start-camera').disabled = true;
  document.querySelector('#stop-camera').hidden = false;
  qrMessage('Разрешите доступ к камере.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    if (attempt !== cameraRequest) { stream.getTracks().forEach(track => track.stop()); return; }
    cameraStream = stream;
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    if (attempt !== cameraRequest) return;
    qrMessage('Поместите QR-код в рамку.');
    const canvas = document.createElement('canvas');
    let last = -220;
    function frame(time) {
      if (time-last > 220 && video.videoWidth && video.readyState >= 2) {
        last = time;
        const value = readQr(video,video.videoWidth,video.videoHeight,canvas);
        if (value) { handleQr(value); return; }
      }
      cameraFrame = requestAnimationFrame(frame);
    }
    cameraFrame = requestAnimationFrame(frame);
  } catch {
    if (attempt !== cameraRequest) return;
    stopCamera();
    qrMessage('Камеру не удалось открыть. Проверьте разрешения или загрузите фото.');
  }
}
function scanPhoto(file) {
  if (!file) return;
  stopCamera();
  if (!window.jsQR) { qrMessage('Распознаватель QR недоступен.'); return; }
  const attempt = cameraRequest;
  const image = new Image();
  const url = URL.createObjectURL(file);
  image.onload = () => {
    URL.revokeObjectURL(url);
    if (attempt !== cameraRequest) return;
    try {
      const value = readQr(image,image.naturalWidth,image.naturalHeight,document.createElement('canvas'));
      if (value) handleQr(value);
      else qrMessage('QR-код на фото не найден.');
    } catch { qrMessage('Не удалось обработать изображение.'); }
  };
  image.onerror = () => { URL.revokeObjectURL(url); if (attempt === cameraRequest) qrMessage('Выберите поддерживаемое изображение.'); };
  image.src = url;
}
